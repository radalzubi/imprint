"""Imprint's independent policy, state, fault and object-boundary checks."""
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from itertools import product
import json
from pathlib import Path
from unittest import TestCase

from app import Studio
from contract import decide, loads, validate, LIMIT
from local_server import TTL
from sandbox import challenges, replay
from synthesis import Line, RULES, infer, nearest, proposal, rank

RAW = Path(__file__).with_name("workflow.sample.json").read_bytes()
SAMPLE = json.loads(RAW)
LINE = dict(ordered=96, billed=96, received=96, returned=0)


class ContractChecks(TestCase):
    def test_sample_and_legacy(self):
        self.assertEqual(loads(RAW), SAMPLE)
        self.assertEqual(loads(RAW.decode()), SAMPLE)
        legacy = {k:SAMPLE[k] for k in ["tenant", "policy", "tolerance"]}
        legacy["schema"] = "workflow.v1"
        self.assertEqual(loads(json.dumps(legacy)), legacy)
        with self.assertRaises(ValueError):
            validate(dict(legacy, tolerance=1))
        with self.assertRaises(ValueError):
            validate(dict(legacy, revision=1))

    def test_copy_and_strict_grammar(self):
        sample = deepcopy(SAMPLE)
        validated = validate(sample)
        sample["examples"].clear()
        self.assertEqual(validated, SAMPLE)
        for k, v in [("schema","workflow.v3"),("tenant","admin"),("policy","always"),
                     ("tolerance",True),("revision",False),("revision",0),("revision",1.0),
                     ("revision",LIMIT+1),("tolerance",21),("tolerance",-1),
                     ("examples",[]),("examples",SAMPLE["examples"]*7),
                     ("effects",["approval"]),("permissions",["ledger.write"]),
                     ("preconditions",["quantity.v2"]),("code","1")]:
            with self.subTest(field=k, value=v), self.assertRaises(ValueError):
                validate(dict(SAMPLE, **{k:v}))

    def test_bytes_depth_duplicates(self):
        for raw in [b"{}", b"\xff", b"[]" , b"["*1100+b"]"*1100, b" "*4097,
                    RAW.decode().replace('"revision": 1','"revision": 1.0'),
                    RAW.decode().replace('"tolerance": 0','"tolerance": NaN'),
                    RAW.decode().replace('"tenant":','"tenant":"south","tenant":'),
                    RAW.decode().replace('"ordered":','"ordered":2,"ordered":'),
                    RAW.decode().replace('"ordered":','"ordered":-Infinity,"ordered":'),
                    RAW.decode().replace('"ordered":','"ordered":1e99,"ordered":')]:
            with self.subTest(payload=str(raw)[:20]), self.assertRaises(ValueError):
                loads(raw)

    def test_bad_examples(self):
        for patch in [dict(ordered=True),dict(billed=0),dict(returned=97),
                      dict(returned=[]),dict(received=-1),dict(received=None),
                      dict(ordered=LIMIT+1),dict(action="pay"),dict(decision="hold")]:
            invalid = dict(SAMPLE, examples=[dict(SAMPLE["examples"][0], **patch)])
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                validate(invalid)
        with self.assertRaises(ValueError):
            validate(dict(SAMPLE, examples=SAMPLE["examples"]*2))

    def test_zero_unknown_and_tolerance(self):
        order = dict(policy="two_way", tolerance=0)
        for bad in [-1, True, None, 1.5, "96", LIMIT+1]:
            for w in (order, SAMPLE):
                self.assertEqual(decide(w,96,96,bad),"hold")
                self.assertEqual(decide(w,96,96,96,bad),"hold")
        self.assertEqual(decide(order,96,96,0), "clear")
        self.assertEqual(decide(SAMPLE,96,96,0), "hold")
        self.assertEqual(decide(SAMPLE,96,32,32), "clear")
        self.assertEqual(decide(SAMPLE,96,32,32,1), "hold")
        self.assertEqual(decide(dict(SAMPLE,tolerance=1),96,32,32,1), "clear")
        self.assertEqual(decide(dict(SAMPLE,tolerance=1),96,98,98), "hold")


def oracle_check():
    """Brute-force every neighboring line, using a separately stated rule."""
    checks = 0
    for limit in (1,2,3,4,5):
        for returned in range(limit+1):
            lines = [Line(o,b,r,returned) for o,b,r in product(
                range(1,limit+1), range(1,limit+1), range(returned,limit+1))]
            for t in (0,1,2,20):
                labels = {l:(l.billed <= l.ordered+t,
                             l.billed <= min(l.ordered,l.received-returned)+t)
                          for l in lines}
                for source in lines:
                    for rules in (RULES, ("two_way",), ("three_way",)):
                        if len(rules)==2:
                            valid = [l for l in lines if labels[l][0] != labels[l][1]]
                        else:
                            i = RULES.index(rules[0])
                            valid = [l for l in lines if labels[l][i] != labels[source][i]]
                        expected = min(valid,key=lambda l:rank(source,l),default=None)
                        actual = nearest(source,t,rules,limit=limit)
                        if expected != actual:
                            raise AssertionError((limit,source,t,rules,expected,actual))
                        checks += 1
    return checks


class SynthesisChecks(TestCase):
    def test_projection_matches_integer_oracle(self):
        self.assertEqual(oracle_check(), 10584)

    def test_extreme_lines_and_held_fixed_returns(self):
        self.assertEqual(nearest(Line(96,96,96),0),Line(96,96,95))
        self.assertEqual(nearest(Line(10,7,10,3),0),Line(10,7,9,3))
        self.assertEqual(nearest(Line(LIMIT,1,LIMIT),0),Line(LIMIT,1,0))
        self.assertEqual(nearest(Line(1,1,0),20),Line(1,21,0))
        self.assertEqual(nearest(Line(3,2,None),0),None)
        self.assertEqual(nearest(Line(3,2,1,None),0),None)
        self.assertEqual(nearest(Line(96,96,96),0,()),None)

    def test_unsupported_policy_never_learned(self):
        for line, decision, why in [(Line(96,96,None),"hold","missing"),
                                   (Line(96,96,96),"hold","contradiction"),
                                   (Line(96,97,97),"clear","contradiction")]:
            self.assertEqual(infer(line,decision,0)["reason"],why)
            with self.assertRaises(ValueError):
                proposal("north",0,1,line,decision,"hold")

    def test_single_demo_that_separates_needs_control(self):
        example = Line(96,96,95)
        report = infer(example,"hold",0)
        self.assertEqual(report["question"]["kind"],"reversal")
        self.assertEqual(report["question"]["distance"],1)
        self.assertFalse(report["selected"])
        with self.assertRaises(ValueError):
            proposal("north",0,1,example,"hold","hold")
        self.assertEqual(proposal("north",0,1,example,"hold","clear")["policy"],"three_way")


class DashboardChecks(TestCase):
    def setUp(self):
        self.time=0
        self.app=Studio(now=lambda:self.time)
        self.start=dict(tenant="north",tolerance=0,consent=True)
        self.state=self.app("/api/start",self.start,"alice")

    def call(self,name,**kwargs):
        args = dict(id=self.state["id"],version=self.state["version"],**kwargs)
        result = self.app("/api/"+name,args,"alice")
        if name not in ("export", "challenges"):
            self.state=result
        return result

    def approve(self):
        self.call("record",line=LINE,decision="clear")
        self.call("answer",decision="hold")
        self.call("approve",confirmed=True)

    def test_challenges_require_current_approval_and_ownership(self):
        with self.assertRaises(ValueError):
            self.call("challenges")
        self.approve()
        stale = dict(id=self.state["id"], version=self.state["version"])
        with self.assertRaises(PermissionError):
            self.app("/api/challenges", stale, "bob")
        with self.assertRaises(ValueError):
            self.call("challenges", tenant="south")
        with self.assertRaises(ValueError):
            challenges(self.call("export"), "south")
        self.call("scope", requires_full=True)
        with self.assertRaises(ValueError):
            self.app("/api/challenges", stale, "alice")
        with self.assertRaises(ValueError):
            self.call("challenges")

    def test_challenges_preview_only_and_match_real_playback(self):
        self.approve()
        self.call("replay", line=LINE, layout="moved")
        before = deepcopy(self.state)
        from unittest.mock import patch
        with patch("sandbox._perform", side_effect=AssertionError("preview wrote a record")):
            cases = self.call("challenges")
        self.assertEqual(self.app("/api/read", {"id": self.state["id"]}, "alice"), before)
        self.assertEqual({key: item["decision"] for key, item in cases.items()},
                         dict(partial="clear", returns="hold", missing="hold",
                              limit="clear", over="hold"))
        self.assertEqual(cases["returns"]["receipt_limit"], 95)
        self.assertIsNone(cases["missing"]["net"])
        self.call("discard")
        with self.assertRaises(ValueError):
            self.call("repair", confirmed=True)
        for item in cases.values():
            actual = self.call("replay", line=item["line"], layout="classic")["run"]
            self.assertEqual(actual["saved"], item["decision"])
            self.assertEqual(actual["writes"], 1)
        self.assertEqual(self.call("export"), SAMPLE)

    def test_challenge_edges_follow_policy_and_allowance(self):
        for allowance, answer in product((0, 1, 2, 20), ("clear", "hold")):
            self.state = self.app("/api/start", dict(self.start, tenant="south",
                                                    tolerance=allowance), "alice")
            self.call("record", line=LINE, decision="clear")
            self.call("answer", decision=answer)
            self.call("approve", confirmed=True)
            cases = self.call("challenges")
            self.assertEqual(cases["returns"]["decision"],
                             "hold" if not allowance and answer=="hold" else "clear")
            self.assertEqual(cases["returns"]["receipt_limit"],
                             95+allowance if answer=="hold" else None)
            self.assertEqual(cases["limit"]["line"]["billed"], 96+allowance)
            self.assertEqual(cases["over"]["line"]["billed"], 97+allowance)
            self.assertEqual(cases["limit"]["decision"], "clear")
            self.assertEqual(cases["over"]["decision"], "hold")
            self.assertEqual(cases["missing"]["decision"], "hold")

    def test_full_exchange_and_edit_revoke(self):
        self.approve()
        self.assertEqual(self.call("export"),SAMPLE)
        prior = self.state["version"]
        self.call("edit",line=dict(LINE,billed=32,received=32),decision="clear")
        self.assertIsNone(self.state["analysis"]["answer"])
        self.assertEqual(self.state["revision"],2)
        with self.assertRaises(ValueError):
            self.call("export")
        with self.assertRaises(ValueError):
            self.app("/api/approve",dict(id=self.state["id"],version=prior,confirmed=True),"alice")

    def test_sessions_and_shared_identifiers(self):
        bob=self.app("/api/start",dict(self.start,tenant="south"),"bob")
        self.approve()
        token=self.state["id"]
        with self.assertRaises(PermissionError):
            self.app("/api/read",dict(id=token),"bob")
        with self.assertRaises(PermissionError):
            self.app("/api/export",dict(id=token,version=self.state["version"]),"bob")
        with self.assertRaises(PermissionError):
            self.app("/api/forget",dict(id=bob["id"]),"alice")
        with self.assertRaises(ValueError):
            self.call("replay",tenant="south",layout="classic",line=LINE)
        with self.assertRaises(ValueError):
            replay(self.call("export"),"south",Line(**LINE),"classic")
        south=self.app("/api/record",dict(id=bob["id"],version=1,line=LINE,decision="clear"),"bob")
        self.assertEqual(south["tenant"],"south")
        self.assertEqual(self.call("export")["tenant"],"north")

    def test_wrong_status_and_payload(self):
        for bad in [dict(consent=1),dict(consent=False),dict(tolerance=1.0),dict(tolerance=True),
                    dict(tolerance=21),dict(tenant="owner"),dict(post="payment")]:
            with self.assertRaises(ValueError):
                self.app("/api/start",dict(self.start,**bad),"alice")
        for invalid in [dict(LINE,selector="#admin"),dict(LINE,ordered=False),
                        dict(LINE,billed=0),dict(LINE,returned=100),[],{"raw":"token"}]:
            with self.assertRaises(ValueError):
                self.call("record",line=invalid,decision="clear")
        with self.assertRaises(ValueError):
            self.call("approve",confirmed=True)
        with self.assertRaises(ValueError):
            self.call("answer",decision="hold")
        for body in [dict(id=self.state["id"],version=True,line=LINE,decision="clear"),
                     dict(id=self.state["id"],version=1,line=LINE,decision="pay")]:
            with self.assertRaises(ValueError):
                self.app("/api/record",body,"alice")

    def test_opt_out_and_recovery(self):
        self.call("record",line=LINE,decision="clear")
        for answer in ["depends","neither"]:
            self.call("answer",decision=answer)
            self.assertEqual(self.state["status"],"blocked")
            with self.assertRaises(ValueError):
                self.call("approve",confirmed=True)
            with self.assertRaises(ValueError):
                self.call("export")
        self.call("answer",decision="clear")
        with self.assertRaises(ValueError):
            self.call("approve",confirmed=1)
        self.call("approve",confirmed=True)
        self.assertEqual(self.call("export")["policy"],"two_way")
        self.call("answer",decision="neither")
        with self.assertRaises(ValueError):
            self.call("export")

    def test_changed_business_rule_blocks_execution_and_download(self):
        self.approve()
        result=self.call("replay",line=LINE,layout="changed")
        self.assertEqual((result["status"],result["run"]["writes"]),("drift",0))
        for name, params in [("repair",dict(confirmed=True)),("export",{}),
                             ("edit",dict(line=LINE,decision="clear")),
                             ("replay",dict(line=LINE,layout="classic")),
                             ("reteach",dict(consent=False))]:
            with self.assertRaises(ValueError):
                self.call(name,**params)
        self.call("reteach",consent=True)
        self.assertEqual(self.state["tolerance"],1)
        self.assertEqual(self.state["revision"],2)
        self.assertIsNone(self.state["analysis"])
        self.approve()
        self.assertEqual(self.call("export")["examples"][1]["received"],94)

    def test_repair_is_specific_and_effect_matters(self):
        self.approve()
        self.call("replay",line=dict(LINE,received=95),layout="moved")
        self.assertEqual(self.state["run"]["writes"],0)
        with self.assertRaises(ValueError):
            self.call("repair",confirmed=True,line=LINE)
        with self.assertRaises(ValueError):
            self.call("repair",confirmed=False)
        self.call("repair",confirmed=True)
        self.assertEqual(self.state["run"]["saved"],"hold")
        with self.assertRaises(ValueError):
            self.call("repair",confirmed=True)
        for layout, status in [("ambiguous","ambiguous"),("miswired","rolled_back")]:
            self.call("replay",line=LINE,layout=layout)
            self.assertEqual(self.state["run"]["status"],status)
            self.assertIsNone(self.state["run"]["saved"])
            self.assertEqual(self.state["run"]["writes"],0)
        self.assertEqual(self.state["run"]["observed"],"hold")
        self.call("replay",line=dict(LINE,received=None),layout="classic")
        self.assertEqual(self.state["run"]["saved"],"hold")

    def test_concurrent_duplicate_and_expiry(self):
        args=dict(id=self.state["id"],version=1,line=LINE,decision="clear")
        def submit(_):
            try:
                return self.app("/api/record",args,"alice")["version"]
            except ValueError:
                return None
        with ThreadPoolExecutor(4) as pool:
            results=list(pool.map(submit,range(8)))
        self.assertEqual(results.count(2),1)
        self.time=TTL
        with self.assertRaises(PermissionError):
            self.app("/api/read",dict(id=self.state["id"]),"alice")
        self.assertEqual(self.app.lessons,{})

    def test_scope_probe_revocation_is_explicit(self):
        self.approve()
        probe=self.state["analysis"]["scope_probe"]
        self.assertEqual(probe,dict(line=dict(LINE,billed=95,received=95),decision="clear"))
        self.call("scope",requires_full=True)
        self.assertEqual(self.state["status"],"unsupported")
        with self.assertRaises(ValueError):
            self.call("export")
        with self.assertRaises(ValueError):
            self.call("approve",confirmed=True)
        self.call("scope",requires_full=False)
        self.assertEqual(self.state["status"],"review")
        with self.assertRaises(ValueError):
            self.call("export")
        self.call("approve",confirmed=True)
        self.assertEqual(self.call("export")["revision"],2)

    def test_discard_on_edit_invalidates_pending_repair_and_stale_erase(self):
        self.approve()
        self.call("replay",line=dict(LINE,received=95),layout="moved")
        stale=dict(id=self.state["id"],version=self.state["version"])
        self.call("discard")
        with self.assertRaises(ValueError):
            self.app("/api/forget",stale,"alice")
        with self.assertRaises(ValueError):
            self.app("/api/repair",dict(stale,confirmed=True),"alice")
        with self.assertRaises(ValueError):
            self.call("repair",confirmed=True)
        self.call("replay",line=dict(LINE,billed=32,received=32),layout="moved")
        self.call("repair",confirmed=True)
        self.assertEqual(self.state["run"]["saved"],"clear")

    def test_purge_and_no_denial_by_replacement(self):
        token=self.state["id"]
        for _ in range(15):
            self.app("/api/start",self.start,"alice")
        with self.assertRaises(ValueError):
            self.app("/api/start",self.start,"alice")
        self.app("/api/forget",dict(id=token, version=1),"alice")
        with self.assertRaises(PermissionError):
            self.app("/api/read",dict(id=token),"alice")
