/* Environment Lab inside the Bluehaven 3D town.
   Rules live in lab-engine.js. This file draws them: a smooth terrain with a sunken canal, frosted-glass town,
   the rats' underground world, holes, orders, learning maps, and the side panel. */
(function () {
'use strict';
window.attachAgentsView = function ({ T, city, sim, bot, rat, pedestrians, CX, CZ, tiles, buildings, sites, fountain, legacyTrees = [], riverDecor = [] }) {
  const L = window.BluehavenLab, R = L.RULES, $ = id => document.getElementById(id), U = 1 / R.cellSize, VZ = 1.6; // terrain heights are drawn ×1.6 so hills read clearly
  const W = L.TOWN.W, H = L.TOWN.H, N = W * H, SUB = 4;
  const pct = v => v == null ? '—' : Math.round(v * 100) + '%', secs = v => v == null ? '—' : Math.round(v) + ' s';
  const UI = window.BluehavenLabUI, pixelActors = window.BluehavenPixels;
  const ACTIVE = { waiting: 1, assigned: 1, carrying: 1 };
  const app = { enabled: true, running: false, tab: 'sim', view: 'surface', layer: 'surface', selected: null, followRobot: null, selPane: 'surface', cell: null };
  window.labApp = app; window.agentsApp = app; // the legacy city-life loop pauses while the lab is on
  const scene = city.parent;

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
  for (const building of buildings) {
    const block = blocksByName.get(building.userData.name);
    const tint = buildingTints[block?.kind] || lightBlue;
    if (!glassMaterials.has(tint)) {
      const body = new T.Color(tint);
      const detail = tint === milkyWhite ? new T.Color('#b4c9ed') : body.clone().multiplyScalar(.87);
      glassMaterials.set(tint, {
        body: frostedGlass(body, tint === deepBlue ? .48 : .44), detail: frostedGlass(detail, .36),
        edge: new T.LineBasicMaterial({ color: detail, transparent: true, opacity: .25, depthWrite: false }),
        trimEdge: new T.LineBasicMaterial({ color: detail, transparent: true, opacity: .14, depthWrite: false }),
      });
    }
    const finish = glassMaterials.get(tint);
    const bounds = new T.Box3().setFromObject(building);
    const height = Math.max(.01, bounds.max.y - building.position.y);
    const facade = new T.Box3();
    building.traverse(object => {
      if (!object.isMesh) return;
      const { geometry } = object;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      facade.union(meshBounds.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld));
      const source = object.material.color.getHexString();
      const size = geometry.parameters;
      const pane = geometry.type === 'BoxGeometry' && Math.min(size.width, size.depth) <= .04;
      const detail = pane || source === '1d4d90' || source === 'b8c9e3';
      object.material = detail ? finish.detail : finish.body;
      object.castShadow = false;
      setGlassHeight(object, building.position.y, height);
      for (const child of object.children) if (child.isLineSegments) {
        child.material = detail ? finish.trimEdge : finish.edge;
        child.renderOrder = 1;
      }
    });
    if (!facade.isEmpty()) facades.push({left: facade.min.x + CX, right: facade.max.x + CX, top: facade.min.z + CZ, bottom: facade.max.z + CZ});
    bounds.getSize(point);
    const shadow = new T.Mesh(new T.PlaneGeometry((block?.w ?? point.x) + .75, (block?.d ?? point.z) + .75), contactMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(.10, .049, -.11);
    shadow.renderOrder = -1;
    shadow.raycast = () => {}; // Keep the original workshop picking surfaces.
    building.add(shadow);
  }
  const buildStyles = [
    { kind: 'rowhouse', label: 'Terrace', w: 2, d: 2 },
    { kind: 'shop', label: 'Storefront', w: 2, d: 2 },
    { kind: 'apartments', label: 'Apartments', w: 3, d: 2 },
    { kind: 'glass', label: 'Glass tower', w: 3, d: 3 },
  ].flatMap(style => {
    const source = [...blocksByName.values()].find(block => block.kind === style.kind);
    const model = source && buildings.find(building => building.userData.name === source.name);
    return model ? [{ ...style, source, model }] : [];
  });
  function copyBuilding(style, block, elevated) {
    const model = style.model.clone(true);
    model.traverse(part => { if (part.isSprite || part.material === contactMaterial) part.visible = false; });
    model.position.set(block.x + (block.w - 1) / 2 - CX, elevated, block.y + (block.d - 1) / 2 - CZ);
    model.scale.set(block.w / style.source.w, 1, block.d / style.source.d);
    return model;
  }
  function buildingMeshBounds(model) {
    model.updateMatrixWorld(true);
    const bounds = new T.Box3();
    model.traverse(part => {
      if (part.isMesh && part.visible) bounds.union(meshBounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld));
    });
    return bounds;
  }
  function buildCustomBuildings(v) {
    v.customBuildings.clear(); // The catalog owns the shared geometry and materials.
    v.facades = facades.slice();
    for (const block of v.map.blocks || []) {
      const style = block.added && buildStyles.find(style => style.kind === block.kind);
      if (!style) continue;
      const model = copyBuilding(style, block, v.map.elev[block.y * W + block.x] * U * VZ);
      v.customBuildings.add(model);
      const bounds = buildingMeshBounds(model);
      if (!bounds.isEmpty()) v.facades.push({ left: bounds.min.x + CX, right: bounds.max.x + CX,
        top: bounds.min.z + CZ, bottom: bounds.max.z + CZ });
    }
  }

  let treeIndex = 0;
  city.traverse(o => {
    for (let parent = o; parent; parent = parent.parent) if (finishedGroups.has(parent)) return;
    if (o.isLineSegments && o.material?.isLineBasicMaterial) { o.material.color.set('#4e6a8c'); o.material.opacity = .38; return; }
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
        l.intensity = surface ? 1.72 : 1.65;
      }
      if (l.isDirectionalLight) {
        l.color.set(surface ? '#fff1d7' : '#fcfeff');
        l.intensity = surface ? 1.78 : 1.82;
        l.position.set(surface ? -42 : -32, surface ? 46 : 65, surface ? 36 : 26);
        l.shadow.bias = -.0006;
        l.shadow.normalBias = .02;
      }
    }
  }
  { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#e9f1fc'); grd.addColorStop(.55, '#f5f9fe'); grd.addColorStop(1, '#fbfdff'); g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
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
  document.fonts?.ready?.then(() => scene.traverse(o => { const im = o.isSprite && o.material?.map?.image; if (im?._label) { UI.paintPlaceLabel(im, ...im._label); o.material.map.needsUpdate = true; } }));
  const oldPanel = $('agentPanel'), panel = document.createElement('div'); panel.id = 'agentPanel'; panel.className = 'lab-panel'; oldPanel.replaceWith(panel);
  const buildPanel=document.createElement('aside');buildPanel.id='labBuildPanel';buildPanel.className='lab-panel lab-build';document.body.appendChild(buildPanel);
  buildPanel.setAttribute('aria-label','Build and city generation');
  const participantTypes = [['robot', 'Deliver robots'], ['person', 'Pedestrians'], ['rat', 'Rats']];
  const thumbWidth = 224, thumbHeight = 144;
  buildPanel.innerHTML=`<div class="lab-heading"><h3>Build</h3><span class="lab-kicker">CITY STUDIO</span></div>
    <div class="lab-row"><b id="labName"></b></div><div class="lab-lin" id="labLin"></div>
    <h4>Town generator</h4><div class="lab-row"><label>Seed <input type="number" id="labSeed" value="12" min="0" style="width:64px"></label><button id="labGen">Generate</button><button id="labRand" title="Random seed">🎲</button></div>
    <div class="lab-row"><button id="labOrig">Original town</button><button id="labEdit">Edit in 3D</button></div>
    <h4>Participants</h4>
    <div class="lab-counts">${participantTypes.map(([type, name]) => '<div class="lab-count-row"><label for="count-' + type + '">' + name + '</label>' +
      '<button type="button" data-count="' + type + '" data-delta="-1" aria-label="Fewer ' + name.toLowerCase() + '">−</button>' +
      '<input type="number" id="count-' + type + '" min="0" max="' + L.MAX_ACTOR_COUNT + '" step="1">' +
      '<button type="button" data-count="' + type + '" data-delta="1" aria-label="More ' + name.toLowerCase() + '">+</button></div>').join('')}</div>
    <div class="lab-row" data-draft-only><button id="bRun" class="primary-btn">Start simulation here</button> <button id="bUndo" disabled>Undo</button></div>
    <div class="lab-row"><label>Order seed <input type="number" id="labOrderSeed" value="7" min="1" style="width:60px"></label></div>
    <div class="lab-row"><label><input type="checkbox" id="labLearning" checked> Robots learn & avoid rats</label></div>
    <div class="lab-section">  <section data-build-tools>
    <div class="lab-surface-tools"><h4>Surface terrain</h4><div class="lab-tools" data-group="t"></div>
    <details><summary>Grass and paving</summary><div class="lab-tools" data-group="g"></div></details>
    <h4>Buildings</h4><div class="lab-tools" data-group="b"></div>
    <div class="lab-building-options">
      <div class="lab-model-cards" role="group" aria-label="Building models">${buildStyles.map(style =>
        '<button type="button" data-model="' + style.kind + '" aria-pressed="false"><canvas aria-hidden="true" width="' + thumbWidth +
        '" height="' + thumbHeight + '"></canvas><span>' + style.label + '</span></button>').join('')}</div>
      <p id="buildingHint" role="status" hidden></p>
    </div>
    <details><summary>Change an existing building’s use</summary><div class="lab-tools" data-group="convert"></div>
    <p id="convertHint" role="status" hidden></p></details>
    </div>
    <div class="lab-under-tools"><h4>Underground terrain</h4><div class="lab-tools" data-group="u"></div></div>
    <div class="lab-row"><label>Brush <select id="bBrush"><option value="0">1 cell</option><option value="1" selected>3 × 3</option><option value="2">5 × 5</option></select></label>
</div>
    <h4>Start from</h4>
    <div class="lab-row"><button id="bOriginal">Original town</button><label>Seed <input type="number" id="bSeed" value="3" min="1" style="width:64px"></label><button id="bGen">Generate</button><button id="bRand" title="Random seed">🎲</button></div>
    <div class="lab-row"><label>Relief (m) <input type="number" id="bRelief" value="8" min="0" max="16" style="width:52px"></label><label>Restaurants <input type="number" id="bRest" value="5" min="1" max="10" style="width:52px"></label></div>
    <div class="lab-row"><button id="bExport">Export JSON</button><label style="cursor:pointer"><input type="file" id="bImport" accept=".json,application/json" hidden><span style="border:1.5px solid #c9d3e2;border-radius:8px;padding:5px 8px;background:#fff">Import JSON</span></label><button id="bEval">Quick evaluate</button></div>
    <div id="bCheck"></div><div id="bEvalOut" style="font-size:12px"></div>
  </section>
</div>`;
  panel.classList.add('lab-memory');panel.setAttribute('aria-label','Memory maps');
  panel.innerHTML=`<div class="lab-heading"><h3>Memory maps</h3><button id="labCollapse" aria-expanded="true" aria-label="Collapse memory panel">Hide ›</button></div>
    <div class="lab-tabs" role="tablist"><button role="tab" data-tab="sim">Memory map</button><button role="tab" data-tab="compare">Compare</button></div>
    <section data-pane="sim" aria-label="Live 2D memory heatmaps">
      <article class="lab-heat-card" id="labDistances"><h4>Distances <small>REMAINING · METRES</small></h4>
        <p style="font-size:11px;margin:4px 0">🟠 Euclidean &nbsp; 🔵 Planned route</p>
        <div>🤖 <select id="distanceRobot" aria-label="Robot distance"></select><div id="distanceRobotValue" style="font-size:12px;margin:5px 0"></div></div>
        <div>🐀 <select id="distanceRat" aria-label="Rat distance"></select><div id="distanceRatValue" style="font-size:12px;margin:5px 0"></div></div>
      </article>
      <article class="lab-heat-card"><h4>Robot <small>MEMORY</small></h4><canvas id="labRobotHeat" width="192" height="228" role="img" aria-label="Robot memory heatmap"></canvas></article>
      <article class="lab-heat-card"><h4>Rat <small>MEMORY</small></h4><canvas id="labRatHeat" width="192" height="228" role="img" aria-label="Rat memory heatmap"></canvas></article>
      <article class="lab-heat-card"><h4>Elevation <small>TERRAIN</small></h4><canvas id="labElevationHeat" width="192" height="228" role="img" aria-label="Elevation heatmap"></canvas></article>
    </section>
  <section data-pane="compare" hidden><div class="compare-intro"><p>Fitness = success rate × 100 − average delivery time (seconds) ÷ 10.</p><div id="compareLive" class="compare-live" role="status"></div></div><article id="compare-best" class="compare-card"><h4>🏆 Best so far</h4><div class="compare-preview"><img alt="Static preview of the best environment" hidden><div class="compare-placeholder">Environment snapshot</div></div><div class="compare-score-row"><span class="compare-name">No record yet</span><strong class="compare-score">—</strong></div><div class="compare-state"></div><p class="compare-detail"></p><p class="compare-meta"></p><button disabled>Run again in main map</button></article><article id="compare-previous" class="compare-card"><h4>↶ Previous environment</h4><div class="compare-preview"><img alt="Static preview of the previous environment" hidden><div class="compare-placeholder">Environment snapshot</div></div><div class="compare-score-row"><span class="compare-name">No record yet</span><strong class="compare-score">—</strong></div><div class="compare-state"></div><p class="compare-detail"></p><p class="compare-meta"></p><button disabled>Run again in main map</button></article><p id="compareNote" class="compare-note"></p></section>
`;
  const performancePanel=document.createElement('section');performancePanel.id='labPerformance';performancePanel.className='lab-performance';performancePanel.setAttribute('aria-label','Performance');
  performancePanel.innerHTML=`<div class="lab-performance-heading"><span class="lab-kicker">PERFORMANCE</span><details><summary>Orders & status</summary><div class="lab-order-popover"><div id="labOrders" class="lab-orders"></div><p id="labFoot"></p></div></details></div>
    <div class="lab-metric-row" role="group" aria-label="Robot performance"><span class="lab-agent-icon" role="img" aria-label="Robot">🤖</span><div><small>Delivered</small><strong id="mDelivered">0</strong></div><div><small>Stolen</small><strong id="mStolen">0</strong></div><div><small>Timed out</small><strong id="mTimeout">0</strong></div><div><small>Success</small><strong id="mSr">—</strong></div><div><small>Avg delivery</small><strong id="mAv">—</strong></div></div>
    <div class="lab-metric-row" role="group" aria-label="Rat performance"><span class="lab-agent-icon" role="img" aria-label="Rat">🐀</span><div><small>Holes dug</small><strong id="mDug">0</strong></div><div><small>Meals stolen</small><strong id="mThefts">0</strong></div></div>
    <div class="lab-metric-row" role="group" aria-label="Pedestrian performance"><span class="lab-agent-icon" role="img" aria-label="Pedestrian">🚶</span><div><small>Rats shooed</small><strong id="mShoos">0</strong></div><div><small>Holes filled</small><strong id="mPlugged">0</strong></div></div>`;
  performancePanel.innerHTML=Skin.PERF_HTML;Skin.enhanceBuild(buildPanel);
  const rightRail=document.createElement('div');rightRail.id='labRightRail';rightRail.className='lab-right-rail';rightRail.setAttribute('aria-label','Performance and memory maps');rightRail.append(performancePanel,panel);document.body.appendChild(rightRail);
  const eventPanel=document.createElement('ol');eventPanel.id='labToasts';eventPanel.className='lab-toasts';eventPanel.setAttribute('aria-label','Recent events');eventPanel.setAttribute('aria-live','polite');eventPanel.setAttribute('aria-relevant','additions');
  const host=$('map');host.style.position='relative';host.appendChild(eventPanel);const mapControls=document.createElement('div');mapControls.className='lab-map-controls';
  mapControls.innerHTML=`<div class="seg" id="labView" role="group" aria-label="Map level"><button data-v="surface">Surface</button><button data-v="under">Underground</button></div>
    <label>3D heatmap<select id="labLayer" aria-label="3D heatmap"><option value="surface">None · Terrain & town</option><option value="robotMap">Robot</option><option value="ratMap">Rat</option><option value="elev">Elevation</option></select></label>`;host.appendChild(mapControls);
  // The town captures pointers for orbit/picking. Embedded controls must own their gestures,
  // otherwise pointer capture retargets button clicks to the map before onclick can run.
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel','keydown','keyup']){
    mapControls.addEventListener(type,event=>event.stopPropagation());
  }


  /* ================= static town parts that follow the terrain ================= */
  const labRoot = new T.Group(); city.add(labRoot);
  const neutral = color => new T.MeshLambertMaterial({ color });
  const mats = { stone: neutral('#f7faff'), deck: neutral(milkyWhite), rail: blueTrim, found: neutral('#edf1fa'), water: new T.MeshLambertMaterial({ color: '#a7c1ec', transparent: true, opacity: .72, depthWrite: false }) };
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
    for (const tile of terrain.cells.values()) {
      const {x, y, kind} = tile;
      if (kind === 'stairs') {
        const d = 1 / terrain.stepsPerCell;
        for (let s = 0; s < terrain.stepsPerCell; s++) {
          const z = y - .5 + d * (s + .5), top = terrain.elevation({x, y: z}, tile);
          tbox(river, mats.stone, 1, top + .282, d, x, top - .018, z);
          tbox(river, mats.deck, 1, .018, d, x, top, z);
        }
      } else {
        const top = terrain.elevation(tile);
        arch(river, tile, top);
        tbox(river, mats.deck, 1, .12, 1, x, top, y);
      }
      rails(river, tile, terrain);
    }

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
    for (const b of buildings) { const blk = map?.blocks?.find(k => k.name === b.userData.name); b.position.y = b.userData.baseY + (blk ? map.elev[blk.y * W + blk.x] * U * VZ : 0); }
    for (const o of liftables) {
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
  const CLASS = { road: '#ffffff', grass: '#bce5d3', grassHigh: '#d1efdf', pad: '#ffffff', bed: '#89a8d4', slope: '#aabfcc' };
  const UNDER = { soil: ['#cfaf8b', 0, -1], rock: ['#9fadc7', .14, -1], tunnel: ['#89664e', -.24, -1], nest: ['#d89d73', -.3, -1], water: ['#71b2ce', -.36, -1] };
  const col = new T.Color(), col2 = new T.Color(), dummy = new T.Object3D();
  const templates = { robot: [bot], rat: [rat], person: pedGroups };
  const tagColors = { rat: '#755634', person: '#328d80' };
  function sprite(w, h, sw, sh) { const c = document.createElement('canvas'); c.width = w; c.height = h; const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false })); s.scale.set(sw, sh, 1); s.renderOrder = 20; s.userData = { canvas: c, texture: tx }; return s; }
  function tagText(s, text, color) { if (s.userData.text === text) return; s.userData.text = text; const c = s.userData.canvas, ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); ctx.fillStyle = '#ffffffef'; ctx.beginPath(); ctx.roundRect(4, 4, c.width - 8, c.height - 8, 24); ctx.fill(); ctx.fillStyle = color; ctx.font = '600 ' + Math.round(c.height * .3) + 'px system-ui, Apple Color Emoji'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 24); s.userData.texture.needsUpdate = true; }
  function robotSpeech(agent, sim) {
    let destination = (agent.carrying ? agent.order?.house : agent.order?.restaurant)?.name;
    const goal = agent.navigation?.goal;
    if (!agent.order && goal && (goal.x !== agent.x || goal.y !== agent.y)) {
      destination = sim.restaurants.find(restaurant => restaurant.door === sim.idx(goal.x, goal.y))?.name;
    }
    const name = UI.agentDisplayName(agent.id);
    return destination ? name + ' → ' + destination : name;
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
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Consolas, monospace';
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
  function disposeTree(o) { o.traverse(c => { if (c.isSprite) disposeSprite(c); else if (c.geometry && !c.userData.shared) c.geometry.dispose(); }); }

  const apronMat = Skin.apronMaterial(T);
  const terrainMat = new T.MeshLambertMaterial({ vertexColors: true }), skirtMat = neutral('#dce4f2'), overlayMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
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
  const underMat = new T.MeshPhysicalMaterial({
    roughness: .78, clearcoat: .58, clearcoatRoughness: .67, transparent: true, opacity: .74,
  });
  underMat.onBeforeCompile = shader => {
    const varyings = `
      varying vec2 vLayerUv;
      varying float vLayerTop;
      varying vec3 vLayerPosition;
      varying vec2 vLayerTextureClass;
      varying float vRockRise;
    `;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + varyings)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vLayerUv = uv;
        vLayerTop = max(normal.y, 0.0);
        vLayerPosition = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        vLayerTextureClass = layerTextureClass;
        vRockRise = rockRise;
      `);
    shader.vertexShader = withRockRelief(shader.vertexShader, true);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + varyings + `
        float layerHash(vec2 cell) {
          vec3 seed = fract(vec3(cell.xyx) * 0.1031);
          seed += dot(seed, seed.yzx + 33.33);
          return fract((seed.x + seed.y) * seed.z);
        }
        float layerGrain(vec2 point) {
          vec2 cell = floor(point), f = fract(point);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(layerHash(cell), layerHash(cell + vec2(1.0, 0.0)), f.x),
            mix(layerHash(cell + vec2(0.0, 1.0)), layerHash(cell + 1.0), f.x),
            f.y
          );
        }
      `)
      .replace('#include <opaque_fragment>', `
        vec2 edgeDist = min(vLayerUv, 1.0 - vLayerUv);
        float rim = pow(1.0 - abs(dot(normal, geometryViewDir)), 1.9);
        float bevel = 1.0 - smoothstep(.007, .064, min(edgeDist.x, edgeDist.y));
        float lip = 1.0 - smoothstep(.015, .14, 1.0 - vLayerUv.y);
        float edge = mix(lip, bevel, vLayerTop);

        vec2 p = mix(vec2(vLayerPosition.x + vLayerPosition.z, vLayerPosition.y), vLayerPosition.xz, vLayerTop);
        float slowGrain = layerGrain(p * 1.65);
        float flecks = layerGrain(p * 9.0 + slowGrain);
        float fineFade = 1.0 - smoothstep(.28, .85, max(fwidth(p.x), fwidth(p.y)) * 31.0);
        float fineGrain = (layerGrain(p * 31.0) - .5) * fineFade;
        float sand = (slowGrain - .5) * .18 + (flecks - .5) * .29 + fineGrain * .25;
        float vein = sin(dot(p, vec2(2.1, 4.7)) + slowGrain * 3.4 + flecks * .45);
        float stone = (slowGrain - .5) * .17 + smoothstep(.69, .95, vein) * .11 + fineGrain * .14 - .035;
        float water = sin(p.y * 19.0 + sin(p.x * 2.9) * .72 + slowGrain) * .056;
        float grain = mix(sand, stone, vLayerTextureClass.x);
        grain = mix(grain, water, vLayerTextureClass.y);
        float strata = sin(vLayerUv.y * 32.0 + slowGrain * 1.25) * .056;

        vec3 frost = mix(diffuseColor.rgb, vec3(1.0), .59);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb, .19);
        outgoingLight = mix(outgoingLight, frost, .06 + .18 * rim + .12 * edge);
        outgoingLight *= 1.0 + grain + strata * (1.0 - vLayerTop);
        float crest = smoothstep(.12, .7, vRockRise);
        outgoingLight = mix(outgoingLight, frost, crest * .28);
        diffuseColor.a = clamp(diffuseColor.a + .10 * edge + .05 * rim - crest * .31, .40, .90);
        #include <opaque_fragment>
      `);
  };
  const underBacking = new T.BoxGeometry(W, .18, H);
  const underBackingMat = neutral('#ddd5ca');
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
    const underGeometry = new T.BoxGeometry(.985, 1, .985, 3, 1, 3);
    underGeometry.setAttribute('layerTextureClass', new T.InstancedBufferAttribute(new Float32Array(N * 2), 2));
    v.underCells = new T.InstancedMesh(underGeometry, underMat, N);
    v.underCells.castShadow = v.underCells.receiveShadow = true;
    v.underCells.customDepthMaterial = underShadowMat;
    // Resolve the nearest face before blending neighboring translucent cells.
    const underDepth = new T.InstancedMesh(underGeometry, underDepthMat, N);
    underDepth.instanceMatrix = v.underCells.instanceMatrix;
    underDepth.renderOrder = 1;
    v.under.add(underDepth, v.underCells);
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
    if (v.terrain) { v.surface.remove(v.terrain, v.overlay, v.skirt); v.terrain.geometry.dispose(); v.overlay.geometry.dispose(); v.skirt.geometry.dispose(); }
    v.terrain = new T.Mesh(g, terrainMat); v.terrain.receiveShadow = true; v.terrain.castShadow = true; v.surface.add(v.terrain);
    const og = new T.BufferGeometry(); og.setAttribute('position', g.getAttribute('position')); og.setIndex(g.getIndex()); og.setAttribute('color', new T.BufferAttribute(new Float32Array(nx * ny * 4), 4));
    v.overlay = new T.Mesh(og, overlayMat); v.overlay.renderOrder = 4; v.overlay.visible = false; v.surface.add(v.overlay);
    // diorama skirt: the model base along the edge of the town
    const sp = [], base = -1.1;
    const edge = (x, y) => {
      const i = Math.round((x + .5) * SUB), j = Math.round((y + .5) * SUB);
      return [x - CX, pos[(j * nx + i) * 3 + 1], y - CZ];
    };
    const ring = []; for (let i = 0; i < nx; i++) ring.push([-.5 + i / SUB, -.5]); for (let j = 1; j < ny; j++) ring.push([W - .5, -.5 + j / SUB]); for (let i = nx - 2; i >= 0; i--) ring.push([-.5 + i / SUB, H - .5]); for (let j = ny - 2; j > 0; j--) ring.push([-.5, -.5 + j / SUB]); ring.push(ring[0]);
    for (let k = 0; k < ring.length - 1; k++) { const p = edge(...ring[k]), q = edge(...ring[k + 1]); sp.push(...p, ...q, q[0], base, q[2], ...p, q[0], base, q[2], p[0], base, p[2]); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(sp), 3)); sg.computeVertexNormals();
    v.skirt = new T.Mesh(sg, skirtMat); v.skirt.material.side = T.DoubleSide; v.surface.add(v.skirt); v.skirt.visible = false;
    // No block base: the ground eases down past the edge and dissolves into a line drawing of the city beyond.
    v.apron = Skin.buildApron(T, g, { W, H, SUB, CX, CZ, margin: 7, material: apronMat }); v.context = Skin.buildContext(T, m, { W, H, CX, CZ }); v.surface.add(v.apron, v.context);
    v.contextUnder = Skin.buildContext(T, m, { W, H, CX, CZ }); v.contextUnder.position.y = -1.2; v.under.add(v.contextUnder); // the city above, traced faintly around the underground slab
  }
  const plantingMaterial = frostedGlass(new T.Color('#ffffff'), .67);
  plantingMaterial.emissiveIntensity = .03;
  const plantShapes = {
    round: new T.SphereGeometry(.5, 12, 8),
    stem: new T.CylinderGeometry(.35, .5, 1, 8),
    taper: new T.ConeGeometry(.5, 1, 12),
  };
  for (const geometry of Object.values(plantShapes)) {
    const positions = geometry.getAttribute('position');
    const heights = Float32Array.from({ length: positions.count }, (_, i) => positions.getY(i) + .5);
    geometry.setAttribute('glassHeight', new T.BufferAttribute(heights, 1));
  }
  const treeSites = [
    [0, 5], [0, 11], [0, 16], [0, 25], [0, 31], [31, 4], [31, 10], [31, 16], [31, 24], [31, 30],
    [11, 16], [10.2, 18.25], [14.1, 18.12], [10, 22], [14.05, 22.18], [10, 24.3], [14, 24.18],
    [18.05, 22.2], [18.96, 24.48], [19.06, 26.05], [29, 26],
    [8, 33], [8.1, 35.7], [11.8, 35.85], [13.8, 33.35], [16.85, 35.6], [20.1, 33.15], [23.7, 35.3],
  ];
  const flowerPalettes = [
    ['#df88a6', '#f0aeba', '#f6bf9e'],
    ['#ab93d7', '#c2ade6', '#e5bddb'],
    ['#81b0e2', '#abc9ec', '#e8d3a0'],
    ['#eeb577', '#f2d294', '#f7e4b4'],
  ];
  const foliageColors = ['#63aa8a', '#96bc75', '#65a89a', '#a0c79c'];
  function buildPlanting(v) {
    for (const batch of v.planting.children) batch.dispose();
    v.planting.clear();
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
        plant('stem', '#6a9e79', px, py, base + h / 2, .032, h, .032);
        plant('round', leaves, px - Math.cos(angle) * .055, py - Math.sin(angle) * .055, base + h * .46, .15, .075, .115);
        for (let p = 0; p < 3; p++) {
          const petalAngle = angle + p * Math.PI * 2 / 3;
          const fx = px + Math.cos(petalAngle) * size * .39, fy = py + Math.sin(petalAngle) * size * .39;
          plant('round', colors[(k + i) % colors.length], fx, fy, base + h, size, size * .75, size);
        }
        plant('round', '#ffe7aa', px, py, base + h + size * .31, size * .42, size * .36, size * .42);
      }
    }
    trees.forEach(([x, y], i) => {
      const base = ground(x, y), leaf = foliageColors[i % foliageColors.length];
      const size = .89 + (i % 3) * .12;
      plant('stem', '#8a9e8c', x, y, base + .29 * size, .09, .61 * size, .09);
      if (i % 2 === 0) {
        plant('taper', leaf, x, y, base + .63 * size, .69, .7 * size, .69);
        plant('taper', '#9bc8ac', x, y, base + .88 * size, .44, .62 * size, .44);
      } else {
        plant('round', leaf, x, y, base + .68 * size, .76, .74 * size, .74);
        plant('round', '#a9cfae', x - .16, y + .06, base + .77 * size, .42, .46 * size, .42);
      }
    });
    for (const [shape, plants] of batches) {
      const batch = new T.InstancedMesh(plantShapes[shape], plantingMaterial, plants.length);
      batch.castShadow = batch.receiveShadow = true;
      plants.forEach(({color, x, y, h, w, tall, d}, i) => {
        dummy.position.set(x - CX, h, y - CZ);
        dummy.scale.set(w, tall, d);
        dummy.updateMatrix();
        batch.setMatrixAt(i, dummy.matrix);
        batch.setColorAt(i, col.set(color));
      });
      v.planting.add(batch);
    }
  }
  function buildFoundations(v) {
    const m = v.map; let k = 0;
    for (const b of m.blocks || []) { const z = m.elev[b.y * W + b.x] * U * VZ; dummy.position.set(b.x + (b.w - 1) / 2 - CX, z - .8 + .008, b.y + (b.d - 1) / 2 - CZ); dummy.scale.set(b.w - .1, 1.6, b.d - .1); dummy.updateMatrix(); v.found.setMatrixAt(k++, dummy.matrix); }
    v.found.count = k; v.found.instanceMatrix.needsUpdate = true;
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
  function buildUnder(v) {
    const sim = v.sim, textureClass = v.underCells.geometry.getAttribute('layerTextureClass');
    for (let i = 0; i < N; i++) {
      const k = sim.under[i], [c, top0, bottom] = UNDER[k] || UNDER.soil, x = i % W, y = (i / W) | 0, hn = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, rnd = hn - Math.floor(hn);
      const top = k === 'rock' ? top0 + rnd * .035 : k === 'soil' ? top0 + (rnd - .5) * .03 : top0;
      dummy.position.set(x - CX, (top + bottom) / 2, y - CZ); dummy.scale.set(1, top - bottom, 1); dummy.updateMatrix(); v.underCells.setMatrixAt(i, dummy.matrix);
      col.set(c); col.offsetHSL(0, 0, (rnd - .5) * (k === 'rock' ? .1 : .07)); v.underCells.setColorAt(i, col);
      textureClass.setXY(i, k === 'rock' ? 1 : 0, k === 'water' ? 1 : 0);
    }
    textureClass.needsUpdate = true;
    v.underCells.instanceMatrix.needsUpdate = true; v.underCells.instanceColor.needsUpdate = true; v.underKey = sim.under.join('');
    if (!v.footprintKey || v.footprintKey !== v.map._key) { // outlines of the buildings above, for orientation
      v.footprintKey = v.map._key; if (v.footprints) { v.under.remove(v.footprints); v.footprints.geometry.dispose(); }
      const pts = []; for (const b of v.map.blocks || []) { const x0 = b.x - .5 - CX, x1 = b.x + b.w - .5 - CX, z0 = b.y - .5 - CZ, z1 = b.y + b.d - .5 - CZ, yy = .16;
        pts.push(x0, yy, z0, x1, yy, z0, x1, yy, z0, x1, yy, z1, x1, yy, z1, x0, yy, z1, x0, yy, z1, x0, yy, z0); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      v.footprints = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#4a2f1c', transparent: true, opacity: .45, depthTest: false })); v.footprints.renderOrder = 6; v.under.add(v.footprints);
    }
  }
  function buildSigns(v) {
    v.restaurantNames = new Set(v.sim.restaurants.map(restaurant => restaurant.name));
    for (const s of v.signs) { s.parent.remove(s); disposeSprite(s); } v.signs = [];
    for (const r of v.sim.restaurants) {
      const blk = r.block; if (!blk) continue; const z = v.map.elev[blk.y * W + blk.x] * U * VZ, cx = blk.x + (blk.w - 1) / 2 - CX, cz = blk.y + (blk.d - 1) / 2 - CZ;
      const s = sprite(512, 112, 3.6, .79); signText(s, r.name.toUpperCase()); s.position.set(cx, z + (blk.height || 2) + (blk.kind === 'clock' ? 3.2 : blk.kind === 'church' ? 2.4 : 1.25), cz); v.signGroup.add(s); v.signs.push(s);
      const n = sprite(512, 112, 3.2, .7); signText(n, 'NEST · ' + r.name.toUpperCase()); n.position.set(cx, .9, cz); v.nestSigns.add(n); v.signs.push(n);
    }
  }
  function buildModels(v) {
    for (const [, m] of v.models) { v.agents.remove(m.model, m.bubble);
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
      v.agents.add(model, bubble);
      if (name) v.agents.add(name);
      const mesh = { model, name, bubble, pixels, legs: [], display: new T.Vector3(), displayScale: 1,
        pixelScale: pixels?.scale.clone() };
      if (a.type === 'robot') {
        mesh.legs = model.children.filter(child => child.userData.dogLeg === true);
        mesh.parcel = model.children.find(child => child.userData.dogParcel === true);
      }
      model.userData.agentId = a.id; v.models.set(a.id, mesh);
    }
  }
  let mapSerial = 0;
  function simOptions() { const s = +$('labOrderSeed').value || 7; return { continuous:true, orderSeed: s, agentSeed: s + 4, learning: $('labLearning').checked }; }
  function loadVisual(v, map, {archive=true}={}) {
    if(v.key==='S')comparison.beforeLoad(v,archive);
    v.map = L.cloneMap(map); v.map._key = ++mapSerial; v.sim = new L.LabSim(v.map, simOptions()); v.acc = 0;
    v.riverCenter = smoothRiverCenter(v.map);
    buildTerrain(v); v.propSites = fitRiverProps(v);
    buildRiverVisual(v); buildPlanting(v); buildFoundations(v); buildCustomBuildings(v); buildSlopes(v); buildUnder(v); buildSigns(v); buildModels(v);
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
        const d = new T.Mesh(new T.CircleGeometry(.27, 20), holeMat); d.rotation.x = -Math.PI / 2; d.position.y = .03; g.add(d);
        const rim = new T.Mesh(new T.TorusGeometry(.29, .06, 6, 20), rimMat); rim.rotation.x = Math.PI / 2; rim.position.y = .035; g.add(rim);
        for (let s = 0; s < 4; s++) { const clod = new T.Mesh(new T.SphereGeometry(.07, 6, 5), rimMat); const a = s * 1.7 + o.i; clod.position.set(Math.cos(a) * .42, .04, Math.sin(a) * .42); g.add(clod); }
        const u = new T.Group(), ut = underTop(sim, o.i);
        const ring = new T.Mesh(new T.TorusGeometry(.3, .06, 6, 20), rimMat); ring.rotation.x = Math.PI / 2; ring.position.y = ut + .02; u.add(ring);
        const beam = new T.Mesh(new T.CylinderGeometry(.22, .3, 1.6, 14, 1, true), beamMat); beam.position.y = ut + .8; u.add(beam);
        u.position.set(o.h.x - CX, 0, o.h.y - CZ); v.underHoles.add(u); parts.push(u);
      } else { const c = new T.Mesh(new T.CylinderGeometry(.27, .31, .08, 14), plugMat); c.position.y = .04; g.add(c); }
      g.position.set(o.h.x - CX, top, o.h.y - CZ); v.holeGroup.add(g); v.holes.set(k, parts);
    }
  }
  function badge(v, o) {
    let s = v.badges.get(o.id);
    if (!s) {
      s = sprite(96, 46, 2.35, 2.35 * 46 / 96);
      s.material.map.magFilter = s.material.map.minFilter = T.NearestFilter;
      s.material.map.generateMipmaps = false;
      v.signGroup.add(s);
      v.badges.set(o.id, s);
      const blk = o.house.block;
      s.position.set(blk.x + (blk.w - 1) / 2 - CX, v.map.elev[blk.y * W + blk.x] * U * VZ + (blk.height || 2) + (blk.kind === 'clock' ? 3.4 : 1.35), blk.y + (blk.d - 1) / 2 - CZ);
    }
    const left = Math.max(0, o.deadline - v.sim.time), seconds = Math.ceil(left);
    const text = o.id + '|' + seconds + '|' + o.status;
    if (s.userData.text === text) return;
    s.userData.text = text;
    UI.paintOrderBadge(s.userData.canvas, seconds, Math.min(1, left / R.order.patience), o.id, o.status);
    s.userData.texture.needsUpdate = true;
  }
  function syncBadges(v) {
    const act = new Set(v.sim.orders.filter(o => ACTIVE[o.status]).map(o => o.id));
    for (const [id, s] of v.badges) if (!act.has(id)) { v.signGroup.remove(s); disposeSprite(s); v.badges.delete(id); }
    for (const o of v.sim.orders) if (ACTIVE[o.status]) badge(v, o);
  }
  function syncOverlay(v) {
    const layer = app.layer, sim = v.sim, show = layer !== 'surface'; v.overlay.visible = show; v.slopes.visible = layer === 'elev'; syncUnderHeat(v); if (!show) return;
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
  }
  function drawHeatmaps(){
    const v=app.tab==='build'?V.E:V.S;if(!v.map||!v.sim)return;
    if(app.tab==='build'){$('labName').textContent=v.map.name;$('labLin').textContent=(v.map.lineage||[]).join(' → ')}
    const maxE=Math.max(1,...v.map.elev.filter((e,i)=>['road','grass'].includes(v.map.surface[i])));
    for(const [id,layer,type] of [['labRobotHeat','robotMap','robot'],['labRatHeat','ratMap','rat'],['labElevationHeat','elev',null]]){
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
  function placeAgents(v, pane, now, camera, viewportHeight, showRobotGoal) {
    const sim = v.sim, speechSlots = [];
    for (const a of sim.agents) {
      const m = v.models.get(a.id); if (!m) continue; const p = sim.pos(a);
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
        m.name.visible = show && a.id === app.selected;
        if (m.name.visible) {
          tagText(m.name, a.id, tagColors[a.type]);
          const labelHeight = a.type === 'rat' ? 1.37 : 2.03;
          m.name.position.copy(m.display).add(tmpV.set(0, labelHeight * m.displayScale, 0));
        }
      }
      const message = a.type === 'robot' ? (showRobotGoal && a.id === app.followRobot ? robotSpeech(a, sim) : '')
        : a.iconUntil > sim.time ? speechLines[a.icon] ?? a.icon : '';
      m.bubble.visible = show && !!message;
      if (m.bubble.visible && camera) placeSpeech(m, a, message, camera, viewportHeight, speechSlots);
    }
  }
  function syncSlow(v) { syncHoles(v); syncBadges(v); if (v.sim.under.join('') !== v.underKey) buildUnder(v);syncOverlay(v); }

  /* ================= Simulate tab ================= */
  function refreshSim(force) {
    const v = V.S, m = v.sim.summary();
    $('labName').textContent = v.map.name; $('labLin').textContent = (v.map.lineage || []).join(' → '); $('labLin').title = $('labLin').textContent;
    if (force && v.map.seed != null) $('labSeed').value = v.map.seed;
    $('mDelivered').textContent=m.delivered;$('mStolen').textContent=m.stolen;$('mTimeout').textContent=m.timeout;
    $('mSr').textContent=pct(m.successRate);$('mAv').textContent=secs(m.avgTime);
    $('mDug').textContent=m.holesDug;$('mThefts').textContent=m.thefts;$('mShoos').textContent=m.shoos;$('mPlugged').textContent=m.holesPlugged;Skin.updatePerformance(v.sim,R.order.patience);
    const act = v.sim.orders.filter(o => ACTIVE[o.status]).sort((a, b) => a.deadline - b.deadline).slice(0, 6);
    $('labOrders').innerHTML = act.map(o => { const left = Math.max(0, o.deadline - v.sim.time), f = left / R.order.patience;
      return '<div class="lab-order' + (f < .25 ? ' low' : '') + '"><span>' + o.id + ' · ' + o.house.name + ' · ' + (o.status === 'waiting' ? 'waiting' + (o.unreachable ? ' ⚠ unreachable' : '') : UI.agentDisplayName(o.robot) + (o.status === 'carrying' ? ' delivering' : ' to pickup')) + '</span><span class="b"><i style="width:' + Math.round(f * 100) + '%"></i></span><span class="t">' + Math.ceil(left) + 's</span></div>'; }).join('') || '<span style="color:#6a7a90">No active orders.</span>';
    const under = v.sim.rats.filter(r => r.layer === 'under').length;
    $('labFoot').textContent = 't = ' + Math.floor(m.time) + ' s · finished ' + m.finished + '/' + m.total + ' · rats ' + under + ' underground / ' + (v.sim.rats.length - under) + ' above · shoos ' + m.shoos + (m.done ? ' · ✅ round over' : '');
    comparison.update();drawHeatmaps();
  }
  function loadTown(map,options={}) { if(app.tab==='build')setTab('sim'); loadVisual(V.S, map,options); app.running = false; app.selected = null; app.followRobot = null; app.cell = null; syncCounts(); control(); refreshSim(true); }
  function generateRun(map) { loadTown({ ...map, actorCounts: V.S.map.actorCounts }); }
  $('labGen').onclick = () => generateRun(L.generateMap(+$('labSeed').value || 0));
  $('labRand').onclick = () => { $('labSeed').value = 1 + Math.floor(Math.random() * 99999); $('labGen').onclick(); };
  $('labOrig').onclick = () => generateRun(L.townMap());
  $('labEdit').onclick = () => {
    if (app.tab === 'build') { setTab('sim'); return; }
    if (draftSource !== V.S.map._key) replaceDraft(V.S.map);
    setTab('build');
  };
  for (const id of ['labOrderSeed', 'labLearning']) $(id).onchange = () => {
    if (app.tab !== 'build') loadTown(V.S.map);
  };

  function setTab(t) {
    app.tab = t; for (const b of panel.querySelectorAll('.lab-tabs button')) b.setAttribute('aria-selected', b.dataset.tab === (t==='build'?'sim':t));
    for (const s of panel.querySelectorAll('[data-pane]')) s.hidden = s.dataset.pane !== (t==='build'?'sim':t);
    if (t === 'build') {
      app.running = false;
      app.followRobot = null;
      if ((tool === 'rock' || tool === 'soil') !== (app.view === 'under')) selectTool(app.view === 'under' ? 'rock' : 'raise');
      buildCheck();
    }
    clearPlacement();
    syncCounts();
    control();
    if (t === 'compare') comparison.render();panel.querySelector('h3').textContent=t==='compare'?'Compare environments':'Memory maps';
    app.selected = null; app.cell = null;document.body.classList.toggle('lab-editing',t==='build');$('labEdit').textContent=t==='build'?'Exit editing':'Edit in 3D';drawHeatmaps();
  }
  panel.querySelectorAll('.lab-tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  function setView(v){
    app.view=v==='under'?'under':'surface';
    document.body.dataset.editLayer=app.view;
    for(const b of mapControls.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',String(b.dataset.v===app.view));
    clearPlacement();
    if (app.tab === 'build') selectTool(app.view === 'under' ? 'rock' : 'raise');
  }
  mapControls.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>setView(b.dataset.v));
  $('labLayer').onchange=()=>{app.layer=$('labLayer').value;for(const v of Object.values(V)){v.overlayLayer=null;syncOverlay(v)}};

  /* ================= header controls ================= */
  function speed() { return $('speed').value === '160' ? 15 : $('speed').value === '1200' ? 1 : 4; }
  function control() {
    if (!app.enabled) return;
    $('play').textContent = app.running ? 'Pause' : 'Start';
    $('play').disabled = app.tab === 'build' && $('bRun').disabled;
    $('reset').disabled = app.tab === 'build';
    $('followDog').disabled = app.tab === 'build' || !V.S.sim.robots.length;
    const m = V.S.sim.summary();
    $('gameHud').textContent='';
    $('gameGoal').textContent = 'Bluehaven · ' + V.S.map.name + ' · t = ' + Math.floor(m.time) + ' s';
  }
  $('play').onclick = () => {
    if (app.tab === 'build') { $('bRun').onclick(); return; }
    if (V.S.sim.done) loadVisual(V.S, V.S.map);
    app.running = !app.running;
    control();
  };
  $('reset').onclick = () => { loadTown(V.S.map,{archive:false}); };
  $('speed').onchange = null;
  $('labCollapse').onclick = () => { const c = panel.classList.toggle('collapsed');document.body.classList.toggle('lab-mem-collapsed',c);$('labCollapse').textContent = c ? '‹ Lab' : 'Hide ›';$('labCollapse').setAttribute('aria-expanded',String(!c)); };

  /* ================= Build ================= */
  const TOOLS = {
    t: [['raise', 'Raise +0.5 m'], ['lower', 'Lower −0.5 m'], ['smooth', 'Smooth'], ['zero', 'Level to 0 m']],
    g: [['lawn', 'Lawn'], ['pave', 'Pave']],
    u: [['rock', 'Rock'], ['soil', 'Soil']],
    b: buildStyles.length ? [['add-house', 'Add house'], ['add-restaurant', 'Add restaurant']] : [],
    convert: [['house', 'Convert to house'], ['restaurant', 'Convert to restaurant']],
  };
  let tool = 'raise';
  function newBuildingRole() {
    if (tool === 'add-house') return 'house';
    if (tool === 'add-restaurant') return 'restaurant';
    return null;
  }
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
  function currentCounts(sim) {
    return { robot: sim.robots.length, person: sim.people.length, rat: sim.rats.length };
  }
  function syncCounts() {
    const v = app.tab === 'build' ? V.E : V.S;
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
  $('bUndo').onclick = () => {
    const map = undoMaps.pop();
    if (!map) return;
    clearPlacement();
    loadVisual(V.E, { ...map, actorCounts: V.E.map.actorCounts });
    syncCounts();
    buildCheck();
  };
  function clearPlacement() {
    placement = null;
    ghost.clear();
    doorMark.visible = false;
    const role = newBuildingRole();
    $('buildingHint').textContent = role ? 'Point at empty ground to preview the ' + role + '. Click to place it.' : '';
    $('buildingHint').dataset.invalid = 'false';
  }
  function updateModelSelection() {
    const role = newBuildingRole();
    $('buildingHint').hidden = !role;
    for (const card of modelCards) card.setAttribute('aria-pressed', String(!!role && card.dataset.model === selectedModel));
  }
  function selectTool(next) {
    tool = next;
    const role = newBuildingRole();
    const preferredStyle = role === 'restaurant' ? 'shop' : 'rowhouse';
    if (role && buildStyles.some(style => style.kind === preferredStyle)) selectedModel = preferredStyle;
    clearPlacement();
    updateModelSelection();
    const convert = tool === 'house' || tool === 'restaurant';
    $('convertHint').hidden = !convert;
    $('convertHint').textContent = convert ? 'Click a building already on the map to turn it into a ' + tool + '.' : '';
    for (const button of buildPanel.querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
  }
  for (const [g, list] of Object.entries(TOOLS)) buildPanel.querySelector('[data-group="' + g + '"]').innerHTML = list.map(([k, n]) => '<button data-tool="' + k + '" aria-pressed="' + (k === tool) + '">' + n + '</button>').join('');
  buildPanel.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { if(app.tab!=='build')$('labEdit').onclick(); selectTool(b.dataset.tool); });
  for (const card of modelCards) card.onclick = () => {
    if (app.tab !== 'build') $('labEdit').onclick();
    if (!newBuildingRole()) selectTool('add-house');
    selectedModel = card.dataset.model;
    updateModelSelection();
    if (placement) previewPlacement(placement.cx, placement.cy);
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
    const target = new T.WebGLRenderTarget(thumbWidth, thumbHeight, { colorSpace: T.SRGBColorSpace });
    const originalTarget = renderer.getRenderTarget();
    const pixels = new Uint8Array(thumbWidth * thumbHeight * 4);
    const rowSize = thumbWidth * 4;
    try {
      for (const [index, style] of buildStyles.entries()) {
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
        previewScene.remove(model);
        const ctx = modelCards[index].querySelector('canvas').getContext('2d');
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
    const map = V.E.map, {w, d, kind} = style, x = cx - Math.floor((w - 1) / 2), y = cy - Math.floor((d - 1) / 2);
    const existing = new Set((map.blocks || []).map(block => block.name));
    let number = 1;
    while (existing.has(style.label + ' ' + number)) number++;
    const block = { x, y, w, d, kind, role, name: style.label + ' ' + number, height: style.source.height, added: true };
    let reason = x < 0 || y < 0 || x + w > W || y + d > H ? 'Keep the whole building inside the map.' : '';
    const cells = [];
    if (!reason) {
      for (let yy = y; yy < y + d; yy++) for (let xx = x; xx < x + w; xx++) cells.push(yy * W + xx);
      if (cells.some(i => ['house', 'restaurant'].includes(map.surface[i]))) reason = 'This overlaps another building.';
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
    $('buildingHint').textContent = reason || 'Click to place this ' + role + '. The ring marks its entrance.';
    $('buildingHint').dataset.invalid = String(!!reason);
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
  function paint(cx, cy) {
    if (newBuildingRole()) { placeBuilding(cx, cy); return; }
    if ((tool === 'rock' || tool === 'soil') !== (app.view === 'under')) return;
    const m = L.cloneMap(V.E.map), r = tool === 'restaurant' || tool === 'house' ? 0 : +$('bBrush').value, done = new Set();
    const blockAt = (x, y) => m.blocks?.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.d);
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x, s = m.surface[i], blk = blockAt(x, y);
      if (tool === 'restaurant' || tool === 'house') { if (blk) { blk.role = tool; L.paintBlocks(m); L.protectNests(m); } continue; }
      if (tool === 'rock' || tool === 'soil') { if (m.under[i] !== 'water' && !V.E.sim.nests.has(i)) m.under[i] = tool; continue; }
      if (tool === 'lawn' && s === 'road') { m.surface[i] = 'grass'; continue; } if (tool === 'pave' && s === 'grass') { m.surface[i] = 'road'; continue; }
      if (s === 'water' || s === 'bridge' || s === 'stairs' || tool === 'lawn' || tool === 'pave') continue;
      const cells = blk ? (() => { const c = []; for (let yy = blk.y; yy < blk.y + blk.d; yy++) for (let xx = blk.x; xx < blk.x + blk.w; xx++) c.push(yy * W + xx); return c; })() : [i];
      const id = blk ? 'b' + blk.name : i; if (done.has(id)) continue; done.add(id);
      for (const j of cells) {
        if (tool === 'raise') m.elev[j] = Math.min(20, +(m.elev[j] + .5).toFixed(1));
        if (tool === 'lower') m.elev[j] = Math.max(0, +(m.elev[j] - .5).toFixed(1));
        if (tool === 'zero') m.elev[j] = 0;
        if (tool === 'smooth' && !blk) { const nb = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < W && b < H).map(([a, b]) => b * W + a).filter(k => m.surface[k] === 'road' || m.surface[k] === 'grass');
          m.elev[j] = +((m.elev[j] + nb.reduce((t, k) => t + m.elev[k], 0)) / (nb.length + 1)).toFixed(1); }
      }
    }
    if (['surface', 'elev', 'under'].some(key => m[key].some((value, i) => V.E.map[key][i] !== value))) commitEdit(m);
  }
  function buildCheck() {
    const s = V.E.sim, out = [];
    if (!L.walkConnected(V.E.map)) out.push('<div class="lab-warn">Streets are not all connected.</div>');
    if (!s.restaurants.length) out.push('<div class="lab-warn">Needs at least one restaurant.</div>');
    if (s.restaurants.length) { const reach = new Set([s.restaurants[0].door]), q = [s.restaurants[0].door];
      while (q.length) { const i = q.pop(); for (const j of s.neighbors(i)) if (!reach.has(j) && Number.isFinite(s.surfaceCost('robot', i, j, 1))) { reach.add(j); q.push(j); } }
      const bad = s.houses.filter(h => !reach.has(h.door)).length;
      out.push(bad ? '<div class="lab-warn">' + bad + ' house(s) unreachable for robots (slope).</div>' : '<div class="lab-ok">Every house is reachable for robots.</div>'); }
    const missing = [['robot', s.robots, 'Deliver robots need a restaurant entrance.'], ['person', s.people, 'Pedestrians need a home entrance.'],
      ['rat', s.rats, 'Rats need a nest beneath a restaurant.']].filter(([type, agents]) => (V.E.map.actorCounts?.[type] ?? agents.length) !== agents.length);
    for (const [, , message] of missing) out.push('<div class="lab-warn">' + message + '</div>');
    $('bRun').disabled = missing.length > 0;
    $('bUndo').disabled = !undoMaps.length;
    control();
    const highest = Math.max(0, ...V.E.map.elev.filter((e, i) => V.E.map.surface[i] === 'road' || V.E.map.surface[i] === 'grass'));
    out.push('<p>' + s.houses.length + ' houses · ' + s.restaurants.length + ' restaurants · ' + s.robots.length + ' deliver robots · ' + s.people.length + ' pedestrians · ' + s.rats.length + ' rats · highest ground ' + highest.toFixed(1) + ' m</p>');
    $('bCheck').innerHTML = out.join('');
  }
  function generateDraft(map) {
    const v = app.tab === 'build' ? V.E : V.S;
    const actorCounts = v.map.actorCounts || currentCounts(v.sim);
    replaceDraft({...map, actorCounts});
    setTab('build');
  }
  $('bOriginal').onclick = () => generateDraft(L.townMap());
  $('bGen').onclick = () => generateDraft(L.generateMap(+$('bSeed').value || 1, { relief: +$('bRelief').value, restaurants: +$('bRest').value }));
  $('bRand').onclick = () => { $('bSeed').value = 1 + Math.floor(Math.random() * 99999); $('bGen').onclick(); };
  $('bExport').onclick = () => { const m = { ...V.E.map }; delete m._key; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/json' })); a.download = 'bluehaven-' + m.name.replace(/[^\w-]+/g, '_') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('bImport').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const m = JSON.parse(await f.text());
      if (m.w !== W || m.h !== H || ![m.surface, m.elev, m.under].every(layer => Array.isArray(layer) && layer.length === N) ||
          !m.elev.every(Number.isFinite) || typeof m.name !== 'string' || (m.actorCounts != null && !L.validActorCounts(m.actorCounts))) {
        throw new Error('Expected a valid ' + W + ' × ' + H + ' Bluehaven map.');
      }
      if (m.blocks != null && (!Array.isArray(m.blocks) || m.blocks.length > N || m.blocks.some(b => !b ||
          ![b.x, b.y, b.w, b.d].every(Number.isInteger) || b.x < 0 || b.y < 0 || b.w < 1 || b.d < 1 ||
          b.x + b.w > W || b.y + b.d > H || !['house', 'restaurant'].includes(b.role) ||
          typeof b.name !== 'string' || /[<>]/.test(b.name) || (b.added && !buildStyles.some(style => style.kind === b.kind))))) {
        throw new Error('The building list contains an invalid entry.');
      }
      m.lineage = Array.isArray(m.lineage) ? m.lineage : ['imported'];
      replaceDraft(m);
      setTab('build');
    } catch (err) {
      $('bCheck').textContent = 'Import failed. ' + err.message;
    }
    e.target.value = '';
  };
  $('bEval').onclick = () => { $('bEvalOut').textContent = 'Evaluating…'; setTimeout(() => { const m = L.evaluate(V.E.map, { learning: $('labLearning').checked }); $('bEvalOut').innerHTML = '2 order sets · success <b>' + pct(m.successRate) + '</b> · avg delivery <b>' + secs(m.avgTime) + '</b> · stolen ' + m.stolen + ' · late ' + m.timeout + ' · holes dug ' + m.holesDug; }, 30); };
  $('bRun').onclick = () => {
    if ($('bRun').disabled) return;
    loadTown(V.E.map);
    setView('surface');
    app.running = true;
    control();
  };

  /* ================= Saved environment comparisons (no background simulations) ================= */
  let storage=null;try{storage=window.localStorage}catch{}
  const history=new UI.ComparisonHistory({storage});let runSerial=0;
  const comparison={
    current:null,wantCapture:false,lastRender:'',
    begin(v){
      const map=L.cloneMap(v.map);delete map._key;
      this.current={id:Date.now()+'-'+(++runSerial),map,options:{orderSeed:v.sim.orderSeed,agentSeed:v.sim.agentSeed,learning:v.sim.learning,actorCounts:map.actorCounts},preview:null,elapsed:0,progress:0,metrics:v.sim.summary(),benchmark:null};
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
        this.current.preview=canvas.toDataURL('image/webp',.78);if(updateSaved)history.updatePreview(this.current.id,this.current.preview);this.lastRender='';
      }catch{ /* A blocked screenshot does not interrupt the running city. */ }
      finally{app.layer=oldLayer;v.overlayLayer=null;renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);this.wantCapture=false;}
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
    const image=el.querySelector('img'),placeholder=el.querySelector('.compare-placeholder'),hasPreview=!!record?.preview?.startsWith('data:image/');
    image.hidden=!hasPreview;placeholder.hidden=hasPreview;if(hasPreview)image.src=record.preview;else image.removeAttribute('src');
    el.querySelector('.compare-name').textContent=record?record.map.name:'No record yet';
    el.querySelector('.compare-score').textContent=record?.benchmark?record.benchmark.fitness.toFixed(1):'—';
    el.querySelector('.compare-state').textContent=record?.benchmark?'First 20 orders · Fixed Fitness':record?'Unscored · '+record.progress+'/20 orders':'Recorded after 20 resolved orders';
    el.querySelector('.compare-detail').textContent=record?(record.benchmark?'Delivered '+record.benchmark.delivered+' · Stolen '+record.benchmark.stolen+' · Timed out '+record.benchmark.timeout+' · Success '+pct(record.benchmark.successRate)+' · Average '+secs(record.benchmark.avgTime):'Benchmark not reached; excluded from best-score rankings.'):slot==='best'?'Waiting for the first environment to reach the benchmark.':'Generate or run another environment to save the previous city here.';
    el.querySelector('.compare-meta').textContent=record?'Seed '+(record.map.seed??'original')+' · Order '+record.options.orderSeed+' · Learning '+(record.options.learning?'on':'off')+' · Runtime '+Math.round(record.elapsed)+' s':'';
  }
  for(const slot of ['best','previous'])$('compare-'+slot).querySelector('button').onclick=()=>{
    const record=slot==='best'?history.bestFor(comparison.current.options):history.previous;if(!record)return;
    $('labOrderSeed').value=record.options.orderSeed;$('labLearning').checked=record.options.learning;
    loadTown(record.map,{archive:false});setTab('sim');setView('surface');
  };

  // The map fills the window behind the glass panels; the camera frames the town inside the free area between them.
  window.labCameraInsets = () => {
    if (!app.enabled || innerWidth < 761) return null;
    const left = buildPanel.getBoundingClientRect().right, right = innerWidth - rightRail.getBoundingClientRect().left;
    return { left: Math.max(0, left), right: Math.max(0, right), top: 72, bottom: 56 };
  };
  /* ================= start ================= */
  loadVisual(V.S, L.generateMap(12)); loadVisual(V.E, L.townMap());
  app.enabled=true;app.running=false;labRoot.visible=true;sim.pause();
  document.body.classList.add('agents-mode','lab-mode');
  [...$('speed').options].forEach((option,index)=>option.textContent=['Normal 4×','Fast 15×','Slow 1×'][index]);
  setTab('sim');setView('surface');$('labLayer').onchange();control();refreshSim(true);

  let slowAt = 0, uiAt = 0;
  function panes(){return [{v:app.tab==='build'?V.E:V.S,pane:app.view}]}
  function chosenAgent() {
    const v = app.tab === 'build' ? V.E : V.S;
    const id = app.followRobot || app.selected;
    const agent = v.sim.agents.find(a => a.id === id) || v.sim.robots[0];
    return agent ? v.sim.pos(agent) : { x: CX, y: CZ };
  }
  const distanceLines = new T.Group();labRoot.add(distanceLines);
  let distanceStamp='',distanceAt=-Infinity;
  function showDistances(v,pane,now){
    distanceLines.visible=!comparison.wantCapture;
    const stamp=v.map._key+':'+pane+':'+$('distanceRobot').value+':'+$('distanceRat').value;
    if(stamp===distanceStamp && now-distanceAt<100)return;
    distanceStamp=stamp;distanceAt=now;
    while(distanceLines.children.length){const line=distanceLines.children[0];distanceLines.remove(line);line.geometry.dispose();line.material.dispose();}
    const project=p=>new T.Vector3(p.x-CX,(pane==='surface'?p.z*U*VZ:underTop(v.sim,Math.round(p.y)*W+Math.round(p.x))+(p.layer==='surface'?R.groundDepth*U*VZ:0))+.22,p.y-CZ);
    for(const [type,id] of [['robot','Robot'],['rat','Rat']]){
      const select=$('distance'+id),agents=v.sim.agents.filter(a=>a.type===type),old=select.value;
      if(select.dataset.agents!==agents.map(a=>a.id).join(',')){
        select.innerHTML=agents.map(a=>`<option value="${a.id}">${UI.agentDisplayName(a.id)}</option>`).join('');select.dataset.agents=agents.map(a=>a.id).join(',');
        if(agents.some(a=>a.id===old))select.value=old;
      }
      const a=agents.find(a=>a.id===select.value)||agents[0],m=v.sim.distanceMetrics(a);
      const out=$('distance'+id+'Value');
      if(!m){out.textContent='No active target';delete out.dataset.straight;delete out.dataset.route;continue;}
      const fmt=x=>x==null?'No route':x.toFixed(1)+' m';
      out.textContent=`Straight ${fmt(m.straight)} · Route ${fmt(m.route)}`;
      out.title=`Target (${m.goal.x}, ${m.goal.y}) · ${m.goal.layer} · ${a.state}`;
      out.dataset.straight=String(m.straight);out.dataset.route=String(m.route);
      const add=(points,color,dashed)=>{
        if(!points||points.length<2)return;
        const material=dashed?new T.LineDashedMaterial({color,dashSize:.25,gapSize:.16,depthTest:false,transparent:true,opacity:.9}):new T.LineBasicMaterial({color,depthTest:false,transparent:true,opacity:.85});
        const line=new T.Line(new T.BufferGeometry().setFromPoints(points.map(project)),material);if(dashed)line.computeLineDistances();line.renderOrder=15;distanceLines.add(line);
      };
      add([m.from,m.goal],0xf09a35,true);add(m.points,0x298be8,false);
    }
  }
  const landmarkNames = new Set(['Town Hall', 'Blueglass Tower', 'Station House']);
  const buildingSigns = buildings.flatMap(building => building.children.filter(child => child.isSprite).map(sign => ({
    sign, name: building.userData.name,
    landmark: sign.userData.buildingName === true && landmarkNames.has(building.userData.name),
  })));
  function sizePlaceLabels(v, pane, camera, viewportHeight, minFont) {
    if (!viewportHeight || !camera.isOrthographicCamera) return;
    const pixelsPerUnit = viewportHeight / (camera.top - camera.bottom);
    const activeGroup = pane === 'surface' ? v.signGroup : v.nestSigns;
    const labels = v.signs.filter(sign => sign.parent === activeGroup);
    for (const {sign} of buildingSigns) if (sign.visible) labels.push(sign);
    for (const sign of labels) {
      const {font, height} = sign.userData.placeSize;
      const image = sign.material.map.image;
      const fontPixels = T.MathUtils.clamp(height * font / image.height * pixelsPerUnit, minFont, 15);
      const signHeight = fontPixels * image.height / (font * pixelsPerUnit);
      sign.scale.set(signHeight * image.width / image.height, signHeight, 1);
    }
  }
  const hiddenInUnder = () => [...buildings, ...liftables];
  function pass(v, pane, now, camera, viewportHeight = host.clientHeight, showRobotGoal = true) {
    for (const k of ['S', 'E']) { V[k].surface.visible = V[k] === v && pane === 'surface'; V[k].under.visible = V[k] === v && pane === 'under'; V[k].agents.visible = V[k] === v; }
    if (v.overlayLayer !== app.layer) { v.overlayLayer = app.layer; syncOverlay(v); }
    applyTown(v);
    lightTown(pane === 'surface');
    for (const {sign, name, landmark} of buildingSigns) {
      sign.visible = pane === 'surface' && landmark && !v.restaurantNames.has(name);
    }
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
    active: () => app.enabled, selected: chosenAgent, engine: null, encounterView: () => null,
    followRobot() {
      if (app.tab === 'build') return null;
      const robots = V.S.sim.robots;
      const robot = robots.find(agent => agent.id === app.selected)
        || robots.find(agent => agent.id === $('distanceRobot').value)
        || robots[0];
      app.followRobot = robot?.id ?? null;
      if (robot) setView('surface');
      return robot ? V.S.sim.pos(robot) : null;
    },
    stopFollowing() { app.followRobot = null; },
    hover(ray) {
      if (app.tab !== 'build' || app.view !== 'surface' || !newBuildingRole()) return;
      const cell = ray && pickCell(ray, V.E, 'surface');
      if (cell) previewPlacement(cell.x, cell.y);
      else if (placement) clearPlacement();
    },
    frame(now, dt) {
      lastNow = now;
      animateFish(app.tab === 'build' ? V.E : V.S, now);
      if (app.running && app.tab !== 'build') {
        const v = V.S; if (!v.sim.done) { v.acc += dt * speed(); let n = 0; while (v.acc >= R.tick && !v.sim.done && n++ < 400) { v.sim.tick(); v.acc -= R.tick; } }
        if (v.sim.done) { app.running = false; control(); }
      }
      if (now - slowAt > 250) { slowAt = now; for (const { v } of panes()) { syncSlow(v); v.overlayLayer = app.layer; } }
      if (now - uiAt > 300) { uiAt = now; if (app.tab !== 'build') refreshSim(); else drawHeatmaps(); control(); }
      updateToasts(now);
      return { agent: chosenAgent(), closeup: null };
    },
    render(renderer, scene, camera) {
      drawBuildingThumbnails(renderer);
      const [{v,pane}]=panes();comparison.renderer=renderer;comparison.scene=scene;if(v.key==='S')comparison.capture(renderer,scene);pass(v,pane,lastNow,camera);sizePlaceLabels(v,pane,camera,host.clientHeight,T.MathUtils.clamp(host.clientWidth / 65,7.5,9.5));renderer.render(scene,camera);unpass(pane);
    },
    hide() { labRoot.visible = false; applyTown(null); lightTown(true); },
    pick(ray) {
      const list = panes(); let { v, pane } = list[0];
      pass(v, pane, lastNow); labRoot.updateMatrixWorld(true);
      let cell = null;
      try {
        if (app.tab !== 'build') {
          const hits = ray.intersectObjects([...v.models.values()].map(m => m.model).filter(m => m.visible), true);
          if (hits.length) { let o = hits[0].object; while (o && !o.userData.agentId) o = o.parent; if (o) { app.selected = o.userData.agentId; app.selPane = pane; app.cell = null; return true; } }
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
