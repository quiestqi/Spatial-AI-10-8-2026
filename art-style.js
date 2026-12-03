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
  if(hsl.l<.15)hex=palette.outline;
  else if(hsl.s<.13)hex=hsl.l>.66?walls[v]:hsl.l<.36?palette.secondary:'#c9cbc4';
  else if(hsl.h>=.48&&hsl.h<.74)hex=roof?roofs[v]:'#9fcbe8';
  else if(roof)hex=roofs[v];
  else if(under)hex='#eadcc5';
  else if(hsl.h>=.065&&hsl.h<.19&&hsl.l<=.55&&hsl.s>.3)hex=palette.wood;
  else hex=walls[v];
  return new T.Color(hex).multiplyScalar(hsl.l<.15?1:.94+.06*hsl.l);
}
const outlineMaterials=new WeakMap();
function outline(T,geometry){const edges=new T.EdgesGeometry(geometry,35);if(!outlineMaterials.has(T))outlineMaterials.set(T,new T.LineBasicMaterial({color:palette.outline,transparent:true,opacity:.84}));const material=outlineMaterials.get(T);const line=new T.LineSegments(edges,material);line.userData.shared=true;return line;}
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
      else if(kind>.15){diffuseColor.rgb=mix(artGreen,artGrassDark,grain>.91?.2:0.0)*(grain>.5?1.025:.975);if(edgeRoad>.5)diffuseColor.rgb=artGrassDark;
        else if(artNoise(floor(location*12.0))>.94)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0),.55);}
      else {vec2 stone=location*4.0;stone.x+=mod(floor(stone.y),2.0)*.5;vec2 tile=fract(stone);float seam=step(min(tile.x,tile.y),.045);diffuseColor.rgb=mix(artPaving*(.975+.045*artNoise(floor(stone))),artSeam,seam*.65);}`);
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
return {palette,sourceColor,outline,pixelSurfaceMaterial,waterMaterial};
});
