"""Emit four scripted workflow.v2 records for Trial's vendor_check.py on stdout.

The first human choice in each lesson is scripted, as is the answer to
Imprint's clarification. The out-of-lesson quantities are scored in Trial.
"""
import json

from synthesis import Line, infer, proposal


# An allowance is a fixed unit count. Conversion from 5% works ONLY at
# the named base, as Trial's deliberate negative control demonstrates.
LESSONS = (
    # base order, bill, receipt, allowance, clarification answer, selected policy
    (100, 100, 100, 5, "clear", "two_way"),
    (100, 80, 80, 4, "hold", "three_way"),
    (100, 80, 80, 3, "hold", "three_way"),
    (5, 4, 4, 0, "hold", "three_way"),
)


def workflows():
    for revision, (order, bill, receipt, extra, answer, policy) in enumerate(LESSONS, 1):
        line = Line(order, bill, receipt)
        inferred = infer(line, "clear", extra)
        question = inferred["question"]
        if not question or question["kind"] != "split":
            raise ValueError("Expected a disagreement between the two policies.")
        output = proposal("north", extra, revision, line, "clear", answer)
        if output["policy"] != policy:
            raise ValueError(f"Unexpected policy at lesson {revision}")
        yield output


if __name__ == "__main__":
    for workflow in workflows():
        print(json.dumps(workflow, sort_keys=True, separators=(",", ":")))
