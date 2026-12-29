"""Compact DSC 10 practice state for single-user Jupyter servers."""
from collections import deque
import json
import os
import re
import tempfile
import threading
import time
from pathlib import Path

import tornado.web
from jupyter_core.paths import jupyter_data_dir
from jupyter_server.base.handlers import APIHandler

from .chatsight import is_summaries_enabled

LIMIT = 32768
DAY = 86400000
_lock = threading.Lock()
# One Jupyter server per student. Bound writes even if a tab loops.
_writes = deque(maxlen=30)
QUESTIONS = {
    "study-design": ["13.7", "13.13"],
    "expressions": ["02.3", "02.10"],
    "arrays": ["03.16", "03.18"],
    "indexing": ["04.2", "04.6"],
    "filtering": ["05.5", "05.28"],
    "aggregation": ["05.19", "05.35", "09.42", "09.26"],
    "visualization": ["06.11", "06.1"],
    "histograms": ["07.32:1", "07.32:3", "07.32:2", "07.39", "07.3:1", "07.3:2"],
    "functions": ["08.1", "08.2"],
    "merging": ["09.18", "09.36", "09.32", "09.28"],
    "iteration": ["10.7", "10.11"],
    "probability": ["11.3", "11.37"],
    "simulation": ["12.4", "18.1"],
    "sampling": ["13.3", "13.2"],
    "bootstrap": ["14.2", "14.4"],
    "intervals": ["15.4", "17.17"],
    "standardization": ["16.4", "16.17"],
    "clt": ["18.17", "17.10"],
    "sample-size": ["18.2:1", "18.13", "18.10"],
    "hypotheses": ["19.1", "19.6:1"],
    "tvd": ["21.11:1", "21.13"],
    "test-decisions": ["20.16:2", "21.11:2"],
    "permutation": ["22.9:1", "22.9:2"],
    "correlation": ["23.1", "23.2"],
    "regression": ["24.4", "24.16"],
    "residuals": ["25.10:1", "25.10:2"],
}


def store_path():
    # Same private home as the HW summaries. Never accept a student ID from JS.
    root = os.environ.get("DSC10_CHATSIGHT_HISTORY_DIR") or jupyter_data_dir()
    return Path(root) / "dsc10-chatsight" / "practice-fa26-v1.json"


def validate(event):
    if (not isinstance(event, dict) or set(event) != {"topic", "id", "score", "token"}
            or not isinstance(event["topic"], str)
            or event["id"] not in QUESTIONS.get(event["topic"], ())
            or type(event["score"]) is not int or event["score"] not in (0, 1, 2)
            or not isinstance(event["token"], str)
            or not re.fullmatch("[a-f0-9]{16}", event["token"])):
        raise tornado.web.HTTPError(400)


def update(data, event, now):
    topic = event["topic"]
    old = data.get(topic, {})
    tokens = old.get("tokens", [])
    if event["token"] in tokens:
        return False
    score = event["score"]
    streak = min(old.get("streak", 0) + 1, 3) if score == 2 else 0
    days = 0 if score == 0 else 1 if score == 1 else (0, 2, 4, 7)[streak]
    data[topic] = dict(id=event["id"], streak=streak, at=now, due=now + days * DAY,
                       scores=(old.get("scores", []) + [score])[-20:],
                       tokens=(tokens + [event["token"]])[-20:])
    return True


def history(event=None, clear=False):
    if event is not None:
        validate(event)
    path = store_path()
    with _lock:
        if clear:
            path.unlink(missing_ok=True)
            return {}
        try:
            with path.open("rb") as f:
                raw = f.read(LIMIT + 1)
            if len(raw) > LIMIT:
                raise ValueError()
            data = json.loads(raw)
            if not isinstance(data, dict) or data.keys() - QUESTIONS.keys():
                raise ValueError()
        except FileNotFoundError:
            data = {}
        if event is not None and update(data, event, int(time.time() * 1000)):
            now = time.monotonic()
            if len(_writes) == _writes.maxlen and now - _writes[0] < 60:
                raise tornado.web.HTTPError(429)
            _writes.append(now)
            payload = json.dumps(data, separators=(",", ":")).encode()
            if len(payload) > LIMIT:
                raise ValueError()
            path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
                tmp = Path(f.name)
                try:
                    f.write(payload)
                    f.close()
                    os.replace(tmp, path)
                finally:
                    tmp.unlink(missing_ok=True)
        return data


class PracticeHistoryHandler(APIHandler):
    def respond(self, event=None, clear=False):
        self.set_header("Cache-Control", "no-store")
        owner = os.environ.get("JUPYTERHUB_USER")
        if owner and self.current_user.username != owner:
            raise tornado.web.HTTPError(403)
        if not is_summaries_enabled() and not clear:
            raise tornado.web.HTTPError(503)
        try:
            data = history(event, clear)
            topics = sorted(data, key=lambda t: data[t]["at"], reverse=True)
            self.finish(dict(
                log={t: data[t]["scores"] for t in topics},
                reviews={t: dict(id=r["id"], score=r["scores"][-1], streak=r["streak"],
                                 at=r["at"], due=r["due"]) for t, r in data.items()}
            ))
        except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError):
            raise tornado.web.HTTPError(503) from None

    @tornado.web.authenticated
    def get(self):
        self.respond()

    @tornado.web.authenticated
    def post(self):
        if len(self.request.body) > 256:
            raise tornado.web.HTTPError(413)
        event = self.get_json_body()
        if event is None:
            raise tornado.web.HTTPError(400)
        self.respond(event)

    @tornado.web.authenticated
    def delete(self):
        self.respond(clear=True)
