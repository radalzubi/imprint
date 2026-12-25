"""Cross-check the static quantity lab against the existing Python contract."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest
import contract


@unittest.skipUnless(shutil.which("node"), "Install Node 20+ for the static lab")
class Lab(unittest.TestCase):
    def test_browser_contract(self):
        w = Path("workflow.sample.json").read_text()
        corpus = [w, w.replace("96", "96.0"), w.replace("96", "96e0"),
                  w.replace("96", "true"), w.replace("95", "96"),
                  w.replace("95", "null"), w.replace("record", "pay"),
                  w.replace("north", "west"), w.replace("0,", "21,", 1),
                  '{"schema":1,' + w[1:], '{"sc\\u0068ema":1,' + w[1:],
                  w + " " * 4096, w.replace("95", "-1"), w.replace("95", "1000001"),
                  w.replace('"returned": 0', '"returned": 97'),
                  w.replace('"returned": 0', '"returned": null'),
                  w.replace('"clear"', '"hold"'), "[]", "null", "{}"]
        expected = []
        for raw in corpus:
            try:
                expected.append(contract.loads(raw))
            except ValueError:
                expected.append(None)
        program = """
const W = require('./lab/workflow.js');
const inputs = JSON.parse(require('fs').readFileSync(0,'utf8'));
const results = inputs.map(raw => { try {return W.parse(raw)} catch {return null} });
for(const tenant of ['north','south']) for(const policy of ['two_way','three_way'])
for(let tolerance=0;tolerance<=20;tolerance++){
  const x = {ordered:96,billed:96,received:95-tolerance,returned:0};
  results.push(W.create(tenant,policy,tolerance,[{...x,decision:W.decide({policy,tolerance},x)}]));
}
console.log(JSON.stringify(results));
"""
        got = json.loads(subprocess.check_output(["node", "-e", program], input=json.dumps(corpus).encode()))
        self.assertEqual(expected, got[:len(corpus)])
        self.assertEqual(84, len(got) - len(corpus))
        for w in got[len(corpus):]:
            self.assertEqual(w, contract.validate(w))

    def test_allowance_inference(self):
        subprocess.run(["node","-e","""
const infer=require('./lab/infer'),W=require('./lab/workflow'),assert=require('node:assert/strict')
const partial={ordered:96,billed:32,received:32,returned:0,decision:'clear'}
assert.deepEqual(infer([{...partial,decision:'hold'}],W),{two_way:[],three_way:[]})
for(let t=0;t<=20;t++){
  const short={...partial,billed:96,received:95-t}
  for(const decision of ['clear','hold']){
    const set=infer([partial,{...short,decision}],W)
    assert.equal(set.two_way.length,decision==='clear'?21:0)
    assert.equal(set.three_way.length,decision==='clear'?20-t:t+1)
  }
}
"""], check=True)

    def test_shipment_evidence(self):
        subprocess.run(["node", "-e", """
const L=require("./lab/lesson"), W=require("./lab/workflow"), assert=require("node:assert/strict");
const pay={...L.box(32,32),decision:"clear"}, stop={...pay,decision:"hold"};
assert.equal(L.policies([]).length,42);
assert.deepEqual(L.conflict([pay,stop]),[1]);
assert.throws(()=>L.evidence([{...pay,returned:33}]));
assert.throws(()=>L.evidence(Array(13).fill(pay)));
const short={...L.box(95,96),decision:"hold"};
const opposite={...short,decision:"clear"};
assert.deepEqual(L.conflict([pay,short,opposite]),[1,2]);
assert.equal(L.decision([pay,short,pay],0).ready,false);
assert.equal(L.decision([pay,short],1).ready,false);
assert.equal(L.decision([pay,short],0).ready,true);
assert.equal(L.inspect([pay,short],pay,{policy:"two_way",tolerance:0}).blocked,1);
for(const target of L.policies([])) {
    const rows=[pay];
    while(L.policies(rows).length>1) {
        const next=L.challenge(rows,target.tolerance);
        assert(L.valid(next));
        const n=L.policies(rows).length;
        rows.push({...next,decision:W.decide(target,next)});
        assert(L.policies(rows).length<n);
        assert(rows.length<=8);
    }
    assert.deepEqual(L.policies(rows),[target]);
    assert.equal(L.challenge(rows,target.tolerance),null);
    const draft=W.create("north",target.policy,target.tolerance,rows);
    assert.deepEqual(draft.examples,rows);
}
"""], check=True)
