const assert=require('assert/strict'),L=require('../lab-engine.js');
const sim=new L.LabSim(L.townMap(),{continuous:true});assert(sim.chargers.length);
assert.equal(sim.orders.length,10);while(sim.time<60)sim.tick();assert.equal(sim.orderCount,20);
const robot=sim.robots[0];robot.order=null;robot.carrying=false;robot.move=null;robot.busy=0;robot.energy=10;
const p=sim.P(sim.chargers[0]);robot.x=p.x;robot.y=p.y;sim.thinkRobot(robot);assert.equal(robot.state,'charging');
for(let i=0;i<10;i++)sim.tick();assert(robot.energy>=99);assert.notEqual(robot.state,'charging');
const map=L.townMap();map.ordersPerBatch=35;const busy=new L.LabSim(map,{continuous:true});while(busy.time<60)busy.tick();assert.equal(busy.orderCount,70);
console.log('PASS: 10 orders per simulated minute by default, adjustable rate, low-battery charging and completed recharge.');
const exact=new L.LabSim(L.townMap());exact.chargers=[];exact.orders=[];
const bot=exact.robots[0];bot.energy=100;for(let n=0;n<1200;n++)exact.tick();assert(Math.abs(bot.energy)<1e-8,'Full battery lasts 600 simulated seconds');
bot.energy=0;bot.state='charging';bot.busy=100;for(let n=0;n<10;n++)exact.tick();assert.equal(bot.energy,100,'Empty to full takes five simulated seconds');
const saved=L.cloneMap({...L.townMap(),chargers:[32],ordersPerBatch:1});assert.deepEqual(saved.chargers,[32]);assert.equal(saved.ordersPerBatch,1);
console.log('PASS: exact five-second recharge, ten-minute endurance, saved charging stations and one-order minimum.');
const spaced=new L.LabSim(L.townMap());assert.equal(spaced.chargers.length,3);
for(const cell of spaced.chargers){const p=spaced.P(cell);assert(!spaced.buildings.some(b=>b.door===cell));for(const {block:b}of spaced.buildings){const dx=Math.max(b.x-.5-p.x,0,p.x-(b.x+b.w-.5)),dy=Math.max(b.y-.5-p.y,0,p.y-(b.y+b.d-.5));assert(Math.hypot(dx,dy)>=1.5,'Default charger leaves room beside buildings');}assert(spaced.restaurants.some(r=>spaced.search(r.door,(i,j)=>spaced.surfaceCost('robot',i,j,L.RULES.robot.speed),i=>i===cell)));}
const custom=L.townMap();custom.chargers=[spaced.restaurants[0].door];assert.deepEqual(new L.LabSim(custom).chargers,custom.chargers,'Player placement is preserved');
console.log('PASS: three reachable default chargers with building clearance; explicit player placements stay unchanged.');
