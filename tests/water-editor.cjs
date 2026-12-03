const assert=require('assert/strict'),L=require('../lab-engine.js');
const map=L.townMap(),before=JSON.stringify(map);
let start,end;
for(let y=0;y<map.h-1&&!start;y++)for(let x=0;x<map.w-1&&!start;x++){
 const r=L.editWaterRegion(map,{x,y},{x:x+1,y:y+1});
 if(!r.error&&r.changed){start={x,y};end={x:x+1,y:y+1};}
}
assert(start);const wet=L.editWaterRegion(map,end,start);assert(wet.changed);assert.equal(wet.cells.length,4);
assert.equal(JSON.stringify(map),before,'Editing never mutates the source map');
for(const i of wet.cells){assert.equal(wet.map.surface[i],'water');assert.equal(wet.map.under[i],'water');assert.equal(wet.map.elev[i],0);}
assert.equal(wet.map.river,undefined,'Custom shoreline uses edited water cells, not the generated centerline');
const dry=L.editWaterRegion(wet.map,start,end,false);assert(dry.changed);
for(const i of dry.cells){assert.equal(dry.map.surface[i],'road');assert.equal(dry.map.under[i],'soil');}
const simulation=new L.LabSim(wet.map),i=wet.cells[0];assert.equal(simulation.walkable(i),false);assert.equal(simulation.underCost(i),Infinity);
for(const kind of ['house','restaurant','bridge','stairs']){
 const j=map.surface.indexOf(kind),p={x:j%map.w,y:Math.floor(j/map.w)};
 assert(L.editWaterRegion(map,p,p).error,'Protect '+kind);
}
const b=simulation.buildings[0],door=simulation.P(b.door);assert(L.editWaterRegion(wet.map,door,door).error,'Protect building entrances');
assert(L.editWaterRegion(map,{x:-1,y:0},{x:2,y:2}).error);
assert(L.editWaterRegion(map,{x:.5,y:0},{x:2,y:2}).error);
assert.equal(L.editWaterRegion(wet.map,start,end).changed,false,'Repainting water is a no-op');
console.log('PASS: rectangular water editing, reversed drags, dry-land restoration, unchanged source, routing barriers, protected buildings/entrances/bridges and bounded selections.');
