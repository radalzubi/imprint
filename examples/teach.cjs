// Replay the two README lessons with the same inference and export code as the dock.
"use strict";
const lesson = require("../lab/lesson");
const workflow = require("../lab/workflow");

function teach(name) {
  const first = {...lesson.box(32, 32), decision: "clear"};
  const split = lesson.challenge([first], 0);
  const dock = name === "dock";
  const answers = [
    first,
    {...split, decision: dock ? "hold" : "clear"},
  ];
  if (!dock) answers.push({...lesson.box(96, 97), decision: "hold"});

  const steps = answers.map(({received, billed, decision}, i) => {
    const options = lesson.policies(answers.slice(0, i + 1));
    return {received, billed, decision, remaining: options.length};
  });
  const candidates = lesson.policies(answers);
  if (candidates.length !== 1) throw Error("Evidence must identify one rule across all allowances.");
  const [{policy, tolerance}] = candidates;
  if (!lesson.decision(answers, tolerance).ready) throw Error("The dock rejected this lesson.");
  const rule = workflow.create(dock ? "north" : "south", policy, tolerance, answers);
  return {steps, rule};
}

const [name, ...extra] = process.argv.slice(2);
if (extra.length || (name !== undefined && !["dock", "printed"].includes(name))) {
  console.error("Usage: node examples/teach.cjs [dock|printed]");
  process.exitCode = 1;
} else if (name) {
  console.log(JSON.stringify(teach(name).rule, null, 2));
} else {
  for (const path of ["dock", "printed"]) {
    const {steps, rule} = teach(path);
    console.log(path + " (96 ordered, no returns)");
    for (const {received, billed, decision, remaining} of steps) {
      console.log(`  ${received} received, ${billed} billed → ${decision} → ${remaining} remaining`);
    }
    console.log(`  ${rule.tenant} · ${rule.policy} · allowance ${rule.tolerance}\n`);
  }
}
