// Optional DOM integration check: npm install --no-save linkedom, then node tests/lab-ui-dom.cjs
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const {parseHTML}=require('linkedom');
const root=require('path').resolve(__dirname,'..');
const T=require(root+'/three.min.js'),L=require(root+'/lab-engine.js'),UI=require(root+'/lab-ui.js');
const {window}=parseHTML(fs.readFileSync(root+'/index.html','utf8'));const document=window.document;
Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return this._value??this.querySelector('option[selected]')?.value??this.querySelector('option')?.value??''},set(value){this._value=String(value)},configurable:true});
Object.defineProperty(window.HTMLSelectElement.prototype,'options',{get(){return this.querySelectorAll('option')},configurable:true});
window.HTMLCanvasElement.prototype.getContext=function(){if(!this._ctx){const canvas=this;this._ctx=new Proxy({canvas,fillRect(){canvas._draws=(canvas._draws||0)+1},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},createLinearGradient(){return {addColorStop(){}}},measureText(text){return {width:text.length*24}}},{get(o,k){return k in o?o[k]:()=>{}}})}return this._ctx};
window.DeliveryNYCData=require(root+'/nyc-data.js');window.DeliveryNYCMap=require(root+'/nyc-map.js');window.DeliveryConceptBuildings=require(root+'/concept-buildings.js');window.DeliveryFlowers=require(root+'/pixel-flowers.js');window.BluehavenBuildings=require(root+'/pixel-buildings.js');window.BluehavenDiorama=require(root+'/diorama.js');window.BluehavenLab=L;window.BluehavenLabUI=UI;
const context={window,document,BluehavenTerrain:require(root+'/terrain.js'),T,console,URL,Blob,setTimeout:()=>1,clearTimeout(){}};vm.createContext(context);vm.runInContext(fs.readFileSync(root+'/lab-skin.js','utf8'),context);vm.runInContext(fs.readFileSync(root+'/lab3d-view.js','utf8'),context);
const scene=new T.Scene(),city=new T.Group();scene.add(city);
const previewStore=new Map();window.localStorage={getItem:k=>previewStore.get(k)||null,setItem:(k,v)=>previewStore.set(k,v)};
previewStore.set('bluehaven-comparisons-v1',JSON.stringify({version:1,best:[],previous:{id:'legacy-art',map:L.townMap(),options:{orderSeed:7,agentSeed:11,learning:true},preview:'data:image/webp;base64,OLD',elapsed:753,progress:20,benchmark:null}}));

const map=L.townMap(),world=Array.from({length:38},(_,y)=>Array.from({length:32},(_,x)=>['house','restaurant'].includes(map.surface[y*32+x])?'building':'road'));
const sim={world,pause(){},setDestination(){},navigation(){return null},snapshot(){return {x:16,y:21}}};
const model=()=>{const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(.3,.5,.3),new T.MeshStandardMaterial()));return g};
sim.campusBlocks=['rowhouse','shop'].map(kind=>map.blocks.find(block=>block.kind===kind));
const catalog=sim.campusBlocks.map(block=>{
  const building=model();
  building.userData.name=block.name;
  city.add(building);
  building.updateMatrixWorld(true);
  return building;
});
const view=window.attachAgentsView({T,city,sim,bot:model(),rat:model(),pedestrians:new Map([['p',{group:model()}]]),CX:15.5,CZ:18.5,tiles:[],buildings:catalog,sites:[]});
const $=id=>document.getElementById(id),app=window.labApp;
window.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/webp;base64,CURRENT';
let artTarget=null,artReads=0;
const artRenderer={getRenderTarget:()=>artTarget,setRenderTarget:t=>{artTarget=t},readRenderTargetPixels(t,x,y,w,h,p){assert(t.stencilBuffer,'Thumbnail and historical preview targets need stencil masking');p.fill(255);artReads++},render(){}};
const beforeArtTime=app.V.S.sim.time;
view.render(artRenderer,scene,new T.OrthographicCamera(-20,20,20,-20,.1,200));
const refreshedArt=JSON.parse(previewStore.get('bluehaven-comparisons-v1')).previous;
assert.equal(refreshedArt.preview,'data:image/webp;base64,CURRENT');assert(refreshedArt.previewArt.includes('pixel-buildings.js'));
assert.equal(refreshedArt.elapsed,753);assert.equal(app.V.S.sim.time,beforeArtTime,'Artwork refresh never runs a historical simulation');
const cachedReads=artReads;view.render(artRenderer,scene,new T.OrthographicCamera(-20,20,20,-20,.1,200));assert.equal(artReads,cachedReads,'Current artwork is cached');assert.equal(artTarget,null);

assert.equal(app.view,'surface');assert(!document.querySelector('.lab-split'));
assert($('labBuildPanel').contains($('labGen')));assert($('labBuildPanel').contains($('bSave')));
assert($('labPerformance').contains($('mSr')));assert(!document.querySelector('header').contains($('mSr')));
assert.equal($('labPerformance').parentNode,$('labRightRail'));
assert.equal($('agentPanel').parentNode,$('labRightRail'));
assert.equal($('agentPanel').querySelector('h3').textContent,'Learning map');
assert.equal(document.querySelector('[data-tab="sim"]').textContent,'Learning map');
assert.equal($('labToasts').parentNode,$('map'),'Events are anchored inside the central map');
// Performance is drawn as an order orbit plus two rats-vs-pedestrians tug bars; every metric keeps its id.
assert($('perfOrbit'),'order orbit present');
assert.deepEqual([...$('labPerformance').querySelectorAll('.tug-row')].map(row=>[...row.querySelectorAll('strong')].map(el=>el.id)),[['mDug','mPlugged'],['mThefts','mShoos']]);
for(const id of ['mDelivered','mStolen','mTimeout','mSr','mAv'])assert($(id),id);
const originalSummary=app.V.S.sim.summary.bind(app.V.S.sim);
app.V.S.sim.summary=()=>({...originalSummary(),delivered:7,stolen:3,timeout:2,successRate:7/12,avgTime:80,holesDug:4,thefts:3,shoos:5,holesPlugged:6});
view.frame(350,0);
assert.deepEqual(['mDelivered','mStolen','mTimeout','mSr','mAv','mDug','mThefts','mShoos','mPlugged'].map(id=>$(id).textContent),['7','3','2','58%','80 s','4','3','5','6']);
app.V.S.sim.summary=originalSummary;
assert(!document.querySelector('[data-tab="rules"]'));assert(!document.querySelector('[data-tab="build"]'));assert(!$('labInspect'));assert(!$('labLegend'));
for(const id of ['labRobotHeat','labRatHeat'])assert($(id)._draws>0);
document.querySelector('[data-v="under"]').onclick();assert.equal(app.view,'under');
let renderCount=0;view.frame(500,0);view.render({render(){renderCount++}},scene,new T.OrthographicCamera(-20,20,20,-20,.1,200));assert.equal(renderCount,1,'Only one map viewport is rendered');
$('labLayer').value='ratMap';$('labLayer').onchange();assert.equal(app.layer,'ratMap');view.frame(800,0);
assert(app.V.S.overlay.visible);assert(app.V.S.underCells.instanceColor.needsUpdate!==false);
$('play').onclick();view.frame(1200,.2);assert(app.running);$('play').onclick();assert(!app.running);
for(const type of ['order','assign','pickup','end'])app.V.S.sim.event(type,'routine message',[]);
const event=app.V.S.sim.event('theft','R-01 stole K-02’s O01',[]);view.frame(1300,0);assert.equal($('labToasts').children.length,1);assert.equal($('labToasts').textContent,'🐀 stole 🤖’s O01');view.frame(3301,0);assert.equal($('labToasts').children.length,0);view.frame(3500,0);assert.equal($('labToasts').children.length,0);
document.querySelector('[data-tool="water-brush"]').onclick();assert.equal(app.tab,'build');assert(!document.querySelector('[data-pane="sim"]').hidden);
view.frame(3800,0);assert.equal($('labRobotHeat').dataset.mapKey,String(app.V.E.map._key));
$('bSave').onclick();assert.equal(app.tab,'sim');
document.querySelector('[data-tab="compare"]').onclick();assert.equal(app.tab,'compare');assert(!document.querySelector('[data-pane="compare"]').hidden);
assert(!document.querySelector('[data-tab="evolve"]'));assert(!$('evoStart'));assert.equal(document.querySelectorAll('.compare-card').length,2);
assert(app.V.S.sim.continuous);
const scoreSim=app.V.S.sim;scoreSim.makeOrders(1);scoreSim.time=700;scoreSim.orders.forEach((order,i)=>scoreSim.finishOrder(order,i<12?'delivered':i<16?'stolen':'timeout'));
view.frame(4200,0);
const firstScore=$('compare-best').querySelector('.compare-score').textContent;assert.notEqual(firstScore,'—');
scoreSim.time=1000;scoreSim.makeOrders(1);scoreSim.orders.filter(o=>!o.doneAt).forEach(order=>scoreSim.finishOrder(order,'timeout'));view.frame(4600,0);
assert.equal($('compare-best').querySelector('.compare-score').textContent,firstScore,'Live changes cannot rewrite the saved benchmark');
$('labSeed').value=17;$('labGen').onclick();assert.equal($('compare-previous').querySelector('.compare-score').textContent,firstScore);
$('labSeed').value=18;$('labGen').onclick();assert.equal($('compare-previous').querySelector('.compare-score').textContent,'—');assert(!$('compare-previous').querySelector('.compare-state'));
assert.equal($('compare-best').querySelector('.compare-score').textContent,firstScore);
$('compare-best').querySelector('button').onclick();assert.equal(app.tab,'sim');assert.equal(app.V.S.sim.time,0);
// Snapshots use the existing renderer once, never a second live WebGL scene.
let snapshotReads=0,sceneDraws=0;window.HTMLCanvasElement.prototype.toDataURL=()=>{snapshotReads++;return 'data:image/webp;base64,AAAA'};
const captureRenderer={domElement:{height:400},getSize:v=>v.set(640,400),getViewport:v=>v.set(0,0,640,400),getScissor:v=>v.set(0,0,640,400),getScissorTest:()=>false,getPixelRatio:()=>1,setViewport(){},setScissor(){},setScissorTest(){},render(){sceneDraws++}};
const previewCamera=new T.OrthographicCamera(-20,20,20,-20,.1,200);
view.render(captureRenderer,scene,previewCamera);assert.equal(snapshotReads,1);assert.equal(sceneDraws,2);
view.render(captureRenderer,scene,previewCamera);assert.equal(snapshotReads,1);assert.equal(sceneDraws,3,'Subsequent frames only draw the main map');
app.V.S.sim.makeOrders(1);app.V.S.sim.time=700;app.V.S.sim.orders.forEach(order=>app.V.S.sim.finishOrder(order,'delivered'));view.frame(5000,0);
view.render(captureRenderer,scene,previewCamera);assert.equal(snapshotReads,2,'A new best checkpoint captures one final static picture');
assert($('compare-best').querySelector('img').src.startsWith('data:image/webp'));
view.render(captureRenderer,scene,previewCamera);assert.equal(snapshotReads,2);
$('labSeed').value=19;$('labGen').onclick();assert.equal(snapshotReads,3,'Leaving a town captures its final visible state once');
assert($('compare-previous').querySelector('img').src.startsWith('data:image/webp'));
assert(!$('modeSwitch'),'Position workshop entry has been removed');
let mapGestures=0;for(const type of ['pointerdown','pointerup','click','wheel','keydown'])$('map').addEventListener(type,()=>mapGestures++);
for(const type of ['pointerdown','pointerup','wheel','keydown'])document.querySelector('[data-v="under"]').dispatchEvent(new window.Event(type,{bubbles:true}));
assert.equal(mapGestures,0,'Map controls must not trigger pointer capture, picking, zoom or keyboard handlers');
let rendered=[];const renderer={render(){rendered.push({surface:app.V.S.surface.visible,under:app.V.S.under.visible})}};
for(let i=0;i<4;i++){
  document.querySelector('[data-v="under"]').onclick();view.render(renderer,scene,new T.OrthographicCamera(-20,20,20,-20,.1,200));
  document.querySelector('[data-v="surface"]').onclick();view.render(renderer,scene,new T.OrthographicCamera(-20,20,20,-20,.1,200));
}
// Only the main scene is rendered when switching layers.
assert.deepEqual(rendered,Array.from({length:8},(_,i)=>({surface:i%2===1,under:i%2===0})));
// A placement and participant edits belong to the draft until Start.
const originalRun=app.V.S.sim;
$('labEdit').onclick();
for(const [type,value] of [['robot',2],['person',0],['rat',6]]){
  $('count-'+type).value=String(value);
  $('count-'+type).onchange({target:$('count-'+type)});
}
assert.equal(app.V.S.sim,originalRun);
assert.deepEqual([app.V.E.sim.robots.length,app.V.E.sim.people.length,app.V.E.sim.rats.length],[2,0,6]);
document.querySelector('[data-v="under"]').onclick();
const soil=app.V.E.map.under.findIndex((kind,i)=>kind==='soil'&&!app.V.E.sim.nests.has(i));
view.pick({intersectObject:()=>[{instanceId:soil}]});
assert.equal(app.V.E.map.under[soil],'rock');
view.undoEdit();
assert.equal(app.V.E.map.under[soil],'soil');
document.querySelector('[data-v="surface"]').onclick();
document.querySelector('[data-model="rowhouse"]').onclick();
const rayAt=(x,y)=>({intersectObject:()=>[{point:new T.Vector3(x-15.5,0,y-18.5)}]});
const buildingCount=app.V.E.map.blocks.length;
const occupied=app.V.E.map.blocks[0];
view.hover(rayAt(occupied.x,occupied.y));
assert.equal(app.placementValid,false);
view.pick(rayAt(occupied.x,occupied.y));
assert.equal(app.V.E.map.blocks.length,buildingCount);
let vacant;
for(let y=0;y<38&&!vacant;y++)for(let x=0;x<32&&!vacant;x++){
  view.hover(rayAt(x,y));
  if(app.placementValid)vacant=rayAt(x,y);
}
assert(vacant,'The draft needs a valid building site');
view.pick(vacant);
assert.equal(app.V.E.map.blocks.length,buildingCount+1);
assert.equal(app.V.E.map.blocks.at(-1).role,'house');
assert.equal(app.V.E.customBuildings.children.length,app.V.E.map.blocks.length);
view.undoEdit();
assert.equal(app.V.E.map.blocks.length,buildingCount);
const storefront=document.querySelector('[data-model="shop"]'),terrace=document.querySelector('[data-model="rowhouse"]');
storefront.onclick();assert.equal(storefront.getAttribute('aria-pressed'),'true');assert.equal(terrace.getAttribute('aria-pressed'),'false');
view.pick(vacant);
assert.equal(app.V.E.map.blocks.at(-1).kind,'shop');
const restaurant=app.V.E.sim.restaurants.find(place=>place.name===app.V.E.map.blocks.at(-1).name);
assert(restaurant);
assert(restaurant.cells.every(cell=>app.V.E.sim.nests.has(cell)));
$('bSave').onclick();
assert(!app.running,'Save does not start the simulation');
assert.equal(app.V.S.sim.time,0);
assert.equal(app.V.S.customBuildings.children.length,app.V.S.map.blocks.length);
assert.deepEqual([app.V.S.sim.robots.length,app.V.S.sim.people.length,app.V.S.sim.rats.length],[2,0,6]);
const overviewRenderer={render(){}};
view.render(overviewRenderer,scene,previewCamera);
assert(app.V.S.sim.robots.every(robot=>!app.V.S.models.get(robot.id).bubble.visible));
const followed=app.V.S.sim.robots[1];
followed.order=app.V.S.sim.orders[0];
app.selected=followed.id;
view.followRobot();
view.render(overviewRenderer,scene,previewCamera);
const bubble=app.V.S.models.get(followed.id).bubble;
assert(app.V.S.models.get(followed.id).intent.visible);
assert(app.V.S.models.get(followed.id).intent.userData.text.includes('D02'));
assert.equal(bubble.userData.texture.magFilter,T.NearestFilter);
assert.equal(app.V.S.models.get(app.V.S.sim.robots[0].id).bubble.visible,false);
view.stopFollowing();
view.render(overviewRenderer,scene,previewCamera);
assert.equal(bubble.visible,false);
console.log('PASS: gesture isolation, surface and underground rendering, performance, events, heatmaps, comparisons, draft participant counts, terrain and building edits, undo, and followed-robot pixel speech.');

// Building HUDs show both ends of the same real order, and remove pickup once carried.
const hudSim=app.V.S.sim,order=hudSim.orders[0];
hudSim.orders.forEach(o=>o.status='scheduled');order.status='waiting';
view.frame(100000,0);
assert(app.V.S.badges.has('pickup:'+order.restaurant.id));
assert(app.V.S.badges.has('delivery:'+order.house.id));
const pickupHud=app.V.S.badges.get('pickup:'+order.restaurant.id);
assert(pickupHud.userData.text.includes('READY'));
assert(pickupHud.userData.text.includes(order.id));
assert.equal(pickupHud.material.map.magFilter,T.NearestFilter);
order.status='carrying';view.frame(100500,0);
assert(!app.V.S.badges.has('pickup:'+order.restaurant.id));
assert(app.V.S.badges.has('delivery:'+order.house.id));
order.status='delivered';view.frame(101000,0);assert.equal(app.V.S.badges.size,0);
console.log('PASS: live pixel pickup/delivery HUDs share order IDs and expire with order state.');

assert.equal(app.V.S.signs.length,0,'No building name labels on surface or underground');
assert.equal(app.V.S.nestSigns.children.length,0,'No underground building names');
const skinCss=$('labSkinStyle').textContent;
assert(skinCss.includes("font-family:'Jersey 25'"));
assert(skinCss.includes('border-image-slice:14 fill'));
assert(skinCss.includes('shape-rendering%3D%22crispEdges%22'));
assert(skinCss.includes('image-rendering:auto!important'));
console.log('PASS: no building names, bundled Jersey 25, crisp nine-slice stepped frames and native-resolution map rendering.');

for(const id of ['bBrush','bSeed','bGen','bOriginal','bRelief','bRest','bExport','bImport','bEval','bCheck','buildingHint','convertHint','labElevationHeat','tcHill'])assert(!$(id),id+' removed');
assert.deepEqual([...document.querySelectorAll('[data-model]')].map(b=>b.textContent),['Restaurant','Delivery building','Infrastructure']);
assert(!document.querySelector('[data-tool="raise"]'));assert(!document.querySelector('[data-tool="add-house"]'));assert(!document.querySelector('[data-tool="add-restaurant"]'));
assert.equal($('labBuildPanel').querySelector('.lab-heading').parentNode,$('labBuildPanel'));
assert.equal($('count-robot').closest('.lab-panel-scroll').parentNode,$('labBuildPanel'));
assert(app.V.S.map.elev.every((h,i)=>['bridge','stairs'].includes(app.V.S.map.surface[i])||h===0));
// Water drag is consumed as an area edit, not as camera movement, and commits once on release.
$('labEdit').onclick();document.querySelector('[data-tool="water-brush"]').onclick();
let start,end;
for(let y=0;y<37&&!start;y++)for(let x=0;x<31&&!start;x++){
 const a={x,y},b={x:x+1,y:y+1},r=L.editWaterRegion(app.V.E.map,a,b);
 if(!r.error&&r.changed){start=a;end=b;}
}
assert(start);const originalCorner=app.V.E.map.surface[start.y*32+end.x];const beforeWater=JSON.stringify(app.V.E.map.surface);
assert(view.beginPaint(rayAt(start.x,start.y)));assert(app.paintActive);
view.updatePaint(rayAt(end.x,end.y));assert.equal(JSON.stringify(app.V.E.map.surface),beforeWater);
assert(view.endPaint(rayAt(end.x,end.y)));assert(!app.paintActive);
for(const p of [start,end]){const i=p.y*32+p.x;assert.equal(app.V.E.map.surface[i],'water');assert.equal(app.V.E.map.under[i],'water');}
assert.equal(app.V.E.map.surface[start.y*32+end.x],originalCorner,'Brush does not fill the bounding rectangle');
view.undoEdit();assert.equal(JSON.stringify(app.V.E.map.surface),beforeWater);
assert(view.beginPaint(rayAt(start.x,start.y)));view.cancelPaint();assert(!app.paintActive);assert.equal(JSON.stringify(app.V.E.map.surface),beforeWater);
console.log('PASS: simplified three-building editor, removed elevation controls, fixed headers, flat ground, water drag preview/commit/cancel and undo.');
// The three building choices keep kitchens, delivery destinations and non-order infrastructure distinct.
const infrastructure=document.querySelector('[data-model="park"]');
for(const expectedKind of ['park','toilet']){
 infrastructure.onclick();let site;
 for(let y=1;y<37&&!site;y++)for(let x=1;x<31&&!site;x++){view.hover(rayAt(x,y));if(app.placementValid)site=rayAt(x,y);}
 assert(site,'Room for infrastructure');view.pick(site);
 assert.equal(app.V.E.map.blocks.at(-1).role,'facility');assert.equal(app.V.E.map.blocks.at(-1).kind,expectedKind);
 assert(app.V.E.sim.orders.every(o=>o.house.type==='house'));
}
assert.equal(document.querySelectorAll('[data-model]').length,3);
const bridgeButton=document.querySelector('[data-tool="bridge"]');assert(bridgeButton.closest('[data-group="g"]'));
bridgeButton.onclick();let bridgeCell;
for(let y=0;y<38&&!bridgeCell;y++)for(let x=0;x<32&&!bridgeCell;x++)if(!L.planBridge(app.V.E.map,x,y).error)bridgeCell={x,y};
assert(bridgeCell,'A water span must have two banks');
const countBefore=(app.V.E.map.customBridges||[]).length;
view.hover(rayAt(bridgeCell.x,bridgeCell.y));assert(app.placementValid);view.pick(rayAt(bridgeCell.x,bridgeCell.y));
assert.equal(app.V.E.map.customBridges.length,countBefore+1);
view.render(overviewRenderer,scene,previewCamera);
view.undoEdit();assert.equal((app.V.E.map.customBridges||[]).length,countBefore);
console.log('PASS: infrastructure park/toilet variants, no infrastructure orders, bridge in Water tools, real map placement/rendering and bridge undo.');

assert(!$('labOrderSeed'));assert(!$('labLearning'));assert.equal(app.V.S.sim.learning,true);assert.equal(app.V.E.sim.learning,true);
assert($('labOrdersPanel').contains($('labOrders')));assert(!$('labFoot'));
assert(!$('labPerformance').contains($('labOrders')));assert.equal(document.querySelectorAll('#labOrders').length,1);
assert.equal($('labPerformance').querySelector('.lab-kicker').textContent,'Performance');assert(!$('labPerformance').querySelector('details'));
assert($('bridgeThumb').closest('[data-tool="bridge"]'));assert.equal($('bridgeThumb').getAttribute('width'),'224');
assert($('labLayer').getAttribute('aria-label')==='Learning map');
assert.equal(document.querySelector('.tc-chip span').textContent,'buildings');
const finalCss=$('labSkinStyle').textContent;
assert(finalCss.includes('grid-row:1 / span 2'));
assert(finalCss.includes('Frames')||finalCss.includes('border-image:none!important'));
assert(finalCss.includes('grid-template-columns:.8fr 1.2fr'));
console.log('PASS: permanent Orders panel, always-on learning, removed seed/toggle, learning-map names, two-row bridge thumbnail and top-aligned header backgrounds.');

assert(!$('labCollapse'));assert(!$('labDistances').textContent.includes('REMAINING'));
assert.equal(document.querySelectorAll('.compare-state,.compare-detail,.compare-meta').length,0);
const arrows=[...document.querySelectorAll('.lab-dock-arrow')];assert.equal(arrows.length,3);
for(const arrow of arrows){const target=$(arrow.getAttribute('aria-controls'));arrow.onclick();assert.equal(arrow.getAttribute('aria-expanded'),'false');assert(target.classList.contains('lab-side-hidden'));arrow.onclick();assert.equal(arrow.getAttribute('aria-expanded'),'true');assert(!target.classList.contains('lab-side-hidden'));}
console.log('PASS: four independent side docks, restore arrows and simplified distance/comparison cards.');

assert(!document.querySelector('.lab-dock-arrow[data-panel="labOrdersPanel"]'));
assert(!$('bRun'));assert(!$('bUndo'));assert(!$('labFoot'));
assert.equal($('labOrig').textContent,'Reset');
assert.equal($('bSave').textContent,'Save');
assert($('count-robot').closest('[data-edit-only]'));
assert(document.querySelector('[data-build-tools]').closest('[data-edit-only]'));
if(app.tab==='build')$('labEdit').onclick();
assert.equal(app.tab,'sim');assert.equal($('labEdit').textContent,'Edit');
$('labEdit').onclick();assert.equal(app.tab,'build');assert.equal($('labEdit').textContent,'Save');
const draftMap=JSON.stringify(app.V.E.map.surface);$('bSave').onclick();assert.equal(app.tab,'sim');assert.equal(JSON.stringify(app.V.S.map.surface),draftMap);assert(!app.running);
assert(document.title.includes('Delivery Bots'));
console.log('PASS: always-open Orders, centred dock controls, Edit/Save draft workflow, edit-only controls, paused saves and delivery-simulator branding.');

// Randomizing an open draft keeps editing visible; order controls retain the draft setting.
$('labEdit').onclick();assert(document.body.classList.contains('lab-editing'));
$('labRand').onclick();assert(document.body.classList.contains('lab-editing'));assert.equal(app.tab,'build');
const orderCount=app.V.E.map.ordersPerBatch||10;
$('moreOrders').onclick();assert.equal(app.V.E.map.ordersPerBatch,orderCount+1);
$('fewerOrders').onclick();assert.equal(app.V.E.map.ordersPerBatch,orderCount);
$('bSave').onclick();
for(const agent of [app.V.S.sim.robots[0],app.V.S.sim.rats[0],app.V.S.sim.people[0]]){
 const sim=app.V.S.sim;agent.layer='surface';agent.move=null;
 const goal=sim.idx(Math.min(sim.map.w-1,agent.x+1),agent.y);
 sim.rememberRoute(agent,{goal,path:[goal]});app.selected=agent.id;
 view.frame(200000+Math.random()*1000,0);view.render(overviewRenderer,scene,previewCamera);
 assert.equal($('distanceAgent').value,agent.id);
 assert(app.V.S.models.get(agent.id).intent.visible);
 assert(app.V.S.models.get(agent.id).intent.userData.text.includes('Euclidean'));
 assert($('distanceAgentValue').textContent.includes('Route'));
 assert(city.getObjectByName('agent-distance-lines').children.some(o=>o.isLine));
 assert(city.getObjectByName('agent-distance-lines').children.some(o=>o.geometry?.type==='TubeGeometry'));
}
console.log('PASS: random draft stays open, order +/- controls, selected robots/rats/people show target, synchronized metrics and both route lines.');
$('labEdit').onclick();
const beforeChargers=app.V.E.sim.chargers.length;
$('placeCharger').onclick();
const free=app.V.E.map.surface.findIndex((s,i)=>['road','grass'].includes(s)&&!app.V.E.sim.chargers.includes(i));
view.pick(rayAt(free%L.RULES.W,Math.floor(free/L.RULES.W)));
assert.equal(app.V.E.sim.chargers.length,beforeChargers+1);
assert.equal(app.V.E.chargerModels.children.length,beforeChargers+1);
assert.equal($('tcChargers').textContent,String(beforeChargers+1));
$('bSave').onclick();assert.equal(app.V.S.sim.chargers.length,beforeChargers+1);
const chargedBot=app.V.S.sim.robots[0];chargedBot.state='charging';chargedBot.energy=40;app.selected=chargedBot.id;
view.frame(300000,0);view.render(overviewRenderer,scene,previewCamera);
assert(app.V.S.models.get(chargedBot.id).intent.userData.text.includes('Charging 40%'));
assert(document.querySelector('.agent-battery progress'));
assert.equal($('orderRate').textContent,String(app.V.S.map.ordersPerBatch||10));
console.log('PASS: player-placed charging station persists after Save, appears in city count and scene, charging HUD and detailed battery bar.');
// Native-frame positions interpolate between simulation ticks at the new default 1x pace.
assert.equal($('speed').value,'650');assert.equal($('speed').options[0].textContent,'Normal 1×');
const smoothV=app.V.S,smoothBot=smoothV.sim.robots[0];smoothBot.move=null;smoothBot.state='idle';
const sx=smoothBot.x,sy=smoothBot.y;smoothV.sim.startMove(smoothBot,smoothV.sim.idx(sx+1,sy),2);smoothBot.move.t=.5;
smoothV.renderFrom=new Map([[smoothBot.id,{x:sx,y:sy,z:0,layer:'surface'}]]);app.running=true;
smoothV.acc=.125;view.render(overviewRenderer,scene,previewCamera);const x1=smoothV.models.get(smoothBot.id).model.position.x;
smoothV.acc=.375;view.render(overviewRenderer,scene,previewCamera);const x2=smoothV.models.get(smoothBot.id).model.position.x;
assert(Math.abs((x2-x1)-.125)<1e-8,'Movement advances between fixed simulation updates');app.running=false;
console.log('PASS: default 1x label and continuous frame interpolation between fixed simulation ticks.');
// Pixel holes and underground outlines share the screen-space stepped edge renderer.
assert(app.V.S.underEdges.isGroup);assert(app.V.S.underRegionMeshes.length>0);assert(app.V.S.underDecorOutline.userData.pixelOutline);
const holeIndex=app.V.S.sim.map.surface.findIndex(s=>s==='road');const hp=app.V.S.sim.P(holeIndex);
app.V.S.sim.holes.set(holeIndex,{...hp,at:0,by:'test'});view.frame(400000,0);
const holeMeshes=app.V.S.holes.get('h'+holeIndex)[0].children;
assert(holeMeshes.some(o=>o.geometry?.type==='BoxGeometry'));
assert(!holeMeshes.some(o=>['CircleGeometry','TorusGeometry','SphereGeometry'].includes(o.geometry?.type)));
const fills=[];const pin={width:48,height:40,getContext:()=>({clearRect(){},fillText(){},fillRect(x,y,w,h){fills.push({x,y,w,h,color:this.fillStyle})}})};
UI.paintOrderPin(pin,'DELIVERY',2,false,1,.5);
const mask=fills.find(r=>r.color==='#cadcf7');assert(mask);assert(mask.y>3);assert(mask.h>0&&mask.h<25);
console.log('PASS: outlined underground cells/decor, voxel holes, and top-down remaining-time mask below crisp card content.');
// Scroll every pickup/delivery order without zooming the map; focus sidebar entries on their customer.
const orderSim=app.V.S.sim,baseOrder=orderSim.orders[0];
orderSim.orders=Array.from({length:8},(_,i)=>({...baseOrder,id:'SC'+i,status:'waiting',deadline:orderSim.time+200+i,robot:null}));
view.frame(500000,0);view.render(overviewRenderer,scene,previewCamera);
assert.equal(document.querySelectorAll('#labOrders [data-order]').length,8,'All active orders are listed');
const pickupKey='pickup:'+baseOrder.restaurant.id;
for(let i=0;i<10;i++)assert(view.scrollOrders({intersectObjects:()=>[{object:app.V.S.badges.get(pickupKey)}]},100));
const lastPage=app.V.S.badges.get(pickupKey);assert.equal(lastPage.userData.offset,5);assert(!lastPage.userData.compact);assert(lastPage.userData.text.includes('SC7'));
assert.equal(view.scrollOrders({intersectObjects:()=>[]},100),false,'Wheel outside cards remains available for zoom');
let focused=null;window.focusLabLocation=point=>focused=point;
const lastOrderButton=document.querySelector('#labOrders [data-order="SC7"]');$('labOrders').onclick({target:lastOrderButton.querySelector('span')});
assert(focused);const houseBlock=baseOrder.house.block;
assert.equal(focused.x,houseBlock.x+(houseBlock.w-1)/2);assert.equal(app.V.S.expandedBadge,'delivery:'+baseOrder.house.id);
assert(app.V.S.badges.get(app.V.S.expandedBadge).userData.text.includes('SC7'));
console.log('PASS: all orders listed, pickup-card wheel scrolling to final order, bounded offsets, zoom passthrough and sidebar order-to-customer focus.');
// Underground regions use independent outer-only masks; banks use full-cell continuous strips.
const undergroundPairs=app.V.S.underEdges.children;
assert(undergroundPairs.length>0);for(let i=0;i<undergroundPairs.length;i+=2){const fill=undergroundPairs[i],edge=undergroundPairs[i+1];assert.equal(fill.material.stencilRef,edge.material.stencilRef);assert(edge.userData.silhouetteOnly);assert.equal(edge.material.stencilFunc,T.NotEqualStencilFunc);assert(fill.userData.cells.length===fill.geometry.attributes.position.count);}
assert.equal(new Set(app.V.S.underRegionMeshes.map(m=>m.material.stencilRef)).size,app.V.S.underRegionMeshes.length);
const shore=app.V.S.groundDetails;assert.equal(shore.name,'continuous-water-bank');assert(shore.children[1].userData.silhouetteOnly);assert.equal(shore.children[0].material.stencilRef,shore.children[1].material.stencilRef);
let boundaries=0;const sm=app.V.S.map,wet=i=>['water','bridge'].includes(sm.surface[i]);
for(let y=0;y<sm.h;y++)for(let x=0;x<sm.w;x++)if(!wet(y*sm.w+x))for(const [dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<sm.w&&yy>=0&&yy<sm.h&&wet(yy*sm.w+xx))boundaries++;}
assert.equal(shore.children[0].geometry.attributes.position.count,boundaries*36,'One continuous strip replaces four separately outlined stones');
console.log('PASS: independent contiguous underground regions and continuous shore strips with exterior-only outlines.');
// Delete tool removes clicked roofs, clears footprints, and supports charging stations.
$('labEdit').onclick();$('deleteBuilding').onclick();assert.equal($('deleteBuilding').getAttribute('aria-pressed'),'true');
const beforeDelete=app.V.E.map.blocks.length,deletedBlock=app.V.E.map.blocks[0],roofMesh=app.V.E.customBuildings.children[0].children[0];
view.pick({intersectObjects:()=>[{object:roofMesh}],intersectObject:()=>[]});
assert.equal(app.V.E.map.blocks.length,beforeDelete-1);assert.equal(app.V.E.map.surface[deletedBlock.y*L.RULES.W+deletedBlock.x],'road');
assert.equal(app.V.E.customBuildings.children.length,beforeDelete-1);view.undoEdit();assert.equal(app.V.E.map.blocks.length,beforeDelete);
const beforeStations=app.V.E.sim.chargers.length,stationMesh=app.V.E.chargerModels.children[0].children[0];
view.pick({intersectObjects:()=>[{object:stationMesh}],intersectObject:()=>[]});assert.equal(app.V.E.sim.chargers.length,beforeStations-1);
view.undoEdit();assert.equal(app.V.E.sim.chargers.length,beforeStations);
console.log('PASS: full-width Delete tool, roof picking, footprint clearing, charging-station deletion and undo.');
// Environment tabs preserve the existing builder and pause all simulation work in the NYC picker.
assert.equal($('labBuildPanel').querySelector('h3').textContent,'Environment');assert($('environmentOwn').contains($('labGen')));assert($('environmentOwn').contains($('deleteBuilding')));
const oldDraft=app.V.E.map,oldTime=app.V.S.sim.time;
$('selectNYC').onclick();assert.equal(app.environmentMode,'nyc');assert(app.nycPicking);assert(!$('nycMap').hidden);assert($('environmentOwn').hidden);assert(!$('environmentNYC').hidden);assert($('play').disabled);
view.frame(800000,10);assert.equal(app.V.S.sim.time,oldTime);assert.equal(app.V.E.map,oldDraft);
$('buildOwn').onclick();assert.equal(app.environmentMode,'own');assert(!app.nycPicking);assert($('nycMap').hidden);assert(!$('environmentOwn').hidden);assert.equal(app.V.E.map,oldDraft);assert(document.body.classList.contains('lab-editing'));
console.log('PASS: Environment tabs, NYC picker, paused simulation, and intact manual-edit draft on returning to Build my own.');
