"""Run the three published decisions against both candidate families."""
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
