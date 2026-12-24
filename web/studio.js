"use strict";

// Input stays in this page until Record is explicitly enabled. The server owns
// every subsequent transition, including revocation and the approved rule.
const $ = (s) => document.querySelector(s);
const original = () => ({ordered:96, received:96, billed:96, returned:0});
let sample = original(), testLine = null, lesson = null;
let tenant = "north", tolerance = 0, layout = "moved", busy = false;
let editing = null, animation = 0, showRun = false;
let preview = null, selectedExample = null;
const challengeNames = {
  partial:"Partial delivery", returns:"One unit returned", missing:"Missing receipt",
  limit:"At the allowance", over:"One above the allowance"
};
const layouts = {
  moved: "Renamed and reordered buttons", classic: "Original layout",
  ambiguous: "Two possible targets", miswired: "Button saves the wrong decision",
  changed: "Customer changed the tolerance"
};
const outcomes = {clear:"Clear",hold:"Hold"};
const policyTitle = {two_way:"Order only",three_way:"Order and receipt"};
const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const units = n => n === null ? "unknown" : n.toLocaleString("en-US");
const count = n => units(n) + (n === 1 ? " unit" : " units");
const client = () => tenant === "north" ? "North" : "South";
const button = (action, label, cls="") =>
  '<button type="button" data-act="'+action+'" class="'+cls+'">'+label+"</button>";
const tag = (label, cls="") => '<div class="status '+cls+'">'+label+"</div>";
const heading = label => '<h1 tabindex="-1">'+label+"</h1>";
const note = (label, cls="") => '<div class="note '+cls+'">'+label+"</div>";
const pair = (...items) => '<div class="split">'+items.join("")+"</div>";
const stack = (...items) => '<div class="stack">'+items.join("")+"</div>";
const actions = (...items) => '<div class="bar">'+items.join("")+"</div>";
const analysis = () => lesson?.analysis;
const hasMissing = l => l.received === null || l.returned === null;
const recorded = () => analysis().trace[0].line;
const observed = () => analysis().trace[1].decision;
const resetView = () => {
  lesson = null; sample = original(); tenant = "north"; tolerance = 0;
  testLine = null; layout = "moved"; showRun = false;
  preview = selectedExample = null;
};

function cells(line) {
  if (hasMissing(line)) {
    return '<p class="cell-fallback">Net receipt unknown</p><p class="cell-note">Missing values stay unknown.</p>';
  }
  const total = Math.max(line.received, line.billed);
  const net = line.received - line.returned;
  const missing = line.billed - net;
  let text = units(net)+" available";
  if (missing > 0) text += " · "+units(missing)+" short of bill";
  else if (missing < 0) text += " · "+units(-missing)+" above bill";
  else text += " · matches bill";
  if (total > 144) {
    return '<p class="cell-fallback">'+units(net)+" net units</p><p class=\"cell-note\">"+text+"</p>";
  }
  let grid = '<div class="cells" aria-hidden="true">';
  for (let i=0; i<total; i++) {
    const style = i >= line.received ? "missing" : i >= net ? "returned" :
      i >= line.billed ? "extra" : "";
    grid += '<span class="cell '+style+'"></span>';
  }
  return grid + '</div><p class="cell-note">'+text+"</p>";
}

function renderSlip(line, {before=null, stamp=null, playback=false}={}) {
  const rows = [["ordered","Ordered"],["received","Received"],["billed","Billed"]];
  const metrics = rows.map(([key,label]) => {
    const value = line[key], changed = before && value !== before[key];
    return '<div class="metric '+(changed ? "changed " : "")+
      (value===null || value>999 ? "large" : "")+'"><dt>'+label+
      '</dt><dd><strong>'+(value === null ? "Unknown" : units(value))+"</strong>"+
      (changed ? '<span class="change">was '+units(before[key])+"</span>" : "")+"</dd></div>";
  }).join("");
  const testing = lesson?.status === "approved" && !before;
  let edit = button("line","Edit line","quiet");
  if (playback || ["drift","unsupported"].includes(lesson?.status)) edit = "";
  else if (testing) edit = button("test-line","Edit test line","quiet");
  else if (analysis()) edit = button("trace","Edit trace","quiet");
  const title = playback ? "Recorded line" : before ? "What if?" : testing ? "Test line" : "Quantity check";
  const seal = stamp ? '<span class="stamp '+stamp+'">'+(stamp === "clear"?"Cleared":"On hold")+"</span>" : "";
  $("#stage").innerHTML = '<article class="slip"><div class="slip-head"><div class="row"><h2>'+title+
    '</h2><span class="serial">'+client()+' / L-041</span></div><p>One line · Same unit and price</p></div>'+
    '<dl class="metrics">'+metrics+"</dl>"+cells(line)+seal+
    '<div class="row slip-bottom"><span>'+units(line.returned)+" returned · "+count(tolerance)+" tolerance</span>"+
    edit+"</div></article>";
}

function receiptInfo(line) {
  return units(line.ordered)+" ordered, "+units(line.received)+" received, "+
    units(line.billed)+" billed"+(line.returned !== 0 ? ", "+units(line.returned)+" returned" : "");
}

function demoView() {
  return heading("Would you clear this invoice line?")+
    "<p>Show Imprint how you check quantities. It will find the smallest change that could make you decide differently.</p>"+
    '<div class="settings">'+pair(
      '<label>Fictional customer<select id="tenant"><option value="north" '+(tenant==="north"?"selected":"")+
      '>North</option><option value="south" '+(tenant==="south"?"selected":"")+'>South</option></select></label>',
      '<label>Tolerance in units<input id="tolerance" required type="number" inputmode="numeric" min="0" max="20" step="1" value="'+tolerance+'"></label>')+
    '<p class="fine">One line, same unit and price. Set 0–20 extra units above each limit.</p></div>'+
    stack(button("start","Record this check","wide"),
      '<p class="fine">This saves only the line and your decision in local memory. No screen or keyboard capture. No payment or approval.</p>');
}

function recordView() {
  return tag("Recording one sandbox check","red")+heading("Show your decision")+
    "<p>"+receiptInfo(sample)+". Choose what you would do for "+client()+".</p>"+
    pair(button("clear","Clear quantity"),button("hold","Place hold","secondary"))+
    actions(button("line","Edit line","quiet"),button("cancel","Stop recording","quiet"))+
    '<p class="fine">Choosing a decision ends recording and plays your two recorded steps back.</p>';
}

function trace() {
  return '<div class="trace"><h3>What you showed</h3><p>'+receiptInfo(recorded())+
    ". You chose <strong>"+outcomes[observed()]+"</strong>.</p>"+
    '<div class="actions">'+button("play","Play trace","quiet")+button("trace","Edit trace","quiet")+"</div></div>";
}

function changeText(question) {
  const old = recorded(), next = question.line;
  const labels = {ordered:"ordered",received:"received",billed:"billed"};
  const changes = Object.keys(labels).filter(k=>old[k] !== next[k]);
  if (changes.length === 1) {
    const k = changes[0];
    if (k==="received" && next[k]<old[k]) return "What if only "+units(next[k])+" arrived?";
    return "What if "+units(next[k])+" were "+labels[k]+"?";
  }
  return "What would you do with this line?";
}

function policyDescription(rule, tol=tolerance) {
  if (rule === "two_way") return "Check the bill against the order"+(tol?" plus "+count(tol):"")+".";
  return "Check both order and net receipt"+(tol?", each plus "+count(tol):"")+".";
}
function policyPair() {
  const q = analysis().question;
  return '<div class="pair">'+Object.keys(policyTitle).map(rule =>
    '<div class="rule '+(analysis().candidates.includes(rule)?"":"dim")+'"><b>'+policyTitle[rule]+
    '</b><p>'+policyDescription(rule)+'</p><span class="prediction '+q.predictions[rule]+'">'+
    outcomes[q.predictions[rule]]+"</span></div>").join("")+"</div>";
}

const issues = {
  missing:"This line is missing a receipt or return count. A safe hold cannot teach a rule. Fill in the missing information to continue.",
  contradiction:"Neither rule explains that decision. Check the recorded fields or start a new lesson with the correct tolerance.",
  inconsistent:"That answer conflicts with your earlier decision under both rules. Change your answer, check the trace or leave this unresolved.",
  neither:"Neither rule fits. Leave the check with a person until you can show a different rule.",
  depends:"An extra condition is missing. If it is a customer tolerance, start a lesson with that tolerance. Otherwise keep this decision manual.",
  no_witness:"No distinguishing line fits this domain. Keep this decision manual."
};

function questionView() {
  const a = analysis(), q = a.question;
  const reason = a.reason ? note("<b>Export blocked.</b> "+issues[a.reason],"warn") : "";
  if (!q) return tag("Unresolved","flag")+heading("This needs another look")+reason+trace()+
    button("trace","Correct the trace")+button("reset","Start a new lesson","quiet");
  const blurb = q.kind === "split" ?
    "Both rules fit your demonstration. This is the closest line where they disagree." :
    "One rule fits your example. This is the nearest line where it would reverse your decision.";
  return tag("Smallest change · "+count(q.distance))+heading(changeText(q))+
    "<p>"+blurb+"</p>"+policyPair()+reason+
    stack(pair(button("yes","Clear"),button("no","Hold","secondary")),
          pair(button("depends","It depends","quiet"),button("neither","Neither rule","quiet")))+trace()+
    '<details><summary>Why this line?</summary><p>Imprint minimizes the total change in ordered, billed and received units. Returns stay fixed. Ties keep the order as close as possible first, then the bill. Other policies may exist.</p></details>';
}

function ruleText() {
  const rule = analysis().selected;
  const gate = rule === "three_way" ? "both the order and the net receipt" : "the order";
  return "<b>"+policyTitle[rule]+".</b> Clear when the bill is within "+gate+
    (tolerance?", with "+count(tolerance)+" extra allowed per limit":"")+
    ". Hold otherwise. Always hold unknown quantities.";
}
function scopeProbe() {
  const probe = analysis().scope_probe;
  return note("<b>Partial shipments can clear.</b> The rule says "+outcomes[probe.decision]+
    " for "+receiptInfo(probe.line)+"."+
    button("full","I require the full delivery","quiet"),"");
}
function unsupportedView() {
  return tag("Unsupported condition","flag")+heading("Keep this check manual")+
    "<p>You require the entire order to arrive. Both candidate rules can clear a partial shipment. Neither can enforce your requirement.</p>"+
    note("<b>Export blocked.</b> Write down the full-delivery condition for a reviewer before automating this check.","warn")+
    button("reset","Start a different lesson")+button("undo-full","Undo my last choice","quiet");
}
function reviewView() {
  const a = analysis();
  return tag("Inferred for "+client()+" · Revision "+lesson.revision)+heading("Does this rule fit?")+
    "<p>"+ruleText()+"</p>"+
    '<div class="pair"><div><b>Demonstration · '+outcomes[observed()]+'</b><p class="fine">'+receiptInfo(recorded())+
    '</p></div><div><b>Your answer · '+outcomes[a.answer]+'</b><p class="fine">'+receiptInfo(a.question.line)+"</p></div></div>"+
    '<p class="fine">The sandbox can read one line and record a quantity result. Net receipt subtracts returns. A rule that fits two examples can still be wrong elsewhere.</p>'+
    scopeProbe()+button("approve","Approve for sandbox testing")+
    actions(button("amend","Change answer","quiet"),button("trace","Edit trace","quiet"));
}

function currentRun(run) {
  return Boolean(showRun && run && testLine && run.layout===layout &&
    Object.keys(original()).every(k=>testLine[k]===run.line[k]));
}
function runResult(run) {
  if (!currentRun(run)) return "";
  const controls = run.controls.map(c=>'<span class="control '+(c.element===run.target?"target":"")+'">'+
    escape(c.label)+"</span>").join("");
  const expected = outcomes[run.expected];
  let message;
  if (run.status==="suggestion") {
    message = note("<b>The original button moved.</b> The only matching action is now “"+escape(run.label)+
      "”. Try it on this line and verify the saved result."+button("repair","Test suggested repair","wide"));
  } else if (run.status==="ambiguous") {
    message = note("<b>No write.</b> Two controls claim this action. Imprint will not guess. Choose a different layout to retry.","warn");
  } else if (run.status==="rolled_back") {
    message = note("<b>Rolled back.</b> The button wrote "+outcomes[run.observed]+
      " instead of "+expected+". No result survived. Try another layout.","warn");
  } else if (run.status==="verified") {
    message = note("<b>"+(run.layout==="moved"?"Repair verified.":"Result verified.")+
      "</b> "+(run.missing?"An unknown input forced a hold. ":"")+
      "The sandbox read back the expected decision, then discarded its database.","success");
  } else return "";
  return '<div class="portal"><div class="layout">'+controls+'</div><div class="result-line"><span>Expected <strong>'+
    expected+'</strong></span><span>Saved <strong>'+(outcomes[run.saved] || "Nothing")+"</strong></span></div></div>"+message;
}
function challengeReason(item) {
  if (item.net===null) return "The receipt is unknown. Both rules require a hold.";
  const order = "Order limit "+units(item.order_limit);
  const net = "net receipt "+units(item.net);
  const receipt = item.receipt_limit===null ? net+" is outside this check" :
    net+" gives a receipt limit of "+units(item.receipt_limit);
  return order+" · "+receipt+".";
}
async function challenges() {
  const cases=await request("challenges");
  preview={id:lesson.id, version:lesson.version, cases};
  const rows=Object.entries(challengeNames).map(([key,title])=>{
    const item=cases[key];
    return button("try-"+key,
      '<span class="case-name">'+title+'</span><span class="prediction '+item.decision+'">'+
      outcomes[item.decision]+'</span><span class="case-line">'+receiptInfo(item.line)+
      '.</span><span class="case-why">'+challengeReason(item)+'</span>', "secondary example");
  });
  modal("Where does the rule change?",
    '<p>'+client()+' · '+policyTitle[analysis().selected]+' · '+count(tolerance)+' tolerance</p>'+
    '<p class="fine">These are predictions for fictional lines. Choose one to load it into the sandbox. Nothing is written until you run it.</p>'+
    '<div class="examples">'+rows.join("")+'</div>');
}
async function replaceTestLine(line, example=null) {
  // Revalidate the lesson version and revoke any pending repair before changing the slip.
  if (lesson.run || example) lesson=await request("discard");
  testLine={...line}; selectedExample=example; showRun=false;
  $("#dialog").close(); render({focus:true});
}
function exampleNote() {
  if (!selectedExample) return "";
  const {title,item}=selectedExample;
  return note("<b>"+title+" · Predicted "+outcomes[item.decision]+".</b> "+
    challengeReason(item)+(title===challengeNames.partial?
      " A full-delivery requirement needs a different rule."+button("full","I require the full delivery","quiet"):""));
}
function approvedView() {
  const options = Object.keys(layouts).map(id=>'<option value="'+id+'" '+(layout===id?"selected":"")+'>'+layouts[id]+"</option>").join("");
  return tag("Both examples verified · Revision "+lesson.revision,"good")+heading("Test your rule")+
    '<p class="fine">'+ruleText()+"</p>"+
    '<div class="run">'+button("challenges","Check 5 edge cases","secondary wide")+exampleNote()+
    '<label>Sandbox layout<select id="layout">'+options+"</select></label>"+
    actions(button("run","Run sandbox"),button("test-line","Edit test line","quiet"))+
    '<div id="result" class="stack" aria-live="polite">'+runResult(lesson.run)+"</div></div>"+
    stack(button("export","Export workflow.json","secondary wide"),
      '<p class="fine">For '+client()+" only. Includes the two examples, permissions and rule for independent testing in Trial.</p>")+
    '<details><summary>Review the approved trace</summary>'+trace()+
    '<p>You answered '+outcomes[analysis().answer]+" for "+receiptInfo(analysis().question.line)+".</p>"+
    button("amend","Change answer","quiet")+scopeProbe()+"</details>";
}

function driftView() {
  const next = lesson.run.new_tolerance;
  return tag("Rule change · Export revoked","flag")+heading("Should the tolerance change?")+
    "<p>"+client()+" now allows "+count(next)+" above each limit. Your rule used "+count(tolerance)+".</p>"+
    note("This changes a business condition. No action was taken. A label repair cannot resolve this change.","warn")+
    stack(button("reteach","Record under the new terms"),'<p class="fine">Starts a new trace for this customer. Only the next line and decision are recorded.</p>')+
    button("reset","Erase and leave unresolved","quiet");
}

function render({focus=false, fromAnswer=false}={}) {
  animation++;
  const phase = lesson?.status || "idle";
  const test = !fromAnswer && (phase==="approved" || phase==="drift");
  const index = test ? 2 : analysis() ? 1 : 0;
  [...$("#steps").children].forEach((el,i)=>{
    if (i === index) el.setAttribute("aria-current","step"); else el.removeAttribute("aria-current");
    el.classList.toggle("done",i<index);
  });
  $("#reset").hidden = !lesson;
  $("#privacy").textContent = phase==="recording" ? "Recording one line" :
    !lesson ? "Recording is off" : "Recording ended · In memory only";
  $("#privacy").classList.toggle("on",phase==="recording");
  $("#alerts").replaceChildren();
  const q = analysis()?.question;
  if (test) {
    testLine ||= {...q.line};
    renderSlip(testLine,{stamp:currentRun(lesson.run) ? lesson.run.saved : null});
  } else if (q) renderSlip(q.line,{before:recorded()});
  else renderSlip(analysis() ? recorded() : sample);
  const views = {idle:demoView,recording:recordView,blocked:questionView,question:questionView,
    review:fromAnswer ? questionView : reviewView,approved:fromAnswer ? questionView : approvedView,drift:driftView,unsupported:unsupportedView};
  $("#lesson").innerHTML = views[phase]();
  if (focus) {
    $("#lesson h1").focus({preventScroll:true});
    if (window.scrollY>80) window.scrollTo({top:0,behavior:"instant"});
  }
}

function play() {
  if (!analysis()) return;
  const key = ++animation;
  const finish = () => {
    if (key!==animation) return;
    render({focus:true});
    $("#notice").textContent = "Playback complete. "+$("#lesson h1").textContent;
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
  renderSlip(recorded(),{playback:true});
  $("#lesson").innerHTML = tag("Playing your trace")+heading("Read the line")+
    "<p>"+receiptInfo(recorded())+".</p>"+button("skip","Skip playback","quiet");
  $("#notice").textContent = "Read the line. You chose "+outcomes[observed()]+".";
  setTimeout(()=>{
    if (key!==animation) return;
    renderSlip(recorded(),{stamp:observed(),playback:true});
    $("#lesson h1").textContent = "You chose "+outcomes[observed()];
  },470);
  setTimeout(finish,1170);
}

function modal(title, content) {
  const d=$("#dialog");
  d.innerHTML='<div class="stack"><div class="row"><h2 id="dialog-title">'+title+"</h2>"+
    button("close","Close","quiet")+"</div>"+content+"</div>";
  d.showModal();
}
function edit(mode) {
  editing = mode;
  const line = mode==="trace" ? recorded() : mode==="test-line" ? testLine : sample;
  const field = (key, label, min) => '<label>'+label+'<input type="number" inputmode="numeric" required min="'+min+
    '" max="1000000" step="1" name="'+key+'" value="'+(line[key]??"")+'" '+(line[key]===null?"disabled":"")+"></label>";
  const unknown = (key,label) => '<label class="check"><input type="checkbox" data-unknown="'+key+'" '+
    (line[key]===null?"checked":"")+">"+label+"</label>";
  const more = mode==="trace" ? '<label>Recorded decision<select name="decision"><option value="clear" '+
    (observed()==="clear"?"selected":"")+'>Clear</option><option value="hold" '+(observed()==="hold"?"selected":"")+
    '>Hold</option></select></label><p>Saving discards the old answer, approval and sandbox result.</p>' : "";
  const template = mode==="test-line" ? '<label>Try a case<select id="fixture"><option value="">Custom line</option>'+
    '<option value="partial">Partial shipment</option><option value="returned">One unit sent back</option>'+
    '<option value="unknown">Missing receipt</option><option value="over">Bill exceeds order</option></select></label>' : "";
  modal(mode==="trace" ? "Edit the trace" : mode==="test-line" ? "Edit the test line" : "Edit the line",
    '<form id="edit" class="stack">'+template+
    pair(field("ordered","Ordered",1),field("billed","Billed",1))+
    pair(field("received","Received",0),field("returned","Returned",0))+
    pair(unknown("received","Receipt unknown"),unknown("returned","Returns unknown"))+
    '<p>Use fictional whole units up to 1,000,000. A known zero differs from a missing value.</p>'+more+
    '<div class="error" id="form-error" role="alert"></div><button type="submit">Save '+(mode==="trace"?"trace":"line")+"</button></form>");
}

async function request(name, data={}) {
  const scope = lesson && name!=="start" ? {id:lesson.id} : {};
  if (lesson && !["start","read"].includes(name)) scope.version = lesson.version;
  const response = await fetch("/api/"+name,{method:"POST",headers:{"Content-Type":"application/json","X-Local":"1"},
    body:JSON.stringify({...scope,...data})});
  const result = await response.json();
  if (!response.ok) throw Error(response.status===401 || response.status===403 ?
    "This local lesson is unavailable or expired. Reload to start over." : result.error || "Please retry.");
  return result;
}
async function update(name,data={},playback=false) {
  const next = await request(name,data);
  lesson = next;
  tenant = lesson.tenant;
  tolerance = lesson.tolerance;
  showRun = ["replay","repair"].includes(name);
  if (!showRun || lesson.status!=="approved") selectedExample=null;
  if (name==="read") {
    if (lesson.run) {
      testLine = {...lesson.run.line}; layout = lesson.run.layout; showRun=true;
    } else testLine=null;
  }
  if (["answer","record","edit","reteach"].includes(name)) {
    testLine=null; layout="moved";
  }
  $("#dialog").close();
  if (playback) {
    render(); play();
  } else {
    render({focus:!showRun || lesson.status==="drift"});
    if (showRun && $("#result")) {
      $("#result").setAttribute("tabindex","-1");
      $("#result").focus({preventScroll:true});
      $("#result").scrollIntoView({block:"nearest"});
    }
  }
}
async function guard(fn) {
  if (busy) return;
  busy=true;
  document.querySelectorAll("button,select,input").forEach(el=>{
    if (!el.disabled) {el.disabled=true; el.dataset.lock="1";}
  });
  try {await fn();}
  catch (err) {
    const msg=err instanceof TypeError ? "Cannot reach the local sandbox. Check that the app is running." : err.message;
    if ($("#dialog").open && $("#form-error")) $("#form-error").textContent=msg;
    else {
      $("#dialog").close();
      $("#alerts").textContent=msg;
      if (lesson) $("#alerts").insertAdjacentHTML("beforeend",button("refresh","Refresh lesson","quiet"));
      $("#alerts").insertAdjacentHTML("beforeend",button("reload","Reload","quiet"));
      $("#alerts").scrollIntoView({block:"nearest"});
    }
  } finally {
    busy=false;
    document.querySelectorAll("[data-lock]").forEach(el=>{el.disabled=false; delete el.dataset.lock;});
  }
}

async function act(name) {
  if (name.startsWith("try-")) {
    const key=name.slice(4);
    if (!$("#dialog").open || !Object.hasOwn(challengeNames,key) ||
        !preview || preview.id!==lesson?.id || preview.version!==lesson.version) {
      throw Error("Open the edge cases again to check this revision.");
    }
    const item=preview.cases[key];
    return replaceTestLine(item.line,{title:challengeNames[key],item});
  }
  switch (name) {
    case "challenges": return challenges();
    case "help": return modal("How Imprint works",
      "<p>Start recording, then choose Clear quantity for the 96-unit line. Watch the replay and decide what you would do if one unit were missing.</p>"+
      "<p>Two rules compete. One checks the order alone. The other also checks what arrived after returns. Unknown counts always hold. The question tests which rule fits.</p>"+
      "<p>Approve a proposal to try a moved button or a broken one. The portal verifies the saved result inside an isolated database.</p>"+
      "<p>Only fictional quantities belong here. Access expires after 30 minutes. New lesson erases this trace. Downloaded files remain yours.</p>"+
      button("close","Back to the lesson"));
    case "close": return $("#dialog").close();
    case "reset": return modal("Erase this lesson?",
      "<p>This clears the local trace and approval. Files you already downloaded are unchanged.</p>"+
      pair(button("cancel","Erase lesson"),button("close","Keep working","secondary")));
    case "cancel":
      if (lesson) await request("forget");
      $("#dialog").close(); resetView(); return render({focus:true});
    case "start":
      if (!$("#tolerance").reportValidity()) return;
      tolerance=Number($("#tolerance").value); tenant=$("#tenant").value;
      return update("start",{consent:true,tenant,tolerance});
    case "clear": case "hold": return update("record",{decision:name,line:sample},true);
    case "yes": case "no": case "depends": case "neither":
      return update("answer",{decision:({yes:"clear",no:"hold"})[name] || name});
    case "approve": return update("approve",{confirmed:true});
    case "run": return update("replay",{layout,line:testLine});
    case "repair":
      if (!currentRun(lesson.run) || lesson.run.status!=="suggestion") {
        throw Error("The test line changed. Run the sandbox again before applying a repair.");
      }
      return update("repair",{confirmed:true});
    case "full": case "undo-full": return update("scope",{requires_full:name==="full"});
    case "reteach":
      sample={...recorded()}; return update("reteach",{consent:true});
    case "export": {
      const w = await request("export");
      const url=URL.createObjectURL(new Blob([JSON.stringify(w,null,2)+"\n"],{type:"application/json"}));
      const link=document.createElement("a"); link.href=url; link.download="workflow.json";
      document.body.append(link); link.click(); link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      $("#notice").textContent="Workflow download requested."; return;
    }
    case "line": case "trace": case "test-line": return edit(name);
    case "amend": return render({focus:true,fromAnswer:true});
    case "play": return play();
    case "skip": return render({focus:true});
    case "refresh": return update("read");
    case "reload": return location.reload();
  }
}
$("#dialog").addEventListener("close",()=>{
  if (!$("#dialog").open) {
    preview=null;
    $("#dialog").replaceChildren();
  }
});
document.addEventListener("click",e=>{
  const b=e.target.closest("button[data-act]");
  if (!b || busy) return;
  if (b.dataset.act==="start" && !$("#tolerance").reportValidity()) return;
  guard(()=>act(b.dataset.act));
});
document.addEventListener("change",({target:t})=>{
  if (t.id==="tenant") {tenant=t.value; renderSlip(sample);}
  if (t.id==="tolerance" && t.checkValidity()) {tolerance=Number(t.value); renderSlip(sample);}
  if (t.id==="layout") {
    layout=t.value; showRun=false; renderSlip(testLine); $("#result").replaceChildren();
  }
  if (t.dataset.unknown) {
    const field=$("#edit").elements[t.dataset.unknown];
    field.disabled=t.checked;
    if (!field.disabled && !field.value) field.focus();
  }
  if (t.id==="fixture" && t.value) {
    const v = {...original(),...({partial:{billed:32,received:32},returned:{returned:1},
      unknown:{received:null},over:{billed:97,received:97}})[t.value]};
    for (const k of Object.keys(v)) {
      const field=$("#edit").elements[k]; field.disabled=v[k]===null; field.value=v[k]??"";
      const unknown=$('[data-unknown="'+k+'"]'); if(unknown) unknown.checked=field.disabled;
    }
  }
});
document.addEventListener("submit",e=>{
  e.preventDefault();
  const form=e.target;
  if (busy || form.id!=="edit" || !form.reportValidity()) return;
  const line={};
  for (const k of Object.keys(original())) {
    const f=form.elements[k]; line[k]=f.disabled ? null : Number(f.value);
  }
  if (!hasMissing(line) && line.returned>line.received) {
    $("#form-error").textContent="Returns cannot exceed the receipt."; return;
  }
  if (editing==="trace") return guard(()=>update("edit",{line,decision:form.elements.decision.value},true));
  if (editing==="test-line") {
    return guard(()=>replaceTestLine(line));
  }
  sample=line; $("#dialog").close(); renderSlip(line);
});
render();
