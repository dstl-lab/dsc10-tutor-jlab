"""Opt-in tutoring defaults for a private single-user DSC 10 server."""
import json
import os
import re
import tempfile
import threading
import time

import tornado.web
from jupyter_server.base.handlers import APIHandler

from . import practice_history
from .chatsight import is_summaries_enabled

# Only fixed, bounded instructions reach the model. The center is a no-op.
RULES = {
    "length": (
        "One sentence of at most 25 words.",
        "Prefer two or three short sentences.",
        "",
        "Add a short explanation of why the step works.",
        "Explain the reasoning in small ordered steps, without solving the assignment.",
    ),
    "approach": (
        "Ask one short guiding question about the next step, then pause.",
        "Start with a guiding question, followed by a small clue if useful.",
        "",
        "Lead with a conceptual hint before asking any question.",
        "Explain the concept directly without a closing question or giving away a solution.",
    ),
    "examples": (
        "Skip examples unless requested.",
        "Use an example only if essential.",
        "",
        "Prefer one small analogous example with different inputs when useful.",
        "Start with a tiny worked analogy using different numbers if applicable.",
    ),
    "visuals": (
        "Use words instead of diagrams unless requested.",
        "Use diagrams only if essential.",
        "",
        "Consider a compact Markdown table or labeled text diagram for comparisons.",
        "Start with a compact Markdown table or labeled text diagram if the idea is visual.",
    ),
    "tone": (
        "Be direct and respectful. Skip praise and introductory remarks.",
        "Keep a matter-of-fact tone.",
        "",
        "Use a warm conversational tone.",
        "Use a friendly invitation to work together. Avoid praise and flattery.",
    ),
}
DEFAULT = {**dict.fromkeys(RULES, 2), "adaptive": False}

# Only questions whose topic can be confirmed from the current message.
TOPICS = {
    "aggregation": (("1_6", "2_3"), r"groupby|grouping|grouped|group by"),
    "functions": (("1_8", "2_1", "3_2", "3_4"), r"apply|functions?"),
    "visualization": (("2_4",), r"bar chart|bar plot|barh"),
    "filtering": (("3_7",), r"filter|filtering|boolean mask"),
    "histograms": (("4_1", "4_2", "4_3"), r"histograms?|bin width|density histogram"),
}
QUESTIONS = {"hw2_q" + q: topic for topic, (ids, _) in TOPICS.items() for q in ids}
SKIP = re.compile(
    r"\b(?:ignore|forget|instead|just|only|without|no|never|avoid|stop|skip|"
    r"don't|don’t|do not|briefly|brief|concise|short|detailed|detail|in depth|"
    r"step.by.step|example[s]?|one sentence|directly|code|syntax|explain|answer|definition|exam|quiz|midterm|final)\b", re.I
)
NUDGE = "Output ONLY one short guiding question grounded in these facts, with no explanation."
FACTS = {
    "histograms": "For density histograms, height = fraction per unit, width x height = fraction. "
                  "Check the axis if unspecified.",
    "aggregation": "Grouping puts equal keys together. Aggregation gives one row per distinct "
                   "key. For example, A, A, B become two groups.",
    "functions": "Series.apply passes individual values to a function, one at a time.",
    "filtering": "A boolean mask keeps the rows where the condition is true.",
    "visualization": "A horizontal bar chart pairs each category with its numerical value.",
}
_lock = threading.Lock()
_last = {}


def path():
    return practice_history.store_path().with_name("tutor-fa26-v1.json")


def normalize(value):
    if not isinstance(value, dict) or type(value.get("adaptive")) is not bool:
        raise ValueError("Invalid tutor settings")
    # Read the original pilot files without requiring an upgrade on disk.
    if value.keys() == {"style", "adaptive"} and value["style"] in ("guided", "standard"):
        return dict(DEFAULT, adaptive=value["adaptive"],
                    approach=0 if value["style"] == "guided" else 2)
    if value.keys() != DEFAULT.keys() or any(
        type(value[k]) is not int or not 0 <= value[k] <= 4 for k in RULES
    ):
        raise ValueError("Invalid tutor settings")
    return value


def load():
    try:
        with path().open("rb") as f:
            raw = f.read(129)
    except FileNotFoundError:
        return DEFAULT
    if len(raw) > 128:
        raise ValueError("Invalid tutor settings")
    return normalize(json.loads(raw))


def save(value):
    value = normalize(value)
    target = path()
    if value == DEFAULT:
        target.unlink(missing_ok=True)
        return
    target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as f:
        try:
            f.write(json.dumps(value).encode())
            f.close()
            os.replace(f.name, target)
        finally:
            if os.path.exists(f.name):
                os.unlink(f.name)


def owner_allowed(handler):
    owner = os.environ.get("JUPYTERHUB_USER")
    return not owner or handler.current_user.username == owner


class TutorPreferencesHandler(APIHandler):
    @tornado.web.authenticated
    def get(self):
        self.set_header("Cache-Control", "no-store")
        if not owner_allowed(self):
            raise tornado.web.HTTPError(403)
        try:
            self.finish(load())
        except (ValueError, OSError):
            raise tornado.web.HTTPError(503) from None

    @tornado.web.authenticated
    def post(self):
        if not owner_allowed(self):
            raise tornado.web.HTTPError(403)
        if len(self.request.body) > 128:
            raise tornado.web.HTTPError(413)
        try:
            value = normalize(self.get_json_body())
        except ValueError:
            raise tornado.web.HTTPError(400) from None
        try:
            save(value)
        except OSError:
            raise tornado.web.HTTPError(503) from None
        self.set_header("Cache-Control", "no-store")
        self.finish(value)


def matching_topics(question):
    return [k for k, (_, terms) in TOPICS.items()
            if re.search(r"\b(?:" + terms + r")\b", question, re.I)]


def opening_hint(question, confirmed, prefs=None):
    """Return only fixed guidance. Never interpolate a student record into a prompt."""
    if not is_summaries_enabled() or SKIP.search(question):
        return ""
    try:
        prefs = load() if prefs is None else prefs
        guided = prefs["approach"] == 0 and all(
            prefs[k] == 2 for k in RULES if k != "approach"
        )
        if not guided and prefs["approach"] != 2:
            return ""
        if not guided and not prefs["adaptive"]:
            return ""
        topic = QUESTIONS.get(confirmed) if isinstance(confirmed, str) else None
        matches = matching_topics(question)
        fact = FACTS[matches[0]] if len(matches) == 1 else ""
        if guided:
            return (fact + " " + NUDGE).strip()
        if not topic or matches != [topic]:
            return ""
        now = int(time.time() * 1000)
        with _lock:
            if now - _last.get(topic, 0) < practice_history.DAY:
                return ""
            row = practice_history.history().get(topic)
            if (not row or not 0 <= now - row["at"] <= 7 * practice_history.DAY
                    or row["scores"][-2:] != [0, 0]):
                return ""
            _last[topic] = now
        return fact + " " + NUDGE
    except (ValueError, OSError, KeyError, TypeError, AttributeError):
        return ""


def opening_prompt(user_input, hint):
    if not hint:
        return user_input
    return (user_input + "\n\nFirst reply: prioritize the current request and course rules. "
            "No code, headings, history or references. " + hint)

# Explicit requests override saved defaults. No inference from grades or chat text.
OVERRIDE = re.compile(
    r"\b(?:ignore|forget|instead|just|only|without|skip|don't|don’t|do not|"
    r"briefly|brief|concise|short|detailed|detail|in depth|step.by.step|"
    r"examples?|one sentence|directly|diagram|draw|no questions|give me|"
    r"quiz|exam|midterm|final|no hints|hint only|be direct|be encouraging)\b", re.I
)


def personalize(user_input, question, confirmed, first):
    if (confirmed is None or not is_summaries_enabled()
            or not isinstance(question, str) or OVERRIDE.search(question)):
        return user_input
    try:
        prefs = load()
    except (OSError, ValueError):
        return user_input
    hint = opening_hint(question, confirmed, prefs) if first else ""
    if hint:
        return opening_prompt(user_input, hint)
    rules = []
    for key, levels in RULES.items():
        # A question-first opening takes precedence over optional elaboration.
        if prefs["approach"] == 0 and key in ("length", "examples", "visuals") and prefs[key] > 2:
            continue
        rule = levels[prefs[key]]
        if rule:
            rules.append(rule)
    if not rules:
        return user_input
    topics = matching_topics(question)
    grounding = FACTS[topics[0]] if len(topics) == 1 else ""
    return (user_input + "\n\nOptional format for this reply only. Course rules and explicit "
            "student requests take priority. No preamble or discussion of history. "
            "Use code only when needed. " + grounding + " "
            "Keep it focused. " + " ".join(rules))
