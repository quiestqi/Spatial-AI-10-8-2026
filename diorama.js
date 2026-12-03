/* Diorama art for the 3D town (presentation only; the simulation never reads this file).
   Matches the concept images in docs/: a floating island with a grassy rim and a soil cliff,
   puffy round trees, and an underground drawn as warm soil with straw nests, lamps and boulders.
   Every mesh uses baked colours with one fixed light from the upper left, like a pixel-art illustration. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./art-style.js'));else root.BluehavenDiorama=factory(root.DeliveryArt);})(typeof window==='undefined'?globalThis:window,function(Art){
'use strict';
const C=Object.freeze({grass:'#9edcab',grassDark:'#7cc391',grassLight:'#c6edc8',trunk:'#9a6a45',soil:'#d4a26c',soilDark:'#c18f5c',soilTop:'#b77c4f',deep:'#9b6844',deep2:'#86593a',rockBand:'#a4abb9',rockBand2:'#b8bdc9',root:'#8b5a37',rootLight:'#a56d43',rock:'#a9b4c8',rockLight:'#c6cfdc',straw:'#e8c56f',strawDark:'#d1a94c',strawLight:'#f1d283',lamp:'#ffe49a',lampPost:'#6f5a4a',stone:'#dfe3e7',stone2:'#c9d0d7',found:'#e8d6ba',foundBand:'#cfb895',pipe:'#a3cbe8',flower:'#ffffff',flowerY:'#ffe08a',mushroom:'#ef8b7b',cream:'#fff4e0'});
// One light for everything: tops brightest, faces turned left (+z) next, faces turned right (+x) darker.
function shade(nx,ny,nz){const sx=nx>0?.72:.66,sy=ny>0?1:.5,sz=nz>0?.87:.62;return nx*nx*sx+ny*ny*sy+nz*nz*sz;}
function hash(x,y,k=0){const h=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return h-Math.floor(h);}
function makeBuilder(T){
  // Templates are flattened once; each add() transforms their vertices straight into the output arrays.
  const flat=g=>{const n=g.index?g.toNonIndexed():g;return n.attributes.position.array.slice();};
  const tpl={cube:flat(new T.BoxGeometry(1,1,1)),ico0:flat(new T.IcosahedronGeometry(1,0)),ico1:flat(new T.IcosahedronGeometry(1,1)),cyl:flat(new T.CylinderGeometry(1,1,1,10,1))};
  const m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),p=new T.Vector3(),s=new T.Vector3(),c=new T.Color(),me=m.elements;
  return function Builder(){
    const pos=[],col=[],v=[0,0,0,0,0,0,0,0,0];
    function add(src,color,o={}){
      c.set(color);const scaleOnly=!o.rx&&!o.ry&&!o.rz;
      for(let i=0;i<src.length;i+=9){
        for(let k=0;k<9;k+=3){const x=src[i+k],y=src[i+k+1],z=src[i+k+2];
          v[k]=me[0]*x+me[4]*y+me[8]*z+me[12];v[k+1]=me[1]*x+me[5]*y+me[9]*z+me[13];v[k+2]=me[2]*x+me[6]*y+me[10]*z+me[14];}
        const ux=v[6]-v[3],uy=v[7]-v[4],uz=v[8]-v[5],wx=v[0]-v[3],wy=v[1]-v[4],wz=v[2]-v[5];
        let nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
        let k=o.flatTop&&ny>.5?1:shade(nx,ny,nz);if(o.jitter)k*=1+(hash(Math.floor(i/18),o.seed||1)-.5)*o.jitter;
        for(let j=0;j<9;j++)pos.push(v[j]);for(let j=0;j<3;j++)col.push(c.r*k,c.g*k,c.b*k);
      }
    }
    const at=(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>m.compose(p.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),s.set(sx,sy,sz));
    return {
      box(x,y,z,w,h,dd,color,o={}){at(x,y+h/2,z,w,h,dd,0,o.ry||0,0);add(tpl.cube,color,o);},
      blob(x,y,z,rx,ry,rz,color,detail=1,o={}){at(x,y,z,rx,ry,rz,o.rx||0,o.ry||0,o.rz||0);add(detail?tpl.ico1:tpl.ico0,color,o);},
      cyl(x,y,z,r,h,color,o={}){at(x,o.center?y:y+h/2,z,r,h,r,o.rx||0,o.ry||0,o.rz||0);add(tpl.cyl,color,o);},
      get count(){return pos.length/3;},
      geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeBoundingSphere();return g;}
    };
  };
}
// Instanced or plain meshes with instance colours, shaded by the same fixed light inside the shader.
function shadedMaterial(T,extra={}){
  const mat=new T.MeshBasicMaterial({color:'#ffffff',...extra});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vDioShade;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 dn=normalize(normal);
        vDioShade=dn.x*dn.x*(dn.x>0.?.72:.66)+dn.y*dn.y*(dn.y>0.?1.:.5)+dn.z*dn.z*(dn.z>0.?.87:.62);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vDioShade;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vDioShade;');
  };
  return mat;
}
// A puffy tree crown: overlapping faceted balls, darker underneath, a light cap on top.
function crownGeometry(T){
  const B=makeBuilder(T)(),g=C.grass,dk=C.grassDark,lt=C.grassLight;
  B.blob(0,0,0,.5,.44,.5,dk);B.blob(-.16,.18,.1,.38,.34,.38,g);B.blob(.17,.1,-.15,.33,.3,.33,g);B.blob(.15,.06,.2,.28,.26,.28,g);B.blob(-.03,.34,-.03,.25,.22,.25,lt);
  return B.geometry();
}
function bushGeometry(T){const B=makeBuilder(T)();B.blob(0,0,0,.5,.38,.5,C.grassDark);B.blob(-.12,.12,.08,.36,.28,.36,C.grass);B.blob(.14,.08,-.1,.3,.24,.3,C.grass);return B.geometry();}

/* ---------- surface: grassy rim around the town and the island cliff beneath it ---------- */
function buildIsland(T,{W,H,CX,CZ,edgeHeight,material,rim=1,bottom=-2.3,trees=true,top,isWater=()=>false,waterTop=-.26}){
  const B=makeBuilder(T)(),O=makeBuilder(T)(),wx=x=>x-CX,wz=y=>y-CZ;
  const crown=(x,y,z,r,ry,c)=>{B.blob(x,y,z,r,ry,r,c);O.blob(x,y,z,r,ry,r,'#344f68');};
  const inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
  const cells=[];for(let y=-rim;y<H+rim;y++)for(let x=-rim;x<W+rim;x++)if(!inside(x,y))cells.push([x,y]);
  const edgeTop=(x,y)=>top!=null?top:edgeHeight(Math.max(0,Math.min(W-1,x)),Math.max(0,Math.min(H-1,y)));
  for(const [x,y] of cells){
    const cx=Math.max(0,Math.min(W-1,x)),cy=Math.max(0,Math.min(H-1,y)),wet=isWater(cx,cy);
    const t=wet?waterTop:edgeTop(x,y),X=wx(x),Z=wz(y),bot=bottom-.35*hash(x,y,3);
    const bands=[[bottom+.20,bot,C.deep2],[bottom+.28,bottom+.20,hash(x,y,6)>.5?C.rockBand:C.rockBand2],[t-.25,bottom+.28,C.deep],[t-.16,t-.25,C.soilTop]];
    for(const [tt,bb,c] of bands)if(tt>bb+.001)B.box(X,bb,Z,1,tt-bb,1,c,{jitter:.06,seed:x*31+y});
    if(wet){B.box(X,t-.16,Z,1,.16,1,'#8fdcd6',{flatTop:true});
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;
        if(nx<-rim||ny<-rim||nx>=W+rim||ny>=H+rim){B.box(X+dx*.53,bottom+.4,Z+dy*.53,dx?.06:.8,t-bottom-.5,dy?.06:.8,'#a9e7e2');B.box(X+dx*.57,bottom+.6,Z+dy*.57,dx?.03:.3,t-bottom-.7,dy?.03:.3,'#e3f8f4');continue;}
        if(isWater(Math.max(0,Math.min(W-1,nx)),Math.max(0,Math.min(H-1,ny))))continue;
        for(let k=0;k<3;k++){const off=(k-1)*.33;B.box(X+dx*.45+(dy?off:0),t-.12,Z+dy*.45+(dx?off:0),dx?.1:.32,edgeTop(nx,ny)-t+.14,dy?.1:.32,k%2?C.stone:C.stone2);}}
    } else B.box(X,t-.16,Z,1,.16,1,hash(x,y,9)>.5?C.grass:'#a6e0b1',{flatTop:true});
    const outer=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx<-rim||ny<-rim||nx>=W+rim||ny>=H+rim;});
    for(const [dx,dy] of outer){const FX=X+dx*.5,FZ=Z+dy*.5;
      for(let k=0;k<2;k++){const u=hash(x,y,100+k)-.5,yy=t-.3-hash(x,y,110+k)*(t-bottom-.5);B.box(FX+(dy?u:0),yy,FZ+(dx?u:0),dx?.05:.12,.07,dy?.05:.12,yy<bottom+1.02&&yy>bottom+.75?'#cdd1da':k%2?'#8a5a3a':'#c58f5e');}
      for(let k=0;k<3;k++){const u=hash(x,y,120+k)-.5,L=.06+hash(x,y,130+k)*.2;B.box(FX+(dy?u:0),t-.16-L,FZ+(dx?u:0),dx?.05:.16,L,dy?.05:.16,C.grassDark);}
      if(false){const L=.3+hash(x,y,141)*.8,u=hash(x,y,142)-.5;B.box(FX-dx*.2+(dy?u:0),bot-L,FZ-dy*.2+(dx?u:0),.05,L,.05,C.root);}
      if(false)B.blob(FX-dx*.3,bot-.05,FZ-dy*.3,.22,.18,.22,C.rock,0);
    }
    // planting on the rim: puffy trees, bushes, white and yellow flowers
    if(!trees||wet)continue;
    const r=hash(x,y,11);
    if(r<.33&&trees!=='low'){const s=.95+hash(x,y,12)*.45,ox=(hash(x,y,13)-.5)*.35,oz=(hash(x,y,14)-.5)*.35;
      B.box(X+ox,t,Z+oz,.13*s,.62*s,.13*s,C.trunk);
      crown(X+ox,t+.82*s,Z+oz,.46*s,.4*s,C.grassDark);crown(X+ox-.14*s,t+.98*s,Z+oz+.09*s,.34*s,.31*s,C.grass);crown(X+ox+.15*s,t+.92*s,Z+oz-.13*s,.3*s,.27*s,C.grass);crown(X+ox-.02*s,t+1.14*s,Z+oz-.02*s,.23*s,.2*s,C.grassLight);}
    else if(r<.7)B.blob(X+(hash(x,y,15)-.5)*.5,t+.1,Z+(hash(x,y,16)-.5)*.5,.27,.2,.27,hash(x,y,17)>.5?C.grassDark:C.grass);
    for(let k=0;k<4;k++)if(hash(x,y,20+k)<.45)B.box(X+(hash(x,y,30+k)-.5)*.85,t,Z+(hash(x,y,40+k)-.5)*.85,.07,.05,.07,k===1?C.flowerY:C.flower);
    if(hash(x,y,50)<.08)B.blob(X+(hash(x,y,51)-.5)*.5,t+.06,Z+(hash(x,y,52)-.5)*.5,.18,.13,.16,C.rockLight,0);
  }
  const group=new T.Group();group.add(new T.Mesh(B.geometry(),material));
  if(O.count){const geometry=O.geometry(),mask=new T.Mesh(geometry,Art.silhouetteFill(T,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})));mask.renderOrder=1;const edge=Art.silhouette(T,geometry,{details:true});group.add(mask,edge);}
  group.userData.dispose=()=>group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material!==material&&!o.userData.shared)o.material.dispose();});
  return group;
}

/* ---------- underground: props that sit on the existing cell grid ---------- */
function buildUnderDecor(T,{sim,map,W,H,CX,CZ,underTop,material,blocks=[]}){
  const B=makeBuilder(T)(),wx=x=>x-CX,wz=y=>y-CZ,kind=i=>sim.under[i],idx=(x,y)=>y*W+x;
  // nests: one straw bed per connected nest patch, with a lamp and a bit of stolen food
  const seen=new Set();
  for(const i of sim.nests){if(seen.has(i))continue;const patch=[],stack=[i];seen.add(i);
    while(stack.length){const j=stack.pop();patch.push(j);const x=j%W,y=(j/W)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=idx(x+dx,y+dy);if(x+dx>=0&&y+dy>=0&&x+dx<W&&y+dy<H&&sim.nests.has(k)&&!seen.has(k)){seen.add(k);stack.push(k);}}}
    let sx=0,sy=0;for(const j of patch){sx+=j%W;sy+=(j/W)|0;}const cx=sx/patch.length,cy=sy/patch.length,X=wx(cx),Z=wz(cy),t=underTop(patch[0]);
    const r=Math.min(1.4,.55+Math.sqrt(patch.length)*.32);
    B.blob(X,t+.02,Z,r,.13,r*.9,C.straw);B.blob(X+.08,t+.09,Z-.05,r*.66,.09,r*.6,C.strawLight);
    for(let k=0;k<Math.round(14*r);k++){const a=hash(cx,cy,k)*6.28,rr=r*(.3+hash(cx,cy,k+30)*.65);B.box(X+Math.cos(a)*rr,t+.1,Z+Math.sin(a)*rr,.3,.03,.04,k%2?C.strawDark:C.strawLight,{ry:hash(cx,cy,k+60)*3});}
    const lx=X+r*.85,lz=Z+r*.7;B.box(lx,t,lz,.13,.24,.13,C.lampPost);B.box(lx,t+.24,lz,.11,.15,.11,C.lamp);B.box(lx,t+.39,lz,.15,.04,.15,C.lampPost);
    const fx=X-r*.7,fz=Z-r*.6;B.blob(fx,t+.05,fz,.14,.045,.14,'#e3a35a');B.blob(fx,t+.09,fz,.15,.03,.15,'#8fd19e',0);B.blob(fx,t+.12,fz,.13,.04,.13,'#7b4a2f');B.blob(fx,t+.17,fz,.14,.065,.14,'#efb164');
    B.box(X-r*.75,t,Z+r*.7,.2,.24,.15,'#ef7a6a');for(let k=0;k<4;k++)B.box(X-r*.75-.07+k*.045,t+.24,Z+r*.7,.03,.1,.03,'#ffd66b');
  }
  // boulders on rock cells, stone walls along the canal, soft dirt crumbs on soil
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=idx(x,y),k=kind(i),X=wx(x),Z=wz(y),t=underTop(i);
    if(k==='rock'&&hash(x,y,1)<.55){const n=1+Math.floor(hash(x,y,2)*2.5);for(let j=0;j<n;j++){const r=.2+hash(x,y,50+j)*.2;B.blob(X+(hash(x,y,60+j)-.5)*.6,t+r*.4,Z+(hash(x,y,70+j)-.5)*.6,r,r*.75,r*.9,j%2?C.rock:C.rockLight,0,{ry:hash(x,y,80+j)*3});}}
    if(k==='water')for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H||kind(idx(nx,ny))==='water')continue;
      for(let s=0;s<3;s++){const off=(s-1)*.33;B.box(X+dx*.47+(dy?off:0),t-.05,Z+dy*.47+(dx?off:0),dx?.1:.32,.42,dy?.1:.32,s%2?C.stone:C.stone2,{jitter:.05,seed:x*5+y*9+s});}}
    // crumbly lips: soil clods along every soil edge that drops into a tunnel or nest, and stones where rock meets soil
    if(k==='soil'||k==='rock')for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const nk=kind(idx(nx,ny));
      if(k==='soil'&&(nk==='tunnel'||nk==='nest'))for(let j=0;j<4;j++){const u=hash(x*3+dx,y*3+dy,j)-.5,r=.09+hash(x+dx,y+dy,j+9)*.08,inset=.38+hash(x,y,j+20)*.14;
        B.blob(X+dx*inset+(dy?u*.95:0),t-.02,Z+dy*inset+(dx?u*.95:0),r,r*.7,r,j%2?'#c9955f':'#b9834f',0,{ry:u*5});
        if(j<2)B.blob(X+dx*.58+(dy?u*.8:0),underTop(idx(nx,ny))+.03,Z+dy*.58+(dx?u*.8:0),r*.8,r*.5,r*.8,'#9c6b44',0);}
      if(k==='rock'&&nk==='soil'&&hash(x+dx,y+dy,5)<.6){const u=hash(x*5+dx,y*5+dy,1)-.5,r=.13+hash(x,y,dx+dy+7)*.1;B.blob(X+dx*.5+(dy?u*.8:0),underTop(idx(nx,ny))+r*.35,Z+dy*.5+(dx?u*.8:0),r,r*.75,r*.9,hash(x,y,dx*3+dy)>.5?C.rock:C.rockLight,0,{ry:u*4});}}
    if((k==='soil'||k==='tunnel')&&hash(x,y,3)<.3)B.box(X+(hash(x,y,4)-.5)*.7,t,Z+(hash(x,y,5)-.5)*.7,.08,.04,.08,k==='soil'?'#bf8b57':'#a77249');
    if(k==='tunnel'&&hash(x,y,7)<.06){const o=hash(x,y,8)>.5;B.box(X+(o?0:-.44),t,Z+(o?-.44:0),.07,.3,.07,'#a87b4c');B.box(X+(o?0:.44),t,Z+(o?.44:0),.07,.3,.07,'#a87b4c');B.box(X,t+.28,Z,o?.09:.95,.06,o?.95:.09,'#c99a5e');}
    if(k==='soil'&&hash(x,y,9)<.025){for(let j=0;j<2;j++){const s=.8+j*.3,ox=j*.14;B.cyl(X+ox,t,Z-ox,.03*s,.13*s,C.cream);B.blob(X+ox,t+.14*s,Z-ox,.09*s,.06*s,.09*s,C.mushroom);}}
  }
  // basements of the buildings above: pale slabs the rats have to dig around
  for(const b of blocks){if(b.role==='bridge')continue;const X=wx(b.x+(b.w-1)/2),Z=wz(b.y+(b.d-1)/2),w=b.w-.14,d=b.d-.14;
    let t=0;for(let y=b.y;y<b.y+b.d;y++)for(let x=b.x;x<b.x+b.w;x++)if(x<W&&y<H)t=Math.max(t,underTop(idx(x,y)));
    if(b.role==='restaurant')continue;
    let soil=true;for(let y=b.y;y<b.y+b.d;y++)for(let x=b.x;x<b.x+b.w;x++)if(x<W&&y<H&&kind(idx(x,y))!=='soil')soil=false;if(!soil)continue;
    B.box(X,t,Z,w,.1,d,C.foundBand);B.box(X,t+.1,Z,w,.1,d,C.found,{flatTop:true});B.cyl(X+w/2-.2,t+.2,Z-d/2+.2,.06,.16,C.pipe);}
  return new T.Mesh(B.geometry(),material);
}
return {C,shade,hash,makeBuilder,shadedMaterial,crownGeometry,bushGeometry,buildIsland,buildUnderDecor};
});
