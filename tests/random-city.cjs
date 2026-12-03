const assert=require('assert/strict'),L=require('../lab-engine.js');
const signatures=new Set(),counts={restaurant:new Set(),house:new Set(),facility:new Set(),water:new Set(),bridge:new Set(),agents:new Set()};
for(let seed=1;seed<=12;seed++){
 const m=L.randomizeMap(seed);assert.deepEqual(m,L.randomizeMap(seed));
 for(const role of ['restaurant','house','facility'])counts[role].add(m.blocks.filter(b=>b.role===role).length);
 counts.water.add(m.surface.filter(x=>x==='water').length);counts.bridge.add(m.customBridges?.length||0);counts.agents.add(JSON.stringify(m.actorCounts));
 const sim=new L.LabSim(m);assert.equal(sim.robots.length,m.actorCounts.robot);assert.equal(sim.people.length,m.actorCounts.person);assert.equal(sim.rats.length,m.actorCounts.rat);
}
for(const [name,values]of Object.entries(counts))assert(values.size>1,name+' varies');
for(const count of [5,25,80]){const map=L.townMap();map.ordersPerBatch=count;assert.equal(L.cloneMap(map).ordersPerBatch,count);const sim=new L.LabSim(map);assert.equal(sim.orders.length,count);}
console.log('PASS: deterministic randomized buildings, water, bridges, agents, and configurable order batches');
