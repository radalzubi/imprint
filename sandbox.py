"""An isolated, declarative quantity portal with independently wired controls."""
from __future__ import annotations

from contextlib import closing
from dataclasses import asdict, dataclass
import sqlite3

from contract import decide, validate
from synthesis import Line


@dataclass(frozen=True)
class Control:
    element: str
    label: str
    intent: str
    actual: str


ORIGINAL = (Control("clear", "Clear quantity", "clear", "clear"),
            Control("hold", "Place hold", "hold", "hold"))
MOVED = (Control("exception", "Flag for review", "hold", "hold"),
         Control("verify", "Mark matched", "clear", "clear"))
SCREENS = {
    "classic": ORIGINAL,
    "moved": MOVED,
    "ambiguous": MOVED + (Control("second", "Match again", "clear", "clear"),
                           Control("later", "Flag later", "hold", "hold")),
    "miswired": (Control("clear", "Clear quantity", "clear", "hold"),
                 Control("hold", "Place hold", "hold", "clear")),
    "changed": ORIGINAL,
}


def _perform(tenant, control, decision):
    """Exercise a real local write and verify the downstream state before commit."""
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("""CREATE TABLE checks (tenant TEXT, line TEXT, result TEXT
                   CHECK (result IN ('clear','hold')), PRIMARY KEY(tenant, line))""")
        db.execute("BEGIN")
        db.execute("INSERT INTO checks VALUES (?, 'L-041', ?)", (tenant, control.actual))
        observed = db.execute("SELECT tenant, line, result FROM checks").fetchall()
        verified = observed == [(tenant, "L-041", decision)]
        if verified:
            db.commit()
        else:
            db.rollback()
        persisted = db.execute("SELECT result FROM checks WHERE tenant=? AND line='L-041'",
                               (tenant,)).fetchone()
        return dict(status="verified" if verified else "rolled_back", observed=observed[0][2],
                    saved=persisted[0] if persisted else None, writes=int(persisted is not None))


def replay(workflow: dict, tenant: str, line: Line, layout: str, repair=False):
    """Only stable intent can propose a new target. The label grants no access."""
    w = validate(workflow)
    if w["tenant"] != tenant or w["schema"] != "workflow.v2":
        raise ValueError("Workflow is outside this sandbox")
    if type(layout) is not str or layout not in SCREENS or type(repair) is not bool:
        raise ValueError("Select a supported sandbox layout")
    controls = SCREENS[layout]
    decision = decide(w, **asdict(line))
    result = dict(layout=layout, line=asdict(line), expected=decision,
                  controls=[dict(element=c.element, label=c.label) for c in controls],
                  target=None, writes=0, saved=None, observed=None, missing=not line.known)
    # The changed fixture now requires a different quantity tolerance. This is
    # an external contract mismatch even if the current line would pass both.
    if layout == "changed":
        new = 0 if w["tolerance"] else 1
        return dict(result, status="rule_changed", new_tolerance=new)
    matches = [c for c in controls if c.intent == decision]
    if len(matches) != 1:
        return dict(result, status="ambiguous")
    c = matches[0]
    result.update(target=c.element, label=c.label)
    if c.element != decision and not repair:
        return dict(result, status="suggestion")
    result.update(_perform(tenant, c, decision))
    return result


def challenges(workflow: dict, tenant: str):
    """Preview fictional lines with the approved evaluator, without touching the portal."""
    rule = validate(workflow)
    if rule["schema"] != "workflow.v2" or rule["tenant"] != tenant:
        raise ValueError("Workflow is outside this sandbox")
    allowance = rule["tolerance"]
    limit = 96 + allowance
    cases = {
        "partial": Line(96, 32, 32),
        "returns": Line(96, 96, 96, 1),
        "missing": Line(96, 96, None),
        "limit": Line(96, limit, 96),
        "over": Line(96, limit + 1, 96),
    }
    results = {}
    for key, line in cases.items():
        quantities = asdict(line)
        net = line.received - line.returned if line.known else None
        receipt_check = rule["policy"] == "three_way" and line.known
        results[key] = dict(
            line=quantities,
            decision=decide(rule, **quantities),
            net=net,
            order_limit=line.ordered + allowance,
            receipt_limit=net + allowance if receipt_check else None,
        )
    return results
