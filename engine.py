"""Induce a proposed quantity-check rule from one example and one question."""
from __future__ import annotations

import argparse
import json
from dataclasses import asdict, dataclass
from itertools import product
from pathlib import Path
from typing import Iterable, Literal, TypedDict

Decision = Literal["clear", "hold"]
Policy = Literal["two_way", "three_way"]
OPTIONS: tuple[Policy, ...] = ("two_way", "three_way")


class Workflow(TypedDict):
    schema: Literal["workflow.v1"]
    policy: Policy
    tenant: Literal["north"]
    tolerance: Literal[0]


@dataclass(frozen=True)
class Line:
    ordered: int
    billed: int
    received: int

    def __post_init__(self) -> None:
        if any(type(q) is not int for q in (self.ordered, self.billed, self.received)):
            raise ValueError("Quantities must be integers")
        if self.ordered <= 0 or self.billed <= 0 or self.received < 0:
            raise ValueError("Positive order and bill and nonnegative receipt required")


@dataclass(frozen=True)
class Observation:
    line: Line
    decision: Decision

    def __post_init__(self) -> None:
        if self.decision not in ("clear", "hold"):
            raise ValueError("The operator must choose clear or hold")


DEMO = Observation(Line(96, 96, 96), "clear")


def predict(policy: Policy, line: Line) -> Decision:
    """Use zero tolerance, one SKU, a common unit and a matching unit price."""
    if policy not in OPTIONS:
        raise ValueError("Unknown policy")
    if line.billed > line.ordered:
        return "hold"
    if policy == "three_way" and line.billed > line.received:
        return "hold"
    return "clear"


def consistent(history: Iterable[Observation]) -> tuple[Policy, ...]:
    observations = tuple(history)
    return tuple(
        rule for rule in OPTIONS
        if all(predict(rule, item.line) == item.decision for item in observations)
    )


def distance(a: Line, b: Line) -> int:
    return abs(a.ordered-b.ordered) + abs(a.billed-b.billed) + abs(a.received-b.received)


def distinguish(origin: Line, rules: tuple[Policy, ...], radius: int = 6) -> Line | None:
    """Enumerate integer L1 shells. Prefer unchanged order and bill for equal costs."""
    if type(radius) is not int or not 0 <= radius <= 16:
        raise ValueError("Search radius must be an integer from 0 through 16")
    if any(rule not in OPTIONS for rule in rules):
        raise ValueError("Unknown policy")
    if len(set(rules)) < 2:
        return None
    for cost in range(1, radius + 1):
        changes = sorted(
            (d for d in product(range(-cost, cost + 1), repeat=3)
             if sum(map(abs, d)) == cost),
            key=lambda d: (abs(d[0]), abs(d[1]), d),
        )
        for do, db, dr in changes:
            order, bill, received = origin.ordered + do, origin.billed + db, origin.received + dr
            if order < 1 or bill < 1 or received < 0:
                continue
            case = Line(order, bill, received)
            if len({predict(rule, case) for rule in rules}) > 1:
                return case
    return None  # No witness within this radius does not establish equivalence.


def teach(answer: Decision | None = None) -> tuple[dict, Workflow | None]:
    before = consistent([DEMO])
    example = distinguish(DEMO.line, before)
    if example is None:
        raise RuntimeError("No distinguishing case found. No proposal produced.")
    report = {
        "status": "needs_clarification",
        "observed": asdict(DEMO),
        "assumptions": {"tenant": "north", "tolerance": 0, "matching_unit_price": True,
                        "same_unit": True, "single_line": True},
        "possible_policies": list(before),
        "counterexample": asdict(example),
        "units_changed": distance(DEMO.line, example),
        "predictions": {rule: predict(rule, example) for rule in before},
        "question": (
            f"With {example.ordered} ordered, {example.billed} billed and "
            f"{example.received} received, should the quantity check clear or hold?"
        ),
    }
    if answer is None:
        return report, None
    remaining = consistent([DEMO, Observation(example, answer)])
    if len(remaining) != 1:
        raise ValueError("An unambiguous policy is required to export")
    workflow: Workflow = {
        "schema": "workflow.v1", "policy": remaining[0], "tenant": "north", "tolerance": 0,
    }
    report.update(status="proposed", operator_answer=answer, proposal=workflow)
    return report, workflow


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--answer", choices=("clear", "hold"), help="Reply to the follow-up case")
    parser.add_argument("--export", type=Path, help="New file for the proposal only")
    args = parser.parse_args()
    report, workflow = teach(args.answer)
    if args.export is not None:
        if workflow is None:
            parser.error("Run without options to see the question, then supply --answer")
        try:
            with args.export.open("x", encoding="utf-8") as out:
                out.write(json.dumps(workflow, separators=(",", ":")) + "\n")
        except OSError as exc:
            parser.error(f"Cannot create proposal file: {exc}")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
