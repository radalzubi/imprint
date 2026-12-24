"""Finite hypothesis space and exact, nearest integer questions for Imprint."""
from __future__ import annotations

from dataclasses import dataclass, asdict
from itertools import product

from contract import (EFFECTS, LIMIT, PERMISSIONS, PRECONDITIONS, QUANTITIES,
                      decide, integer, valid_line, validate)

RULES = ("two_way", "three_way")
REPLIES = ("clear", "hold", "depends", "neither")


@dataclass(frozen=True)
class Line:
    ordered: int
    billed: int
    received: int | None
    returned: int | None = 0

    def __post_init__(self):
        if not valid_line(self.ordered, self.billed, self.received, self.returned):
            raise ValueError("Use whole units. Orders and bills start at 1. Returns cannot exceed receipts.")

    @classmethod
    def parse(cls, obj):
        if type(obj) is not dict or obj.keys() != set(QUANTITIES):
            raise ValueError("Expected exactly four quantity fields")
        return cls(**obj)

    @property
    def known(self):
        return self.received is not None and self.returned is not None


def context(tenant, tolerance):
    if tenant not in ("north", "south") or not integer(tolerance, 0, 20):
        raise ValueError("Choose a client and a tolerance of 0 through 20 units")


def predictions(line, tolerance):
    return {rule: decide({"policy": rule, "tolerance": tolerance}, **asdict(line))
            for rule in RULES}


def rank(a: Line, b: Line):
    """L1, then preserve order and bill, then deterministic lexicographic ties."""
    delta = (b.ordered - a.ordered, b.billed - a.billed, b.received - a.received)
    return sum(map(abs, delta)), abs(delta[0]), abs(delta[1]), delta


def _project(a, bill, tolerance, order_pass, receipt_pass, limit):
    """Fix the bill. Project order and receipt separately onto integer intervals."""
    threshold = bill - tolerance
    order = max(a.ordered, threshold) if order_pass else min(a.ordered, threshold - 1)
    threshold += a.returned
    receipt = max(a.received, threshold) if receipt_pass else min(a.received, threshold - 1)
    if 1 <= order <= limit and a.returned <= receipt <= limit:
        return Line(order, bill, receipt, a.returned)
    return None


def nearest(a: Line, tolerance: int, rules: tuple[str, ...] = RULES, *, limit=LIMIT):
    """Closest disagreement, or a decision reversal if the demo separated the rules.

    Hold returns fixed, since recorded returns may not be silently rewritten.
    For each combination of order and receipt gate outcomes, fixed-bill cost is
    |bill - old_bill| plus two nonnegative hinge functions. Between consecutive
    breakpoints the objective and its tie-breakers are affine. Checking only
    endpoints (including strict integer offsets) suffices. No search radius.
    """
    if not a.known or not rules:
        return None
    if not integer(tolerance, 0, 20) or rules not in (RULES, ("two_way",), ("three_way",)):
        raise ValueError("Unsupported question space")
    if not integer(limit, 1) or max(a.ordered, a.billed, a.received) > limit:
        raise ValueError("Invalid search domain")
    t = tolerance
    net = a.received - a.returned
    bills = {1, limit, a.billed, t + 1, t + 2, limit - a.returned + t,
             a.ordered + t, a.ordered + t + 1, net + t, net + t + 1}
    old = predictions(a, t)[rules[0]] == "clear"
    best = None
    for order_pass, receipt_pass in product((False, True), repeat=2):
        if len(rules) == 2:
            if not order_pass or receipt_pass:
                continue
        elif (order_pass and (rules[0] == "two_way" or receipt_pass)) == old:
            continue
        for bill in bills:
            if 1 <= bill <= limit:
                candidate = _project(a, bill, t, order_pass, receipt_pass, limit)
                if candidate and (best is None or rank(a, candidate) < rank(a, best)):
                    best = candidate
    return best


def infer(line: Line, observed: str, tolerance: int, answer=None):
    if observed not in ("clear", "hold") or (answer is not None and answer not in REPLIES):
        raise ValueError("Unexpected demonstration or response")
    if not integer(tolerance, 0, 20):
        raise ValueError("Invalid tolerance")
    prior = predictions(line, tolerance)
    fitted = tuple(rule for rule in RULES if prior[rule] == observed)
    trace = [{"action": "inspect_line", "line": asdict(line)},
             {"action": "record_quantity", "decision": observed}]
    state = dict(trace=trace, prior=prior, candidates=list(fitted), answer=answer,
                 question=None, selected=None, reason=None)
    if not line.known:
        state["reason"] = "missing"
        return state
    if not fitted:
        state["reason"] = "contradiction"
        return state
    case = nearest(line, tolerance, fitted)
    if case is None:
        state["reason"] = "no_witness"
        return state
    options = predictions(case, tolerance)
    state["question"] = dict(line=asdict(case), predictions=options, distance=rank(line, case)[0],
                             kind="split" if len(fitted) == 2 else "reversal")
    if answer is None:
        return state
    if answer in ("neither", "depends"):
        state["reason"] = answer
        return state
    remaining = [rule for rule in fitted if options[rule] == answer]
    if len(remaining) != 1:
        state["reason"] = "inconsistent"
        return state
    state["selected"] = remaining[0]
    # Disclose a third, unsupported policy before approval. An illustrative
    # scope probe is not a user demonstration and never enters the export.
    ordered = max(2, line.ordered)
    partial = Line(ordered, ordered - 1, ordered - 1)
    state["scope_probe"] = dict(line=asdict(partial),
                                decision=predictions(partial, tolerance)[remaining[0]])
    return state


def proposal(tenant, tolerance, revision, line, observed, answer):
    """Rebuild from the trace and answer. Never trust a client-supplied rule."""
    context(tenant, tolerance)
    analysis = infer(line, observed, tolerance, answer)
    if not analysis["selected"]:
        raise ValueError("Resolve the quantity rule first")
    return validate(dict(schema="workflow.v2", tenant=tenant, revision=revision,
                         policy=analysis["selected"], tolerance=tolerance,
                         preconditions=list(PRECONDITIONS), permissions=list(PERMISSIONS),
                         effects=list(EFFECTS), examples=[
                             dict(**asdict(line), decision=observed),
                             dict(**analysis["question"]["line"], decision=answer)]))
