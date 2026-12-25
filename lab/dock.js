"use strict";
const el = id => document.getElementById(id);
const usd = n => n.toLocaleString("en-US",{style:"currency",currency:"USD"});
const box = (received,billed,returned=0) => ({ordered:96,billed,received,returned});
const text = (id,s) => { el(id).textContent = s; };
let rule;

function pallet(x) {
  const net = x.received === null ? 0 : x.received - x.returned;
  const svg = el("pallet");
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

function teach(step=1) {
  rule = null;
  el("probe").hidden = el("exports").hidden = true;
  el("approve").hidden = false;
  el("actions").replaceChildren();
  const t = el("tolerance").valueAsNumber;
  const partial = box(32,32), short = box(95-t,96);
  const action = (label,fn,primary=false) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => { fn(); el("actions").firstElementChild?.focus({preventScroll:true}); };
    if(primary) b.className = "primary";
    el("actions").append(b);
  };
  if (!el("tolerance").checkValidity() || !Number.isInteger(t)) {
    text("phase","Allowance invalid");
    text("prompt","Enter 0–20 whole units.");
    text("money",""); text("explain","");return;
  }
  const x = step===2 ? short : partial;
  pallet(x);
  text("phase",step===1 ? "01 / Partial delivery" : "02 / One beyond allowance");
  text("prompt",step===1 ? "If 32 arrived and only 32 are billed, do you pay for those now?" :
    `${x.received} arrived. The bill says 96. Would you pay it?`);
  text("money", `${x.billed} × $25 = ${usd(x.billed*25)} · ${step===1 ? "$1,600 remains unbilled." : usd((96-x.received)*25)+" lacks receipts."}`);
  text("explain",step===1 ? "The supplier can deliver the other 64 cartons later." :
    `Both rules paid for 32. This bill exceeds net receipts plus your ${t}-unit allowance by one. Only the order check passes.`);
  function stop(reason) {
    text("phase","Manual review");
    text("explain",reason+" No rule exported.");
    el("actions").replaceChildren();
    action("Try again",()=>teach(step),true);
  }
  function select(policy) {
    rule = Workflow.create(el("tenant").value,policy,t,[
      {...partial,decision:"clear"}, {...short,decision:policy==="two_way"?"clear":"hold"}
    ]);
    el("actions").replaceChildren();
    action("Revise answer",()=>teach(2));
    text("phase","03 / Test the lesson");
    const statement = policy==="two_way" ? "Check the order only. Known short receipts can pass." :
      "Check the order and net receipts. Returns reduce the receipt limit.";
    text("prompt",policy==="two_way"?"Order only":"Order and net receipts");
    text("money",statement);
    text("explain","Change a line below to see the decision and exposure.");
    text("rule",statement+" Add "+t+" units to each limit. Unknown counts always hold.");
    text("json",JSON.stringify(rule,null,2));
    el("probe").hidden=false;
    load(short);
    el("probe").scrollIntoView({block:"nearest"});
  }
  action("Pay now",()=>step===1?teach(2):select("two_way"),true);
  action("Hold",()=>step===1?stop("Both rules would pay. Requiring all 96 needs another policy."):select("three_way"));
  action("It depends",()=>stop("Record the missing condition with a reviewer."));
}
function load(x,price=25) {
  for(const k of ["received","billed","returned"]) el(k).value=x[k]??0;
  el("price").value=price;
  el("unknown").checked=x.received===null;
  evaluate();
}
function evaluate() {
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
}
for(const [label,get] of Object.entries({
  "Full pallet":()=>[box(96,96)], "Partial":()=>[box(32,32)], "Return":()=>[box(96,96,1)],
  "Missing":()=>[box(null,96)], "Price changed":()=>[box(96,96),26],
  "At limit":()=>[box(96,96+rule.tolerance)], "One above":()=>[box(96,97+rule.tolerance)]
})) {
  const b=document.createElement("button");b.textContent=label;b.onclick=()=>load(...get());el("cases").append(b);
}
document.querySelector(".inputs").oninput=evaluate;
el("approve").onclick=()=>{
  const raw=JSON.stringify(rule);
  Workflow.parse(raw);
  el("send").href="../trial/index.html#workflow="+encodeURIComponent(raw);
  el("approve").hidden=true;el("exports").hidden=false;el("save").focus();
};
el("save").onclick=()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(Workflow.parse(JSON.stringify(rule)),null,2)],{type:"application/json"}));
  a.download="workflow.v2.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
el("tenant").onchange=el("tolerance").oninput=el("reset").onclick=()=>teach();
teach();
