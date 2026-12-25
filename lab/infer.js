// Enumerate only contract-supported families. Full-delivery is a separate hypothesis.
const infer = (examples, engine) => {
  const feasible = {two_way:[], three_way:[]};
  for(const policy of Object.keys(feasible)) {
    for(let tolerance=0;tolerance<=20;tolerance++) {
      if(examples.every(x=>engine.decide({policy,tolerance},x)===x.decision))
        feasible[policy].push(tolerance);
    }
  }
  return feasible;
};
if(typeof module!=="undefined")module.exports=infer;
