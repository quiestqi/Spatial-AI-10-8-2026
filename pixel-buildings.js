/* Imported OBJ building catalog. Source geometry and atlas colours live in building-assets.js.
   Bridges are generated locally because the supplied packs contain no bridge model. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./building-assets.js'),require('./art-style.js'));else root.BluehavenBuildings=factory(root.DeliveryBuildingAssets,root.DeliveryArt);})(typeof window==='undefined'?globalThis:window,function(assets,art){
'use strict';
function category(b){if(b.role==='facility')return 'infrastructure';if(b.role==='bridge')return 'bridge';if(b.role==='restaurant')return 'restaurant';return ['glass','civic','warehouse','clock','station'].includes(b.kind)?'office':'residential';}
function createBridgeCatalog(T){
  const cache=new Map(),cube=new T.BoxGeometry(1,1,1),material=art.silhouetteFill(T,new T.MeshBasicMaterial({vertexColors:true})),pose=new T.Object3D(),v=new T.Vector3(),n=new T.Vector3();
  function create(b){
    const w=Math.max(.6,b.w-.12),d=Math.max(1.2,b.d),peak=b.deckHeight??.4,key=[w,d,peak].join(':');
    const profile=z=>.035+(peak-.035)*Math.sin(Math.PI*(z/d+.5));
    if(!cache.has(key)){
      const positions=[],normals=[],colors=[];
      const box=(color,x,y,z,a,h,depth,rx=0)=>{
        pose.position.set(x,y,z);pose.rotation.set(rx,0,0);pose.scale.set(a,h,depth);pose.updateMatrix();const normalMatrix=new T.Matrix3().getNormalMatrix(pose.matrix),c=new T.Color(color);
        for(let k=0;k<cube.index.count;k++){const i=cube.index.getX(k);v.fromBufferAttribute(cube.attributes.position,i).applyMatrix4(pose.matrix);n.fromBufferAttribute(cube.attributes.normal,i).applyMatrix3(normalMatrix).normalize();const shade=.83+.17*Math.max(0,n.y);positions.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);colors.push(c.r*shade,c.g*shade,c.b*shade);}
      };
      const count=Math.max(6,Math.ceil(d/.2));
      for(let k=0;k<count;k++){
        const z=-d/2+(k+.5)*d/count,slope=(peak-.035)*Math.PI/d*Math.cos(Math.PI*(z/d+.5));
        box(k%3?'#d6b17b':'#e3c490',0,profile(z)-.04,z,w,.08,d/count*.91,-Math.atan(slope));
        if(k%3===1)box('#b79566',-.15*w,profile(z)+.003,z,w*.3,.006,.017);
      }
      const posts=Math.max(3,Math.ceil(d/.65));
      for(const x of [-w*.43,w*.43])for(let k=0;k<=posts;k++){
        const z=-d/2+k*d/posts,y=profile(z);
        box('#b48e5e',x,y+.19,z,.075,.43,.075);box('#e3c490',x,y+.43,z,.11,.065,.11);
        if(k<posts){
          const z1=z+d/posts,y1=profile(z1),dy=y1-y;
          for(const offset of [.15,.37])box('#b48e5e',x,(y+y1)/2+offset,(z+z1)/2,.06,.065,Math.hypot(d/posts,dy),-Math.atan2(dy,d/posts));
        }
        if(k%2===0)box('#a18460',x,(y-.35)/2,z,.11,y+.35,.12);
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeBoundingBox();
      cache.set(key,{geometry:geo,edge:art.silhouette(T,geo,{details:true})});
    }
    const shared=cache.get(key),isolated=art.isolateOutline(T,material,shared.edge),group=new T.Group(),mesh=new T.Mesh(shared.geometry,isolated.material);mesh.userData.shared=true;mesh.renderOrder=1;group.add(mesh,isolated.edge);group.userData={name:b.name,block:b,architecture:'bridge',roofHeight:peak+.5,features:['arched-planks','wood-grain','railings','water-span']};return group;
  }
  return {create};
}
const modelGroups={restaurant:[],delivery:[],infrastructure:[]};
for(const model of assets?.models||[])modelGroups[model.category].push(model);
function hash(value){let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function selectModel(b){
  const group=b.role==='restaurant'?'restaurant':b.role==='facility'?'infrastructure':'delivery',models=modelGroups[group];
  if(!models.length)throw new Error('The imported building assets could not load. Reload the page.');
  if(b.modelAsset){const selected=models.find(m=>m.id===b.modelAsset);if(selected)return selected;}
  if(group==='restaurant'){
    const id=/pizza/i.test(b.name||'')?'PizzaBuilding':/caf[eé]/i.test(b.name||'')?'CafeBuilding':/burger/i.test(b.name||'')?'BurgerBuilding':null;
    if(id)return models.find(m=>m.id===id);
  }
  return models[hash(b.name||b.kind||group)%models.length];
}
function modelScale(b,model=selectModel(b)){return Math.min(Math.max(.3,b.w-.3)/model.size[0],Math.max(.3,b.d-.3)/model.size[2]);}
function height(b){return b.role==='bridge'?0.4:selectModel(b).size[1]*modelScale(b);}
function roofHeight(b){return b.role==='bridge'?1:height(b)+.08;}
function createCatalog(T){
  if(!assets?.models?.length)throw new Error('The imported building assets could not load. Reload the page.');
  const bridgeCatalog=createBridgeCatalog(T),cache=new Map();
  const material=art.silhouetteFill(T,new T.MeshBasicMaterial({vertexColors:true,color:'#ffffff'})),edgeCache=new Map(),renderCache=new Map();
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 artPoint;varying vec3 artModelPoint;').replace('#include <begin_vertex>','#include <begin_vertex>\nartModelPoint=artPoint;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 artModelPoint;').replace('#include <color_fragment>',`#include <color_fragment>
      vec3 pixelCell=floor(artModelPoint*24.0);float pixelGrain=fract(sin(dot(pixelCell,vec3(12.9898,78.233,37.719)))*43758.5453);
      diffuseColor.rgb*=1.0;`);
  };

  const decode=data=>typeof Buffer!=='undefined'?Uint8Array.from(Buffer.from(data,'base64')):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  function geometry(model){
    if(cache.has(model.id))return cache.get(model.id);
    const packed=decode(model.positions),quantized=new Int16Array(packed.buffer),positions=new Float32Array(quantized.length);
    for(let i=0;i<positions.length;i++)positions[i]=quantized[i]*model.extent/32767;
    const normalBytes=decode(model.normals),normals=new Int8Array(normalBytes.buffer),palette=decode(model.colors),colors=new Float32Array(palette.length),color=new T.Color();
    for(let i=0;i<palette.length;i+=3){color.copy(art.sourceColor(T,palette[i],palette[i+1],palette[i+2],hash(model.id),normals[i+1]/127));const n=i/3*3;const dot=Math.max(0,(-.45*normals[n]+.8*normals[n+1]+.55*normals[n+2])/127);const shade=.91+.09*Math.round(dot*3)/3;colors[i]=color.r*shade;colors[i+1]=color.g*shade;colors[i+2]=color.b*shade;}
    const packedIndices=decode(model.indices),indices=model.indexType===16?new Uint16Array(packedIndices.buffer):new Uint32Array(packedIndices.buffer);
    const geo=new T.BufferGeometry(),artPoints=new Float32Array(positions.length);for(let i=0;i<positions.length;i++)artPoints[i]=positions[i]/Math.max(model.size[0],model.size[2])*3.3;geo.setAttribute('artPoint',new T.BufferAttribute(artPoints,3));geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setAttribute('normal',new T.BufferAttribute(normals,3,true));geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.setIndex(new T.BufferAttribute(indices,1));geo.computeBoundingBox();geo.computeBoundingSphere();
    cache.set(model.id,geo);return geo;
  }
  function create(b){
    if(b.role==='bridge')return bridgeCatalog.create(b);
    const model=selectModel(b),group=new T.Group(),source=geometry(model),scale=modelScale(b,model);
    if(!renderCache.has(model.id)){
      const edge=art.silhouette(T,source);source.userData.originalTriangles=model.triangles;
      renderCache.set(model.id,source);edgeCache.set(model.id,edge);
    }
    const mesh=new T.Mesh(renderCache.get(model.id),material);
    mesh.renderOrder=1;mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.shared=true;mesh.userData.importedModel=model.id;group.add(mesh);if(!edgeCache.has(model.id))edgeCache.set(model.id,art.silhouette(T,mesh.geometry));group.add(edgeCache.get(model.id).clone());group.scale.setScalar(scale);
    group.userData={name:b.name,block:b,architecture:category(b),roofHeight:roofHeight(b),modelAsset:model.id,sourcePack:model.category,features:['imported-geometry','original-normals','baked-atlas-palette','shared-indexed-mesh']};
    return group;
  }
  return {create,category,height,roofHeight,cache,modelGroups};
}
return {category,height,roofHeight,createCatalog,modelGroups,palette:art.palette,artStyle:art};
});
