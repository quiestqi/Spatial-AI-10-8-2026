/* Bluehaven Environment Lab · visual skin.
   1. Glass UI and type (CSS + wordmark).
   2. The town's edge dissolving into a line drawing of the streets, blocks and river beyond it.
   3. Data graphics: the order orbit, the rats-vs-people tug bars, halftone/contour memory maps and the compare glyphs.
   Pure presentation: nothing here changes the simulation. */
(function (root) {
'use strict';
const INK = '#1d3f7a', INK2 = '#4a6aa6', MUTED = '#7b8cab', BLUE = '#3f73c9', RAT = '#9a5fb4', LATE = '#e29a3a', GREEN = '#3e9c7c';
const pct = v => v == null ? '—' : Math.round(v * 100) + '%';
const NS = 'http://www.w3.org/2000/svg';

/* ============================== 1. glass UI ============================== */
function installFonts() {
  if (document.getElementById('labSkinFonts')) return;
  for (const href of ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']) { const l = document.createElement('link'); l.rel = 'preconnect'; l.href = href; if (href.includes('gstatic')) l.crossOrigin = ''; document.head.appendChild(l); }
  const link = document.createElement('link'); link.id = 'labSkinFonts'; link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Unbounded:wght@300;500;700;900&family=Space+Grotesk:wght@400;500;600&family=JetBrains+Mono:wght@400;600&display=swap';
  document.head.appendChild(link);
}
const CSS = `
body.lab-mode{--ink:${INK};--ink2:${INK2};--muted:${MUTED};--glass:linear-gradient(158deg,rgba(255,255,255,.62),rgba(226,236,252,.34) 55%,rgba(214,228,250,.42));
  --edge:rgba(255,255,255,.85);--hair:rgba(63,105,180,.16);--display:'Unbounded','Arial Black',system-ui,sans-serif;--text:'Space Grotesk',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace;
  background:linear-gradient(180deg,#e9f1fc,#f5f9fe 55%,#fbfdff);font-family:var(--text);color:var(--ink)}
body.lab-mode *{font-family:inherit}
@media(min-width:761px){
  body.lab-mode #map{top:0!important;left:0!important;width:100vw!important;height:100dvh!important;border:0!important;border-radius:0!important;background:transparent}
  body.lab-mode .lab-map-controls{left:calc(var(--lab-left) + 14px);top:96px}
  body.lab-mode .lab-toasts{left:calc(var(--lab-left) + 18px)!important;right:auto!important;top:auto!important;bottom:22px;display:flex!important;flex-direction:column-reverse;gap:4px!important;max-width:260px!important}
}
body.lab-mode header .controls,.lab-panel,.lab-performance,.lab-map-controls,.lab-toast,body.lab-mode .game-top button,.lab-skin-logo{
  background:var(--glass)!important;-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);
  border:1px solid var(--edge)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.95),0 0 0 1px var(--hair),0 22px 44px -22px rgba(28,62,128,.42)!important;color:var(--ink)}
.lab-panel,.lab-performance{border-radius:22px!important}
.lab-right-rail>.lab-performance{position:relative}
/* curtain-wall mullions: the same vertical rhythm as the glass towers */
.lab-panel::before,.lab-performance::before{content:"";position:absolute;inset:0 0 auto 0;height:44px;border-radius:22px 22px 0 0;pointer-events:none;
  background:repeating-linear-gradient(90deg,rgba(255,255,255,0) 0 13px,rgba(255,255,255,.55) 13px 14px),linear-gradient(180deg,rgba(176,200,240,.22),rgba(176,200,240,0));
  -webkit-mask:linear-gradient(180deg,#000,transparent);mask:linear-gradient(180deg,#000,transparent)}
.lab-panel>*:not(.lab-order-popover),.lab-performance>*{position:relative}
.lab-panel h3{font-family:var(--display)!important;font-weight:700;font-size:17px!important;letter-spacing:-.02em;color:var(--ink);text-transform:lowercase}
.lab-panel h3::after{content:"";display:inline-block;width:7px;height:7px;margin-left:6px;border-radius:2px;background:${BLUE};transform:rotate(45deg) translateY(-2px);opacity:.75}
.lab-panel h4,.lab-heat-card h4,.compare-card h4{font-family:var(--display)!important;font-weight:500!important;font-size:11px!important;letter-spacing:.02em;text-transform:lowercase;color:var(--ink2)!important}
.lab-kicker,.lab-heat-card h4 small,.lab-performance summary,.compare-state,.compare-meta,.lab-panel .lab-row label,.lab-map-controls label{font-family:var(--mono)!important;letter-spacing:.12em;text-transform:uppercase;font-size:9px!important;color:var(--muted)!important}
.lab-panel .lab-row label{letter-spacing:.06em}
.lab-panel p,.compare-live,.lab-panel .compare-detail{color:#5d6f8f}
.lab-panel button,.lab-panel select,.lab-panel input,body.lab-mode header button,body.lab-mode header select,.lab-map-controls select,body.lab-mode .game-top button{
  border-radius:999px!important;border:1px solid rgba(255,255,255,.9)!important;background:rgba(255,255,255,.5)!important;color:var(--ink)!important;box-shadow:0 0 0 1px var(--hair)!important;transition:background .15s,transform .15s}
.lab-panel input,.lab-panel select,.lab-map-controls select{border-radius:12px!important;font-family:var(--mono)!important;font-size:11px!important}
.lab-panel button:hover,body.lab-mode header button:hover,body.lab-mode .game-top button:hover{background:rgba(255,255,255,.85)!important;transform:translateY(-1px)}
body.lab-mode header #play,.lab-panel .primary-btn,.lab-map-controls .seg button[aria-pressed=true],.lab-tabs button[aria-selected=true],.lab-build .lab-tools button[aria-pressed=true],.lab-model-cards button[aria-pressed=true]{
  background:linear-gradient(160deg,#2b5bab,${INK})!important;color:#fff!important;border-color:rgba(255,255,255,.4)!important;box-shadow:0 6px 16px -8px rgba(29,63,122,.8)!important}
.lab-tabs,.lab-map-controls .seg{background:rgba(255,255,255,.35)!important;border-radius:999px!important;box-shadow:inset 0 0 0 1px var(--hair)}
.lab-tabs button,.lab-map-controls .seg button{border-radius:999px!important;font-family:var(--display)!important;font-weight:500;font-size:10px!important;letter-spacing:.02em;box-shadow:none!important;background:transparent!important;border:0!important}
.lab-heat-card,.compare-card{background:rgba(255,255,255,.34)!important;border:1px solid rgba(255,255,255,.75)!important;border-radius:16px!important;box-shadow:0 0 0 1px var(--hair)}
.lab-heat-card canvas{image-rendering:auto!important;background:transparent!important}
.lab-panel .lab-model-cards button{border-radius:16px!important}.lab-panel .lab-count-row button{padding:3px!important}
.lab-model-cards canvas{background:rgba(232,240,252,.6)!important;border-radius:10px!important}
.lab-toast{border-radius:999px!important;border-left:0!important;font-size:10.5px!important;line-height:1.3!important;padding:4px 10px 4px 20px!important;position:relative;
  box-shadow:0 0 0 1px var(--hair)!important;background:rgba(255,255,255,.62)!important;color:#5d6f8f!important;max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;animation:skin-chip 2s ease forwards!important}
.lab-toast:nth-child(n+4){display:none}
@keyframes skin-chip{0%{opacity:0;transform:translateY(4px)}12%{opacity:1;transform:none}80%{opacity:1}100%{opacity:.25}}
.lab-toast::before{content:"";position:absolute;left:8px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:${INK2};box-shadow:0 0 0 3px rgba(74,106,166,.18)}
.lab-toast[data-type=theft]::before{background:${RAT}}.lab-toast[data-type=timeout]::before{background:${LATE}}.lab-toast[data-type=delivery]::before{background:${GREEN}}.lab-toast[data-type=dig]::before{background:#8a5a2b}
.compare-score{font-family:var(--display)!important;font-weight:300!important;font-size:30px!important;color:var(--ink)!important;letter-spacing:-.03em}
.compare-preview{border-radius:12px!important}
.compare-glyph{display:flex;gap:10px;align-items:center;margin:8px 0 2px}.compare-glyph svg{flex:none}
.compare-glyph dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:2px 8px;font:10px var(--mono);color:var(--muted)}.compare-glyph dd{margin:0;color:var(--ink);font-weight:600}
/* wordmark */
.lab-skin-logo{position:fixed;z-index:17;left:16px;top:16px;height:50px;display:flex;align-items:center;gap:10px;padding:0 16px 0 10px;border-radius:999px;pointer-events:none}
.lab-skin-logo b{font-family:var(--display);font-weight:900;font-size:17px;letter-spacing:-.04em;line-height:1;color:var(--ink)}
.lab-skin-logo b i{font-style:normal;font-weight:300;-webkit-text-stroke:1px var(--ink);color:transparent;letter-spacing:-.02em}
.lab-skin-logo small{display:block;font-family:var(--mono);font-size:8.5px;letter-spacing:.32em;text-transform:uppercase;color:var(--muted);margin-top:4px}
@media(min-width:761px){body.lab-mode header{left:228px!important}}
/* performance: orbit + tug bars */
.lab-performance{padding:12px 14px 12px!important}
.perf-grid{display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:center}
.perf-orbit{width:150px;height:150px;display:block;overflow:visible}
.perf-big{font-family:var(--display);font-weight:300;font-size:34px;letter-spacing:-.05em;line-height:1;color:var(--ink)}
.perf-big+small,.perf-sub small,.tug small{font:9px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.perf-sub{display:flex;align-items:baseline;gap:6px;margin:8px 0 10px}.perf-sub strong{font-family:var(--display);font-weight:500;font-size:15px}
.perf-legend{display:grid;grid-template-columns:repeat(3,auto);justify-content:start;gap:4px 12px;font:10px var(--mono);color:var(--muted)}
.perf-legend span{display:flex;align-items:center;gap:5px}.perf-legend strong{color:var(--ink);font-weight:600;font-size:11px}
.perf-legend i{width:12px;height:3px;border-radius:2px;display:inline-block}
.tug{margin-top:10px;display:grid;gap:7px}
.tug-row{display:grid;grid-template-columns:34px 1fr 34px;align-items:center;gap:6px;font:11px var(--mono)}
.tug-row strong{font-family:var(--display);font-weight:500;font-size:13px;color:var(--ink)}.tug-row strong:last-child{text-align:right}
.tug-track{position:relative;height:14px}
.tug-track::before{content:"";position:absolute;left:0;right:0;top:6px;height:2px;background:repeating-linear-gradient(90deg,rgba(63,105,180,.25) 0 3px,transparent 3px 6px)}
.tug-track .l,.tug-track .r{position:absolute;top:3px;height:8px;border-radius:8px;transition:width .4s}
.tug-track .l{right:50%;background:linear-gradient(270deg,${RAT},rgba(154,95,180,.25))}.tug-track .r{left:50%;background:linear-gradient(90deg,${GREEN},rgba(62,156,124,.25))}
.tug-track .knot{position:absolute;top:-1px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px var(--hair),0 3px 8px -3px rgba(28,62,128,.6);transition:left .4s}
.tug-row em{grid-column:1/-1;display:flex;justify-content:space-between;font-style:normal;font:8.5px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-top:-3px}
.lab-performance .lab-metric-row{display:none!important}
.town-card{margin:-2px 0 10px;padding:12px;border-radius:16px;background:linear-gradient(150deg,rgba(255,255,255,.7),rgba(206,222,248,.45));box-shadow:0 0 0 1px var(--hair)}
.town-card .tc-name{font-family:var(--display);font-weight:700;font-size:15px;letter-spacing:-.03em;color:var(--ink)}
.town-card .tc-sub{font:9px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-top:2px}
.tc-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:10px}
.tc-chip{display:grid;justify-items:center;gap:2px;padding:6px 2px 5px;border-radius:12px;background:rgba(255,255,255,.55)}
.tc-chip svg{width:26px;height:22px}.tc-chip b{font-family:var(--display);font-weight:500;font-size:13px;color:var(--ink);line-height:1}
.tc-chip span{font:8px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.lab-build #labName,.lab-build #labLin{display:none}
.crowd{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:flex-end;gap:1px 2px;min-height:26px;padding:4px 6px 5px;margin:2px 0 6px;border-radius:12px;background:linear-gradient(180deg,rgba(255,255,255,0),rgba(206,222,248,.45));box-shadow:inset 0 -1px 0 rgba(63,105,180,.25)}
.crowd img{image-rendering:pixelated;height:22px;width:auto}.crowd[data-kind=rat] img{height:15px}
.crowd em{font:9px var(--mono);color:var(--muted);font-style:normal;margin-left:4px;align-self:center}
.crowd:empty::after{content:"none";font:9px var(--mono);color:var(--muted);align-self:center}
.lab-count-row{grid-template-columns:22px 1fr 28px 40px 28px!important}.lab-count-row>img{height:20px;image-rendering:pixelated;justify-self:center}
.lab-build .lab-tools button{display:flex!important;align-items:center;gap:6px;justify-content:flex-start;padding:6px 9px!important;text-align:left;font-size:10.5px!important;white-space:nowrap}
.lab-build .lab-tools button svg{flex:none;width:22px;height:18px}
.lab-build .lab-tools button[aria-pressed=true] svg *{stroke:#fff}
.lab-build input[type=checkbox]{appearance:none;-webkit-appearance:none;width:30px;height:17px;border-radius:999px!important;background:rgba(63,105,180,.2)!important;position:relative;padding:0!important;vertical-align:middle;cursor:pointer;transition:background .2s}
.lab-build input[type=checkbox]::after{content:"";position:absolute;left:2px;top:2px;width:13px;height:13px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .2s}
.lab-build input[type=checkbox]:checked{background:linear-gradient(160deg,#2b5bab,${INK})!important}.lab-build input[type=checkbox]:checked::after{left:15px}
@media(max-width:760px){.lab-skin-logo{display:none}.perf-grid{grid-template-columns:1fr;gap:4px}.perf-orbit{width:96px;height:96px;margin:auto}.perf-big{font-size:22px}.perf-legend{grid-template-columns:1fr}.tug-row em{display:none}}
`;
function installStyle(logoHtml) {
  installFonts();
  const style = document.createElement('style'); style.id = 'labSkinStyle'; style.textContent = CSS; document.head.appendChild(style);
  if (!document.querySelector('.lab-skin-logo')) {
    const logo = document.createElement('div'); logo.className = 'lab-skin-logo'; logo.setAttribute('aria-label', 'Bluehaven Environment Lab');
    logo.innerHTML = logoMark() + '<div><b>BLUE<i>haven</i></b><small>environment lab</small></div>'; document.body.appendChild(logo);
  }
}
function logoMark() { // three stacked glass slabs with a tunnel running underneath
  const slab = (y, o) => `<path d="M17 ${y} L31 ${y + 7} L17 ${y + 14} L3 ${y + 7} Z" fill="url(#lgG)" fill-opacity="${o}" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`;
  return `<svg width="34" height="38" viewBox="0 0 34 38" aria-hidden="true"><defs><linearGradient id="lgG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9e6fb"/><stop offset="1" stop-color="#5b86cf"/></linearGradient></defs>
    ${slab(16, .35)}${slab(9, .55)}${slab(2, .9)}<path d="M4 33 C10 37 14 29 19 33 S28 34 31 31" fill="none" stroke="${RAT}" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2 2.4"/></svg>`;
}

/* ============================== 2. dissolving edge ============================== */
const fadeLineMat = T => new T.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { halfSize: { value: new T.Vector2(16, 19) }, inner: { value: 0.5 }, outer: { value: 24.0 }, color: { value: new T.Color(INK2) } },
  vertexShader: 'attribute float strength; varying float vS; varying vec2 vP; void main(){ vS = strength; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec2 halfSize; uniform float inner; uniform float outer; uniform vec3 color; varying float vS; varying vec2 vP;'
    + 'void main(){ vec2 d = max(abs(vP) - halfSize, 0.0); float r = length(d); float f = 1.0 - smoothstep(inner, outer, r); float a = f * f * vS * 0.62; if (a < 0.01) discard; gl_FragColor = vec4(color, a); }',
});
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* The apron continues the terrain past its edge: heights ease down to the ground plane while colour and opacity fade out. */
function buildApron(T, terrainGeometry, opts) {
  const { W, H, SUB, CX, CZ, margin = 7, material } = opts;
  const tp = terrainGeometry.getAttribute('position').array, tc = terrainGeometry.getAttribute('color').array, tnx = W * SUB + 1;
  const M = margin * SUB, nx = tnx + 2 * M, ny = H * SUB + 1 + 2 * M, pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 4), fade = new Float32Array(nx * ny), idx = [];
  const ground = new T.Color('#f5f9fe');
  const smooth = t => t * t * (3 - 2 * t);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const ti = Math.max(0, Math.min(tnx - 1, i - M)), tj = Math.max(0, Math.min(H * SUB, j - M)), tk = tj * tnx + ti, k = j * nx + i;
    const dx = Math.max(0, Math.abs(i - M - (tnx - 1) / 2) - (tnx - 1) / 2) / SUB, dy = Math.max(0, Math.abs(j - M - H * SUB / 2) - H * SUB / 2) / SUB, d = Math.hypot(dx, dy);
    const x = -.5 + (i - M) / SUB, y = -.5 + (j - M) / SUB, fall = 1 - smooth(Math.min(1, d / 4.5));
    const n = Math.sin(x * 1.7 + y * .9) * Math.cos(y * 1.3 - x * .4) * .05 * Math.min(1, d / 2);
    pos[k * 3] = x - CX; pos[k * 3 + 1] = tp[tk * 3 + 1] * fall + n - .015 * (1 - fall); pos[k * 3 + 2] = y - CZ;
    const c = smooth(Math.min(1, d / 3.2)), a = 1 - smooth(Math.max(0, Math.min(1, (d - 1.2) / (margin - 1.2))));
    fade[k] = c;
    col[k * 4] = tc[tk * 3] + (ground.r - tc[tk * 3]) * c; col[k * 4 + 1] = tc[tk * 3 + 1] + (ground.g - tc[tk * 3 + 1]) * c; col[k * 4 + 2] = tc[tk * 3 + 2] + (ground.b - tc[tk * 3 + 2]) * c; col[k * 4 + 3] = a;
  }
  const outside = (i, j) => i <= M || i >= M + tnx - 1 || j <= M || j >= M + H * SUB;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (!(outside(i, j) && outside(i + 1, j) && outside(i, j + 1) && outside(i + 1, j + 1))) continue;
    if (i >= M && i < M + tnx - 1 && j >= M && j < M + H * SUB) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setAttribute('skinFade', new T.BufferAttribute(fade, 1)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new T.Mesh(g, material); mesh.receiveShadow = false; mesh.renderOrder = -1; return mesh;
}
function apronMaterial(T) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  m.onBeforeCompile = shader => { // mix the lit colour into the background colour as the ground fades: no grey haze
    shader.uniforms.skinBg = { value: new T.Color('#f5f9fe') };
    shader.vertexShader = 'attribute float skinFade;\nvarying float vSkinFade;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkinFade = skinFade;');
    shader.fragmentShader = 'uniform vec3 skinBg;\nvarying float vSkinFade;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, skinBg, smoothstep(0.0, 1.0, vSkinFade));\n#include <opaque_fragment>');
  };
  return m;
}
/* Line drawing beyond the edge: continued streets, ghost blocks as wireframes, plots, tree dots and the river's banks. */
function buildContext(T, map, opts) {
  const { W, H, CX, CZ } = opts, R = rng((map.seed ?? 7) * 977 + 13), group = new T.Group(); group.name = 'labContext';
  const pos = [], str = [], seg = (x1, y1, z1, x2, y2, z2, s) => { pos.push(x1 - CX, y1, z1 - CZ, x2 - CX, y2, z2 - CZ); str.push(s, s); };
  const x0 = -.5, x1 = W - .5, y0 = -.5, y1 = H - .5, reach = 22;
  // street grid that continues the town's rhythm outward
  const roadCols = [], roadRows = [];
  for (let x = 1; x < W - 1; x++) { if (map.surface[x] === 'road' && map.surface[x - 1] !== 'road') roadCols.push(x); }
  for (let y = 1; y < H - 1; y++) { if (map.surface[y * W] === 'road' && map.surface[(y - 1) * W] !== 'road') roadRows.push(y); }
  const cols = [...new Set([...roadCols, ...Array.from({ length: 12 }, (_, k) => -3 - k * (5 + Math.floor(R() * 3))), ...Array.from({ length: 12 }, (_, k) => W + 2 + k * (5 + Math.floor(R() * 3)))])];
  const rows = [...new Set([...roadRows, ...Array.from({ length: 12 }, (_, k) => -3 - k * (5 + Math.floor(R() * 3))), ...Array.from({ length: 12 }, (_, k) => H + 2 + k * (5 + Math.floor(R() * 3)))])];
  for (const c of cols) { const s = .55 + R() * .3; seg(c - .45, 0, y0 - reach, c - .45, 0, y1 + reach, s); seg(c + .45, 0, y0 - reach, c + .45, 0, y1 + reach, s * .6); }
  for (const r of rows) { const s = .55 + R() * .3; seg(x0 - reach, 0, r - .45, x1 + reach, 0, r - .45, s); seg(x0 - reach, 0, r + .45, x1 + reach, 0, r + .45, s * .6); }
  // ghost blocks between streets: wireframe volumes, flat plots and dotted trees
  const box = (cx, cz, w, d, h, s) => {
    const xs = [cx - w / 2, cx + w / 2], zs = [cz - d / 2, cz + d / 2];
    for (const y of [0, h]) { seg(xs[0], y, zs[0], xs[1], y, zs[0], s); seg(xs[1], y, zs[0], xs[1], y, zs[1], s); seg(xs[1], y, zs[1], xs[0], y, zs[1], s); seg(xs[0], y, zs[1], xs[0], y, zs[0], s); }
    if (h > 0) for (const x of xs) for (const z of zs) seg(x, 0, z, x, h, z, s * .8);
    if (h > 1.4 && R() < .5) for (let f = .55; f < h; f += .55) seg(xs[0], f, zs[1], xs[1], f, zs[1], s * .35); // floor lines on the facade
  };
  const sortedC = [...cols].sort((a, b) => a - b), sortedR = [...rows].sort((a, b) => a - b);
  for (let a = 0; a < sortedC.length - 1; a++) for (let b = 0; b < sortedR.length - 1; b++) {
    const bx0 = sortedC[a] + .9, bx1 = sortedC[a + 1] - .9, bz0 = sortedR[b] + .9, bz1 = sortedR[b + 1] - .9;
    if (bx1 - bx0 < 1.2 || bz1 - bz0 < 1.2) continue;
    const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
    if (cx > x0 - 1 && cx < x1 + 1 && cz > y0 - 1 && cz < y1 + 1) continue; // inside the town
    const dist = Math.hypot(Math.max(0, x0 - cx, cx - x1), Math.max(0, y0 - cz, cz - y1));
    if (dist > reach) continue;
    const roll = R();
    if (roll < .62) { // buildings: one or two volumes per block
      const n = R() < .4 ? 2 : 1, w = bx1 - bx0, d = bz1 - bz0;
      for (let k = 0; k < n; k++) { const ww = n === 2 ? w / 2 - .3 : w * (.6 + R() * .35), dd = d * (.55 + R() * .4), ox = n === 2 ? (k ? w / 4 : -w / 4) : (R() - .5) * (w - ww);
        box(cx + ox, cz + (R() - .5) * (d - dd), ww, dd, .7 + R() * R() * 4.2, .8); }
    } else if (roll < .82) { box(cx, cz, bx1 - bx0, bz1 - bz0, 0, .5); for (let t = 0; t < 4; t++) { const tx = bx0 + R() * (bx1 - bx0), tz = bz0 + R() * (bz1 - bz0); for (let q = 0; q < 6; q++) { const a1 = q / 6 * Math.PI * 2, a2 = (q + 1) / 6 * Math.PI * 2; seg(tx + Math.cos(a1) * .28, .02, tz + Math.sin(a1) * .28, tx + Math.cos(a2) * .28, .02, tz + Math.sin(a2) * .28, .7); } } }
    else box(cx, cz, (bx1 - bx0) * .9, (bz1 - bz0) * .9, 0, .35);
  }
  // the river keeps flowing past both ends of the town
  if (map.river && map.river.length === W) {
    const r = map.river, slopeL = r[1] - r[0], slopeR = r[W - 1] - r[W - 2];
    const course = x => x < 0 ? r[0] + slopeL * x + Math.sin(x * .21) * 1.6 * Math.min(1, -x / 8) : r[W - 1] + slopeR * (x - W + 1) + Math.sin((x - W) * .19) * 1.8 * Math.min(1, (x - W + 1) / 8);
    for (const side of [-1, 1]) for (const [from, to] of [[-reach, 0], [W - 1, W - 1 + reach]]) {
      let px = from, pz = course(from) + side * .6;
      for (let x = from + .5; x <= to; x += .5) { const z = course(x) + side * (.6 + Math.abs(x < 0 ? x : x - W) * .012); seg(px, -.1, pz, x, -.1, z, .9); px = x; pz = z; }
    }
    for (const [from, to] of [[-reach, 0], [W - 1, W - 1 + reach]]) for (let x = from; x < to; x += 1.6) seg(x, -.1, course(x) + (R() - .5) * .3, x + .5, -.1, course(x + .5), .35); // ripples
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('strength', new T.Float32BufferAttribute(str, 1));
  const mat = fadeLineMat(T); mat.uniforms.halfSize.value.set(W / 2, H / 2);
  const lines = new T.LineSegments(g, mat); lines.renderOrder = -2; lines.frustumCulled = false; group.add(lines);
  group.userData.dispose = () => { g.dispose(); mat.dispose(); };
  return group;
}

/* ============================== 3. data graphics ============================== */
function el(tag, attrs = {}, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
const PERF_HTML = `<div class="lab-performance-heading"><span class="lab-kicker">performance · order orbit</span><details><summary>Orders &amp; status</summary><div class="lab-order-popover"><div id="labOrders" class="lab-orders"></div><p id="labFoot"></p></div></details></div>
  <div class="perf-grid">
    <svg class="perf-orbit" id="perfOrbit" viewBox="-70 -70 140 140" role="img" aria-label="Order orbit: each petal is a finished order, dots are open orders counting down"></svg>
    <div>
      <div class="perf-big" id="mSr">—</div><small>delivery success</small>
      <div class="perf-sub"><strong id="mAv">—</strong><small>avg delivery</small></div>
      <div class="perf-legend"><span><i style="background:${BLUE}"></i><strong id="mDelivered">0</strong>done</span><span><i style="background:${RAT}"></i><strong id="mStolen">0</strong>stolen</span><span><i style="background:${LATE}"></i><strong id="mTimeout">0</strong>late</span></div>
    </div>
  </div>
  <div class="tug" aria-label="Rats against pedestrians">
    <div class="tug-row" id="tugHoles"><strong id="mDug">0</strong><div class="tug-track"><span class="l"></span><span class="r"></span><span class="knot"></span></div><strong id="mPlugged">0</strong><em><span>🐀 holes dug</span><span>holes filled 🚶</span></em></div>
    <div class="tug-row" id="tugMeals"><strong id="mThefts">0</strong><div class="tug-track"><span class="l"></span><span class="r"></span><span class="knot"></span></div><strong id="mShoos">0</strong><em><span>🐀 meals stolen</span><span>rats shooed 🚶</span></em></div>
  </div>`;
const logs = new WeakMap();
function orderLog(sim) {
  let log = logs.get(sim); if (!log) { log = { seen: new Set(), list: [] }; logs.set(sim, log); }
  for (const o of sim.orders) if ((o.status === 'delivered' || o.status === 'stolen' || o.status === 'timeout') && !log.seen.has(o.id)) {
    log.seen.add(o.id); log.list.push({ status: o.status, t: o.doneAt - o.createdAt });
  }
  if (log.list.length > 200) log.list.splice(0, log.list.length - 200);
  return log.list;
}
/* Order orbit: up to 40 finished orders as petals around a dial (newest at 12 o'clock, older ones fade clockwise).
   A delivered petal's length is its delivery time. Inside, every open order is a dot riding its own countdown. */
function drawOrbit(svg, sim, patience) {
  const list = orderLog(sim).slice(-40).reverse(), m = sim.summary();
  svg.textContent = '';
  const defs = el('defs', {}, svg), grad = el('radialGradient', { id: 'orbG' }, defs);
  el('stop', { offset: '0', 'stop-color': '#ffffff', 'stop-opacity': '.9' }, grad); el('stop', { offset: '1', 'stop-color': '#dbe6f8', 'stop-opacity': '.2' }, grad);
  el('circle', { r: 64, fill: 'none', stroke: 'rgba(63,105,180,.14)', 'stroke-dasharray': '1 3' }, svg);
  el('circle', { r: 28, fill: 'url(#orbG)', stroke: 'rgba(63,105,180,.25)' }, svg);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; el('line', { x1: Math.sin(a) * 26, y1: -Math.cos(a) * 26, x2: Math.sin(a) * 23, y2: -Math.cos(a) * 23, stroke: 'rgba(63,105,180,.35)' }, svg); }
  const n = Math.max(24, list.length), inner = 32;
  list.forEach((o, k) => {
    const a = (k + .5) / n * Math.PI * 2, fade = 1 - k / n * .65;
    const len = o.status === 'delivered' ? 6 + Math.min(1, o.t / patience) * 26 : o.status === 'timeout' ? 32 : 11;
    const c = o.status === 'delivered' ? BLUE : o.status === 'stolen' ? RAT : LATE, sx = Math.sin(a), cy = -Math.cos(a);
    el('line', { x1: sx * inner, y1: cy * inner, x2: sx * (inner + len), y2: cy * (inner + len), stroke: c, 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: fade, ...(o.status === 'timeout' ? { 'stroke-dasharray': '2 3' } : {}) }, svg);
    if (o.status === 'stolen') el('circle', { cx: sx * (inner + len + 3.5), cy: cy * (inner + len + 3.5), r: 2.6, fill: 'none', stroke: RAT, 'stroke-width': 1.4, opacity: fade }, svg);
  });
  // success arc on the inner rim
  if (m.successRate != null) { const a = m.successRate * Math.PI * 2 - .0001, r = 28;
    el('path', { d: `M0 ${-r} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${Math.sin(a) * r} ${-Math.cos(a) * r}`, fill: 'none', stroke: INK, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, svg); }
  // open orders as dots running round their countdown
  for (const o of sim.orders) if (o.status === 'waiting' || o.status === 'assigned' || o.status === 'carrying') {
    const f = Math.max(0, Math.min(1, (sim.time - o.createdAt) / patience)), a = f * Math.PI * 2, r = 17;
    el('circle', { cx: Math.sin(a) * r, cy: -Math.cos(a) * r, r: o.status === 'carrying' ? 3 : 2.3, fill: f > .75 ? '#e2573b' : o.status === 'waiting' ? '#fff' : INK2, stroke: INK2, 'stroke-width': 1 }, svg);
  }
  el('text', { y: 3.5, 'text-anchor': 'middle', 'font-family': 'JetBrains Mono, monospace', 'font-size': 8, fill: MUTED }, svg).textContent = Math.floor(m.time) + 's';
}
function tug(row, left, right) {
  const total = left + right, l = total ? left / total : .5, track = row.querySelector('.tug-track');
  track.querySelector('.l').style.width = (l * 50) + '%'; track.querySelector('.r').style.width = ((1 - l) * 50) + '%';
  track.querySelector('.knot').style.left = (50 - (l - .5) * 100) + '%';
}
function updatePerformance(sim, patience) {
  const svg = document.getElementById('perfOrbit'); if (!svg) return; const m = sim.summary();
  drawOrbit(svg, sim, patience);
  tug(document.getElementById('tugHoles'), m.holesDug, m.holesPlugged);
  tug(document.getElementById('tugMeals'), m.thefts, m.shoos);
}

/* Memory maps as drawings: buildings as hairline plans, the river as flowing lines, memory as halftone dots, elevation as contours. */
function drawMemory(canvas, v, layer, agentType, UI, maxE, W, H) {
  const dpr = 2; if (canvas.width !== 192 * dpr) { canvas.width = 192 * dpr; canvas.height = 228 * dpr; }
  const ctx = canvas.getContext('2d'), cw = canvas.width / W, ch = canvas.height / H, map = v.map, sim = v.sim;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // plan: building outlines and river
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(29,63,122,.32)'; ctx.fillStyle = 'rgba(214,228,250,.45)';
  for (const b of map.blocks || []) { ctx.fillRect(b.x * cw + 1, b.y * ch + 1, b.w * cw - 2, b.d * ch - 2); ctx.strokeRect(b.x * cw + 1, b.y * ch + 1, b.w * cw - 2, b.d * ch - 2); }
  if (!map.blocks) for (let i = 0; i < W * H; i++) if (map.surface[i] === 'house' || map.surface[i] === 'restaurant') ctx.strokeRect(i % W * cw + 1, (i / W | 0) * ch + 1, cw - 2, ch - 2);
  ctx.strokeStyle = 'rgba(63,115,201,.55)'; ctx.lineWidth = 1.4;
  for (const off of [-.32, 0, .32]) { ctx.beginPath(); let started = false;
    for (let x = 0; x < W; x++) { let wy = -1; for (let y = 0; y < H; y++) if (map.surface[y * W + x] === 'water' || map.surface[y * W + x] === 'bridge') { wy = y; break; }
      if (wy < 0) { started = false; continue; } const px = (x + .5) * cw, py = (wy + .5 + off) * ch + Math.sin(x * 1.3 + off * 9) * .8; started ? ctx.lineTo(px, py) : ctx.moveTo(px, py); started = true; }
    ctx.stroke(); }
  if (layer === 'elev') { // contours every metre, thicker every 5 m
    const e = (x, y) => map.elev[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const a = e(x, y), b = e(x + dx, y + dy), lo = Math.min(a, b), hi = Math.max(a, b);
      for (let lv = Math.floor(lo) + 1; lv <= hi; lv++) { ctx.strokeStyle = lv % 5 ? 'rgba(24,96,104,.45)' : 'rgba(24,96,104,.9)'; ctx.lineWidth = lv % 5 ? 1.1 : 2;
        ctx.beginPath(); if (dx) { ctx.moveTo((x + 1) * cw, y * ch); ctx.lineTo((x + 1) * cw, (y + 1) * ch); } else { ctx.moveTo(x * cw, (y + 1) * ch); ctx.lineTo((x + 1) * cw, (y + 1) * ch); } ctx.stroke(); }
    }
    for (let i = 0; i < W * H; i++) { const t = map.elev[i] / Math.max(1, maxE); if (t > .02 && (map.surface[i] === 'road' || map.surface[i] === 'grass')) { ctx.fillStyle = `rgba(24,96,104,${.12 + t * .5})`; ctx.beginPath(); ctx.arc((i % W + .5) * cw, ((i / W | 0) + .5) * ch, .8 + t * 2.4, 0, Math.PI * 2); ctx.fill(); } }
  } else for (let i = 0; i < W * H; i++) { // halftone memory
    const [r, g, b, a] = UI.heatColor(sim, map, layer, i, maxE); if (!a) continue;
    const x = (i % W + .5) * cw, y = ((i / W | 0) + .5) * ch, rad = Math.min(cw, ch) * (.14 + a * .62);
    ctx.fillStyle = `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`; ctx.globalAlpha = .35 + a * .65; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    if (layer === 'robotMap' && sim.fleet.knownHoles.has(i)) { ctx.strokeStyle = '#b71212'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, Math.min(cw, ch) * .9, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (agentType) { // agents with short motion trails
    ctx.lineCap = 'round';
    for (const a of sim.agents) if (a.type === agentType) {
      const tr = a.trail.slice(-8), c = agentType === 'robot' ? INK : RAT;
      ctx.strokeStyle = c; for (let k = 1; k < tr.length; k++) { ctx.globalAlpha = k / tr.length * .55; ctx.lineWidth = 1 + k / tr.length * 1.6; ctx.beginPath(); ctx.moveTo((tr[k - 1].x + .5) * cw, (tr[k - 1].y + .5) * ch); ctx.lineTo((tr[k].x + .5) * cw, (tr[k].y + .5) * ch); ctx.stroke(); }
      ctx.globalAlpha = 1; const p = sim.pos(a), x = (p.x + .5) * cw, y = (p.y + .5) * ch;
      if (agentType === 'robot') { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4.5, y + 3.5); ctx.lineTo(x - 4.5, y + 3.5); ctx.closePath(); ctx.fill(); }
      else { ctx.strokeStyle = p.layer === 'under' ? 'rgba(154,95,180,.6)' : c; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.stroke(); }
    }
  }
}

/* Compare glyph: three petals (success, speed, safety). The card's own record is filled; the other card is a dashed outline. */
function scores(rec) {
  const b = rec?.benchmark; if (!b) return null;
  return [b.successRate ?? 0, Math.max(0, 1 - (b.avgTime ?? 240) / 240), Math.max(0, 1 - (b.stolen ?? 0) / 10)];
}
function petalPath(vals, r) {
  return vals.map((v, k) => { const a = k / 3 * Math.PI * 2, b1 = a - .55, b2 = a + .55, rr = 4 + v * r;
    return `M0 0 Q${Math.sin(b1) * rr * .9} ${-Math.cos(b1) * rr * .9} ${Math.sin(a) * rr} ${-Math.cos(a) * rr} Q${Math.sin(b2) * rr * .9} ${-Math.cos(b2) * rr * .9} 0 0Z`; }).join('');
}
function compareGlyph(card, rec, other) {
  let box = card.querySelector('.compare-glyph');
  if (!box) { box = document.createElement('div'); box.className = 'compare-glyph'; card.querySelector('.compare-score-row').after(box); }
  const s = scores(rec), o = scores(other);
  if (!s) { box.innerHTML = ''; return; }
  const own = card.id === 'compare-best' ? INK : '#c7792f';
  box.innerHTML = `<svg width="74" height="74" viewBox="-37 -37 74 74" role="img" aria-label="Success, speed and safety petals">
    <circle r="33" fill="none" stroke="rgba(63,105,180,.15)" stroke-dasharray="1 3"/>
    ${[0, 1, 2].map(k => { const a = k / 3 * Math.PI * 2; return `<line x2="${Math.sin(a) * 33}" y2="${-Math.cos(a) * 33}" stroke="rgba(63,105,180,.15)"/>`; }).join('')}
    ${o ? `<path d="${petalPath(o, 29)}" fill="none" stroke="${MUTED}" stroke-dasharray="2 2"/>` : ''}
    <path d="${petalPath(s, 29)}" fill="${own}" fill-opacity=".22" stroke="${own}" stroke-width="1.3"/></svg>
    <dl><dt>success</dt><dd>${pct(s[0])}</dd><dt>speed</dt><dd>${Math.round(rec.benchmark.avgTime ?? 0)} s</dd><dt>safety</dt><dd>${rec.benchmark.stolen} stolen</dd>${o ? '<dt>- - -</dt><dd style="color:var(--muted);font-weight:400">other card</dd>' : ''}</dl>`;
}

/* ---------- Build panel: icons instead of bare numbers ---------- */
const S = (inner, w = 26, h = 22) => `<svg viewBox="0 0 ${w} ${h}" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICONS = {
  house: S('<path d="M4 11 13 4l9 7"/><path d="M6 10v9h14v-9" fill="rgba(122,160,224,.35)"/><path d="M11 19v-5h4v5"/>'),
  restaurant: S('<path d="M4 12h18a9 6 0 0 1-18 0z" fill="rgba(240,160,60,.45)"/><path d="M9 4c-1 2 1 3 0 5M13 3c-1 2 1 3 0 6M17 4c-1 2 1 3 0 5" stroke="#e0913a"/>'),
  hill: S('<path d="M2 19 9 8l4 5 3-4 8 10z" fill="rgba(110,180,150,.4)"/><path d="M8 10l1-2 1 2" />'),
  river: S('<path d="M2 8c4-3 6 3 11 0s7 3 11 0M2 14c4-3 6 3 11 0s7 3 11 0" stroke="#4d86d6"/>'),
  nest: S('<ellipse cx="13" cy="15" rx="10" ry="5" fill="rgba(200,140,80,.4)"/><circle cx="9" cy="14" r="1.2" fill="${INK}"/><circle cx="16" cy="15" r="1.2" fill="${INK}"/>'),
  raise: S('<path d="M2 19c5 0 6-7 11-7s6 7 11 7" fill="rgba(110,180,150,.35)"/><path d="M13 9V2M10 5l3-3 3 3"/>'),
  lower: S('<path d="M2 12c5 0 6 7 11 7s6-7 11-7"/><path d="M13 2v7M10 6l3 3 3-3"/>'),
  smooth: S('<path d="M2 14c4-6 7 4 11-1s7 4 11-1" /><path d="M2 19h22" stroke-dasharray="2 2.5"/>'),
  zero: S('<path d="M2 15h22"/><path d="M5 11h16" stroke-dasharray="1 3"/><path d="M13 3v6M10 6l3 3 3-3"/>'),
  lawn: S('<path d="M2 19h22" /><path d="M5 19l-1-6M7 19l1-7M13 19l-1-8M15 19l2-6M20 19l1-7" stroke="#3e9c7c"/>'),
  pave: S('<path d="M3 6h20v13H3zM3 12.5h20M10 6v6.5M16 12.5V19" />'),
  rock: S('<path d="M3 18l3-6 5-2 4 3 3-4 5 9z" fill="rgba(150,155,165,.45)"/>'),
  soil: S('<path d="M2 8h22v11H2z" fill="rgba(200,150,100,.35)"/><circle cx="7" cy="12" r="1"/><circle cx="14" cy="15" r="1"/><circle cx="19" cy="11" r="1"/><path d="M10 8c0 3 3 3 3 6" stroke-dasharray="1.5 2"/>'),
};
ICONS['add-house'] = ICONS.house.replace('</svg>', '<path d="M22 2v6M19 5h6" stroke="#2f8f6f"/></svg>');
ICONS['add-restaurant'] = ICONS.restaurant.replace('</svg>', '<path d="M22 2v6M19 5h6" stroke="#2f8f6f"/></svg>');
const SPRITE = { robot: 'dog', person: 'person', rat: 'rat' };
function enhanceBuild(panel) {
  if (panel.querySelector('.town-card')) return;
  const card = document.createElement('div'); card.className = 'town-card';
  card.innerHTML = `<div class="tc-name" id="tcName">Bluehaven</div><div class="tc-sub" id="tcSub"></div>
    <div class="tc-chips">
      <div class="tc-chip" title="Houses that can order">${ICONS.house}<b id="tcHouses">0</b><span>homes</span></div>
      <div class="tc-chip" title="Restaurants, each with a rat nest underneath">${ICONS.restaurant}<b id="tcRest">0</b><span>kitchens</span></div>
      <div class="tc-chip" title="Highest ground">${ICONS.hill}<b id="tcHill">0</b><span>m high</span></div>
      <div class="tc-chip" title="Bridges over the river">${ICONS.river}<b id="tcBridges">0</b><span>bridges</span></div>
    </div>`;
  panel.querySelector('.lab-heading').after(card);
  for (const row of panel.querySelectorAll('.lab-count-row')) {
    const type = row.querySelector('input').id.replace('count-', ''), kind = SPRITE[type];
    if (!kind || !root.BluehavenPixels) continue;
    const img = new Image(); img.src = root.BluehavenPixels.icon(kind, 0, 0, type === 'robot'); img.alt = ''; row.prepend(img);
    const crowd = document.createElement('div'); crowd.className = 'crowd'; crowd.dataset.kind = kind; crowd.dataset.type = type; row.after(crowd);
  }
}
function decorateTools(panel) {
  for (const b of panel.querySelectorAll('.lab-tools button[data-tool]')) {
    if (b.dataset.skinIcon || !ICONS[b.dataset.tool]) continue;
    b.dataset.skinIcon = '1'; b.insertAdjacentHTML('afterbegin', ICONS[b.dataset.tool]);
  }
}
function updateBuild(v) {
  const panel = document.querySelector('.lab-build'); if (!panel || !v?.sim) return;
  decorateTools(panel);
  const m = v.map, sim = v.sim, set = (id, t) => { const e = document.getElementById(id); if (e && e.textContent !== String(t)) e.textContent = t; };
  set('tcName', m.name || 'Bluehaven'); set('tcSub', (m.lineage || []).slice(-2).join(' → '));
  set('tcHouses', sim.houses.length); set('tcRest', sim.restaurants.length);
  set('tcHill', Math.round(Math.max(0, ...m.elev.filter((e, i) => m.surface[i] === 'road' || m.surface[i] === 'grass'))));
  const cols = [...new Set(m.surface.map((s, i) => s === 'bridge' ? i % m.w : -1).filter(x => x >= 0))].sort((a, b) => a - b);
  set('tcBridges', cols.filter((x, k) => k === 0 || x !== cols[k - 1] + 1).length); // runs of adjacent bridge columns
  for (const crowd of panel.querySelectorAll('.crowd')) {
    const n = Math.max(0, +document.getElementById('count-' + crowd.dataset.type)?.value || 0), key = String(n);
    if (crowd.dataset.n === key) continue; crowd.dataset.n = key; crowd.textContent = '';
    const shown = Math.min(n, 14);
    for (let k = 0; k < shown; k++) { const img = new Image(); img.alt = ''; img.src = root.BluehavenPixels.icon(crowd.dataset.kind, k % 4, k % 3, crowd.dataset.kind === 'dog' && k % 2 === 0); crowd.appendChild(img); }
    if (n > shown) { const em = document.createElement('em'); em.textContent = '+' + (n - shown); crowd.appendChild(em); }
  }
}

root.BluehavenSkin = {apronMaterial, enhanceBuild, updateBuild,  installStyle, buildApron, buildContext, PERF_HTML, updatePerformance, drawMemory, compareGlyph, logoMark };
})(typeof window !== 'undefined' ? window : globalThis);
