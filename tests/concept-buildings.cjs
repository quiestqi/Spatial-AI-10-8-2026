const assert=require('assert/strict'),T=require('../three.min.js'),C=require('../concept-buildings.js'),L=require('../lab-engine.js');
const catalog=C.createCatalog(T);
for(const block of L.townMap().blocks){const model=catalog.create(block),mesh=model.children[0],edge=model.children[1],bounds=new T.Box3().setFromObject(model);assert(model.userData.features.includes('purpose-built'));assert(mesh.geometry.attributes.position.count<6000);assert.equal(edge.material.stencilFunc,T.NotEqualStencilFunc);assert.equal(edge.material.side,T.DoubleSide);assert(edge.userData.symmetricDilation);assert(bounds.max.y<=catalog.roofHeight(block));assert([...mesh.geometry.attributes.position.array].every(Number.isFinite));
 const offset=edge.geometry.attributes.outlineOffset;for(let i=0;i<offset.count;i++){assert(Math.abs(offset.getX(i))<=1);assert(Math.abs(offset.getY(i))<=1);}const directions=new Set();for(let i=0;i<offset.count;i++)directions.add(offset.getX(i).toFixed(2)+','+offset.getY(i).toFixed(2));assert.equal(directions.size,32);assert(directions.has('1.00,0.00'));assert(directions.has('-1.00,0.00'));
 const clone=catalog.create(block);assert.equal(clone.children[0].geometry,mesh.geometry);
}
console.log('PASS: rebuilt closed concept buildings, complete roof bounds, shared geometry and symmetric fixed-width exterior-only outlines.');

const material=catalog.create({role:'house',kind:'rowhouse',name:'width',w:3,d:3}).children[1].material;
for(const ratio of [1,2]){material.onBeforeRender({getCurrentViewport:v=>v.set(0,0,1600*ratio,1000*ratio),getRenderTarget:()=>null,getPixelRatio:()=>ratio});assert.equal(material.uniforms.thickness.value/ratio,2);}
assert(!material.vertexShader.includes('floor(pixel'));
console.log('PASS: sidebar-matched 2 CSS pixel thickness independent of zoom and device pixel ratio; no vertex snapping width jumps.');
const front=catalog.create({role:'house',kind:'glass',name:'Front',w:3,d:3}),back=catalog.create({role:'house',kind:'glass',name:'Back',w:3,d:3});
const frontFill=front.children[0].material,frontEdge=front.children[1].material,backFill=back.children[0].material;
assert.notEqual(frontFill.stencilRef,backFill.stencilRef);assert.equal(frontFill.stencilRef,frontEdge.stencilRef);assert(frontEdge.depthTest);assert.equal(frontEdge.stencilFunc,T.NotEqualStencilFunc);
assert.notEqual(frontEdge.stencilRef,backFill.stencilRef,'Rear building mask must not reject the front outline');
assert.equal(frontEdge.stencilRef,frontFill.stencilRef,'Interior of the same building still rejects its own outline');
console.log('PASS: independent building masks retain foreground contours over rear buildings while depth testing preserves occlusion.');
