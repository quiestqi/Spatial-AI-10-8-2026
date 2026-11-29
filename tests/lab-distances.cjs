const assert=require('assert/strict'),L=require('../lab-engine.js');
const sim=new L.LabSim(L.townMap()),a=sim.robots[0];
// A bend is physically longer than its chord, independently of planner time/risk cost.
a.x=1;a.y=1;a.layer='surface';a.move=null;
const i=(x,y)=>sim.idx(x,y);
sim.map.elev.fill(0);
sim.rememberRoute(a,{goal:i(2,2),path:[i(2,1),i(2,2)],cost:999});
let m=sim.distanceMetrics(a);assert.equal(m.route,8);assert.equal(m.straight,Math.sqrt(32));
sim.startMove(a,i(2,1),2);a.move.t=1;
m=sim.distanceMetrics(a);assert.equal(m.route,6);assert.equal(m.straight,Math.sqrt(20));
a.move.t=2;sim.arrive(a);assert.equal(sim.distanceMetrics(a).route,4);
// Slopes contribute physical height, not a time or safety surcharge.
a.move=null;a.x=1;a.y=1;sim.map.elev[i(2,1)]=3;
sim.rememberRoute(a,{goal:i(2,1),path:[i(2,1)],cost:500});assert.equal(sim.distanceMetrics(a).route,5);
sim.rememberRoute(a,null,i(2,1));assert.equal(sim.distanceMetrics(a).route,null);assert.equal(sim.distanceMetrics(a).straight,5);
const rat=sim.rats[0];rat.move=null;rat.layer='under';sim.climb(rat,'surface');
assert.equal(sim.distanceMetrics(rat).route,L.RULES.groundDepth);
rat.move.t=rat.move.dur/2;assert.equal(sim.distanceMetrics(rat).route,L.RULES.groundDepth/2);
rat.move.t=rat.move.dur;sim.arrive(rat);assert.equal(sim.distanceMetrics(rat).route,0);
// Reading metrics is passive and deterministic.
const before=JSON.stringify(sim);sim.distanceMetrics(rat);sim.distanceMetrics(a);assert.equal(JSON.stringify(sim),before);
const running=new L.LabSim(L.townMap());for(let n=0;n<100;n++)running.tick();
for(const agent of [...running.robots,...running.rats]){const d=running.distanceMetrics(agent);if(d&&d.route!=null)assert(d.route+1e-8>=d.straight);}
console.log('✓ physical route lengths, slopes, progress, rat layer changes and passive queries');
