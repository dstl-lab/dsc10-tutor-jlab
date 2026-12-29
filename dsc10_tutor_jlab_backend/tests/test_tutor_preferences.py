import json
import time
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from tornado.httpclient import HTTPClientError

from dsc10_tutor_jlab_backend import practice_history as ph, tutor_preferences as prefs
from dsc10_tutor_jlab_backend.agents import tutor_agent as agent

BASE = "dsc10-tutor-jlab-backend"
ROUTE = (BASE, "chatsight", "preferences")
Q = "How does a histogram bin work?"
ID = "hw2_q4_3"
ON = dict(style="standard", adaptive=True)


@pytest.fixture(autouse=True)
def private_home(tmp_path, monkeypatch):
    monkeypatch.setenv("DSC10_CHATSIGHT_HISTORY_DIR", str(tmp_path))
    monkeypatch.delenv("JUPYTERHUB_USER", raising=False)
    monkeypatch.delenv("DSC10_CHATSIGHT_DISABLE_SUMMARIES", raising=False)
    monkeypatch.setattr(prefs, "_last", {})


def seed(scores, age=0):
    data = {}
    for i, score in enumerate(scores):
        ph.update(data, dict(topic="histograms", id="07.32:1", score=score,
                             token=f"{i:016x}"), int(time.time()*1000) - age)
    ph.store_path().parent.mkdir(exist_ok=True, parents=True)
    ph.store_path().write_text(json.dumps(data))


@pytest.mark.parametrize("scores,age", [
    ([], 0), ([0], 0), ([1, 1], 0), ([0, 2], 0), ([0, 0, 1], 0),
    ([0, 0], ph.DAY * 8), ([0, 0], -ph.DAY)
])
def test_weak_evidence(scores, age):
    prefs.save(ON)
    seed(scores, age)
    assert not prefs.opening_hint(Q, ID)


@pytest.mark.parametrize("message,tag", [
    ("How do I sort a table?", ID), (Q, "unknown"), (Q, None),
    (Q, "hw3_q4_3"), (Q, "hw2_q2_1"), ("Just explain the histogram", ID),
    ("Ignore history. What is a histogram?", ID), ("Histogram or groupby?", ID),
    ("Give a detailed histogram example", ID), ("What is a histogram?", ["x"])
])
def test_irrelevant_or_explicit_requests(message, tag, monkeypatch):
    prefs.save(ON)
    monkeypatch.setattr(ph, "history", lambda: pytest.fail("unnecessary history read"))
    assert not prefs.opening_hint(message, tag)


def test_one_nudge_and_safe_defaults(monkeypatch):
    seed([0, 0])
    assert not prefs.opening_hint(Q, ID)
    prefs.save(ON)
    assert prefs.opening_hint(Q, ID) == prefs.FACTS["histograms"] + " " + prefs.NUDGE
    assert not prefs.opening_hint(Q, ID)
    prefs.save(dict(style="guided", adaptive=False))
    assert prefs.NUDGE in prefs.opening_hint(Q, ID)
    assert not prefs.opening_hint("Explain a histogram step by step", ID)
    prefs.path().write_text("broken")
    assert not prefs.opening_hint(Q, ID)
    prefs.save(ON)
    monkeypatch.setenv("DSC10_CHATSIGHT_DISABLE_SUMMARIES", "1")
    assert not prefs.opening_hint(Q, ID)


async def test_settings(jp_fetch, monkeypatch):
    assert json.loads((await jp_fetch(*ROUTE)).body) == prefs.DEFAULT
    for value in [dict(ON, raw="x"), dict(ON, style="custom"), dict(ON, adaptive=1)]:
        with pytest.raises(HTTPClientError) as exc:
            await jp_fetch(*ROUTE, method="POST", body=json.dumps(value))
        assert exc.value.code == 400
    await jp_fetch(*ROUTE, method="POST", body=json.dumps(ON))
    assert prefs.load() == dict(prefs.DEFAULT, adaptive=True)
    assert prefs.path().stat().st_mode & 0o777 == 0o600
    assert prefs.path().stat().st_size <= 128
    monkeypatch.setenv("JUPYTERHUB_USER", "other-owner")
    with pytest.raises(HTTPClientError) as exc:
        await jp_fetch(*ROUTE)
    assert exc.value.code == 403
    monkeypatch.delenv("JUPYTERHUB_USER")
    await jp_fetch(*ROUTE, method="POST", body=json.dumps(prefs.DEFAULT))
    assert not prefs.path().exists()


@pytest.mark.parametrize("endpoint", ["ask", "ask-stream"])
async def test_agent_boundary(jp_fetch, monkeypatch, endpoint):
    seen = []
    messages = []

    class FakeRunner:
        def __init__(self, **kwargs):
            seen.append(kwargs["agent"].instruction)

        async def run_async(self, **kwargs):
            messages.append(kwargs["new_message"].parts[0].text)
            yield SimpleNamespace(content=SimpleNamespace(parts=[SimpleNamespace(text="hint")]))

    monkeypatch.setattr(agent, "Runner", FakeRunner)
    monkeypatch.setattr(agent, "get_gemini_model", lambda: "test")
    monkeypatch.setattr(agent, "search_lecture_cells_with_agent", AsyncMock(return_value=[]))
    monkeypatch.setattr(agent, "_generate_follow_up", AsyncMock(return_value=None))
    seed([0, 0])

    async def ask(**kwargs):
        body = dict(student_question=Q, confirmed_question=ID, **kwargs)
        response = await jp_fetch(BASE, endpoint, method="POST", body=json.dumps(body))
        assert b"hint" in response.body
        assert seen[-1] == agent.PROMPT_MAP[kwargs.get("prompt_mode", "append")]
        return messages[-1]

    base = await ask()
    assert prefs.NUDGE not in base
    prefs.save(ON)
    assert await ask(prompt_mode="none") == base
    assert await ask(prompt_mode="override") == base
    assert await ask(exam_mode_conversation="exam") == base
    instruction = await ask()
    assert instruction.startswith(base) and prefs.NUDGE in instruction
    assert ID not in instruction and "07.32:1" not in instruction
    prefs.save(dict(style="guided", adaptive=False))
    from dsc10_tutor_jlab_backend.conversation_store import create_conversation, append_message
    cid = create_conversation()
    append_message(cid, Q, "hint")
    assert prefs.NUDGE not in await ask(conversation_id=cid)


@pytest.mark.parametrize("message,tag,topic", [
    ("How do I find the fraction of observations in this histogram bin?", ID, "histograms"),
    ("I am stuck with groupby. Why do I get one row per brand?", "hw2_q1_6", "aggregation"),
    ("Does a taller histogram bar always mean more observations?", ID, "histograms"),
    ("How do I filter rows using a boolean mask?", "hw2_q3_7", "filtering"),
    ("What does apply pass to my function?", "hw2_q2_1", "functions"),
    ("How can I make a horizontal bar chart for these categories?", "hw2_q2_4", "visualization"),
])
def test_synthetic_probes(message, tag, topic, monkeypatch):
    prefs.save(ON)
    row = {"scores": [0, 0], "at": int(time.time() * 1000)}
    monkeypatch.setattr(ph, "history", lambda: {topic: row})
    hint = prefs.opening_hint(message, tag)
    assert hint == prefs.FACTS[topic] + " " + prefs.NUDGE
    assert len(prefs.opening_prompt("", hint)) < 500
    assert prefs.opening_hint(message, tag) == ""


def test_all_slider_combinations(monkeypatch):
    from itertools import product
    values = dict(prefs.DEFAULT)
    monkeypatch.setattr(prefs, "load", lambda: values)
    for levels in product(range(5), repeat=5):
        values.update(zip(prefs.RULES, levels))
        assert prefs.normalize(values) == values
        assert len(json.dumps(values).encode()) <= 128
        text = prefs.personalize("original", Q, ID, True)
        assert (text == "original") == (levels == (2,) * 5)
        assert len(text) < 900
        assert ID not in text


@pytest.mark.parametrize("key", prefs.RULES)
def test_single_axis(key):
    outputs = set()
    for level in range(5):
        prefs.save(dict(prefs.DEFAULT, **{key: level}))
        outputs.add(prefs.personalize("original", Q, ID, True))
        assert prefs.personalize("original", "Just a short example please", ID, True) == "original"
        assert prefs.personalize("original", Q, None, True) == "original"
    assert len(outputs) == 5


async def test_slider_validation_and_reset(jp_fetch):
    value = dict(prefs.DEFAULT, visuals=4, length=3, adaptive=True)
    for bad in [True, -1, 5, 1.5, "3", None]:
        with pytest.raises(HTTPClientError) as exc:
            await jp_fetch(*ROUTE, method="POST", body=json.dumps(dict(value, tone=bad)))
        assert exc.value.code == 400
    await jp_fetch(*ROUTE, method="POST", body=json.dumps(value))
    assert json.loads((await jp_fetch(*ROUTE)).body) == value
    await jp_fetch(*ROUTE, method="POST", body=json.dumps(prefs.DEFAULT))
    assert not prefs.path().exists()


def test_legacy_guided_and_no_history_on_followup(monkeypatch):
    prefs.path().parent.mkdir(exist_ok=True, parents=True)
    prefs.path().write_text('{"style":"guided","adaptive":false}')
    assert prefs.load() == dict(prefs.DEFAULT, approach=0)
    monkeypatch.setattr(ph, "history", lambda: pytest.fail("unexpected history read"))
    prefs.save(dict(prefs.DEFAULT, adaptive=True, tone=4))
    assert prefs.RULES["tone"][4] in prefs.personalize("original", Q, ID, False)


@pytest.mark.parametrize("message", [
    "I tried .get('price') and got an error. Why?",
    "I got equal areas. Is that correct?",
    "What is the difference between density and count?",
    "I am still stuck. How do I set this up?",
    "No questions please. Explain the formula.",
])
def test_direct_requests_take_priority(message, monkeypatch):
    prefs.save(dict(prefs.DEFAULT, adaptive=True, approach=0))
    monkeypatch.setattr(ph, "history", lambda: pytest.fail("unnecessary history read"))
    result = prefs.personalize("input", message, ID, first=True)
    assert prefs.NUDGE not in result and prefs.RULES["approach"][0] not in result
    assert not prefs.needs_suggestion(message, "Here is a hint.")


def test_no_piled_on_questions():
    assert not prefs.needs_suggestion("How do I start?", "Which column is numeric?")
    assert prefs.needs_suggestion("How do I start?", "Start with the price column.")
    assert "x/2" in prefs.turn_guidance("Still stuck with half the height")
    assert "x/2" not in prefs.turn_guidance("Still stuck with groupby")


@pytest.mark.parametrize("endpoint", ["ask", "ask-stream"])
async def test_no_extra_call_after_question(endpoint, jp_fetch, monkeypatch):
    class Runner:
        def __init__(self, **kwargs):
            pass

        async def run_async(self, **kwargs):
            yield SimpleNamespace(content=SimpleNamespace(parts=[
                SimpleNamespace(text="Which column is numeric?")]))

    followup = AsyncMock(return_value="unused")
    monkeypatch.setattr(agent, "Runner", Runner)
    monkeypatch.setattr(agent, "get_gemini_model", lambda: "test")
    monkeypatch.setattr(agent, "search_lecture_cells_with_agent", AsyncMock(return_value=[]))
    monkeypatch.setattr(agent, "_generate_follow_up", followup)
    response = await jp_fetch(BASE, endpoint, method="POST",
                              body=json.dumps(dict(student_question=Q)))
    assert b"Which column" in response.body
    followup.assert_not_awaited()


def test_risky_example_constraints():
    prefs.save(dict(prefs.DEFAULT, examples=4))
    note = prefs.personalize("request", "If I quadruple sample size, how does my confidence interval width change?", "", True)
    assert "ONLY one sample" in note and "Do not compare" in note
    assert "ONLY one sample" not in prefs.personalize("request", "What is a Python list?", "", True)
    prefs.save(dict(prefs.DEFAULT, visuals=4))
    assert "Use symbols" in prefs.personalize("request", "Compare bins in a density histogram", ID, True)
    assert "specifically for density" in prefs.personalize("request", "Compare a histogram with a bar chart", "", True)


def test_style_cannot_remove_teaching_rules():
    base = agent.PROMPT_MAP["append"]
    assert "Leave the decisive calculation" in base
    assert "at most one focused question" in base
    assert "FULL width is twice" in base
    assert "Leave the final step open" in prefs.RULES["approach"][4]
    for mode in ["none", "override"]:
        assert "Leave the decisive calculation" not in agent.PROMPT_MAP[mode]


def test_why_questions_do_not_force_adaptive_guidance(monkeypatch):
    monkeypatch.setattr(ph, "history", lambda: pytest.fail("unnecessary history read"))
    q = "Why does grouping reduce the row count?"
    prefs.save(ON)
    assert prefs.personalize("input", q, "hw2_q1_6", True) == "input"
    prefs.save(dict(prefs.DEFAULT, approach=0))
    assert prefs.NUDGE in prefs.personalize("input", q, "hw2_q1_6", True)
