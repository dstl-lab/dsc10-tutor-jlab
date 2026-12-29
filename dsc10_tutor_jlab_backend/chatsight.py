"""Bounded local summary sink and ChatSight dashboard static handler."""

from __future__ import annotations

import json
import mimetypes
import os
import re
import tempfile
import threading
from pathlib import Path

import tornado
from jupyter_core.paths import jupyter_data_dir
from jupyter_server.base.handlers import APIHandler, JupyterHandler

MAX_REQUEST_BYTES = 16 * 1024
MAX_BATCH_ROWS = 64
MAX_KEY_LEN = 64
MAX_DAILY_ROWS = 640
MAX_TOTAL_ROWS = 20_000
MAX_STORE_BYTES = 5 * 1024 * 1024
SLOTS_PER_DAY = 96
SAFE_KEY_RE = re.compile(r"^[A-Za-z0-9._:/-]{1,64}$")

_LOCK = threading.Lock()
_DASHBOARD_DIR = Path(__file__).resolve().parent / "dashboard"

_MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".woff2": "font/woff2",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
}


class SummaryStoreError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


def is_summaries_enabled() -> bool:
    val = os.environ.get("DSC10_CHATSIGHT_DISABLE_SUMMARIES", "").strip().lower()
    return val not in {"1", "true", "yes", "on"}


def resolve_store_path() -> Path:
    override = os.environ.get("DSC10_CHATSIGHT_SUMMARY_PATH", "").strip()
    if override:
        return Path(override).expanduser().resolve()
    return Path(jupyter_data_dir()) / "dsc10-chatsight" / "summaries.json"


def _load_store(path: Path) -> dict[str, dict]:
    if not path.is_file():
        return {}
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        rows = raw.get("rows", {}) if isinstance(raw, dict) else {}
        return rows if isinstance(rows, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def _write_store(path: Path, rows: dict[str, dict]) -> int:
    payload = json.dumps({"version": 1, "rows": rows}, separators=(",", ":"))
    encoded = payload.encode("utf-8")
    if len(encoded) > MAX_STORE_BYTES:
        raise SummaryStoreError("summary storage cap reached", status=507)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=path.parent, prefix=".summaries-", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(encoded)
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise
    return len(encoded)


def _validate_row(row: object) -> tuple[str, dict]:
    if not isinstance(row, dict):
        raise SummaryStoreError("each summary row must be an object")
    slot = row.get("slot")
    if not isinstance(slot, int) or isinstance(slot, bool) or slot < 0:
        raise SummaryStoreError("slot must be a non-negative integer")

    fields: dict[str, str] = {}
    for name in ("notebook", "task", "page"):
        val = row.get(name)
        if not isinstance(val, str) or len(val) > MAX_KEY_LEN or not SAFE_KEY_RE.match(val):
            raise SummaryStoreError(f"invalid {name} identifier")
        fields[name] = val

    counts = row.get("counts")
    if not isinstance(counts, list) or len(counts) != 8:
        raise SummaryStoreError("counts must be a list of 8 integers")
    for c in counts:
        if not isinstance(c, int) or isinstance(c, bool) or c < 0 or c > 1_000_000:
            raise SummaryStoreError("counter values must be bounded non-negative integers")

    # edits=0, runs=1, finished=2, errors=3, checks=4, passed=5, failed=6, queries=7
    if counts[3] > counts[2]:
        raise SummaryStoreError("errors cannot exceed finished runs")
    if counts[5] + counts[6] > counts[4]:
        raise SummaryStoreError("passed + failed cannot exceed checks")

    key = f"{slot}|{fields['notebook']}|{fields['task']}|{fields['page']}"
    return key, {
        "slot": slot,
        "notebook": fields["notebook"],
        "task": fields["task"],
        "page": fields["page"],
        "counts": counts,
    }


def upsert_summary_batch(raw_body: bytes) -> dict:
    if not is_summaries_enabled():
        raise SummaryStoreError("summary logging is disabled", status=503)
    if len(raw_body) > MAX_REQUEST_BYTES:
        raise SummaryStoreError(
            f"request exceeds {MAX_REQUEST_BYTES} bytes", status=413
        )
    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise SummaryStoreError("malformed JSON payload") from exc

    rows_in = payload.get("rows") if isinstance(payload, dict) else None
    if not isinstance(rows_in, list) or not rows_in:
        raise SummaryStoreError("rows must be a non-empty list")
    if len(rows_in) > MAX_BATCH_ROWS:
        raise SummaryStoreError(
            f"batch exceeds {MAX_BATCH_ROWS} rows", status=413
        )

    validated = [_validate_row(item) for item in rows_in]

    with _LOCK:
        path = resolve_store_path()
        store = _load_store(path)
        day_counts: dict[int, int] = {}
        for existing in store.values():
            day = existing["slot"] // SLOTS_PER_DAY
            day_counts[day] = day_counts.get(day, 0) + 1

        changed = False
        accepted = 0
        for key, item in validated:
            existing = store.get(key)
            if existing is None:
                if len(store) >= MAX_TOTAL_ROWS:
                    raise SummaryStoreError("summary row cap reached", status=507)
                day = item["slot"] // SLOTS_PER_DAY
                if day_counts.get(day, 0) >= MAX_DAILY_ROWS:
                    raise SummaryStoreError("daily summary cap reached", status=429)
                day_counts[day] = day_counts.get(day, 0) + 1
                store[key] = item
                changed = True
            else:
                merged = [
                    max(prev, nxt)
                    for prev, nxt in zip(existing["counts"], item["counts"])
                ]
                if merged != existing["counts"]:
                    existing["counts"] = merged
                    changed = True
            accepted += 1

        total_bytes = _write_store(path, store) if changed else path.stat().st_size

    return {
        "ok": True,
        "enabled": True,
        "accepted": accepted,
        "total_rows": len(store),
        "total_bytes": total_bytes,
    }


def read_aggregated_summaries(*, hw2_only: bool = False) -> dict:
    with _LOCK:
        path = resolve_store_path()
        store = _load_store(path)
        total_bytes = path.stat().st_size if path.is_file() else 0

    by_task: dict[str, list[int]] = {}
    for item in store.values():
        task = item["task"]
        if hw2_only:
            # Tagged copies may have been renamed. Only attribute untagged
            # activity when the original assignment filename identifies it.
            if not task.startswith("hw2_q"):
                if item["notebook"].lower() != "hw2.ipynb":
                    continue
                if re.fullmatch(r"q[0-9]+_[0-9]+", task):
                    task = "hw2_" + task
                elif task not in {"check_all", "citations", "unknown"}:
                    task = "unknown"
        target = by_task.setdefault(task, [0] * 8)
        for idx, val in enumerate(item["counts"]):
            target[idx] += val

    return {
        "ok": True,
        "enabled": is_summaries_enabled(),
        "hw": by_task,
        "row_count": len(store),
        "total_bytes": total_bytes,
    }


class ChatSightSummariesHandler(APIHandler):
    def _check_owner(self):
        owner = os.environ.get("JUPYTERHUB_USER")
        if owner and self.current_user.username != owner:
            raise tornado.web.HTTPError(403)


    @tornado.web.authenticated
    def get(self):
        self.set_header("Cache-Control", "no-store")
        self._check_owner()
        hw2_only = self.get_query_argument("assignment", "") == "hw2"
        self.finish(json.dumps(read_aggregated_summaries(hw2_only=hw2_only)))

    @tornado.web.authenticated
    def post(self):
        self._check_owner()
        try:
            result = upsert_summary_batch(self.request.body)
        except SummaryStoreError as exc:
            self.set_status(exc.status)
            self.finish(
                json.dumps(
                    {
                        "ok": False,
                        "enabled": is_summaries_enabled(),
                        "error": exc.message,
                    }
                )
            )
            return

        self.set_status(200)
        self.finish(json.dumps(result))


class ChatSightDashboardHandler(JupyterHandler):
    @property
    def content_security_policy(self) -> str:
        return (
            "default-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; "
            "font-src 'self' data:; "
            "frame-ancestors 'self'"
        )

    @tornado.web.authenticated
    def get(self, asset_path: str = ""):
        dash_dir = _DASHBOARD_DIR.resolve()
        if not dash_dir.is_dir():
            self.set_status(404)
            self.finish("ChatSight dashboard assets are not installed.")
            return

        rel = (asset_path or "").lstrip("/")
        if not rel and not self.request.path.endswith("/"):
            target_url = self.request.path + "/"
            if self.request.query:
                target_url += "?" + self.request.query
            self.redirect(target_url, permanent=False)
            return
        if not rel or rel == "index.html":
            target = dash_dir / "index.html"
            if not target.is_file():
                self.set_status(404)
                self.finish("Dashboard entrypoint missing.")
                return
            html = target.read_bytes().replace(
                b"<html ", b'<html data-jlab="true" ', 1
            )
            self.set_header("Content-Type", "text/html; charset=utf-8")
            self.set_header("Cache-Control", "no-store")
            self.finish(html)
            return

        candidate = (dash_dir / rel).resolve()
        if not candidate.is_relative_to(dash_dir) or not candidate.is_file():
            self.set_status(404)
            self.finish("Not found")
            return

        mime = _MIME_TYPES.get(candidate.suffix.lower())
        if not mime:
            guessed, _ = mimetypes.guess_type(candidate.name)
            mime = guessed or "application/octet-stream"
        self.set_header("Content-Type", mime)
        self.set_header("Cache-Control", "public, max-age=3600")
        self.finish(candidate.read_bytes())
