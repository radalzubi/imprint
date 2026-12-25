// Count the finite shipment domain exactly. A complete bill clears a prefix of 1…117.
"use strict";
const Sweep=(()=>{
  const W=typeof module!=="undefined"?require("./workflow.js"):Workflow;
  const L=typeof module!=="undefined"?require("./lesson.js"):Lesson;
  function reference(target,net) {
    switch(target) {
      case "north": return net;
      case "south": return 96;
      case "rate": return Math.floor(net*105/100);
      default: throw Error("Unknown benchmark");
    }
  }
  function run(rule,target) {
    let excess=0, delayed=0, first=null;
    for(let received=96;received>=0;received--) for(let returned=0;returned<=received;returned++) {
      // Query the actual portable engine for the last passing bill, including no passes.
      let low=0, high=118;
      while(high-low>1) {
        const mid=(low+high)>>1;
        if(W.decide(rule,L.box(received,mid,returned))==="clear") low=mid;
        else high=mid;
      }
      const limit=reference(target,received-returned);
      excess+=Math.max(0,low-limit);
      delayed+=Math.max(0,limit-low);
      if(!first && limit!==low) {
        const line=L.box(received,Math.min(limit,low)+1,returned);
        first={line,actual:W.decide(rule,line),expected:line.billed<=limit?"clear":"hold",limit,cap:low};
      }
    }
    return {excess,delayed,first};
  }
  function repair(rule,target) {
    // A fixed allowance cannot satisfy 84/80 (needs +4) AND 43/40 (needs <3).
    if(target==="rate") return null;
    const policy=target==="north"?"three_way":"two_way";
    const changed=[];
    const examples=rule.examples.map((x,i)=>{
      const decision=x.billed<=reference(target,x.received-x.returned)?"clear":"hold";
      if(decision!==x.decision) changed.push({index:i,decision});
      return {...x,decision};
    });
    const add=!L.decision(examples,0).ready;
    if(add && examples.length===12) return {blocked:true};
    if(add) examples.push({...L.box(95,96),decision:target==="north"?"hold":"clear"});
    const check=L.decision(examples,0);
    if(!check.ready || check.selected[0].policy!==policy) throw Error("Evidence cannot identify repair");
    const next=W.parse(JSON.stringify({...rule,policy,tolerance:0,examples,revision:rule.revision+1}));
    return {next,changed,add};
  }
  return {run,repair};
})();
if(typeof module!=="undefined") module.exports=Sweep;
