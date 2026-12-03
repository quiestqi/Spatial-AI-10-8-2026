const assert=require('assert/strict'),T=require('../three.min.js'),A=require('../art-style.js'),L=require('../lab-engine.js'),B=require('../pixel-buildings.js');
assert.equal(A.palette.green,'#9edcab');assert.equal(A.palette.water,'#a4e8e1');assert.equal(A.palette.outline,'#344f68');
for(const rgb of [[255,0,0],[0,255,0],[0,0,255],[255,255,255],[0,0,0],[170,140,120]]){const c=A.sourceColor(T,...rgb);assert([c.r,c.g,c.b].every(v=>v>=0&&v<=1));}
const map=L.townMap(),ground=A.pixelSurfaceMaterial(T,map),water=A.waterMaterial(T);
assert.equal(ground.userData.surfaceTexture.magFilter,T.NearestFilter);assert.equal(water.color.getHexString(),'a4e8e1');
for(let i=0;i<map.surface.length;i++)if(map.surface[i]==='grass')assert.equal(ground.userData.surfaceTexture.image.data[i*4],85);
const base=()=>({uniforms:{},vertexShader:'#include <common>\nvoid main(){#include <begin_vertex>}',fragmentShader:'#include <common>\nvoid main(){vec4 diffuseColor;#include <color_fragment>}'});
for(const material of [ground,water]){const shader=base();material.onBeforeCompile(shader);assert(shader.vertexShader.includes('varying'));assert(shader.fragmentShader.includes('diffuseColor.rgb'));}
const catalog=B.createCatalog(T),b=catalog.create({name:'Cafe',kind:'shop',role:'restaurant',w:3,d:3});assert(b.children.some(o=>o.userData.pixelOutline&&o.material.uniforms.ink.value.getHexString()==='344f68'));
assert.equal(b.children[0].geometry.attributes.artPoint.count,b.children[0].geometry.attributes.position.count);
const bridge=catalog.create({name:'Wood bridge',kind:'bridge',role:'bridge',w:1,d:3,deckHeight:.5});
assert(bridge.userData.features.includes('arched-planks'));assert(bridge.children.some(o=>o.userData.pixelOutline));
const p=bridge.children[0].geometry.attributes.position;let center=-Infinity,end=-Infinity;
for(let i=0;i<p.count;i++){if(Math.abs(p.getX(i))<.4){if(Math.abs(p.getZ(i))<.2)center=Math.max(center,p.getY(i));if(Math.abs(p.getZ(i))>1.3)end=Math.max(end,p.getY(i));}}
assert(center>end,'Actual wooden deck arches above the banks');
ground.userData.surfaceTexture.dispose();ground.dispose();water.dispose();
console.log('PASS: UI-matched palette, bounded colour remapping, native-resolution pixel ground/water shaders, local model grain, blue-grey outlines and arched wooden bridge geometry.');

const thick=A.outline(T,new T.BoxGeometry(1,1,1));assert(thick.isMesh);assert(thick.geometry.attributes.edgeCorner);assert(thick.material.vertexShader.includes('USE_INSTANCING'));assert(thick.material.fragmentShader.includes('floor(gl_FragCoord.xy/2.0)'));
const viewport={getCurrentViewport:v=>v.set(0,0,1280,720)};thick.material.onBeforeRender(viewport);assert.equal(thick.material.uniforms.resolution.value.x,1280);
console.log('PASS: screen-space thick stepped pixel outlines, instanced underground support and viewport-aware sizing.');
const main=new T.BoxGeometry(1,1,1),tiny=new T.BoxGeometry(.015,.015,.015);tiny.translate(.8,.8,.8);
const joined=[];for(const g of [main,tiny])for(let i=0;i<g.index.count;i++){const v=g.index.getX(i);joined.push(g.attributes.position.getX(v),g.attributes.position.getY(v),g.attributes.position.getZ(v));}
const detailGeo=new T.BufferGeometry();detailGeo.setAttribute('position',new T.Float32BufferAttribute(joined,3));
const clean=A.silhouette(T,detailGeo);assert.equal(clean.material.side,T.DoubleSide);assert(clean.userData.silhouetteOnly);assert.equal(clean.userData.retainedComponents,1);assert.equal(clean.geometry.index.count,36*32);
assert(!clean.material.fragmentShader.includes('edgeA'));
console.log('PASS: silhouette hull keeps the primary form and excludes tiny disconnected details instead of drawing every internal edge.');
