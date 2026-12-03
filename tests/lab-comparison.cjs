const assert=require('node:assert/strict');
const L=require('../lab-engine.js');
const {ComparisonHistory}=require('../lab-ui.js');
const map=L.generateMap(12),normal=new L.LabSim(map),live=new L.LabSim(map,{continuous:true});
assert.deepEqual(live.orders.map(o=>o.createdAt),normal.orders.map(o=>o.createdAt),'The first batch retains the same seeded workload');
let benchmark;
while(live.time<2401){
  live.tick();
  if(live.benchmarkResult&&!benchmark)benchmark={...live.benchmarkResult};
  if(benchmark)assert.deepEqual(live.benchmarkResult,benchmark,'The comparison score never drifts after the first twenty outcomes');
}
assert(benchmark);assert.equal(benchmark.sampleSize,20);assert.equal(benchmark.delivered+benchmark.stolen+benchmark.timeout,20);assert(Object.isFrozen(live.benchmarkResult));
assert.equal(live.done,false,'The visible city continues beyond the old 1200-second cutoff');
assert.equal(live.orderCount,L.RULES.order.count*(1+Math.floor(live.time/L.RULES.order.window)));assert(live.summary().finished>20);assert(live.orders.length<=L.RULES.order.count*(2+Math.ceil(L.RULES.order.patience/L.RULES.order.window)),'Completed orders are archived instead of accumulating forever');
const summary=live.summary();assert.equal(summary.total,summary.finished+live.orders.filter(o=>!['delivered','stolen','timeout'].includes(o.status)).length);
assert.equal(summary.thefts,summary.stolen);assert.throws(()=>live.runToEnd(),/no end/);
live.reset();assert.equal(live.orderCount,L.RULES.order.count);assert.equal(live.benchmarkResult,null);assert.equal(live.benchmarkOrders.length,0);
const options={orderSeed:7,agentSeed:11,learning:true},data=new Map(),storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
const history=new ComparisonHistory({storage});
const record=(id,fitness,opts=options)=>({id,map:L.cloneMap(map),options:{...opts},preview:'data:image/webp;base64,AAAA',elapsed:700,progress:20,metrics:{},benchmark:{sampleSize:20,fitness}});
const incomplete={...record('unfinished',50),progress:6,benchmark:null};
assert.equal(history.consider(incomplete),false);history.remember(incomplete);assert.equal(history.previous.benchmark,null);
assert(history.consider(record('best',20)));assert(!history.consider(record('worse',19)));assert(!history.consider(record('tie',20)));
assert(history.consider(record('better',25)));assert.equal(history.bestFor(options).id,'better');
assert(history.consider(record('different-settings',99,{...options,orderSeed:8})));assert.equal(history.bestFor(options).id,'better','Different order seeds are not ranked together');
history.remember(record('previous',10));history.updatePreview('better','data:image/webp;base64,BBBB');
const restored=new ComparisonHistory({storage});assert.equal(restored.previous.id,'previous');assert.equal(restored.bestFor(options).benchmark.fitness,25);assert.equal(restored.bestFor(options).preview,'data:image/webp;base64,BBBB');
const unavailable=new ComparisonHistory({storage:{getItem(){throw Error('blocked')},setItem(){throw Error('quota')}}});assert(unavailable.consider(record('session',5)));assert.equal(unavailable.persistent,false);
console.log('PASS: continuous orders past the old deadline, bounded live orders, fixed first-20 benchmark, separate settings, previous snapshot, best selection, persistence and storage fallback.');
