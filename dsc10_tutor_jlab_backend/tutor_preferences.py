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

DEFAULT = {"style": "standard", "adaptive": False}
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
    "histograms": "If the axis is unspecified, first distinguish count from density. Count histograms use height for counts. "
                  "Density is fraction per unit. Only AREA (density times width) gives the bin fraction, never density alone. "
                  "Unequal widths can reverse height comparisons.",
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


def valid(value):
    return (isinstance(value, dict) and value.keys() == DEFAULT.keys()
            and isinstance(value["style"], str) and value["style"] in {"standard", "guided"}
            and type(value["adaptive"]) is bool
            and not (value["adaptive"] and value["style"] == "guided"))


def load():
    try:
        with path().open("rb") as f:
            raw = f.read(129)
    except FileNotFoundError:
        return DEFAULT
    if len(raw) > 128 or not valid(value := json.loads(raw)):
        raise ValueError("Invalid tutor settings")
    return value


def save(value):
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
        value = self.get_json_body()
        if not valid(value):
            raise tornado.web.HTTPError(400)
        try:
            save(value)
        except OSError:
            raise tornado.web.HTTPError(503) from None
        self.set_header("Cache-Control", "no-store")
        self.finish(value)


def opening_hint(question, confirmed):
    """Return only fixed guidance. Never interpolate a student record into a prompt."""
    if not is_summaries_enabled() or SKIP.search(question):
        return ""
    try:
        prefs = load()
        guided = prefs["style"] == "guided"
        if not guided and not prefs["adaptive"]:
            return ""
        topic = QUESTIONS.get(confirmed) if isinstance(confirmed, str) else None
        matches = [k for k, (_, terms) in TOPICS.items()
                   if re.search(r"\b(?:" + terms + r")\b", question, re.I)]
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
