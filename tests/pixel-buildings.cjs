const assert=require('assert/strict'),T=require('../three.min.js'),L=require('../lab-engine.js'),B=require('../pixel-buildings.js'),assets=require('../building-assets.js');
const catalog=B.createCatalog(T);
assert.equal(assets.models.length,23);
assert.deepEqual(Object.fromEntries(Object.entries(B.modelGroups).map(([k,v])=>[k,v.length])),{restaurant:4,delivery:10,infrastructure:9});
for(const source of assets.models){
 const role={restaurant:'restaurant',delivery:'house',infrastructure:'facility'}[source.category];
 const block={name:source.id,modelAsset:source.id,role,kind:'imported',w:3,d:3};
 const model=catalog.create(block),bounds=new T.Box3().setFromObject(model),mesh=model.children[0],geometry=mesh.geometry;
 assert.equal(model.userData.modelAsset,source.id);assert(mesh.geometry.index.count>0&&mesh.geometry.index.count/3<=source.triangles);assert.equal(mesh.geometry.userData.originalTriangles,source.triangles);
 assert(bounds.min.y>=-1e-4);assert(bounds.max.x<=1.351&&bounds.min.x>=-1.351);assert(bounds.max.z<=1.351&&bounds.min.z>=-1.351);
 assert(model.userData.roofHeight>=bounds.max.y,'Order badges clear actual imported roof heights');
 assert.equal(geometry.attributes.normal.count,geometry.attributes.position.count);
 assert.equal(geometry.attributes.color.count,geometry.attributes.position.count);
 assert([...geometry.attributes.position.array].every(Number.isFinite));
 assert([...geometry.attributes.color.array].every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 assert(source.sourceObjects.every(n=>!n.startsWith('Collider')));
 const clone=catalog.create(block);assert.equal(clone.children[0].geometry,geometry);assert.equal(clone.children[0].material,mesh.material);
 clone.position.x=100;assert.equal(model.position.x,0);
}
for(const b of L.townMap().blocks){const model=catalog.create(b);assert(model.userData.modelAsset);assert(Number.isFinite(catalog.roofHeight(b)));}
const bridge=catalog.create({name:'Bridge',role:'bridge',kind:'bridge',w:1,d:4});assert.equal(bridge.userData.architecture,'bridge');
assert.equal(B.createPixelRenderer,undefined,'Map remains at native resolution');
console.log('PASS: all 23 imported models, three functional categories, triangulated source geometry, source normals/palette, footprints, roof anchors, shared resources and existing bridges.');
// The shipped browser scripts also work without Node, fetch(), OBJ loaders or image requests.
const fs=require('fs'),vm=require('vm'),browser={window:{},atob};vm.createContext(browser);
vm.runInContext(fs.readFileSync(require.resolve('../building-assets.js'),'utf8'),browser);
vm.runInContext(fs.readFileSync(require.resolve('../art-style.js'),'utf8'),browser);
vm.runInContext(fs.readFileSync(require.resolve('../pixel-buildings.js'),'utf8'),browser);
const localCatalog=browser.window.BluehavenBuildings.createCatalog(T),localModel=localCatalog.create({name:'Local-file restaurant',role:'restaurant',kind:'shop',w:3,d:3});
assert(localModel.children[0].geometry.index.count>0);assert(localModel.userData.modelAsset);
console.log('PASS: synchronous local-file browser asset loading with no external model or texture requests.');
