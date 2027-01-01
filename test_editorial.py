"""Run the three published decisions against both candidate families."""
import json
import subprocess
import unittest


class WorkedExample(unittest.TestCase):
    def test_unknown_and_fixed_allowances(self):
        subprocess.run(["node", "-e", """
const {box, policies} = require("./lab/lesson");
const assert = require("node:assert/strict");
const answers = [
  {...box(32, 32), decision:"clear"},
  {...box(95, 96), decision:"clear"},
  {...box(96, 97), decision:"hold"},
];
const survivors = answers.map((_, i) => policies(answers.slice(0, i + 1)));
assert.deepEqual(survivors.map(row => row.length), [42, 41, 1]);
assert.deepEqual(survivors.map(row => row.filter(p => !p.tolerance).length), [2, 1, 1]);
assert.deepEqual(survivors[2], [{policy:"two_way", tolerance:0}]);
"""], check=True)

    def test_workflow_exports(self):
        for lesson, tenant, policy, decisions in (
            ("dock", "north", "three_way", ["clear", "hold"]),
            ("printed", "south", "two_way", ["clear", "clear", "hold"]),
        ):
            with self.subTest(lesson=lesson):
                raw = subprocess.check_output(["node", "examples/teach.cjs", lesson])
                workflow = json.loads(raw)
                self.assertEqual(workflow["schema"], "workflow.v2")
                self.assertEqual(workflow["tenant"], tenant)
                self.assertEqual(workflow["policy"], policy)
                self.assertEqual(workflow["tolerance"], 0)
                rows = workflow["examples"]
                self.assertEqual([r["decision"] for r in rows], decisions)
                self.assertEqual([(r["received"], r["billed"]) for r in rows],
                                 [(32, 32), (95, 96), (96, 97)][:len(decisions)])
