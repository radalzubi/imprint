"""Imprint. Only the local quantity sandbox can produce semantic trace events."""
from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass
import secrets
import threading
from time import monotonic

from contract import integer
from local_server import TTL, serve
from sandbox import challenges, replay
from synthesis import Line, context, infer, proposal


@dataclass
class Lesson:
    owner: str
    token: str
    tenant: str
    tolerance: int
    expires: float
    version: int = 1
    revision: int = 1
    line: Line | None = None
    observed: str | None = None
    answer: str | None = None
    approved: dict | None = None
    run: dict | None = None
    requires_full: bool = False

    def state(self):
        analysis = infer(self.line, self.observed, self.tolerance, self.answer) if self.line else None
        status = "recording"
        if self.requires_full:
            status = "unsupported"
        elif self.run and self.run["status"] == "rule_changed":
            status = "drift"
        elif self.approved:
            status = "approved"
        elif analysis:
            status = ("review" if analysis["selected"] else
                      "blocked" if analysis["reason"] else "question")
        return deepcopy(dict(id=self.token, tenant=self.tenant, version=self.version,
                             revision=self.revision, tolerance=self.tolerance, status=status,
                             analysis=analysis, run=self.run))

    def inspect(self, data):
        line = Line.parse(data["line"])
        infer(line, data["decision"], self.tolerance)
        if self.line:
            self.revision += 1
        self.line, self.observed = line, data["decision"]
        self.answer = self.approved = self.run = None

    def clarify(self, data):
        result = infer(self.line, self.observed, self.tolerance, data["decision"])
        if not result["question"] or not data["decision"]:
            raise ValueError("A feasible question and explicit answer are required")
        if self.approved:
            self.revision += 1
        self.answer, self.approved, self.run = data["decision"], None, None

    def approve(self, data):
        if data["confirmed"] is not True:
            raise ValueError("Acknowledge this rule and its limits first")
        workflow = proposal(self.tenant, self.tolerance, self.revision,
                            self.line, self.observed, self.answer)
        for example in workflow["examples"]:
            case = Line(**{k: v for k, v in example.items() if k != "decision"})
            outcome = replay(workflow, self.tenant, case, "classic")
            if outcome["status"] != "verified" or outcome["saved"] != example["decision"]:
                raise ValueError("The example failed isolated playback")
        self.approved, self.run = workflow, None

    def scope(self, data):
        if type(data["requires_full"]) is not bool:
            raise ValueError("Confirm whether full delivery is required")
        if self.approved:
            self.revision += 1
        self.approved = self.run = None
        self.requires_full = data["requires_full"]

    def discard(self, data):
        self.run = None

    def dry_run(self, data):
        run = replay(self.approved, self.tenant, Line.parse(data["line"]), data["layout"])
        if run["status"] == "rule_changed":
            self.approved = None
        self.run = run

    def repair(self, data):
        if data["confirmed"] is not True or not self.run or self.run["status"] != "suggestion":
            raise ValueError("Review the proposed control before testing it")
        # Never use a different target, line or layout supplied by the client.
        self.run = replay(self.approved, self.tenant, Line.parse(self.run["line"]),
                          self.run["layout"], repair=True)

    def reteach(self, data):
        if data["consent"] is not True:
            raise ValueError("Consent is required for the revised workflow")
        self.tolerance = self.run["new_tolerance"]
        self.revision += 1
        self.line = self.observed = self.answer = self.approved = self.run = None


def _shape(data, *fields):
    if type(data) is not dict or data.keys() != set(fields):
        raise ValueError("Unexpected local request fields")


RECORDED = {"question", "blocked", "review", "approved"}
COMMANDS = {
    "/api/record": ({"recording"}, ("line", "decision"), Lesson.inspect),
    "/api/edit": (RECORDED, ("line", "decision"), Lesson.inspect),
    "/api/answer": (RECORDED, ("decision",), Lesson.clarify),
    "/api/approve": ({"review"}, ("confirmed",), Lesson.approve),
    "/api/replay": ({"approved"}, ("line", "layout"), Lesson.dry_run),
    "/api/scope": ({"review", "approved", "unsupported"}, ("requires_full",), Lesson.scope),
    "/api/discard": ({"approved"}, (), Lesson.discard),
    "/api/repair": ({"approved"}, ("confirmed",), Lesson.repair),
    "/api/reteach": ({"drift"}, ("consent",), Lesson.reteach),
}


class Studio:
    """Bounded volatile lessons. A browser session owns its own object namespace."""
    def __init__(self, now=monotonic):
        self.now = now
        self.lock = threading.Lock()
        self.lessons = {}

    def end_session(self, session):
        with self.lock:
            for key in list(self.lessons):
                if key[0] == session:
                    del self.lessons[key]

    def __call__(self, path: str, data: dict, session: str):
        if type(session) is not str or not session:
            raise PermissionError
        with self.lock:
            now = self.now()
            for key in list(self.lessons):
                if self.lessons[key].expires <= now:
                    del self.lessons[key]
            if path == "/api/start":
                _shape(data, "consent", "tenant", "tolerance")
                if data["consent"] is not True:
                    raise ValueError("Enable sandbox recording to begin")
                context(data["tenant"], data["tolerance"])
                if (len(self.lessons) >= 256
                        or sum(item.owner == session for item in self.lessons.values()) >= 16):
                    raise ValueError("Session limit reached. Erase a lesson or restart the local app.")
                token = secrets.token_hex(16)
                lesson = Lesson(session, token, data["tenant"], data["tolerance"], now + TTL)
                self.lessons[(session, token)] = lesson
                return lesson.state()
            if type(data) is not dict or type(data.get("id")) is not str:
                raise ValueError("A local lesson is required")
            key = session, data["id"]
            lesson = self.lessons.get(key)
            if lesson is None:
                raise PermissionError
            if path == "/api/read":
                _shape(data, "id")
                return lesson.state()
            if not integer(data.get("version"), 1) or data["version"] != lesson.version:
                raise ValueError("This trace changed. Refresh the lesson before trying again.")
            if path == "/api/forget":
                _shape(data, "id", "version")
                del self.lessons[key]
                return {"forgotten": True}
            if path in ("/api/export", "/api/challenges"):
                _shape(data, "id", "version")
                if lesson.approved is None:
                    raise ValueError("Approval is required for this revision")
                if path == "/api/challenges":
                    return challenges(lesson.approved, lesson.tenant)
                return deepcopy(lesson.approved)
            if path not in COMMANDS:
                raise ValueError("Unknown studio action")
            allowed, fields, operation = COMMANDS[path]
            _shape(data, "id", "version", *fields)
            if lesson.state()["status"] not in allowed:
                raise ValueError("That action is unavailable in the current lesson")
            operation(lesson, data)
            lesson.version += 1
            return lesson.state()


dispatch = Studio()

if __name__ == "__main__":
    serve(8714, dispatch)
