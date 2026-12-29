import json
from tornado.httpclient import HTTPClientError

from dsc10_tutor_jlab_backend import chatsight


async def test_summaries_upsert_idempotent_and_aggregate(jp_fetch, tmp_path, monkeypatch):
    store_path = tmp_path / "summaries.json"
    monkeypatch.setenv("DSC10_CHATSIGHT_SUMMARY_PATH", str(store_path))

    row1 = {
        "slot": 100,
        "notebook": "hw2.ipynb",
        "task": "hw2_q1_1",
        "page": "page-a",
        "counts": [2, 4, 4, 0, 2, 1, 1, 1],
    }
    row2 = {
        "slot": 100,
        "notebook": "hw2.ipynb",
        "task": "hw2_q1_1",
        "page": "page-b",
        "counts": [1, 1, 1, 0, 0, 0, 0, 0],
    }

    res = await jp_fetch(
        "dsc10-tutor-jlab-backend",
        "chatsight",
        "summaries",
        method="POST",
        body=json.dumps({"rows": [row1, row2]}),
    )
    assert res.code == 200
    body = json.loads(res.body)
    assert body["accepted"] == 2
    assert body["total_rows"] == 2

    # Retry with same counts does not double-count; higher counts update via max.
    retry = {**row1, "counts": [3, 4, 4, 0, 2, 1, 1, 2]}
    res2 = await jp_fetch(
        "dsc10-tutor-jlab-backend",
        "chatsight",
        "summaries",
        method="POST",
        body=json.dumps({"rows": [retry, row2]}),
    )
    assert res2.code == 200

    get_res = await jp_fetch("dsc10-tutor-jlab-backend", "chatsight", "summaries")
    assert get_res.code == 200
    agg = json.loads(get_res.body)
    assert agg["hw"] == {"hw2_q1_1": [4, 5, 5, 0, 2, 1, 1, 2]}
    assert agg["row_count"] == 2


async def test_summaries_validation_and_kill_switch(jp_fetch, tmp_path, monkeypatch):
    store_path = tmp_path / "summaries.json"
    monkeypatch.setenv("DSC10_CHATSIGHT_SUMMARY_PATH", str(store_path))

    # Reject invalid invariant (errors > finished)
    try:
        await jp_fetch(
            "dsc10-tutor-jlab-backend",
            "chatsight",
            "summaries",
            method="POST",
            body=json.dumps(
                {
                    "rows": [
                        {
                            "slot": 1,
                            "notebook": "hw2.ipynb",
                            "task": "unknown",
                            "page": "p1",
                            "counts": [0, 1, 0, 1, 0, 0, 0, 0],
                        }
                    ]
                }
            ),
        )
        assert False, "Expected 400"
    except HTTPClientError as exc:
        assert exc.code == 400

    # Reject batch > MAX_BATCH_ROWS
    many = [
        {
            "slot": 1,
            "notebook": "hw2.ipynb",
            "task": f"q{i}",
            "page": "p1",
            "counts": [1, 0, 0, 0, 0, 0, 0, 0],
        }
        for i in range(chatsight.MAX_BATCH_ROWS + 1)
    ]
    try:
        await jp_fetch(
            "dsc10-tutor-jlab-backend",
            "chatsight",
            "summaries",
            method="POST",
            body=json.dumps({"rows": many}),
        )
        assert False, "Expected 413"
    except HTTPClientError as exc:
        assert exc.code == 413

    # Kill switch blocks writes without crashing reads
    monkeypatch.setenv("DSC10_CHATSIGHT_DISABLE_SUMMARIES", "1")
    try:
        await jp_fetch(
            "dsc10-tutor-jlab-backend",
            "chatsight",
            "summaries",
            method="POST",
            body=json.dumps(
                {
                    "rows": [
                        {
                            "slot": 1,
                            "notebook": "hw2.ipynb",
                            "task": "unknown",
                            "page": "p1",
                            "counts": [1, 0, 0, 0, 0, 0, 0, 0],
                        }
                    ]
                }
            ),
        )
        assert False, "Expected 503"
    except HTTPClientError as exc:
        assert exc.code == 503

    get_res = await jp_fetch("dsc10-tutor-jlab-backend", "chatsight", "summaries")
    assert get_res.code == 200
    assert json.loads(get_res.body)["enabled"] is False


async def test_dashboard_static_serving(jp_fetch, tmp_path, monkeypatch):
    dash_dir = tmp_path / "dash"
    (dash_dir / "assets").mkdir(parents=True)
    (dash_dir / "index.html").write_text(
        '<!doctype html><html lang="en"><body><script src="./assets/app.js"></script></body></html>',
        encoding="utf-8",
    )
    (dash_dir / "assets" / "app.js").write_text("console.log('ok');", encoding="utf-8")
    monkeypatch.setattr(chatsight, "_DASHBOARD_DIR", dash_dir)

    res = await jp_fetch("dsc10-tutor-jlab-backend", "chatsight", "app/")
    assert res.code == 200
    assert b'data-jlab="true"' in res.body

    js_res = await jp_fetch("dsc10-tutor-jlab-backend", "chatsight", "app", "assets/app.js")
    assert js_res.code == 200
    assert b"console.log('ok')" in js_res.body

    try:
        await jp_fetch("dsc10-tutor-jlab-backend", "chatsight", "app", "../summaries.json")
        assert False, "Expected 404"
    except HTTPClientError as exc:
        assert exc.code == 404


async def test_hw2_dashboard_scope(jp_fetch, tmp_path, monkeypatch):
    monkeypatch.setenv("DSC10_CHATSIGHT_SUMMARY_PATH", str(tmp_path / "local.json"))
    rows = [
        dict(slot=100, page="tab", notebook=name, task=task, counts=[1] + [0] * 7)
        for name, task in [
            ("hw2.ipynb", "unknown"),
            ("hw3.ipynb", "unknown"),
            ("hw3.ipynb", "q1_1"),
            ("HW2.ipynb", "q1_1"),
            ("renamed.ipynb", "hw2_q1_1"),
        ]
    ]
    chatsight.upsert_summary_batch(json.dumps({"rows": rows}).encode())
    response = await jp_fetch(
        "dsc10-tutor-jlab-backend", "chatsight", "summaries", params={"assignment": "hw2"}
    )
    assert json.loads(response.body)["hw"] == {
        "unknown": [1] + [0] * 7,
        "hw2_q1_1": [2] + [0] * 7,
    }


def test_replay_skips_disk_write(tmp_path, monkeypatch):
    path = tmp_path / "summaries.json"
    monkeypatch.setenv("DSC10_CHATSIGHT_SUMMARY_PATH", str(path))
    row = dict(slot=123, notebook="hw2.ipynb", page="test", task="hw2_q3_2",
               counts=[2, 1, 1, 0, 1, 1, 0, 2])

    def send():
        return chatsight.upsert_summary_batch(json.dumps({"rows": [row]}).encode())

    initial = send()
    def unexpected(*args):
        raise AssertionError("a replay must not rewrite the file")

    monkeypatch.setattr(chatsight, "_write_store", unexpected)
    assert send() == initial
    row["counts"][7] = 1
    assert send() == initial
    assert chatsight.read_aggregated_summaries(hw2_only=True)["hw"]["hw2_q3_2"][7] == 2
