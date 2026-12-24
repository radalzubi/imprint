import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from engine import DEMO, OPTIONS, Line, Observation, consistent, distance, distinguish, predict, teach


class RuleTests(unittest.TestCase):
    def test_observation_does_not_identify_rule(self):
        self.assertEqual(consistent([DEMO]), OPTIONS)
        report, proposal = teach()
        self.assertIsNone(proposal)
        self.assertEqual(report["status"], "needs_clarification")
        self.assertNotIn("proposal", report)

    def test_one_unit_split(self):
        witness = distinguish(DEMO.line, OPTIONS)
        self.assertEqual(witness, Line(96, 96, 95))
        self.assertEqual(distance(DEMO.line, witness), 1)
        self.assertEqual(predict("two_way", witness), "clear")
        self.assertEqual(predict("three_way", witness), "hold")

    def test_minimum_on_different_case_and_bounded_failure(self):
        origin = Line(10, 7, 10)
        self.assertIsNone(distinguish(origin, OPTIONS, radius=3))
        witness = distinguish(origin, OPTIONS, radius=4)
        self.assertEqual(witness, Line(10, 7, 6))
        self.assertEqual(distance(origin, witness), 4)
        self.assertIsNone(distinguish(origin, ("two_way",)))

    def test_boundary_decisions(self):
        for rule in OPTIONS:
            self.assertEqual(predict(rule, Line(7, 8, 8)), "hold")
            self.assertEqual(predict(rule, Line(9, 7, 7)), "clear")
        self.assertEqual(predict("three_way", Line(9, 7, 0)), "hold")
        self.assertEqual(consistent([DEMO, Observation(DEMO.line, "hold")]), ())

    def test_reject_invalid_inputs(self):
        for bad in (-1, True, None, 3.4, "96"):
            with self.assertRaises(ValueError):
                Line(96, 96, bad)
        with self.assertRaises(ValueError):
            teach("maybe")
        with self.assertRaises(ValueError):
            predict("unrecognized", DEMO.line)
        with self.assertRaises(ValueError):
            distinguish(DEMO.line, OPTIONS, radius=99)


class CLITests(unittest.TestCase):
    def invoke(self, *args):
        return subprocess.run(
            [sys.executable, str(Path(__file__).with_name("engine.py")), *args],
            text=True, capture_output=True, timeout=5,
        )

    def test_export_contract(self):
        with TemporaryDirectory() as tmp:
            for answer, policy in [("hold", "three_way"), ("clear", "two_way")]:
                dest = Path(tmp) / f"{policy}.json"
                run = self.invoke("--answer", answer, "--export", dest)
                self.assertEqual(run.returncode, 0, run.stderr)
                expected = {"schema": "workflow.v1", "policy": policy, "tenant": "north", "tolerance": 0}
                self.assertEqual(json.loads(run.stdout)["proposal"], expected)
                self.assertEqual(json.loads(dest.read_text()), expected)
                self.assertIs(type(json.loads(dest.read_text())["tolerance"]), int)

    def test_no_unapproved_export_or_overwrite(self):
        with TemporaryDirectory() as tmp:
            target = Path(tmp) / "proposal.json"
            run = self.invoke()
            self.assertEqual(json.loads(run.stdout)["status"], "needs_clarification")
            for args in [[], ["--answer", "maybe"]]:
                self.assertNotEqual(self.invoke("--export", target, *args).returncode, 0)
                self.assertFalse(target.exists())
            target.write_text("keep me")
            self.assertNotEqual(self.invoke("--answer", "hold", "--export", target).returncode, 0)
            self.assertEqual(target.read_text(), "keep me")


if __name__ == "__main__":
    unittest.main()
