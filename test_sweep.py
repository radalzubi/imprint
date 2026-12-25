"""Independent enumeration, including arrivals where the first bill fails."""
import json
import shutil
import subprocess
import unittest


@unittest.skipUnless(shutil.which("node"), "Node required for browser logic")
class SweepTest(unittest.TestCase):
    def test_sweep(self):
        raw = subprocess.check_output(["node", "-e", """
const S=require("./lab/sweep"),W=require("./lab/workflow"),L=require("./lab/lesson");
const out=[];
for(const policy of L.families) for(let t=0;t<=20;t++) {
  const w=W.create("north",policy,t,[L.box(32,32),L.box(95-t,96)].map(x=>({...x,decision:W.decide({policy,tolerance:t},x)})));
  for(const goal of ["north","south","rate"]) {
    const saved=JSON.stringify(w), r=S.repair(w,goal);
    if(saved!==JSON.stringify(w)) throw Error("mutated original");
    out.push([policy,t,goal,S.run(w,goal),r?.next,r&&S.run(r.next,goal)]);
  }
}
console.log(JSON.stringify(out));
"""])
        results = json.loads(raw)
        self.assertEqual(len(results), 126)
        # Explicitly test every positive bill for each net, independently of the
        # engine's binary search. Net n occurs 97-n times in descending gross order.
        for policy, t, goal, actual, revised, after in results:
            excess = delayed = 0
            first = None
            for net in range(96, -1, -1):
                for bill in range(1, 118):
                    intended = (bill <= net if goal == "north" else bill <= 96
                                if goal == "south" else 100*bill <= net*105)
                    passed = bill-t <= 96 and (policy == "two_way" or bill-t <= net)
                    if passed != intended:
                        if passed:
                            excess += 97-net
                        else:
                            delayed += 97-net
                        if first is None:
                            first = dict(ordered=96, received=96, returned=96-net, billed=bill)
            self.assertEqual((actual["excess"], actual["delayed"]), (excess, delayed))
            self.assertEqual(actual["first"] and actual["first"]["line"], first)
            if goal == "rate":
                self.assertIsNone(revised)
                self.assertIsNotNone(first)
            else:
                self.assertEqual(revised["revision"], 2)
                self.assertEqual(revised["tenant"], "north")
                self.assertEqual(after, dict(excess=0, delayed=0, first=None))

    def test_repair_needs_an_extra_witness(self):
        subprocess.run(["node", "-e", """
const S=require("./lab/sweep"),W=require("./lab/workflow"),L=require("./lab/lesson"),A=require("assert");
const rows=Array.from({length:12},(_,i)=>({...L.box(i,97),decision:"clear"}));
const w=W.create("north","two_way",1,rows);
A(L.decision(rows,1).ready);
A(S.repair(w,"north").blocked);
w.examples.pop();
const r=S.repair(w,"north");
A(r.add); A.equal(r.changed.length,11); A.equal(r.next.examples.length,12);
A.throws(()=>S.run(w,"unknown"));
"""], check=True)
