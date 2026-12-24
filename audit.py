"""Reproduce the Imprint study and optional v2 handoff without a server."""
from __future__ import annotations

import argparse
from collections import Counter
import cProfile
from dataclasses import asdict
from hashlib import sha256
import json
import math
from pathlib import Path
import platform
import random
from statistics import median
from time import perf_counter_ns
import tracemalloc

import engine
from app import Studio
from contract import decide, loads
from sandbox import replay
from synthesis import Line, infer, nearest, proposal

SEED = 8123
DEMO = Line(96,96,96)
DATASET = "imprint.quantity.challenge.1"
CASES = {
    "exact": DEMO,
    "unreceived": Line(96,96,0),
    "short_one": Line(96,96,95),
    "short_two": Line(96,96,94),
    "partial": Line(96,32,32),
    "partial_short": Line(96,32,31),
    "returned": Line(96,96,96,1),
    "returned_partial": Line(96,32,64,32),
    "unknown_receipt": Line(96,96,None),
    "unknown_returns": Line(96,96,100,None),
    "over": Line(96,97,98),
    "over_by_two": Line(96,98,99),
    "surplus": Line(90,85,92)
}


def require(value, message):
    if not value:
        raise RuntimeError(message)


def synthetic_operator(mode, tolerance, line):
    """Independent customer assumptions, including one outside the candidate set."""
    if line.received is None or line.returned is None:
        return "hold"
    net=line.received-line.returned
    if line.billed-line.ordered>tolerance:
        return "hold"
    if mode=="delivery" and line.billed-net>tolerance:
        return "hold"
    if mode=="complete" and net<line.ordered:
        return "hold"
    return "clear"


def compare():
    records=[]
    unresolved=[]
    for mode, owner, tolerance in [
        ("order","south",0), ("delivery","north",0),
        ("order","south",1), ("delivery","north",1),
        ("order","south",2), ("delivery","north",2),
        ("complete","north",0),
    ]:
        q=infer(DEMO,"clear",tolerance)["question"]
        reply=synthetic_operator(mode,tolerance,Line.parse(q["line"]))
        w=proposal(owner,tolerance,1,DEMO,"clear",reply)
        for name,line in CASES.items():
            want=synthetic_operator(mode,tolerance,line)
            order=dict(policy="two_way",tolerance=tolerance)
            delivery=dict(policy="three_way",tolerance=tolerance)
            predictions={label:decide(rule,**asdict(line)) for label,rule in
                         [("order_only",order),("receipt",delivery),("taught",w)]}
            records.append(dict(id=f"{mode}-{tolerance}-{name}",case=name,expected=want,
                                predictions=predictions,
                                errors=[k for k,v in predictions.items() if v!=want]))
    for name,line,response in [("context",DEMO,"depends"),("reject",DEMO,"neither"),
                               ("unknown",Line(96,96,None),None)]:
        test=infer(line,"hold" if not line.known else "clear",0,response)
        require(not test["selected"] and test["reason"],name+" unexpectedly accepted")
        unresolved.append(dict(id=name,reason=test["reason"],questions=int(bool(test["question"]))))
    summary={}
    for group,external in [("within_two_rules",False),("full_order_required",True)]:
        rows=[r for r in records if r["id"].startswith("complete-")==external]
        errors=Counter(k for row in rows for k in row["errors"])
        summary[group]=dict(customers=1 if external else 6,questions_per_customer=1,
                            evaluated=len(rows),errors={k:errors[k] for k in ("order_only","receipt","taught")},
                            false_clears=[r["id"] for r in rows if "taught" in r["errors"]
                                          and r["expected"]=="hold"],
                            unnecessary_holds=[r["id"] for r in rows if "taught" in r["errors"]
                                               and r["expected"]=="clear"])
    require(summary["within_two_rules"]["errors"]["taught"]==0, "An in-family assumption failed")
    require(summary["full_order_required"]["false_clears"],"Missing policy family limitation")
    return dict(summary=summary,unresolved=unresolved,
                warning="Synthetic operators. The complete-shipment rule falls outside the two hypotheses.",
                inputs={k:asdict(v) for k,v in CASES.items()},records=records)


def scope_guard():
    """What happens if an operator flags the full-delivery requirement?"""
    studio=Studio()
    session="probe"
    state=studio("/api/start",dict(tenant="north",tolerance=0,consent=True),session)
    for action,fields in [("record",dict(line=asdict(DEMO),decision="clear")),
                          ("answer",dict(decision="hold"))]:
        state=studio("/api/"+action,dict(id=state["id"],version=state["version"],**fields),session)
    probe=state["analysis"]["scope_probe"]
    truth=synthetic_operator("complete",0,Line.parse(probe["line"]))
    require(probe["decision"]!=truth,"Full-delivery scope difference went undetected")
    rejected=studio("/api/scope",dict(id=state["id"],version=state["version"],requires_full=True),session)
    blocked=[]
    for action,fields in [("approve",{"confirmed":True}),("export",{})]:
        try:
            studio("/api/"+action,dict(id=rejected["id"],version=rejected["version"],**fields),session)
        except ValueError:
            blocked.append(action)
    require(blocked==["approve","export"],"Out-of-scope approval or export was possible")
    return dict(probe=probe,complete_delivery_expected=truth,operator_flagged=True,
                status=rejected["status"],blocked=blocked)


def flow():
    studio=Studio()
    session="audit"
    state=studio("/api/start",dict(tenant="north",tolerance=0,consent=True),session)
    for action,fields in [("record",dict(line=asdict(DEMO),decision="clear")),
                          ("answer",dict(decision="hold")),("approve",dict(confirmed=True)),
                          ("export",{})]:
        state=studio("/api/"+action,dict(id=state["id"],version=state["version"],**fields),session)
    sample=loads(Path(__file__).with_name("workflow.sample.json").read_bytes())
    require(state==sample,"Workflow file does not reproduce the reference")
    return state


def portal(w):
    records=[]
    for name,line in CASES.items():
        for layout,expected in [("classic","verified"),("moved","verified"),("miswired","rolled_back"),
                                ("ambiguous","ambiguous"),("changed","rule_changed")]:
            run=replay(w,"north",line,layout)
            initial=run["status"]
            if layout=="moved":
                require(initial=="suggestion" and not run["writes"], "Unsafe repair")
                run=replay(w,"north",line,layout,repair=True)
            require(run["status"]==expected and run["writes"]==int(expected=="verified"),
                    f"Unexpected portal outcome {name}/{layout}")
            records.append(dict(id=name+"-"+layout,initial=initial,status=run["status"],
                                expected=run["expected"],observed=run["observed"],saved=run["saved"]))
    return dict(test_cases=len(records),final_states=dict(Counter(r["status"] for r in records)),
                moved_verified=sum(r["status"]=="verified" and r["initial"]=="suggestion"
                                   for r in records),
                moved_trials=len(CASES),records=records)


def timing(raw_ns):
    values=sorted(raw_ns)
    return dict(n=len(values),median_us=round(median(values)/1000,3),
                p95_us=round(values[math.ceil(.95*len(values))-1]/1000,3),
                max_us=round(max(values)/1000,3),raw_ns=raw_ns)


def performance():
    # The reference radius is six. Compare only fixtures it can solve correctly.
    rng=random.Random(SEED)
    workload=[(96+rng.randrange(0,3),96,96+gap) for gap in range(6) for _ in range(12)]
    rng.shuffle(workload)
    def bounded(a):
        b=engine.distinguish(engine.Line(*a),engine.OPTIONS)
        return b.ordered,b.billed,b.received
    def exact(a):
        b=nearest(Line(*a),0)
        return b.ordered,b.billed,b.received
    profile=cProfile.Profile()
    profile.enable()
    for case in workload:
        bounded(case)
    profile.disable()
    main=[s for s in profile.getstats() if hasattr(s.code,"co_filename") and
          s.code.co_filename.endswith("engine.py")]
    cost=[dict(function=s.code.co_name,calls=s.callcount,self_ms=round(s.inlinetime*1000,3))
          for s in sorted(main,key=lambda e:-e.inlinetime)[:4]]
    timers={"starter":[],"projection":[]}
    for i,case in enumerate(workload):
        methods=[("starter",bounded),("projection",exact)]
        if i%2:
            methods.reverse()
        outputs=[]
        for key,fn in methods:
            start=perf_counter_ns()
            outputs.append(fn(case))
            timers[key].append(perf_counter_ns()-start)
        require(outputs[0]==outputs[1],"Different minimum for "+str(case))
    checks=timing(timers["projection"])
    reference=timing(timers["starter"])
    extended=Line(100,5,100)
    no_witness=engine.distinguish(engine.Line(100,5,100),engine.OPTIONS) is None
    require(no_witness,"Bounded baseline unexpectedly succeeded")
    return dict(workload=workload,starter_profile=cost,starter=reference,projection=checks,
                median_speedup=round(reference["median_us"]/max(.001,checks["median_us"]),2),
                equal_witnesses=len(workload),out_of_radius=dict(
                    input=asdict(extended),starter=None,projection=asdict(nearest(extended,0))))


def report(w):
    measurements=[]
    for _ in range(40):
        start=perf_counter_ns()
        flow()
        measurements.append(perf_counter_ns()-start)
    tracemalloc.start()
    flow()
    _,peak=tracemalloc.get_traced_memory()
    tracemalloc.stop()
    encoded=json.dumps(w,sort_keys=True,separators=(",",":")).encode()
    return dict(product="Imprint",dataset=DATASET,seed=SEED,
                environment=dict(python=platform.python_version(),os=platform.system(),
                                 arch=platform.machine()),
                inference="Exact finite two-rule synthesis. No model calls.",
                canonical_workflow_sha256=sha256(encoded).hexdigest(),
                workflow=w,operators=compare(),scope_guard=scope_guard(),sandbox=portal(w),search=performance(),
                dispatch_including_approval=timing(measurements),
                traced_python_peak_bytes_one_flow=peak)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__,allow_abbrev=False)
    parser.add_argument("--export",type=Path,help="Create a new workflow.v2 JSON file")
    args=parser.parse_args()
    exported=flow()
    results=report(exported)
    if args.export:
        try:
            with args.export.open("x",encoding="utf-8") as out:
                json.dump(exported,out,indent=2)
                out.write("\n")
        except OSError:
            parser.error("Choose a new, writable destination. Existing files are never replaced.")
    print(json.dumps(results,indent=2))
