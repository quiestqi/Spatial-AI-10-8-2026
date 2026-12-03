/* Environment Lab inside the Bluehaven 3D town.
   Rules live in lab-engine.js. This file draws them: terrain with a sunken canal, concept-led pixel architecture,
   the rats' underground world, holes, orders, learning maps, and the side panel. */
(function () {
'use strict';
window.attachAgentsView = function ({ T, city, sim, bot, rat, pedestrians, CX, CZ, tiles, buildings, sites, fountain, legacyTrees = [], riverDecor = [] }) {
  const L = window.BluehavenLab, R = L.RULES, $ = id => document.getElementById(id), U = 1 / R.cellSize, VZ = 1.6; // terrain heights are drawn ×1.6 so hills read clearly
  const W = L.TOWN.W, H = L.TOWN.H, N = W * H, SUB = 4;
  const pct = v => v == null ? '—' : Math.round(v * 100) + '%', secs = v => v == null ? '—' : Math.round(v) + ' s';
  const UI = window.BluehavenLabUI, pixelActors = window.BluehavenPixels;
  const displayTownName=map=>(map?.name||'Delivery City').replace(/Bluehaven/g,'Delivery City');
  const ART_REVISION='delivery-scene-v2|'+[...document.querySelectorAll('script[src]')].map(s=>s.getAttribute('src')).filter(src=>/art-style|building-assets|pixel-buildings|concept-buildings|pixel-agents|lab3d-view|city3d|lab-skin|diorama/.test(src)).join('|');
  const ACTIVE = { waiting: 1, assigned: 1, carrying: 1 };
  const app = { enabled: true, running: false, tab: 'sim', view: 'surface', layer: 'surface', selected: null, followRobot: null, selPane: 'surface', cell: null };
  window.labApp = app; window.agentsApp = app; // the legacy city-life loop pauses while the lab is on
  const scene = city.parent;
  const Art=window.DeliveryArt||window.BluehavenBuildings.artStyle,artPalette=Art.palette;
  const Dio=window.BluehavenDiorama,dioMat=new T.MeshBasicMaterial({vertexColors:true});

  /* ================= surface materials and lighting ================= */
  const gradient = new T.DataTexture(new Uint8Array([88, 88, 88, 255, 150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 4, 1, T.RGBAFormat);
  gradient.minFilter = gradient.magFilter = T.NearestFilter; gradient.needsUpdate = true;
  const toon = (color, extra = {}) => new T.MeshToonMaterial({ color, gradientMap: gradient, ...extra });
  const PALETTE = { '#ffffff': '#ffffff', '#f5f7fc': '#f1f4f9', '#b8c9e3': '#a7bdd7', '#1d4d90': '#22457f', '#2c5a99': '#2d5c9c',
    '#e1e7f1': '#ffffff', '#d3dced': '#bee2d3', '#bccce5': '#e0e7f3', '#f8fafc': '#f8fafc', '#9bbfea': '#8cc9de', '#9ab8e0': '#e9b45a',
    '#776b83': '#596269', '#e6a7bd': '#d6ac86', '#27314b': '#27314b', '#ecc4a9': '#f0c7a4', '#95c4ff': '#9fd3ff',
    '#c5839b': '#b58a48', '#9b8abd': '#446e7a' };
  const converted = new Map(), foliage = ['#a8ccbb', '#8cb9aa', '#bdd9c6', '#9bc6b9'];
  function toToon(m) {
    if (converted.has(m)) return converted.get(m);
    const hex = '#' + m.color.getHexString(), c = PALETTE[hex] || hex, extra = {};
    if (hex === '#2c5a99') { extra.emissive = new T.Color('#173a6e'); extra.emissiveIntensity = .35; }
    const t = toon(c, extra); t.side = m.side; t.transparent = m.transparent; t.opacity = m.opacity; converted.set(m, t); return t;
  }
  function inside(o, root) { for (let p = o; p; p = p.parent) if (p === root) return true; return false; }
  const actors = [bot, rat, ...[...pedestrians.values()].map(p => p.group)];
  // Give each architectural type one tint across its walls, roof and trim.
  const deepBlue = '#356fc5', lightBlue = '#81a9e8', milkyWhite = '#ffffff';
  const buildingTints = {
    glass: deepBlue, clock: deepBlue, station: deepBlue,
    apartments: lightBlue, warehouse: lightBlue, market: lightBlue, shop: lightBlue,
    church: milkyWhite, civic: milkyWhite, rowhouse: milkyWhite,
  };
  function frostedGlass(color, opacity) {
    const material = new T.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: .09, roughness: .74,
      transparent: true, opacity, side: T.DoubleSide, depthWrite: false,
    });
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float glassHeight;\nvarying float vGlassHeight;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlassHeight = glassHeight;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vGlassHeight;')
        .replace('#include <opaque_fragment>', `
          // A milky base and a soft reflection at grazing angles suggest etched glass.
          float rim = pow(1.0 - abs(dot(normal, geometryViewDir)), 2.4);
          float frost = 1.0 - smoothstep(0.0, 0.86, vGlassHeight);
          outgoingLight = mix(outgoingLight, vec3(0.94, 0.97, 1.0), 0.34 * frost + 0.24 * rim);
          diffuseColor.a = min(0.88, diffuseColor.a + 0.16 * frost + 0.17 * rim);
          #include <opaque_fragment>
        `);
    };
    return material;
  }

  // Diffuse contact shadows let light through the glass without a hard, opaque silhouette.
  const shadowPixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const u = Math.max(0, Math.abs((x + .5) / 32 - 1) - .53);
    const v = Math.max(0, Math.abs((y + .5) / 32 - 1) - .53);
    const fade = Math.max(0, 1 - Math.hypot(u, v) / .46);
    const i = (y * 64 + x) * 4;
    shadowPixels[i] = shadowPixels[i + 1] = shadowPixels[i + 2] = 255;
    shadowPixels[i + 3] = 255 * fade * fade * (3 - 2 * fade);
  }
  const shadowTexture = new T.DataTexture(shadowPixels, 64, 64, T.RGBAFormat);
  shadowTexture.minFilter = shadowTexture.magFilter = T.LinearFilter;
  shadowTexture.needsUpdate = true;
  const contactMaterial = new T.MeshBasicMaterial({
    color: '#677b9a', map: shadowTexture,
    transparent: true, opacity: .23, depthWrite: false,
  });

  const finishedGroups = new Set([...buildings, bot]);
  if (fountain) finishedGroups.add(fountain);
  const blocksByName = new Map((sim.campusBlocks || []).map(block => [block.name, block]));
  const glassMaterials = new Map();
  const facades = [], meshBounds = new T.Box3();
  const point = new T.Vector3();
  function setGlassHeight(mesh, base, height) {
    const positions = mesh.geometry.getAttribute('position'), heights = new Float32Array(positions.count);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      heights[i] = (point.y - base) / height;
    }
    mesh.geometry.setAttribute('glassHeight', new T.BufferAttribute(heights, 1));
  }
  const whiteGlass = frostedGlass(new T.Color(milkyWhite), .56);
  const blueGlass = frostedGlass(new T.Color(lightBlue), .64);
  const blueTrim = new T.MeshStandardMaterial({ color: deepBlue, roughness: .74 });
  if (fountain) {
    const bounds = new T.Box3().setFromObject(fountain);
    fountain.traverse(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh) return;
      const color = mesh.material.color.getHexString();
      mesh.material = color === 'ffffff' ? whiteGlass : color === '2c5a99' ? blueTrim : blueGlass;
      mesh.castShadow = false;
      if (mesh.material.transparent) setGlassHeight(mesh, bounds.min.y, bounds.max.y - bounds.min.y);
    });
  }
  const architecture = (window.DeliveryConceptBuildings||window.BluehavenBuildings).createCatalog(T);
  for (const building of buildings) {
    const block=blocksByName.get(building.userData.name);if(!block)continue;
    for(const child of [...building.children]){if(child.isSprite)disposeSprite(child);building.remove(child);}
    const model=architecture.create({...block,role:L.TOWN.restaurants.includes(block.name)?'restaurant':'house'});
    building.add(model);building.userData.roofHeight=model.userData.roofHeight;
    building.updateMatrixWorld(true);
    facades.push({left:block.x-.5,right:block.x+block.w-.5,top:block.y-.5,bottom:block.y+block.d-.5});
  }
  const buildStyles = [
    {kind:'shop',label:'Restaurant',role:'restaurant',w:3,d:3},
    {kind:'rowhouse',label:'Delivery building',role:'house',w:3,d:3},
    {kind:'park',label:'Infrastructure',role:'facility',w:3,d:3},
  ].map(style=>({...style,source:{kind:style.kind,role:style.role,w:style.w,d:style.d,height:architecture.height(style)}}));
  function copyBuilding(style, block, elevated) {
    const model=architecture.create({...style.source,...block,role:block.role || style.role || style.source.role || (style.kind==='shop'?'restaurant':'house')});
    model.position.set(block.x+(block.w-1)/2-CX,elevated,block.y+(block.d-1)/2-CZ);
    return model;
  }
  function buildingMeshBounds(model) {
    model.updateMatrixWorld(true);
    const bounds = new T.Box3();
    model.traverse(part => {
      if(part.isInstancedMesh){if(!part.boundingBox)part.computeBoundingBox();bounds.union(meshBounds.copy(part.boundingBox).applyMatrix4(part.matrixWorld));}
      else if(part.isMesh&&part.visible){if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();bounds.union(meshBounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld));}
    });
    return bounds;
  }
  function buildCustomBuildings(v) {
    v.customBuildings.traverse(o=>{if(o.material?.userData.privateOutline)o.material.dispose();});
    v.customBuildings.clear(); // Shared geometry stays cached; per-building masks are released.
    v.facades=[];
    for (const block of v.map.blocks || []) {
      const model=architecture.create(block);
      model.position.set(block.x+(block.w-1)/2-CX,v.map.elev[block.y*W+block.x]*U*VZ,block.y+(block.d-1)/2-CZ);
      v.customBuildings.add(model);
      v.facades.push({left:block.x-.5,right:block.x+block.w-.5,top:block.y-.5,bottom:block.y+block.d-.5});
    }
  }

  let treeIndex = 0;
  city.traverse(o => {
    for (let parent = o; parent; parent = parent.parent) if (finishedGroups.has(parent)) return;
    if (o.isLineSegments && o.material?.isLineBasicMaterial) { o.material.color.set(artPalette.outline); o.material.opacity = .38; return; }
    if (!o.isMesh || !o.material?.isMeshStandardMaterial) return;
    const p = o.geometry?.parameters, isSphere = o.geometry?.type === 'SphereGeometry', white = o.material.color.getHexString() === 'ffffff';
    if (isSphere && white && p && p.radius >= .18 && !actors.some(a => inside(o, a))) { o.material = toon(foliage[treeIndex++ % foliage.length]); o.scale.multiplyScalar(1.18); return; }
    o.material = toToon(o.material);
  });
  let surfaceLight = null;
  function lightTown(surface) {
    if (surfaceLight === surface) return;
    surfaceLight = surface;
    for (const l of scene.children) {
      if (l.isHemisphereLight) {
        l.color.set(surface ? '#f5f9ff' : '#f6faff');
        l.groundColor.set(surface ? '#e0d9ce' : '#d8e2f0');
        l.intensity = surface ? 1.25 : 1.65;
      }
      if (l.isDirectionalLight) {
        l.color.set(surface ? '#fff1d7' : '#fcfeff');
        l.intensity = surface ? 1.15 : 1.82;
        l.position.set(surface ? -42 : -32, surface ? 46 : 65, surface ? 36 : 26);
        l.shadow.bias = -.0006;
        l.shadow.normalBias = .02;
      }
    }
  }
  { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#c9e5f8'); grd.addColorStop(.6, '#d8edfb'); grd.addColorStop(1, '#e6f3fc'); g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; scene.background = tx; }

  /* ================= panel ================= */
  const style = document.createElement('style');
  style.textContent = `
  .lab-panel{position:fixed;right:16px;top:92px;z-index:10;width:380px;max-height:calc(100dvh - 168px);overflow:auto;padding:14px;background:#fffdf8f7;border:1px solid #d9d2c3;border-radius:14px;box-shadow:0 6px 26px #3a2e1a1a;font-size:13px;color:#1f3a63}
  .lab-panel[hidden]{display:none}.lab-panel h3{font-size:15px;margin:2px 0 8px}.lab-panel h4{font-size:13px;margin:12px 0 6px;color:#1e4f86}
  .lab-panel p{font-size:12px;line-height:1.5;margin:6px 0;color:#5b6f8a}
  .lab-tabs{display:flex;gap:4px;margin-bottom:10px}.lab-tabs button{flex:1;font-size:12.5px;padding:7px 4px;border-radius:9px}
  .lab-tabs button[aria-selected=true]{background:#1f4f8f;color:#fff;border-color:#1f4f8f}
  .lab-panel button,.lab-panel select,.lab-panel input{font-size:12.5px;padding:5px 8px;border-radius:8px}
  .lab-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0}.lab-row label{display:inline-flex;gap:4px;align-items:center;font-size:12.5px}
  .seg{display:inline-flex;border:1.5px solid #c9d3e2;border-radius:9px;overflow:hidden}.seg button{border:0;border-radius:0;background:#fff}.seg button[aria-pressed=true]{background:#1f4f8f;color:#fff}
  .lab-metrics{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:5px;margin:8px 0}.lab-metrics div{background:#f1ede4;border-radius:8px;padding:6px 7px}
  .lab-metrics small{display:block;font-size:10.5px;color:#6a7a90}.lab-metrics strong{font-size:16px;font-variant-numeric:tabular-nums}
  .lab-lin{font-size:11px;color:#6a7a90;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .lab-orders{display:grid;gap:3px;font-size:11.5px}.lab-order{display:grid;grid-template-columns:1fr 70px 34px;gap:6px;align-items:center}
  .lab-order .b{height:6px;background:#e7e1d4;border-radius:4px;overflow:hidden}.lab-order .b i{display:block;height:100%;background:#f0a020}.lab-order.low .b i{background:#e2573b}
  .lab-order .t{text-align:right;font-variant-numeric:tabular-nums;color:#5b6f8a}
  .lab-panel .primary-btn{background:#ffcb45;border:2px solid #e9b22b;color:#5e4413;font-weight:650}
  .lab-tools{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.lab-tools button[aria-pressed=true]{background:#1f4f8f;color:#fff;border-color:#1f4f8f}
  .lab-warn{color:#c2410c;font-size:12px}.lab-ok{color:#15803d;font-size:12px}
  .lab-chart{position:relative}.lab-chart svg{width:100%;height:150px;display:block}.lab-tip{position:absolute;pointer-events:none;background:#1f3a63;color:#fff;font-size:11px;padding:5px 7px;border-radius:7px;white-space:nowrap;display:none;z-index:3}
  .lab-table{width:100%;border-collapse:collapse;font-size:11.5px}.lab-table th,.lab-table td{padding:4px;border-bottom:1px solid #eee8dc;text-align:left;font-variant-numeric:tabular-nums}
  .lab-table tbody tr{cursor:pointer}.lab-table tr.sel{background:#fff1cf}.lab-table tr:hover{background:#f7f3ea}
  .pill{font-size:10.5px;padding:1px 6px;border-radius:999px;background:#e3f4e8;color:#15803d}.pill.no{background:#eeeae2;color:#7a879a}
  .lab-panel.collapsed{width:auto;max-height:none;overflow:visible}.lab-panel.collapsed>*:not(:first-child){display:none}.lab-panel.collapsed h3{display:none}
  @media(max-width:700px){.lab-panel{right:8px;left:8px;width:auto;top:auto;bottom:8px;max-height:46dvh}}
  body.lab-mode{--lab-left:304px;--lab-right:276px;background:#eef1f5}
  body.lab-mode [hidden],.lab-map-controls[hidden],.lab-performance[hidden],.lab-toasts[hidden]{display:none!important}
  body.lab-mode header{top:16px;left:16px;right:auto;width:auto;z-index:15}
  body.lab-mode header .controls{flex-wrap:nowrap;max-width:none;padding:9px;box-shadow:0 4px 20px #2539520a}
  body.lab-mode header button,body.lab-mode header select{font-size:12px;padding:8px 10px}
  body.lab-mode header label{font-size:12px!important}
  body.lab-mode #gameHud{display:none}
  body.lab-mode #map{position:fixed;top:180px;left:var(--lab-left);width:calc(100vw - var(--lab-left) - var(--lab-right));height:calc(100dvh - 196px)!important;border:1px solid #dce2e9;border-radius:16px;overflow:hidden}
  body.lab-mode .game-top{left:calc(var(--lab-left) + 12px);right:calc(var(--lab-right) + 12px);bottom:28px;gap:6px}
  body.lab-mode .game-top span{display:none}
  body.lab-mode .game-top button{padding:7px 10px;font-size:11px}
  .lab-panel{top:180px;bottom:16px;max-height:none;box-shadow:none;background:#fffffff2;border-color:#dce2e9;padding:15px;border-radius:14px}
  .lab-panel h3{font-size:15px;letter-spacing:-.2px;margin:0}
  .lab-panel h4{margin:16px 0 8px;font-size:12px}
  .lab-panel input,.lab-panel select,.lab-panel button{border-color:#d7dfe9}
  .lab-panel .lab-row{gap:6px;margin:10px 0}
  .lab-panel .lab-row label{font-size:11px;color:#667790}
  .lab-build{left:16px;right:auto;width:272px}
  .lab-memory{right:16px;left:auto;width:244px}
  .lab-heading{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px}
  .lab-kicker{font-size:10px;color:#8794a7;letter-spacing:1.5px;text-transform:uppercase}
  .lab-section{padding-top:4px;margin-top:12px;border-top:1px solid #edf0f4}
  .lab-tabs{margin:12px 0 14px;padding:3px;border-radius:9px;background:#f0f3f8}
  .lab-tabs button{border:0;background:transparent;font-size:11px}
  .lab-tabs button[aria-selected=true]{background:#fff;color:#214f91;box-shadow:0 1px 5px #25395215}
  .lab-heat-card{margin:0 0 12px;padding:10px;border:1px solid #e3e8ef;border-radius:10px;background:#f8fafc}
  .lab-heat-card h4{display:flex;align-items:center;justify-content:space-between;margin:0 0 8px;font-size:12px}
  .lab-heat-card h4 small{font-size:9px;font-weight:400;color:#8a98ac}
  .lab-heat-card canvas{display:block;width:100%;height:142px;object-fit:contain;image-rendering:pixelated;background:#f0f3f7;border-radius:5px}
  .lab-map-controls{position:absolute;left:14px;top:14px;z-index:5;display:grid;gap:8px;width:178px;padding:10px;background:#fffffff2;border:1px solid #dbe2ec;border-radius:12px;box-shadow:0 3px 14px #2438550a}
  .lab-map-controls .seg{display:flex;width:100%;border:0;background:#edf1f7;padding:3px;border-radius:7px}
  .lab-map-controls .seg button{flex:1;padding:7px 4px;font-size:11px;background:transparent;border-radius:5px}
  .lab-map-controls .seg button[aria-pressed=true]{background:#214f91;color:#fff}
  .lab-map-controls label{font-size:10px;color:#75859d;display:grid;gap:5px}
  .lab-map-controls select{width:100%;padding:7px;font-size:11px;background:#fff}
  .lab-performance{position:fixed;top:16px;right:16px;z-index:16;display:grid;gap:0;padding:10px 14px;width:min(560px,calc(100vw - 500px));background:#fffffff5;border:1px solid #d7dfe9;border-radius:10px;color:#243f64;box-shadow:0 4px 20px #2539520a}
  .lab-performance-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:5px}
  .lab-metric-row{display:grid;grid-template-columns:26px repeat(5,minmax(0,1fr));align-items:center;column-gap:10px;padding:4px 0;border-top:1px solid #edf0f4}
  .lab-agent-icon{font-size:19px;line-height:1;text-align:center}
  .lab-metric-row small{display:block;font-size:10px;color:#8190a5;white-space:nowrap}
  .lab-metric-row strong{display:block;font-size:16px;line-height:1.3;font-variant-numeric:tabular-nums}
  .lab-performance details{position:relative;font-size:10px}
  .lab-performance summary{color:#7b8ba3;white-space:nowrap;font-size:10px}
  .lab-performance .lab-order-popover{position:absolute;right:0;top:24px;width:320px;padding:14px;background:#fff;border:1px solid #d7dfe9;border-radius:10px;box-shadow:0 5px 24px #25395212}
  .lab-performance .lab-order-popover p{font-size:11px}
  .lab-toasts{position:absolute;right:14px;top:14px;z-index:20;display:grid;gap:7px;max-width:min(280px,calc(100% - 210px));max-height:calc(100% - 28px);overflow:hidden;pointer-events:none;margin:0;padding:0;list-style:none}
  .lab-toast{padding:11px 14px;background:#fffffff5;border:1px solid #e0e5ed;border-left:3px solid #91a8c5;border-radius:10px;box-shadow:0 5px 20px #24385512;font-size:12px;line-height:1.5;color:#435776;animation:lab-toast-in .18s ease-out}
  .lab-toast[data-type=theft],.lab-toast[data-type=timeout]{border-left-color:#df957b}.lab-toast[data-type=delivery]{border-left-color:#80bca1}
  @keyframes lab-toast-in{from{opacity:0;transform:translateY(-7px)}to{opacity:1;transform:translateY(0)}}
  .lab-build .lab-tools{grid-template-columns:repeat(2,1fr);gap:6px}
  .lab-build .lab-tools button{padding:8px 5px;font-size:11px}
  .lab-build .lab-tools button[aria-pressed=true]{background:#e8effa;border-color:#a9bfdf;color:#214f91}
  .lab-counts{display:grid;gap:5px}.lab-count-row{display:grid;grid-template-columns:1fr 28px 42px 28px;gap:4px;align-items:center}
  .lab-count-row input{width:100%;text-align:center;appearance:textfield}.lab-count-row input::-webkit-inner-spin-button{appearance:none}
  .lab-count-row button{padding:4px}.lab-building-options{margin:8px 0 10px}
  .lab-building-options p{margin:6px 0 0;font-size:11px}
  .lab-building-options [data-invalid=true]{color:#9b4141}
  .lab-model-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .lab-model-cards button{display:grid;gap:4px;justify-items:center;min-width:0;padding:3px 3px 6px;font-size:11px;text-align:center}
  .lab-model-cards canvas{display:block;width:100%;height:auto;border-radius:5px;background:#edf2fa}
  .lab-model-cards button[aria-pressed=true]{color:#214f91;border-color:#4778b9;background:#eaf2ff;box-shadow:inset 0 0 0 1px #4778b9}
  .lab-build [data-draft-only]{display:none}body.lab-editing .lab-build [data-draft-only]{display:block}
  body.lab-mode[data-edit-layer=under] .lab-surface-tools,body.lab-mode:not([data-edit-layer=under]) .lab-under-tools{display:none}
  body.lab-editing #labEdit{background:#214f91;color:#fff;border-color:#214f91}
  .lab-panel.collapsed.lab-memory{width:64px;padding:10px;bottom:auto}.lab-panel.collapsed.lab-memory .lab-heading{margin:0}.lab-panel.collapsed.lab-memory h3{display:none}
  body.lab-mem-collapsed{--lab-right:96px}
  @media(min-width:761px) and (max-width:1200px){body.lab-mode{--lab-left:258px;--lab-right:244px}.lab-build{width:226px}.lab-memory{width:212px}.lab-performance{top:76px;left:16px;right:16px;width:auto;min-height:58px}.lab-panel{top:242px}body.lab-mode #map{top:242px;height:calc(100dvh - 258px)!important}.lab-toasts{top:14px}}
  @media(max-width:760px){body.lab-mode{--lab-left:0px;--lab-right:0px}body.lab-mode header{left:8px;right:8px;top:174px;width:auto}body.lab-mode header .controls{padding:6px;gap:4px;flex-wrap:wrap;width:100%}body.lab-mode header button,body.lab-mode header select{padding:6px 8px;font-size:11px}.lab-performance{left:8px;right:8px;top:8px;width:auto;padding:10px;gap:0;grid-template-columns:1fr}.lab-metric-row{grid-template-columns:22px repeat(5,minmax(0,1fr));gap:5px;padding:6px 0}.lab-agent-icon{font-size:16px}.lab-metric-row small{font-size:8px}.lab-metric-row strong{font-size:14px}.lab-performance .lab-kicker{font-size:8px}.lab-panel{top:auto;bottom:8px;max-height:34dvh;padding:10px;font-size:11px;min-width:0}.lab-build{left:8px;right:auto;width:calc(50vw - 12px)}.lab-memory{right:8px;left:auto;width:calc(50vw - 12px)}.lab-panel h3{font-size:12px}.lab-heading{gap:4px;margin-bottom:8px}.lab-heading button{padding:4px;font-size:10px}.lab-memory .lab-tabs button{font-size:10px}.lab-heat-card{padding:6px}.lab-heat-card canvas{height:112px}.lab-heat-card h4 small{display:none}body.lab-mode #map{left:0;top:242px;width:100vw;height:calc(66dvh - 250px)!important;border-radius:0;border-inline:0}.lab-map-controls{left:8px;top:8px;width:164px;padding:7px}.lab-map-controls .seg button{font-size:10px;padding:5px 2px}.lab-map-controls select{font-size:10px;padding:5px}.lab-toasts{right:8px;top:8px;max-width:calc(100% - 190px);max-height:calc(100% - 16px)}.lab-toast{padding:7px 9px;font-size:10px}body.lab-mode .game-top{left:8px;right:8px;bottom:calc(34dvh + 20px)}.lab-build .lab-tools{grid-template-columns:1fr}.lab-performance .lab-order-popover{right:-6px;width:min(320px,calc(100vw - 24px))}}

  /* One shared right rail aligns the performance and memory cards exactly. */
  body.lab-mode{--lab-rail-width:clamp(300px,25vw,480px);--lab-left:304px;--lab-right:calc(var(--lab-rail-width) + 32px)}
  .lab-right-rail{position:fixed;top:16px;right:16px;bottom:16px;width:var(--lab-rail-width);z-index:16;display:grid;grid-template-rows:auto minmax(0,1fr);gap:12px;min-height:0}
  .lab-right-rail>.lab-performance{position:relative;top:auto;right:auto;left:auto;bottom:auto;width:100%;min-height:0;padding:10px 12px}
  .lab-right-rail>.lab-panel.lab-memory,.lab-right-rail>.lab-panel.lab-memory.collapsed{position:relative;top:auto;right:auto;left:auto;bottom:auto;width:100%;max-height:none;min-height:0;overflow:auto}
  body.lab-mem-collapsed .lab-right-rail{grid-template-rows:auto auto;align-content:start}
  .lab-right-rail .lab-metric-row{grid-template-columns:22px repeat(5,minmax(0,1fr));column-gap:6px}
  .lab-right-rail .lab-metric-row small{font-size:9px}
  .lab-right-rail .lab-metric-row strong{font-size:15px}
  .lab-right-rail .lab-agent-icon{font-size:18px}
  body.lab-mode #map{top:80px;height:calc(100dvh - 96px)!important}
  .lab-panel.lab-build{top:80px;bottom:16px;width:272px;max-height:none}
  .lab-heat-card canvas{height:clamp(115px,18dvh,210px)}
  @media(min-width:761px) and (max-width:1100px){body.lab-mode{--lab-left:258px}.lab-panel.lab-build{width:226px}}
  @media(max-width:760px){body.lab-mode{--lab-left:0px;--lab-right:0px;--lab-rail-width:calc(50vw - 12px)}body.lab-mode header{top:8px;left:8px;right:8px}.lab-right-rail{right:8px;top:auto;bottom:8px;height:34dvh;gap:8px}.lab-right-rail>.lab-performance{padding:7px}.lab-right-rail .lab-performance-heading{gap:4px}.lab-right-rail .lab-kicker{font-size:8px}.lab-right-rail .lab-performance summary{font-size:8px}.lab-right-rail .lab-metric-row{grid-template-columns:16px repeat(5,minmax(0,1fr));gap:3px;padding:4px 0}.lab-right-rail .lab-metric-row small{font-size:7px;white-space:normal}.lab-right-rail .lab-metric-row strong{font-size:11px}.lab-right-rail .lab-agent-icon{font-size:13px}.lab-panel.lab-build{top:auto;bottom:8px;width:calc(50vw - 12px);max-height:34dvh}body.lab-mode #map{top:76px;height:calc(66dvh - 84px)!important}.lab-heat-card canvas{height:112px}}

  .compare-intro{padding:0 2px 10px}
  .compare-live{font-size:11px;line-height:1.6;color:#647b98}
  .compare-card{border:1px solid #e0e6ee;border-radius:11px;background:#f8fafc;padding:11px;margin-bottom:12px}
  .compare-card h4{margin:0 0 9px;font-size:12px;color:#294b79}
  .compare-preview{position:relative;height:130px;overflow:hidden;border-radius:7px;background:linear-gradient(145deg,#e5edf5,#eef0eb)}
  .compare-preview img{width:100%;height:100%;display:block;object-fit:cover}
  .compare-placeholder{height:100%;display:grid;place-items:center;color:#8799af;font-size:11px}
  .compare-score-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0 6px}
  .compare-name{font-size:11px;font-weight:600;line-height:1.5;overflow-wrap:anywhere}
  .compare-score{font-size:25px;font-weight:650;font-variant-numeric:tabular-nums;color:#285a91}
  .compare-state{font-size:10px;color:#8795a7}
  .lab-panel .compare-detail{font-size:11px;line-height:1.6;margin:8px 0}
  .lab-panel .compare-meta{font-size:10px;line-height:1.5;color:#8995a6}
  .compare-card button{width:100%;font-size:11px;padding:7px;margin-top:5px}
  .lab-panel .compare-note{font-size:10px;line-height:1.6;color:#8292a8}

  `;
  document.head.appendChild(style);
  const Skin = window.BluehavenSkin; Skin.installStyle();
  // Labels painted before the web fonts arrived are repainted once they load.
  document.fonts?.load?.('18px "Jersey 25"')?.then(() => scene.traverse(o => { const im = o.isSprite && o.material?.map?.image; if (im?._label) { UI.paintPlaceLabel(im, ...im._label); o.material.map.needsUpdate = true; } if(o.isSprite&&o.userData?.text)o.userData.text=null; }));
  const oldPanel = $('agentPanel'), panel = document.createElement('div'); panel.id = 'agentPanel'; panel.className = 'lab-panel'; oldPanel.replaceWith(panel);
  const buildPanel=document.createElement('aside');buildPanel.id='labBuildPanel';buildPanel.className='lab-panel lab-build';document.body.appendChild(buildPanel);
  buildPanel.setAttribute('aria-label','Environment selection and city generation');
  const participantTypes = [['robot', 'Deliver robots'], ['person', 'Pedestrians'], ['rat', 'Rats']];
  const thumbWidth = 224, thumbHeight = 144;
  buildPanel.innerHTML=`<div class="lab-heading"><h3>Environment</h3></div>
    <div class="lab-row"><b id="labName"></b></div><div class="lab-lin" id="labLin"></div>
    <h4>Town generator</h4><div class="lab-row"><label>Seed <input type="number" id="labSeed" value="12" min="0" style="width:64px"></label><button id="labGen">Generate</button><button id="labRand" title="Random seed">🎲</button></div>
    <div class="lab-row"><button id="labOrig">Reset</button><button id="labEdit">Edit</button></div>
    <div class="lab-count-row lab-order-volume"><label>Orders / min</label><button id="fewerOrders" aria-label="Fewer orders">−</button><output id="orderRate">10</output><button id="moreOrders" aria-label="More orders">+</button></div>
    <div data-edit-only><h4>Agent</h4>
    <div class="lab-counts">${participantTypes.map(([type, name]) => '<div class="lab-count-row"><label for="count-' + type + '">' + name + '</label>' +
      '<button type="button" data-count="' + type + '" data-delta="-1" aria-label="Fewer ' + name.toLowerCase() + '">−</button>' +
      '<input type="number" id="count-' + type + '" min="0" max="' + L.MAX_ACTOR_COUNT + '" step="1">' +
      '<button type="button" data-count="' + type + '" data-delta="1" aria-label="More ' + name.toLowerCase() + '">+</button></div>').join('')}</div></div>
    <div class="lab-row" data-draft-only><button id="bSave" class="primary-btn">Save</button></div>
    <div class="lab-section" data-edit-only>  <section data-build-tools>
    <div class="lab-surface-tools"><h4>Buildings</h4>
      <div class="lab-model-cards" role="group" aria-label="Building models"><button type="button" id="placeCharger" aria-pressed="false"><span style="font-size:48px">⚡</span><span>Charging station</span></button>${buildStyles.map(style =>
        '<button type="button" data-model="' + style.kind + '" aria-pressed="false"><canvas aria-hidden="true" width="' + thumbWidth +
        '" height="' + thumbHeight + '"></canvas><span>' + style.label + '</span></button>').join('')}</div>
      <button type="button" id="deleteBuilding" data-tool="delete-building" aria-pressed="false" style="width:100%;margin-top:8px">Delete</button>
      <h4>Water</h4><div class="lab-tools" data-group="g"></div>
    </div>
    <div class="lab-under-tools"><h4>Underground</h4><div class="lab-tools" data-group="u"></div></div>
    <p id="editStatus" role="status" hidden></p>
  </section>
</div>`;
  panel.classList.add('lab-memory');panel.setAttribute('aria-label','Learning map');
  panel.innerHTML=`<div class="lab-heading"><h3>Learning map</h3></div>
    <div class="lab-tabs" role="tablist"><button role="tab" data-tab="sim">Learning map</button><button role="tab" data-tab="compare">Compare</button></div>
    <section data-pane="sim" aria-label="Live 2D memory heatmaps">
      <article class="lab-heat-card" id="labDistances"><h4>Distances </h4>
        <p style="font-size:11px;margin:4px 0">🟠 Euclidean &nbsp; 🔵 Planned route</p>
        <select id="distanceAgent" aria-label="Agent distances"></select><div id="distanceAgentTarget"></div><div id="distanceAgentValue"></div>
      </article>
      <article class="lab-heat-card"><h4>Robot <small>MEMORY</small></h4><canvas id="labRobotHeat" width="192" height="228" role="img" aria-label="Robot memory heatmap"></canvas></article>
      <article class="lab-heat-card"><h4>Rat <small>MEMORY</small></h4><canvas id="labRatHeat" width="192" height="228" role="img" aria-label="Rat memory heatmap"></canvas></article>
    </section>
  <section data-pane="compare" hidden><div class="compare-intro"><p>Fitness = success rate × 100 − average delivery time (seconds) ÷ 10.</p><div id="compareLive" class="compare-live" role="status"></div></div><article id="compare-best" class="compare-card"><h4>🏆 Best so far</h4><div class="compare-preview"><img alt="Static preview of the best environment" hidden><div class="compare-placeholder">Environment snapshot</div></div><div class="compare-score-row"><span class="compare-name">No record yet</span><strong class="compare-score">—</strong></div><button disabled>Run again in main map</button></article><article id="compare-previous" class="compare-card"><h4>↶ Previous environment</h4><div class="compare-preview"><img alt="Static preview of the previous environment" hidden><div class="compare-placeholder">Environment snapshot</div></div><div class="compare-score-row"><span class="compare-name">No record yet</span><strong class="compare-score">—</strong></div><button disabled>Run again in main map</button></article><p id="compareNote" class="compare-note"></p></section>
`;
  const performancePanel=document.createElement('section');performancePanel.id='labPerformance';performancePanel.className='lab-performance';performancePanel.setAttribute('aria-label','Performance');
  performancePanel.innerHTML=`<div class="lab-performance-heading"><span class="lab-kicker">PERFORMANCE</span><details><summary>Orders & status</summary><div class="lab-order-popover"><div id="labOrders" class="lab-orders"></div></div></details></div>
    <div class="lab-metric-row" role="group" aria-label="Robot performance"><span class="lab-agent-icon" role="img" aria-label="Robot">🤖</span><div><small>Delivered</small><strong id="mDelivered">0</strong></div><div><small>Stolen</small><strong id="mStolen">0</strong></div><div><small>Timed out</small><strong id="mTimeout">0</strong></div><div><small>Success</small><strong id="mSr">—</strong></div><div><small>Avg delivery</small><strong id="mAv">—</strong></div></div>
    <div class="lab-metric-row" role="group" aria-label="Rat performance"><span class="lab-agent-icon" role="img" aria-label="Rat">🐀</span><div><small>Holes dug</small><strong id="mDug">0</strong></div><div><small>Meals stolen</small><strong id="mThefts">0</strong></div></div>
    <div class="lab-metric-row" role="group" aria-label="Pedestrian performance"><span class="lab-agent-icon" role="img" aria-label="Pedestrian">🚶</span><div><small>Rats shooed</small><strong id="mShoos">0</strong></div><div><small>Holes filled</small><strong id="mPlugged">0</strong></div></div>`;
  performancePanel.innerHTML=Skin.PERF_HTML;Skin.enhanceBuild(buildPanel);
  const rightRail=document.createElement('div');rightRail.id='labRightRail';rightRail.className='lab-right-rail';rightRail.setAttribute('aria-label','Performance and learning map');rightRail.append(performancePanel,panel);document.body.appendChild(rightRail);
  const ordersPanel=document.createElement('aside');ordersPanel.id='labOrdersPanel';ordersPanel.className='lab-panel lab-orders-panel';ordersPanel.setAttribute('aria-label','Orders');
  ordersPanel.innerHTML='<div class="lab-heading"><h3>Orders</h3></div><div class="lab-panel-scroll"><div id="labOrders" class="lab-orders"></div></div>';
  document.body.appendChild(ordersPanel);
  for(const container of [buildPanel,panel]){
    const heading=container.querySelector('.lab-heading'),body=document.createElement('div');body.className='lab-panel-scroll';
    const actions=container.querySelector('[data-draft-only]');
    for(const child of [...container.children])if(child!==heading&&child!==actions)body.appendChild(child);
    container.appendChild(body);if(actions){actions.classList.add('lab-build-actions');container.appendChild(actions);}
  }
  const environmentOwn=buildPanel.querySelector('.lab-panel-scroll');environmentOwn.id='environmentOwn';
  const environmentTabs=document.createElement('div');environmentTabs.className='environment-tabs';environmentTabs.setAttribute('role','tablist');environmentTabs.setAttribute('aria-label','Environment source');
  environmentTabs.innerHTML='<button id="selectNYC" role="tab" aria-controls="environmentNYC" aria-selected="false">Select in NYC</button><button id="buildOwn" role="tab" aria-controls="environmentOwn" aria-selected="true">Build my own</button>';
  buildPanel.querySelector('.lab-heading').after(environmentTabs);
  const environmentNYC=document.createElement('div');environmentNYC.id='environmentNYC';environmentNYC.className='lab-panel-scroll';environmentNYC.hidden=true;buildPanel.appendChild(environmentNYC);
  let nycUI=null,ownEnvironmentMap=null,ownEnvironmentDraft=null;app.environmentMode='own';app.nycPicking=false;
  function environmentMode(mode){
    app.environmentMode=mode;const nyc=mode==='nyc';environmentOwn.hidden=nyc;environmentOwn.inert=nyc;environmentNYC.hidden=!nyc;
    document.body.classList.toggle('environment-nyc',nyc);$('selectNYC').setAttribute('aria-selected',String(nyc));$('buildOwn').setAttribute('aria-selected',String(!nyc));app.running=false;
    if(nyc){nycUI?.show();}else{nycUI?.hide();if(V.S.map.nyc&&ownEnvironmentMap){loadTown(ownEnvironmentMap);if(ownEnvironmentDraft?.editing){replaceDraft(ownEnvironmentDraft.map);setTab('build');}ownEnvironmentMap=null;ownEnvironmentDraft=null;}}
    control();
  }
  $('selectNYC').onclick=()=>environmentMode('nyc');$('buildOwn').onclick=()=>environmentMode('own');
  const perfBody=document.createElement('div');perfBody.className='lab-perf-body';
  for(const child of [...performancePanel.children])if(!child.classList.contains('lab-performance-heading'))perfBody.appendChild(child);
  performancePanel.appendChild(perfBody);
  const dockPanels=[{el:buildPanel,side:'left',name:'Environment'},{el:performancePanel,side:'right',name:'Performance'},{el:panel,side:'right',name:'Learning map'}];
  for(const dock of dockPanels){
    dock.button=document.createElement('button');dock.button.className='lab-dock-arrow';dock.button.type='button';dock.button.dataset.panel=dock.el.id;dock.button.setAttribute('aria-controls',dock.el.id);document.body.appendChild(dock.button);
    dock.button.onclick=()=>{
      dock.closed=!dock.closed;dock.el.classList.toggle('lab-side-hidden',dock.closed);
      dock.el.inert=!!dock.closed;dock.el.setAttribute('aria-hidden',String(!!dock.closed));
      document.body.classList.toggle('lab-build-hidden',!!dockPanels[0].closed);syncDockButtons();
    };
  }
  function syncDockButtons(){
    const width=window.innerWidth||document.documentElement.clientWidth||1280,height=window.innerHeight||900;
    for(const dock of dockPanels){
      if(dock.closed){dock.el.style.transform='none';dock.el.style.visibility='hidden';}
      else{dock.el.style.transform='none';dock.el.style.visibility='';}
      const rect=dock.el.getBoundingClientRect();
      const shift=dock.side==='left'?-rect.right-18:width-rect.left+18;
      if(dock.closed)dock.el.style.transform='translateX('+shift+'px)';
      let top=Math.max(16,Math.min(height-48,rect.top+rect.height/2-17));
      const left=dock.closed?(dock.side==='left'?4:width-26):(dock.side==='left'?rect.right-2:rect.left-22);
      dock.button.style.left=Math.max(4,Math.min(width-26,left))+'px';dock.button.style.top=top+'px';
      dock.button.textContent=dock.side==='left'?(dock.closed?'›':'‹'):(dock.closed?'‹':'›');
      dock.button.setAttribute('aria-expanded',String(!dock.closed));dock.button.setAttribute('aria-label',(dock.closed?'Show ':'Hide ')+dock.name);dock.button.title=(dock.closed?'Show ':'Hide ')+dock.name;
    }
  }
  window.addEventListener?.('resize',syncDockButtons);
  const eventPanel=document.createElement('ol');eventPanel.id='labToasts';eventPanel.className='lab-toasts';eventPanel.setAttribute('aria-label','Recent events');eventPanel.setAttribute('aria-live','polite');eventPanel.setAttribute('aria-relevant','additions');
  const host=$('map');host.style.position='relative';host.appendChild(eventPanel);const mapControls=document.createElement('div');mapControls.className='lab-map-controls';
  mapControls.innerHTML=`<div class="seg" id="labView" role="group" aria-label="Map level"><button data-v="surface">Surface</button><button data-v="under">Underground</button></div>
    <label>Learning map<select id="labLayer" aria-label="Learning map"><option value="surface">None · Town</option><option value="robotMap">Robot</option><option value="ratMap">Rat</option></select></label>`;host.appendChild(mapControls);
  // The town captures pointers for orbit/picking. Embedded controls must own their gestures,
  // otherwise pointer capture retargets button clicks to the map before onclick can run.
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel','keydown','keyup']){
    mapControls.addEventListener(type,event=>event.stopPropagation());
  }


  /* ================= static town parts that follow the terrain ================= */
  const labRoot = new T.Group(); city.add(labRoot);
  const neutral = color => new T.MeshLambertMaterial({ color });
  const mats = { stone: neutral('#f7faff'), deck: neutral(milkyWhite), rail: blueTrim, found: Dio.shadedMaterial(T), water: Art.waterMaterial(T) };
  function tbox(parent, material, w, h, d, x, top, y) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), material); m.position.set(x - CX, top - h / 2, y - CZ); m.receiveShadow = m.castShadow = true; parent.add(m); }
  function rails(piece, tile, terrain) {
    const { x, y } = tile;
    for (const side of [-1, 1]) {
      if (terrain.at({ x: x + side, y })?.crossing === tile.crossing) continue;
      const edge = x + side * .46, low = terrain.elevation({ x, y: y - .5 }, tile) + .32, high = terrain.elevation({ x, y: y + .5 }, tile) + .32;
      const beam = new T.Mesh(new T.BoxGeometry(.055, .055, Math.hypot(1, high - low)), mats.rail); beam.position.set(edge - CX, (low + high) / 2, y - CZ); beam.rotation.x = -Math.atan2(high - low, 1); piece.add(beam);
      for (const end of [-.37, .37]) tbox(piece, mats.rail, .06, .34, .06, edge, terrain.elevation({ x, y: y + end }, tile) + .33, y + end);
    }
  }
  function arch(piece, tile, deck) {
    const { x, y } = tile, bottom = deck - .12, p = new T.Shape();
    p.moveTo(-.5, -.35); p.lineTo(-.5, bottom); p.lineTo(.5, bottom); p.lineTo(.5, -.35); p.lineTo(.43, -.35); p.lineTo(.43, .1); p.bezierCurveTo(.43, .85, -.43, .85, -.43, .1); p.lineTo(-.43, -.35); p.closePath();
    const m = new T.Mesh(new T.ExtrudeGeometry(p, { depth: 1, bevelEnabled: false, curveSegments: 20 }), whiteGlass);
    m.rotation.y = Math.PI / 2; m.position.set(x - .5 - CX, 0, y - CZ); m.receiveShadow = true;
    piece.add(m); m.updateWorldMatrix(true, false);
    setGlassHeight(m, -.35, bottom + .35);
  }
  // Smooth the sampled course while respecting the same building setback as the generator.
  function smoothRiverCenter(map) {
    if (!map.river || map.river.some((y, x) => {
      const kind = map.surface[Math.round(y) * W + x];
      return (kind !== 'water' && kind !== 'bridge') || L.riverClearance(map, x, y) < L.RIVER_CLEARANCE;
    })) return null;
    const rowAt = x => map.river[Math.max(0, Math.min(W - 1, x))];
    return x => {
      const left = Math.floor(x), t = x - left;
      const a = rowAt(left - 1), b = rowAt(left), c = rowAt(left + 1), d = rowAt(left + 2);
      const linear = b + (c - b) * t;
      const bend = .5 * ((c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2
        + (3 * b - a - 3 * c + d) * t ** 3) + b;
      return L.riverClearance(map, x, bend) >= L.RIVER_CLEARANCE ? bend : linear;
    };
  }

  const waterHeight = -.145;
  function buildRiverVisual(v) {
    const {map, river} = v;
    disposeTree(river);
    river.clear();
    const terrain = v.crossings = BluehavenTerrain.createFromMap(map, R.cellSize);
    const surfaces=[];
    const addBridge=(x,y,w,length,axis,peak)=>{
      const model=architecture.create({name:'Wooden bridge',role:'bridge',kind:'bridge',w,d:length,deckHeight:peak});
      if(axis==='x')model.rotation.y=Math.PI/2;model.position.set(x-CX,0,y-CZ);river.add(model);surfaces.push({x,y,w,length,axis,peak});
    };
    const custom=new Set((map.customBridges||[]).flatMap(bridge=>bridge.cells)),groups=new Map();
    for(const tile of terrain.cells.values())if(tile.kind==='bridge'&&!custom.has(tile.y*W+tile.x)){
      if(!groups.has(tile.crossing))groups.set(tile.crossing,[]);groups.get(tile.crossing).push(tile);
    }
    for(const [crossing,tiles] of groups){const xs=tiles.map(t=>t.x);addBridge((Math.min(...xs)+Math.max(...xs))/2,crossing.row,Math.max(...xs)-Math.min(...xs)+1,3,'y',crossing.height);}
    for(const bridge of map.customBridges||[]){
      const x=bridge.cells.reduce((sum,i)=>sum+i%W,0)/bridge.cells.length,y=bridge.cells.reduce((sum,i)=>sum+Math.floor(i/W),0)/bridge.cells.length;
      addBridge(x,y,1,bridge.cells.length+1,bridge.axis,Math.max(...bridge.cells.map(i=>map.elev[i]*U)));
    }
    v.bridgeSurfaces=surfaces;
    const oldElevation=terrain.elevation;
    terrain.elevation=(point,tile)=>{
      const span=surfaces.find(b=>Math.abs((b.axis==='x'?point.y:point.x)-(b.axis==='x'?b.y:b.x))<=b.w/2&&Math.abs((b.axis==='x'?point.x:point.y)-(b.axis==='x'?b.x:b.y))<=b.length/2);
      if(!span)return oldElevation(point,tile);
      const z=(span.axis==='x'?point.x-span.x:point.y-span.y);return .035+(span.peak-.035)*Math.sin(Math.PI*(z/span.length+.5));
    };
    // Extend the water slightly into its sloping banks and let the terrain cut the shoreline.
    const wet = (x, y) => {
      if (x < 0 || x >= W || y < 0 || y >= H) return false;
      const tile = map.surface[y * W + x];
      return tile === 'water' || tile === 'bridge';
    };
    const vertices = [], step = 1 / SUB, shoreMargin = [-.22, .22];
    const corner = (x, y) => [x - CX, waterHeight, y - CZ];
    for (let j = 0; j < H * SUB; j++) for (let i = 0; i < W * SUB; i++) {
      const x = i * step - .5, y = j * step - .5, mx = x + step / 2, my = y + step / 2;
      const nearWater = v.riverCenter ? Math.abs(my - v.riverCenter(mx)) < 1.1
        : shoreMargin.some(dx => shoreMargin.some(dy => wet(Math.round(mx + dx), Math.round(my + dy))));
      if (!nearWater) continue;
      const a = corner(x, y), b = corner(x + step, y), c = corner(x, y + step), d = corner(x + step, y + step);
      vertices.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
    if (vertices.length) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      geometry.computeVertexNormals();
      const water = new T.Mesh(geometry, mats.water);
      water.receiveShadow = true;
      river.add(water);
    }
    v.fishSpots = [];
    const open = (x, y) => wet(x, y) && map.surface[y * W + x] === 'water';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!open(x, y)) continue;
      if (v.riverCenter) {
        if (open(x - 1, y) && open(x + 1, y) && Math.abs(v.riverCenter(x - .5) - v.riverCenter(x + .5)) < .34) {
          v.fishSpots.push({x: x - CX, z: v.riverCenter(x) - CZ, axis: 0});
        }
      } else if (open(x - 1, y) && open(x + 1, y)) v.fishSpots.push({x: x - CX, z: y - CZ, axis: 0});
      else if (open(x, y - 1) && open(x, y + 1)) v.fishSpots.push({x: x - CX, z: y - CZ, axis: Math.PI / 2});
    }
  }

  const riverLife = new T.Group(); labRoot.add(riverLife);
  // One decorative fish at a time, in open water away from both bridge spans.
  const fish = new T.Group();
  const fishBlue = new T.MeshStandardMaterial({ color: '#678fcb', roughness: .38, emissive: '#244566', emissiveIntensity: .38 });
  const fishBody = new T.Mesh(new T.SphereGeometry(1, 12, 8), fishBlue);
  fishBody.scale.set(.17, .075, .058);
  const fishTail = new T.Mesh(new T.ConeGeometry(.078, .145, 3), fishBlue);
  fishTail.rotation.z = -Math.PI / 2; fishTail.position.x = -.187;
  fish.add(fishBody, fishTail);
  const rippleMaterial = new T.MeshBasicMaterial({ color: '#eff7ff', transparent: true, depthWrite: false });
  const ripple = new T.Mesh(new T.RingGeometry(.8, 1, 24), rippleMaterial);
  ripple.rotation.x = -Math.PI / 2; ripple.renderOrder = 2;
  fish.visible = ripple.visible = false;
  riverLife.add(fish, ripple);
  let fishSeed = Date.now() >>> 0;
  function fishRandom() {
    fishSeed = (Math.imul(fishSeed, 1664525) + 1013904223) >>> 0;
    return fishSeed / 4294967296;
  }
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let nextJump = null, jump = null, fishMapKey = null;
  function animateFish(v, now) {
    if (fishMapKey !== v.map._key) {
      fishMapKey = v.map._key;
      nextJump = null;
      jump = null;
      fish.visible = ripple.visible = false;
    }
    if (reducedMotion?.matches || !v.fishSpots.length) { fish.visible = ripple.visible = false; return; }
    if (nextJump === null) nextJump = now + 1800 + fishRandom() * 1800;
    if (now >= nextJump) {
      const spot = v.fishSpots[Math.floor(fishRandom() * v.fishSpots.length)];
      const angle = spot.axis + (fishRandom() < .5 ? Math.PI : 0);
      jump = { ...spot, start: now, angle, dx: Math.cos(angle), dz: -Math.sin(angle) };
      nextJump = now + 3800 + fishRandom() * 4600;
    }
    if (!jump) return;
    const t = (now - jump.start) / 730;
    fish.visible = t < 1;
    if (fish.visible) {
      const along = .94 * t - .47;
      fish.position.set(jump.x + jump.dx * along, waterHeight + 2.75 * t * (1 - t), jump.z + jump.dz * along);
      fish.rotation.y = jump.angle;
      fish.rotation.z = Math.atan2(2.75 * (1 - 2 * t), .94) * .82;
    }
    const wave = (t - 1) / .72;
    ripple.visible = wave >= 0 && wave < 1;
    if (ripple.visible) {
      ripple.position.set(jump.x + jump.dx * .47, waterHeight + .018, jump.z + jump.dz * .47);
      ripple.scale.setScalar(.08 + wave * .28);
      rippleMaterial.opacity = .65 * (1 - wave);
    }
  }

  const pedGroups = [...pedestrians.values()].map(p => p.group);
  const skip = new Set([...tiles, ...buildings, ...sites, bot, rat, ...pedGroups, labRoot]);
  const liftables = [], sheets = [], tmpBox = new T.Box3(), tmpV = new T.Vector3();
  for (const o of [...city.children]) {
    if (skip.has(o)) continue;
    if (o.isGroup) { if (o.position.lengthSq() < 1e-6) { if (o.children.length > 20) for (const c of o.children) liftables.push(c); } else liftables.push(o); continue; }
    if (o.isMesh) { tmpBox.setFromObject(o).getSize(tmpV); if (Math.max(tmpV.x, tmpV.z) > 5 || tmpV.y < .07) { sheets.push(o); continue; } }
    if (o.isMesh || o.isSprite) liftables.push(o);
  }
  const riverProps = new Map();
  for (const object of riverDecor) {
    tmpBox.setFromObject(object);
    const x = object.position.x + CX, y = object.position.z + CZ;
    riverProps.set(object, {
      x, y,
      west: tmpBox.min.x - object.position.x, east: tmpBox.max.x - object.position.x,
      north: tmpBox.min.z - object.position.z, south: tmpBox.max.z - object.position.z,
    });
  }
  for (const o of [...liftables, ...buildings]) o.userData.baseY = o.position.y;

  /* ================= terrain heights ================= */
  function cellH(map, i, gridBed) { const s = map.surface[i]; if (s === 'water' || s === 'bridge') return gridBed ? -.34 : 0; if (s === 'stairs') return 0; return map.elev[i] * U * VZ; }
  const smooth = t => t * t * (3 - 2 * t);
  function heightAt(map, x, y, gridBed = true) { // smooth interpolation between cell centres: exact at centres, gentle slopes between
    const fx = Math.max(0, Math.min(W - 1, x)), fy = Math.max(0, Math.min(H - 1, y)), x0 = Math.min(W - 2, Math.floor(fx)), y0 = Math.min(H - 2, Math.floor(fy));
    const sx = smooth(fx - x0), sy = smooth(fy - y0), h = (i, j) => cellH(map, (y0 + j) * W + x0 + i, gridBed);
    return (h(0, 0) * (1 - sx) + h(1, 0) * sx) * (1 - sy) + (h(0, 1) * (1 - sx) + h(1, 1) * sx) * sy;
  }
  function terrainSurfaceHeight(v, x, y) {
    const width = W * SUB + 1, height = H * SUB + 1;
    const px = Math.max(0, Math.min(width - 1, (x + .5) * SUB));
    const py = Math.max(0, Math.min(height - 1, (y + .5) * SUB));
    const col = Math.min(width - 2, Math.floor(px)), row = Math.min(height - 2, Math.floor(py));
    const u = px - col, w = py - row, positions = v.terrain.geometry.getAttribute('position');
    const i = row * width + col;
    const a = positions.getY(i), b = positions.getY(i + 1);
    const c = positions.getY(i + width), d = positions.getY(i + width + 1);
    return u + w <= 1 ? a + (b - a) * u + (c - a) * w
      : d + (c - d) * (1 - u) + (b - d) * (1 - w);
  }
  function fitRiverProps(v) {
    const {map, riverCenter} = v;
    const sites = new Map();
    if(map.nyc)return sites;
    const offsets = [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5],
      [1, 0], [-1, 0], [0, 1], [0, -1], [.75, .75], [-.75, -.75], [.75, -.75], [-.75, .75]];
    const objects = [...riverProps.keys()].sort((a, b) => Number(b === fountain) - Number(a === fountain));
    for (const object of objects) {
      const footprint = riverProps.get(object);
      for (const [dx, dy] of offsets) {
        const x = footprint.x + dx, y = footprint.y + dy;
        const left = x + footprint.west - .045, right = x + footprint.east + .045;
        const top = y + footprint.north - .045, bottom = y + footprint.south + .045;
        if (left < -.5 || right > W - .5 || top < -.5 || bottom > H - .5) continue;
        let dry = true;
        for (let ty = Math.round(top); ty <= Math.round(bottom) && dry; ty++) {
          for (let tx = Math.round(left); tx <= Math.round(right); tx++) {
            const ground = map.surface[ty * W + tx];
            if (ground !== 'road' && ground !== 'grass') { dry = false; break; }
          }
        }
        if (!dry || (riverCenter && [left, x, right].some(tx => {
          const riverY = riverCenter(tx);
          return bottom > riverY - .63 && top < riverY + .63;
        }))) continue;
        if ([...sites.values()].some(s => left < s.right && right > s.left && top < s.bottom && bottom > s.top)) continue;
        const heights = [terrainSurfaceHeight(v, left, top), terrainSurfaceHeight(v, left, bottom),
          terrainSurfaceHeight(v, right, top), terrainSurfaceHeight(v, right, bottom)];
        if (Math.max(...heights) - Math.min(...heights) > .16) continue;
        sites.set(object, {x, y, left, right, top, bottom});
        break;
      }
    }
    return sites;
  }
  let liftedFor = null, legacyHidden = false;
  function applyTown(v) {
    const map = v?.map, lab = !!v;
    if (lab !== legacyHidden) { legacyHidden = lab; for (const t of tiles) t.visible = !lab; for (const s of sites) s.visible = !lab; for (const s of sheets) s.visible = !lab; for (const tree of legacyTrees) tree.visible = !lab; }
    const key = map ? map._key : null; if (key === liftedFor) return; liftedFor = key;
    for (const b of buildings) { b.visible=!lab; const blk = map?.blocks?.find(k => k.name === b.userData.name); b.position.y = b.userData.baseY + (blk ? map.elev[blk.y * W + blk.x] * U * VZ : 0); }
    for (const o of liftables) {
      if(map?.nyc){if(!Object.hasOwn(o.userData,'beforeNYCVisible'))o.userData.beforeNYCVisible=o.visible;o.visible=false;continue;}
      if(Object.hasOwn(o.userData,'beforeNYCVisible')){o.visible=o.userData.beforeNYCVisible;delete o.userData.beforeNYCVisible;}
      if (riverProps.has(o)) {
        const site = v ? v.propSites.get(o) : riverProps.get(o);
        o.visible = !!site;
        if (site) o.position.set(site.x - CX, o.userData.baseY + (v ? terrainSurfaceHeight(v, site.x, site.y) : 0), site.y - CZ);
        continue;
      }
      o.getWorldPosition(tmpV);
      if (o.userData.workshopOnly) o.visible = !map;
      o.position.y = o.userData.baseY + (v ? Math.max(0, terrainSurfaceHeight(v, tmpV.x + CX, tmpV.z + CZ)) : 0);
    }
  }

  /* ================= per-town visual layer ================= */
  const CLASS = { road: artPalette.paving, grass: artPalette.green, grassHigh: artPalette.greenLight, pad: artPalette.paving, bed: artPalette.waterDark, slope: '#aabfcc' };
  const UNDER = { soil: ['#d4a26c', 0, -1], rock: ['#aeb6c6', .14, -1], tunnel: ['#93613d', -.24, -1], nest: ['#7f5537', -.3, -1], water: ['#8fdcd6', -.36, -1] };
  const col = new T.Color(), col2 = new T.Color(), dummy = new T.Object3D();
  const templates = { robot: [bot], rat: [rat], person: pedGroups };
  const tagColors = { rat: '#755634', person: '#328d80' };
  function sprite(w, h, sw, sh) { const c = document.createElement('canvas'); c.width = w; c.height = h; const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false })); s.scale.set(sw, sh, 1); s.renderOrder = 20; s.userData = { canvas: c, texture: tx }; return s; }
  function tagText(s, text, color) { if (s.userData.text === text) return; s.userData.text = text; const c = s.userData.canvas, ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); ctx.fillStyle = '#ffffffef'; ctx.beginPath(); ctx.roundRect(4, 4, c.width - 8, c.height - 8, 24); ctx.fill(); ctx.fillStyle = color; ctx.font = '600 ' + Math.round(c.height * .3) + 'px system-ui, Apple Color Emoji'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 24); s.userData.texture.needsUpdate = true; }
  function robotSpeech(agent, sim) {
    let destination=agent.order?.status==='carrying'?(agent.order?.house?.block&&architecture.category(agent.order.house.block)==='office'?'Office':'Home'):agent.order?'Pickup':null;
    const goal=agent.navigation?.goal;
    if(!agent.order&&goal&&(goal.x!==agent.x||goal.y!==agent.y))destination='Pickup';
    const name=UI.agentDisplayName(agent.id);return destination?name+' → '+destination:name;
  }
  function intentLabel(a,m) {
    if(!m)return 'No active target';
    let purpose=a.type==='robot'?(a.state==='toCharge'||a.state==='charging'?'Recharge':a.order?.status==='carrying'?'Deliver order':a.order?'Pick up meal':'Waiting'):a.type==='person'?(a.state==='chase'?'Chase rat':a.state==='toHole'?'Fill hole':'Walking'):
      ({toHole:'Find tunnel',toDig:'Dig hole',return:'Return home',flee:'Escape',nest:'Return home',home:'Return home',forage:'Find food'}[a.state]||'Exploring');
    return purpose+' · '+Math.round(m.goal.x)+','+Math.round(m.goal.y)+(m.goal.layer==='under'?' · Underground':'');
  }
  function placeIntent(m,a,sim,camera,viewportHeight) {
    const metric=sim.distanceMetrics(a),lines=[UI.agentDisplayName(a.id)+' · '+intentLabel(a,metric),
      'Euclidean '+(metric?metric.straight.toFixed(1)+' m':'—'),
      'Route '+(metric?(metric.route==null?'No route':metric.route.toFixed(1)+' m'):'—')];
    if(a.type==='robot'){const tasks=sim.robotOrders(a);lines.push('Orders '+tasks.length+' · Meals '+tasks.filter(o=>o.status==='carrying').length);}
    if(a.type==='robot')lines.push((a.state==='charging'?'Charging':'Battery')+' '+Math.round(a.energy??100)+'%');
    const s=m.intent,key=lines.join('|');
    if(s.userData.text!==key){
      s.userData.text=key;const c=s.userData.canvas,ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
      ctx.fillStyle=artPalette.outline;ctx.fillRect(4,0,c.width-8,c.height);ctx.fillRect(0,4,c.width,c.height-8);
      ctx.fillStyle=artPalette.cream;ctx.fillRect(5,5,c.width-10,c.height-10);ctx.fillStyle=artPalette.water;ctx.fillRect(5,5,c.width-10,25);
      ctx.font='18px "Jersey 25", monospace';ctx.textAlign='left';ctx.textBaseline='middle';
      lines.forEach((line,i)=>{ctx.fillStyle=i===1?'#b16a20':i===2?'#4778cf':artPalette.outline;ctx.fillText(line,12,17+i*23,c.width-24);});
      if(a.type==='robot'){ctx.fillStyle=artPalette.outline;ctx.fillRect(12,133,296,10);ctx.fillStyle=artPalette.green;ctx.fillRect(14,135,292*(a.energy??100)/100,6);}
      s.userData.texture.needsUpdate=true;
    }
    const px=viewportHeight/(camera.top-camera.bottom),height=(a.type==='robot'?140:110)/px;
    s.scale.set(height*320/150,height,1);s.center.set(.5,0);
    s.position.copy(m.display).addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),(a.type==='rat'?.8:1.4)*m.displayScale);
  }
  const speechLines = {
    '👀 RAT!': 'A rat!', '🕳 HOLE!': 'A hole!', '🧱 PLUG': 'I’ll plug it.',
    '👊 SHOO': 'Shoo!', '⛏ DIG': 'Digging…', '⛏ DIG!': 'Dig, quick!',
    '💨 RUN!': 'Run!', '🍱 +1': 'Got the meal!',
  };
  const speechProjection = new T.Vector3();
  function paintSpeech(s, text, side, type) {
    if (s.userData.text === text && s.userData.side === side) return;
    s.userData.text = text;
    s.userData.side = side;
    const { canvas, texture } = s.userData, ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const robot = type === 'robot', edge = 6;
    ctx.font = '16px \"Jersey 25\", monospace';
    const textWidth = Math.min(Math.ceil(ctx.measureText(text).width), canvas.width - 2 * (edge + 6));
    const width = textWidth + 12;
    const left = side > 0 ? edge : canvas.width - width - edge, right = left + width;
    const outline = robot ? '#9b783b' : '#7888a1', fill = robot ? '#fff2bd' : '#fffefa';
    s.userData.visibleWidth = width + edge;
    ctx.fillStyle = '#35416034';
    ctx.fillRect(left + 2, 30, width - 2, 3);
    ctx.fillStyle = outline;
    ctx.fillRect(left + 2, 5, width - 4, 26);
    ctx.fillRect(left, 7, width, 22);
    ctx.fillStyle = fill;
    ctx.fillRect(left + 2, 7, width - 4, 22);
    ctx.fillRect(left + 1, 9, width - 2, 18);
    const tailEdge = side > 0 ? left : right - 1;
    for (let step = 0; step < 5; step++) {
      const x = tailEdge - side * step;
      ctx.fillStyle = outline;
      ctx.fillRect(x, 18 + step, 1, 8 - step);
      if (step < 4) {
        ctx.fillStyle = fill;
        ctx.fillRect(x, 19 + step, 1, 6 - step);
      }
    }
    ctx.fillStyle = robot ? '#634918' : type === 'rat' ? '#50382f' : '#304356';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, left + width / 2, 18, textWidth);
    if(text.startsWith('Charging ')){
      const charge=parseInt(text.slice(9))||0;ctx.fillStyle=artPalette.outline;ctx.fillRect(left+5,26,width-10,4);
      ctx.fillStyle=artPalette.green;ctx.fillRect(left+6,27,(width-12)*charge/100,2);
    }
    texture.needsUpdate = true;
  }
  function placeSpeech(m, agent, message, camera, viewportHeight, slots) {
    const s = m.bubble, rat = agent.type === 'rat', robot = agent.type === 'robot', p = m.display;
    const screen = speechProjection.copy(p).project(camera);
    let side = screen.x > .52 ? -1 : screen.x < -.52 ? 1 : (rat || robot) ? -1 : 1;
    paintSpeech(s, message, side, agent.type);
    const pxPerUnit = viewportHeight ? viewportHeight / (camera.top - camera.bottom) : 0;
    const height = pxPerUnit ? T.MathUtils.clamp(.61 * pxPerUnit, 26, 42) / pxPerUnit : .67;
    s.scale.set(height * s.userData.canvas.width / s.userData.canvas.height, height, 1);
    const gap = robot ? (m.pixelScale ? m.pixelScale.x * m.model.scale.x / 2 : .78) * m.displayScale + .09
      : (rat ? .44 : .39) * m.displayScale;
    const ndcWidth = 2 / (camera.right - camera.left), ndcHeight = 2 / (camera.top - camera.bottom);
    const baseY = (robot ? 1.33 : rat ? .69 : 1.13) * m.displayScale;
    const width = s.userData.visibleWidth / s.userData.canvas.width * s.scale.x * ndcWidth;
    if (robot && side * screen.x + gap * ndcWidth + width > .97 && side * screen.x > 0) {
      side = -side;
      paintSpeech(s, message, side, agent.type);
    }
    s.center.set(side > 0 ? 0 : 1, .45);
    const offset = gap * side;
    const x = screen.x + offset * ndcWidth;
    const left = side > 0 ? x : x - width, right = side > 0 ? x + width : x;
    let upper = baseY;
    for (const stack of [0, 1, -1, 2, -2]) {
      const lift = baseY + stack * height * .75;
      const middle = screen.y + lift * ndcHeight;
      const bottom = middle - .32 * height * ndcHeight, top = middle + .42 * height * ndcHeight;
      if (top > .99 || bottom < -.99) continue;
      if (slots.some(other => left < other.right && right > other.left && bottom < other.top && top > other.bottom)) continue;
      upper = lift;
      slots.push({left, right, bottom, top});
      break;
    }
    const c = camera.matrixWorld.elements;
    s.position.set(p.x + c[0] * offset + c[4] * upper, p.y + c[1] * offset + c[5] * upper, p.z + c[2] * offset + c[6] * upper);
  }

  function signText(s, text) {
    UI.paintPlaceLabel(s.userData.canvas, text, '700 40px system-ui', text.startsWith('NEST') ? '#a8622a' : '#e8913a');
    s.userData.placeSize = { font: 40, height: s.scale.y };
    s.userData.texture.needsUpdate = true;
  }
  function disposeSprite(s) { s.material.map.dispose(); s.material.dispose(); }
  function disposeTree(o) { o.traverse(c => { if (c.isSprite) disposeSprite(c); else if (c.geometry && !c.userData.shared) c.geometry.dispose();if(c.material?.userData.privateOutline)c.material.dispose(); }); }

  const skirtMat = new T.MeshBasicMaterial({color:artPalette.soil}), overlayMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  // Shape the rock faces in the render passes without moving the simulation grid.
  function withRockRelief(vertexShader, shadeNormals = false) {
    vertexShader = vertexShader
      .replace('#include <common>', `
        #include <common>
        attribute vec2 layerTextureClass;
        vec2 undergroundPoint() {
          return (instanceMatrix * vec4(position, 1.0)).xz;
        }
        float rockRelief(vec2 point) {
          float ridge = .5 + .5 * sin(point.x * .81 + point.y * .36 + sin(point.y * .51) * 1.15);
          float crossRidge = .5 + .5 * cos(point.y * .94 - point.x * .48);
          return .045 + .47 * smoothstep(.12, .91, ridge) + .23 * smoothstep(.18, .95, crossRidge);
        }
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float rockRise = layerTextureClass.x * rockRelief(undergroundPoint()) * (position.y + .5);
        transformed.y += rockRise / instanceMatrix[1][1];
      `);
    if (shadeNormals) {
      vertexShader = vertexShader.replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        if (layerTextureClass.x > .5 && normal.y > .5) {
          vec2 location = undergroundPoint();
          float dx = rockRelief(location + vec2(.05, 0.0)) - rockRelief(location - vec2(.05, 0.0));
          float dz = rockRelief(location + vec2(0.0, .05)) - rockRelief(location - vec2(0.0, .05));
          objectNormal = vec3(-dx * 10.0, instanceMatrix[1][1], -dz * 10.0);
        }
      `);
    }
    return vertexShader;
  }

  // Sample grain in town coordinates so it continues across adjacent underground cells.
  // Opaque warm soil with the concept's fixed light. The texture runs continuously across cells (sampled in town
  // coordinates): soil is clumps, cracks and pebbles; rock is cobbles with dark joints and lit tops; water ripples.
  const underMat = new T.MeshBasicMaterial({ color: '#ffffff' });
  underMat.onBeforeCompile = shader => {
    shader.vertexShader = withRockRelief(shader.vertexShader).replace('#include <common>', '#include <common>\nvarying float vDioShade;varying vec3 vUnderPoint;varying float vUnderTop;varying vec2 vUnderClass;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 dn = normalize(normal);
        vDioShade = dn.x*dn.x*(dn.x>0.?.72:.66) + dn.y*dn.y*(dn.y>0.?1.:.5) + dn.z*dn.z*(dn.z>0.?.87:.62);
        vUnderPoint = (instanceMatrix * vec4(transformed, 1.0)).xyz; vUnderTop = step(.5, dn.y); vUnderClass = layerTextureClass;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying float vDioShade;varying vec3 vUnderPoint;varying float vUnderTop;varying vec2 vUnderClass;
        float uH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        vec2 uH2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
        vec3 uCells(vec2 x){vec2 n=floor(x),f=fract(x);float F1=8.0,F2=8.0;vec2 id=n;
          for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 r=g+uH2(n+g)*.85+.075-f;float d=dot(r,r);
            if(d<F1){F2=F1;F1=d;id=n+g;}else if(d<F2)F2=d;}
          return vec3(sqrt(F1),sqrt(F2),uH(id));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 gp = mix(vec2(vUnderPoint.x + vUnderPoint.z, vUnderPoint.y * 1.6), vUnderPoint.xz, vUnderTop);
        gp = floor(gp * 20.0) / 20.0;
        vec3 base = diffuseColor.rgb; float k = 1.0;
        if (vUnderClass.y > .5) {
          k = 1.0 + .07 * sin(gp.y * 9.0 + sin(gp.x * 3.1) * 1.4);
          if (uH(floor(gp * 6.0)) > .93) base = mix(base, vec3(1.0), .55);
        } else if (vUnderClass.x > .5) {
          vec3 c = uCells(gp * 2.6);
          k = .9 + .2 * c.z;
          float joint = 1.0 - smoothstep(.04, .1, c.y - c.x);
          vec3 c2 = uCells(gp * 2.6 + vec2(.06, .06));
          if (vUnderTop > .5 && c2.x > c.x + .02) k *= 1.08;
          if (uH(floor(gp * 14.0)) > .9) k *= .93;
          base = mix(base, vec3(.33, .35, .42), joint * .62);
        } else {
          vec3 c = uCells(gp * 1.8);
          k = .95 + .1 * c.z + (uH(floor(gp * 16.0)) - .5) * .06;
          float crack = 1.0 - smoothstep(.02, .05, c.y - c.x);
          base = mix(base, base * .8, crack * .7);
          vec3 p = uCells(gp * 6.5);
          if (p.x < .14 && p.z > .84) base = mix(base, p.z > .95 ? vec3(.8, .76, .72) : vec3(.9, .72, .5), .7);
          else if (p.x < .12 && p.z < .07) base *= .78;
        }
        diffuseColor.rgb = base * k * vDioShade;`);
  };
  const underBacking = new T.BoxGeometry(W, .18, H);
  const underBackingMat = new T.MeshBasicMaterial({ color: '#9b6844' });
  const underDepthMat = new T.MeshBasicMaterial({ colorWrite: false });
  const underShadowMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  for (const material of [underDepthMat, underShadowMat]) {
    material.onBeforeCompile = shader => { shader.vertexShader = withRockRelief(shader.vertexShader); };
  }
  function makeVisual(key) {
    const v = { key, sim: null, map: null, acc: 0, models: new Map(), holes: new Map(), badges: new Map(), signs: [] };
    v.surface = new T.Group(); v.under = new T.Group(); labRoot.add(v.surface, v.under);
    v.terrain = null; v.overlay = null; v.skirt = null;
    v.planting = new T.Group(); v.river = new T.Group(); v.surface.add(v.planting, v.river);
    v.customBuildings = new T.Group(); v.surface.add(v.customBuildings);
    v.found = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mats.found, N); v.found.castShadow = v.found.receiveShadow = true; v.surface.add(v.found);
    v.slopes = new T.Group(); v.surface.add(v.slopes); v.holeGroup = new T.Group(); v.surface.add(v.holeGroup); v.signGroup = new T.Group(); v.surface.add(v.signGroup);
    v.agents = new T.Group(); labRoot.add(v.agents);
    const backing = new T.Mesh(underBacking, underBackingMat);
    backing.position.y = -1.075;
    v.under.add(backing);
    v.underIsland = Dio.buildIsland(T, { W, H, CX, CZ, material: dioMat, rim: 1, top: .5, bottom: -2.9, trees: 'low', edgeHeight: () => .5 });
    v.under.add(v.underIsland);
    const underGeometry = new T.BoxGeometry(1, 1, 1, 3, 1, 3);
    underGeometry.setAttribute('layerTextureClass', new T.InstancedBufferAttribute(new Float32Array(N * 2), 2));
    v.underCells = new T.InstancedMesh(underGeometry, underMat, N);
    v.underCells.castShadow = v.underCells.receiveShadow = true;
    v.underCells.customDepthMaterial = underShadowMat;
    // Resolve the nearest face before blending neighboring translucent cells.
    const underDepth = new T.InstancedMesh(underGeometry, underDepthMat, N);
    underDepth.instanceMatrix = v.underCells.instanceMatrix;
    underDepth.renderOrder = 1;
    v.underCells.visible=false;underDepth.visible=false;
    v.underEdges=new T.Group();v.underEdges.name='outlined-underground-regions';
    v.under.add(underDepth,v.underCells,v.underEdges);
    v.underHoles = new T.Group(); v.under.add(v.underHoles); v.nestSigns = new T.Group(); v.under.add(v.nestSigns);
    v.underCells.setColorAt(0, col.set('#fff'));
    return v;
  }
  const V = { S: makeVisual('S'), E: makeVisual('E') }; app.V = V;
  const selRing = new T.Mesh(new T.RingGeometry(.62, .72, 40), new T.MeshBasicMaterial({ color: '#f0a020', side: T.DoubleSide, depthTest: false })); selRing.rotation.x = -Math.PI / 2; selRing.renderOrder = 9; labRoot.add(selRing);
  const cellMark = new T.Mesh(new T.RingGeometry(.42, .52, 4, 1, Math.PI / 4), new T.MeshBasicMaterial({ color: '#f0a020', side: T.DoubleSide, depthTest: false })); cellMark.rotation.x = -Math.PI / 2; cellMark.renderOrder = 9; labRoot.add(cellMark);

  function cellSlope(map, i) {
    const x = i % W, y = (i / W) | 0, flat = k => map.surface[k] === 'road' || map.surface[k] === 'grass'; if (!flat(i)) return 0; let m = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (flat(j)) m = Math.max(m, Math.abs(map.elev[j] - map.elev[i]) / R.cellSize); }
    return m;
  }
  function cellColor(map, i, maxE, out) {
    const s = map.surface[i];
    if (s === 'water' || s === 'bridge') return out.set(CLASS.bed);
    if (s === 'house' || s === 'restaurant') return out.set(CLASS.pad);
    if (s === 'grass') { out.set(CLASS.grass).lerp(col2.set(CLASS.grassHigh), Math.min(1, map.elev[i] / Math.max(4, maxE))); }
    else out.set(CLASS.road);
    const sl = cellSlope(map, i); if (sl > R.robot.maxSlope) out.lerp(col2.set(CLASS.slope), .65); else if (sl > .1) out.lerp(col2.set(CLASS.slope), .25);
    return out;
  }
  const groundDetailMaterial=new T.MeshBasicMaterial({vertexColors:true}),pixelShadowMaterial=new T.MeshBasicMaterial({color:'#5b7a6a',transparent:true,opacity:.1,depthWrite:false});
  function buildGroundDetails(v){
    if(v.groundDetails){disposeTree(v.groundDetails);v.surface.remove(v.groundDetails);}
    const detail=new T.Group(),cube=new T.BoxGeometry(1,1,1),positions=[],colors=[];
    const add=(x,y,z,w,h,d,color)=>{
      const c=new T.Color(color),p=cube.attributes.position,n=cube.attributes.normal;
      for(let k=0;k<cube.index.count;k++){const i=cube.index.getX(k),shade=.86+.14*Math.max(0,n.getY(i));positions.push(p.getX(i)*w+x,p.getY(i)*h+y,p.getZ(i)*d+z);colors.push(c.r*shade,c.g*shade,c.b*shade);}
    };
    const map=v.map,wet=i=>['water','bridge'].includes(map.surface[i]);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=y*W+x;
      if(!wet(i))for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H||!wet(yy*W+xx))continue;
        add(x-CX+dx*.46,-.025,y-CZ+dy*.46,dx?.14:1.02,.15,dy?.14:1.02,Dio.C.stone);
      }
    }
    cube.dispose();const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
    const shore=Art.isolateOutline(T,Art.silhouetteFill(T,groundDetailMaterial),Art.silhouette(T,geometry,{details:true})),mesh=new T.Mesh(geometry,shore.material),edge=shore.edge;mesh.renderOrder=1;edge.userData.shared=false;detail.name='continuous-water-bank';detail.add(mesh,edge);
    const blocks=map.blocks||[],shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1),pixelShadowMaterial,Math.max(1,blocks.length)),pose=new T.Object3D();shadows.count=blocks.length;
    if(map.nyc)shadows.count=0;
    blocks.forEach((b,i)=>{pose.position.set(b.x+(b.w-1)/2-CX+.15,.009,b.y+(b.d-1)/2-CZ-.1);pose.rotation.x=-Math.PI/2;pose.scale.set(b.w*.84,b.d*.84,1);pose.updateMatrix();shadows.setMatrixAt(i,pose.matrix);});detail.add(shadows);
    if(map.nyc)detail.add(architecture.createParcels(map));
    v.groundDetails=detail;v.surface.add(detail);
  }
  function buildTerrain(v) {
    const m = v.map, nx = W * SUB + 1, ny = H * SUB + 1, pos = new Float32Array(nx * ny * 3), colr = new Float32Array(nx * ny * 3), idx = [];
    const maxE = Math.max(1, ...m.elev.filter((e, i) => m.surface[i] === 'road' || m.surface[i] === 'grass'));
    const center = v.riverCenter;
    const columnCenters = center ? Array.from({length: nx}, (_, i) => center(i / SUB - .5)) : null;
    const cc = Array.from({ length: N }, (_, i) => {
      const wet = m.surface[i] === 'water' || m.surface[i] === 'bridge';
      return center && wet ? new T.Color(CLASS.road) : cellColor(m, i, maxE, new T.Color());
    });
    const bed = new T.Color(CLASS.bed);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = -.5 + i / SUB, y = -.5 + j / SUB, k = j * nx + i;
      const distance = columnCenters ? Math.abs(y - columnCenters[i]) : Infinity;
      const dig = columnCenters ? .34 * (1 - smooth(Math.max(0, Math.min(1, (distance - .17) / .64)))) : 0;
      pos[k * 3] = x - CX; pos[k * 3 + 1] = heightAt(m, x, y, !center) - dig; pos[k * 3 + 2] = y - CZ;
      const fx = Math.max(0, Math.min(W - 1, x)), fy = Math.max(0, Math.min(H - 1, y)), x0 = Math.min(W - 2, Math.floor(fx)), y0 = Math.min(H - 2, Math.floor(fy));
      // colours blend over a quarter cell so materials meet softly
      const bx = Math.max(0, Math.min(1, (fx - x0 - .38) / .24)), by = Math.max(0, Math.min(1, (fy - y0 - .38) / .24));
      const a = cc[y0 * W + x0], b = cc[y0 * W + x0 + 1], c = cc[(y0 + 1) * W + x0], d = cc[(y0 + 1) * W + x0 + 1];
      const hm = pos[k * 3 + 1] / (U * VZ), fr = hm - Math.floor(hm), contour = hm > .25 && (fr < .07 || fr > .93) ? .86 : 1;
      const grassy = (m.surface[Math.round(fy) * W + Math.round(fx)] === 'grass'), mottle = grassy ? 1 + .05 * Math.sin(x * 2.1 + Math.sin(y * 1.3) * 2) * Math.cos(y * 1.7 - x * .6) : 1;
      const bankTint = Math.max(0, Math.min(1, (dig - .035) / .27));
      for (let ch = 0; ch < 3; ch++) {
        const g = ['r', 'g', 'b'][ch];
        const color = ((a[g] * (1 - bx) + b[g] * bx) * (1 - by) + (c[g] * (1 - bx) + d[g] * bx) * by) * contour * mottle;
        colr[k * 3 + ch] = color + (bed[g] - color) * bankTint;
      }
    }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (v.apron) { v.surface.remove(v.apron, v.context); v.under.remove(v.contextUnder); v.apron.geometry.dispose(); v.context.userData.dispose(); v.contextUnder.userData.dispose(); }
    if (v.terrain) { v.surface.remove(v.terrain, v.overlay, v.skirt); v.terrain.geometry.dispose(); v.terrain.material.userData.surfaceTexture?.dispose();v.terrain.material.dispose(); v.overlay.geometry.dispose(); v.skirt.geometry.dispose(); }
    v.terrain = new T.Mesh(g, Art.pixelSurfaceMaterial(T,m)); v.terrain.receiveShadow = false; v.terrain.castShadow = false; v.surface.add(v.terrain);
    const og = new T.BufferGeometry(); og.setAttribute('position', g.getAttribute('position')); og.setIndex(g.getIndex()); og.setAttribute('color', new T.BufferAttribute(new Float32Array(nx * ny * 4), 4));
    v.overlay = new T.Mesh(og, overlayMat); v.overlay.renderOrder = 4; v.overlay.visible = false; v.surface.add(v.overlay);
    // diorama skirt: the model base along the edge of the town
    const sp = [], base = -.38;
    const edge = (x, y) => {
      const i = Math.round((x + .5) * SUB), j = Math.round((y + .5) * SUB);
      return [x - CX, pos[(j * nx + i) * 3 + 1], y - CZ];
    };
    const ring = []; for (let i = 0; i < nx; i++) ring.push([-.5 + i / SUB, -.5]); for (let j = 1; j < ny; j++) ring.push([W - .5, -.5 + j / SUB]); for (let i = nx - 2; i >= 0; i--) ring.push([-.5 + i / SUB, H - .5]); for (let j = ny - 2; j > 0; j--) ring.push([-.5, -.5 + j / SUB]); ring.push(ring[0]);
    for (let k = 0; k < ring.length - 1; k++) { const p = edge(...ring[k]), q = edge(...ring[k + 1]); sp.push(...p, ...q, q[0], base, q[2], ...p, q[0], base, q[2], p[0], base, p[2]); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(sp), 3)); sg.computeVertexNormals();
    v.skirt = new T.Mesh(sg, skirtMat); v.skirt.material.side = T.DoubleSide; v.surface.add(v.skirt); v.skirt.visible = true;
    // A crisp diorama edge replaces the misty apron and background construction drawing.
    v.apron=null;v.context=null;v.contextUnder=null;buildGroundDetails(v);
    v.skirt.visible = false;
    // The rim only depends on the edge of the town, so brush strokes inside it reuse the built island.
    const wetCell = (x, y) => ['water', 'bridge'].includes(m.surface[y * W + x]);
    const edgeHeight = (x, y) => wetCell(x, y) ? 0 : terrainSurfaceHeight(v, x, y), edgeKey = [];
    for (let x = 0; x < W; x++) for (const y of [0, H - 1]) edgeKey.push(wetCell(x, y) ? 'w' : edgeHeight(x, y).toFixed(2));
    for (let y = 0; y < H; y++) for (const x of [0, W - 1]) edgeKey.push(wetCell(x, y) ? 'w' : edgeHeight(x, y).toFixed(2));
    const islandKey = edgeKey.join(',');
    if (v.islandKey !== islandKey) {
      if (v.island) { v.surface.remove(v.island); v.island.userData.dispose(); }
      v.island = Dio.buildIsland(T, { W, H, CX, CZ, material: dioMat, rim: 1, bottom: -.75, isWater: wetCell, edgeHeight });
      v.islandKey = islandKey; v.surface.add(v.island);
    }
  }
  const plantingMaterial = new T.MeshBasicMaterial({vertexColors:true});
  function voxelCrown(){
    const cube=new T.BoxGeometry(1,1,1),positions=[],normals=[];
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)if(x*x+y*y+z*z<=2){
      for(let k=0;k<cube.index.count;k++){const i=cube.index.getX(k);positions.push((cube.attributes.position.getX(i)+x)*.34,(cube.attributes.position.getY(i)+y)*.29,(cube.attributes.position.getZ(i)+z)*.34);normals.push(cube.attributes.normal.getX(i),cube.attributes.normal.getY(i),cube.attributes.normal.getZ(i));}
    }
    cube.dispose();const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));return geo;
  }
  const plantShapes={round:voxelCrown(),stem:new T.BoxGeometry(.5,1,.5),taper:new T.ConeGeometry(.5,1,4)};
  const plantingOutlineMaterial=new T.MeshBasicMaterial({color:artPalette.outline,side:T.BackSide});
  for(const geometry of Object.values(plantShapes)){
    const normal=geometry.attributes.normal,colors=[];
    for(let i=0;i<normal.count;i++){const shade=Dio.shade(normal.getX(i),normal.getY(i),normal.getZ(i));colors.push(shade,shade,shade);}geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
  plantShapes.crown=Dio.crownGeometry(T);plantShapes.bush=Dio.bushGeometry(T);
  const treeSites = [
    [0, 5], [0, 11], [0, 16], [0, 25], [0, 31], [31, 4], [31, 10], [31, 16], [31, 24], [31, 30],
    [11, 16], [10.2, 18.25], [14.1, 18.12], [10, 22], [14.05, 22.18], [10, 24.3], [14, 24.18],
    [18.05, 22.2], [18.96, 24.48], [19.06, 26.05], [29, 26],
    [8, 33], [8.1, 35.7], [11.8, 35.85], [13.8, 33.35], [16.85, 35.6], [20.1, 33.15], [23.7, 35.3],
  ];
  const flowerPalettes=[['#ffffff','#fff3c4','#ffffff'],['#ffe08a','#ffffff','#fff3c4']];
  const foliageColors=[Dio.C.grass,Dio.C.grassDark,Dio.C.grassLight];
  function buildPlanting(v) {
    for(const batch of v.planting.children){if(batch.userData.ownedPixelEdges)batch.geometry.dispose();if(batch.isInstancedMesh)batch.dispose();else batch.traverse(o=>{if(o.isInstancedMesh)o.dispose();});}
    v.planting.clear();
    if(v.map.nyc)return; // NYC parcels are measured; do not scatter fictional trees across them.
    const batches = new Map();
    const ground = (x, y) => terrainSurfaceHeight(v, x, y);
    function fitsLawn(x, y, w, d) {
      const left = Math.round(x - w / 2), right = Math.round(x + w / 2);
      const top = Math.round(y - d / 2), bottom = Math.round(y + d / 2);
      if (left < 0 || right >= W || top < 0 || bottom >= H) return false;
      for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
        if (v.map.surface[j * W + i] !== 'grass') return false;
      }
      const corners = [ground(x - w/2, y - d/2), ground(x + w/2, y - d/2), ground(x - w/2, y + d/2), ground(x + w/2, y + d/2)];
      return Math.max(...corners) - Math.min(...corners) < .14;
    }
    function plant(shape, color, x, y, h, w, tall, d) {
      if (!batches.has(shape)) batches.set(shape, []);
      batches.get(shape).push({ color, x, y, h, w, tall, d });
    }
    const props = [...v.propSites.values()];
    const clearOfProps = (x, y, gap) => !props.some(s => x > s.left - gap && x < s.right + gap && y > s.top - gap && y < s.bottom + gap);
    const trees = treeSites.filter(([x, y]) => fitsLawn(x, y, .82, .82) && clearOfProps(x, y, .41));
    const gardenSeed = v.map.seed ?? 0;
    function variation(i, offset) {
      const value = Math.imul(i + 1, 0x45d9f3b) ^ Math.imul(offset + 1, 0x9e3779b1) ^ gardenSeed;
      return ((Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0) / 4294967296);
    }
    const lawn = [];
    for (let i = 0; i < N; i++) {
      if (v.map.surface[i] !== 'grass') continue;
      const x = i % W + (variation(i, 1) - .5) * .38;
      const y = Math.floor(i / W) + (variation(i, 2) - .5) * .38;
      if (!fitsLawn(x, y, .75, .75)) continue;
      if (!clearOfProps(x, y, .39)) continue;
      lawn.push({ i, x, y });
    }

    // Irregular clusters keep their color palette as they spread across nearby lawn cells.
    const flowerInstances=[];
    const patches = [];
    for (const {i, x, y} of lawn) {
      if (variation(i, 15) > .085 || patches.some(p => Math.hypot(x - p.x, y - p.y) < 2.6)) continue;
      if (trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < .65)) continue;
      patches.push({ x, y, radius: 1.05 + variation(i, 16) * .85, colors: flowerPalettes[Math.floor(variation(i, 17) * flowerPalettes.length)] });
    }
    for (const {i, x, y} of lawn) {
      if (variation(i, 18) > .07 || !fitsLawn(x, y, .82, .82)) continue;
      if (patches.some(p => Math.hypot(x - p.x, y - p.y) < .95)) continue;
      if (trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 1.75)) continue;
      trees.push([x, y]);
    }
    for (const {i, x, y} of lawn) {
      if (trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < .7)) continue;
      const patch = patches.find(p => Math.hypot(x - p.x, y - p.y) < p.radius * (.78 + variation(i, 19) * .35));
      if (variation(i, 0) > (patch ? .91 : .24)) continue;
      const colors = patch?.colors ?? flowerPalettes[Math.floor(variation(i, 3) * flowerPalettes.length)];
      const phase = variation(i, 4) * Math.PI * 2;
      const leaves = foliageColors[Math.floor(variation(i, 5) * foliageColors.length)];
      const count = patch ? 3 + Math.floor(variation(i, 20) * 4) : 1;
      for (let k = 0; k < count; k++) {
        const angle = phase + k * 2.39996, radius = .07 + .043 * k;
        const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius;
        const base = ground(px, py), h = .20 + variation(i, k + 6) * .18;
        const size = .115 + variation(i, k + 25) * .055;
        flowerInstances.push({x:px-CX,z:py-CZ,y:base,height:h,size:Math.max(.24,size*2.1),phase:angle,variant:Math.floor(variation(i,k+29)*3)});
      }
    }
    for (const {i, x, y} of lawn) {
      if (variation(i, 21) > .1 || trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < .9)) continue;
      const s = .38 + variation(i, 22) * .16;
      plant('bush', '#ffffff', x, y, ground(x, y) + s * .3, s, s * .78, s);
    }
    const flowers=window.DeliveryFlowers?.create(T,flowerInstances);if(flowers)v.planting.add(flowers);
    trees.forEach(([x, y], i) => {
      const base = ground(x, y), leaf = foliageColors[i % foliageColors.length];
      const size = .89 + (i % 3) * .12;
      plant('stem', Dio.C.trunk, x, y, base + .3 * size, .13, .62 * size, .13);
      plant('crown', '#ffffff', x, y, base + .85 * size, .98 * size, .98 * size, .98 * size);
    });
    for (const [shape, plants] of batches) {
      const pixelEdges=Art.silhouette(T,plantShapes[shape],{details:true});
      const batch=new T.InstancedMesh(plantShapes[shape],plantingMaterial,plants.length),shell=new T.InstancedMesh(pixelEdges.geometry,pixelEdges.material,plants.length);shell.userData.ownedPixelEdges=true;shell.renderOrder=2;batch.renderOrder=1;Art.silhouetteFill(T,batch.material);
      batch.castShadow = batch.receiveShadow = false;
      plants.forEach(({color, x, y, h, w, tall, d}, i) => {
        dummy.position.set(x - CX, h, y - CZ);
        dummy.scale.set(w, tall, d);
        dummy.updateMatrix();
        batch.setMatrixAt(i, dummy.matrix);
        batch.setColorAt(i, col.set(color));
        shell.setMatrixAt(i,dummy.matrix);
      });
      v.planting.add(shell,batch);
    }
  }
  function buildFoundations(v) {
    const m = v.map; let k = 0;
    if(m.nyc){v.found.count=0;return;} // Rectangular pads must not replace real footprint polygons.
    for (const b of m.blocks || []) { const z = m.elev[b.y * W + b.x] * U * VZ; dummy.position.set(b.x + (b.w - 1) / 2 - CX, z - .8 + .012, b.y + (b.d - 1) / 2 - CZ); dummy.scale.set(b.w - .12, 1.6, b.d - .12); dummy.updateMatrix(); v.found.setMatrixAt(k, dummy.matrix);
      v.found.setColorAt(k++, col.set(b.role === 'restaurant' ? '#f8e7d0' : '#f6e4cf')); }
    v.found.count = k; v.found.instanceMatrix.needsUpdate = true; if (v.found.instanceColor) v.found.instanceColor.needsUpdate = true;
  }
  function buildSlopes(v) {
    disposeTree(v.slopes); v.slopes.clear(); const m = v.map, mat = new T.MeshBasicMaterial({ color: '#e0531f' });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const x2 = x + dx, y2 = y + dy; if (x2 >= W || y2 >= H) continue; const a = y * W + x, b = y2 * W + x2, ok = i => m.surface[i] === 'road' || m.surface[i] === 'grass';
      if (!ok(a) || !ok(b) || Math.abs(m.elev[b] - m.elev[a]) / R.cellSize <= R.robot.maxSlope) continue;
      const bar = new T.Mesh(new T.BoxGeometry(dx ? .07 : .8, .07, dx ? .8 : .07), mat); bar.position.set(x + dx * .5 - CX, heightAt(m, x + dx * .5, y + dy * .5) + .05, y + dy * .5 - CZ); v.slopes.add(bar);
    }
  }
  function underTop(sim, i) { return UNDER[sim.under[i]]?.[1] ?? 0; }
  function buildUnderRegions(v){
    disposeTree(v.underEdges);v.underEdges.clear();v.underRegionMeshes=[];
    const seen=new Set(),cube=new T.BoxGeometry(1,1,1),p=cube.attributes.position,n=cube.attributes.normal;
    for(let start=0;start<N;start++){
      if(seen.has(start))continue;const kind=v.sim.under[start],cells=[start];seen.add(start);
      for(let k=0;k<cells.length;k++)for(const j of v.sim.neighbors(cells[k]))if(!seen.has(j)&&v.sim.under[j]===kind){seen.add(j);cells.push(j);}
      const positions=[],colors=[],cellIndices=[];
      for(const cell of cells){const x=cell%W-CX,z=Math.floor(cell/W)-CZ,[color,top,bottom]=UNDER[kind]||UNDER.soil,c=new T.Color(color);
        for(let k=0;k<cube.index.count;k++){const i=cube.index.getX(k),shade=n.getY(i)>.5?1:n.getX(i)>.5?.88:.94;positions.push(p.getX(i)+x,p.getY(i)*(top-bottom)+(top+bottom)/2,p.getZ(i)+z);colors.push(c.r*shade,c.g*shade,c.b*shade);cellIndices.push(cell);}
      }
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
      const base=new T.MeshBasicMaterial({vertexColors:true}),pair=Art.isolateOutline(T,Art.silhouetteFill(T,base),Art.silhouette(T,geometry,{details:true})),mesh=new T.Mesh(geometry,pair.material);base.dispose();mesh.renderOrder=1;mesh.userData.cells=cellIndices;mesh.userData.underKind=kind;pair.edge.userData.shared=false;v.underEdges.add(mesh,pair.edge);v.underRegionMeshes.push(mesh);
    }cube.dispose();
  }
  function buildUnder(v) {
    const sim = v.sim, textureClass = v.underCells.geometry.getAttribute('layerTextureClass');
    for (let i = 0; i < N; i++) {
      const k = sim.under[i], [c, top0, bottom] = UNDER[k] || UNDER.soil, x = i % W, y = (i / W) | 0, hn = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, rnd = hn - Math.floor(hn);
      const top = k === 'rock' ? top0 + rnd * .035 : k === 'soil' ? top0 + (rnd - .5) * .03 : top0;
      dummy.position.set(x - CX, (top + bottom) / 2, y - CZ); dummy.scale.set(1, top - bottom, 1); dummy.updateMatrix(); v.underCells.setMatrixAt(i, dummy.matrix);
      col.set(c); col.offsetHSL(0, 0, (rnd - .5) * .025); v.underCells.setColorAt(i, col);
      textureClass.setXY(i, k === 'rock' ? 1 : 0, k === 'water' ? 1 : 0);
    }
    textureClass.needsUpdate = true;buildUnderRegions(v);
    if(v.underDecorOutline){v.under.remove(v.underDecorOutline);disposeTree(v.underDecorOutline);}
    if (v.underDecor) { v.under.remove(v.underDecor); v.underDecor.geometry.dispose(); }
    v.underDecor = Dio.buildUnderDecor(T, { sim, map: v.map, W, H, CX, CZ, material: dioMat, blocks: v.map.blocks || [], underTop: i => underTop(sim, i) });
    const decoration=Art.isolateOutline(T,Art.silhouetteFill(T,dioMat),Art.silhouette(T,v.underDecor.geometry,{details:true}));v.underDecor.material=decoration.material;v.underDecor.renderOrder=1;v.underDecorOutline=decoration.edge;v.underDecorOutline.userData.shared=false;v.under.add(v.underDecor,v.underDecorOutline);
    v.underCells.instanceMatrix.needsUpdate = true; v.underCells.instanceColor.needsUpdate = true; v.underKey = sim.under.join('');
    if (!v.footprintKey || v.footprintKey !== v.map._key) { // outlines of the buildings above, for orientation
      v.footprintKey = v.map._key; if (v.footprints) { v.under.remove(v.footprints); v.footprints.geometry.dispose(); }
      const pts = []; for (const b of v.map.blocks || []) { const x0 = b.x - .5 - CX, x1 = b.x + b.w - .5 - CX, z0 = b.y - .5 - CZ, z1 = b.y + b.d - .5 - CZ, yy = .16;
        pts.push(x0, yy, z0, x1, yy, z0, x1, yy, z0, x1, yy, z1, x1, yy, z1, x0, yy, z1, x0, yy, z1, x0, yy, z0); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      v.footprints = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, depthTest: false })); v.footprints.renderOrder = 6; v.under.add(v.footprints);
    }
  }
  function buildSigns(v) {
    // Building names are internal identifiers only; the map displays live order cards.
    for(const s of v.signs){s.parent.remove(s);disposeSprite(s);}v.signs=[];
  }
  function buildModels(v) {
    for (const [, m] of v.models) { v.agents.remove(m.model, m.bubble, m.intent);
      if(m.intent)disposeSprite(m.intent);
      disposeSprite(m.bubble);
      if (m.name) { v.agents.remove(m.name); disposeSprite(m.name); }
      m.pixels?.material.dispose(); }
    v.models.clear(); let k = 0;
    for (const a of v.sim.agents) {
      const list = templates[a.type], model = list[k++ % list.length].clone(true); model.visible = true;
      const pixels = model.children.find(child => child.userData.pixelActor);
      model.traverse(o => { if (o.isSprite) o.visible = o === pixels; });
      if (pixels) pixels.material = pixels.material.clone();
      model.scale.setScalar(a.type === 'robot' ? 1.35 : a.type === 'rat' ? .62 : .95);
      const isRobot = a.type === 'robot';
      const name = isRobot ? null : sprite(512, 128, 1.9, .47);
      const bubble = sprite(isRobot ? 176 : 128, 36, 2.4, .67);
      bubble.material.toneMapped = false;
      bubble.userData.texture.minFilter = bubble.userData.texture.magFilter = T.NearestFilter;
      bubble.userData.texture.generateMipmaps = false;
      const intent=sprite(320,150,4,1.875);intent.material.toneMapped=false;intent.renderOrder=110;
      intent.userData.texture.minFilter=intent.userData.texture.magFilter=T.NearestFilter;intent.userData.texture.generateMipmaps=false;
      v.agents.add(model, bubble,intent);
      if (name) v.agents.add(name);
      const mesh = { model, name, bubble, intent, pixels, legs: [], display: new T.Vector3(), displayScale: 1,
        pixelScale: pixels?.scale.clone() };
      if (a.type === 'robot') {
        mesh.legs = model.children.filter(child => child.userData.dogLeg === true);
        mesh.parcel = model.children.find(child => child.userData.dogParcel === true);
      }
      model.userData.agentId = a.id; v.models.set(a.id, mesh);
    }
  }
  function buildChargers(v){
    if(v.chargerModels){disposeTree(v.chargerModels);v.surface.remove(v.chargerModels);}
    const group=new T.Group();group.name='robot-charging-stations';v.chargerModels=group;v.surface.add(group);
    for(const cell of v.sim.chargers){const p=v.sim.P(cell),station=new T.Group();station.position.set(p.x-CX,surfaceY(v,p),p.y-CZ);station.scale.setScalar(1.55);station.userData.chargerCell=cell;
      const box=(w,h,d,x,y,z,color)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));mesh.position.set(x,y,z);station.add(mesh);};
      box(.85,.08,.85,0,.04,0,artPalette.outline);box(.69,.035,.69,0,.10,0,artPalette.green);
      box(.34,.8,.23,0,.43,-.34,artPalette.outline);box(.25,.68,.25,0,.43,-.34,artPalette.cream);
      box(.18,.23,.02,0,.62,-.20,artPalette.green);box(.08,.12,.03,0,.64,-.18,artPalette.cream);
      group.add(station);
    }
  }
  let mapSerial = 0;
  let runOrderSeed=7;
  function simOptions(){return {continuous:true,orderSeed:runOrderSeed,agentSeed:runOrderSeed+4,learning:true};}
  function loadVisual(v, map, {archive=true}={}) {
    if(v.key==='S')comparison.beforeLoad(v,archive);
    v.map = L.cloneMap(map); v.map.elev=v.map.elev.map((h,i)=>['bridge','stairs'].includes(v.map.surface[i])?h:0); v.map._key = ++mapSerial; v.sim = new L.LabSim(v.map, simOptions()); v.acc = 0;v.renderFrom=null;v.badgeScroll=new Map();v.expandedBadge=null;
    v.riverCenter = null;
    buildTerrain(v); v.propSites = fitRiverProps(v);
    buildRiverVisual(v); buildPlanting(v); buildFoundations(v); buildCustomBuildings(v); buildUnder(v); buildSigns(v); buildChargers(v); buildModels(v);
    for (const g of [v.holeGroup, v.underHoles]) { disposeTree(g); g.clear(); } v.holes.clear();
    for (const [, b] of v.badges) { v.signGroup.remove(b); disposeSprite(b); } v.badges.clear();
    if(v.key==='S')comparison.begin(v);
  }

  const holeMat = toon('#2a1a0e'), rimMat = toon('#8a5a2b'), plugMat = toon('#a7adb6'), beamMat = new T.MeshBasicMaterial({ color: '#ffe6a8', transparent: true, opacity: .35, depthWrite: false });
  function syncHoles(v) {
    const sim = v.sim, want = new Map();
    for (const [i, h] of sim.holes) want.set('h' + i, { i, h, kind: 'hole' });
    for (const p of sim.plugLog) if (sim.time - p.at < 40) want.set('p' + (p.y * W + p.x) + '@' + p.at, { i: p.y * W + p.x, h: p, kind: 'plug' });
    for (const [k, rec] of v.holes) if (!want.has(k)) { for (const g of rec) { g.parent.remove(g); disposeTree(g); } v.holes.delete(k); }
    for (const [k, o] of want) {
      if (v.holes.has(k)) continue; const g = new T.Group(), top = terrainSurfaceHeight(v, o.h.x, o.h.y), parts = [g];
      if (o.kind === 'hole') {
        const voxel=(group,x,y,z,w,h,depth,material)=>{const geometry=new T.BoxGeometry(w,h,depth),mesh=new T.Mesh(geometry,material),edge=Art.outline(T,geometry);mesh.position.set(x,y,z);edge.position.copy(mesh.position);edge.userData.shared=false;group.add(mesh,edge);};
        voxel(g,0,.025,0,.48,.035,.48,holeMat);
        for(let i=0;i<4;i++)for(const side of [-1,1]){
          voxel(g,(i-1.5)*.15,.055,side*.30,.145,.09,.12,rimMat);
          voxel(g,side*.30,.055,(i-1.5)*.15,.12,.09,.145,rimMat);
        }
        for(let i=0;i<4;i++){const angle=i*1.7+o.i;voxel(g,Math.cos(angle)*.44,.065,Math.sin(angle)*.44,.10,.10,.10,rimMat);}
        const u=new T.Group(),ut=underTop(sim,o.i);
        for(const side of [-1,1]){voxel(u,side*.3,ut+.04,0,.12,.08,.7,rimMat);voxel(u,0,ut+.04,side*.3,.5,.08,.12,rimMat);}
        voxel(u,0,ut+.8,0,.44,1.6,.44,beamMat);
        u.position.set(o.h.x - CX, 0, o.h.y - CZ); v.underHoles.add(u); parts.push(u);
      } else { const geometry=new T.BoxGeometry(.6,.08,.6),c=new T.Mesh(geometry,plugMat),edge=Art.outline(T,geometry);c.position.y=.04;edge.position.y=.04;g.add(c,edge); }
      g.position.set(o.h.x - CX, top, o.h.y - CZ); v.holeGroup.add(g); v.holes.set(k, parts);
    }
  }
  function syncBadges(v) {
    const groups=new Map();
    for(const o of v.sim.orders){
      if(!ACTIVE[o.status])continue;
      const add=(building,pickup)=>{const key=(pickup?'pickup:':'delivery:')+building.id;if(!groups.has(key))groups.set(key,{building,pickup,orders:[]});groups.get(key).orders.push(o);};
      add(o.house,false);
      if(o.status!=='carrying')add(o.restaurant,true);
    }
    for(const [id,s] of v.badges)if(!groups.has(id)){v.signGroup.remove(s);disposeSprite(s);v.badges.delete(id);}
    for(const [key,{building,pickup,orders}] of groups){
      orders.sort((a,b)=>a.deadline-b.deadline);
      v.badgeScroll??=new Map();const offset=Math.min(v.badgeScroll.get(key)||0,Math.max(0,orders.length-3));v.badgeScroll.set(key,offset);
      const rows=orders.slice(offset,offset+3).map(o=>{
        const left=Math.max(0,o.deadline-v.sim.time),seconds=Math.ceil(left);
        const clock=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
        const robot=v.sim.robots.find(a=>a.id===o.robot);
        const preparing=pickup&&robot?.busyKind==='pickup'&&robot.pickupOrder===o.id&&robot.busy>0;
        return {id:o.id,status:o.status,label:pickup?(preparing?'PREPARING':'READY'):clock,remaining:preparing?1-robot.busy/R.robot.prepTime:Math.min(1,left/R.order.patience)};
      });
      const heading=pickup?'PICKUP':'DELIVERY',compact=!!v.compactBadges&&v.expandedBadge!==key,urgent=!pickup&&rows.some(r=>r.remaining<.25);
      const text=JSON.stringify([heading,rows,orders.length,compact,offset]);let s=v.badges.get(key);
      const cw=compact?48:160,ch=compact?40:28+rows.length*35+(orders.length>rows.length?10:0);
      if(s&&(s.userData.canvas.height!==ch||s.userData.canvas.width!==cw)){v.signGroup.remove(s);disposeSprite(s);v.badges.delete(key);s=null;}
      if(!s){
        s=sprite(cw,ch,3.4,3.4*ch/cw);s.material.map.magFilter=s.material.map.minFilter=T.NearestFilter;s.material.map.generateMipmaps=false;s.material.toneMapped=false;
        const blk=building.block,roof=architecture.roofHeight(blk);
        s.position.set(blk.x+(blk.w-1)/2-CX,v.map.elev[blk.y*W+blk.x]*U*VZ+roof+.7+s.scale.y/2,blk.y+(blk.d-1)/2-CZ);
        if(blk.acceptsOrders)s.position.x+=pickup?-.7:.7;
        s.userData.anchorY=s.position.y-s.scale.y/2;s.userData.building=building.name;s.userData.pickup=pickup;v.signGroup.add(s);v.badges.set(key,s);
      }
      s.userData.badgeKey=key;s.userData.compact=compact;s.userData.orderTotal=orders.length;s.userData.offset=offset;
      if(s.userData.text!==text){s.userData.text=text;if(compact)UI.paintOrderPin(s.userData.canvas,heading,orders.length,urgent,Number(String(rows[0].id).replace(/\D/g,''))||0,Math.min(...orders.map(o=>Math.max(0,(o.deadline-v.sim.time)/R.order.patience))));else UI.paintBuildingOrders(s.userData.canvas,heading,rows,orders.length,offset);s.userData.texture.needsUpdate=true;}
    }
  }
  function syncOverlay(v) {
    const layer = app.layer, sim = v.sim, show = layer !== 'surface'; v.overlay.visible = show; v.slopes.visible = false; syncUnderHeat(v); if (!show) return;
    const m = v.map, maxE = Math.max(1, ...m.elev.filter((e, i) => m.surface[i] === 'road' || m.surface[i] === 'grass'));
    const rgba = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const s = m.surface[i], ground = s === 'road' || s === 'grass'; let r = 0, g = 0, b = 0, a = 0;
      [r,g,b,a]=UI.heatColor(sim,m,layer,i,maxE);
      rgba.set([r, g, b, a], i * 4);
    }
    const attr = v.overlay.geometry.getAttribute('color'), nx = W * SUB + 1, ny = H * SUB + 1, arr = attr.array;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = Math.max(0, Math.min(W - 1, Math.round(-.5 + i / SUB - .001))), y = Math.max(0, Math.min(H - 1, Math.round(-.5 + j / SUB - .001))), k = (j * nx + i) * 4, c = (y * W + x) * 4;
      arr[k] = rgba[c]; arr[k + 1] = rgba[c + 1]; arr[k + 2] = rgba[c + 2]; arr[k + 3] = rgba[c + 3];
    }
    attr.needsUpdate = true;
  }
  function syncUnderHeat(v){
    const maxE=Math.max(1,...v.map.elev);for(let i=0;i<N;i++){
      const base=new T.Color((UNDER[v.sim.under[i]] || UNDER.soil)[0]);const [r,g,b,a]=UI.heatColor(v.sim,v.map,app.layer,i,maxE);
      if(a)base.lerp(new T.Color(r,g,b),a);v.underCells.setColorAt(i,base);
    }if(v.underCells.instanceColor)v.underCells.instanceColor.needsUpdate=true;
    for(const mesh of v.underRegionMeshes||[]){const colors=mesh.geometry.attributes.color,n=mesh.geometry.attributes.normal,c=new T.Color();mesh.userData.cells.forEach((cell,i)=>{v.underCells.getColorAt(cell,c);const shade=n.getY(i)>.5?1:n.getX(i)>.5?.88:.94;colors.setXYZ(i,c.r*shade,c.g*shade,c.b*shade);});colors.needsUpdate=true;}
  }
  function drawHeatmaps(){
    const v=app.tab==='build'?V.E:V.S;if(!v.map||!v.sim)return;
    if(app.tab==='build'){$('labName').textContent=v.map.name;$('labLin').textContent=(v.map.lineage||[]).join(' → ')}
    const maxE=Math.max(1,...v.map.elev.filter((e,i)=>['road','grass'].includes(v.map.surface[i])));
    for(const [id,layer,type] of [['labRobotHeat','robotMap','robot'],['labRatHeat','ratMap','rat']]){
      const canvas=$(id);if(id==='labRobotHeat')Skin.updateBuild(v,app.tab==='build');Skin.drawMemory(canvas,v,layer,type,UI,maxE,W,H);
      canvas.dataset.mapKey=v.map._key;canvas.dataset.simTime=v.sim.time;
    }
  }
  const eventFeed=new UI.EventFeed();let toastKey='';
  function updateToasts(now){
    const list=eventFeed.update(V.S.sim.events,V.S.sim,now),key=V.S.map._key+':'+list.map(item=>item.event.id).join(',');if(key===toastKey)return;toastKey=key;
    if(eventPanel.dataset.mapKey!==String(V.S.map._key)){eventPanel.replaceChildren();eventPanel.dataset.mapKey=V.S.map._key}
    const existing=new Map([...eventPanel.children].map(el=>[el.dataset.id,el]));eventPanel.replaceChildren(...list.map(({event})=>{
      let item=existing.get(String(event.id));if(!item){item=document.createElement('li');item.className='lab-toast';item.dataset.id=event.id;item.dataset.type=event.type;item.textContent=UI.eventText(event.text)}return item;
    }));
  }
  function surfaceY(v, p) {
    const xi = Math.max(0, Math.min(W - 1, Math.round(p.x))), yi = Math.max(0, Math.min(H - 1, Math.round(p.y))), s = v.map.surface[yi * W + xi];
    if (s === 'stairs' || s === 'bridge') return v.crossings.elevation({ x: p.x, y: p.y }) ?? 0;
    return Math.max(terrainSurfaceHeight(v, p.x, p.y), -.05);
  }
  const nearestWall = { distance: Infinity, x: 0, y: 0 };
  function facadeClearance(v, x, y) {
    nearestWall.distance = Infinity;
    for (const {left, right, top, bottom} of v.facades) {
      const dx = x - Math.max(left, Math.min(right, x));
      const dy = y - Math.max(top, Math.min(bottom, y));
      const distance = Math.hypot(dx, dy);
      if (distance >= nearestWall.distance) continue;
      nearestWall.distance = distance;
      if (distance > .0001) {
        nearestWall.x = dx / distance;
        nearestWall.y = dy / distance;
      } else {
        const west = x - left, east = right - x, north = y - top, south = bottom - y;
        const exit = Math.min(west, east, north, south);
        nearestWall.x = exit === west ? -1 : exit === east ? 1 : 0;
        nearestWall.y = nearestWall.x ? 0 : exit === north ? -1 : 1;
      }
    }
    return nearestWall;
  }
  function placePixelSprite(v, m, p, pane, agent) {
    const { model, pixels, display, pixelScale } = m;
    display.copy(model.position);
    m.displayScale = 1;
    if (!pixels) return;
    let dx = 0, dy = 0, lift = 0;
    const ground = (x, y) => {
      const tx = Math.round(x), ty = Math.round(y);
      if (tx < 0 || tx >= W || ty < 0 || ty >= H) return false;
      const cell = v.map.surface[ty * W + tx];
      return cell === 'road' || cell === 'grass';
    };
    if (pane === 'surface' && ground(p.x, p.y) && (!agent.move || agent.move.fl === agent.move.tl)) {
      const pad = .105;
      const half = pixelScale.x * model.scale.x * (agent.type === 'person' ? .38 : .46);
      const facing = facadeClearance(v, p.x, p.y);
      let gap = facing.distance;
      if (gap < half + pad) {
        const step = Math.min(.29, half + pad - gap);
        const ox = facing.x * step, oy = facing.y * step;
        const x = p.x + ox, y = p.y + oy;
        const nextGap = facadeClearance(v, x, y).distance;
        if (ground(x, y) && nextGap > gap) {
          dx = ox; dy = oy; gap = nextGap;
          lift = surfaceY(v, {x, y}) - surfaceY(v, p);
        }
        m.displayScale = T.MathUtils.clamp((gap - pad) / half, .66, 1);
      }
    }
    display.x += dx; display.z += dy; display.y += lift;
    const angle = model.rotation.y, c = Math.cos(angle), s = Math.sin(angle), scale = model.scale.x;
    pixels.position.set((c * dx - s * dy) / scale, .015 + lift / scale, (s * dx + c * dy) / scale);
    pixels.scale.copy(pixelScale).multiplyScalar(m.displayScale);
  }
  function renderPosition(v,a){
    const current=v.sim.pos(a),previous=v.renderFrom?.get(a.id);
    if(!app.running||v.key!=='S'||!previous)return current;
    const t=T.MathUtils.clamp(v.acc/R.tick,0,1);
    return {...current,x:previous.x+(current.x-previous.x)*t,y:previous.y+(current.y-previous.y)*t,z:previous.z+(current.z-previous.z)*t};
  }
  function placeAgents(v, pane, now, camera, viewportHeight, showRobotGoal) {
    const sim = v.sim, speechSlots = [];
    for (const a of sim.agents) {
      const m = v.models.get(a.id); if (!m) continue; const p = renderPosition(v,a);
      const show = pane === 'surface' ? p.layer === 'surface' : a.type === 'rat' && p.layer === 'under';
      let y;
      if (pane === 'surface') y = surfaceY(v, p) + (a.move && a.move.fl !== a.move.tl ? (p.layer === 'surface' ? -.35 * (1 - Math.abs(p.f - .5) * 2) : 0) : 0);
      else { const xi = Math.round(p.x), yi = Math.round(p.y); y = underTop(sim, yi * W + xi) + (a.move && a.move.fl !== a.move.tl ? .5 * (1 - Math.abs(p.f - .5) * 2) : 0); }
      m.model.visible = show; m.model.position.set(p.x - CX, y, p.y - CZ); m.model.rotation.y = -a.heading - Math.PI / 2;
      const moving = !!a.move && a.move.fl === a.move.tl;
      if (moving) m.model.position.y += Math.abs(Math.sin(now * .012)) * .025;
      m.legs.forEach((leg, i) => leg.rotation.x = moving ? Math.sin(now * .013 + (i % 2) * Math.PI) * .4 : 0);
      if (m.parcel) m.parcel.visible = a.carrying;
      placePixelSprite(v, m, p, pane, a);
      if (show && m.pixels && camera) pixelActors.update(T, m.pixels, camera, m.model.rotation.y, now, moving, a.carrying);
      if (m.name) {
        m.name.visible = false;
        if (m.name.visible) {
          tagText(m.name, a.id, tagColors[a.type]);
          const labelHeight = a.type === 'rat' ? 1.37 : 2.03;
          m.name.position.copy(m.display).add(tmpV.set(0, labelHeight * m.displayScale, 0));
        }
      }
      const message = a.type === 'robot' ? (a.state==='charging'?'Charging '+Math.round(a.energy)+'%':showRobotGoal && a.id === app.followRobot ? robotSpeech(a, sim) : '')
        : a.iconUntil > sim.time ? speechLines[a.icon] ?? a.icon : '';
      m.intent.visible=show&&showRobotGoal&&(a.id===app.selected||a.state==='charging');
      if(m.intent.visible&&camera)placeIntent(m,a,sim,camera,viewportHeight);
      m.bubble.visible = show && !!message && !m.intent.visible;
      if (m.bubble.visible && camera) placeSpeech(m, a, message, camera, viewportHeight, speechSlots);
    }
  }
  function syncSlow(v) { syncHoles(v); syncBadges(v); if (v.sim.under.join('') !== v.underKey) buildUnder(v);syncOverlay(v); }

  /* ================= Simulate tab ================= */
  function refreshSim(force) {
    const v = V.S, m = v.sim.summary();
    $('labName').textContent = displayTownName(v.map); $('labLin').textContent = (v.map.lineage || []).join(' → '); $('labLin').title = $('labLin').textContent;
    if (force && v.map.seed != null) $('labSeed').value = v.map.seed;
    $('mDelivered').textContent=m.delivered;$('mStolen').textContent=m.stolen;$('mTimeout').textContent=m.timeout;
    $('mSr').textContent=pct(m.successRate);$('mAv').textContent=secs(m.avgTime);
    $('mDug').textContent=m.holesDug;$('mThefts').textContent=m.thefts;$('mShoos').textContent=m.shoos;$('mPlugged').textContent=m.holesPlugged;Skin.updatePerformance(v.sim,R.order.patience);
    const act = v.sim.orders.filter(o => ACTIVE[o.status]).sort((a, b) => a.deadline - b.deadline);
    $('labOrders').innerHTML = act.map(o => { const left = Math.max(0, o.deadline - v.sim.time), f = left / R.order.patience;
      return '<button type="button" data-order="'+o.id+'" class="lab-order' + (f < .25 ? ' low' : '') + '"><span>' + o.id + ' · ' + o.house.name + ' · ' + (o.status === 'waiting' ? 'waiting' + (o.unreachable ? ' ⚠ unreachable' : '') : UI.agentDisplayName(o.robot) + (o.status === 'carrying' ? ' delivering' : ' to pickup')) + '</span><span class="b"><i style="width:' + Math.round(f * 100) + '%"></i></span><span class="t">' + Math.ceil(left) + 's</span></button>'; }).join('') || '<span style="color:#6a7a90">No active orders.</span>';
    comparison.update();drawHeatmaps();
  }
  function focusOrder(id){
    const order=V.S.sim.orders.find(o=>o.id===id);if(!order)return;
    if(app.tab==='build')return;
    setTab('sim');setView('surface');
    const block=order.house.block,p=block?{x:block.x+(block.w-1)/2,y:block.y+(block.d-1)/2}:order.house.doorP;
    V.S.expandedBadge='delivery:'+order.house.id;V.S.badgeScroll??=new Map();
    const related=V.S.sim.orders.filter(o=>ACTIVE[o.status]&&o.house.id===order.house.id).sort((a,b)=>a.deadline-b.deadline);
    V.S.badgeScroll.set(V.S.expandedBadge,Math.max(0,related.findIndex(o=>o.id===id)));syncBadges(V.S);
    window.focusLabLocation?.({...p,height:block?architecture.roofHeight(block)/2:0});
  }
  $('labOrders').onclick=event=>{const row=event.target.closest('[data-order]');if(row)focusOrder(row.dataset.order);};
  function loadTown(map,options={}) { if(app.tab==='build')setTab('sim'); loadVisual(V.S, map,options); app.running = false; app.selected = null; app.followRobot = null; app.cell = null; syncCounts(); control(); refreshSim(true); }
  function generateRun(map,randomized=false){
    const editing=app.tab==='build',current=editing?V.E.map:V.S.map;
    map={...map,ordersPerBatch:current.ordersPerBatch||10,...(!randomized?{actorCounts:current.actorCounts}: {})};
    if(editing){replaceDraft(map);setTab('build');}else loadTown(map);
  }
  $('labGen').onclick = () => generateRun(L.generateMap(+$('labSeed').value || 0,{relief:0}));
  $('labRand').onclick=()=>{const seed=1+Math.floor(Math.random()*99999);$('labSeed').value=seed;generateRun(L.randomizeMap(seed),true);};
  $('labOrig').onclick = () => generateRun(L.townMap());
  $('labEdit').onclick = () => {
    if(app.tab==='build'){saveDraft();return;}
    if (draftSource !== V.S.map._key) replaceDraft(V.S.map);
    setTab('build');
  };
  for(const [id,delta] of [['fewerOrders',-1],['moreOrders',1]])$(id).onclick=()=>{
    if(app.tab!=='build')$('labEdit').onclick();
    V.E.map.ordersPerBatch=T.MathUtils.clamp((V.E.map.ordersPerBatch||10)+delta,1,80);
    V.E.sim=new L.LabSim(V.E.map,simOptions());buildModels(V.E);syncCounts();buildCheck();
  };
  function setTab(t) {
    app.tab = t; for (const b of panel.querySelectorAll('.lab-tabs button')) b.setAttribute('aria-selected', b.dataset.tab === (t==='build'?'sim':t));
    for (const s of panel.querySelectorAll('[data-pane]')) s.hidden = s.dataset.pane !== (t==='build'?'sim':t);
    if (t === 'build') {
      app.running = false;
      app.followRobot = null;
      if ((tool === 'rock' || tool === 'soil') !== (app.view === 'under')) selectTool(app.view === 'under' ? 'rock' : 'water-brush');
      buildCheck();
    }
    clearPlacement();
    syncCounts();
    control();
    if (t === 'compare') comparison.render();panel.querySelector('h3').textContent=t==='compare'?'Compare environments':'Learning map';
    app.selected = null; app.cell = null;document.body.classList.toggle('lab-editing',t==='build');$('labEdit').textContent=t==='build'?'Save':'Edit';drawHeatmaps();
  }
  panel.querySelectorAll('.lab-tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  function setView(v){
    app.view=v==='under'?'under':'surface';
    document.body.dataset.editLayer=app.view;
    for(const b of mapControls.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',String(b.dataset.v===app.view));
    clearPlacement();
    if (app.tab === 'build') selectTool(app.view === 'under' ? 'rock' : 'water-brush');
  }
  mapControls.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>setView(b.dataset.v));
  $('labLayer').onchange=()=>{app.layer=$('labLayer').value;for(const v of Object.values(V)){v.overlayLayer=null;syncOverlay(v)}};

  /* ================= header controls ================= */
  function speed() { return $('speed').value === '160' ? 16 : $('speed').value === '1200' ? 8 : 4; }
  function control() {
    if (!app.enabled) return;
    $('play').textContent = app.running ? 'Pause' : 'Start';
    $('play').disabled=app.nycPicking||(app.tab==='build'&&$('bSave').disabled);
    $('reset').disabled=app.nycPicking||app.tab==='build';
    $('followDog').disabled=app.nycPicking||app.tab==='build'||!V.S.sim.robots.length;
    const m = V.S.sim.summary();
    $('gameHud').textContent='';
    $('gameGoal').textContent = 'Delivery Bots · ' + displayTownName(V.S.map) + ' · t = ' + Math.floor(m.time) + ' s';
  }
  $('play').onclick = () => {
    if (app.tab === 'build') { if(saveDraft()){app.running=true;control();}return; }
    if (V.S.sim.done) loadVisual(V.S, V.S.map);
    app.running = !app.running;
    control();
  };
  $('reset').onclick = () => { loadTown(V.S.map,{archive:false}); };
  $('speed').onchange = null;

  /* ================= Build ================= */
  const TOOLS={g:[['water-brush','Water brush'],['land-brush','Land brush'],['bridge','Place bridge']],u:[['rock','Rock'],['soil','Soil']]};
  let tool='water-brush';
  $('placeCharger').onclick=()=>selectTool('charger');
  function newBuildingRole(){return tool==='building'?buildStyles.find(style=>style.kind===selectedModel)?.role:null;}
  let draftSource = null, placement = null;
  const undoMaps = [];
  const modelCards = [...buildPanel.querySelectorAll('[data-model]')];
  let selectedModel = buildStyles[0]?.kind, thumbnailsDrawn = false;
  const ghost = new T.Group(), ghostMaterial = new T.MeshBasicMaterial({ color: '#a9d4ff', transparent: true, opacity: .4, depthWrite: false });
  const doorMark = new T.Mesh(new T.RingGeometry(.24, .35, 24),
    new T.MeshBasicMaterial({ color: '#438572', side: T.DoubleSide, depthTest: false }));
  doorMark.rotation.x = -Math.PI / 2;
  doorMark.renderOrder = 10;
  V.E.surface.add(ghost, doorMark);
  doorMark.visible = false;
  let stroke=null;
  const brushPreview=new T.InstancedMesh(new T.BoxGeometry(1,.035,1),new T.MeshBasicMaterial({color:'#67b8dd',transparent:true,opacity:.78,depthTest:false,depthWrite:false}),N);
  brushPreview.count=0;brushPreview.visible=false;brushPreview.renderOrder=16;V.E.surface.add(brushPreview);
  function cancelPaint(){stroke=null;app.paintActive=false;brushPreview.visible=false;brushPreview.count=0;}
  function updateStroke(cell){
    if(!stroke)return;
    if(stroke.points.at(-1)?.x!==cell.x||stroke.points.at(-1)?.y!==cell.y)stroke.points.push(cell);
    const result=L.paintWaterStroke(stroke.base,stroke.points,tool==='water-brush');stroke.result=result;
    brushPreview.material.color.set(tool==='water-brush'?'#67b8dd':'#e5e5d2');brushPreview.count=result.cells.length;
    result.cells.forEach((i,k)=>{dummy.position.set(i%W-CX,.075,Math.floor(i/W)-CZ);dummy.scale.set(1,1,1);dummy.updateMatrix();brushPreview.setMatrixAt(k,dummy.matrix);});
    brushPreview.instanceMatrix.needsUpdate=true;brushPreview.visible=true;brushPreview.frustumCulled=false;
  }
  function editBrush(cell){const result=L.paintWaterStroke(V.E.map,[cell],tool==='water-brush');if(result.changed)commitEdit(result.map);}
  function previewBridge(cx,cy){
    const plan=L.planBridge(V.E.map,cx,cy),cells=plan.cells||[cy*W+cx];
    const center=cells.reduce((p,i)=>({x:p.x+i%W,y:p.y+Math.floor(i/W)}),{x:0,y:0});center.x/=cells.length;center.y/=cells.length;
    const preview=architecture.create({kind:'bridge',role:'bridge',w:1.05,d:Math.max(2,cells.length+.4),name:'Bridge preview'});
    if(plan.axis==='x')preview.rotation.y=Math.PI/2;
    preview.position.set(center.x-CX,.12,center.y-CZ);preview.traverse(part=>{if(part.isMesh)part.material=ghostMaterial;if(part.isLineSegments)part.visible=false;});
    ghost.clear();ghost.add(preview);ghostMaterial.color.set(plan.error?'#e67e79':'#91c8fb');doorMark.visible=false;
    app.placementValid=!plan.error;$('editStatus').textContent=plan.error||'';$('editStatus').hidden=!plan.error;
    return plan;
  }
  function currentCounts(sim) {
    return { robot: sim.robots.length, person: sim.people.length, rat: sim.rats.length };
  }
  function syncCounts() {
    const v = app.tab === 'build' ? V.E : V.S;
    $('orderRate').textContent=v.map.ordersPerBatch||10;
    const counts = v.map?.actorCounts || currentCounts(v.sim);
    for (const [type] of participantTypes) $('count-' + type).value = counts[type];
  }
  function setCount(type, value) {
    if (app.tab !== 'build') $('labEdit').onclick();
    const counts = Object.fromEntries(participantTypes.map(([type]) => [type, Number($('count-' + type).value)]));
    counts[type] = T.MathUtils.clamp(Math.trunc(value), 0, L.MAX_ACTOR_COUNT);
    V.E.map.actorCounts = counts;
    V.E.sim = new L.LabSim(V.E.map, simOptions());
    buildModels(V.E);
    syncCounts();
    buildCheck();
  }
  for (const [type] of participantTypes) $('count-' + type).onchange = e => setCount(type, +e.target.value);
  buildPanel.querySelectorAll('[data-count]').forEach(button => button.onclick = () => {
    const {count, delta} = button.dataset;
    setCount(count, Number($('count-' + count).value) + Number(delta));
  });
  function replaceDraft(map) {
    draftSource = V.S.map._key;
    undoMaps.length = 0;
    clearPlacement();
    loadVisual(V.E, map);
    V.E.map.actorCounts ??= currentCounts(V.E.sim);
    syncCounts();
    buildCheck();
  }
  function commitEdit(map) {
    undoMaps.push(V.E.map);
    if (undoMaps.length > 30) undoMaps.shift();
    if (map.lineage.at(-1) !== 'hand-built edits') map.lineage.push('hand-built edits');
    if (!/ · edited$/.test(map.name)) map.name += ' · edited';
    clearPlacement();
    loadVisual(V.E, map);
    syncCounts();
    buildCheck();
  }
  function undoEdit(){
    const map = undoMaps.pop();
    if (!map) return;
    clearPlacement();
    loadVisual(V.E, { ...map, actorCounts: V.E.map.actorCounts });
    syncCounts();
    buildCheck();
  };
  function clearPlacement() {
    cancelPaint();
    placement = null;
    ghost.clear();
    doorMark.visible = false;
    app.placementValid=false;
  }
  function updateModelSelection(){
    $('placeCharger').setAttribute('aria-pressed',String(tool==='charger'));
    for(const card of modelCards)card.setAttribute('aria-pressed',String(tool==='building'&&card.dataset.model===selectedModel));
  }
  function selectTool(next){
    tool=next;cancelPaint();clearPlacement();updateModelSelection();
    for(const button of buildPanel.querySelectorAll('[data-tool]'))button.setAttribute('aria-pressed',String(button.dataset.tool===tool));
    $('editStatus').hidden=true;
  }
  for(const [group,list] of Object.entries(TOOLS))buildPanel.querySelector('[data-group="'+group+'"]').innerHTML=list.map(([id,name])=>id==='bridge'?'<button class="lab-water-bridge" data-tool="bridge" aria-pressed="false"><canvas id="bridgeThumb" width="'+thumbWidth+'" height="'+thumbHeight+'" aria-hidden="true"></canvas><span>Bridge</span></button>':'<button data-tool="'+id+'" aria-pressed="false">'+name+'</button>').join('');
  buildPanel.querySelectorAll('[data-tool]').forEach(button=>button.onclick=()=>{if(app.tab!=='build')$('labEdit').onclick();selectTool(button.dataset.tool)});
  buildPanel.querySelector('[data-tool="water-brush"]').title='Hold and drag on the map to paint water.';
  buildPanel.querySelector('[data-tool="land-brush"]').title='Hold and drag to restore land.';
  buildPanel.querySelector('[data-tool="bridge"]').title='Point at water and click to connect its two banks.';
  for(const card of modelCards)card.onclick=()=>{
    if(app.tab!=='build')$('labEdit').onclick();
    selectedModel=card.dataset.model;selectTool('building');
  };
  function drawBuildingThumbnails(renderer) {
    if (thumbnailsDrawn || !modelCards.length || !renderer.readRenderTargetPixels) return;
    thumbnailsDrawn = true;
    const previewScene = new T.Scene();
    previewScene.background = new T.Color('#edf2fa');
    const sun = new T.DirectionalLight('#fff3df', 1.8);
    sun.position.set(-3, 6, 5);
    previewScene.add(sun, new T.HemisphereLight('#f7faff', '#b3c4df', 1.45));
    const previewCamera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 30);
    const target = new T.WebGLRenderTarget(thumbWidth, thumbHeight, { colorSpace:T.SRGBColorSpace,depthBuffer:true,stencilBuffer:true });
    const originalTarget = renderer.getRenderTarget();
    const pixels = new Uint8Array(thumbWidth * thumbHeight * 4);
    const rowSize = thumbWidth * 4;
    try {
      const bridgeStyle={kind:'bridge',role:'bridge',w:2,d:3,source:{kind:'bridge',role:'bridge',w:2,d:3}};
      for (const [index, style] of [...buildStyles,bridgeStyle].entries()) {
        const model = copyBuilding(style, { x: 0, y: 0, w: style.w, d: style.d }, 0);
        model.position.set(0, 0, 0);
        const bounds = buildingMeshBounds(model);
        const center = bounds.getCenter(new T.Vector3());
        previewCamera.position.copy(center).add(new T.Vector3(5, 3.6, 6));
        previewCamera.lookAt(center);
        previewCamera.updateMatrixWorld();
        const frame = bounds.applyMatrix4(previewCamera.matrixWorldInverse);
        const size = frame.getSize(new T.Vector3()), mid = frame.getCenter(new T.Vector3());
        const ratio = thumbWidth / thumbHeight;
        const halfHeight = Math.max(size.y, size.x / ratio) * .58;
        previewCamera.left = mid.x - halfHeight * ratio;
        previewCamera.right = mid.x + halfHeight * ratio;
        previewCamera.top = mid.y + halfHeight;
        previewCamera.bottom = mid.y - halfHeight;
        previewCamera.updateProjectionMatrix();
        previewScene.add(model);
        renderer.setRenderTarget(target);
        renderer.render(previewScene, previewCamera);
        renderer.readRenderTargetPixels(target, 0, 0, thumbWidth, thumbHeight, pixels);
        previewScene.remove(model);model.traverse(o=>{if(o.material?.userData.privateOutline)o.material.dispose();});
        const ctx = (style.kind==='bridge'?$('bridgeThumb'):modelCards[index].querySelector('canvas')).getContext('2d');
        const image = ctx.createImageData(thumbWidth, thumbHeight);
        for (let y = 0; y < thumbHeight; y++) {
          const row = (thumbHeight - 1 - y) * rowSize;
          image.data.set(pixels.subarray(row, row + rowSize), y * rowSize);
        }
        ctx.putImageData(image, 0, 0);
      }
    } finally {
      renderer.setRenderTarget(originalTarget);
      target.dispose();
    }
  }
  function previewPlacement(cx, cy) {
    const role = newBuildingRole();
    const style = buildStyles.find(style => style.kind === selectedModel);
    if (!role || !style) return null;
    if (placement?.cx === cx && placement?.cy === cy && placement.style === style && placement.block.role === role) return placement;
    const map = V.E.map, {w, d} = style, kind=role==='facility'?((map.blocks||[]).filter(b=>b.role==='facility').length%2?'toilet':'park'):role==='house'?((map.blocks||[]).filter(b=>b.role==='house').length%2?'glass':'rowhouse'):style.kind, x = cx - Math.floor((w - 1) / 2), y = cy - Math.floor((d - 1) / 2);
    const existing = new Set((map.blocks || []).map(block => block.name));
    let number = 1;
    while (existing.has(style.label + ' ' + number)) number++;
    const block = { x, y, w, d, kind, role, name: style.label + ' ' + number, height: style.source.height, added: true };
    let reason = x < 0 || y < 0 || x + w > W || y + d > H ? 'Keep the whole building inside the map.' : '';
    const cells = [];
    if (!reason) {
      for (let yy = y; yy < y + d; yy++) for (let xx = x; xx < x + w; xx++) cells.push(yy * W + xx);
      if (cells.some(i => ['house', 'restaurant','facility'].includes(map.surface[i]))) reason = 'This overlaps another building.';
      else if (cells.some(i => ['water', 'bridge', 'stairs'].includes(map.surface[i]))) reason = 'Leave the river and bridge clear.';
      else if (V.E.riverCenter) {
        for (let xx = x - .5; xx <= x + w - .5; xx += .25) {
          const river = V.E.riverCenter(xx);
          if (river >= y - .5 - L.RIVER_CLEARANCE && river <= y + d - .5 + L.RIVER_CLEARANCE) {
            reason = 'Leave a clear riverbank.';
            break;
          }
        }
      }
    }
    const door = reason ? null : L.buildingDoor(map, cells);
    if (!reason && door == null) reason = 'Leave a road or lawn cell for the entrance.';
    if (!reason) {
      const neighbors = V.E.sim.buildings.filter(building => cells.includes(building.door));
      if (neighbors.length) {
        const surface = map.surface.slice();
        for (const i of cells) surface[i] = role;
        if (neighbors.some(building => L.buildingDoor({ ...map, surface }, building.cells) == null)) {
          reason = 'Keep the neighboring building entrance clear.';
        }
      }
    }
    const elevation = cells.length ? +(cells.reduce((sum, i) => sum + map.elev[i], 0) / cells.length).toFixed(1) : map.elev[cy * W + cx];
    const preview = copyBuilding(style, block, elevation * U * VZ);
    preview.traverse(part => {
      if (!part.visible) return;
      if (part.isMesh) part.material = ghostMaterial;
      if (part.isLine) part.visible = false;
    });
    ghost.clear();
    ghostMaterial.color.set(reason ? '#e67e79' : '#91c8fb');
    ghost.add(preview);
    doorMark.visible = door != null;
    if (doorMark.visible) {
      const p = V.E.sim.P(door);
      doorMark.position.set(p.x - CX, terrainSurfaceHeight(V.E, p.x, p.y) + .09, p.y - CZ);
    }
    app.placementValid=!reason;
    $('editStatus').textContent=reason; $('editStatus').hidden=!reason;
    placement = {cx, cy, style, block, cells, elevation, reason};
    return placement;
  }
  function placeBuilding(cx, cy) {
    const candidate = previewPlacement(cx, cy);
    if (!candidate || candidate.reason) return;
    const {block, cells, elevation} = candidate, map = L.cloneMap(V.E.map);
    if (!map.blocks) {
      map.blocks = V.E.sim.buildings.map(building => ({ name: building.name, x: building.x, y: building.y,
        w: 1, d: 1, height: 1.5, kind: 'rowhouse', role: building.type }));
    }
    map.blocks.push(block);
    for (const i of cells) map.elev[i] = elevation;
    L.paintBlocks(map);
    L.protectNests(map);
    commitEdit(map);
  }
  function deleteBuildingAt(cx,cy){
    const original=V.E.map,index=(original.blocks||[]).findIndex(b=>cx>=b.x&&cx<b.x+b.w&&cy>=b.y&&cy<b.y+b.d),cell=cy*W+cx;
    const chargers=original.chargers||V.E.sim.chargers;
    if(index<0&&!chargers.includes(cell))return;
    const map=L.cloneMap(original);map.chargers=chargers.slice();
    if(index>=0){const block=map.blocks.splice(index,1)[0];for(let y=block.y;y<block.y+block.d;y++)for(let x=block.x;x<block.x+block.w;x++){const i=y*W+x;map.surface[i]='road';map.elev[i]=0;if(map.under[i]==='nest')map.under[i]='soil';}}
    else map.chargers=map.chargers.filter(i=>i!==cell);
    commitEdit(map);
  }
  function paint(cx,cy){
    if(tool==='delete-building'){deleteBuildingAt(cx,cy);return;}
    if(tool==='charger'){
      const map=L.cloneMap(V.E.map),cell=cy*W+cx;
      if(!['road','grass'].includes(map.surface[cell]))return;
      map.chargers=(map.chargers||V.E.sim.chargers).slice();if(!map.chargers.includes(cell)){map.chargers.push(cell);commitEdit(map);}return;
    }
    if(newBuildingRole()){placeBuilding(cx,cy);return;}
    if(tool==='water-brush'||tool==='land-brush'){editBrush({x:cx,y:cy});return;}
    if(tool==='bridge'){const result=L.placeBridge(V.E.map,cx,cy);if(result.error){$('editStatus').textContent=result.error;$('editStatus').hidden=false;}else commitEdit(result.map);return;}
    const map=L.cloneMap(V.E.map),i=cy*W+cx;
    if((tool==='rock'||tool==='soil')&&map.under[i]!=='water'&&!V.E.sim.nests.has(i))map.under[i]=tool;
    if(tool==='lawn'&&map.surface[i]==='road')map.surface[i]='grass';
    if(tool==='pave'&&map.surface[i]==='grass')map.surface[i]='road';
    if(map.surface[i]!==V.E.map.surface[i]||map.under[i]!==V.E.map.under[i])commitEdit(map);
  }
  function buildCheck() {
    Skin.updateBuild(V.E);
    const s = V.E.sim, out = [];
    if (!L.walkConnected(V.E.map)) out.push('<div class="lab-warn">Streets are not all connected.</div>');
    if (!s.restaurants.length) out.push('<div class="lab-warn">Needs at least one restaurant.</div>');
    if (s.restaurants.length) { const reach = new Set([s.restaurants[0].door]), q = [s.restaurants[0].door];
      while (q.length) { const i = q.pop(); for (const j of s.neighbors(i)) if (!reach.has(j) && Number.isFinite(s.surfaceCost('robot', i, j, 1))) { reach.add(j); q.push(j); } }
      const bad = s.houses.filter(h => !reach.has(h.door)).length;
      out.push(bad ? '<div class="lab-warn">' + bad + ' house(s) unreachable for robots.</div>' : '<div class="lab-ok">Every house is reachable for robots.</div>'); }
    const missing = [['robot', s.robots, 'Deliver robots need a restaurant entrance.'], ['person', s.people, 'Pedestrians need a home entrance.'],
      ['rat', s.rats, 'Rats need a nest beneath a restaurant.']].filter(([type, agents]) => (V.E.map.actorCounts?.[type] ?? agents.length) !== agents.length);
    for (const [, , message] of missing) out.push('<div class="lab-warn">' + message + '</div>');
    $('bSave').disabled = missing.length > 0;
    control();
    $('editStatus').innerHTML=out.filter(text=>text.includes('lab-warn')).join('');
    $('editStatus').hidden=!$('editStatus').textContent;
  }
  function saveDraft(){
    if($('bSave').disabled)return false;
    loadTown(V.E.map);setView('surface');app.running=false;draftSource=null;control();return true;
  }
  $('bSave').onclick=saveDraft;

  /* ================= Saved environment comparisons (no background simulations) ================= */
  let storage=null;try{storage=window.localStorage}catch{}
  const history=new UI.ComparisonHistory({storage});let runSerial=0;
  const comparison={
    current:null,wantCapture:false,lastRender:'',artFailures:new Set(),
    begin(v){
      const map=L.cloneMap(v.map);delete map._key;
      this.current={id:Date.now()+'-'+(++runSerial),map,options:{orderSeed:v.sim.orderSeed,agentSeed:v.sim.agentSeed,learning:v.sim.learning,actorCounts:map.actorCounts,ordersPerBatch:map.ordersPerBatch||10},preview:null,elapsed:0,progress:0,metrics:v.sim.summary(),benchmark:null};
      this.wantCapture=true;this.lastRender='';this.render();
    },
    update(){
      if(!this.current)return;const s=V.S.sim;this.current.progress=s.benchmarkOrders.length;
      if(s.benchmarkResult&&!this.current.benchmark){
        this.current.benchmark={...s.benchmarkResult};this.current.metrics=s.summary();this.current.elapsed=s.time;
        history.consider(this.current);this.wantCapture=true;this.lastRender='';
      }
      this.render();
    },
    beforeLoad(v,archive=true){
      if(!this.current||!v.sim)return;this.update();
      if(archive){if(this.renderer){this.wantCapture=true;this.capture(this.renderer,this.scene,false)}this.current.elapsed=v.sim.time;this.current.metrics=v.sim.summary();this.current.progress=v.sim.benchmarkOrders.length;history.remember(this.current)}
    },
    capture(renderer,scene,updateSaved=true){
      if(!this.wantCapture||!this.current||!renderer.domElement||!renderer.getSize)return;
      const v=V.S,oldLayer=app.layer,viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest();
      try{
        const size=renderer.getSize(new T.Vector2()),width=Math.min(size.x,size.y*1.6),height=width/1.6;if(width<1)return;
        const camera=new T.OrthographicCamera(-35.2,35.2,22,-22,.1,220);camera.position.set(43,60,53);camera.lookAt(0,0,0);camera.updateProjectionMatrix();
        app.layer='surface';pass(v,'surface',lastNow,camera,240,false);sizePlaceLabels(v,'surface',camera,240,4.5);renderer.setViewport(0,0,width,height);renderer.setScissor(0,0,width,height);renderer.setScissorTest(true);renderer.render(scene,camera);
        const canvas=document.createElement('canvas');canvas.width=384;canvas.height=240;const ctx=canvas.getContext('2d'),ratio=renderer.getPixelRatio();
        ctx.drawImage(renderer.domElement,0,renderer.domElement.height-height*ratio,width*ratio,height*ratio,0,0,384,240);
        this.current.preview=canvas.toDataURL('image/webp',.78);this.current.previewArt=ART_REVISION;if(updateSaved)history.updatePreview(this.current.id,this.current.preview,ART_REVISION);this.lastRender='';
      }catch{ /* A blocked screenshot does not interrupt the running city. */ }
      finally{app.layer=oldLayer;v.overlayLayer=null;renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);this.wantCapture=false;}
      this.render();
    },
    refreshArtwork(renderer){
      if(!renderer.getRenderTarget||!renderer.setRenderTarget||!renderer.readRenderTargetPixels)return;
      const record=[...history.best,history.previous].filter(Boolean).find(r=>r.previewArt!==ART_REVISION&&!this.artFailures.has(r.id));
      if(!record)return;
      const stage=new T.Scene();stage.background=scene.background;
      for(const light of scene.children)if(light.isLight){const copy=light.clone();copy.castShadow=false;stage.add(copy);}
      const map=record.map,river=new T.Group(),surface=new T.Group(),under=new T.Group();stage.add(surface,river);
      const town={map,river,surface,under,riverCenter:null,sim:new L.LabSim(map)};buildTerrain(town);buildRiverVisual(town);buildChargers(town);
      for(const block of map.blocks||[]){const model=architecture.create(block);model.position.set(block.x+(block.w-1)/2-CX,0,block.y+(block.d-1)/2-CZ);stage.add(model);}
      const camera=new T.OrthographicCamera(-35.2,35.2,22,-22,.1,220);camera.position.set(43,60,53);camera.lookAt(0,0,0);camera.updateProjectionMatrix();
      const target=new T.WebGLRenderTarget(384,240,{colorSpace:T.SRGBColorSpace,depthBuffer:true,stencilBuffer:true}),previous=renderer.getRenderTarget();
      try{
        renderer.setRenderTarget(target);renderer.render(stage,camera);
        const pixels=new Uint8Array(384*240*4);renderer.readRenderTargetPixels(target,0,0,384,240,pixels);
        const canvas=document.createElement('canvas');canvas.width=384;canvas.height=240;const ctx=canvas.getContext('2d'),image=ctx.createImageData(384,240);
        for(let y=0;y<240;y++)image.data.set(pixels.subarray((239-y)*384*4,(240-y)*384*4),y*384*4);
        ctx.putImageData(image,0,0);history.updatePreview(record.id,canvas.toDataURL('image/webp',.78),ART_REVISION);this.lastRender='';
      }catch{this.artFailures.add(record.id); /* A context reset reloads the page and retries these previews. */ }
      finally{renderer.setRenderTarget(previous);target.dispose();town.terrain.material.userData.surfaceTexture?.dispose();town.terrain.material.dispose();disposeTree(surface);disposeTree(river);}
      this.render();
    },
    render(){
      if(!this.current)return;const s=V.S.sim,live=s.summary(),options=this.current.options,best=history.bestFor(options),previous=history.previous;
      const liveFitness=L.fitness(live);$('compareLive').textContent='Live Fitness '+(Number.isFinite(liveFitness)?liveFitness.toFixed(1):'—')+' · Benchmark progress '+Math.min(20,s.benchmarkOrders.length)+'/20 · Simulation continues';
      const key=history.revision+':'+this.current.id;if(key===this.lastRender)return;this.lastRender=key;
      renderComparisonCard('best',best,previous);renderComparisonCard('previous',previous,best);
      $('compareNote').textContent=best&&previous&&best.id===previous.id?'Both cards show the same environment: the previous environment is also the best so far.':previous&&UI.comparisonConfig(previous.options)!==UI.comparisonConfig(options)?'The previous environment used different order or learning settings; its score is for reference only.':'Best scores compare the first 20 resolved orders using the same order seed and learning settings.';
    },
  };
  function renderComparisonCard(slot,record,other){
    const el=$('compare-'+slot);Skin.compareGlyph(el,record,other);el.querySelector('button').disabled=!record;
    const image=el.querySelector('img'),placeholder=el.querySelector('.compare-placeholder'),hasPreview=record?.previewArt===ART_REVISION&&!!record?.preview?.startsWith('data:image/');
    image.hidden=!hasPreview;placeholder.hidden=hasPreview;if(hasPreview)image.src=record.preview;else image.removeAttribute('src');
    el.querySelector('.compare-name').textContent=record?displayTownName(record.map):'No record yet';
    el.querySelector('.compare-score').textContent=record?.benchmark?record.benchmark.fitness.toFixed(1):'—';
  }
  for(const slot of ['best','previous'])$('compare-'+slot).querySelector('button').onclick=()=>{
    const record=slot==='best'?history.bestFor(comparison.current.options):history.previous;if(!record)return;
    runOrderSeed=record.options.orderSeed||7;
    loadTown(record.map,{archive:false});$('speed').value='650';setTab('sim');setView('surface');
  };

  // The map fills the window behind the glass panels; the camera frames the town inside the free area between them.
  window.labCameraInsets = () => {
    if (!app.enabled || innerWidth < 761) return null;
    const left=dockPanels[0].closed?0:buildPanel.getBoundingClientRect().right;
    const openRight=dockPanels.filter(d=>d.side==='right'&&d.el!==ordersPanel&&!d.closed);
    const right=openRight.length?innerWidth-Math.min(...openRight.map(d=>d.el.getBoundingClientRect().left)):0;
    return { left: Math.max(0, left), right: Math.max(0, right), top: Math.max(72,Math.min(innerHeight*.32,ordersPanel.getBoundingClientRect().bottom)), bottom: 56 };
  };
  /* ================= start ================= */
  loadVisual(V.S, L.generateMap(12,{relief:0})); loadVisual(V.E, L.townMap());
  app.enabled=true;app.running=false;labRoot.visible=true;sim.pause();
  document.body.classList.add('agents-mode','lab-mode');
  [...$('speed').options].forEach((option,index)=>option.textContent=['Normal 1×','Fast 4×','Medium 2×'][index]);
  $('speed').value='650';setTab('sim');setView('surface');$('labLayer').onchange();control();refreshSim(true);

  if(window.DeliveryNYCMap&&window.DeliveryNYCData){
    nycUI=window.DeliveryNYCMap.create({document,window,panel:environmentNYC,
      onPickerChange:show=>{app.nycPicking=show;app.running=false;control();},
      onImport:(data,agents)=>{
        const map=window.DeliveryNYCData.makeMap(data,agents,L);map.ordersPerBatch=V.S.map.ordersPerBatch||10;
        if(!V.S.map.nyc){ownEnvironmentMap=L.cloneMap(V.S.map);ownEnvironmentDraft={editing:app.tab==='build',map:L.cloneMap(V.E.map)};}loadTown(map);setView('surface');window.focusLabLocation?.({x:CX,y:CZ});
      }});
  }else{$('selectNYC').disabled=true;environmentNYC.textContent='NYC map scripts could not load. Reload the page.';}
  let slowAt = 0, uiAt = 0;
  function panes(){return [{v:app.tab==='build'?V.E:V.S,pane:app.view}]}
  function chosenAgent() {
    const v = app.tab === 'build' ? V.E : V.S;
    const id = app.followRobot || app.selected;
    const agent = v.sim.agents.find(a => a.id === id) || v.sim.robots[0];
    return agent ? v.sim.pos(agent) : { x: CX, y: CZ };
  }
  const distanceLines = new T.Group();distanceLines.name='agent-distance-lines';labRoot.add(distanceLines);
  let distanceStamp='',distanceAt=-Infinity;
  function showDistances(v,pane,now){
    distanceLines.visible=!comparison.wantCapture;
    const select=$('distanceAgent'),key=v.map._key+':'+v.sim.agents.map(a=>a.id).join(',');
    if(select.dataset.agents!==key){const old=select.value;select.innerHTML=v.sim.agents.map(a=>`<option value="${a.id}">${a.type==='robot'?'🤖':a.type==='rat'?'🐀':'🚶'} ${UI.agentDisplayName(a.id)}</option>`).join('');select.dataset.agents=key;if(v.sim.agents.some(a=>a.id===old))select.value=old;}
    if(app.selected&&v.sim.agents.some(a=>a.id===app.selected))select.value=app.selected;
    const agent=v.sim.agents.find(a=>a.id===select.value)||v.sim.agents.find(a=>v.sim.distanceMetrics(a))||v.sim.agents[0];
    const stamp=v.map._key+':'+pane+':'+agent?.id;
    if(stamp===distanceStamp&&now-distanceAt<100)return;distanceStamp=stamp;distanceAt=now;
    while(distanceLines.children.length){const line=distanceLines.children[0];distanceLines.remove(line);line.geometry.dispose();line.material.dispose();}
    const m=v.sim.distanceMetrics(agent),out=$('distanceAgentValue');$('distanceAgentTarget').textContent=agent?intentLabel(agent,m):'No agents';
    if(!m){out.textContent='No active target';if(agent?.type==='robot'){const battery=document.createElement('div');battery.className='agent-battery';battery.innerHTML='<span>Battery '+Math.round(agent.energy??100)+'%</span><progress max="100" value="'+(agent.energy??100)+'"></progress>';out.appendChild(battery);}delete out.dataset.straight;delete out.dataset.route;return;}
    out.textContent=`Euclidean ${m.straight.toFixed(1)} m · Route ${m.route==null?'No route':m.route.toFixed(1)+' m'}`;out.dataset.straight=m.straight;out.dataset.route=m.route;
    if(agent.type==='robot'){const battery=document.createElement('div');battery.className='agent-battery';battery.innerHTML='<span>Battery '+Math.round(agent.energy??100)+'%</span><progress max="100" value="'+(agent.energy??100)+'"></progress>';out.appendChild(battery);}
    const project=p=>new T.Vector3(p.x-CX,(pane==='surface'?p.z*U*VZ:underTop(v.sim,Math.round(p.y)*W+Math.round(p.x)))+.28,p.y-CZ);
    if(m.points?.length>1&&m.route>.001){
      const curve=new T.CurvePath();for(let i=1;i<m.points.length;i++)curve.add(new T.LineCurve3(project(m.points[i-1]),project(m.points[i])));
      const tube=new T.Mesh(new T.TubeGeometry(curve,Math.min(512,m.points.length*4),.035,4,false),new T.MeshBasicMaterial({color:'#4778cf',depthTest:false,depthWrite:false}));tube.renderOrder=98;distanceLines.add(tube);
    }
    const line=new T.Line(new T.BufferGeometry().setFromPoints([project(m.from),project(m.goal)]),new T.LineDashedMaterial({color:'#ed9a36',dashSize:.23,gapSize:.13,depthTest:false,depthWrite:false}));line.computeLineDistances();line.renderOrder=100;distanceLines.add(line);
    const marker=new T.Mesh(new T.SphereGeometry(.095,8,6),new T.MeshBasicMaterial({color:'#ed9a36',depthTest:false,depthWrite:false}));marker.position.copy(project(m.goal));marker.renderOrder=101;distanceLines.add(marker);
  }
  $('distanceAgent').onchange=()=>{app.selected=$('distanceAgent').value;app.selPane=app.view;distanceStamp='';};
  function sizePlaceLabels(v, pane, camera, viewportHeight, minFont) {
    if(!viewportHeight||camera.top===undefined)return;
    const pixelsPerUnit=viewportHeight/(camera.top-camera.bottom);
    // Zoomed out, full cards would cover the town: show small pins until there is room for the cards.
    const compact=minFont>=5&&3.4*pixelsPerUnit<118;
    if(compact!==!!v.compactBadges){v.compactBadges=compact;syncBadges(v);}
    for(const badge of v.badges.values()){
      const cw=badge.userData.canvas.width,width=(badge.userData.compact?T.MathUtils.clamp(1.3*pixelsPerUnit,40,52):T.MathUtils.clamp(3.4*pixelsPerUnit,minFont<5?30:128,minFont<5?60:190))/pixelsPerUnit;
      badge.scale.set(width,width*badge.userData.canvas.height/cw,1);
      badge.position.y=badge.userData.anchorY+badge.scale.y/2;
    }
  }
  const hiddenInUnder = () => [...buildings, ...liftables];
  function pass(v, pane, now, camera, viewportHeight = host.clientHeight, showRobotGoal = true) {
    for (const k of ['S', 'E']) { V[k].surface.visible = V[k] === v && pane === 'surface'; V[k].under.visible = V[k] === v && pane === 'under'; V[k].agents.visible = V[k] === v; }
    if (v.overlayLayer !== app.layer) { v.overlayLayer = app.layer; syncOverlay(v); }
    applyTown(v);
    lightTown(pane === 'surface');
    riverLife.visible = pane === 'surface' && fishMapKey === v.map._key;
    if (camera) camera.updateMatrixWorld();
    placeAgents(v, pane, now, camera, viewportHeight, showRobotGoal);
    showDistances(v,pane,now);
    const a = app.selected && app.selPane === pane && v.sim.agents.find(x => x.id === app.selected);
    selRing.visible = !!a && v.models.get(a.id)?.model.visible; if (selRing.visible) selRing.position.copy(v.models.get(a.id).display).add(tmpV.set(0, .06, 0));
    const c = app.cell && app.cell.pane === pane; cellMark.visible = !!c;
    if (c) cellMark.position.set(app.cell.x - CX, (pane === 'surface' ? surfaceY(v, app.cell) : underTop(v.sim, app.cell.y * W + app.cell.x)) + .07, app.cell.y - CZ);
    if (pane === 'under') for (const o of hiddenInUnder()) { o.userData.pv = o.visible; o.visible = false; }
  }
  function unpass(pane) { if (pane === 'under') for (const o of hiddenInUnder()) o.visible = o.userData.pv; }
  let lastNow = 0;
  function pickCell(ray, v, pane) {
    const hit = ray.intersectObject(pane === 'surface' ? v.terrain : v.underCells, false)[0];
    if (!hit) return null;
    return pane === 'surface'
      ? { x: Math.max(0, Math.min(W - 1, Math.round(hit.point.x + CX))), y: Math.max(0, Math.min(H - 1, Math.round(hit.point.z + CZ))) }
      : { x: hit.instanceId % W, y: (hit.instanceId / W) | 0 };
  }
  return {
    undoEdit,
    scrollOrders(ray,delta){
      if(app.view!=='surface'||!delta)return false;
      const v=app.tab==='build'?V.E:V.S,hit=ray.intersectObjects([...v.badges.values()].filter(s=>s.visible),false)[0];
      if(!hit)return false;const s=hit.object,key=s.userData.badgeKey;
      v.badgeScroll??=new Map();v.expandedBadge=key;
      v.badgeScroll.set(key,T.MathUtils.clamp((v.badgeScroll.get(key)||0)+Math.sign(delta),0,Math.max(0,s.userData.orderTotal-3)));syncBadges(v);return true;
    },
    active: () => app.enabled, selected: chosenAgent, engine: null, encounterView: () => null,
    beginPaint(ray){
      if(app.tab!=='build'||app.view!=='surface'||!['water-brush','land-brush'].includes(tool))return false;
      const cell=pickCell(ray,V.E,'surface');if(!cell)return false;
      stroke={base:V.E.map,points:[],result:null};app.paintActive=true;updateStroke(cell);return true;
    },
    updatePaint(ray){if(!stroke)return false;const cell=pickCell(ray,V.E,'surface');if(cell)updateStroke(cell);return true;},
    endPaint(ray){
      if(!stroke)return false;const cell=ray&&pickCell(ray,V.E,'surface');if(cell)updateStroke(cell);
      const result=stroke.result;cancelPaint();if(result?.changed)commitEdit(result.map);return true;
    },
    cancelPaint,
    followRobot() {
      if (app.tab === 'build') return null;
      const robots = V.S.sim.robots;
      const robot = robots.find(agent => agent.id === app.selected)
        || robots.find(agent => agent.id === $('distanceAgent').value)
        || robots[0];
      app.followRobot = robot?.id ?? null;
      if (robot) setView('surface');
      return robot ? renderPosition(V.S,robot) : null;
    },
    stopFollowing() { app.followRobot = null; },
    hover(ray) {
      if(app.tab!=='build'||app.view!=='surface'||(!newBuildingRole()&&tool!=='bridge'))return;
      const cell = ray && pickCell(ray, V.E, 'surface');
      if(cell){if(tool==='bridge')previewBridge(cell.x,cell.y);else previewPlacement(cell.x,cell.y);}
      else if (placement) clearPlacement();
    },
    frame(now, dt) {
      lastNow = now;
      if(app.nycPicking){if(now-uiAt>300){uiAt=now;control();syncDockButtons();}return {agent:null,closeup:null};}
      animateFish(app.tab === 'build' ? V.E : V.S, now);
      if (app.running && app.tab !== 'build') {
        const v = V.S; if (!v.sim.done) { v.acc += dt * speed(); let n = 0; while (v.acc >= R.tick && !v.sim.done && n++ < 400) { v.renderFrom=new Map(v.sim.agents.map(a=>[a.id,v.sim.pos(a)]));v.sim.tick(); v.acc -= R.tick; } }
        if (v.sim.done) { app.running = false; control(); }
      }
      if (now - slowAt > 250) { slowAt = now; for (const { v } of panes()) { syncSlow(v); v.overlayLayer = app.layer; } }
      if (now - uiAt > 300) { uiAt = now; if (app.tab !== 'build') refreshSim(); else drawHeatmaps(); control(); syncDockButtons(); }
      updateToasts(now);
      return { agent: chosenAgent(), closeup: null };
    },
    render(renderer, scene, camera) {
      if(app.nycPicking)return;
      drawBuildingThumbnails(renderer);comparison.refreshArtwork(renderer);
      const [{v,pane}]=panes();comparison.renderer=renderer;comparison.scene=scene;if(v.key==='S')comparison.capture(renderer,scene);pass(v,pane,lastNow,camera);sizePlaceLabels(v,pane,camera,host.clientHeight,T.MathUtils.clamp(host.clientWidth / 65,7.5,9.5));renderer.render(scene,camera);unpass(pane);
    },
    hide() { labRoot.visible = false; applyTown(null); lightTown(true); },
    pick(ray) {
      const list = panes(); let { v, pane } = list[0];
      pass(v, pane, lastNow); labRoot.updateMatrixWorld(true);
      let cell = null;
      try {
        if(app.tab==='build'&&pane==='surface'&&tool==='delete-building'&&ray.intersectObjects){
          const hit=ray.intersectObjects([v.customBuildings,v.chargerModels],true)[0];
          if(hit){let object=hit.object;while(object&&!object.userData.block&&object.userData.chargerCell==null)object=object.parent;
            if(object?.userData.block){deleteBuildingAt(object.userData.block.x,object.userData.block.y);return true;}
            if(object?.userData.chargerCell!=null){const i=object.userData.chargerCell;deleteBuildingAt(i%W,Math.floor(i/W));return true;}
          }
        }
        if (app.tab !== 'build') {
          const hits = ray.intersectObjects([...v.models.values()].map(m => m.model).filter(m => m.visible), true);
          if (hits.length) { let o = hits[0].object; while (o && !o.userData.agentId) o = o.parent; if (o) { app.selected = o.userData.agentId; app.selPane = pane; app.cell = null;$('distanceAgent').value=app.selected;distanceStamp='';showDistances(v,pane,lastNow+101);return true; } }
        }
        cell = pickCell(ray, v, pane);
        if (!cell) return false;
      } finally { unpass(pane); }
      if (app.tab === 'build') { paint(cell.x, cell.y); return true; }
      app.selected = null; app.cell = { ...cell, pane }; return true;
    },
  };
};
})();
