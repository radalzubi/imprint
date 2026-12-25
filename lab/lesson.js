// Version space over the 42 policies expressible by workflow.v2.
"use strict";
const Lesson = (() => {
  const W = typeof module !== "undefined" ? require("./workflow.js") : Workflow;
  const feasible = typeof module !== "undefined" ? require("./infer.js") : infer;
  const families = ["two_way", "three_way"];
  const box = (received, billed, returned=0) => ({ordered:96, billed, received, returned});
  const policies = examples => Object.entries(feasible(examples,W))
    .flatMap(([policy, units])=>units.map(tolerance=>({policy,tolerance})));
  const valid = x => !!x && W.valid(x) && x.ordered===96 && x.received!==null
    && x.received<=96 && x.returned!==null && x.billed<=117;
  function evidence(rows) {
    if (!Array.isArray(rows) || rows.length>12 || rows.some(x=>!valid(x)
      || !["hold","clear"].includes(x.decision))) throw Error("Invalid shipment evidence.");
    return rows.map(x=>({...box(x.received,x.billed,x.returned), decision:x.decision}));
  }
  // Deletion filtering yields a subset-minimal conflict. There may be several.
  function conflict(rows) {
    if (policies(rows).length) return [];
    let ids=rows.map((_,i)=>i);
    for(const remove of [...ids].reverse()) {
      const rest=ids.filter(i=>i!==remove);
      if(!policies(rest.map(i=>rows[i])).length) ids=rest;
    }
    return ids;
  }
  function decision(rows, t) {
    const options=policies(rows);
    const selected=options.filter(p=>p.tolerance===t);
    const contradiction=conflict(rows);
    const duplicate=rows.findIndex((x,i)=>rows.slice(0,i).some(y=>W.key(x)===W.key(y)));
    // Retry only a witness to failure. A later unrelated answer must survive.
    const retryIndex=contradiction.at(-1)??duplicate;
    const ready=rows.length>=2 && rows.length<=12 && selected.length===1 && retryIndex<0;
    return {options,selected,contradiction,duplicate,retryIndex,ready};
  }
  // For a 96-unit order, a line is described by two minimum passing allowances.
  // Order gap g <= receipt gap h. All gaps below 0 and above 20 collapse to
  // 0 and 21 respectively. We can realize every pair with no returns.
  function challenge(rows,t) {
    const all=policies(rows);
    if(all.length<2 || rows.length>=12) return null;
    if (rows.length===1 && W.key(rows[0])===W.key(box(32,32)) && rows[0].decision==="clear")
      return box(95-t,96);
    let best=null, bestScore=Infinity;
    const maxGap=21;
    const tieRange=(maxGap+1)**2;
    for(let g=0;g<=maxGap;g++) for(let h=g;h<=maxGap;h++) {
      const billed=96+g;
      const line=box(billed-h,billed);
      const clears=all.filter(p=>W.decide(p,line)==="clear").length;
      if(!clears || clears===all.length) continue;
      // Prefer an even partition, then fewer excess units and a smaller shortage.
      const imbalance=Math.abs(2*clears-all.length);
      const score=imbalance*tieRange+g*(maxGap+1)+h;
      if(score<bestScore) {best=line;bestScore=score;}
    }
    return best;
  }
  function inspect(rows, line, preferred) {
    const saved=policies(rows);
    const clear=saved.filter(p=>W.decide(p,line)==="clear");
    const blocked=rows.findIndex(r=>W.decide(preferred,r)!==r.decision);
    return {clear:clear.length,hold:saved.length-clear.length,blocked};
  }
  return {families,box,evidence,valid,policies,conflict,decision,challenge,inspect};
})();
if(typeof module!=="undefined") module.exports=Lesson;
