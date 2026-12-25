"use strict";
const el = id => document.getElementById(id);
const usd = n => n.toLocaleString("en-US",{style:"currency",currency:"USD"});
const {box}=Lesson;
const text = (id,s) => { el(id).textContent = s; };
let rule, revision=1, prior=null;
// A packaged sibling stays local, including offline copies.
const trialUrl=/\/imprint\/(index\.html)?$/.test(location.pathname) ?
  "../trial/index.html" : el("send").getAttribute("href");

el("nextLab").href=trialUrl;
const sourceRoot="https://github.com/radalzubi/imprint/blob/e859ef95f8fe0141e17279e6cc69cf6bf0308762/";
const browserChecks="https://github.com/radalzubi/trial/blob/b90f8fb0dc36d8b1ca718213b2f7e08e8da55b5a/lab_check.py#";
function showLogic(status) {
  const rejected=status.retryIndex>=0;
  const picked=status.ready;
  const shortest="https://github.com/radalzubi/imprint/blob/777a2db7952994f8db4f854a26e1be61f7b1baad/lab/specificity.js#L19-L35";
  el("logic").href=status.contradiction.length?shortest:sourceRoot+(rejected?"lab/lesson.js#L17-L35":picked?"lab/lesson.js#L27-L35":"lab/infer.js#L2-L11");
  text("logic",rejected?"Why the lesson stopped":picked?"What allows export":"How the rules narrow");
  el("logicTest").href=sourceRoot+(rejected?"test_reference.py#L80-L103":picked?"test_lab.py#L61-L90":"test_reference.py#L56-L91");
  text("logicTest",rejected?"Conflict tests":picked?"Teaching tests":"Check the counts");
}

function pallet(x) {
  const net = x.received === null ? 0 : x.received - x.returned;
  const svg = el("pallet");
  const amount=rule?el("price").valueAsNumber:25;
  text("billTotal",Number.isFinite(amount)?usd(amount*x.billed).replace(".00",""):"—");
  text("billUnits",x.billed+" × "+(Number.isFinite(amount)?usd(amount).replace(".00",""):"—"));
  svg.setAttribute("aria-valuenow",x.received??0);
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
  const msg = x.received === null ? "Receipt unknown" : `${net} kept · ${x.returned} returned · ${96-x.received} absent`;
  svg.setAttribute("aria-valuetext",msg);
  text("counts",msg);
}

let rows=[], draft=box(32,32), editing=-1, paused=false, notice="";
const controls=["arrived","returns","bill"];
const allowance=()=>el("tolerance").valueAsNumber;
const stage=document.querySelector(".stage");
const uiButton=(label,fn,primary=false)=>{
  const b=document.createElement("button");
  b.textContent=label;
  if(primary) b.className="primary";
  b.onclick=fn;
  return b;
};
function invalidate() {
  prior=null;
  el("standard").value=el("tenant").value;
  el("proof").hidden=true;
  rule=null;
  el("exports").hidden=el("probe").hidden=el("linkBox").hidden=el("lessonBox").hidden=true;
  el("approve").hidden=false;
  el("send").removeAttribute("href");
  text("json","");
}
function pristine() {
  return editing<0 && !rows.length && Workflow.key(draft)===Workflow.key(box(32,32));
}
function redrawMatrix() {
  const evidence=rows.filter((_,i)=>i!==editing);
  const fitted=Lesson.policies(evidence);
  const x=rule?probeLine():draft;
  const valid=x && Workflow.valid(x) && (!rule ||
    (el("price").valueAsNumber===25 && !document.querySelector(".inputs :invalid")));
  const active=valid?fitted.filter(p=>Workflow.decide(p,x)==="clear").length:0;
  const caption=valid ? active+" would pay · "+(fitted.length-active)+" would hold" :
    "Quantity preview paused for review";
  text("forecast",caption);
  text("survive",fitted.length+" / 42 fit"+(editing<0?"":" without #"+(editing+1)));
  el("possibilities").hidden=!rows.length;
  const matrix=el("matrix");
  matrix.setAttribute("aria-label",el("survive").textContent+". "+caption);
  if(!matrix.children.length){
    for(const name of ["Order","Net"]) {
      const line=document.createElement("div");
      const label=document.createElement("b");label.textContent=name;line.append(label);
      for(let i=0;i<=20;i++) line.append(document.createElement("span"));
      matrix.append(line);
    }
  }
  Lesson.families.forEach((policy,k)=>{
    const line=matrix.children[k];
    for(let t=0;t<=20;t++) {
      const mark=line.children[t+1];
      const p={policy,tolerance:t};
      const fits=fitted.some(a=>a.policy===policy && a.tolerance===t);
      const decision=fits?(valid?Workflow.decide(p,x):"review"):"out";
      mark.className=decision+(t===allowance()?" preferred":"");
      mark.textContent={clear:"✓",hold:"–",out:"×",review:"?"}[decision];
      mark.title=(k?"Net receipts":"Order only")+" +"+t+" · "+(fits?decision:"eliminated");
    }
  });
}
function historyView(status) {
  el("evidence").open=rows.length>0;
  const t=allowance();
  text("settingLabel",el("tenant").selectedOptions[0].textContent+" · "+
    (Number.isInteger(t)?(t?"Allow "+t+" extra carton"+(t===1?"":"s"):"No extra cartons allowed"):"Check allowance"));
  const list=el("history");
  list.replaceChildren();
  rows.forEach((x,i)=>{
    const line=document.createElement("div");
    const conflict=status.contradiction.includes(i);
    const summary=document.createElement("span");
    summary.textContent=`#${i+1} · ${x.received} received − ${x.returned} returned · ${x.billed} billed · ${x.decision==="clear"?"PAY":"HOLD"}`;
    if(conflict) {line.className="incompatible";summary.textContent+=" · Conflict";}
    if(editing===i) summary.textContent+=" · Editing";
    line.append(summary);
    const edit=uiButton("Edit",()=>{
      draft=box(x.received,x.billed,x.returned);
      editing=i;paused=false;notice="";refresh();
      el("arrived").focus();
    });
    const remove=uiButton("Remove",()=>removeRow(i));
    for(const button of [edit,remove]) button.setAttribute("aria-label",button.textContent+" answer "+(i+1));
    const oppose=uiButton("Contradict",()=>{
      if(rows.length>=12) return;
      draft=box(x.received,x.billed,x.returned);
      editing=-1;
      rows.push({...draft,decision:x.decision==="clear"?"hold":"clear"});
      paused=false;refresh();
      el("actions").firstElementChild?.focus();
    });
    oppose.disabled=rows.length>=12;
    oppose.setAttribute("aria-label","Contradict answer "+(i+1));
    line.append(edit,oppose,remove);
    list.append(line);
  });
  const ranges=infer(rows,Workflow);
  const range=a=>!a.length?"none":a.length===1?"+"+a[0]:"+"+a[0]+" through +"+a.at(-1);
  text("space",status.options.length+" of 42 rules fit. Order only "+
    range(ranges.two_way)+". Net receipts "+range(ranges.three_way)+".");
  text("why",rows.length ?
    "Each extra carton allows another $25 on the bill." :
    "Your decisions appear here.");
  text("conflict",status.contradiction.length ?
    "No supported policy fits "+status.contradiction.map(i=>"#"+(i+1)).join(" and ")+". These are the fewest answers in conflict. Edit or remove one." :
    status.duplicate>=0 ? "Repeated quantities at #"+(status.duplicate+1)+". Remove or revise the duplicate before export." : "");
  el("undo").disabled=!rows.length;
  el("challenge").disabled=status.options.length<2 || rows.length>=12 || !el("tolerance").checkValidity();
}
function removeRow(i) {
  if(!rows.length) return;
  const [removed]=rows.splice(i,1);
  draft=box(removed.received,removed.billed,removed.returned);
  editing=-1;paused=false;notice="";refresh();
}
function choose(decision) {
  if(!Lesson.valid(draft)) return;
  const x={...draft,decision};
  if(editing>=0) rows[editing]=x;
  else if(rows.length<12) rows.push(x);
  else return;
  editing=-1;paused=false;notice="";
  const status=Lesson.decision(rows,allowance());
  if(!status.ready && !status.contradiction.length && status.duplicate<0) {
    const next=Lesson.challenge(rows,allowance());
    if(next) draft=next;
    else if(rows.length===1) draft=box(96,96);
  }
  refresh(status.ready);
  el("actions").firstElementChild?.focus();
}
function updateQuestion() {
  const x=draft;
  const net=x.received-x.returned;
  const risk=Math.max(0,x.billed-net)*25;
  text("phase",editing>=0?"Revise answer "+(editing+1):pristine()?"Supplier invoice":"Bill "+Math.min(12,rows.length+1));
  text("prompt",pristine()?"32 arrived. The bill is for 32. Pay $800 now?":
    net+" on hand. "+x.billed+" billed. Pay now?");
  text("money",pristine()?"64 cartons are still due.":risk?
    usd(risk)+" of the "+usd(x.billed*25)+" bill covers cartons you don’t have.":usd(x.billed*25)+" for "+x.billed+" cartons.");
  const t=allowance();
  text("explain",notice || (pristine()?"Pay for this delivery or ask the supplier to wait.":
    "Checking the order allows "+(96+t)+" cartons. Checking delivery too allows "+(net+t)+"."));
  syncControls(draft);
}
function syncControls(x) {
  el("returns").max=x.received;
  for(const [i,k] of controls.entries()) {
    const v=[x.received,x.returned,x.billed][i];
    el(k).value=v;el(k).nextElementSibling.textContent=v;
  }
  pallet(x);
  redrawMatrix();
}
function refresh(allowDraft=false,probe=null) {
  invalidate();
  const status=Lesson.decision(rows, allowance());
  const {options,selected,contradiction,duplicate,ready}=status;
  historyView(status);
  showLogic(status);
  const actions=el("actions");actions.replaceChildren();
  const action=(...args)=>actions.append(uiButton(...args));
  el("manipulate").hidden=false;
  el("pallet").setAttribute("tabindex","0");
  el("pallet").setAttribute("role","slider");
  updateQuestion();
  if(!el("tolerance").checkValidity()) {
    text("phase","Allowance invalid");text("prompt","Enter 0–20 whole units.");
    text("money","");text("explain","");text("candidates","Export paused.");return;
  }
  if(paused || ((contradiction.length||duplicate>=0) && editing<0)) {
    text("phase","Manual review");
    text("prompt",paused?"What else matters?":contradiction.length?"These answers don’t fit.":"Same line twice.");
    text("candidates",paused?"The bill needs review.":el("conflict").textContent);
    text("explain",paused?"This lesson checks quantities only.":rows.length===1?
      "Both checks disagree with that answer. Neither requires a full delivery.": "Revise your answer or remove a conflicting line.");
    action("Try again",()=>{
      if(paused) {paused=false;refresh();}
      else removeRow(status.retryIndex);
      el("actions").firstElementChild?.focus();
    },true);
    return;
  }
  if(ready && allowDraft && editing<0) {
    const {policy,tolerance}=selected[0];
    rule=Workflow.create(el("tenant").value,policy,tolerance,rows);
    rule.revision=revision;
    text("why",Specificity.explain(rule));
    const net=policy==="three_way";
    text("phase","Your rule after "+rows.length+" answers");
    text("prompt",net?"Check the order and delivery":"Check the order only");
    text("money",net?"Subtract returns from the delivery.":"Bills can pass before every carton arrives.");
    text("candidates",options.length===1?"Only this rule fits your answers.":options.length+" rules still fit. Your allowance of "+tolerance+" picks this one.");
    text("explain","Try another bill or test the rule on other shipments.");
    text("rule",(net?"Check the order and the cartons kept.":"Check the order only.")+" Add "+tolerance+" units to each limit. Hold the bill if any count is missing.");
    text("json",JSON.stringify(rule,null,2));
    const single=Workflow.decide(rule,box(32,32));
    text("pair","Two $800 invoices each cover the same 32 cartons. Your rule would "+single+" each on its own. Trial runs a separate test to stop both bills claiming those cartons.");
    el("raceLink").href=trialUrl+"#reserveLedger";
    action("Test & export",()=>{
      el("probe").scrollIntoView({block:"start"});
      el("hunt").focus({preventScroll:true});
    },true);
    action("Revise answer",()=>{el("history").lastElementChild.querySelector("button").click();});
    if(rows.length<12) action("Teach another",()=>newExample(Specificity.identify(rule).witnesses[0]));
    probeIndex=-1;
    text("nextProbe","Next · "+probes[0][0]);
    el("probe").hidden=false;
    if(probe) load(probe.x,probe.price);
    else load(draft);
    return;
  }
  const t=allowance();
  text("candidates",editing>=0 ? "Editing #"+(editing+1)+". Choose Pay or Hold to replace it." :
    !rows.length ? (pristine()?"":"Choose whether this bill can be paid.") :
    selected.length ? (rows.length===1 && Workflow.key(rows[0])===Workflow.key(box(32,32))?
      "All 42 rules accept the first bill. Both checks allow 32, for each of the 21 allowances from 0 to 20.":
      selected.length+" rules fit at +"+t+". "+options.length+" fit across all allowances.") :
    `None fit +${t}. Try +${options[0]?.tolerance} or revise your evidence.`);
  if(rows.length<12 || editing>=0) {
    action("Pay now",()=>choose("clear"),true);
    action("Hold",()=>choose("hold"),true);
    action("It depends",()=>{paused=true;refresh();});
  } else text("explain","At the 12-line limit. Remove a line or choose a compatible allowance.");
  if(editing>=0) action("Cancel",()=>{editing=-1;paused=false;refresh(true);});
  if(ready && editing<0) action("Use saved answers",()=>refresh(true));
  if(!selected.length && options.length) action("Try +"+options[0].tolerance,()=>{
    el("tolerance").value=options[0].tolerance;refresh(true);
  });
}
function newExample(witness) {
  // Propose quantities only. Only the user's next answer enters the lesson.
  draft=witness ? box(witness.received,witness.billed,witness.returned)
    : Lesson.challenge(rows,allowance()) || box(96,96);
  editing=-1;paused=false;
  notice=witness?"This bill helps distinguish the remaining rules.":"";
  refresh();
  stage.scrollIntoView({block:"start"});
  el("arrived").focus({preventScroll:true});
}
function probeLine(){
  return box(el("unknown").checked?null:el("received").valueAsNumber,
    el("billed").valueAsNumber,el("returned").valueAsNumber);
}
function load(x,price=25) {
  for(const k of ["received","billed","returned"]) el(k).value=x[k]??0;
  el("price").value=price;
  el("unknown").checked=x.received===null;
  evaluate();
}
function evaluate() {
  for(const id of ["correct","share","flip","linkBox","lessonBox"]) el(id).hidden=true;
  text("correction","");
  const unknown=el("unknown").checked;
  el("received").disabled=unknown;
  const x=box(unknown?null:el("received").valueAsNumber,el("billed").valueAsNumber,el("returned").valueAsNumber);
  const price=el("price").valueAsNumber;
  const invalid=!Workflow.valid(x)||!Number.isFinite(price)||document.querySelector(".inputs :invalid");
  const review=invalid||price!==25;
  el("decisionCode").href=sourceRoot+(review?"lab/dock.js#L274-L299":"lab/workflow.js#L10-L20");
  text("decisionCode",review?"Review conditions":"Decision engine");
  const over=x.received!==null && x.billed>x.received-x.returned;
  el("decisionTest").href=invalid?sourceRoot+"test_lab.py#L12-L44":
    review?browserChecks+"L134-L135":unknown?browserChecks+"L132-L133":
    x.returned?browserChecks+"L129-L131":over?browserChecks+"L136-L143":sourceRoot+"test_lab.py#L46-L59";
  text("decisionTest",invalid?"Invalid data tests":review?"Price test":unknown?"Missing receipt test":
    x.returned?"Return test":over?"Correction test":"Allowance tests");
  if(invalid) {
    redrawMatrix();
    text("result","Manual review · Enter valid amounts. Returns cannot exceed known receipts.");
    return;
  }
  if(x.received!==null && x.billed<=117) syncControls(x);
  else {
    pallet(x);redrawMatrix();
  }
  el("manipulate").hidden=x.received===null || x.billed>117;
  el("pallet").setAttribute("tabindex",el("manipulate").hidden?"-1":"0");
  el("pallet").setAttribute("role",el("manipulate").hidden?"img":"slider");
  const net = x.received===null ? null : x.received-x.returned;
  const amount=usd(price*x.billed);
  const exposure=net===null ? "The delivery count is missing." : usd(price*Math.max(0,x.billed-net))+" above the value of the cartons kept.";
  const limits="Order limit "+(96+rule.tolerance)+(rule.policy==="three_way" && net!==null?" · Receipt limit "+(net+rule.tolerance):"");
  text("result",(price!==25 ? "REVIEW · Price differs from $25. Quantity rule skipped." :
    Workflow.decide(rule,x).toUpperCase()+" · "+(unknown?"Missing receipt.":limits+"."))
    +" Bill "+amount+". "+exposure);
  el("share").hidden=false;
  el("share").onclick=()=>{
    const data=lessonState({x,price});
    el("link").value=location.href.split("#")[0]+"#lesson="+encodeURIComponent(JSON.stringify(data));
    el("linkBox").hidden=false;el("link").select();
  };
  if (price!==25 || net===null) return;
  const limit=(rule.policy==="two_way"?96:Math.min(96,net))+rule.tolerance;
  const opposite=x.billed<=limit?limit+1:limit;
  if(opposite>0) {
    el("flip").hidden=false;
    text("flip",`Try ${opposite} billed`);
    el("flip").onclick=()=>load({...x,billed:opposite});
  }
  if (x.billed>net && net>0) {
    text("correction",`If you only want to pay for the ${net} on hand, request a new ${usd(price*net)} invoice. Paying that amount against ${amount} would leave ${usd(price*(x.billed-net))} open. This rule only decides whole bills.`);
    el("correct").hidden=false;
    el("correct").onclick=()=>load({...x,billed:net});
  }
}
const probes=Object.entries({
  "Full pallet":()=>[box(96,96)], "Partial":()=>[box(32,32)], "96 billed, 32 here":()=>[box(32,96)], "Return":()=>[box(96,96,1)],
  "Missing":()=>[box(null,96)], "Price changed":()=>[box(96,96),26],
  "At limit":()=>[box(96,96+rule.tolerance)], "One above":()=>[box(96,97+rule.tolerance)]
});
let probeIndex=-1;
function pickProbe(i) {
  probeIndex=i;
  load(...probes[i][1]());
  text("nextProbe","Next · "+probes[(i+1)%probes.length][0]);
}
probes.forEach(([label],i)=>el("cases").append(uiButton(label,()=>pickProbe(i))));
el("nextProbe").onclick=()=>pickProbe((probeIndex+1)%probes.length);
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
function manipulate() {
  el("lessonBox").hidden=true;
  const arrived=+el("arrived").value;
  const x=box(arrived,+el("bill").value,Math.min(arrived,+el("returns").value));
  if(rule) return load(x,el("price").valueAsNumber);
  draft=x;notice="";
  if(paused) {paused=false;refresh();return;}
  const retryIndex=Lesson.decision(rows,allowance()).retryIndex;
  if(retryIndex>=0 && editing<0) {
    editing=retryIndex;
    refresh();
  } else if(el("tolerance").checkValidity()) updateQuestion();
}
controls.forEach(id=>el(id).oninput=manipulate);
function changeReceipt(value) {
  if(el("manipulate").hidden) return;
  el("arrived").value=value;manipulate();
}
const palletSvg=el("pallet");
palletSvg.onkeydown=e=>{
  const n=+el("arrived").value;
  const k={ArrowUp:n+1,ArrowRight:n+1,ArrowDown:n-1,ArrowLeft:n-1,Home:0,End:96,PageUp:n+16,PageDown:n-16};
  if(Object.hasOwn(k,e.key)) {e.preventDefault();changeReceipt(k[e.key]);}
};
let drag=null;
palletSvg.onpointerdown=e=>{
  if(e.button!==0||el("manipulate").hidden) return;
  palletSvg.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,y:e.clientY,n:+el("arrived").value,height:palletSvg.clientHeight};
};
palletSvg.onpointermove=e=>{
  if(e.pointerId!==drag?.id) return;
  changeReceipt(drag.n+Math.round((drag.y-e.clientY)*96/drag.height));
};
palletSvg.onlostpointercapture=()=>{drag=null;};
el("undo").onclick=()=>removeRow(rows.length-1);
el("challenge").onclick=()=>newExample();
function reset() {
  // Customer changes start a fresh lesson, including its quantity allowance.
  el("tolerance").value=0;
  el("lessonLink").value=el("link").value="";
  revision=1;
  rows=[];draft=box(32,32);editing=-1;paused=false;notice="";refresh();
}
el("tenant").onchange=reset;
el("reset").onclick=reset;
el("tolerance").oninput=()=>{
  if(rows.length===1 && editing<0 && el("tolerance").checkValidity()) {
    draft=Lesson.challenge(rows,allowance())||draft;
  }
  refresh(true);
};
function lessonState(probe) {
  const challenge=probe && !el("proof").hidden?{recheck:true,target:el("standard").value}:{};
  return {tenant:el("tenant").value,t:allowance(),rows,draft,editing,paused,probe,revision,...challenge};
}
el("shareLesson").onclick=()=>{
  const probe=rule?{x:probeLine(),price:el("price").valueAsNumber}:null;
  if(!el("tolerance").checkValidity() || (probe && (!Workflow.valid(probe.x)||!probe.price||document.querySelector(".inputs :invalid")))) {
    text("conflict","Resolve invalid inputs before sharing.");return;
  }
  el("lessonLink").value=location.href.split("#")[0]+"#lesson="+encodeURIComponent(JSON.stringify(lessonState(probe)));
  el("lessonBox").hidden=false;el("lessonLink").select();
};
el("experiment").hidden=false;
function restore() {
  if(location.hash) {
    el("experiment").open=true;
    el("experiment").scrollIntoView();
    if(location.hash==="#experiment") return reset();
  }
  if(!location.hash) return reset();
  try {
    if(!location.hash.startsWith("#lesson=")||location.hash.length>5000) throw Error();
    let state=JSON.parse(decodeURIComponent(location.hash.slice(8)));
    if(Array.isArray(state)) {
      const [tenant,policy,t,r,b,k,price]=state;
      if(!["two_way","three_way"].includes(policy)) throw Error();
      const short=box(95-t,96);
      state={tenant,t,draft:short,editing:-1,paused:false,rows:[
        {...box(32,32),decision:"clear"},{...short,decision:policy==="two_way"?"clear":"hold"}
      ],probe:{x:box(r,b,k),price}};
    }
    const {tenant,t,probe}=state;
    revision=state.revision??1;
    if(!Number.isInteger(revision)||revision<1||revision>1000000) throw Error();
    const saved=Lesson.evidence(state.rows);
    if(!["north","south"].includes(tenant) || !Number.isInteger(t)||t<0||t>20
      || !Lesson.valid(state.draft) || !Number.isInteger(state.editing)||state.editing< -1
      || state.editing>=saved.length || typeof state.paused!=="boolean") throw Error();
    if(probe) {
      const {x,price}=probe;
      if(!Workflow.valid(x)||x.ordered!==96||x.received>96||x.returned===null||x.returned>96
        ||!Number.isFinite(price)||price<.01||price>100000||+price.toFixed(2)!==price) throw Error();
    }
    rows=saved;draft=box(state.draft.received,state.draft.billed,state.draft.returned);
    editing=state.editing;paused=state.paused;notice="";
    el("tenant").value=tenant;el("tolerance").value=t;
    refresh(!!probe,probe);
    if(state.recheck===true && rule) {
      if(["north","south","rate"].includes(state.target)) el("standard").value=state.target;
      // Shared probes retain the exact price and quantities, even after a manual edit.
      displaySweep(null,state.target===undefined);
      el("sweep").scrollIntoView({block:"start"});
      el("hunt").focus({preventScroll:true});
    }
  } catch {reset();text("explain","Invalid lesson link. Start a new one.");}
}
window.addEventListener("hashchange",restore);
restore();

function displaySweep(saved=null,inspect=true) {
  el("lessonBox").hidden=el("linkBox").hidden=true;
  const target=el("standard").value;
  const report=Sweep.run(rule,target);
  const {first,excess,delayed}=report;
  const count=n=>n.toLocaleString("en-US");
  el("proof").hidden=false;
  el("comparison").hidden=!first;
  el("repair").hidden=true;
  el("revert").hidden=!prior;
  text("tally",count(excess+delayed)+" mismatches / 556,101 bills · Revision "+revision);
  if(!first) {
    text("witness",saved?
      "Same bill rechecked · "+saved.line.billed+" billed, "+(saved.line.received-saved.line.returned)+" kept. "+
      saved.actual.toUpperCase()+" changed to "+Workflow.decide(rule,saved.line).toUpperCase()+". All combinations rechecked.":
      "Every complete shipment matches this target. Try the 5% contract to find a limit of your rule.");
    text("proposal",saved?"Check your revised answers, then approve the rule to test it in Trial.":
      "Missing counts, changed prices and overlapping invoices need separate checks below.");
    return;
  }
  const {line,actual,expected,cap,limit}=first;
  if(inspect) load(line);
  text("witness",count(excess)+" would clear too much · "+count(delayed)+" would delay valid bills. First mismatch · "+
    line.received+" arrived − "+line.returned+" returned. Your rule would "+actual+" the "+
    usd(line.billed*25)+" bill for "+line.billed+". The target says "+expected+
    " because "+line.billed+(expected==="clear"?" fits":" exceeds")+" its limit of "+limit+"."+
    (expected==="hold"?" That is "+usd(25*(line.billed-limit))+" above the target.":" The entire bill would wait."));
  for(const [id,value] of [["yourCap",cap],["targetCap",limit]]) {
    text(id,String(value));
    el(id).nextElementSibling.style.width=100*value/117+"%";
  }
  const patch=revision>=1000000?{blocked:false}:Sweep.repair(rule,target);
  if(!patch) {
    text("proposal","No exact repair with a fixed allowance. Net receipts would need at least +4 to pay 84 on 80, but at most +2 to hold 43 on 40. Order-only pays both. Send percentage terms to review.");
    return;
  }
  if(patch.blocked || revision>=1000000) {
    text("proposal",patch.blocked?"Remove an answer to make room for the bill that separates these rules.":"Revision limit reached. Restart the lesson.");
    return;
  }
  const edits=patch.changed.map(x=>"#"+(x.index+1)+" to "+x.decision).join(", ");
  text("proposal","Try "+(patch.next.policy==="three_way"?"net receipts":"order only")+" +0 for "+rule.tenant+
    ". "+(edits?"Change "+edits+". Every listed edit is required. ":"Keep all answers. ")+
    (patch.add?"Add 96 billed on 95 received and choose "+patch.next.examples.at(-1).decision+". ":"")+
    "Approval resets. You can undo this revision.");
  el("repair").hidden=false;
  el("repair").onclick=()=>{
    const savedRule=rule;
    installRevision(patch.next,target,line);
    prior=savedRule;
    displaySweep(first);
    el("revert").focus();
  };
}
function installRevision(w,target,line) {
  rows=w.examples.map(x=>({...x}));
  revision=w.revision;
  draft=line;
  el("tolerance").value=w.tolerance;
  refresh(true);
  el("standard").value=target;
}
el("hunt").onclick=()=>displaySweep();
el("standard").onchange=()=>displaySweep();
el("revert").onclick=()=>{
  if(!prior) return;
  installRevision(prior,el("standard").value,draft);
  displaySweep();
  el("hunt").focus();
};
