// node tests/lab-ui.cjs — transient event lifetime and shared live heatmap data.
const assert=require('node:assert/strict');
const {EventFeed,eventText,heatColor}=require('../lab-ui.js');
const L=require('../lab-engine.js');
const feed=new EventFeed(),source={};
const events=Array.from({length:8},(_,i)=>({id:i+1,type:'delivery',text:`K-01 event ${i}`})).reverse();
assert.deepEqual(feed.update(events,source,100).map(item=>item.event.id),[8,7,6,5,4]);
assert.equal(feed.update(events,source,2099).length,5);
assert.equal(feed.update(events,source,2100).length,0,'All events expire after two wall-clock seconds, even if paused');
assert.equal(feed.update(events,source,2300).length,0,'Refresh must not replay old events');
events.unshift({id:9,type:'theft',text:'R-02 stole K-01’s O01'});
assert.deepEqual(feed.update(events,source,2500).map(item=>item.event.id),[9]);
assert.equal(feed.update(events,source,4499).length,1);
assert.equal(feed.update(events,source,4500).length,0);
assert.equal(feed.update([],{},4501).length,0,'Replacing/resetting the town clears stale popups');
// Only the six requested outcomes enter the feed; routine events never consume a slot.
const filtered=new EventFeed(),otherSource={};
const accepted=['theft','timeout','delivery','dig','shoo','plug'];
const outcomes=accepted.map((type,i)=>({id:i+1,type,text:type}));
const ignored=['order','assign','pickup','end'].map((type,i)=>({id:i+7,type,text:type}));
assert.deepEqual(filtered.update([...outcomes,...ignored],otherSource,0).map(item=>item.event.type),['plug','shoo','dig','delivery','timeout']);
assert.equal(filtered.update(ignored,otherSource,2100).length,0);
for(const type of accepted){const single=new EventFeed();assert.equal(single.update([{id:1,type}],{},0).length,1)}
assert.equal(eventText('K-01 delivered O01 in 42s'),'🤖 delivered O01');
assert.equal(eventText('P-03 shoos R-02 · rat runs for a hole'),'🚶 shoos 🐀 · 🐀 runs for a hole');
const map=L.generateMap(12),sim=new L.LabSim(map),i=map.surface.findIndex(s=>s==='road');
assert.deepEqual(heatColor(sim,map,'robotMap',i),[0,0,0,0]);
sim.fleet.risk[i]=1.5;
assert.deepEqual(heatColor(sim,map,'robotMap',i),[.9,.2,.18,.5]);
sim.fleet.knownHoles.add(i);
assert.deepEqual(heatColor(sim,map,'robotMap',i),[.72,.07,.07,.9]);
sim.colony.food[i]=2;sim.colony.danger[i]=1;
assert.deepEqual(heatColor(sim,map,'ratMap',i),[.98,.65,.1,2/3]);
sim.colony.danger[i]=3;
assert.deepEqual(heatColor(sim,map,'ratMap',i),[.2,.4,.95,.75]);
const colors=heatColor(sim,map,'elev',i,Math.max(...map.elev));
assert.equal(colors[3],.72);assert(colors.every(Number.isFinite));
console.log('PASS: five-event cap, independent two-second expiry, no replay, town reset, icon labels, and live robot/rat/elevation heatmaps.');
