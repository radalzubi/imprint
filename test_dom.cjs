/* Optional integration test. Uses jsdom, the runtime JS, and the actual Python
 * dispatch over an anonymous pipe. No ports, request mock data or browser. */
"use strict";
const {JSDOM} = require("jsdom");
const fs = require("node:fs");
const {spawn} = require("node:child_process");
const {createInterface} = require("node:readline");
const {Script} = require("node:vm");
const assert = require("node:assert/strict");
const {setTimeout: wait} = require("node:timers/promises");
const bridge = spawn("python3",["-B","-u","-c",`
import json, sys
from app import dispatch
for line in sys.stdin:
    path, payload = json.loads(line)
    try:
        print(json.dumps([200, dispatch(path, payload, "dom-test")]))
    except (PermissionError, ValueError) as exc:
        print(json.dumps([400, {"error":str(exc)}]))
`],{cwd:__dirname,stdio:["pipe","pipe","inherit"]});
const replies=createInterface({input:bridge.stdout})[Symbol.asyncIterator]();
let exportData=null, requests=0;
const dom = new JSDOM(fs.readFileSync(__dirname+"/web/index.html","utf8"),{
  runScripts:"outside-only",url:"http://127.0.0.1:8714/"});
const {window:w}=dom;
const $=s=>w.document.querySelector(s);
w.Element.prototype.scrollIntoView=()=>{};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
w.HTMLDialogElement.prototype.close=function(){this.open=false;};
w.HTMLAnchorElement.prototype.click=function(){assert.equal(this.download,"workflow.json");};
w.URL.createObjectURL=blob=>{exportData=blob;return "blob:local/test";};
w.URL.revokeObjectURL=()=>{};
w.Blob=Blob;
w.matchMedia=()=>({matches:false});
w.scrollTo=()=>{};
w.fetch=async(path,options)=>{
  requests++;
  assert.equal(options.method,"POST");
  assert.equal(options.headers["X-Local"],"1");
  bridge.stdin.write(JSON.stringify([path,JSON.parse(options.body)])+"\n");
  const response = await replies.next();
  if(response.done) throw Error("dispatch terminated unexpectedly");
  const [status,data]=JSON.parse(response.value);
  return {status,ok:status===200,json:async()=>data};
};
const source = fs.readFileSync(__dirname+"/web/studio.js","utf8");
new Script(source,{filename:"web/studio.js"}).runInContext(dom.getInternalVMContext());
const text=()=>$("#lesson").textContent;
const click=async act=>{
  const selector='[data-act="'+act+'"]';
  const button=($("#dialog").open ? $("#dialog") : w.document).querySelector(selector);
  assert.ok(button && !button.disabled,"expected enabled "+act);
  button.click();
  await settled();
};
async function settled(){
  for(let i=0;i<200;i++){
    if(!$("[data-lock]")) break;
    await wait(10);
  }
  assert.equal($("#alerts").textContent,"");
}
function change(el,value){
  el.value=value;
  el.dispatchEvent(new w.Event("change",{bubbles:true}));
}
async function save(){
  $("#edit").querySelector('[type="submit"]').click();
  await settled();
  assert.equal($("#dialog").open,false);
}

async function main(){
  assert.match(text(),/Would you clear/);
  assert.equal($(".cells").children.length,96);
  if(process.env.DOM_AXE) await require("./accessibility.cjs")(dom,__dirname,"teach screen 1");
  await click("help"); await click("close");
  await click("line"); await save();
  assert.equal(requests,0,"before opting in, the sandbox sends nothing");
  await click("start"); await click("clear");
  assert.match(text(),/Read the line/);
  await click("skip");
  assert.match(text(),/only 95 arrived/);
  assert.equal(w.document.querySelectorAll(".cell.missing").length,1);
  await click("depends"); assert.match(text(),/Export blocked/);
  await click("neither"); assert.match(text(),/Neither rule fits/);
  await click("no"); await click("full");
  assert.match(text(),/Export blocked/); assert.equal($('[data-act="approve"]'),null);
  await click("undo-full"); await click("approve");
  assert.match(text(),/Both examples verified/);
  await click("challenges");
  assert.equal(w.document.querySelectorAll(".example").length,5);
  assert.match($('[data-act="try-returns"]').textContent,/receipt limit of 95/);
  assert.equal($('[data-act="try-returns"] .prediction').textContent,"Hold");
  assert.equal($('[data-act="try-partial"] .prediction').textContent,"Clear");
  if(process.env.DOM_AXE) await require("./accessibility.cjs")(dom,__dirname,"teach edge cases");
  await click("try-returns");
  assert.match(text(),/Predicted Hold/);
  assert.equal(w.document.querySelectorAll(".cell.returned").length,1);
  assert.equal($(".stamp"),null);
  await click("run"); assert.match(text(),/button moved/);
  await click("repair"); assert.match(text(),/Repair verified/);
  assert.match(text(),/Saved Hold/);
  if(process.env.DOM_AXE) await require("./accessibility.cjs")(dom,__dirname,"teach screen 2");
  await click("run");
  await click("test-line"); change($("#fixture"),"partial"); await save();
  assert.equal($("#result").textContent,"");
  assert.equal($('[data-act="repair"]'),null);
  assert.equal($(".stamp"),null);
  await click("run"); await click("repair");
  assert.match(text(),/Saved Clear/);
  assert.equal($(".stamp").textContent,"Cleared");
  await click("export");
  assert.deepEqual(JSON.parse(await exportData.text()),
    JSON.parse(fs.readFileSync(__dirname+"/workflow.sample.json","utf8")));
  await click("run"); assert.match(text(),/button moved/);
  await click("challenges"); await click("try-missing");
  assert.equal($('[data-act="repair"]'),null);
  assert.equal($(".stamp"),null);
  assert.match($("#stage").textContent,/Net receipt unknown/);
  assert.match(text(),/Both rules require a hold/);
  change($("#layout"),"classic"); await click("run");
  assert.match(text(),/unknown input forced a hold/);
  change($("#layout"),"miswired"); await click("run");
  assert.match(text(),/Rolled back/);
  change($("#layout"),"ambiguous"); await click("run");
  assert.match(text(),/No write/);
  change($("#layout"),"changed"); await click("run");
  assert.match(text(),/Export revoked/);
  assert.equal($('[data-act="export"]'),null);
  await click("reteach"); await click("clear"); await click("skip");
  assert.match(text(),/only 94 arrived/);
  await click("trace");
  $("#edit").elements.billed.value="32";
  $("#edit").elements.received.value="32";
  await save(); await click("skip");
  assert.match(text(),/only 30 arrived/);
  await click("yes"); await click("approve"); await click("export");
  let revised=JSON.parse(await exportData.text());
  assert.equal(revised.revision,3);
  assert.equal(revised.policy,"two_way");
  await click("reset"); await click("cancel");
  change($("#tenant"),"south"); change($("#tolerance"),"2");
  await click("start"); await click("clear"); await click("skip");
  await click("yes"); await click("approve"); await click("export");
  const other=JSON.parse(await exportData.text());
  assert.equal(other.tenant,"south");
  assert.equal(other.tolerance,2);
  assert.equal(other.examples[1].received,93);
  await click("challenges");
  assert.equal($('[data-act="try-returns"] .prediction').textContent,"Clear");
  assert.match($('[data-act="try-limit"]').textContent,/98 billed/);
  assert.match($('[data-act="try-over"]').textContent,/99 billed/);
  await click("try-limit"); assert.match(text(),/Predicted Clear/);
  change($("#layout"),"classic"); await click("run"); assert.match(text(),/Saved Clear/);
  await click("challenges"); await click("try-over");
  await click("run"); assert.match(text(),/Saved Hold/);
  await click("amend");
  assert.match(text(),/93 arrived/);
  await click("no"); await click("approve"); await click("export");
  assert.equal(JSON.parse(await exportData.text()).policy,"three_way");
  await click("challenges"); await click("try-partial"); await click("full");
  assert.match(text(),/Export blocked/);
  assert.equal($('[data-act="challenges"]'),null);
  console.log(JSON.stringify({status:"pass",dispatch_requests:requests,engine:"jsdom",visual:false}));
}
main().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>{
  bridge.stdin.end();dom.window.close();
});
