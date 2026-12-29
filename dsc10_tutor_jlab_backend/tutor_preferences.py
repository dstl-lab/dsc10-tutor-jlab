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
        "At most 25 words. For an exercise, give the next step only.",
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
        "Explain the principle directly. Leave the final step open. No closing question.",
    ),
    "examples": (
        "Skip examples unless requested.",
        "Use an example only if essential.",
        "",
        "Prefer one small analogous example with different inputs when useful.",
        "Work ONE isolated operation on ONE unrelated input (one bin or one sample size). Never reuse the target ratio, multiplier or comparison.",
    ),
    "visuals": (
        "Use words instead of diagrams unless requested.",
        "Use diagrams only if essential.",
        "",
        "Consider a compact Markdown table or labeled text diagram for comparisons.",
        "Use a small Markdown table or diagram for a visual idea. Leave unknowns open.",
    ),
    "tone": (
        "Be direct and respectful. Skip praise and introductory remarks.",
        "Keep a matter-of-fact tone.",
        "",
        "Use a warm conversational tone.",
        "Use warm collaborative wording without praise, flattery or an extra closing line.",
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


# Avoid stacking another quiz on a request for verification or a definition.
VERIFY = re.compile(
    r"\b(?:is (?:that|this|my [\w ]{1,40}) (?:right|correct)|am i right|"
    r"check my|did i get (?:this|that) right|does (?:that|this) look right)\b", re.I
)
DEFINITION = re.compile(r"\b(?:define|what is the difference|what does .{1,60} mean)\b", re.I)
STUCK = re.compile(r"\b(?:still stuck|already (?:know|tried)|another hint|more help)\b", re.I)


def turn_guidance(question):
    if VERIFY.search(question):
        return "Check the proposed reasoning directly. State why it works or fix the first error. Stop without a new question."
    if STUCK.search(question):
        reminder = ("Half a quantity x means x/2, not 1/x. "
                    if re.search(r"\bhalf\b", question, re.I) else "")
        return ("Give one more concrete setup step. Check each quantity against its original "
                "description before using symbols. " + reminder +
                "Leave the final operation open. Do not repeat the previous question.")
    if DEFINITION.search(question):
        return "Define the terms and their relationship explicitly, then stop without a quiz."
    return ""


def example_guard(question, prefs):
    """Ground high-risk comparisons without replaying the student's calculation."""
    if prefs["approach"] == 0:
        return ""
    if prefs["examples"] >= 3 and re.search(r"\bconfidence intervals?\b", question, re.I):
        if re.search(r"\b(?:sample size|quadrupl\w*|doubl\w*|width)\b", question, re.I):
            return ("For a sample-size example, use ONLY one sample: n = 49 gives "
                    "sqrt(n) = 7. Stop there. Do not compare two sample sizes, "
                    "evaluate a change factor, or state the resulting width.")
    if prefs["visuals"] >= 3 and re.search(r"\bdensity histogram\b", question, re.I):
        return ("Use symbols for unknown widths and heights in the table, "
                "not invented numbers. Bin fractions must sum to at most one.")
    return ""


def personalize(user_input, question, confirmed, first):
    if confirmed is None or not is_summaries_enabled() or not isinstance(question, str):
        return user_input
    if re.search(r"\bbar charts?\b", question, re.I) and re.search(r"\bhistograms?\b", question, re.I):
        return (user_input + "\n\nUse categories versus numerical bins as the distinction. "
                "For a general chart comparison omit area and height. Discuss area only "
                "for a density axis: area gives proportion specifically for density histograms.")
    if OVERRIDE.search(question):
        return user_input
    guidance = turn_guidance(question)
    if guidance:
        return user_input + "\n\nTeaching guidance for this turn: " + guidance
    try:
        prefs = load()
    except (OSError, ValueError):
        return user_input
    # Do not let a saved Socratic style force another question after an attempt.
    if re.search(r"\b(?:i (?:tried|got|think|already|still)|what (?:does|is)|"
                 r"define|debug|error|explain|no more questions)\b", question, re.I):
        prefs = dict(prefs, adaptive=False, approach=max(2, prefs["approach"]))
    elif re.search(r"\bwhy\b", question, re.I):
        # Honor an explicitly chosen question-first style, never impose it from memory.
        prefs = dict(prefs, adaptive=False)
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
    guard = example_guard(question, prefs)
    if guard:
        rules.append(guard)
    if not rules:
        return user_input
    return (user_input + "\n\nOptional style for this turn. Keep the teaching boundaries. "
            + " ".join(rules))


def needs_suggestion(question, reply):
    """Leave space to respond and avoid a second model call on focused turns."""
    if not reply.strip() or "?" in reply or turn_guidance(question):
        return False
    return not re.search(
        r"\b(?:no (?:more )?questions?|no follow.up|just|only|one sentence|"
        r"briefly|concise|short answer|no hints|debug|error)\b", question, re.I)
