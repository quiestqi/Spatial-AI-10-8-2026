/* Environment Lab inside the Bluehaven 3D town.
   Rules live in lab-engine.js. This file draws them: a smooth terrain with a sunken canal, toon-shaded town,
   the rats' underground world, holes, orders, learning maps, and the side panel. */
(function () {
'use strict';
window.attachAgentsView = function ({ T, city, sim, bot, rat, pedestrians, CX, CZ, tiles, buildings, sites }) {
  const L = window.BluehavenLab, R = L.RULES, $ = id => document.getElementById(id), U = 1 / R.cellSize, VZ = 1.6; // terrain heights are drawn ×1.6 so hills read clearly
  const oldTerrain = BluehavenTerrain.create(sim.world);
  const W = L.TOWN.W, H = L.TOWN.H, N = W * H, SUB = 4;
  const pct = v => v == null ? '—' : Math.round(v * 100) + '%', secs = v => v == null ? '—' : Math.round(v) + ' s';
  const UI = window.BluehavenLabUI;
  const ACTIVE = { waiting: 1, assigned: 1, carrying: 1 };
  const app = { enabled: true, running: false, tab: 'sim', view: 'surface', layer: 'surface', selected: null, selPane: 'surface', cell: null };
  window.labApp = app; window.agentsApp = app; // the legacy city-life loop pauses while the lab is on
  const scene = city.parent;

  /* ================= toon ("3D rendered as 2D") look for the whole town ================= */
  const gradient = new T.DataTexture(new Uint8Array([88, 88, 88, 255, 150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 4, 1, T.RGBAFormat);
  gradient.minFilter = gradient.magFilter = T.NearestFilter; gradient.needsUpdate = true;
  const toon = (color, extra = {}) => new T.MeshToonMaterial({ color, gradientMap: gradient, ...extra });
  const PALETTE = { '#ffffff': '#fbf6ec', '#f5f7fc': '#ece3d3', '#b8c9e3': '#6d8fc6', '#1d4d90': '#22457f', '#2c5a99': '#2d5c9c',
    '#e1e7f1': '#ebe5d9', '#d3dced': '#dcd5c6', '#bccce5': '#c7bca8', '#f8fafc': '#fbf6ec', '#9bbfea': '#8cc9de', '#9ab8e0': '#e9b45a',
    '#776b83': '#7d6e86', '#e6a7bd': '#eba7b9', '#27314b': '#27314b', '#ecc4a9': '#f0c7a4', '#95c4ff': '#9fd3ff' };
  const converted = new Map(), foliage = ['#86bf7d', '#76b175', '#98c987', '#6fa86f'];
  const skipToon = new Set();
  function toToon(m) {
    if (converted.has(m)) return converted.get(m);
    const hex = '#' + m.color.getHexString(), c = PALETTE[hex] || hex, extra = {};
    if (hex === '#2c5a99') { extra.emissive = new T.Color('#173a6e'); extra.emissiveIntensity = .35; }
    const t = toon(c, extra); t.side = m.side; t.transparent = m.transparent; t.opacity = m.opacity; converted.set(m, t); return t;
  }
  function inside(o, root) { for (let p = o; p; p = p.parent) if (p === root) return true; return false; }
  const actors = [bot, rat, ...[...pedestrians.values()].map(p => p.group)];
  let treeIndex = 0;
  city.traverse(o => {
    if (o.isLineSegments && o.material?.isLineBasicMaterial) { o.material.color.set('#2e4a78'); o.material.opacity = .42; return; }
    if (!o.isMesh || !o.material?.isMeshStandardMaterial) return;
    const p = o.geometry?.parameters, isSphere = o.geometry?.type === 'SphereGeometry', white = o.material.color.getHexString() === 'ffffff';
    if (isSphere && white && p && p.radius >= .18 && !actors.some(a => inside(o, a))) { o.material = toon(foliage[treeIndex++ % foliage.length]); o.scale.multiplyScalar(1.18); return; }
    o.material = toToon(o.material);
  });
  for (const l of scene.children) {
    if (l.isHemisphereLight) { l.color.set('#eef4ff'); l.groundColor.set('#cdbb9c'); l.intensity = 1.55; }
    if (l.isDirectionalLight) { l.color.set('#fff3df'); l.intensity = 2.35; l.position.set(-34, 58, 18); l.shadow.radius = 3; l.shadow.bias = -.0006; l.shadow.normalBias = .02; }
  }
  { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#dbe8f7'); grd.addColorStop(.55, '#eef2f4'); grd.addColorStop(1, '#f6efe2'); g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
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
  .lab-toast{padding:11px 14px;background:#fffdf8f5;border:1px solid #e0e5ed;border-left:3px solid #91a8c5;border-radius:10px;box-shadow:0 5px 20px #24385512;font-size:12px;line-height:1.5;color:#435776;animation:lab-toast-in .18s ease-out}
  .lab-toast[data-type=theft],.lab-toast[data-type=timeout]{border-left-color:#df957b}.lab-toast[data-type=delivery]{border-left-color:#80bca1}
  @keyframes lab-toast-in{from{opacity:0;transform:translateY(-7px)}to{opacity:1;transform:translateY(0)}}
  .lab-build .lab-tools{grid-template-columns:repeat(2,1fr);gap:6px}
  .lab-build .lab-tools button{padding:8px 5px;font-size:11px}
  .lab-build .lab-tools button[aria-pressed=true]{background:#e8effa;border-color:#a9bfdf;color:#214f91}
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
  const oldPanel = $('agentPanel'), panel = document.createElement('div'); panel.id = 'agentPanel'; panel.className = 'lab-panel'; oldPanel.replaceWith(panel);
  const buildPanel=document.createElement('aside');buildPanel.id='labBuildPanel';buildPanel.className='lab-panel lab-build';document.body.appendChild(buildPanel);
  buildPanel.setAttribute('aria-label','Build and city generation');
  buildPanel.innerHTML=`<div class="lab-heading"><h3>Build</h3><span class="lab-kicker">CITY STUDIO</span></div>
    <div class="lab-row"><b id="labName"></b></div><div class="lab-lin" id="labLin"></div>
    <h4>Town generator</h4><div class="lab-row"><label>Seed <input type="number" id="labSeed" value="12" min="0" style="width:64px"></label><button id="labGen">Generate</button><button id="labRand" title="Random seed">🎲</button></div>
    <div class="lab-row"><button id="labOrig">Original town</button><button id="labEdit">Edit in 3D</button></div>
    <div class="lab-row"><label>Order seed <input type="number" id="labOrderSeed" value="7" min="1" style="width:60px"></label></div>
    <div class="lab-row"><label><input type="checkbox" id="labLearning" checked> Robots learn & avoid rats</label></div>
    <div class="lab-section">  <section data-build-tools>
    <p>Click the 3D town to paint. Raising a building cell raises its whole pad. Earth-coloured ground marks slopes over 20%, which robots cannot climb (people up to 45%, rats any).</p>
    <h4>Terrain</h4><div class="lab-tools" data-group="t"></div>
    <h4>Ground & underground</h4><div class="lab-tools" data-group="g"></div>
    <h4>Buildings</h4><div class="lab-tools" data-group="b"></div>
    <div class="lab-row"><label>Brush <select id="bBrush"><option value="0">1 cell</option><option value="1" selected>3 × 3</option><option value="2">5 × 5</option></select></label>
</div>
    <h4>Start from</h4>
    <div class="lab-row"><button id="bOriginal">Original town</button><label>Seed <input type="number" id="bSeed" value="3" min="1" style="width:64px"></label><button id="bGen">Generate</button><button id="bRand" title="Random seed">🎲</button></div>
    <div class="lab-row"><label>Relief (m) <input type="number" id="bRelief" value="8" min="0" max="16" style="width:52px"></label><label>Restaurants <input type="number" id="bRest" value="5" min="1" max="10" style="width:52px"></label></div>
    <div class="lab-row"><button id="bExport">Export JSON</button><label style="cursor:pointer"><input type="file" id="bImport" accept=".json,application/json" hidden><span style="border:1.5px solid #c9d3e2;border-radius:8px;padding:5px 8px;background:#fff">Import JSON</span></label><button id="bEval">Quick evaluate</button></div>
    <div class="lab-row"><button id="bRun" class="primary-btn">Run this town</button></div>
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
  const mats = { stone: toon('#f4efe4'), trim: toon('#9fb2d2'), rail: toon('#2c4f82'), found: toon('#d6ccb8'), water: toon('#7cc4da', { transparent: true, opacity: .88, emissive: new T.Color('#2c6f8a'), emissiveIntensity: .18 }) };
  const bridgeGroup = new T.Group(); labRoot.add(bridgeGroup);
  function tbox(parent, material, w, h, d, x, top, y) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), material); m.position.set(x - CX, top - h / 2, y - CZ); m.receiveShadow = m.castShadow = true; parent.add(m); }
  function rails(piece, tile) {
    const { x, y } = tile;
    for (const side of [-1, 1]) {
      if (oldTerrain.at({ x: x + side, y })?.crossing === tile.crossing) continue;
      const edge = x + side * .46, low = oldTerrain.elevation({ x, y: y - .5 }, tile) + .32, high = oldTerrain.elevation({ x, y: y + .5 }, tile) + .32;
      const beam = new T.Mesh(new T.BoxGeometry(.055, .055, Math.hypot(1, high - low)), mats.rail); beam.position.set(edge - CX, (low + high) / 2, y - CZ); beam.rotation.x = -Math.atan2(high - low, 1); piece.add(beam);
      for (const end of [-.37, .37]) tbox(piece, mats.rail, .06, .34, .06, edge, oldTerrain.elevation({ x, y: y + end }, tile) + .33, y + end);
    }
  }
  function arch(piece, tile, deck) {
    const { x, y } = tile, bottom = deck - .12, p = new T.Shape();
    p.moveTo(-.5, -.35); p.lineTo(-.5, bottom); p.lineTo(.5, bottom); p.lineTo(.5, -.35); p.lineTo(.43, -.35); p.lineTo(.43, .1); p.bezierCurveTo(.43, .85, -.43, .85, -.43, .1); p.lineTo(-.43, -.35); p.closePath();
    const m = new T.Mesh(new T.ExtrudeGeometry(p, { depth: 1, bevelEnabled: false, curveSegments: 20 }), mats.stone); m.rotation.y = Math.PI / 2; m.position.set(x - .5 - CX, 0, y - CZ); m.castShadow = m.receiveShadow = true; piece.add(m);
  }
  for (const [, tile] of oldTerrain.cells) {
    const { x, y, kind } = tile;
    if (kind === 'stairs') { const d = 1 / oldTerrain.stepsPerCell; for (let s = 0; s < oldTerrain.stepsPerCell; s++) { const c = y - .5 + d * (s + .5), top = oldTerrain.elevation({ x, y: c }); tbox(bridgeGroup, mats.stone, 1, top + .3, d, x, top, c); tbox(bridgeGroup, mats.trim, 1, .018, d, x, top, c); } rails(bridgeGroup, tile); continue; }
    if (kind !== 'bridge') continue; const top = oldTerrain.elevation(tile); arch(bridgeGroup, tile, top); tbox(bridgeGroup, mats.trim, 1, .12, 1, x, top, y); rails(bridgeGroup, tile);
  }
  const canal = new T.Mesh(new T.PlaneGeometry(W, .98), mats.water); canal.rotation.x = -Math.PI / 2; canal.position.set(0, -.07, L.TOWN.canalRow - CZ); canal.receiveShadow = true; labRoot.add(canal);

  const pedGroups = [...pedestrians.values()].map(p => p.group);
  const skip = new Set([...tiles, ...buildings, ...sites, bot, rat, ...pedGroups, labRoot]);
  const liftables = [], sheets = [], tmpBox = new T.Box3(), tmpV = new T.Vector3();
  for (const o of [...city.children]) {
    if (skip.has(o)) continue;
    if (o.isGroup) { if (o.position.lengthSq() < 1e-6) { if (o.children.length > 20) for (const c of o.children) liftables.push(c); } else liftables.push(o); continue; }
    if (o.isMesh) { tmpBox.setFromObject(o).getSize(tmpV); if (Math.max(tmpV.x, tmpV.z) > 5 || tmpV.y < .07) { sheets.push(o); continue; } }
    if (o.isMesh || o.isSprite) liftables.push(o);
  }
  for (const o of [...liftables, ...buildings]) o.userData.baseY = o.position.y;

  /* ================= terrain heights ================= */
  function cellH(map, i) { const s = map.surface[i]; if (s === 'water' || s === 'bridge') return -.34; if (s === 'stairs') return 0; return map.elev[i] * U * VZ; }
  const smooth = t => t * t * (3 - 2 * t);
  function heightAt(map, x, y) { // smooth interpolation between cell centres: exact at centres, gentle slopes between
    const fx = Math.max(0, Math.min(W - 1, x)), fy = Math.max(0, Math.min(H - 1, y)), x0 = Math.min(W - 2, Math.floor(fx)), y0 = Math.min(H - 2, Math.floor(fy));
    const sx = smooth(fx - x0), sy = smooth(fy - y0), h = (i, j) => cellH(map, (y0 + j) * W + x0 + i);
    return (h(0, 0) * (1 - sx) + h(1, 0) * sx) * (1 - sy) + (h(0, 1) * (1 - sx) + h(1, 1) * sx) * sy;
  }
  let liftedFor = null, legacyHidden = false;
  function applyTown(map) {
    const lab = !!map;
    if (lab !== legacyHidden) { legacyHidden = lab; for (const t of tiles) t.visible = !lab; for (const s of sites) s.visible = !lab; for (const s of sheets) s.visible = !lab; }
    const key = map ? map._key : null; if (key === liftedFor) return; liftedFor = key;
    for (const b of buildings) { const blk = map?.blocks?.find(k => k.name === b.userData.name); b.position.y = b.userData.baseY + (blk ? map.elev[blk.y * W + blk.x] * U * VZ : 0); }
    for (const o of liftables) { o.getWorldPosition(tmpV); o.position.y = o.userData.baseY + (map ? Math.max(0, heightAt(map, tmpV.x + CX, tmpV.z + CZ)) : 0); }
  }

  /* ================= per-town visual layer ================= */
  const CLASS = { road: '#ebe4d6', grass: '#9ccb86', grassHigh: '#c2dd9c', pad: '#ddd5c4', bed: '#4f8aa0', dirt: '#c8a275' };
  const UNDER = { soil: ['#c99e6b', 0, -1], rock: ['#9a9da4', .14, -1], tunnel: ['#5a3d28', -.24, -1], nest: ['#d9813f', -.3, -1], water: ['#5fa7c4', -.36, -1] };
  const col = new T.Color(), col2 = new T.Color(), dummy = new T.Object3D();
  const templates = { robot: [bot], rat: [rat], person: pedGroups };
  const tagColors = { robot: '#285ca2', rat: '#8e5aa8', person: '#328d80' };
  function sprite(w, h, sw, sh) { const c = document.createElement('canvas'); c.width = w; c.height = h; const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false })); s.scale.set(sw, sh, 1); s.renderOrder = 20; s.userData = { canvas: c, texture: tx }; return s; }
  function tagText(s, text, color) { if (s.userData.text === text) return; s.userData.text = text; const c = s.userData.canvas, ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); ctx.fillStyle = '#fffdf8f2'; ctx.beginPath(); ctx.roundRect(4, 4, c.width - 8, c.height - 8, 24); ctx.fill(); ctx.fillStyle = color; ctx.font = '600 ' + Math.round(c.height * .3) + 'px system-ui, Apple Color Emoji'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 24); s.userData.texture.needsUpdate = true; }
  function signText(s, text, bg) { const c = s.userData.canvas, ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(4, 4, c.width - 8, c.height - 8, 26); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '700 40px system-ui, Apple Color Emoji'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 30); s.userData.texture.needsUpdate = true; }
  function disposeSprite(s) { s.material.map.dispose(); s.material.dispose(); }
  function disposeTree(o) { o.traverse(c => { if (c.isSprite) disposeSprite(c); else if (c.geometry && !c.userData.shared) c.geometry.dispose(); }); }

  const terrainMat = toon('#ffffff', { vertexColors: true }), skirtMat = toon('#b58b5c'), overlayMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const underMat = toon('#ffffff'), unit = new T.BoxGeometry(.985, 1, .985); unit.userData = {};
  function makeVisual(key) {
    const v = { key, sim: null, map: null, acc: 0, models: new Map(), holes: new Map(), badges: new Map(), signs: [] };
    v.surface = new T.Group(); v.under = new T.Group(); labRoot.add(v.surface, v.under);
    v.terrain = null; v.overlay = null; v.skirt = null;
    v.found = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mats.found, 40); v.found.castShadow = v.found.receiveShadow = true; v.surface.add(v.found);
    v.slopes = new T.Group(); v.surface.add(v.slopes); v.holeGroup = new T.Group(); v.surface.add(v.holeGroup); v.signGroup = new T.Group(); v.surface.add(v.signGroup);
    v.agents = new T.Group(); labRoot.add(v.agents);
    v.underCells = new T.InstancedMesh(unit, underMat, N); v.underCells.castShadow = v.underCells.receiveShadow = true; v.under.add(v.underCells);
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
    else { out.set(CLASS.road); const x = i % W, y = (i / W) | 0; out.offsetHSL(0, 0, ((x + y) % 2 ? .012 : -.012)); }
    const sl = cellSlope(map, i); if (sl > R.robot.maxSlope) out.lerp(col2.set(CLASS.dirt), .65); else if (sl > .1) out.lerp(col2.set(CLASS.dirt), .25);
    return out;
  }
  function buildTerrain(v) {
    const m = v.map, nx = W * SUB + 1, ny = H * SUB + 1, pos = new Float32Array(nx * ny * 3), colr = new Float32Array(nx * ny * 3), idx = [];
    const maxE = Math.max(1, ...m.elev.filter((e, i) => m.surface[i] === 'road' || m.surface[i] === 'grass'));
    const cc = Array.from({ length: N }, (_, i) => cellColor(m, i, maxE, new T.Color()));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = -.5 + i / SUB, y = -.5 + j / SUB, k = j * nx + i;
      pos[k * 3] = x - CX; pos[k * 3 + 1] = heightAt(m, x, y); pos[k * 3 + 2] = y - CZ;
      const fx = Math.max(0, Math.min(W - 1, x)), fy = Math.max(0, Math.min(H - 1, y)), x0 = Math.min(W - 2, Math.floor(fx)), y0 = Math.min(H - 2, Math.floor(fy));
      // colours blend over a quarter cell so materials meet softly
      const bx = Math.max(0, Math.min(1, (fx - x0 - .38) / .24)), by = Math.max(0, Math.min(1, (fy - y0 - .38) / .24));
      const a = cc[y0 * W + x0], b = cc[y0 * W + x0 + 1], c = cc[(y0 + 1) * W + x0], d = cc[(y0 + 1) * W + x0 + 1];
      const hm = pos[k * 3 + 1] / (U * VZ), fr = hm - Math.floor(hm), contour = hm > .25 && (fr < .07 || fr > .93) ? .86 : 1;
      const grassy = (m.surface[Math.round(fy) * W + Math.round(fx)] === 'grass'), mottle = grassy ? 1 + .05 * Math.sin(x * 2.1 + Math.sin(y * 1.3) * 2) * Math.cos(y * 1.7 - x * .6) : 1;
      for (let ch = 0; ch < 3; ch++) { const g = ['r', 'g', 'b'][ch]; colr[k * 3 + ch] = ((a[g] * (1 - bx) + b[g] * bx) * (1 - by) + (c[g] * (1 - bx) + d[g] * bx) * by) * contour * mottle; }
    }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (v.terrain) { v.surface.remove(v.terrain, v.overlay, v.skirt); v.terrain.geometry.dispose(); v.overlay.geometry.dispose(); v.skirt.geometry.dispose(); }
    v.terrain = new T.Mesh(g, terrainMat); v.terrain.receiveShadow = true; v.terrain.castShadow = true; v.surface.add(v.terrain);
    const og = new T.BufferGeometry(); og.setAttribute('position', g.getAttribute('position')); og.setIndex(g.getIndex()); og.setAttribute('color', new T.BufferAttribute(new Float32Array(nx * ny * 4), 4));
    v.overlay = new T.Mesh(og, overlayMat); v.overlay.renderOrder = 4; v.overlay.visible = false; v.surface.add(v.overlay);
    // diorama skirt: the soil cut along the edge of the town
    const sp = [], base = -1.1, edge = (x, y) => [x - CX, heightAt(m, x, y), y - CZ];
    const ring = []; for (let i = 0; i < nx; i++) ring.push([-.5 + i / SUB, -.5]); for (let j = 1; j < ny; j++) ring.push([W - .5, -.5 + j / SUB]); for (let i = nx - 2; i >= 0; i--) ring.push([-.5 + i / SUB, H - .5]); for (let j = ny - 2; j > 0; j--) ring.push([-.5, -.5 + j / SUB]); ring.push(ring[0]);
    for (let k = 0; k < ring.length - 1; k++) { const p = edge(...ring[k]), q = edge(...ring[k + 1]); sp.push(...p, ...q, q[0], base, q[2], ...p, q[0], base, q[2], p[0], base, p[2]); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(sp), 3)); sg.computeVertexNormals();
    v.skirt = new T.Mesh(sg, skirtMat); v.skirt.material.side = T.DoubleSide; v.surface.add(v.skirt);
  }
  function buildFoundations(v) {
    const m = v.map; let k = 0;
    for (const b of m.blocks || []) { const z = m.elev[b.y * W + b.x] * U * VZ; dummy.position.set(b.x + (b.w - 1) / 2 - CX, z - .8 + .04, b.y + (b.d - 1) / 2 - CZ); dummy.scale.set(b.w - .1, 1.6, b.d - .1); dummy.updateMatrix(); v.found.setMatrixAt(k++, dummy.matrix); }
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
    const sim = v.sim;
    for (let i = 0; i < N; i++) {
      const k = sim.under[i], [c, top0, bottom] = UNDER[k] || UNDER.soil, x = i % W, y = (i / W) | 0, hn = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, rnd = hn - Math.floor(hn);
      const top = k === 'rock' ? top0 + rnd * .14 : k === 'soil' ? top0 + (rnd - .5) * .03 : top0;
      dummy.position.set(x - CX, (top + bottom) / 2, y - CZ); dummy.scale.set(1, top - bottom, 1); dummy.updateMatrix(); v.underCells.setMatrixAt(i, dummy.matrix);
      col.set(c); col.offsetHSL(0, 0, (rnd - .5) * (k === 'rock' ? .1 : .07)); v.underCells.setColorAt(i, col);
    }
    v.underCells.instanceMatrix.needsUpdate = true; v.underCells.instanceColor.needsUpdate = true; v.underKey = sim.under.join('');
    if (!v.footprintKey || v.footprintKey !== v.map._key) { // outlines of the buildings above, for orientation
      v.footprintKey = v.map._key; if (v.footprints) { v.under.remove(v.footprints); v.footprints.geometry.dispose(); }
      const pts = []; for (const b of v.map.blocks || []) { const x0 = b.x - .5 - CX, x1 = b.x + b.w - .5 - CX, z0 = b.y - .5 - CZ, z1 = b.y + b.d - .5 - CZ, yy = .16;
        pts.push(x0, yy, z0, x1, yy, z0, x1, yy, z0, x1, yy, z1, x1, yy, z1, x0, yy, z1, x0, yy, z1, x0, yy, z0); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      v.footprints = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#4a2f1c', transparent: true, opacity: .55, depthTest: false })); v.footprints.renderOrder = 6; v.under.add(v.footprints);
    }
  }
  function buildSigns(v) {
    for (const s of v.signs) { s.parent.remove(s); disposeSprite(s); } v.signs = [];
    for (const r of v.sim.restaurants) {
      const blk = r.block; if (!blk) continue; const z = v.map.elev[blk.y * W + blk.x] * U * VZ, cx = blk.x + (blk.w - 1) / 2 - CX, cz = blk.y + (blk.d - 1) / 2 - CZ;
      const s = sprite(512, 112, 3.6, .79); signText(s, '🍜 ' + r.name.toUpperCase(), '#ee9b32'); s.position.set(cx, z + (blk.height || 2) + (blk.kind === 'clock' ? 3.2 : blk.kind === 'church' ? 2.4 : 1.25), cz); v.signGroup.add(s); v.signs.push(s);
      const n = sprite(512, 112, 3.2, .7); signText(n, '🐀 NEST · ' + r.name.toUpperCase(), '#a8622a'); n.position.set(cx, .9, cz); v.nestSigns.add(n); v.signs.push(n);
    }
  }
  function buildModels(v) {
    for (const [, m] of v.models) { v.agents.remove(m.model, m.name, m.bubble); disposeSprite(m.name); disposeSprite(m.bubble); }
    v.models.clear(); let k = 0;
    for (const a of v.sim.agents) {
      const list = templates[a.type], model = list[k++ % list.length].clone(true); model.visible = true;
      model.traverse(o => { if (o.isSprite) o.visible = false; });
      model.scale.setScalar(a.type === 'robot' ? 1.35 : a.type === 'rat' ? .62 : .95);
      const name = sprite(512, 128, 1.9, .47), bubble = sprite(512, 128, 2.2, .55); v.agents.add(model, name, bubble);
      const mesh = { model, name, bubble, legs: [] };
      if (a.type === 'robot') { mesh.legs = model.children.filter(o => o.isGroup); const pi = bot.children.findIndex(o => o.isMesh && o.geometry?.parameters?.height === .22 && o.position.y === .86); mesh.parcel = model.children[pi]; }
      model.userData.agentId = a.id; v.models.set(a.id, mesh);
    }
  }
  let mapSerial = 0;
  function simOptions() { const s = +$('labOrderSeed').value || 7; return { continuous:true, orderSeed: s, agentSeed: s + 4, learning: $('labLearning').checked }; }
  function loadVisual(v, map, {archive=true}={}) {
    if(v.key==='S')comparison.beforeLoad(v,archive);
    v.map = L.cloneMap(map); v.map._key = ++mapSerial; v.sim = new L.LabSim(v.map, simOptions()); v.acc = 0;
    buildTerrain(v); buildFoundations(v); buildSlopes(v); buildUnder(v); buildSigns(v); buildModels(v);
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
      if (v.holes.has(k)) continue; const g = new T.Group(), top = heightAt(v.map, o.h.x, o.h.y), parts = [g];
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
    if (!s) { s = sprite(256, 160, 1.9, 1.19); v.signGroup.add(s); v.badges.set(o.id, s); const blk = o.house.block; s.position.set(blk.x + (blk.w - 1) / 2 - CX, v.map.elev[blk.y * W + blk.x] * U * VZ + (blk.height || 2) + (blk.kind === 'clock' ? 3.4 : 1.35), blk.y + (blk.d - 1) / 2 - CZ); }
    const left = Math.max(0, o.deadline - v.sim.time), f = left / R.order.patience, text = o.id + '|' + Math.ceil(left) + '|' + o.status;
    if (s.userData.text === text) return; s.userData.text = text;
    const c = s.userData.canvas, ctx = c.getContext('2d'); ctx.clearRect(0, 0, 256, 160);
    ctx.fillStyle = '#fffdf8f0'; ctx.beginPath(); ctx.roundRect(6, 6, 244, 148, 30); ctx.fill();
    ctx.lineWidth = 12; ctx.strokeStyle = '#ebe4d6'; ctx.beginPath(); ctx.arc(70, 80, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = f < .25 ? '#e2573b' : '#f0a020'; ctx.beginPath(); ctx.arc(70, 80, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.stroke();
    ctx.fillStyle = '#1f3a63'; ctx.font = '700 34px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(Math.ceil(left), 70, 82);
    ctx.textAlign = 'left'; ctx.font = '700 30px system-ui'; ctx.fillText(o.id, 128, 58); ctx.font = '500 24px system-ui'; ctx.fillStyle = '#5b6f8a';
    ctx.fillText(o.status === 'carrying' ? '🛵 on way' : o.status === 'assigned' ? '🍜 pickup' : '⏳ waiting', 128, 104);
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
      const base=new T.Color(UNDER[v.sim.under[i]]?.[0]||'#c99e6b');const [r,g,b,a]=UI.heatColor(v.sim,v.map,app.layer,i,maxE);
      if(a)base.lerp(new T.Color(r,g,b),a);v.underCells.setColorAt(i,base);
    }if(v.underCells.instanceColor)v.underCells.instanceColor.needsUpdate=true;
  }
  function drawHeatmaps(){
    const v=app.tab==='build'?V.E:V.S;if(!v.map||!v.sim)return;
    if(app.tab==='build'){$('labName').textContent=v.map.name;$('labLin').textContent=(v.map.lineage||[]).join(' → ')}
    const maxE=Math.max(1,...v.map.elev.filter((e,i)=>['road','grass'].includes(v.map.surface[i])));
    for(const [id,layer,type] of [['labRobotHeat','robotMap','robot'],['labRatHeat','ratMap','rat'],['labElevationHeat','elev',null]]){
      const canvas=$(id),ctx=canvas.getContext('2d'),cw=canvas.width/W,ch=canvas.height/H;ctx.clearRect(0,0,canvas.width,canvas.height);
      for(let i=0;i<N;i++){
        const ground=v.map.surface[i];ctx.fillStyle=ground==='water'?'#b6ccdf':ground==='house'||ground==='restaurant'?'#bfc9d7':'#e9eef4';ctx.fillRect(i%W*cw,Math.floor(i/W)*ch,cw,ch);
        const [r,g,b,a]=UI.heatColor(v.sim,v.map,layer,i,maxE);if(a){ctx.fillStyle=`rgba(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)},${a})`;ctx.fillRect(i%W*cw,Math.floor(i/W)*ch,cw,ch)}
      }
      if(type)for(const agent of v.sim.agents.filter(a=>a.type===type)){const p=v.sim.pos(agent);ctx.beginPath();ctx.arc((p.x+.5)*cw,(p.y+.5)*ch,2.5,0,Math.PI*2);ctx.fillStyle=type==='robot'?'#224f92':'#745088';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke()}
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
    if (s === 'stairs' || s === 'bridge') return oldTerrain.elevation({ x: p.x, y: p.y }) ?? 0;
    return Math.max(heightAt(v.map, p.x, p.y), -.05);
  }
  function placeAgents(v, pane, now) {
    const sim = v.sim;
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
      const sel = a.id === app.selected;
      m.name.visible = show && (a.type === 'robot' || sel);
      if (m.name.visible) tagText(m.name, a.type === 'robot' ? a.id + (a.carrying ? ' · 🍱 ' + a.order?.id : a.order ? ' · → ' + a.order.id : '') : a.id, tagColors[a.type]);
      m.name.position.set(p.x - CX, y + (a.type === 'robot' ? 1.75 : a.type === 'rat' ? .95 : 1.65), p.y - CZ);
      m.bubble.visible = show && a.iconUntil > sim.time && !!a.icon;
      if (m.bubble.visible) { tagText(m.bubble, a.icon, a.type === 'robot' ? '#c0466b' : a.type === 'rat' ? '#9a5a22' : '#2b7d70'); m.bubble.position.set(p.x - CX, m.name.position.y + (m.name.visible ? .6 : 0), p.y - CZ); }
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
    $('mDug').textContent=m.holesDug;$('mThefts').textContent=m.thefts;$('mShoos').textContent=m.shoos;$('mPlugged').textContent=m.holesPlugged;
    const act = v.sim.orders.filter(o => ACTIVE[o.status]).sort((a, b) => a.deadline - b.deadline).slice(0, 6);
    $('labOrders').innerHTML = act.map(o => { const left = Math.max(0, o.deadline - v.sim.time), f = left / R.order.patience;
      return '<div class="lab-order' + (f < .25 ? ' low' : '') + '"><span>' + o.id + ' · ' + o.house.name + ' · ' + (o.status === 'waiting' ? 'waiting' + (o.unreachable ? ' ⚠ unreachable' : '') : o.robot + (o.status === 'carrying' ? ' delivering' : ' to pickup')) + '</span><span class="b"><i style="width:' + Math.round(f * 100) + '%"></i></span><span class="t">' + Math.ceil(left) + 's</span></div>'; }).join('') || '<span style="color:#6a7a90">No active orders.</span>';
    const under = v.sim.rats.filter(r => r.layer === 'under').length;
    $('labFoot').textContent = 't = ' + Math.floor(m.time) + ' s · finished ' + m.finished + '/' + m.total + ' · rats ' + under + ' underground / ' + (v.sim.rats.length - under) + ' above · shoos ' + m.shoos + (m.done ? ' · ✅ round over' : '');
    comparison.update();drawHeatmaps();
  }
  function loadTown(map,options={}) { if(app.tab==='build')setTab('sim'); loadVisual(V.S, map,options); app.running = false; app.selected = null; app.cell = null; control(); refreshSim(true); }
  $('labGen').onclick = () => loadTown(L.generateMap(+$('labSeed').value || 0));
  $('labRand').onclick = () => { $('labSeed').value = 1 + Math.floor(Math.random() * 99999); $('labGen').onclick(); };
  $('labOrig').onclick = () => loadTown(L.townMap());
  $('labEdit').onclick = () => { if(app.tab==='build'){setTab('sim');return}loadVisual(V.E,V.S.map);setTab('build'); };
  for (const id of ['labOrderSeed', 'labLearning']) $(id).onchange = () => loadTown(V.S.map);

  function setTab(t) {
    app.tab = t; for (const b of panel.querySelectorAll('.lab-tabs button')) b.setAttribute('aria-selected', b.dataset.tab === (t==='build'?'sim':t));
    for (const s of panel.querySelectorAll('[data-pane]')) s.hidden = s.dataset.pane !== (t==='build'?'sim':t);
    if (t === 'build') { app.running = false; control(); buildCheck(); }
    if (t === 'compare') comparison.render();panel.querySelector('h3').textContent=t==='compare'?'Compare environments':'Memory maps';
    app.selected = null; app.cell = null;document.body.classList.toggle('lab-editing',t==='build');$('labEdit').textContent=t==='build'?'Exit editing':'Edit in 3D';drawHeatmaps();
  }
  panel.querySelectorAll('.lab-tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  function setView(v){app.view=v==='under'?'under':'surface';for(const b of mapControls.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',String(b.dataset.v===app.view));}
  mapControls.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>setView(b.dataset.v));
  $('labLayer').onchange=()=>{app.layer=$('labLayer').value;for(const v of Object.values(V)){v.overlayLayer=null;syncOverlay(v)}};

  /* ================= header controls ================= */
  function speed() { return $('speed').value === '160' ? 15 : $('speed').value === '1200' ? 1 : 4; }
  function control() {
    if (!app.enabled) return;
    $('play').textContent = app.running ? 'Pause' : 'Start';
    const m = V.S.sim.summary();
    $('gameHud').textContent='';
    $('gameGoal').textContent = 'Bluehaven · ' + V.S.map.name + ' · t = ' + Math.floor(m.time) + ' s';
  }
  $('play').onclick = () => { if (app.tab === 'build') setTab('sim'); if (V.S.sim.done) loadVisual(V.S, V.S.map); app.running = !app.running; control(); };
  $('reset').onclick = () => { loadTown(V.S.map,{archive:false}); };
  $('speed').onchange = null;
  $('labCollapse').onclick = () => { const c = panel.classList.toggle('collapsed');document.body.classList.toggle('lab-mem-collapsed',c);$('labCollapse').textContent = c ? '‹ Lab' : 'Hide ›';$('labCollapse').setAttribute('aria-expanded',String(!c)); };

  /* ================= Build ================= */
  const TOOLS = { t: [['raise', 'Raise +0.5 m'], ['lower', 'Lower −0.5 m'], ['smooth', 'Smooth'], ['zero', 'Level to 0 m']], g: [['lawn', 'Lawn'], ['pave', 'Pave'], ['rock', 'Rock (under)'], ['soil', 'Soil (under)']], b: [['restaurant', 'Make restaurant'], ['house', 'Make house']] };
  let tool = 'raise';
  for (const [g, list] of Object.entries(TOOLS)) buildPanel.querySelector('[data-group="' + g + '"]').innerHTML = list.map(([k, n]) => '<button data-tool="' + k + '" aria-pressed="' + (k === tool) + '">' + n + '</button>').join('');
  buildPanel.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { if(app.tab!=='build')$('labEdit').onclick();tool = b.dataset.tool; buildPanel.querySelectorAll('[data-tool]').forEach(o => o.setAttribute('aria-pressed', o === b)); });
  function paint(cx, cy) {
    const m = L.cloneMap(V.E.map), r = tool === 'restaurant' || tool === 'house' ? 0 : +$('bBrush').value, done = new Set();
    const blockAt = (x, y) => m.blocks?.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.d);
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x, s = m.surface[i], blk = blockAt(x, y);
      if (tool === 'restaurant' || tool === 'house') { if (blk) { blk.role = tool; L.paintBlocks(m); L.protectNests(m); } continue; }
      if (tool === 'rock' || tool === 'soil') { if (m.under[i] !== 'water') m.under[i] = tool; continue; }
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
    if (m.lineage[m.lineage.length - 1] !== 'hand-built edits') m.lineage.push('hand-built edits'); if (!/ · edited$/.test(m.name)) m.name += ' · edited';
    loadVisual(V.E, m); buildCheck();
  }
  function buildCheck() {
    const s = V.E.sim, out = [];
    if (!L.walkConnected(V.E.map)) out.push('<div class="lab-warn">Streets are not all connected.</div>');
    if (!s.restaurants.length) out.push('<div class="lab-warn">Needs at least one restaurant.</div>');
    if (s.restaurants.length) { const reach = new Set([s.restaurants[0].door]), q = [s.restaurants[0].door];
      while (q.length) { const i = q.pop(); for (const j of s.neighbors(i)) if (!reach.has(j) && Number.isFinite(s.surfaceCost('robot', i, j, 1))) { reach.add(j); q.push(j); } }
      const bad = s.houses.filter(h => !reach.has(h.door)).length;
      out.push(bad ? '<div class="lab-warn">' + bad + ' house(s) unreachable for robots (slope).</div>' : '<div class="lab-ok">Every house is reachable for robots.</div>'); }
    out.push('<p>' + V.E.map.name + ' · ' + s.houses.length + ' houses · ' + s.restaurants.length + ' restaurants · ' + s.rats.length + ' rats · highest ground ' + Math.max(...V.E.map.elev.filter((e, i) => V.E.map.surface[i] === 'road' || V.E.map.surface[i] === 'grass')).toFixed(1) + ' m</p>');
    $('bCheck').innerHTML = out.join('');
  }
  $('bOriginal').onclick = () => { setTab('build');loadVisual(V.E, L.townMap()); buildCheck(); };
  $('bGen').onclick = () => { setTab('build');loadVisual(V.E, L.generateMap(+$('bSeed').value || 1, { relief: +$('bRelief').value, restaurants: +$('bRest').value })); buildCheck(); };
  $('bRand').onclick = () => { $('bSeed').value = 1 + Math.floor(Math.random() * 99999); $('bGen').onclick(); };
  $('bExport').onclick = () => { const m = { ...V.E.map }; delete m._key; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/json' })); a.download = 'bluehaven-' + m.name.replace(/[^\w-]+/g, '_') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('bImport').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const m = JSON.parse(await f.text()); if (m.w !== W || m.h !== H || m.surface?.length !== N || m.elev?.length !== N || m.under?.length !== N) throw new Error('expected a ' + W + ' × ' + H + ' Bluehaven map'); m.lineage = m.lineage || ['imported']; setTab('build');loadVisual(V.E, m); buildCheck(); } catch (err) { $('bCheck').innerHTML = '<div class="lab-warn">Import failed: ' + err.message + '</div>'; } e.target.value = ''; };
  $('bEval').onclick = () => { $('bEvalOut').textContent = 'Evaluating…'; setTimeout(() => { const m = L.evaluate(V.E.map, { learning: $('labLearning').checked }); $('bEvalOut').innerHTML = '2 order sets · success <b>' + pct(m.successRate) + '</b> · avg delivery <b>' + secs(m.avgTime) + '</b> · stolen ' + m.stolen + ' · late ' + m.timeout + ' · holes dug ' + m.holesDug; }, 30); };
  $('bRun').onclick = () => { loadTown(V.E.map); setTab('sim'); };

  /* ================= Saved environment comparisons (no background simulations) ================= */
  let storage=null;try{storage=window.localStorage}catch{}
  const history=new UI.ComparisonHistory({storage});let runSerial=0;
  const comparison={
    current:null,wantCapture:false,lastRender:'',
    begin(v){
      const map=L.cloneMap(v.map);delete map._key;
      this.current={id:Date.now()+'-'+(++runSerial),map,options:{orderSeed:v.sim.orderSeed,agentSeed:v.sim.agentSeed,learning:v.sim.learning},preview:null,elapsed:0,progress:0,metrics:v.sim.summary(),benchmark:null};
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
        app.layer='surface';pass(v,'surface',lastNow);renderer.setViewport(0,0,width,height);renderer.setScissor(0,0,width,height);renderer.setScissorTest(true);renderer.render(scene,camera);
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
      renderComparisonCard('best',best);renderComparisonCard('previous',previous);
      $('compareNote').textContent=best&&previous&&best.id===previous.id?'Both cards show the same environment: the previous environment is also the best so far.':previous&&UI.comparisonConfig(previous.options)!==UI.comparisonConfig(options)?'The previous environment used different order or learning settings; its score is for reference only.':'Best scores compare the first 20 resolved orders using the same order seed and learning settings.';
    },
  };
  function renderComparisonCard(slot,record){
    const el=$('compare-'+slot);el.querySelector('button').disabled=!record;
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

  /* ================= start ================= */
  loadVisual(V.S, L.generateMap(12)); loadVisual(V.E, L.townMap());
  app.enabled=true;app.running=false;labRoot.visible=true;sim.pause();
  document.body.classList.add('agents-mode','lab-mode');
  [...$('speed').options].forEach((option,index)=>option.textContent=['Normal 4×','Fast 15×','Slow 1×'][index]);
  setTab('sim');setView('surface');$('labLayer').onchange();control();refreshSim(true);

  let slowAt = 0, uiAt = 0;
  function panes(){return [{v:app.tab==='build'?V.E:V.S,pane:app.view}]}
  function chosenAgent() {
    const v = app.tab === 'build' ? V.E : V.S, a = app.selected && v.sim.agents.find(x => x.id === app.selected);
    if (a) { const p = v.sim.pos(a); return { x: p.x, y: p.y }; } const d = v.sim.robots[0]; return d ? { x: d.x, y: d.y } : { x: CX, y: CZ };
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
        select.innerHTML=agents.map(a=>`<option value="${a.id}">${a.id}</option>`).join('');select.dataset.agents=agents.map(a=>a.id).join(',');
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
  const hiddenInUnder = () => [...buildings, ...liftables];
  function pass(v, pane, now) {
    for (const k of ['S', 'E']) { V[k].surface.visible = V[k] === v && pane === 'surface'; V[k].under.visible = V[k] === v && pane === 'under'; V[k].agents.visible = V[k] === v; }
    if (v.overlayLayer !== app.layer) { v.overlayLayer = app.layer; syncOverlay(v); }
    applyTown(v.map); bridgeGroup.visible = canal.visible = pane === 'surface';
    placeAgents(v, pane, now);
    showDistances(v,pane,now);
    const a = app.selected && app.selPane === pane && v.sim.agents.find(x => x.id === app.selected);
    selRing.visible = !!a && v.models.get(a.id)?.model.visible; if (selRing.visible) selRing.position.copy(v.models.get(a.id).model.position).add(tmpV.set(0, .06, 0));
    const c = app.cell && app.cell.pane === pane; cellMark.visible = !!c;
    if (c) cellMark.position.set(app.cell.x - CX, (pane === 'surface' ? heightAt(v.map, app.cell.x, app.cell.y) : underTop(v.sim, app.cell.y * W + app.cell.x)) + .07, app.cell.y - CZ);
    if (pane === 'under') for (const o of hiddenInUnder()) { o.userData.pv = o.visible; o.visible = false; }
  }
  function unpass(pane) { if (pane === 'under') for (const o of hiddenInUnder()) o.visible = o.userData.pv; }
  let lastNow = 0;
  return {
    active: () => app.enabled, selected: chosenAgent, engine: null, encounterView: () => null,
    frame(now, dt) {
      lastNow = now;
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
      const [{v,pane}]=panes();comparison.renderer=renderer;comparison.scene=scene;if(v.key==='S')comparison.capture(renderer,scene);pass(v,pane,lastNow);renderer.render(scene,camera);unpass(pane);
    },
    hide() { labRoot.visible = false; applyTown(null); },
    pick(ray, ev) {
      const list = panes(); let { v, pane } = list[0];
      pass(v, pane, lastNow); labRoot.updateMatrixWorld(true);
      let cell = null;
      try {
        if (app.tab !== 'build') {
          const hits = ray.intersectObjects([...v.models.values()].map(m => m.model).filter(m => m.visible), true);
          if (hits.length) { let o = hits[0].object; while (o && !o.userData.agentId) o = o.parent; if (o) { app.selected = o.userData.agentId; app.selPane = pane; app.cell = null; return true; } }
        }
        const target = pane === 'surface' ? v.terrain : v.underCells, hit = ray.intersectObject(target, false)[0]; if (!hit) return false;
        cell = pane === 'surface' ? { x: Math.max(0, Math.min(W - 1, Math.round(hit.point.x + CX))), y: Math.max(0, Math.min(H - 1, Math.round(hit.point.z + CZ))) } : { x: hit.instanceId % W, y: (hit.instanceId / W) | 0 };
      } finally { unpass(pane); }
      if (app.tab === 'build') { paint(cell.x, cell.y); return true; }
      app.selected = null; app.cell = { ...cell, pane }; return true;
    },
  };
};
})();
