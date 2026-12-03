(()=>{
'use strict';const host=document.getElementById('map');
if(!window.THREE){window.show3DError('The 3D engine could not load. Check your connection and reload.');return}
try{
const T=THREE,scene=new T.Scene();scene.background=new T.Color('#ffffff');const camera=new T.OrthographicCamera(-30,30,30,-30,.5,400);camera.top=30;camera.bottom=-30;camera.left=-30;camera.right=30;const renderer=new T.WebGLRenderer({antialias:true,stencil:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;host.replaceChildren(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();window.show3DError('The browser interrupted 3D rendering. Close extra 3D tabs and reload the simulation.');});renderer.domElement.addEventListener('webglcontextrestored',()=>location.reload());
scene.add(new T.HemisphereLight(0xffffff,0xb5c2da,1.9));const sun=new T.DirectionalLight(0xffffff,2.1);sun.position.set(-30,60,25);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32});sun.shadow.bias=-.001;scene.add(sun);
const city=new T.Group();scene.add(city);const tiles=[],buildings=[],sites=[],route=new T.Group();city.add(route);let sim=window.citySimulation,snapshot=sim.snapshot(),angle=Math.PI/4,zoom=.88,drag=null,target=new T.Vector3(0,0,0),lastPos=null;
const W=sim.W,H=sim.H,CX=(W-1)/2,CZ=(H-1)/2;let follow=false;const material=c=>new T.MeshStandardMaterial({color:c,roughness:.82});const materials={road:material('#e1e7f1'),unknown:material('#f2f4f9'),grass:material('#d3dced'),base:material('#bccce5'),robot:material('#f8fafc'),dark:material('#1d4d90'),white:material('#ffffff'),glass:material('#2c5a99')};
function box(parent,w,h,d,x,y,z,mat){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function label(parent,text,x,y,z,color='#24477a'){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(4,4,248,88,18);ctx.fill();ctx.fillStyle=color;ctx.font='500 30px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,49);const m=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthTest:false}));m.position.set(x,y,z);m.scale.set(1.65,.62,1);parent.add(m);return m}

function placeLabel(parent, text, x, y, z) {
 const canvas = document.createElement('canvas');
 canvas.width = 512;
 canvas.height = 112;
 window.BluehavenLabUI.paintPlaceLabel(canvas, text, '500 42px sans-serif');
 const texture = new T.CanvasTexture(canvas);
 texture.colorSpace = T.SRGBColorSpace;
 const sprite = new T.Sprite(new T.SpriteMaterial({map: texture, depthTest: false}));
 sprite.position.set(x, y, z);
 sprite.scale.set(2.96, 2.96 * canvas.height / canvas.width, 1);
 sprite.userData.placeSize = { font: 42, height: sprite.scale.y };
 parent.add(sprite);
 return sprite;
}

const edgeMaterial=new T.LineBasicMaterial({color:'#5c77a4',transparent:true,opacity:.7});
function outlinedBox(parent,w,h,d,x,y,z,mat=materials.white){const mesh=box(parent,w,h,d,x,y,z,mat);const edges=new T.LineSegments(new T.EdgesGeometry(mesh.geometry),edgeMaterial);mesh.add(edges);return mesh}
function cylinder(parent,r,h,x,y,z,mat=materials.white){const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,12),mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
outlinedBox(city,W+.8,.35,H+.8,0,-.24,0,materials.white);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const tile=box(city,.995,.06,.995,x-CX,-.04,y-CZ,sim.world[y][x]==='road'?materials.road:materials.grass);tile.userData.cell={x,y};tiles.push(tile)}
// A continuous pedestrian spine, plazas and lawn panels, rather than city streets.
outlinedBox(city,W,.025,.8,0,.001,21-CZ,materials.white);
for(const x of [-2.2,2.2])outlinedBox(city,3.6,.03,4.6,x,.005,24.5-CZ,materials.grass);
placeLabel(city,'CENTRAL SQUARE',-8,.22,21-CZ).userData.workshopOnly = true;
// Each footprint becomes a distinct town building or a row of smaller homes.
const roofMat=material('#b8c9e3'),stoneMat=material('#f5f7fc');
function pitchedRoof(parent,w,d,y,x=0,z=0){const shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(0,w*.28);shape.lineTo(w/2,0);shape.closePath();const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false});geo.translate(x,y,z-d/2);const mesh=new T.Mesh(geo,roofMat);mesh.castShadow=true;mesh.add(new T.LineSegments(new T.EdgesGeometry(geo),edgeMaterial));parent.add(mesh)}
function windows(parent,w,d,h,front=true){for(let floor=0;floor<Math.floor(h/.6);floor++){const yy=.4+floor*.58;for(let i=0;i<Math.floor(w/.55);i++){const xx=-w/2+.3+i*.55;outlinedBox(parent,.25,.31,.025,xx,yy,front?d/2+.02:-d/2-.02,materials.glass)}for(let i=0;i<Math.floor(d/.65);i++)outlinedBox(parent,.025,.31,.26,w/2+.02,yy,-d/2+.34+i*.65,materials.glass)}}
function clock(parent,y,z){const face=new T.Mesh(new T.CircleGeometry(.34,24),materials.white);face.position.set(0,y,z);parent.add(face);box(parent,.035,.22,.02,0,y+.07,z+.02,materials.dark);box(parent,.2,.035,.02,.075,y,z+.02,materials.dark);const border=new T.Mesh(new T.TorusGeometry(.35,.02,4,24),materials.dark);border.position.copy(face.position);parent.add(border)}
const town=sim.campusBlocks;
for(const b of town){const g=new T.Group();g.position.set(b.x+(b.w-1)/2-CX,0,b.y+(b.d-1)/2-CZ);city.add(g);g.userData.name=b.name;g.userData.cells=[];for(let y=b.y;y<b.y+b.d;y++)for(let x=b.x;x<b.x+b.w;x++)g.userData.cells.push(x+','+y);buildings.push(g);const w=b.w-.32,d=b.d-.32,h=b.height||2;
if(b.kind==='rowhouse'){
const count=3,unit=w/count;for(let i=0;i<count;i++){const home=new T.Group();home.position.x=-w/2+unit*(i+.5);g.add(home);const hh=h+(i%2)*.35;outlinedBox(home,unit-.08,hh,d,0,hh/2,0,i%2?stoneMat:materials.white);windows(home,unit-.08,d,hh);pitchedRoof(home,unit+.04,d+.14,hh);outlinedBox(home,.26,.55,.04,0,.28,d/2+.025,materials.dark);outlinedBox(home,.14,.3,.14,unit*.23,hh+unit*.22,0,materials.white);outlinedBox(home,unit-.1,.12,.33,0,.1,d/2+.17,stoneMat)}
}else if(b.kind==='church'){
outlinedBox(g,w,h,d,0,h/2,0);pitchedRoof(g,w+.15,d+.2,h);outlinedBox(g,.85,h+1.2,.9,0,(h+1.2)/2,d/2-.32);pitchedRoof(g,1.1,1.1,h+1.2,0,d/2-.32);box(g,.04,.48,.04,0,h+1.7,d/2-.32,materials.dark);box(g,.28,.04,.04,0,h+1.79,d/2-.32,materials.dark);windows(g,w,d,h);outlinedBox(g,.45,.9,.03,0,.45,d/2+.15,materials.dark);
}else if(b.kind==='clock'){
outlinedBox(g,w,h,d,0,h/2,0);windows(g,w,d,h);outlinedBox(g,1.25,h+2.6,1.25,0,(h+2.6)/2,0);clock(g,h+1.8,.646);clock(g,h+1.8,-.646);pitchedRoof(g,1.5,1.5,h+2.6);for(let i=0;i<6;i++)cylinder(g,.08,.9,-w*.38+i*w*.15,.6,d/2+.2);outlinedBox(g,w+.1,.16,.5,0,1.13,d/2+.15);
}else if(b.kind==='glass'){
outlinedBox(g,w,h,d,0,h/2,0,materials.glass);for(let i=0;i<=Math.floor(w/.45);i++)box(g,.035,h+.05,d+.04,-w/2+i*.45,h/2,0,materials.white);for(let i=0;i<=Math.floor(h/.55);i++)outlinedBox(g,w+.08,.06,d+.08,0,i*.55,0,materials.white);outlinedBox(g,w+.15,.16,d+.15,0,h+.03,0,roofMat);outlinedBox(g,1.1,.4,.8,w*.18,h+.25,0,stoneMat);
}else if(b.kind==='shop'||b.kind==='market'){
outlinedBox(g,w,h,d,0,h/2,0);pitchedRoof(g,w+.1,d+.1,h);const count=3;for(let i=0;i<count;i++){const xx=-w/2+(i+.5)*w/count;outlinedBox(g,w/count-.2,.7,.025,xx,.53,d/2+.025,materials.glass);const canopy=outlinedBox(g,w/count-.07,.07,.65,xx,1.0,d/2+.24,i%2?roofMat:materials.dark);canopy.rotation.x=-.13;for(let j=0;j<3;j++)box(g,.11,.078,.65,xx-w/count*.28+j*.26,1.04,d/2+.24,materials.white);placeLabel(g,['BAKERY','CAFE','DELI'][i],xx,1.43,d/2+.04)}windows(g,w,d,h,false);outlinedBox(g,.3,.5,.3,-w/2+.3,h+.32,-d*.2,stoneMat);
}else if(b.kind==='station'){
outlinedBox(g,w,h,d,0,h/2,0);windows(g,w,d,h);pitchedRoof(g,w+.18,d+.2,h);outlinedBox(g,w+.35,.11,.8,0,1.2,d/2+.25,materials.dark);for(const x of [-w*.42,w*.42])cylinder(g,.045,1.2,x,.6,d/2+.45);clock(g,h*.75,d/2+.02);
}else if(b.kind==='warehouse'){
outlinedBox(g,w,h,d,0,h/2,0,stoneMat);pitchedRoof(g,w+.1,d+.1,h);for(let i=0;i<3;i++)outlinedBox(g,.65,.9,.03,-w/2+.65+i*.9,.5,d/2+.025,roofMat);for(let i=0;i<4;i++)box(g,.025,.8,.04,-w/2+.4+i*.85,.6,d/2+.05,materials.dark);outlinedBox(g,.8,h+1.2,.8,w*.35,(h+1.2)/2,-d*.25,materials.white);
}else if(b.kind==='civic'){
outlinedBox(g,w,h,d,0,h/2,0);windows(g,w,d,h,false);outlinedBox(g,w+.15,.12,d+.15,0,h+.04,0,roofMat);for(let i=0;i<8;i++)cylinder(g,.085,h*.72,-w*.4+i*w*.115,h*.4,d/2+.18);outlinedBox(g,w,.17,.54,0,h*.83,d/2+.16);pitchedRoof(g,w*.7,d*.6,h+.14);for(let i=0;i<3;i++)outlinedBox(g,w*.85,.05,.19,0,.08-i*.015,d/2+.42+i*.16);
}else{
outlinedBox(g,w,h,d,0,h/2,0);windows(g,w,d,h);outlinedBox(g,w+.1,.13,d+.1,0,h+.03,0,roofMat);for(const x of [-w*.27,w*.27])for(const y of [.8,1.8])if(y<h){outlinedBox(g,.7,.07,.38,x,y,d/2+.12);box(g,.7,.17,.025,x,y+.13,d/2+.31,materials.dark)}outlinedBox(g,w*.6,.5,d*.6,0,h+.28,0,stoneMat);outlinedBox(g,.3,.6,.03,0,.31,d/2+.03,materials.dark);
}
placeLabel(g,b.name.toUpperCase(),0,h+(b.kind==='clock'?3.25:b.kind==='church'?2.1:1),0).userData.buildingName=true;
}

// White lollipop trees, benches and blue linework keep the architectural model restrained.
const decor = new T.Group();
city.add(decor);
const legacyTrees = [], riverDecor = [];
function addLegacyTree(parent, x, z, radius, stemHeight, crownY, crownScale) {
 const trunk = cylinder(parent, radius < .2 ? .035 : .05, stemHeight, x, stemHeight / 2, z, materials.dark);
 const crown = new T.Mesh(new T.SphereGeometry(radius, 10, 8), materials.white);
 crown.scale.y = crownScale;
 crown.position.set(x, crownY, z);
 crown.castShadow = true;
 parent.add(crown);
 legacyTrees.push(trunk, crown);
 return crown;
}
for (const x of [-14.5, -9, -3.5, 3.5, 9.5, 15]) for (const z of [-12.5, -7.5, -2, 3, 8.5, 13.5, 18]) {
 const crown = addLegacyTree(decor, x, z, .19, .37, .52, 1.5);
 crown.add(new T.LineSegments(new T.EdgesGeometry(crown.geometry, 25), edgeMaterial));
}
for (const x of [-4, 4]) for (const z of [21 - CZ, 27 - CZ]) {
 const bench = new T.Group();
 bench.position.set(x, 0, z);
 outlinedBox(bench, .52, .075, .16, 0, .18, 0, materials.white);
 for (const dx of [-.19, .19]) box(bench, .035, .17, .13, dx, .08, 0, materials.dark);
 city.add(bench);
 riverDecor.push(bench);
}
// Keep the fountain on the lawn beside the crossing, clear of the bridge stairs.
const fountain = new T.Group();
fountain.position.set(18.5 - CX, 0, 17.5 - CZ);
city.add(fountain);
riverDecor.push(fountain);

function fountainBowl(profile) {
 const geometry = new T.LatheGeometry(profile.map(([radius, height]) => new T.Vector2(radius, height)), 48);
 const bowl = new T.Mesh(geometry, materials.white);
 bowl.receiveShadow = true;
 fountain.add(bowl);
}
fountainBowl([[0, .02], [.67, .02], [.74, .055], [.8, .13], [.8, .21], [.77, .25], [.72, .25], [.69, .21], [.67, .12], [0, .12]]);
fountainBowl([[0, .14], [.19, .14], [.19, .2], [.11, .23], [.09, .39], [.15, .44], [.24, .47], [.32, .51], [.32, .55], [.29, .57], [.25, .57], [.22, .53], [0, .49]]);
const fountainWater = material('#9bbfea');
for (const [radius, y] of [[.68, .17], [.24, .534]]) {
 const pool = new T.Mesh(new T.CircleGeometry(radius, 48), fountainWater);
 pool.rotation.x = -Math.PI / 2;
 pool.position.y = y;
 fountain.add(pool);
}
cylinder(fountain, .055, .085, 0, .567, 0, materials.glass);

const jetCount = 6, dropsPerJet = 5;
const spray = new T.InstancedMesh(
 new T.SphereGeometry(.034, 8, 6),
 new T.MeshBasicMaterial({color: '#6196dc'}),
 jetCount * dropsPerJet,
);
spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
spray.frustumCulled = false;
fountain.add(spray);
const drop = new T.Object3D();
function animateFountain(now) {
 for (let jet = 0; jet < jetCount; jet++) {
  const angle = jet * Math.PI * 2 / jetCount;
  for (let i = 0; i < dropsPerJet; i++) {
   const t = (now / 980 + i / dropsPerJet + jet * .07) % 1;
   const radius = .045 + .59 * t;
   const height = .605 + 1.59 * t - 2.02 * t * t;
   drop.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
   drop.scale.setScalar(.72 + .28 * Math.sin(Math.PI * t));
   drop.updateMatrix();
   spray.setMatrixAt(jet * dropsPerJet + i, drop.matrix);
  }
 }
 spray.instanceMatrix.needsUpdate = true;
}
// A curved arm and a shaded warm diffuser keep the street lamps legible at model scale.
const lampMetal = material('#637c9c');
const lampArm = new T.TubeGeometry(new T.CatmullRomCurve3([
 new T.Vector3(0, .04, 0), new T.Vector3(0, .5, 0), new T.Vector3(0, .76, 0),
 new T.Vector3(.07, .9, 0), new T.Vector3(.21, .91, 0), new T.Vector3(.28, .84, 0),
]), 18, .026, 8, false);
const lampBase = new T.CylinderGeometry(.045, .078, .07, 12);
const lampShade = new T.CylinderGeometry(.043, .1, .065, 16);
const lampDiffuser = new T.SphereGeometry(1, 12, 8);
const warmBulb = new T.MeshBasicMaterial({color: '#ffe7b3'});
for (let x = 1; x < W; x += 5) for (const y of [5.5, 16, 21, 32]) {
 if (y === 21 && window.BluehavenLab.TOWN.bridges.includes(x)) continue;
 const lamp = new T.Group();
 lamp.position.set(x - CX, 0, y - CZ);
 if (y === 5.5 || y === 32) lamp.rotation.y = Math.PI;
 const stem = new T.Mesh(lampArm, lampMetal);
 const base = new T.Mesh(lampBase, lampMetal);
 const shade = new T.Mesh(lampShade, lampMetal);
 const bulb = new T.Mesh(lampDiffuser, warmBulb);
 base.position.y = .035;
 shade.position.set(.28, .825, 0);
 bulb.position.set(.28, .769, 0);
 bulb.scale.set(.091, .049, .091);
 lamp.add(stem, base, shade, bulb);
 city.add(lamp);
 riverDecor.push(lamp);
}
for (const x of [-4.1, 4.1]) for (let z = 4; z < 9; z += 1.5) addLegacyTree(city, x, z, .38, .65, 1, 1.25);
for(const p of sim.places){const g=new T.Group();g.position.set(p.x-CX,0,p.y-CZ);city.add(g);g.userData=p;sites.push(g);if(p.type==='restaurant'){outlinedBox(g,.34,.38,.27,0,.21,0,materials.white);outlinedBox(g,.4,.05,.32,0,.43,0,materials.dark);placeLabel(g,p.id.toUpperCase(),0,.86,0)}else if(p.type==='customer'){cylinder(g,.1,.08,0,.06,0,materials.dark);const head=new T.Mesh(new T.SphereGeometry(.085,8,6),materials.white);head.position.y=.59;g.add(head);cylinder(g,.08,.33,0,.33,0,materials.white);placeLabel(g,p.id.toUpperCase(),0,.89,0);box(g,.10,.07,.04,0,.59,.09,materials.dark)}else{outlinedBox(g,.48,.04,.65,0,.04,0,materials.dark);outlinedBox(g,.28,.5,.18,0,.31,.18,materials.white);box(g,.18,.17,.021,0,.35,.077,materials.glass);placeLabel(g,p.id.toUpperCase(),0,.9,0)}}
// Rounded golden shells over articulated joints give the delivery dog a softer silhouette.
const bot = new T.Group();
city.add(bot);
bot.scale.setScalar(1.6);
const dogShape = new T.SphereGeometry(1, 20, 12);
const dogFinish = color => new T.MeshPhysicalMaterial({
 color, roughness: .53, clearcoat: .32, clearcoatRoughness: .52,
});
const honey = dogFinish('#d69b48'), golden = dogFinish('#e7b76a'), ears = dogFinish('#ae732e');
const cream = dogFinish('#f5d9a7'), joints = dogFinish('#363337'), rubber = dogFinish('#28282b');
const sensor = new T.MeshBasicMaterial({color: '#bde7ff'});
function dogForm(parent, finish, x, y, z, sx, sy, sz) {
 const mesh = new T.Mesh(dogShape, finish);
 mesh.position.set(x, y, z);
 mesh.scale.set(sx, sy, sz);
 mesh.castShadow = true;
 mesh.receiveShadow = true;
 parent.add(mesh);
 return mesh;
}

dogForm(bot, honey, 0, .625, .04, .264, .182, .428);
dogForm(bot, golden, 0, .64, -.253, .255, .219, .26);
dogForm(bot, cream, 0, .574, -.367, .199, .155, .17);
dogForm(bot, golden, 0, .757, -.365, .175, .205, .188).rotation.x = -.34;
dogForm(bot, golden, 0, .921, -.493, .207, .205, .209);
dogForm(bot, cream, 0, .836, -.661, .147, .102, .14);
dogForm(bot, rubber, 0, .866, -.792, .064, .042, .042);
for (const side of [-1, 1]) {
 const ear = dogForm(bot, ears, side * .174, .867, -.485, .075, .158, .084);
 ear.rotation.z = side * .19;
 dogForm(bot, joints, side * .117, .952, -.658, .029, .037, .023);
 dogForm(bot, sensor, side * .116, .964, -.678, .009, .011, .005);
}
const tail = dogForm(bot, honey, 0, .767, .419, .052, .139, .052);
tail.rotation.x = .48;

const legs = [];
for (const x of [-.226, .226]) for (const z of [-.274, .287]) {
 const leg = new T.Group();
 leg.userData.dogLeg = true;
 leg.position.set(x, .552, z);
 bot.add(leg);
 legs.push(leg);
 const knee = z < 0 ? -.031 : .048;
 dogForm(leg, honey, 0, -.108, knee * .45, .102, .179, .113).rotation.x = -knee * 4;
 dogForm(leg, joints, 0, -.251, knee, .076, .072, .074);
 dogForm(leg, golden, 0, -.359, knee * .67, .074, .123, .078).rotation.x = knee * 3;
 dogForm(leg, rubber, 0, -.493, knee * .35 - .02, .091, .057, .104);
}

const parcel = new T.Group();
parcel.userData.dogParcel = true;
parcel.position.set(0, .889, .08);
const parcelOutline = new T.Shape();
parcelOutline.moveTo(-.133, -.065);
parcelOutline.lineTo(.133, -.065);
parcelOutline.lineTo(.133, .065);
parcelOutline.lineTo(-.133, .065);
parcelOutline.closePath();
const parcelGeometry = new T.ExtrudeGeometry(parcelOutline, {
 depth: .23, bevelEnabled: true, bevelSize: .032, bevelThickness: .034, bevelSegments: 3,
});
parcelGeometry.translate(0, 0, -.115);
const parcelShell = new T.Mesh(parcelGeometry, dogFinish('#ba7838'));
parcelShell.castShadow = true;
parcel.add(parcelShell);
dogForm(parcel, cream, 0, .098, 0, .027, .013, .142);
bot.add(parcel);
const robotName = label(bot, 'D01', 0, 1.65, 0, '#174b94');

// A large street rat, built from smooth shapes so its ears, whiskers and tail read at town scale.
const rat=new T.Group();city.add(rat);
const fur=material('#776b83'),pink=material('#e6a7bd'),ink=material('#27314b');
function ellipsoid(parent,rx,ry,rz,x,y,z,mat){const m=new T.Mesh(new T.SphereGeometry(1,16,12),mat);m.scale.set(rx,ry,rz);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
ellipsoid(rat,.42,.32,.68,0,.39,0,fur);
ellipsoid(rat,.29,.26,.34,0,.46,-.57,fur);
ellipsoid(rat,.14,.12,.25,0,.4,-.84,pink);
for(const x of [-.24,.24]){ellipsoid(rat,.18,.2,.085,x,.75,-.49,fur);ellipsoid(rat,.12,.14,.045,x,.76,-.55,pink);ellipsoid(rat,.047,.055,.045,x*.85,.53,-.78,ink);ellipsoid(rat,.018,.02,.018,x*.85-.015,.55,-.816,materials.white)}
ellipsoid(rat,.085,.07,.065,0,.42,-1.04,pink);
const ratPaws=[];for(const x of [-.29,.29])for(const z of [-.36,.37])ratPaws.push(ellipsoid(rat,.12,.075,.18,x,.09,z,pink));
const ratTail=new T.Group();rat.add(ratTail);const tailCurve=new T.CatmullRomCurve3([new T.Vector3(0,.24,.48),new T.Vector3(.12,.18,1),new T.Vector3(.4,.12,1.42),new T.Vector3(.75,.1,1.62)]);ratTail.add(new T.Mesh(new T.TubeGeometry(tailCurve,20,.045,6,false),pink));
for(const side of [-1,1])for(const offset of [-.09,.02,.12]){const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(side*.08,.42,-.91),new T.Vector3(side*.5,.45+offset,-.97+offset)]);rat.add(new T.Line(geo,new T.LineBasicMaterial({color:'#a2a7b6'})))}
// A defined brim and a tall, scalloped crown read as a toque at town scale.
const hatWhite = new T.MeshLambertMaterial({ color: '#fffdf8', emissive: '#ffffff', emissiveIntensity: .19 });
const hatBand = new T.MeshLambertMaterial({ color: '#b4c1d5' });
const toque = new T.Group();
toque.position.set(0, .67, -.565);
toque.scale.set(1.25, 1.12, 1.25);
cylinder(toque, .164, .037, 0, .056, 0, hatBand);
cylinder(toque, .156, .057, 0, .09, 0, hatWhite);
cylinder(toque, .128, .152, 0, .168, 0, hatWhite);
ellipsoid(toque, .127, .131, .116, 0, .303, -.005, hatWhite);
for (const x of [-.106, .106]) ellipsoid(toque, .097, .106, .103, x, .268, 0, hatWhite);
rat.add(toque);
const ratName=label(rat,'BIG RAT',0,1.43,0,'#785575');
const pedestrians=new Map();const coats=['#6688b2','#c5839b','#639f9b','#9b8abd'];
for(const [i,p] of snapshot.pedestrians.entries()){const person=new T.Group();city.add(person);person.position.set(p.x-CX,0,p.y-CZ);cylinder(person,.16,.52,0,.65,0,material(coats[i]));ellipsoid(person,.17,.2,.17,0,1.08,0,material('#ecc4a9'));ellipsoid(person,.18,.1,.18,0,1.22,.025,ink);const feet=[];for(const side of [-1,1]){feet.push(box(person,.105,.36,.14,side*.1,.22,0,materials.dark));box(person,.09,.44,.1,side*.23,.65,0,material(coats[i]))}pedestrians.set(p.id,{group:person,feet})}
const pixelActors = window.BluehavenPixels;
const dogPixels = pixelActors.attach(T, bot, 'dog');
const ratPixels = pixelActors.attach(T, rat, 'rat');
for (const [variant, person] of [...pedestrians.values()].entries()) {
 person.pixels = pixelActors.attach(T, person.group, 'person', variant % 4);
}
// One billboard above D01: warning, greeting, or battery progress, with charging taking priority.
const reactionCanvas=document.createElement('canvas');reactionCanvas.width=512;reactionCanvas.height=160;
const reactionContext=reactionCanvas.getContext('2d'),reactionTexture=new T.CanvasTexture(reactionCanvas);
const reaction=new T.Sprite(new T.SpriteMaterial({map:reactionTexture,depthTest:false}));reaction.scale.set(3.8,1.18,1);reaction.renderOrder=12;city.add(reaction);let reactionKey='',warningUntil=0,activeJump=null,lastJumpId=null,lifeGeneration=-1;
function drawReaction(kind,energy){const key=kind+':'+(kind==='charging'?Math.round(energy):'');if(key===reactionKey)return;reactionKey=key;const ctx=reactionContext;ctx.clearRect(0,0,512,160);reaction.visible=!!kind;if(!kind){reactionTexture.needsUpdate=true;return}
ctx.fillStyle=kind==='warning'?'#fff3d5':kind==='love'?'#fff0f5':'#edf9f3';ctx.strokeStyle=kind==='warning'?'#ecb447':kind==='love'?'#eba1bb':'#83c7a5';ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(5,5,502,145,32);ctx.fill();ctx.stroke();ctx.textAlign='center';ctx.textBaseline='middle';
if(kind==='warning'){ctx.fillStyle='#d26b13';ctx.font='bold 116px sans-serif';ctx.fillText('!',256,82)}
else if(kind==='love'){ctx.fillStyle='#df638f';ctx.font='86px sans-serif';ctx.fillText('♥  ♥  ♥',256,84)}
else{ctx.fillStyle='#317854';ctx.font='bold 34px sans-serif';ctx.fillText('CHARGING  '+Math.round(energy)+'%',256,49);ctx.fillStyle='#d4e8dc';ctx.beginPath();ctx.roundRect(47,87,418,31,12);ctx.fill();const width=418*Math.max(0,Math.min(100,energy))/100;if(width){ctx.fillStyle='#42ae79';ctx.beginPath();ctx.roundRect(47,87,width,31,Math.min(12,width/2));ctx.fill()}}reactionTexture.needsUpdate=true;}
function syncLife(){if(snapshot.generation!==lifeGeneration){activeJump=null;lastJumpId=null;warningUntil=0;workshopReset();rat.position.set(snapshot.rat.x-CX,0,snapshot.rat.y-CZ);for(const p of snapshot.pedestrians)pedestrians.get(p.id).group.position.set(p.x-CX,0,p.y-CZ)}lifeGeneration=snapshot.generation;
if(snapshot.jump&&snapshot.jump.id!==lastJumpId){lastJumpId=snapshot.jump.id;activeJump={...snapshot.jump,start:performance.now()};warningUntil=performance.now()+1100}}
function animateLife(now,dt){const ratTarget=new T.Vector3(snapshot.rat.x-CX,0,snapshot.rat.y-CZ),ratSpeed=Math.hypot(snapshot.rat.vx||0,snapshot.rat.vy||0),ratMoving=ratSpeed>.06;rat.position.lerp(ratTarget,1-Math.exp(-dt*24));if(ratMoving){const desired=Math.atan2(-(snapshot.rat.vx||0),-(snapshot.rat.vy||0));rat.rotation.y+=Math.atan2(Math.sin(desired-rat.rotation.y),Math.cos(desired-rat.rotation.y))*(1-Math.exp(-dt*12))}rat.userData.gait=(rat.userData.gait||0)+dt*ratSpeed*12;rat.position.y=ratMoving?Math.abs(Math.sin(rat.userData.gait))*.018:0;ratTail.rotation.y=Math.sin(now*.008)*.12+(ratMoving?Math.sin(rat.userData.gait*.5)*.13:0);ratPaws.forEach((paw,i)=>paw.position.y=.09+(ratMoving?Math.max(0,Math.sin(rat.userData.gait+i*Math.PI))*.1:0));ratName.visible=zoom>1.5;
const known=new Set(snapshot.known);rat.visible=document.getElementById('reveal').checked||known.has(Math.round(snapshot.rat.x)+','+Math.round(snapshot.rat.y));
if(rat.visible)pixelActors.update(T,ratPixels,camera,rat.rotation.y,now,ratMoving);
for(const p of snapshot.pedestrians){const {group,feet,pixels}=pedestrians.get(p.id),speed=Math.hypot(p.vx||0,p.vy||0),moving=speed>.06;group.position.lerp(new T.Vector3(p.x-CX,0,p.y-CZ),1-Math.exp(-dt*24));if(moving){const desired=Math.atan2(-(p.vx||0),-(p.vy||0));group.rotation.y+=Math.atan2(Math.sin(desired-group.rotation.y),Math.cos(desired-group.rotation.y))*(1-Math.exp(-dt*7))}group.userData.gait=(group.userData.gait||0)+dt*speed*8;group.position.y=moving?Math.abs(Math.sin(group.userData.gait))*.016:0;feet.forEach((foot,i)=>foot.rotation.x=moving?Math.sin(group.userData.gait+i*Math.PI)*.33:0);group.visible=document.getElementById('reveal').checked||known.has(Math.round(p.x)+','+Math.round(p.y));if(group.visible)pixelActors.update(T,pixels,camera,group.rotation.y,now,moving)}
if(activeJump){const progress=Math.min(1,(now-activeJump.start)/activeJump.duration),ease=progress*progress*(3-2*progress);bot.position.x=T.MathUtils.lerp(activeJump.from.x-CX,activeJump.to.x-CX,ease);bot.position.z=T.MathUtils.lerp(activeJump.from.y-CZ,activeJump.to.y-CZ,ease);bot.position.y=Math.sin(progress*Math.PI)*1.9;legs.forEach((leg,i)=>leg.rotation.x=Math.sin(progress*Math.PI)*(i<2?-.65:.65));if(progress===1)activeJump=null}
const kind=snapshot.charging?'charging':now<warningUntil?'warning':snapshot.greeting?'love':'';drawReaction(kind,snapshot.energy);reaction.position.set(bot.position.x,bot.position.y+3.35+Math.sin(now*.003)*.08,bot.position.z);robotName.visible=!kind;}

// Spatial workshop: sample the rendered world rather than the simulation's next grid cell.
const customers=sim.places.filter(p=>p.type==='customer');
const walkable=p=>sim.world[Math.round(p.y)]?.[Math.round(p.x)]==='road';
const observer=new SpatialRelations.Observer(customers,sim.campusBlocks,walkable);
const spatialGroup=new T.Group();city.add(spatialGroup);let spatialState=null,spatialKey='',spatialUI=0;
const v=(p,z=.13)=>new T.Vector3(p.x-CX,z,p.y-CZ);
function relationLine(a,b,color){const line=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),new T.LineBasicMaterial({color,depthTest:false}));line.renderOrder=9;spatialGroup.add(line)}
function workshopReset(){observer.reset();spatialState=null;spatialKey='';spatialUI=0;}
window.spatialWorkshop={reset:workshopReset,snapshot:()=>spatialState,observer};
for(const [id,name] of [['workshopRat','rat'],['workshopFront','front'],['workshopBehind','behind'],['workshopBetween','between']])document.getElementById(id).onclick=()=>sim.workshopExample(name);
function drawSpatial(now){
 const dog={x:bot.position.x+CX,y:bot.position.z+CZ,z:bot.position.y},rp={x:rat.position.x+CX,y:rat.position.z+CZ};
 spatialState=observer.update(dog,rp,activeJump,now/1000);
 spatialGroup.visible=document.getElementById('spatialVisible').checked;
 const key=spatialState.positions.map(p=>p.type+p.detail).join('|')+';'+(activeJump?.id||'')+';'+(spatialState.pulse?.id||'');
 // Refresh at 12Hz for moving connectors; dispose every owned geometry, material and label texture.
 if(now-spatialUI<80)return;spatialUI=now;spatialKey=key;
 spatialGroup.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});spatialGroup.clear();
 for(const c of customers){
  const arrow=new T.ArrowHelper(new T.Vector3(c.facing.x,0,c.facing.y),v(c,.12),1.3,0x218c7c,.32,.2);spatialGroup.add(arrow);
  const pts=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,p={x:c.x+Math.cos(a)*1.5,y:c.y+Math.sin(a)*1.5};pts.push(v(p))}
  // Clip boundary to roads; omitted segments do not imply building access.
  for(let i=1;i<pts.length;i++){const a={x:pts[i-1].x+CX,y:pts[i-1].z+CZ},b={x:pts[i].x+CX,y:pts[i].z+CZ};if(walkable(a)&&walkable(b))relationLine(pts[i-1],pts[i],'#218c7c')}
 }
 for(const p of spatialState.positions){
  if(p.type==='Between'){relationLine(v(p.geometry.a,.3),v(dog,.3),'#9a62cc');relationLine(v(dog,.3),v(p.geometry.b,.3),'#9a62cc')}
  if(p.customer)relationLine(v(p.customer,.65),v(dog,dog.z+.55),'#218c7c');
  if(p.type==='Above')relationLine(v(rp,.95),v(dog,dog.z+.08),'#dc9229');
 }
 const trail=spatialState.trail;if(trail.length>1){const line=new T.Line(new T.BufferGeometry().setFromPoints(trail.map(p=>v(p,p.z+.1))),new T.LineBasicMaterial({color:'#e29a28',depthTest:false}));spatialGroup.add(line)}
 const pulse=spatialState.pulse,positionText=spatialState.positions.map(p=>p.type+' · '+p.detail).join(' | ');
 if(positionText||pulse){const text=spatialState.positions.find(p=>p.type==='Above')?'ABOVE RAT':pulse?.type==='Over'?'OVER RAT ✓':spatialState.positions[0]?.type||pulse?.type;const tag=label(spatialGroup,text,dog.x-CX,dog.z+2.2,dog.y-CZ,'#197d75');tag.scale.set(3.2,.85,1)}
 if(pulse&&['Into','Out of','Toward','Over'].includes(pulse.type)){const c=customers.find(c=>pulse.detail.startsWith(c.id.toUpperCase()));if(c){const dir=v(c,.25).sub(v(dog,.25));if(dir.length()>.1)spatialGroup.add(new T.ArrowHelper(dir.clone().normalize(),v(dog,.25),Math.min(dir.length(),4),0xe29a28,.4,.25))}}
 document.getElementById('spatialLive').textContent=(positionText||'No position condition active')+(pulse?' · Latest: '+pulse.type:'');
 document.getElementById('spatialProgress').textContent='Observed: '+spatialState.seen.length+' / 8 · '+spatialState.seen.join(', ');
 document.getElementById('spatialEvents').innerHTML=spatialState.events.slice(0,6).map(e=>'<li><strong>'+e.type+'</strong> · '+e.detail+' <small>'+e.time.toFixed(1)+'s</small></li>').join('');
}
const distanceLines=new T.Group();city.add(distanceLines);
const ring=new T.Mesh(new T.RingGeometry(.39,.46,32),new T.MeshBasicMaterial({color:'#316cbe',side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.03;city.add(ring);const semanticGroup=new T.Group();city.add(semanticGroup);
let renderWidth=0,renderHeight=0;
function updateCamera(view){
 const width=Math.max(1,host.clientWidth),height=Math.max(1,host.clientHeight);
 // Insets: screen areas covered by panels. The town is framed in the free area; the frustum still covers the whole canvas.
 const inset=window.labCameraInsets?.()||{left:0,right:0,top:0,bottom:0},freeW=Math.max(1,width-inset.left-inset.right),freeH=Math.max(1,height-inset.top-inset.bottom);
 const aspect=freeW/freeH,fit=Math.max((W+H)*.23+2.5,((W+H)*.315+1)/aspect);
 const cameraZoom=view?.zoom??zoom;
 const showLabels=!view?.closeup;
 const center=view?.target??target;
 const size=fit/cameraZoom,unit=2*size/freeH,offX=(inset.left-inset.right)/2,offY=(inset.top-inset.bottom)/2;
 camera.left=-unit*(width/2+offX);
 camera.right=unit*(width/2-offX);
 camera.top=unit*(height/2+offY);
 camera.bottom=-unit*(height/2-offY);
 const dir=new T.Vector3(Math.sin(angle),1/Math.sqrt(2),Math.cos(angle)).normalize();
 camera.position.copy(center).addScaledVector(dir,100);camera.near=.5;camera.far=250;
 camera.lookAt(center);camera.updateMatrixWorld();camera.updateProjectionMatrix();
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 if(width!==renderWidth||height!==renderHeight){
  renderer.setSize(width,height,false);
  renderWidth=width;
  renderHeight=height;
 }
 if(!window.agentView?.active())for(const building of buildings)for(const child of building.children)
  if(child.isSprite)child.visible=showLabels&&(cameraZoom>1.7||['Town Hall','Station House','Blueglass Tower','Old Market','Corner Café'].includes(building.userData.name));
 for(const site of sites)for(const child of site.children)
  if(child.isSprite)child.visible=showLabels&&cameraZoom>1.7;
}

new ResizeObserver(updateCamera).observe(host);
function disposeGroup(group){while(group.children.length){const c=group.children[0];group.remove(c);c.geometry?.dispose();c.material?.dispose()}}
function sync(){snapshot=sim.snapshot();syncLife();const dest=sim.navigation();ring.visible=!!dest;ring.material.color.set(sim.world[dest?.y]?.[dest?.x]==='road'?'#316cbe':'#c45151');if(dest)ring.position.set(dest.x-CX,.09,dest.y-CZ);disposeGroup(distanceLines);const measure=sim.measurement();if(measure&&measure.straight!==null){const point=(p,height)=>new T.Vector3(p.x-CX,height,p.y-CZ);const straight=new T.Line(new T.BufferGeometry().setFromPoints([point(measure.a,.18),point(measure.b,.18)]),new T.LineDashedMaterial({color:'#df8b25',dashSize:.3,gapSize:.18,depthTest:false}));straight.computeLineDistances();straight.renderOrder=4;distanceLines.add(straight);if(measure.path?.length){const line=new T.Line(new T.BufferGeometry().setFromPoints([measure.a,...measure.path].map(p=>point(p,.13))),new T.LineBasicMaterial({color:'#316cbe',depthTest:false}));line.renderOrder=3;distanceLines.add(line)}}const known=new Set(snapshot.known),reveal=document.getElementById('reveal').checked,type=document.getElementById('semantic').value,near=sim.places.filter(p=>p.type===type&&known.has(p.x+','+p.y));for(let i=0;i<tiles.length;i++){const p=tiles[i].userData.cell,k=p.x+','+p.y,seen=known.has(k);tiles[i].material=seen||reveal?(sim.world[p.y][p.x]==='road'?materials.road:materials.grass):materials.unknown;}for(const b of buildings)b.visible=reveal||b.userData.cells.some(k=>known.has(k));for(const g of sites)g.visible=known.has(g.userData.x+','+g.userData.y)||reveal;parcel.visible=snapshot.carry;disposeGroup(route);for(const p of snapshot.path){const dot=new T.Mesh(new T.SphereGeometry(.07,6,4),new T.MeshBasicMaterial({color:'#255caa'}));dot.position.set(p.x-CX,.07,p.y-CZ);route.add(dot)}disposeGroup(semanticGroup);for(const tile of tiles){const p=tile.userData.cell;if(known.has(p.x+','+p.y)&&sim.world[p.y][p.x]==='road'&&near.some(q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<=2)){const m=new T.Mesh(new T.PlaneGeometry(.91,.91),new T.MeshBasicMaterial({color:'#76a7ee',transparent:true,opacity:.24,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(p.x-CX,.018,p.y-CZ);semanticGroup.add(m)}}const pos=new T.Vector3(snapshot.x-CX,0,snapshot.y-CZ);if(!lastPos||snapshot.tick===0)bot.position.copy(pos);lastPos=pos;document.getElementById('gameGoal').textContent=dest?`${snapshot.state} · ${dest.building?dest.name:'Destination'} (${dest.x}, ${dest.y})`:snapshot.order===3?'All meals delivered · Explore the town':`Order ${snapshot.order+1} · ${snapshot.carry?'Deliver the meal':'Find the meal pickup'}`;}
const ray = new T.Raycaster(), pointer = new T.Vector2();
let moved = false;
function mapRay(event) {
  const rect = host.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
  ray.setFromCamera(pointer, camera);
  return ray;
}
function stopFollowing() {
  follow = false;
  window.agentView?.stopFollowing();
}
window.focusLabLocation=point=>{stopFollowing();target.set(point.x-CX,point.height||0,point.y-CZ);zoom=Math.max(zoom,2.5);updateCamera();};
host.addEventListener('pointerdown', event => {
  if(event.button===0&&window.agentView?.beginPaint?.(mapRay(event))){drag=null;host.setPointerCapture(event.pointerId);return;}
  drag = {x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY};
  moved = false;
  host.setPointerCapture(event.pointerId);
});
host.addEventListener('pointermove', event => {
  if(window.labApp?.paintActive){window.agentView.updatePaint(mapRay(event));return;}
  if (!drag) {
    if (window.labApp?.tab === 'build') window.agentView?.hover(mapRay(event));
    return;
  }
  const delta = event.clientX - drag.x;
  if (Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) > 5) {
    if (!moved) window.agentView?.hover(null);
    moved = true;
  }
  if (event.shiftKey) {
    stopFollowing();
    target.x -= delta * .045 / zoom;
    target.z -= (event.clientY - drag.y) * .045 / zoom;
  } else angle -= delta * .008;
  drag.x = event.clientX;
  drag.y = event.clientY;
  updateCamera();
});
host.addEventListener('pointerleave', () => window.agentView?.hover(null));
host.addEventListener('pointercancel', () => { window.agentView?.cancelPaint?.();drag = null; window.agentView?.hover(null); });
host.addEventListener('pointerup', event => {
  if(window.labApp?.paintActive){window.agentView.endPaint(mapRay(event));drag=null;return;}
  const wasClick = drag && !moved;
  drag = null;
  if (!wasClick) return;
  const pointerRay = mapRay(event);
  if (window.agentView?.active()) {
    window.agentView.pick(pointerRay);
    return;
  }
  const hit = pointerRay.intersectObjects([...buildings.filter(b => b.visible), ...tiles], true)[0];
  let object = hit?.object;
  while (object && !object.userData.cells && !object.userData.cell) object = object.parent;
  if (object?.userData.cells) {
    const building = sim.campusBlocks.find(b => b.name === object.userData.name);
    sim.setDestination({x: building.x, y: building.y});
  } else if (object?.userData.cell) sim.setDestination(object.userData.cell);
});
host.addEventListener('wheel', event => {
  event.preventDefault();
  if(window.agentView?.active()&&window.agentView.scrollOrders?.(mapRay(event),event.deltaY))return;
  const plane=new T.Plane(new T.Vector3(0,1,0),0),before=new T.Vector3(),after=new T.Vector3();
  const hit=mapRay(event).ray.intersectPlane(plane,before);
  stopFollowing();zoom=Math.max(.7,Math.min(6,zoom*Math.exp(-event.deltaY*.0015)));updateCamera();
  if(hit&&mapRay(event).ray.intersectPlane(plane,after)){target.add(before.sub(after));updateCamera();}
}, {passive: false});
document.getElementById('cameraReset').onclick = () => {
  stopFollowing();
  target.set(0, 0, 0);
  angle = Math.PI/4;
  zoom = .88;
  updateCamera();
};
document.getElementById('followDog').onclick = () => {
  const chosen = window.agentView?.active() ? window.agentView.followRobot() : snapshot;
  if (!chosen) return;
  follow = true;
  zoom = 3.6;
  target.set(chosen.x - CX, 0, chosen.y - CZ);
  updateCamera();
};
const agentView=window.attachAgentsView({T,city,sim,bot,rat,pedestrians,CX,CZ,tiles,buildings,sites,fountain,legacyTrees,riverDecor,focus:p=>{follow=true;zoom=3.6;target.set(p.x-CX,0,p.y-CZ);updateCamera()}});window.agentView=agentView;
window.city3D={sync,syncLifeState:()=>{snapshot=sim.snapshot();syncLife()},findDog:()=>document.getElementById('followDog').click(),focusDemo:()=>{stopFollowing();target.set(-.5,0,-5);zoom=2.4;updateCamera()}};sync();updateCamera();let last=performance.now();function animate(now){requestAnimationFrame(animate);animateFountain(now);const dt=Math.min((now-last)/1000,.1);last=now;if(agentView.active()){bot.visible=false;rat.visible=false;for(const p of pedestrians.values())p.group.visible=false;reaction.visible=false;reactionKey='';for(const g of [route,distanceLines,semanticGroup,spatialGroup])g.visible=false;const {agent:chosen,closeup}=agentView.frame(now,dt);
 if(follow && window.labApp.followRobot)target.lerp(new T.Vector3(chosen.x-CX,0,chosen.y-CZ),1-Math.exp(-dt*6));
 updateCamera(closeup?{
  closeup:true,
  target:target.clone().lerp(closeup.target,closeup.blend),
  zoom:T.MathUtils.lerp(zoom,closeup.zoom,closeup.blend),
 }:undefined);
 if(agentView.render)agentView.render(renderer,scene,camera);else renderer.render(scene,camera);return;}agentView.hide();bot.visible=true;for(const g of [route,distanceLines,semanticGroup])g.visible=true;if(lastPos)bot.position.lerp(lastPos,1-Math.exp(-dt*10));const desired=[0,-Math.PI/2,Math.PI,Math.PI/2][snapshot.heading];let delta=Math.atan2(Math.sin(desired-bot.rotation.y),Math.cos(desired-bot.rotation.y));bot.rotation.y+=delta*(1-Math.exp(-dt*12));const moving=lastPos&&bot.position.distanceTo(lastPos)>.015;const gait=moving?Math.sin(now*.014)*.45:0;legs.forEach((leg,i)=>{leg.rotation.x=gait*(i===0||i===3?1:-1)});bot.position.y=moving?Math.abs(Math.sin(now*.014))*.035:0;robotName.material.rotation=0;if(follow&&lastPos){target.lerp(lastPos,1-Math.exp(-dt*6));updateCamera()}animateLife(now,dt);pixelActors.update(T,dogPixels,camera,bot.rotation.y,now,moving||!!activeJump,snapshot.carry);drawSpatial(now);renderer.render(scene,camera)}requestAnimationFrame(animate);
}catch(error){console.error(error);window.show3DError('The 3D scene could not start. This simulation requires WebGL / hardware acceleration. Try reloading or use another browser.');}
})();
