from collections import deque
import json
from pathlib import Path

import pytest
from tornado.httpclient import HTTPClientError

from dsc10_tutor_jlab_backend import practice_history as ph

ROUTE = ("dsc10-tutor-jlab-backend", "chatsight", "practice")


def attempt(i, topic="histograms"):
    return dict(topic=topic, id=ph.QUESTIONS[topic][0], score=i % 3, token=f"{i:016x}")


def test_bank():
    bank = json.loads((Path(__file__).parents[2] / "dashboard/bank.json").read_text())
    assert ph.QUESTIONS == {k: [p["id"] for p in v] for k, v in bank.items()}


def test_full_quarter(tmp_path, monkeypatch):
    monkeypatch.setenv("DSC10_CHATSIGHT_HISTORY_DIR", str(tmp_path))
    clock = iter(range(0, 100000, 5))
    monkeypatch.setattr(ph, "_writes", deque(maxlen=30))
    from types import SimpleNamespace
    monkeypatch.setattr(ph, "time", SimpleNamespace(
        monotonic=lambda: next(clock), time=ph.time.time))
    for i in range(100):
        for topic in ph.QUESTIONS:
            data = ph.history(attempt(i, topic))
    path = ph.store_path()
    print("Practice bytes:", path.stat().st_size, "allocated:", path.stat().st_blocks * 512)
    assert path.stat().st_size < ph.LIMIT
    assert path.stat().st_mode & 0o777 == 0o600
    assert len(list(path.parent.iterdir())) == 1
    for record in data.values():
        assert record["scores"] == [i % 3 for i in range(80, 100)]
        assert len(record["tokens"]) == 20
    path.write_bytes(b"x" * (ph.LIMIT + 1))
    with pytest.raises(ValueError):
        ph.history(attempt(101))
    assert path.stat().st_size == ph.LIMIT + 1


async def test_practice(jp_fetch, tmp_path, monkeypatch):
    monkeypatch.setenv("DSC10_CHATSIGHT_HISTORY_DIR", str(tmp_path))

    monkeypatch.setattr(ph, "_writes", deque(maxlen=30))

    async def post(event):
        res = await jp_fetch(*ROUTE, method="POST", body=json.dumps(event))
        return json.loads(res.body)

    for event in [dict(attempt(0), text="answer"), dict(attempt(0), score=True),
                  dict(attempt(0), id="04.2"), dict(attempt(0), topic="unknown")]:
        with pytest.raises(HTTPClientError) as exc:
            await post(event)
        assert exc.value.code == 400
    assert not ph.store_path().exists()
    for i, days in zip([0, 1, 2, 5, 8], [0, 1, 2, 4, 7]):
        data = await post(attempt(i))
        assert data == await post(attempt(i))
        r = data["reviews"]["histograms"]
        assert r["due"] - r["at"] == days * ph.DAY
    assert data["log"] == {"histograms": [0, 1, 2, 2, 2]}
    assert json.loads((await jp_fetch(*ROUTE)).body) == data
    for i in range(10, 35):
        await post(attempt(i))
    with pytest.raises(HTTPClientError) as exc:
        await post(attempt(35))
    assert exc.value.code == 429
    monkeypatch.setenv("DSC10_CHATSIGHT_DISABLE_SUMMARIES", "1")
    with pytest.raises(HTTPClientError) as exc:
        await post(attempt(3))
    assert exc.value.code == 503
    await jp_fetch(*ROUTE, method="DELETE")
    assert not ph.store_path().exists()
