/* Purpose-built, closed-surface concept models. No imported seams or line overlays. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./art-style.js'),require('./pixel-buildings.js'));else root.DeliveryConceptBuildings=factory(root.DeliveryArt,root.BluehavenBuildings);})(typeof window==='undefined'?globalThis:window,function(Art,Legacy){
'use strict';
const hash=s=>Array.from(String(s)).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
function type(b){if(b.role==='bridge')return 'bridge';if(b.role==='restaurant')return 'restaurant';if(b.role==='facility')return 'infrastructure';return ['glass','apartments','civic','warehouse','clock','station'].includes(b.kind)?'apartments':'home';}
function height(b){const t=type(b);return t==='restaurant'?2.65:t==='home'?3.0:t==='infrastructure'?1.85:3.65;}
function roofHeight(b){return height(b)+.12;}
function createCatalog(T){
 const cache=new Map(),bridges=Legacy.createCatalog(T),material=Art.silhouetteFill(T,new T.MeshBasicMaterial({vertexColors:true}));
 function create(b){if(b.role==='bridge')return bridges.create(b);const t=type(b),variant=hash(b.name||b.kind)%3,key=[t,variant,b.w,b.d].join(':');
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
 const item=cache.get(key),isolated=Art.isolateOutline(T,material,item.edge),group=new T.Group(),mesh=new T.Mesh(item.geometry,isolated.material);mesh.userData.shared=true;mesh.renderOrder=1;group.add(mesh,isolated.edge);group.userData={name:b.name,block:b,architecture:category(b),roofHeight:roofHeight(b),modelAsset:'concept-'+t,features:['purpose-built','closed-geometry','external-outline-only']};return group;
 }
 return {create,height,roofHeight,category,cache};
}
const category=b=>type(b)==='home'?'residential':type(b)==='apartments'?'office':type(b);
return {createCatalog,height,roofHeight,category};});
