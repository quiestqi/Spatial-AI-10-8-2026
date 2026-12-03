/* Purpose-built, closed-surface concept models. No imported seams or line overlays. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./art-style.js'),require('./pixel-buildings.js'));else root.DeliveryConceptBuildings=factory(root.DeliveryArt,root.BluehavenBuildings);})(typeof window==='undefined'?globalThis:window,function(Art,Legacy){
'use strict';
const hash=s=>Array.from(String(s)).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
function type(b){if(b.role==='bridge')return 'bridge';if(b.role==='restaurant')return 'restaurant';if(b.role==='facility')return 'infrastructure';return ['glass','apartments','civic','warehouse','clock','station'].includes(b.kind)?'apartments':'home';}
function baseHeight(b){const t=type(b);return t==='restaurant'?2.65:t==='home'?3.0:t==='infrastructure'?1.85:3.65;}
function height(b){return b.realHeightMeters>0?b.realHeightMeters/(b.nycCellSize||4):baseHeight(b);}
function roofHeight(b){return height(b)+(b.sourceGeometry&&b.role==='restaurant'?.9:.12);}
function createCatalog(T){
 const cache=new Map(),bridges=Legacy.createCatalog(T),material=Art.silhouetteFill(T,new T.MeshBasicMaterial({vertexColors:true}));
 function createNYC(b){
  const key='nyc-'+b.bin+'-'+hash(JSON.stringify(b.sourceGeometry))+'-'+height(b)+'-'+b.role;
  if(!cache.has(key)){
   const positions=[],colors=[],depth=height(b),cx=b.x+(b.w-1)/2,cz=b.y+(b.d-1)/2,bounds=b.nycBounds;let marker=null,markerArea=0;
   const point=p=>[(p[0]-bounds.west)/(bounds.east-bounds.west)*32-.5-cx,(bounds.north-p[1])/(bounds.north-bounds.south)*38-.5-cz];
   const rgb=(hex,shade=1)=>new T.Color(hex).multiplyScalar(shade),wall=rgb('#fff1d7'),roof=rgb(b.role==='restaurant'?'#9bd6bd':b.kind==='apartments'?'#b7dce6':'#eeb69b');
   for(const polygon of b.sourceGeometry.coordinates){
    const shape=new T.Shape(),outer=polygon[0].map(point);outer.forEach((p,i)=>i?shape.lineTo(p[0],-p[1]):shape.moveTo(p[0],-p[1]));
    for(const ring of polygon.slice(1)){const hole=new T.Path();ring.map(point).forEach((p,i)=>i?hole.lineTo(p[0],-p[1]):hole.moveTo(p[0],-p[1]));shape.holes.push(hole);}
    if(b.role==='restaurant'){const vertices=outer.map(p=>new T.Vector2(...p)),holes=polygon.slice(1).map(r=>r.map(point).map(p=>new T.Vector2(...p))),triangles=T.ShapeUtils.triangulateShape(vertices,holes),all=[...vertices,...holes.flat()];for(const indices of triangles){const a=all[indices[0]],z=all[indices[1]],c=all[indices[2]],area=Math.abs((z.x-a.x)*(c.y-a.y)-(z.y-a.y)*(c.x-a.x));if(area>markerArea){markerArea=area;marker=[(a.x+z.x+c.x)/3,(a.y+z.y+c.y)/3];}}}
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1});geo.rotateX(-Math.PI/2);const p=geo.attributes.position,n=geo.attributes.normal;
    for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));const top=n.getY(i)>.5,c=(top?roof:wall).clone().multiplyScalar(top?1:n.getX(i)>.5?.88:.96);colors.push(c.r,c.g,c.b);}geo.dispose();
    const area=outer.reduce((s,p,i)=>{const q=outer[(i+1)%outer.length];return s+p[0]*q[1]-q[0]*p[1];},0),floors=Math.max(1,Math.min(12,Math.floor(depth/.72)));
    for(let e=1;e<outer.length;e++){const a=outer[e-1],z=outer[e],dx=z[0]-a[0],dz=z[1]-a[1],length=Math.hypot(dx,dz);if(length<.5)continue;const count=Math.max(1,Math.min(6,Math.floor(length/.65))),sign=area>=0?1:-1,nx=dz/length*sign,nz=-dx/length*sign;
     for(let level=0;level<floors;level++)for(let k=0;k<count;k++){const t=(k+.5)/count,x=a[0]+dx*t+nx*.016,zp=a[1]+dz*t+nz*.016,y=(level+.5)*depth/floors,w=Math.min(.38,length/count*.57),h=Math.min(.33,depth/floors*.48),ux=dx/length*w/2,uz=dz/length*w/2,quad=[[x-ux,y-h/2,zp-uz],[x+ux,y-h/2,zp+uz],[x+ux,y+h/2,zp+uz],[x-ux,y+h/2,zp-uz]],order=sign>0?[0,2,1,0,3,2]:[0,1,2,0,2,3],c=rgb('#91c8df');for(const i of order){positions.push(...quad[i]);colors.push(c.r,c.g,c.b);}}
    }
   }
   if(marker){
    // One rooftop landmark per restaurant, included in its exterior-only silhouette.
    const scale=Math.max(.65,Math.min(1.3,4/(b.nycCellSize||4))),add=(geometry,color,x,y,z)=>{const g=geometry.index?geometry.toNonIndexed():geometry,p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){positions.push(marker[0]+x+p.getX(i)*scale,depth+y+p.getY(i)*scale,marker[1]+z+p.getZ(i)*scale);const c=rgb(color,n.getY(i)>.5?1:.9);colors.push(c.r,c.g,c.b);}g.dispose();if(g!==geometry)geometry.dispose();};
    for(const [r,h,y,c]of [[.46,.16,.1,'#dfaa68'],[.49,.08,.22,'#91c483'],[.46,.10,.30,'#e4a17f'],[.48,.08,.38,'#f1d78a'],[.45,.22,.52,'#f0c27f']])add(new T.CylinderGeometry(r,r,h,12),c,0,y*scale,0);
    for(let k=0;k<5;k++)add(new T.BoxGeometry(.045,.018,.035),'#fff4cb',(k%3-1)*.14*scale,.64*scale,(Math.floor(k/3)-.5)*.16*scale);
   }
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();cache.set(key,{geometry,edge:Art.silhouette(T,geometry,{details:true})});
  }
  const item=cache.get(key),pair=Art.isolateOutline(T,material,item.edge),group=new T.Group(),mesh=new T.Mesh(item.geometry,pair.material);mesh.renderOrder=1;mesh.userData.shared=true;group.add(mesh,pair.edge);group.userData={name:b.name,block:b,architecture:category(b),roofHeight:roofHeight(b),features:['nyc-measured-footprint','flat-ground','external-outline-only',...(b.role==='restaurant'?['rooftop-burger']:[])]};return group;
 }
 function create(b){if(b.role==='bridge')return bridges.create(b);if(b.sourceGeometry&&b.nycBounds)return createNYC(b);const t=type(b),variant=hash(b.name||b.kind)%3,key=[t,variant,b.w,b.d].join(':');
 if(!cache.has(key)){
  const positions=[],normals=[],colors=[],pose=new T.Object3D(),v=new T.Vector3(),n=new T.Vector3();
  function add(geo,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0){pose.position.set(x,y,z);pose.rotation.set(rx,ry,0);pose.scale.set(sx,sy,sz);pose.updateMatrix();const nm=new T.Matrix3().getNormalMatrix(pose.matrix),c=new T.Color(color),p=geo.attributes.position,nn=geo.attributes.normal;
   for(let k=0;k<(geo.index?geo.index.count:p.count);k++){const i=geo.index?geo.index.getX(k):k;v.fromBufferAttribute(p,i).applyMatrix4(pose.matrix);n.fromBufferAttribute(nn,i).applyMatrix3(nm).normalize();const shade=n.y>.5?1:n.x>.5?.87:n.z>.5?.96:.91;positions.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);colors.push(c.r*shade,c.g*shade,c.b*shade);}geo.dispose();}
  const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>add(new T.BoxGeometry(1,1,1),c,x,y,z,w,h,d,rx,ry);
  const W=Math.max(1,b.w-.55),D=Math.max(1,b.d-.55),wall='#fff1d7',trim='#fff9e8',glass='#8fc8df',green='#91cda4',coral=['#efaa90','#a3d3b2','#f0b695'][variant];
  box('#e6d6ba',0,.06,0,W+.15,.12,D+.15);
  function windows(y,count=3){for(let k=0;k<count;k++){const x=(k-(count-1)/2)*W/count;box(glass,x,y,D/2+.013,W/count*.59,.33,.035);box('#d2eaf0',x-.065,y+.075,D/2+.036,.04,.13,.012);const z=(k-(count-1)/2)*D/count;box(glass,W/2+.013,y,z,.035,.33,D/count*.6);}}
  function planter(x,y,z){box('#d9bb91',x,y,z,.4,.11,.26);for(let k=0;k<3;k++)box(k%2?green:'#b5dda9',x+(k-1)*.12,y+.13,z,.16,.2,.20);}
  function gable(base){const pitch=.55;
   const x=W*.56,z=D*.56,Y=base;const verts=[-x,Y,-z,x,Y,-z,0,Y+pitch,-z,-x,Y,z,x,Y,z,0,Y+pitch,z],idx=[0,2,1,3,4,5,0,3,5,0,5,2,2,5,4,2,4,1,0,1,4,0,4,3],geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();add(geo,coral,0,0,0);box(trim,0,Y-.035,0,W+ .28,.09,D+.24);
   box('#f8e6c8',W*.25,Y+pitch*.7,-D*.24,.24,.48,.25);box(coral,W*.25,Y+pitch*.7+.25,-D*.24,.29,.07,.3);
  }
  if(t==='home'){
   box(wall,0,1.04,0,W,1.96,D);windows(.72);windows(1.48);gable(2.0);
   for(const x of [-W*.27,W*.27]){box(trim,x,1.12,D*.55,W*.43,.09,.40);box('#9ed5c8',x,1.28,D*.66,W*.42,.25,.045);planter(x,1.18,D*.62);}
   box('#dab98b',0,.43,D/2+.035,.43,.74,.05);box('#f7db94',.13,.47,D/2+.068,.03,.06,.03);
  }else if(t==='apartments'){
   const floors=5;box(wall,0,1.75,0,W,3.35,D);
   for(let j=0;j<floors;j++){const y=.54+j*.61;windows(y);box(trim,0,y+.28,0,W+.18,.105,D+.18);}
   box(['#8ec6df','#a4d6b8','#f0b6a2'][variant],0,3.48,0,W+.08,.12,D+.08);box(trim,0,3.57,0,W+.25,.11,D+.25);box('#a1c6cf',-.2,3.66,-.18,W*.45,.17,D*.40);
   for(let j=1;j<4;j+=2)planter(-W*.27,j*.61+.28,D*.56);
   box('#8cb8cf',0,.44,D*.51,.53,.69,.04);
  }else if(t==='restaurant'){
   box(wall,0,.85,0,W,1.58,D);for(let k=0;k<3;k++){box(glass,(k-1)*W*.29,.70,D/2+.025,W*.26,.87,.04);box(glass,W/2+.025,.70,(k-1)*D*.29,.04,.87,D*.26);}
   box(trim,0,1.6,0,W+.22,.15,D+.22);box(green,0,1.72,0,W+.08,.12,D+.08);
   for(let k=0;k<6;k++)box(k%2?trim:'#9bd6bd',(k-2.5)*(W+.24)/6,1.3,D*.58,(W+.24)/6,.11,.57,-.15);
   planter(-W*.32,1.86,-D*.27);planter(W*.32,1.86,-D*.27);
   // Large, readable rooftop food landmark; closed low-poly slabs, no wireframe seams.
   for(const [r,h,y,c]of [[.46,.16,1.92,'#dfaa68'],[.49,.08,2.04,'#91c483'],[.46,.10,2.12,'#e4a17f'],[.48,.08,2.20,'#f1d78a'],[.45,.22,2.34,'#f0c27f']])add(new T.CylinderGeometry(r,r,h,12),c,0,y,0);
   for(let k=0;k<5;k++)box('#fff4cb',(k%3-1)*.14,2.46,(Math.floor(k/3)-.5)*.16,.045,.018,.035);
  }else{
   box(wall,0,.7,0,W,1.25,D);windows(.75);box(green,0,1.40,0,W+.2,.14,D+.2);box(trim,0,1.30,0,W+.24,.09,D+.24);box('#badbbe',0,1.53,0,W*.5,.15,D*.45);planter(-W*.27,.18,D*.58);planter(W*.27,.18,D*.58);box('#a0c6d6',0,.45,D*.51,.47,.7,.035);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeBoundingBox();geometry.computeBoundingSphere();cache.set(key,{geometry,edge:Art.silhouette(T,geometry,{details:true})});
 }
 const item=cache.get(key),isolated=Art.isolateOutline(T,material,item.edge),group=new T.Group(),mesh=new T.Mesh(item.geometry,isolated.material);mesh.userData.shared=true;mesh.renderOrder=1;group.add(mesh,isolated.edge);if(b.realHeightMeters>0)group.scale.y=(b.realHeightMeters/(b.nycCellSize||4))/(baseHeight(b)+.12);group.userData={name:b.name,block:b,architecture:category(b),roofHeight:roofHeight(b),modelAsset:'concept-'+t,features:['purpose-built','closed-geometry','external-outline-only']};return group;
 }
 function createParcels(map){
  const group=new T.Group();group.name='nyc-original-parcel-boundaries';if(!map.nyc)return group;
  const bounds=map.nyc.bounds,toPoint=p=>new T.Vector2((p[0]-bounds.west)/(bounds.east-bounds.west)*map.w-map.w/2,-((bounds.north-p[1])/(bounds.north-bounds.south)*map.h-map.h/2));
  for(const lot of map.nyc.selectedLots){
   if(!lot.geometry)continue;const polygons=lot.geometry.type==='Polygon'?[lot.geometry.coordinates]:lot.geometry.coordinates;
   const color=lot.status==='rat'?'#dc72a1':'#9ad3aa';
   for(const polygon of polygons){
    const shape=new T.Shape(polygon[0].map(toPoint));for(const ring of polygon.slice(1))shape.holes.push(new T.Path(ring.map(toPoint)));
    const geometry=new T.ShapeGeometry(shape);geometry.rotateX(-Math.PI/2);const fill=new T.Mesh(geometry,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.48,depthWrite:false}));fill.position.y=.035;fill.renderOrder=0;fill.userData={bbl:lot.bbl,sourceGeometry:lot.geometry};group.add(fill);
    for(const ring of polygon){const points=ring.map(p=>{const q=toPoint(p);return new T.Vector3(q.x,.045,-q.y);}),edge=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:'#244c35'}));edge.userData.bbl=lot.bbl;group.add(edge);}
   }
  }return group;
 }
 return {create,createParcels,height,roofHeight,category,cache};
}
const category=b=>type(b)==='home'?'residential':type(b)==='apartments'?'office':type(b);
return {createCatalog,height,roofHeight,category};});
