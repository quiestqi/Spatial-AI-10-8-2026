/* Shared art direction for live scenes, catalog thumbnails and historical previews. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.DeliveryArt=factory();})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const palette=Object.freeze({outline:'#344f68',secondary:'#5d7c96',cream:'#fff6e8',paving:'#f6e4cf',seam:'#e3c8ad',green:'#9edcab',greenLight:'#c6edc8',greenDark:'#7cc391',water:'#a4e8e1',waterDark:'#86d6d0',waterLight:'#e8fbf6',peach:'#f4a283',mint:'#8fd4a6',blue:'#8ec7e6',wood:'#d9ad74',woodDark:'#a3784b',soil:'#c08c5c'});
// Buildings follow the concept: off-white walls, pale red or pale yellow roofs, glass-blue windows.
// ny is the face's upward normal (1 = flat roof, 0 = wall); without it the colour is chosen by hue only.
const roofs=['#f2a38e','#f3d48d','#f5b896'],walls=['#f8f0e2','#f6ecdb','#f9f2e6'];
function sourceColor(T,r,g,b,variant=0,ny=null){
  const sample=new T.Color().setRGB(r/255,g/255,b/255),hsl={};sample.getHSL(hsl);let hex;
  const roof=ny!=null&&ny>.35,under=ny!=null&&ny<-.35,v=variant%3;
  if(hsl.l<.15)hex='#5c7d94';
  else if(hsl.s<.13)hex=hsl.l>.66?walls[v]:hsl.l<.36?palette.secondary:'#c9cbc4';
  else if(hsl.h>=.48&&hsl.h<.74)hex=roof?roofs[v]:'#9fcbe8';
  else if(roof)hex=roofs[v];
  else if(under)hex='#eadcc5';
  else if(hsl.h>=.065&&hsl.h<.19&&hsl.l<=.55&&hsl.s>.3)hex=palette.wood;
  else hex=walls[v];
  return new T.Color(hex).multiplyScalar(hsl.l<.15?1:.94+.06*hsl.l);
}
const outlineMaterials=new WeakMap();
function outline(T,geometry){
  const edges=new T.EdgesGeometry(geometry,40),p=edges.attributes.position,positions=[],ends=[],corners=[],indices=[];
  for(let i=0;i<p.count;i+=2){const base=positions.length/3;
    for(const [along,side] of [[0,-1],[1,-1],[1,1],[0,1]]){positions.push(p.getX(i),p.getY(i),p.getZ(i));ends.push(p.getX(i+1),p.getY(i+1),p.getZ(i+1));corners.push(along,side);}
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }edges.dispose();
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('edgeEnd',new T.Float32BufferAttribute(ends,3));geo.setAttribute('edgeCorner',new T.Float32BufferAttribute(corners,2));geo.setIndex(indices);geo.computeBoundingSphere();
  if(!outlineMaterials.has(T)){
    const material=new T.ShaderMaterial({uniforms:{resolution:{value:new T.Vector2(1920,1080)},ink:{value:new T.Color(palette.outline)}},depthWrite:false,side:T.DoubleSide,toneMapped:false,
      vertexShader:`attribute vec3 edgeEnd;attribute vec2 edgeCorner;uniform vec2 resolution;varying vec2 edgeA;varying vec2 edgeB;
      void main(){vec4 a=vec4(position,1.0),b=vec4(edgeEnd,1.0);
      #ifdef USE_INSTANCING
      a=instanceMatrix*a;b=instanceMatrix*b;
      #endif
      a=projectionMatrix*modelViewMatrix*a;b=projectionMatrix*modelViewMatrix*b;
      edgeA=floor((a.xy/a.w*.5+.5)*resolution/2.0)*2.0;edgeB=floor((b.xy/b.w*.5+.5)*resolution/2.0)*2.0;
      vec2 delta=edgeB-edgeA;vec2 normal=vec2(-delta.y,delta.x)/max(length(delta),.01);
      vec4 clip=mix(a,b,edgeCorner.x);vec2 pixel=mix(edgeA,edgeB,edgeCorner.x)+normal*edgeCorner.y*3.0;
      clip.xy=(pixel/resolution*2.0-1.0)*clip.w;clip.z-=.00002*clip.w;gl_Position=clip;}`,
      fragmentShader:`uniform vec3 ink;varying vec2 edgeA;varying vec2 edgeB;void main(){vec2 pixel=floor(gl_FragCoord.xy/2.0)*2.0+1.0;vec2 delta=edgeB-edgeA;float t=clamp(dot(pixel-edgeA,delta)/max(dot(delta,delta),.01),0.0,1.0);if(length(pixel-mix(edgeA,edgeB,t))>1.65)discard;gl_FragColor=vec4(ink,1.0);
#include <colorspace_fragment>
}`});
    material.onBeforeRender=renderer=>{const viewport=renderer.getCurrentViewport(new T.Vector4());material.uniforms.resolution.value.set(viewport.z,viewport.w);};outlineMaterials.set(T,material);
  }
  const mesh=new T.Mesh(geo,outlineMaterials.get(T));mesh.userData.shared=true;mesh.userData.pixelOutline=true;mesh.renderOrder=3;return mesh;
}
const silhouetteMaterials=new WeakMap();
function silhouette(T,source,{details=false}={}){
  // Weld by position for smooth expansion. Do not outline each imported triangle/window seam.
  const p=source.attributes.position,index=source.index,vertices=new Map(),ids=[],points=[];
  for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*10000)).join(',');if(!vertices.has(key)){vertices.set(key,points.length/3);points.push(p.getX(i),p.getY(i),p.getZ(i));}ids.push(vertices.get(key));}
  const parents=Array.from({length:points.length/3},(_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;},triangles=[];
  for(let i=0;i<(index?index.count:p.count);i+=3){const tri=[0,1,2].map(k=>ids[index?index.getX(i+k):i+k]);parents[root(tri[1])]=root(tri[0]);parents[root(tri[2])]=root(tri[0]);tri.originalOffset=i;triangles.push(tri);}
  const groups=new Map();for(const tri of triangles){const r=root(tri[0]);if(!groups.has(r))groups.set(r,{triangles:[],area:0});const group=groups.get(r);group.triangles.push(tri);const [a,b,c]=tri.map(i=>new T.Vector3().fromArray(points,i*3));group.area+=b.sub(a).cross(c.sub(a)).length()/2;}
  const keptOffsets=[];
  const bound=new T.Box3().setFromBufferAttribute(p),area=bound.getSize(new T.Vector3()).lengthSq(),indices=[];
  for(const group of groups.values())if(details||group.area>=area*.007)for(const tri of group.triangles){indices.push(...tri);keptOffsets.push(tri.originalOffset);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();geo.userData.triangleOffsets=keptOffsets;
  // Evenly distributed translated coverage copies form a symmetric screen-space dilation.
  // Unlike expanded back faces, this cannot lose the outline on one side of a model.
  const expanded=new T.BufferGeometry(),pp=[],offsets=[],ii=[],directions=Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16)]);
  for(const direction of directions){const base=pp.length/3;for(const coordinate of points)pp.push(coordinate);for(let j=0;j<points.length/3;j++)offsets.push(...direction);for(const i of indices)ii.push(base+i);}
  expanded.setAttribute('position',new T.Float32BufferAttribute(pp,3));expanded.setAttribute('outlineOffset',new T.Float32BufferAttribute(offsets,2));expanded.setIndex(ii);expanded.computeBoundingSphere();expanded.userData.triangleOffsets=keptOffsets;geo.dispose();
  if(!silhouetteMaterials.has(T)){
    const material=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,toneMapped:false,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilFail:T.KeepStencilOp,stencilZFail:T.KeepStencilOp,stencilZPass:T.KeepStencilOp,uniforms:{thickness:{value:2},resolution:{value:new T.Vector2(1920,1080)},ink:{value:new T.Color(palette.outline)}},
      vertexShader:`uniform vec2 resolution;uniform float thickness;attribute vec2 outlineOffset;void main(){vec4 pos=vec4(position,1.0);
      #ifdef USE_INSTANCING
      pos=instanceMatrix*pos;
      #endif
      vec4 clip=projectionMatrix*modelViewMatrix*pos;
      vec2 pixel=(clip.xy/clip.w*.5+.5)*resolution+outlineOffset*thickness;
      clip.xy=(pixel/resolution*2.0-1.0)*clip.w;gl_Position=clip;}`,
      fragmentShader:`uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.0);
      #include <colorspace_fragment>
      }`});
    material.onBeforeRender=renderer=>{const v=renderer.getCurrentViewport(new T.Vector4());material.uniforms.resolution.value.set(v.z,v.w);material.uniforms.thickness.value=2*(renderer.getRenderTarget()?1:renderer.getPixelRatio());};silhouetteMaterials.set(T,material);
  }
  const mesh=new T.Mesh(expanded,silhouetteMaterials.get(T));mesh.userData.shared=true;mesh.userData.pixelOutline=true;mesh.userData.silhouetteOnly=true;mesh.userData.symmetricDilation=true;mesh.userData.retainedComponents=Array.from(groups.values()).filter(g=>details||g.area>=area*.007).length;mesh.renderOrder=2;return mesh;
}

function silhouetteFill(T,material){
  material.stencilWrite=true;material.stencilRef=1;material.stencilFunc=T.AlwaysStencilFunc;
  material.stencilFail=T.KeepStencilOp;material.stencilZFail=T.KeepStencilOp;material.stencilZPass=T.ReplaceStencilOp;return material;
}
const outlineReferences=new WeakMap();
function isolateOutline(T,fill,template){
  const reference=2+(outlineReferences.get(T)||0)%253;outlineReferences.set(T,(outlineReferences.get(T)||0)+1);
  const material=fill.clone();material.onBeforeCompile=fill.onBeforeCompile;material.stencilRef=reference;material.userData.privateOutline=true;
  const edge=template.clone();edge.material=template.material.clone();
  edge.material.uniforms=template.material.uniforms;edge.material.onBeforeRender=template.material.onBeforeRender;
  edge.material.stencilRef=reference;edge.material.userData.privateOutline=true;edge.userData.outlineReference=reference;
  return {material,edge};
}
function pixelSurfaceMaterial(T,map){
  const pixels=new Uint8Array(map.w*map.h*4);
  map.surface.forEach((kind,i)=>{pixels[i*4]=kind==='grass'?85:kind==='water'||kind==='bridge'?170:0;pixels[i*4+3]=255;});
  const texture=new T.DataTexture(pixels,map.w,map.h,T.RGBAFormat);texture.minFilter=texture.magFilter=T.NearestFilter;texture.needsUpdate=true;
  const material=new T.MeshBasicMaterial({vertexColors:true});material.userData.surfaceTexture=texture;
  material.onBeforeCompile=shader=>{
    shader.uniforms.artKinds={value:texture};shader.uniforms.artMapSize={value:new T.Vector2(map.w,map.h)};
    for(const [name,key] of [['artPaving','paving'],['artSeam','seam'],['artGreen','green'],['artGrassDark','greenDark'],['artWater','waterDark']])shader.uniforms[name]={value:new T.Color(palette[key])};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 artGround;').replace('#include <begin_vertex>','#include <begin_vertex>\nartGround=position.xz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 artGround;uniform sampler2D artKinds;uniform vec2 artMapSize;uniform vec3 artPaving,artSeam,artGreen,artGrassDark,artWater;
      float artNoise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float artValue(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(artNoise(i),artNoise(i+vec2(1,0)),f.x),mix(artNoise(i+vec2(0,1)),artNoise(i+vec2(1,1)),f.x),f.y);}
      float artKindAt(vec2 l){return texture2D(artKinds,(clamp(floor(l+.5),vec2(0.0),artMapSize-1.0)+.5)/artMapSize).r;}
      float artKindWobbly(vec2 l){
        vec2 q=floor(l*24.0)/24.0;
        vec2 w=vec2(artValue(q*1.6)+.5*artValue(q*4.1+9.0),artValue(q*1.6+17.3)+.5*artValue(q*4.1+3.0))/1.5-.5;
        float k0=artKindAt(l),k1=artKindAt(l+w*.62);
        return (k0>.5||k1>.5)?k0:k1;
      }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 location=artGround+(artMapSize-1.0)*.5;
      float kind=artKindWobbly(location);
      float edgeRoad=0.0;
      if(kind>.15&&kind<.5){for(int e=0;e<4;e++){vec2 o=e==0?vec2(.07,0):e==1?vec2(-.07,0):e==2?vec2(0,.07):vec2(0,-.07);float n=artKindWobbly(location+o);if(n<.15)edgeRoad=1.0;}}
      vec2 small=floor(location*24.0);float grain=artNoise(small);
      if(kind>.5)diffuseColor.rgb=artWater;
      else if(kind>.15){diffuseColor.rgb=mix(artGreen,artGrassDark,grain>.96?.12:0.0)*(grain>.5?1.012:.99);if(edgeRoad>.5)diffuseColor.rgb=artGrassDark;
        else if(artNoise(floor(location*12.0))>.94)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0),.55);}
      else {vec2 stone=location*1.5;stone.x+=mod(floor(stone.y),2.0)*.5;vec2 tile=fract(stone);float seam=step(min(tile.x,tile.y),.045);diffuseColor.rgb=mix(artPaving*(.975+.045*artNoise(floor(stone))),artSeam,seam*.35);}`);
  };
  return material;
}
function waterMaterial(T){
  const material=new T.MeshBasicMaterial({color:palette.water});
  material.onBeforeCompile=shader=>{
    shader.uniforms.artWaterLight={value:new T.Color(palette.waterLight)};shader.uniforms.artWaterDark={value:new T.Color(palette.waterDark)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 artWaterPoint;').replace('#include <begin_vertex>','#include <begin_vertex>\nartWaterPoint=position.xz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 artWaterPoint;uniform vec3 artWaterLight,artWaterDark;')
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 cell=floor(artWaterPoint*18.0);float n=fract(sin(dot(floor(cell/vec2(4.0,2.0)),vec2(12.9898,78.233)))*43758.5453);
      if(n>.9&&mod(cell.y,2.0)<1.0)diffuseColor.rgb=mix(diffuseColor.rgb,artWaterLight,.8);
      else if(n<.12)diffuseColor.rgb=mix(diffuseColor.rgb,artWaterDark,.28);`);
  };
  return material;
}
return {palette,sourceColor,outline,silhouette,silhouetteFill,isolateOutline,pixelSurfaceMaterial,waterMaterial};
});
