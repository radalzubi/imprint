"use strict";
const el = id => document.getElementById(id);
const usd = n => n.toLocaleString("en-US",{style:"currency",currency:"USD"});
const box = (received,billed,returned=0) => ({ordered:96,billed,received,returned});
const text = (id,s) => { el(id).textContent = s; };
let rule;
// A packaged sibling stays local, including offline copies.
const trialUrl=/\/imprint\/(index\.html)?$/.test(location.pathname) ?
  "../trial/index.html" : el("send").getAttribute("href");

function pallet(x) {
  const net = x.received === null ? 0 : x.received - x.returned;
  const svg = el("pallet");
  const drawing = x.received+"/"+x.returned;
  if(svg.dataset.drawing===drawing) return;
  svg.dataset.drawing=drawing;
  let art = '<ellipse fill="#554222" opacity=".13" cx="260" cy="311" rx="227" ry="78"/>';
  function block(cx,y,a,b,h,top,left,right,tape=false) {
    return `<g transform="translate(${cx} ${y})" stroke="#503521" stroke-linejoin="round" stroke-width="1.35">
      <path fill="${left}" d="M${-a} 0 L0 ${b} v${h} l${-a} ${-b}Z"/>
      <path fill="${right}" d="M${a} 0 L0 ${b} v${h} l${a} ${-b}Z"/>
      <path fill="${top}" d="M${-a} 0 L0 ${-b} ${a} 0 0 ${b}Z"/>
      ${tape ? '<path stroke="#fff1ba" opacity=".85" stroke-width="5" fill="none" d="M-21 -10L21 10v8"/><path stroke-width="2" d="M-33 15l10 5m-10 -1l7 3"/>' : ""}
    </g>`;
  }
  for(const i of [-1,0,1]) for(const j of [-1,0,1]) art += block(260+91*(i-j),286+42*(i+j),30,14,21,"#ddad69","#af7441","#76442d");
  art += block(260,273,220,101,13,"#edc38a","#cf8e51","#885435");
  // Four by four cartons per tier, six tiers. Back to front within each tier.
  for(let n=0;n<96;n++) {
    const i = n%4, j = Math.floor(n/4)%4, z = Math.floor(n/16);
    const cx = 260+(i-j)*47, y = 207+(i+j)*22-(z+1)*29;
    if(n < net) art += block(cx,y,42,20,29,"#ffdb94","#e39e52","#b8612d",true);
    else if(n < x.received) art += block(cx,y,42,20,29,"#ffbda0","#cf4328","#a32b0f");
    else art += `<path d="M${cx-42} ${y}l42 -20 42 20 -42 20Z M${cx} ${y+20}v29" fill="none" stroke="#574735" stroke-dasharray="3 4" opacity=".38"/>`;
  }
  svg.innerHTML = art;
  const msg = x.received === null ? "Receipt unknown" : `${net} kept · ${x.returned} returned (red) · ${96-x.received} absent`;
  svg.setAttribute("aria-label",msg);
  text("counts",msg);
}

function showSpace(examples){
  const {two_way,three_way}=infer(examples,Workflow);
  const range=a=>!a.length?'none':a.length===1?'+'+a[0]:'+'+a[0]+' through +'+a.at(-1);
  text('space', (two_way.length+three_way.length)+' of 42 exportable combinations fit your answers. Order only '+range(two_way)+'. Net receipts '+range(three_way)+'. Each extra unit permits $25 more. The selected allowance is a choice, not a learned price limit.');
}
function teach(step=1,replay=null) {
  rule = null;
  const answers=step===1?[]:[{...box(32,32),decision:'clear'}];
  showSpace(answers);
  el("probe").hidden = el("exports").hidden = true;
  el("approve").hidden = false;
  el("actions").replaceChildren();
  const t = el("tolerance").valueAsNumber;
  const partial = box(32,32), short = box(95-t,96);
  const action = (label,fn,primary=false) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => { fn(); if(rule) el("cases").firstElementChild.focus({preventScroll:true});
      else el("actions").firstElementChild?.focus(); };
    if(primary) b.className = "primary";
    el("actions").append(b);
  };
  if (!el("tolerance").checkValidity() || !Number.isInteger(t)) {
    text("phase","Allowance invalid");
    text("prompt","Enter 0–20 whole units.");
    text("money",""); text("explain",""); text("candidates","");return;
  }
  const x = step===2 ? short : partial;
  pallet(x);
  text("phase",step===1 ? "01 / Partial delivery" : "02 / One beyond allowance");
  text("prompt",step===1 ? "If 32 arrived and only 32 are billed, do you pay for those now?" :
    `${x.received} arrived. The bill says 96. Would you pay it?`);
  text("money", `${x.billed} × $25 = ${usd(x.billed*25)} · ${step===1 ? "$1,600 remains unbilled." : usd((96-x.received)*25)+" lacks receipts."}`);
  text("explain",step===1 ? "Pay the entire 32-carton invoice. A 96-carton invoice would need correction to 32 before paying $800 under strict matching." :
    `Both rules paid for 32. This bill exceeds net receipts plus your ${t}-unit allowance by one. Only the order check passes.`);
  text("candidates",step===1 ?
    `3 possibilities · Wait for all 96, check order +${t}, or also check net receipts +${t}.` :
    `2 remain · Full delivery ruled out. Order +${t} permits ${96+t}. Net receipts +${t} permit 95.`);
  function stop(reason,unresolved=false) {
    if(!unresolved)showSpace([...answers,{...x,decision:'hold'}]);
    text("candidates",unresolved ? `Unresolved · ${step===1?3:2} possibilities at +${t}. Ask a person.` :
      `0 supported rules at +${t}. A full-delivery requirement remains possible.`);
    text("phase","Manual review");
    text("explain",reason+" No rule exported.");
    el("actions").replaceChildren();
    action("Try again",()=>teach(step),true);
  }
  function select(policy) {
    rule = Workflow.create(el("tenant").value,policy,t,[
      {...partial,decision:"clear"}, {...short,decision:policy==="two_way"?"clear":"hold"}
    ]);
    showSpace(rule.examples);
    el("actions").replaceChildren();
    action("Revise answer",()=>teach(2));
    text("phase","03 / Test the lesson");
    const statement = policy==="two_way" ? "Check the order only. Known short receipts can pass." :
      "Check the order and net receipts. Returns reduce the receipt limit.";
    text("prompt",policy==="two_way"?"Order only":"Order and net receipts");
    text("money",statement);
    text("candidates",`1 of 2 supported rules at +${t} · ${policy==="two_way"?
      "The receipt gate would have held the second bill." : "The order alone would have cleared the second bill."} The allowance is your input.`);
    text("explain","Change a line below to see the decision and exposure.");
    text("rule",el("space").textContent+" "+statement+" Add "+t+" units to each limit. Unknown counts always hold.");
    text("json",JSON.stringify(rule,null,2));
    el("probe").hidden=false;
    if(replay) load(replay.x,replay.price);
    else load(short);
    el("probe").scrollIntoView({block:"start"});
  }
  action("Pay now",()=>step===1?teach(2):select("two_way"),true);
  action("Hold",()=>step===1?stop("Both rules would pay. Requiring all 96 needs another policy."):select("three_way"));
  action("It depends",()=>stop("Record the missing condition with a reviewer.",true));
  if(replay) select(replay.policy);
}
function load(x,price=25) {
  for(const k of ["received","billed","returned"]) el(k).value=x[k]??0;
  el("price").value=price;
  el("unknown").checked=x.received===null;
  evaluate();
}
function evaluate() {
  for(const id of ["correct","share","flip","linkBox"]) el(id).hidden=true;
  text("correction","");
  const unknown=el("unknown").checked;
  el("received").disabled=unknown;
  const x=box(unknown?null:el("received").valueAsNumber,el("billed").valueAsNumber,el("returned").valueAsNumber);
  const price=el("price").valueAsNumber;
  if(!Workflow.valid(x)||!Number.isFinite(price)||document.querySelector(".inputs :invalid")) {
    text("result","Manual review · Enter valid amounts. Returns cannot exceed known receipts.");
    return;
  }
  pallet(x);
  const rows = x.received===null ? null : x.received-x.returned;
  const amount=usd(price*x.billed);
  const exposure=rows===null ? "Receipt exposure unknown." : usd(price*Math.max(0,x.billed-rows))+" above net receipts.";
  const limits="Order limit "+(96+rule.tolerance)+(rule.policy==="three_way" && rows!==null?" · Receipt limit "+(rows+rule.tolerance):"");
  text("result",(price!==25 ? "REVIEW · Price differs from $25. Quantity rule skipped." :
    Workflow.decide(rule,x).toUpperCase()+" · "+(unknown?"Missing receipt.":limits+"."))
    +" Bill "+amount+". "+exposure);
  el("share").hidden=false;
  el("share").onclick=()=>{
    const data=[rule.tenant,rule.policy,rule.tolerance,x.received,x.billed,x.returned,price];
    el("link").value=location.href.split("#")[0]+"#lesson="+encodeURIComponent(JSON.stringify(data));
    el("linkBox").hidden=false;el("link").select();
  };
  if (price!==25 || rows===null) return;
  const limit=(rule.policy==="two_way"?96:Math.min(96,rows))+rule.tolerance;
  const opposite=x.billed<=limit?limit+1:limit;
  if(opposite>0) {
    el("flip").hidden=false;
    text("flip",`Try ${opposite} billed → ${x.billed<=limit?"hold":"clear"}`);
    el("flip").onclick=()=>load({...x,billed:opposite});
  }
  if (x.billed>rows && rows>0) {
    text("correction",`If you only want to pay for the ${rows} on hand, request a new ${usd(price*rows)} invoice. Paying that amount against ${amount} would leave ${usd(price*(x.billed-rows))} open. This rule only decides whole bills.`);
    el("correct").hidden=false;
    el("correct").onclick=()=>load({...x,billed:rows});
  }
}
for(const [label,get] of Object.entries({
  "Full pallet":()=>[box(96,96)], "Partial":()=>[box(32,32)], "96 billed, 32 here":()=>[box(32,96)], "Return":()=>[box(96,96,1)],
  "Missing":()=>[box(null,96)], "Price changed":()=>[box(96,96),26],
  "At limit":()=>[box(96,96+rule.tolerance)], "One above":()=>[box(96,97+rule.tolerance)]
})) {
  const b=document.createElement("button");b.textContent=label;b.onclick=()=>load(...get());el("cases").append(b);
}
document.querySelector(".inputs").oninput=evaluate;
el("approve").onclick=()=>{
  const raw=JSON.stringify(rule);
  Workflow.parse(raw);
  el("send").href=trialUrl+"#workflow="+encodeURIComponent(raw);
  el("approve").hidden=true;el("exports").hidden=false;el("save").focus();
};
el("save").onclick=()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(Workflow.parse(JSON.stringify(rule)),null,2)],{type:"application/json"}));
  a.download="workflow.v2.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
el("tenant").onchange=el("tolerance").oninput=el("reset").onclick=()=>teach();
function restore() {
  if(!location.hash) return teach();
  try {
    if(!location.hash.startsWith("#lesson=")||location.hash.length>300) throw Error();
    const [tenant,policy,t,r,b,k,price]=JSON.parse(decodeURIComponent(location.hash.slice(8)));
    const x=box(r,b,k);
    if(!["north","south"].includes(tenant)||!["two_way","three_way"].includes(policy)
      ||!Number.isInteger(t)||t<0||t>20||!Workflow.valid(x)||r>96||k===null||k>96
      ||!Number.isFinite(price)||price<.01||price>100000||+price.toFixed(2)!==price) throw Error();
    el("tenant").value=tenant;el("tolerance").value=t;
    teach(2,{policy,x,price});
  } catch {teach();text("explain","Invalid lesson link. Start a new one.");}
}
window.addEventListener("hashchange",restore);
restore();
