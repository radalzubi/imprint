"""Exercise an explicitly consented synthetic lesson and a repaired write."""

from chrome_flow import ROOT, check
from contract import loads


def exercise(d):
    def press(action):
        d.click(f'[data-act="{action}"]')

    d.wait("#lesson", "Would you clear")
    d.capture("lesson")
    press("start")
    press("clear")
    d.wait("#lesson", "only 95 arrived")
    d.capture("question")
    press("no")
    press("approve")
    press("challenges")
    d.wait('[data-act="try-returns"]', "receipt limit of 95")
    press("try-returns")
    d.wait("#lesson", "Predicted Hold")
    press("run")
    press("repair")
    d.wait("#lesson", "Repair verified")
    d.wait("#lesson", "Saved Hold")
    export = loads(d.download('[data-act="export"]', "workflow.json"))
    if export != loads((ROOT / "workflow.sample.json").read_bytes()):
        raise AssertionError("Browser export and independent handoff fixture differ")


if __name__ == "__main__":
    check(8714, exercise)
