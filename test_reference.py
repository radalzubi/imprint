"""Independent interval arithmetic oracle for the 42 supported browser checks."""
import json
import random
import shutil
import subprocess
import unittest


def line(received, billed, returned, decision):
    return dict(ordered=96, received=received, billed=billed, returned=returned, decision=decision)


def compatible(rows):
    # A clear imposes a lower bound. A hold imposes a strict upper bound.
    options=[]
    for family in ("two_way","three_way"):
        first, last = 0, 20
        for row in rows:
            cap = 96 if family=="two_way" else row["received"]-row["returned"]
            gap = row["billed"] - cap
            if row["decision"]=="clear":
                first=max(first,gap)
            else:
                last=min(last,gap-1)
        options.extend(dict(policy=family,tolerance=t) for t in range(first,last+1))
    return options


def random_rows(seed=960032):
    rng=random.Random(seed)
    for index in range(600):
        family=rng.choice(["two_way","three_way"])
        allowance=rng.randrange(21)
        examples=[]
        for _ in range(rng.randrange(13)):
            received=rng.randrange(97)
            returned=rng.randrange(received+1)
            cap=(96 if family=="two_way" else received-returned)+allowance
            billed=max(1,min(117,cap+rng.choice([-1,0,1,2,rng.randrange(-96,118)])))
            approved=billed<=cap
            if index%2 and rng.random()<.25:
                approved=not approved
            examples.append(line(received,billed,returned,"clear" if approved else "hold"))
        if index%10==0 and 0<len(examples)<12:
            examples.append(examples[0])
        yield examples,allowance


def imbalance(options,received,billed):
    clear=sum(billed <= p["tolerance"] + (96 if p["policy"]=="two_way" else received)
              for p in options)
    return abs(len(options)-2*clear)


@unittest.skipUnless(shutil.which("node"),"Node 20+ required")
class Bounds(unittest.TestCase):
    def test_interval_oracle(self):
        cases=list(random_rows())
        program="""
const L=require('./lab/lesson');
const data=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(data.map(([rows,t])=>({
   ...L.decision(rows,t),next:L.challenge(rows,t)
}))));
"""
        raw=subprocess.check_output(["node","-e",program],input=json.dumps(cases).encode())
        verified=0
        for (rows,t),answer in zip(cases,json.loads(raw),strict=True):
            options=compatible(rows)
            self.assertEqual(answer["options"],options)
            selected=[p for p in options if p["tolerance"]==t]
            self.assertEqual(answer["selected"],selected)
            unique=len({(x["received"],x["returned"],x["billed"]) for x in rows})==len(rows)
            self.assertEqual(answer["ready"],len(rows)>=2 and len(selected)==1 and unique)
            if not options:
                conflict=[rows[i] for i in answer["contradiction"]]
                self.assertFalse(compatible(conflict))
                for i in range(len(conflict)):
                    self.assertTrue(compatible(conflict[:i]+conflict[i+1:]))
            challenge=answer["next"]
            if len(options)<2 or len(rows)==12:
                self.assertIsNone(challenge)
                continue
            gap=imbalance(options,challenge["received"],challenge["billed"])
            self.assertLess(gap,len(options))
            if verified<16:
                # Every net receipt 0..96 already occurs without returns.
                best=min(imbalance(options,r,b) for r in range(97) for b in range(1,118))
                self.assertEqual(gap,best)
                verified+=1
        self.assertEqual(verified,16)

    def test_retry_targets_the_conflict(self):
        program="""
const L=require("./lab/lesson"),assert=require("node:assert/strict");
const good={...L.box(32,32),decision:"clear"};
const impossible={...L.box(32,32),decision:"hold"};
const later={...L.box(96,96),decision:"clear"};
assert.equal(L.decision([impossible,later],0).retryIndex,0);
assert.equal(L.decision([good,good,later],0).retryIndex,1);
assert.equal(L.decision([good,later],0).retryIndex,-1);
"""
        subprocess.check_call(["node","-e",program])
