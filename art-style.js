/* Shared art direction for live scenes, catalog thumbnails and historical previews. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.DeliveryArt=factory();})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const palette=Object.freeze({outline:'#344f68',secondary:'#55748a',cream:'#fff3df',paving:'#f1e5d1',seam:'#c7baa5',green:'#9ad3aa',greenLight:'#c6e6ce',greenDark:'#74aa8d',water:'#b1e5df',waterDark:'#87c9c5',waterLight:'#e4f5ed',peach:'#eeb79f',blue:'#91bace',wood:'#d6b17b',woodDark:'#a18460',soil:'#bfa486'});
function sourceColor(T,r,g,b,variant=0){
  const sample=new T.Color().setRGB(r/255,g/255,b/255),hsl={};sample.getHSL(hsl);let hex;
  if(hsl.l<.15)hex=palette.outline;
  else if(hsl.s<.13)hex=hsl.l>.66?palette.cream:hsl.l<.36?palette.secondary:'#c5c6b8';
  else if(hsl.h<.065||hsl.h>.94)hex=variant%3===0?'#9abda2':palette.peach;
  else if(hsl.h<.19)hex=hsl.l>.7?palette.cream:palette.wood;
  else if(hsl.h<.48)hex=palette.green;
  else if(hsl.h<.74)hex=palette.blue;
  else hex='#b0bec7';
  return new T.Color(hex).multiplyScalar(hsl.l<.15?1:.85+.15*hsl.l);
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
      float artNoise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 location=artGround+(artMapSize-1.0)*.5;
      float kind=texture2D(artKinds,(floor(location+.5)+.5)/artMapSize).r;
      vec2 small=floor(location*24.0);float grain=artNoise(small);
      if(kind>.5)diffuseColor.rgb=artWater;
      else if(kind>.15){diffuseColor.rgb=mix(artGreen,artGrassDark,grain>.91?.2:0.0)*(grain>.5?1.025:.975);}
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
