/* NYC Open Data adapter. Coordinates stay in real metres; terrain elevation is intentionally flat. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.DeliveryNYCData=factory();})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const SOURCES={lots:'i38t-6if2',inspections:'p937-wjvj',buildings:'5zhs-2jue',landuse:'64uk-42ks',restaurants:'43nn-pn8j',roads:'inkn-q76z',water:'pjs3-c3z5'};
const R=6378137,rad=Math.PI/180,CELL=4,W=32,H=38;
const bbl=value=>String(value||'').split('.')[0].replace(/^0+/,'');
function sixMonthsBefore(date){const d=new Date(date+'T00:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-6);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d;}
function calendarDate(value){const s=String(value||'');return new Date(s.length===10?s+'T00:00:00Z':/[zZ]|[+-]\d{2}:\d{2}$/.test(s)?s:s+'Z');}
function classify(record,asOf){if(!record)return 'unknown';const date=calendarDate(record.inspection_date),end=new Date(asOf+'T23:59:59Z');if(!Number.isFinite(+date)||date>end||date<sixMonthsBefore(asOf))return 'unknown';const result=String(record.result||'').toLowerCase();if(result.includes('rat activity')||result==='active rat signs')return 'rat';if(result==='passed')return 'pass';return 'other';}
function latestByLot(rows,asOf){const out=new Map(),end=new Date(asOf+'T23:59:59Z');for(const r of rows){const date=calendarDate(r.inspection_date);if(!['Initial','Compliance','Initial Inspection','Compliance Inspection'].includes(r.inspection_type)||!Number.isFinite(+date)||date>end||!bbl(r.bbl))continue;const key=bbl(r.bbl),old=out.get(key);if(!old||date>calendarDate(old.inspection_date)||(+date===+calendarDate(old.inspection_date)&&String(r.job_id||'')>String(old.job_id||'')))out.set(key,r);}return out;}
const eligible=status=>status==='rat'||status==='pass';
function rings(geometry){if(!geometry)return [];return geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];}
function extent(geometry){const p=rings(geometry).flat(2);if(!p.length)return null;return {west:Math.min(...p.map(p=>p[0])),east:Math.max(...p.map(p=>p[0])),south:Math.min(...p.map(p=>p[1])),north:Math.max(...p.map(p=>p[1]))};}
function ringContains(p,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
function contains(geometry,p){return rings(geometry).some(poly=>ringContains(p,poly[0])&&!poly.slice(1).some(r=>ringContains(p,r)));}
// Local metric polygon area, subtracting holes and preserving each real lot boundary.
function areaSquareMetres(geometry){const e=extent(geometry);if(!e)return 0;const lat=(e.north+e.south)/2,mx=R*Math.cos(lat*rad)*rad,my=R*rad;const area=ring=>Math.abs(ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+(p[0]-e.west)*(q[1]-e.south)-(q[0]-e.west)*(p[1]-e.south);},0))*mx*my/2;return rings(geometry).reduce((sum,poly)=>sum+Math.max(0,area(poly[0])-poly.slice(1).reduce((s,r)=>s+area(r),0)),0);}
function ratCount(lot){return lot.status==='rat'?Math.max(1,Math.ceil(areaSquareMetres(lot.the_geom)/10-1e-7)):0;}
function frame(lon,lat){const dx=W*CELL/(R*Math.cos(lat*rad)*rad),dy=H*CELL/(R*rad);return {west:lon-dx/2,east:lon+dx/2,south:lat-dy/2,north:lat+dy/2};}
function selectionBounds(lots,padding=24){
 const extents=lots.map(l=>extent(l.the_geom)).filter(Boolean);if(!extents.length)return null;
 const west=Math.min(...extents.map(e=>e.west)),east=Math.max(...extents.map(e=>e.east)),south=Math.min(...extents.map(e=>e.south)),north=Math.max(...extents.map(e=>e.north)),lon=(west+east)/2,lat=(south+north)/2;
 const mx=R*Math.cos(lat*rad)*rad,my=R*rad,cellSize=Math.max(CELL,Math.ceil(Math.max(((east-west)*mx+padding*2)/W,((north-south)*my+padding*2)/H)*4)/4);
 const dx=W*cellSize/mx,dy=H*cellSize/my;return {west:lon-dx/2,east:lon+dx/2,south:lat-dy/2,north:lat+dy/2,cellSize};
}
function metricSize(bounds){const lat=(bounds.north+bounds.south)/2,width=(bounds.east-bounds.west)*R*Math.cos(lat*rad)*rad,height=(bounds.north-bounds.south)*R*rad;return {width,height,cellSize:width/W};}
function insideFrame(geometry,bounds){const e=extent(geometry),eps=1e-9;return !!e&&e.west>=bounds.west-eps&&e.east<=bounds.east+eps&&e.south>=bounds.south-eps&&e.north<=bounds.north+eps;}
function wkt(b){return `POLYGON((${b.west} ${b.south},${b.east} ${b.south},${b.east} ${b.north},${b.west} ${b.north},${b.west} ${b.south}))`;}
function url(id,params){return 'https://data.cityofnewyork.us/resource/'+id+'.json?'+Object.entries(params).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');}
async function rows(id,params,{fetch:request=globalThis.fetch,signal}={}){const result=[],limit=1000;for(let page=0;page<8;page++){const response=await request(url(id,{...params,$limit:limit,$offset:page*limit}),{signal});if(!response.ok)throw new Error('NYC Open Data returned '+response.status+'. Please retry.');const batch=await response.json();if(!Array.isArray(batch))throw new Error('NYC Open Data returned an invalid response.');result.push(...batch);if(batch.length<limit)return result;}throw new Error('Too many records. Zoom in to a smaller area.');}
async function locateZIP(zip,options={}){
 if(!/^\d{5}$/.test(zip))throw new Error('Enter a five-digit NYC ZIP code.');
 const found=await rows(SOURCES.landuse,{$select:'avg(latitude),avg(longitude)',$where:`zipcode='${zip}' AND latitude between 40.49 and 40.93 AND longitude between -74.27 and -73.69`},options);
 const lat=Number(found[0]?.avg_latitude),lon=Number(found[0]?.avg_longitude);if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<40.49||lat>40.93||lon< -74.27||lon> -73.69)throw new Error('No NYC properties found for this ZIP code.');return {lat,lon};
}
async function hasRestaurant(bounds,options={}){
 const found=await rows(SOURCES.restaurants,{$select:'count(*) AS total',$where:`latitude between ${bounds.south} and ${bounds.north} AND longitude between ${bounds.west} and ${bounds.east}`},options);return Number(found[0]?.total)>0;
}
async function loadArea(bounds,asOf,options={}){const [lots,inspections]=await Promise.all([rows(SOURCES.lots,{$select:'bbl,the_geom', $where:`intersects(the_geom,'${wkt(bounds)}')`,$order:'bbl'},options),rows(SOURCES.inspections,{$select:'bbl,inspection_date,inspection_type,result,latitude,longitude,job_id,house_number,street_name', $where:`latitude between ${bounds.south-.001} and ${bounds.north+.001} AND longitude between ${bounds.west-.001} and ${bounds.east+.001} AND inspection_date between '${sixMonthsBefore(asOf).toISOString().slice(0,19)}' and '${asOf}T23:59:59' AND inspection_type in('Initial','Compliance','Initial Inspection','Compliance Inspection')`,$order:'inspection_date DESC,job_id DESC'},options)]);const latest=latestByLot(inspections,asOf);return lots.map(lot=>({...lot,bbl:bbl(lot.bbl),inspection:latest.get(bbl(lot.bbl))||null,status:classify(latest.get(bbl(lot.bbl)),asOf)}));}
async function loadScene(bounds,lots,asOf,options={}){
 const geo=`intersects(the_geom,'${wkt(bounds)}')`,point=`latitude between ${bounds.south} and ${bounds.north} AND longitude between ${bounds.west} and ${bounds.east}`;
 const [buildings,restaurants,roads,water]=await Promise.all([rows(SOURCES.buildings,{$select:'base_bbl,mappluto_bbl,bin,the_geom,height_roof,feature_code',$where:geo,$order:'bin'},options),rows(SOURCES.restaurants,{$select:'camis,dba,bbl,latitude,longitude',$where:point,$order:'camis'},options),rows(SOURCES.roads,{$select:'the_geom,streetwidth,full_street_name',$where:geo,$order:'physicalid'},options),rows(SOURCES.water,{$select:'the_geom,feat_code',$where:geo},options)]);
 const keys=[...new Set([...lots.map(l=>bbl(l.bbl)),...buildings.flatMap(b=>[bbl(b.base_bbl),bbl(b.mappluto_bbl)])].filter(Boolean))];
 const landuse=keys.length?await rows(SOURCES.landuse,{$select:'bbl,landuse,address,numfloors,unitsres',$where:'bbl in('+keys.join(',')+')',$order:'bbl'},options):[];
 return {bounds,lots,asOf,buildings,restaurants,roads,water,landuse,fetchedAt:new Date().toISOString()};
}
function project(lon,lat,b){return {x:(lon-b.west)/(b.east-b.west)*W-.5,y:(b.north-lat)/(b.north-b.south)*H-.5};}
function geographic(x,y,b){return [b.west+(x+.5)/W*(b.east-b.west),b.north-(y+.5)/H*(b.north-b.south)];}
function clipGeometry(geometry,bounds){
 const clip=(ring,axis,value,keepGreater)=>{let out=[];if(!ring.length)return out;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i],ai=keepGreater?a[axis]>=value:a[axis]<=value,bi=keepGreater?b[axis]>=value:b[axis]<=value;if(ai!==bi){const t=(value-a[axis])/(b[axis]-a[axis]);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}if(bi)out.push(b);}return out;};
 const polygons=[];for(const poly of rings(geometry)){const clipped=[];for(const ring of poly){let r=ring.slice(0,-1);for(const [axis,value,greater]of [[0,bounds.west,true],[0,bounds.east,false],[1,bounds.south,true],[1,bounds.north,false]])r=clip(r,axis,value,greater);if(r.length>=3)clipped.push([...r,r[0]]);}if(clipped.length)polygons.push(clipped);}return {type:'MultiPolygon',coordinates:polygons};
}
// Inspection status is necessary but not sufficient: validate the same map used by import.
async function loadSelectableArea(bounds,asOf,L,options={}){
 const lots=await loadArea(bounds,asOf,options),candidates=lots.filter(l=>eligible(l.status));
 const reason=lot=>lot.status==='other'?'Latest inspection failed for another reason.':'No qualifying inspection in the previous six months.';
 if(!candidates.length)return lots.map(l=>({...l,selectable:false,unavailableReason:reason(l)}));
 const context=await loadScene(selectionBounds(candidates),candidates,asOf,options),choices=new Map();
 for(let i=0;i<candidates.length;i++){
  if(options.signal?.aborted){const error=new Error('Aborted');error.name='AbortError';throw error;}
  const lot=candidates[i],data={...context,bounds:selectionBounds([lot]),lots:[lot]};
  try{makeMap(data,{robot:1,person:0},L);choices.set(lot.bbl,{...lot,selectable:true,selectionData:data});}
  catch(error){choices.set(lot.bbl,{...lot,selectable:false,unavailableReason:error.message});}
  if(i%20===19)await new Promise(resolve=>setTimeout(resolve,0));
 }
 return lots.map(l=>choices.get(l.bbl)||({...l,selectable:false,unavailableReason:reason(l)}));
}
function geometryOverlapsLot(geometry,lot){
 const a=extent(geometry),b=extent(lot.the_geom);if(!a||!b||a.east<b.west||a.west>b.east||a.north<b.south||a.south>b.north)return false;
 const center=[(a.west+a.east)/2,(a.south+a.north)/2],points=rings(geometry).flatMap(p=>p[0]).map(p=>[p[0]*.99+center[0]*.01,p[1]*.99+center[1]*.01]);return [...points,center].some(p=>contains(geometry,p)&&contains(lot.the_geom,p));
}
function makeMap(data,agents,L){
 if(!data.lots.length||data.lots.some(l=>!eligible(l.status)))throw new Error('Select only pink or green properties.');
 if(data.lots.some(l=>!insideFrame(l.the_geom,data.bounds)))throw new Error('Selection changed. Reload this area to fetch all selected properties.');
 const selected=new Map(data.lots.map(l=>[bbl(l.bbl),l])),types=new Map(data.landuse.map(r=>[bbl(r.bbl),r])),restaurants=new Map();for(const r of data.restaurants)if(!restaurants.has(bbl(r.bbl)))restaurants.set(bbl(r.bbl),r);
 const cellSize=metricSize(data.bounds).cellSize,map=L.blankMap(W,H);map.cellSize=cellSize;map.name='NYC · '+data.asOf;map.seed=7341;map.lineage=['NYC Open Data',data.asOf];map.blocks=[];map.elev.fill(0);map.surface.fill('grass');
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(data.water.some(r=>contains(r.the_geom,geographic(x,y,data.bounds)))){map.surface[y*W+x]='water';map.under[y*W+x]='water';}
 // Measured centreline positions, with published street widths converted from feet.
 for(const road of data.roads){const lines=road.the_geom?.type==='MultiLineString'?road.the_geom.coordinates:road.the_geom?.type==='LineString'?[road.the_geom.coordinates]:[];const radius=Math.max(1,(+road.streetwidth||24)*.3048/cellSize/2);
  for(const line of lines)for(let j=1;j<line.length;j++){const a=project(...line[j-1],data.bounds),b=project(...line[j],data.bounds),n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)*3);for(let k=0;k<=n;k++){const t=n?k/n:0,cx=a.x+(b.x-a.x)*t,cy=a.y+(b.y-a.y)*t;for(let y=Math.max(0,Math.floor(cy-radius));y<=Math.min(H-1,Math.ceil(cy+radius));y++)for(let x=Math.max(0,Math.floor(cx-radius));x<=Math.min(W-1,Math.ceil(cx+radius));x++)if(Math.hypot(x-cx,y-cy)<=radius&&map.surface[y*W+x]!=='water')map.surface[y*W+x]='road';}}}
 const used=new Set();for(const building of data.buildings.slice().sort((a,b)=>Number(selected.has(bbl(b.base_bbl)))-Number(selected.has(bbl(a.base_bbl)))||String(a.bin).localeCompare(String(b.bin)))){const shape=clipGeometry(building.the_geom,data.bounds),e=extent(shape);if(!e)continue;const a=project(e.west,e.north,data.bounds),b=project(e.east,e.south,data.bounds),x=Math.max(0,Math.floor(a.x)),y=Math.max(0,Math.floor(a.y)),right=Math.min(W,Math.ceil(b.x+1)),bottom=Math.min(H,Math.ceil(b.y+1));if(right<=x||bottom<=y)continue;
  const cells=[];for(let yy=y;yy<bottom;yy++)for(let xx=x;xx<right;xx++){const cell=yy*W+xx;if(!used.has(cell)&&map.surface[cell]!=='water'&&contains(shape,geographic(xx,yy,data.bounds)))cells.push(cell);}
  const key=bbl(building.base_bbl),billing=bbl(building.mappluto_bbl),lot=selected.get(key)||selected.get(billing)||data.lots.find(l=>geometryOverlapsLot(shape,l)),use=(lot&&types.get(bbl(lot.bbl)))||types.get(key)||types.get(billing),restaurant=restaurants.get(key)||restaurants.get(billing)||(lot&&restaurants.get(bbl(lot.bbl))),acceptsOrders=!!lot&&(Number(use?.unitsres)>0||[1,2,3,4,5].includes(Number(use?.landuse))),role=restaurant?'restaurant':acceptsOrders?'house':'facility';
  const block={name:(restaurant?.dba||use?.address||'NYC')+' · '+building.bin,acceptsOrders,x,y,w:right-x,d:bottom-y,role,kind:role==='restaurant'?'shop':role==='house'?(+use?.numfloors>3?'apartments':'rowhouse'):'civic',height:2,sourceBBL:key,bin:building.bin,sourceGeometry:shape,nycBounds:data.bounds,nycCellSize:cellSize,cells,realHeightMeters:+building.height_roof>0?+building.height_roof*.3048:null};map.blocks.push(block);cells.forEach(i=>used.add(i));
 }
 L.paintBlocks(map);L.protectNests(map);
 const usable=block=>block.cells.length>0&&L.buildingDoor(map,block.cells)!==null;
 if(!map.blocks.some(b=>b.role==='restaurant'&&usable(b)))throw new Error('No usable restaurant in this area.');
 if(!map.blocks.some(b=>(b.role==='house'||b.acceptsOrders)&&usable(b)))throw new Error('This property has no delivery-capable residential or office building with an accessible entrance.');
 const ratSites=[];for(const lot of data.lots.filter(l=>l.status==='rat')){const e=extent(lot.the_geom),point=project((e.west+e.east)/2,(e.south+e.north)/2,data.bounds);const candidates=map.surface.map((s,i)=>({s,i,x:i%W,y:Math.floor(i/W)})).filter(p=>['road','grass'].includes(p.s)).sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y));if(!candidates.length)throw new Error('No accessible ground for the selected rat activity.');ratSites.push({cell:candidates[0].i,count:ratCount(lot),areaSquareMetres:areaSquareMetres(lot.the_geom),bbl:lot.bbl});}
 const count=ratSites.reduce((sum,site)=>sum+site.count,0);map.actorCounts={robot:agents.robot,person:agents.person,rat:count};map.ratSites=ratSites;
 map.nyc={bounds:data.bounds,asOf:data.asOf,fetchedAt:data.fetchedAt,selectedLots:data.lots.map(l=>({bbl:l.bbl,status:l.status,geometry:JSON.parse(JSON.stringify(l.the_geom)),date:l.inspection?.inspection_date,result:l.inspection?.result})),sources:SOURCES,cellSize,approximation:'Adaptive metric footprint raster; real polygon geometry retained; unbuilt land is walkable grass; entrances are derived; no terrain elevation; tunnels and chargers are simulated.'};return map;
}
return {SOURCES,bbl,classify,latestByLot,eligible,extent,contains,areaSquareMetres,ratCount,frame,selectionBounds,metricSize,insideFrame,project,geographic,clipGeometry,locateZIP,hasRestaurant,loadArea,loadSelectableArea,loadScene,makeMap,url};
});
