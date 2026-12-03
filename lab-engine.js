/* Bluehaven Environment Lab · deterministic grid-by-grid engine.
   Semantic model: docs/semantic-model.md. No DOM access; runs in the browser and in Node. */
(function (root) {
'use strict';

/* ---------- Rules (all distances in cells, 1 cell = cellSize metres; time in seconds) ---------- */
const RULES = Object.freeze({
  W: 32, H: 38, cellSize: 4, tick: 0.5, maxTime: 1200, groundDepth: 3,
  robot:  { count: 4, speed: 1.8, eye: 0.8, vision: 3, maxSlope: 0.20, grassFactor: 1.15, riskWeight: 1.5, prepTime: 4, yieldLimit: 3 },
  person: { count: 8, speed: 1.2, chaseSpeed: 1.9, eye: 1.6, vision: 4, maxSlope: 0.45, plugTime: 3, chaseGiveUp: 12 },
  rat:    { perRestaurant: 3, surfaceSpeed: 1.45, fleeSpeed: 2.4, tunnelSpeed: 1.2, digSpeed: 0.6, smell: 6, huntRange: 3,
            holeDigTime: 6, emergencyDigTime: 4, climbTime: 1.5, restMin: 8, restMax: 25, forageTime: 60, digRadius: 4, fleeMaxCost: 25 },
  order:  { count: 10, window: 60, patience: 240 },
  contact:{ cooldown: 5, range: 1 },
  learn:  { robotHalfLife: 400, ratHalfLife: 400, riskCap: 6 },
});

/* Who changes whom. Used by the UI diagram and the semantic model document. */
const INFLUENCES = [
  { from: 'person', to: 'rat',   kind: 'shoo',  effect: 'Contact (Manhattan ≤ 1) → the rat flees to the nearest hole and goes underground; rats mark the spot as dangerous.' },
  { from: 'person', to: 'hole',  kind: 'plug',  effect: 'A hole in sight → the person walks over and plugs it in 3 s. Robots drop it from their map once they see it is gone.' },
  { from: 'rat',    to: 'robot', kind: 'steal', effect: 'Contact with a robot carrying a meal → the meal is stolen and the order fails; robots mark the spot as risky.' },
  { from: 'rat',    to: 'hole',  kind: 'dig',   effect: 'Smells a restaurant and no hole nearby → digs one (6 s). Chased with no hole in reach → emergency hole (4 s).' },
  { from: 'robot',  to: 'rat',   kind: 'scent', effect: 'A robot carrying a meal within 4 cells → a foraging rat hunts it; rats remember the spot as food.' },
  { from: 'person', to: 'robot', kind: 'yield', effect: 'Robots never step into a pedestrian’s cell: they wait, and reroute after 3 s.' },
  { from: 'robot',  to: 'hole',  kind: 'avoid', effect: 'Robots remember holes and rats they have seen and route around them while carrying a meal.' },
];

/* ---------- Utilities ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const WALKABLE = { road: true, grass: true, bridge: true, stairs: true };
const BUILDING = { house: true, restaurant: true, facility: true };
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const euclid = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, topK = k[0], topV = v[0], lastK = k.pop(), lastV = v.pop();
    if (k.length) {
      let i = 0; const n = k.length;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lastK) break; k[i] = k[c]; v[i] = v[c]; i = c; }
      k[i] = lastK; v[i] = lastV;
    }
    return [topK, topV];
  }
}

/* ---------- Maps: the Bluehaven town and its seeded variations ---------- */
const TOWN_BLOCKS = [{"name":"Harbor Offices","x":2,"y":1,"w":4,"d":4,"kind":"glass","height":4.2},{"name":"Maple Apartments","x":8,"y":1,"w":4,"d":4,"kind":"apartments","height":2.8},{"name":"Blueglass Tower","x":14,"y":1,"w":4,"d":4,"kind":"glass","height":5.4},{"name":"Station Hotel","x":20,"y":1,"w":4,"d":4,"kind":"apartments","height":3.6},{"name":"Workshop Row","x":26,"y":1,"w":4,"d":4,"kind":"warehouse","height":1.6},{"name":"North Bakery","x":2,"y":7,"w":4,"d":3,"kind":"shop","height":1.5},{"name":"Market Houses","x":8,"y":7,"w":4,"d":3,"kind":"rowhouse","height":1.7},{"name":"Post Office","x":14,"y":7,"w":4,"d":3,"kind":"civic","height":1.8},{"name":"Hilltop Homes","x":20,"y":7,"w":4,"d":3,"kind":"rowhouse","height":1.8},{"name":"Foundry Hall","x":26,"y":7,"w":4,"d":3,"kind":"warehouse","height":1.6},{"name":"St. Blue Chapel","x":2,"y":12,"w":4,"d":3,"kind":"church","height":1.5},{"name":"Garden Terrace","x":7,"y":12,"w":4,"d":3,"kind":"rowhouse","height":1.9},{"name":"Town Hall","x":13,"y":12,"w":6,"d":4,"kind":"clock","height":1.6},{"name":"Library House","x":21,"y":12,"w":4,"d":3,"kind":"civic","height":1.8},{"name":"Cedar Row","x":26,"y":12,"w":4,"d":3,"kind":"rowhouse","height":1.6},{"name":"Willow Homes","x":2,"y":17,"w":4,"d":3,"kind":"rowhouse","height":1.8},{"name":"East Arcade","x":21,"y":17,"w":4,"d":3,"kind":"shop","height":1.5},{"name":"Corner Apartments","x":26,"y":17,"w":4,"d":3,"kind":"apartments","height":3.0},{"name":"Bell Chapel","x":26,"y":22,"w":4,"d":3,"kind":"church","height":1.6},{"name":"Old Market","x":2,"y":23,"w":4,"d":3,"kind":"market","height":1.4},{"name":"Birch Lane","x":2,"y":28,"w":4,"d":3,"kind":"rowhouse","height":1.7},{"name":"Corner Caf\u00e9","x":7,"y":27,"w":4,"d":4,"kind":"shop","height":1.5},{"name":"Clock House","x":21,"y":23,"w":4,"d":3,"kind":"clock","height":1.5},{"name":"Elm Apartments","x":21,"y":28,"w":4,"d":3,"kind":"apartments","height":2.7},{"name":"Rose Terrace","x":26,"y":28,"w":4,"d":3,"kind":"rowhouse","height":1.9},{"name":"Station House","x":13,"y":28,"w":6,"d":4,"kind":"station","height":1.5},{"name":"South Studios","x":2,"y":33,"w":4,"d":3,"kind":"glass","height":3.3},{"name":"South Bakery","x":26,"y":33,"w":4,"d":3,"kind":"shop","height":1.8}];
const TOWN = { W: 32, H: 38, canalRow: 20, bridges: [7, 8, 9, 15, 16, 17], bridgeDeck: 4.32, stairsTop: 2.16,
  restaurants: ['North Bakery', 'East Arcade', 'Old Market', 'Corner Café', 'South Bakery'] };
const STRUCT = { bridge: true, stairs: true };

function blankMap(w = RULES.W, h = RULES.H) {
  return { version: 2, w, h, name: 'Blank', seed: null, lineage: ['blank'], blocks: null,
    surface: Array(w * h).fill('grass'), elev: Array(w * h).fill(0), under: Array(w * h).fill('soil') };
}
const MAX_ACTOR_COUNT = 64;
function validActorCounts(counts, ratLimit = MAX_ACTOR_COUNT) {
  return !!counts && ['robot', 'person', 'rat'].every(type =>
    Number.isInteger(counts[type]) && counts[type] >= 0 && counts[type] <= (type === 'rat' ? ratLimit : MAX_ACTOR_COUNT));
}
function cloneMap(m) {
  return { version: 2, w: m.w, h: m.h, name: m.name, seed: m.seed, lineage: [...(m.lineage || [])],
    ...(Array.isArray(m.chargers)?{chargers:m.chargers.slice()}:{}),
    ...(m.customBridges?{customBridges:m.customBridges.map(b=>({...b,cells:b.cells.slice(),banks:b.banks.slice()}))}:{}),
    ...(Number.isInteger(m.ordersPerBatch)?{ordersPerBatch:Math.max(1,Math.min(80,m.ordersPerBatch))}:{}),
    ...(Number.isFinite(m.cellSize)&&m.cellSize>0?{cellSize:m.cellSize}:{}),
    ...(m.nyc?{nyc:JSON.parse(JSON.stringify(m.nyc))}:{}),
    ...(Array.isArray(m.ratSites)?{ratSites:m.ratSites.map(s=>({...s}))}:{}),
    blocks: m.blocks ? m.blocks.map(b => ({ ...b })) : null,
    ...(validActorCounts(m.actorCounts, m.nyc && Array.isArray(m.ratSites) ? Number.MAX_SAFE_INTEGER : MAX_ACTOR_COUNT) ? { actorCounts: {...m.actorCounts} } : {}),
    ...(Array.isArray(m.river) && m.river.length === m.w && m.river.every(y => Number.isFinite(y) && y >= 0 && y < m.h)
      ? { river: m.river.slice() } : {}),
    surface: m.surface.slice(), elev: m.elev.slice(), under: m.under.slice() };
}
function paintBlocks(m) { // keep building cells in sync with each block's role
  if (!m.blocks) return;
  for(const b of m.blocks)if(Array.isArray(b.cells)){for(const i of b.cells)m.surface[i]=b.role;}else for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) m.surface[y * m.w + x] = b.role;
}
function flattenBlocks(m) { // every building stands on a level pad
  if (!m.blocks) return;
  for (const b of m.blocks) {
    let sum = 0, n = 0; for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) { sum += m.elev[y * m.w + x]; n++; }
    const z = Math.round(sum / n * 10) / 10; for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) m.elev[y * m.w + x] = z;
  }
}
function protectNests(m) {
  const rest = i => m.surface[i] === 'restaurant';
  m.surface.forEach((s, i) => { if (!rest(i)) return; const x = i % m.w, y = (i / m.w) | 0;
    for (const [dx, dy] of [[0, 0], ...DIRS]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && m.under[ny * m.w + nx] === 'rock') m.under[ny * m.w + nx] = 'soil'; } });
}
function buildingDoor(map, cells) {
  const set = new Set(cells), xs = cells.map(i => i % map.w), ys = cells.map(i => (i / map.w) | 0);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const mx = Math.floor((left + right + 1) / 2), my = Math.floor((top + bottom + 1) / 2);
  const at = (x, y) => x >= 0 && x < map.w && y >= 0 && y < map.h ? y * map.w + x : null;
  for (const [x, y] of [[mx, bottom + 1], [mx - 1, bottom + 1], [mx, top - 1], [mx - 1, top - 1], [right + 1, my], [left - 1, my]]) {
    const i = at(x, y);
    if (i != null && !set.has(i) && map.surface[i] === 'road') return i;
  }
  for (const i of cells) for (const [dx, dy] of DIRS) {
    const j = at(i % map.w + dx, ((i / map.w) | 0) + dy);
    if (j != null && !set.has(j) && (map.surface[j] === 'road' || map.surface[j] === 'grass')) return j;
  }
  return null;
}
/* The original town: paved streets, 28 buildings, the canal with two stair-and-arch bridges. Flat. */
function townGround() {
  const m = blankMap(TOWN.W, TOWN.H); m.name = 'Bluehaven'; m.seed = 0; m.lineage = ['Bluehaven original'];
  m.surface.fill('road');
  m.blocks = TOWN_BLOCKS.map(b => ({ ...b, role: TOWN.restaurants.includes(b.name) ? 'restaurant' : 'house' }));
  paintBlocks(m);
  // Open ground two or more cells from any building is lawn, except the canal banks and the paved paths to the bridges.
  const isBuilding = (x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && (m.surface[y * m.w + x] === 'house' || m.surface[y * m.w + x] === 'restaurant');
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (Math.abs(y - TOWN.canalRow) <= 1 || (TOWN.bridges.includes(x) && Math.abs(y - TOWN.canalRow) <= 7)) continue;
    let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (isBuilding(x + dx, y + dy)) { near = true; break; }
    if (!near) m.surface[y * m.w + x] = 'grass';
  }
  return m;
}
function stampRiver(m, centers) {
  const rows = centers.map(Math.round);
  const setWater = (x, y) => { const i = y * m.w + x; m.surface[i] = 'water'; m.under[i] = 'water'; };
  for (let x = 0; x < m.w; x++) {
    const from = x ? rows[x - 1] : rows[x], to = rows[x];
    for (let y = Math.min(from, to); y <= Math.max(from, to); y++) setWater(x, y);
  }
  for (const x of TOWN.bridges) {
    const y = rows[x], i = y * m.w + x;
    m.surface[i] = 'bridge'; m.elev[i] = TOWN.bridgeDeck;
    for (const offset of [-1, 1]) {
      m.surface[i + offset * m.w] = 'stairs';
      m.elev[i + offset * m.w] = TOWN.stairsTop;
    }
  }
}
function townMap() {
  const m = townGround();
  stampRiver(m, Array(m.w).fill(TOWN.canalRow));
  return m;
}

// The centerline has room for a half-cell of water and a little under half a cell of clear bank.
const RIVER_CLEARANCE = .94;
function riverClearance(m, x, y) {
  let best = Infinity;
  for (const b of m.blocks || []) {
    const dx = Math.max(b.x - .5 - x, x - (b.x + b.w - .5), 0);
    const dy = Math.max(b.y - .5 - y, y - (b.y + b.d - .5), 0);
    best = Math.min(best, dx * dx + dy * dy);
  }
  return Math.sqrt(best);
}

/* The course runs west to east with straight reaches for the two existing crossings. */
function riverRows(m, rng, heights) {
  const { w, h, surface } = m;
  const phase = rng() * 2 * Math.PI, offset = rng() * 2 * Math.PI, swing = 6.4 + rng() * 4.2;
  const minY = 28, maxY = 54, steps = h * 2;
  const blocked = (x, y) => BUILDING[surface[y * w + x]];
  const bridgeReach = x => (x >= 6 && x <= 10) || (x >= 14 && x <= 18);
  const canCut = (x, y) => !blocked(x, y) && !(x >= 18 && x <= 19 && y >= 17 && y <= 18);
  const paths = Array.from({ length: w }, () => new Int16Array(steps).fill(-1));
  let last = Array(steps).fill(Infinity);
  for (let x = 0; x < w; x++) {
    const cost = Array(steps).fill(Infinity);
    const target = TOWN.canalRow + swing * Math.sin(x * .235 + phase) + 2.15 * Math.sin(x * .51 + offset);
    const straight = (x > 6 && x <= 10) || (x > 14 && x <= 18);
    for (let r = minY; r <= maxY; r++) {
      const y = r / 2, cell = Math.round(y);
      if ((bridgeReach(x) && r % 2) || !canCut(x, cell) || riverClearance(m, x, y) < RIVER_CLEARANCE) continue;
      if (TOWN.bridges.includes(x) && [-2, -1, 1, 2].some(d => !canCut(x, cell + d))) continue;
      const next = (y - target) ** 2 * .31 + heights[cell * w + x] * .24 + rng() * .85;
      if (!x) { cost[r] = next; continue; }
      for (const dy of straight ? [0] : [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
        const prev = r + dy;
        if (!Number.isFinite(last[prev])) continue;
        const score = last[prev] + next + .32 * dy * dy;
        if (score >= cost[r]) continue;
        const priorCell = Math.round(prev / 2);
        let allowed = true;
        for (let testY = Math.min(cell, priorCell); testY <= Math.max(cell, priorCell); testY++) {
          if (!canCut(x, testY)) { allowed = false; break; }
        }
        if (!allowed) continue;
        for (const t of [.2, .4, .6, .8]) {
          if (riverClearance(m, x - 1 + t, (prev - dy * t) / 2) < RIVER_CLEARANCE) { allowed = false; break; }
        }
        if (allowed) { cost[r] = score; paths[x][r] = prev; }
      }
    }
    last = cost;
  }
  let r = last.indexOf(Math.min(...last));
  if (!Number.isFinite(last[r])) return null;
  const rows = Array(w);
  for (let x = w - 1; x >= 0; x--) { rows[x] = r / 2; r = paths[x][r]; }
  return rows;
}
function shapeRiverfront(m, centers, rng) {
  for (const side of [-1, 1]) {
    // Each bank has its own sequence of longer parks and shorter paved blocks.
    let boundary = 0, depth = side < 0 ? 1 : 3;
    for (let x = 0; x < m.w; x++) {
      if (x >= boundary) {
        depth = depth > 1 ? 1 : 2 + Math.floor(rng() * 3);
        boundary = x + 4 + Math.floor(rng() * 7);
      }
      const center = Math.round(centers[x]);
      const approach = TOWN.bridges.some(bx => Math.abs(bx - x) <= 1);
      for (let offset = 1; offset <= 4; offset++) {
        const i = (center + offset * side) * m.w + x;
        if (m.surface[i] !== 'grass' && m.surface[i] !== 'road') continue;
        if (offset <= 2 && approach) { m.surface[i] = 'road'; continue; }
        if (offset <= depth && x !== boundary - 1) m.surface[i] = 'grass';
        else if (offset <= 2) m.surface[i] = 'road';
      }
    }
  }
}
function seededRiver(base, seed, heights) {
  const rng = mulberry32(seed ^ 0xa0c2b941);
  let best = null, range = 0;
  for (let attempt = 0; attempt < 16; attempt++) {
    const rows = riverRows(base, rng, heights);
    if (!rows) continue;
    const spread = Math.max(...rows) - Math.min(...rows);
    if (spread <= range) continue;
    const candidate = cloneMap(base);
    stampRiver(candidate, rows);
    if (!walkConnected(candidate)) continue;
    range = spread; best = candidate; best.river = rows;
    if (range >= 5.5) break;
  }
  if (best) { shapeRiverfront(best, best.river, rng); return best; }
  stampRiver(base, Array(base.w).fill(TOWN.canalRow));
  return base;
}
function valueNoise(rng, w, h, scale) {
  const gx = Math.ceil(w / scale) + 2, gy = Math.ceil(h / scale) + 2, g = [];
  for (let i = 0; i < gx * gy; i++) g.push(rng());
  const s = t => t * t * (3 - 2 * t), out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = s(fx - ix), ty = s(fy - iy);
    const a = g[iy * gx + ix], b = g[iy * gx + ix + 1], c = g[(iy + 1) * gx + ix], d = g[(iy + 1) * gx + ix + 1];
    out.push(a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
  }
  return out;
}
/* Hills are generated first, then graded down toward the actual channel and bridge landings. */
function hillField(rng, w, h, relief) {
  const n1 = valueNoise(rng, w, h, 8), n2 = valueNoise(rng, w, h, 4);
  const hx = rng() * w, hy = rng() < 0.5 ? rng() * 12 + 2 : rng() * 12 + 24, hr = 5 + rng() * 4;
  const raw = n1.map((v, i) => { const x = i % w, y = (i / w) | 0; return 0.55 * v + 0.25 * n2[i] + 0.7 * Math.exp(-((x - hx) ** 2 + (y - hy) ** 2) / (2 * hr * hr)); });
  const lo = Math.min(...raw), hi = Math.max(...raw);
  return raw.map(v => (v - lo) / (hi - lo || 1) * relief);
}
function gradeRiverBanks(m, field) {
  const wet = [];
  m.surface.forEach((s, i) => { if (s === 'water' || s === 'bridge') wet.push([i % m.w, Math.floor(i / m.w)]); });
  return field.map((value, i) => {
    const x = i % m.w, y = Math.floor(i / m.w);
    const distance = wet.reduce((best, [wx, wy]) => Math.min(best, Math.hypot(x - wx, y - wy)), Infinity);
    const t = Math.max(0, Math.min(1, (distance - 2) / 6));
    return Math.round(value * t * t * (3 - 2 * t) * 10) / 10;
  });
}
function applyTerrain(m, field) {
  m.surface.forEach((s, i) => { if (!STRUCT[s] && s !== 'water') m.elev[i] = field[i]; });
  flattenBlocks(m);
}
function bridgeStepAllowed(m, a, b) {
  const sa = m.surface[a], sb = m.surface[b];
  const custom=(m.customBridges||[]).find(bridge=>bridge.cells.includes(a)||bridge.cells.includes(b));
  if(custom)return custom.axis==='x'?Math.floor(a/m.w)===Math.floor(b/m.w):a%m.w===b%m.w;
  return !(STRUCT[sa] || STRUCT[sb]) || sa === sb || a % m.w === b % m.w;
}
function walkConnected(m) { // every paved / lawn / bridge cell reachable from every other
  const ok = i => WALKABLE[m.surface[i]], cells = []; m.surface.forEach((s, i) => { if (ok(i)) cells.push(i); });
  if (!cells.length) return false;
  const seen = new Set([cells[0]]), q = [cells[0]];
  while (q.length) { const i = q.pop(), x = i % m.w, y = (i / m.w) | 0;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue; const j = ny * m.w + nx; if (ok(j) && bridgeStepAllowed(m, i, j) && !seen.has(j)) { seen.add(j); q.push(j); } } }
  return seen.size === cells.length;
}
const roadsConnected = walkConnected;
function pickRestaurants(m, rng, n) {
  const blocks = m.blocks, chosen = [], center = b => ({ x: b.x + b.w / 2, y: b.y + b.d / 2 });
  chosen.push(blocks[Math.floor(rng() * blocks.length)]);
  while (chosen.length < Math.min(n, blocks.length)) {
    let best = null, score = -1;
    for (const b of blocks) { if (chosen.includes(b)) continue; const d = Math.min(...chosen.map(c => manhattan(center(b), center(c)))) + rng() * 10; if (d > score) { score = d; best = b; } }
    chosen.push(best);
  }
  for (const b of blocks) b.role = chosen.includes(b) ? 'restaurant' : 'house';
  paintBlocks(m);
}
/* Seed 0 keeps the original town. Other seeds choose a channel, terrain, rock and restaurants. */
function generateMap(seed, opts = {}) {
  seed = seed >>> 0;
  if (!seed) return townMap();
  const ground = townGround(), rng = mulberry32(seed * 2654435761 + 1), relief = opts.relief ?? 8;
  const hills = hillField(rng, ground.w, ground.h, relief);
  const m = seededRiver(ground, seed, hills);
  applyTerrain(m, gradeRiverBanks(m, hills));
  pickRestaurants(m, rng, opts.restaurants ?? 5);
  const rock = valueNoise(rng, m.w, m.h, 4);
  m.under = m.under.map((u, i) => u === 'water' ? 'water' : rock[i] > 0.66 ? 'rock' : 'soil');
  protectNests(m);
  m.seed = seed; m.name = 'Bluehaven · seed ' + seed; m.lineage = ['seed ' + seed];
  return m;
}

const MUTATIONS = {
  relief(m, rng) { const max = Math.max(2, ...m.surface.map((s, i) => STRUCT[s] ? 0 : m.elev[i])), f = gradeRiverBanks(m, hillField(rng, m.w, m.h, max));
    applyTerrain(m, m.elev.map((v, i) => Math.round((v * 0.5 + f[i] * 0.5) * 10) / 10)); return 'terrain reshaped'; },
  flatten(m) { applyTerrain(m, m.elev.map(v => Math.round(v * 0.7 * 10) / 10)); return 'terrain flattened 30%'; },
  moveRestaurant(m, rng) {
    const rest = m.blocks.filter(b => b.role === 'restaurant'), houses = m.blocks.filter(b => b.role === 'house'); if (!rest.length || !houses.length) return null;
    const from = rest[Math.floor(rng() * rest.length)], to = houses[Math.floor(rng() * houses.length)];
    from.role = 'house'; to.role = 'restaurant'; paintBlocks(m); protectNests(m); return 'restaurant moved ' + from.name + ' → ' + to.name;
  },
  addRestaurant(m, rng) { const houses = m.blocks.filter(b => b.role === 'house'); if (houses.length < 15) return null; const b = houses[Math.floor(rng() * houses.length)]; b.role = 'restaurant'; paintBlocks(m); protectNests(m); return 'new restaurant ' + b.name; },
  removeRestaurant(m, rng) { const rest = m.blocks.filter(b => b.role === 'restaurant'); if (rest.length < 3) return null; const b = rest[Math.floor(rng() * rest.length)]; b.role = 'house'; paintBlocks(m); return 'restaurant closed ' + b.name; },
  rockPatch(m, rng) {
    const cx = Math.floor(rng() * m.w), cy = Math.floor(rng() * m.h), r = 1 + Math.floor(rng() * 2), kind = rng() < 0.6 ? 'rock' : 'soil';
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < m.w && y < m.h && m.under[y * m.w + x] !== 'water') m.under[y * m.w + x] = kind;
    protectNests(m); return 'underground ' + kind + ' @' + cx + ',' + cy;
  },
  lawn(m, rng) {
    for (let t = 0; t < 30; t++) {
      const x = Math.floor(rng() * m.w), y = Math.floor(rng() * m.h), horiz = rng() < 0.5, cells = [];
      for (let k = 0; k < 3; k++) { const xx = x + (horiz ? k : 0), yy = y + (horiz ? 0 : k); if (xx < m.w && yy < m.h && m.surface[yy * m.w + xx] === 'road') cells.push(yy * m.w + xx); }
      if (cells.length < 2) continue; cells.forEach(i => m.surface[i] = 'grass');
      if (walkConnected(m)) return 'lawn +' + cells.length + ' @' + x + ',' + y; cells.forEach(i => m.surface[i] = 'road');
    }
    return null;
  },
  pave(m, rng) { const g = []; m.surface.forEach((s, i) => s === 'grass' && g.push(i)); if (!g.length) return null; const i = g[Math.floor(rng() * g.length)]; m.surface[i] = 'road'; return 'lawn paved @' + (i % m.w) + ',' + ((i / m.w) | 0); },
};
function mutateMap(map, seed) {
  const rng = mulberry32((seed >>> 0) * 40503 + 17), m = cloneMap(map), names = Object.keys(MUTATIONS), done = [];
  const count = 1 + Math.floor(rng() * 2);
  for (let k = 0; k < count * 5 && done.length < count; k++) { const r = MUTATIONS[names[Math.floor(rng() * names.length)]](m, rng); if (r) done.push(r); }
  if (!m.surface.includes('restaurant') || !walkConnected(m)) return cloneMap(map);
  m.lineage.push(done.join(' + ')); m.name = (map.name || 'map').replace(/ · v\d+$/, '') + ' · v' + (m.lineage.length - 1); m.seed = map.seed;
  return m;
}

/* ---------- Simulation ---------- */
class LabSim {
  constructor(map, { orderSeed = 7, agentSeed = 11, learning = true, continuous = false } = {}) {
    this.learning = learning;this.continuous=continuous;
    this.map = cloneMap(map);this.cellSize=this.map.cellSize||RULES.cellSize; this.w = map.w; this.h = map.h; this.n = map.w * map.h;
    this.orderSeed = orderSeed; this.agentSeed = agentSeed;
    this.reset();
  }
  idx(x, y) { return y * this.w + x; }
  P(i) { return { x: i % this.w, y: (i / this.w) | 0 }; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  walkable(i) { return !!WALKABLE[this.map.surface[i]]; }
  slope(a, b) { return (this.map.elev[b] - this.map.elev[a]) / this.cellSize; }
  neighbors(i) { const { x, y } = this.P(i), out = []; for (const [dx, dy] of DIRS) if (this.inside(x + dx, y + dy)) out.push(this.idx(x + dx, y + dy)); return out; }
  diggable(i) { const s = this.map.surface[i]; return (s === 'road' || s === 'grass') && this.under[i] !== 'rock' && this.under[i] !== 'water'; }

  deriveBuildings() {
    this.buildings = [];
    const doorFor = cells => buildingDoor(this.map, cells);
    if (this.map.blocks) {
      for (const b of this.map.blocks) {
        const cells=Array.isArray(b.cells)?b.cells.slice():[];if(!Array.isArray(b.cells))for(let y=b.y;y<b.y+b.d;y++)for(let x=b.x;x<b.x+b.w;x++)cells.push(this.idx(x,y));if(!cells.length)continue;
        const door = doorFor(cells);
        this.buildings.push({ id: b.name, name: b.name, type: b.role, cells, i: cells[0], x: b.x + (b.w - 1) / 2, y: b.y + (b.d - 1) / 2, block: b, door, doorP: door == null ? null : this.P(door) });
      }
    } else {
      this.map.surface.forEach((s, i) => {
        if (!BUILDING[s]) return; const door = doorFor([i]);
        this.buildings.push({ id: (s === 'restaurant' ? 'R' : 'H') + i, name: (s === 'restaurant' ? 'Restaurant ' : 'House ') + (i % this.w) + ',' + ((i / this.w) | 0), type: s, cells: [i], i, ...this.P(i), door, doorP: door == null ? null : this.P(door) });
      });
    }
    for(const building of this.buildings.slice())if(building.type==='restaurant'&&building.block?.acceptsOrders)this.buildings.push({...building,id:building.id+'::customer',name:building.name+' · customer',type:'house'});
    this.buildingAt = new Map(); for (const b of this.buildings) for (const c of b.cells) this.buildingAt.set(c, b);
    this.restaurants = this.buildings.filter(b => b.type === 'restaurant' && b.door != null);
    this.houses = this.buildings.filter(b => b.type === 'house' && b.door != null);
    this.restaurantDoors = new Set(this.restaurants.map(r => r.door));
    this.nests = new Set();
    for (const r of this.restaurants) for (const j of r.cells) if (this.under[j] !== 'rock' && this.under[j] !== 'water') { this.under[j] = 'nest'; this.nests.add(j); }
  }
  diggableSurface(i) { const s = this.map.surface[i]; return s === 'road' || s === 'grass'; }
  reset() {
    this.under = this.map.under.slice();
    this.deriveBuildings();
    this.time = 0; this.done = false; this.events = []; this.serial = 0;
    this.holes = new Map(); this.plugLog = []; this.contacts = new Map();
    this.stats = { holesDug: 0, holesPlugged: 0, shoos: 0, thefts: 0, yields: 0 };
    this.rng = mulberry32(this.agentSeed * 9301 + 49297);
    // Learning maps. Robots share a fleet map; rats share a colony map.
    this.fleet = { risk: new Float32Array(this.n), holeField: new Float32Array(this.n), knownHoles: new Set(), sightings: 0 };
    this.colony = { food: new Float32Array(this.n), danger: new Float32Array(this.n) };
    this.orders=[];this.orderCount=0;this.nextOrderBatch=1;this.archived={delivered:0,stolen:0,timeout:0,deliveryTime:0};
    this.benchmarkOrders=[];this.benchmarkResult=null;this.makeOrders(); this.spawn(); this.chargers=(this.map.chargers||this.defaultChargers()).filter(i=>WALKABLE[this.map.surface[i]]);this.map.chargers=this.chargers.slice();for(const a of this.robots)a.energy=100;
    return this;
  }

  defaultChargers(){
    const chosen=[],entrances=new Set(this.buildings.map(b=>b.door));
    const clearance=p=>Math.min(...this.buildings.map(b=>{const block=b.block;if(block){const dx=Math.max(block.x-.5-p.x,0,p.x-(block.x+block.w-.5)),dy=Math.max(block.y-.5-p.y,0,p.y-(block.y+block.d-.5));return Math.hypot(dx,dy);}return Math.hypot(p.x-b.x,p.y-b.y)-.5;}));
    for(const restaurant of this.restaurants.slice(0,3)){
      const candidates=[];
      for(let i=0;i<this.n;i++)if(['road','grass'].includes(this.map.surface[i])&&!entrances.has(i)){
        const p=this.P(i),gap=clearance(p);if(gap<.8||chosen.some(j=>euclid(p,this.P(j))<2.5))continue;
        candidates.push({i,score:manhattan(p,restaurant.doorP)+Math.max(0,1.6-gap)*100,gap});
      }
      candidates.sort((a,b)=>a.score-b.score||a.i-b.i);
      const site=candidates.find(c=>this.search(restaurant.door,(i,j)=>this.surfaceCost('robot',i,j,RULES.robot.speed),i=>i===c.i));
      if(site)chosen.push(site.i);
    }
    return chosen;
  }
  makeOrders(batch=0) {
    const rng = mulberry32(this.orderSeed * 7919 + 13 + batch*104729), O = RULES.order, count=this.map.ordersPerBatch||O.count, times = [];
    for (let k = 0; k < count; k++) times.push(10 + rng() * (O.window - 10));
    times.sort((a, b) => a - b);
    const orders = times.map((time, k) => {
      const t=time+batch*RULES.order.window;
      const r = rng(); if (!this.houses.length || !this.restaurants.length) return null;
      const house = this.houses[Math.floor(r * this.houses.length)];
      const rest = this.restaurants[Math.floor(rng() * this.restaurants.length)];
      return { id: 'O' + String(batch*count+k + 1).padStart(2, '0'), house, restaurant: rest, createdAt: Math.round(t * 2) / 2, deadline: Math.round(t * 2) / 2 + O.patience,
        status: 'scheduled', robot: null, pickedAt: null, doneAt: null, unreachable: false, checkAt: 0 };
    }).filter(Boolean);
    this.orders.push(...orders);this.orderCount+=orders.length;
  }
  archiveOrders(){
    this.orders=this.orders.filter(o=>{if(!FINAL[o.status])return true;this.archived[o.status]++;if(o.status==='delivered')this.archived.deliveryTime+=o.doneAt-o.createdAt;return false});
  }

  agent(type, k, cellIndex, layer) {
    const p = this.P(cellIndex);
    return { id: { robot: 'K', rat: 'R', person: 'P' }[type] + '-' + String(k + 1).padStart(2, '0'), type, x: p.x, y: p.y, layer,
      move: null, busy: 0, busyKind: null, state: type === 'robot' ? 'idle' : type === 'rat' ? 'nest' : 'wander', path: [], heading: 0,
      icon: null, iconUntil: 0, distance: 0, order: null, wait: 0, carrying: false, target: null, since: 0, dir: k % 4, home: null, trail: [{ x: p.x, y: p.y, layer }] };
  }
  spawn() {
    this.agents = [];
    const counts = this.map.actorCounts;
    // Distribution rule 1: robots start at restaurant doors, round-robin.
    for (let k = 0; k < (counts?.robot ?? RULES.robot.count) && this.restaurants.length; k++) this.agents.push(this.agent('robot', k, this.restaurants[k % this.restaurants.length].door, 'surface'));
    // Distribution rule 2: people start at the doors of uniformly chosen houses (without replacement).
    const pool = this.houses.slice();
    for (let k = 0; k < (counts?.person ?? RULES.person.count) && this.houses.length; k++) {
      if (!pool.length) {
        if (!counts) break;
        pool.push(...this.houses);
      }
      const h = pool.splice(Math.floor(this.rng() * pool.length), 1)[0];
      this.agents.push(this.agent('person', k, h.door, 'surface'));
    }
    // Distribution rule 3: rats aggregate in the nest under each restaurant, perRestaurant each, with staggered hunger.
    let k = 0;
    const nests = this.restaurants.map(r => ({ restaurant: r, cells: r.cells.filter(j => this.nests.has(j)) }))
      .filter(nest => nest.cells.length);
    if(Array.isArray(this.map.ratSites)){
      for(const site of this.map.ratSites)for(let n=0;n<site.count;n++){
        const a=this.agent('rat',k++,site.cell,'surface');a.state='forage';a.forageUntil=this.time+RULES.rat.forageTime;
        a.home=this.restaurants.slice().sort((x,y)=>manhattan(a,x.doorP)-manhattan(a,y.doorP))[0]?.id||null;this.agents.push(a);
      }
      return;
    }
    for (const [index, nest] of nests.entries()) {
      const count = counts ? Math.floor(counts.rat / nests.length) + Number(index < counts.rat % nests.length) : RULES.rat.perRestaurant;
      for (let m = 0; m < count; m++) {
        const a = this.agent('rat', k++, nest.cells[m % nest.cells.length], 'under'); a.home = nest.restaurant.id;
        a.busy = 5 + this.rng() * RULES.rat.restMax; a.busyKind = 'rest'; this.agents.push(a);
      }
    }
  }
  get robots() { return this.agents.filter(a => a.type === 'robot'); }
  get rats() { return this.agents.filter(a => a.type === 'rat'); }
  get people() { return this.agents.filter(a => a.type === 'person'); }

  event(type, text, actors = [], at = null) {
    const e = { id: ++this.serial, time: this.time, type, text, actors: actors.map(a => a.id), at };
    this.events.unshift(e); if (this.events.length > 80) this.events.length = 80; return e;
  }
  icon(a, text, d = 2) { a.icon = text; a.iconUntil = this.time + d; }

  /* Occupied cell: the destination counts once the agent is past half the step. */
  cellOf(a) { if (a.move && a.move.t / a.move.dur >= 0.5) return { x: a.move.tx, y: a.move.ty, layer: a.move.tl }; return { x: a.x, y: a.y, layer: a.layer }; }
  pos(a) {
    const ground = (x, y, l) => this.map.elev[this.idx(x, y)] - (l === 'under' ? RULES.groundDepth : 0);
    if (!a.move) return { x: a.x, y: a.y, z: ground(a.x, a.y, a.layer), layer: a.layer };
    const m = a.move, f = Math.min(1, m.t / m.dur);
    const z0 = ground(m.fx, m.fy, m.fl), z1 = ground(m.tx, m.ty, m.tl);
    return { x: m.fx + (m.tx - m.fx) * f, y: m.fy + (m.ty - m.fy) * f, z: z0 + (z1 - z0) * f, layer: f < 0.5 ? m.fl : m.tl, f };
  }

  // Distances are physical metres; navigation costs only choose the route.
  rememberRoute(a, plan, goal = plan && plan.goal) {
    const point = i => ({ ...this.P(i), z: this.map.elev[i] - (a.layer === 'under' ? RULES.groundDepth : 0), layer: a.layer });
    a.navigation = goal == null ? null : { goal: point(goal), points: plan ? [point(this.idx(a.x,a.y)), ...plan.path.map(point)] : null };
    return plan;
  }
  distanceMetrics(a) {
    if (typeof a === 'string') a = this.agents.find(x => x.id === a);
    if (!a || !a.navigation) return null;
    const from = this.pos(a), nav = a.navigation;
    const length = (p,q) => Math.hypot((p.x-q.x)*this.cellSize,(p.y-q.y)*this.cellSize,p.z-q.z);
    const points = nav.points && [from, ...nav.points.slice(1)];
    return { from, goal: nav.goal, straight: length(from,nav.goal), route: points && points.slice(1).reduce((sum,p,i)=>sum+length(points[i],p),0), points };
  }

  /* ---- Movement cost (seconds per one-cell step) ---- */
  surfaceCost(type, a, b, speed) {
    if (!this.walkable(b)) return Infinity;
    const sa = this.map.surface[a], sb = this.map.surface[b], structure = STRUCT[sa] || STRUCT[sb];
    // Bridges and their stairs are entered and left only along the bridge axis (north-south).
    if (!bridgeStepAllowed(this.map, a, b)) return Infinity;
    const s = this.slope(a, b), R = RULES[type === 'rat' ? 'rat' : type];
    if (type !== 'rat' && !structure && Math.abs(s) > R.maxSlope) return Infinity;
    let t = this.cellSize / speed * (1 + 3 * Math.max(0, s) + 0.6 * Math.max(0, -s));
    if (type === 'robot' && sb === 'grass') t *= RULES.robot.grassFactor;
    return t;
  }
  underCost(b) {
    const k = this.under[b]; if (k === 'rock' || k === 'water') return Infinity;
    return this.cellSize / (k === 'soil' ? RULES.rat.digSpeed : RULES.rat.tunnelSpeed);
  }
  robotRisk(i) { return this.learning ? this.fleet.risk[i] + this.fleet.holeField[i] : 0; }

  search(start, cost, isGoal, maxCost = Infinity) {
    if (isGoal(start)) return { goal: start, cost: 0, path: [] };
    const dist = new Float64Array(this.n).fill(Infinity), prev = new Int32Array(this.n).fill(-1), heap = new Heap();
    dist[start] = 0; heap.push(0, start);
    while (heap.size) {
      const [d, i] = heap.pop(); if (d > dist[i]) continue; if (d > maxCost) return null;
      if (isGoal(i)) { const path = []; for (let k = i; k !== start; k = prev[k]) path.push(k); return { goal: i, cost: d, path: path.reverse() }; }
      for (const j of this.neighbors(i)) { const c = cost(i, j); if (!Number.isFinite(c)) continue; const nd = d + c; if (nd < dist[j]) { dist[j] = nd; prev[j] = i; heap.push(nd, j); } }
    }
    return null;
  }
  robotPath(a, goal, blocked = -1) {
    // Rats in sight right now add a short-lived penalty on top of the learned fleet map.
    const near = new Set();
    if (a.carrying) for (const r of this.visibleSurfaceAgents(a, 'rat', RULES.robot.vision, RULES.robot.eye)) { const c = this.cellOf(r); for (const j of [this.idx(c.x, c.y), ...this.neighbors(this.idx(c.x, c.y))]) near.add(j); }
    return this.rememberRoute(a, this.search(this.idx(a.x, a.y), (i, j) => j === blocked ? Infinity : this.surfaceCost('robot', i, j, RULES.robot.speed) * (a.carrying ? 1 + RULES.robot.riskWeight * this.robotRisk(j) + (near.has(j) && j !== goal ? 6 : 0) : 1), i => i === goal), goal);
  }
  ratSurfacePath(a, isGoal, maxCost) {
    return this.rememberRoute(a, this.search(this.idx(a.x, a.y), (i, j) => this.surfaceCost('rat', i, j, RULES.rat.surfaceSpeed) * (1 + 0.6 * this.colony.danger[j]), isGoal, maxCost));
  }
  ratUnderPath(a, isGoal, maxCost) { return this.rememberRoute(a, this.search(this.idx(a.x, a.y), (i, j) => this.underCost(j), isGoal, maxCost)); }

  startMove(a, j, dur, layer = a.layer) {
    const p = this.P(j);
    if (!a.navigation || !a.navigation.points) this.rememberRoute(a, {goal:j,path:[j]});
    if (layer !== a.layer) {
      this.rememberRoute(a, {goal:j,path:[]});
      const target = {...a.navigation.goal, layer, z:this.map.elev[j]-(layer==='under'?RULES.groundDepth:0)};
      a.navigation.goal=target; a.navigation.points.push(target);
    }
    a.move = { fx: a.x, fy: a.y, fl: a.layer, tx: p.x, ty: p.y, tl: layer, t: 0, dur: Math.max(0.25, dur) };
    if (p.x !== a.x || p.y !== a.y) a.heading = Math.atan2(p.y - a.y, p.x - a.x);
  }
  arrive(a) {
    const m = a.move; if (m.fl === 'surface' && m.tl === 'surface') a.distance += this.cellSize;
    a.x = m.tx; a.y = m.ty; a.layer = m.tl; a.move = null;
    const i = this.idx(a.x, a.y);
    if (a.navigation && a.navigation.points) {
      const k=a.navigation.points.findIndex(p=>p.x===a.x && p.y===a.y && p.layer===a.layer);
      if(k>=0)a.navigation.points=a.navigation.points.slice(k);
    }
    if (a.layer === 'under' && this.under[i] === 'soil') this.under[i] = 'tunnel';
    const last = a.trail[a.trail.length - 1];
    if (!last || last.x !== a.x || last.y !== a.y || last.layer !== a.layer) { a.trail.push({ x: a.x, y: a.y, layer: a.layer }); if (a.trail.length > 400) a.trail.shift(); }
  }
  climb(a, toLayer) { this.startMove(a, this.idx(a.x, a.y), RULES.rat.climbTime, toLayer); }

  /* ---- Perception: range in cells, line of sight blocked by buildings and by terrain above the eye line ---- */
  canSee(a, tx, ty, range, eye) {
    const dx = tx - a.x, dy = ty - a.y; if (Math.hypot(dx, dy) > range + 0.5) return false;
    const steps = Math.max(Math.abs(dx), Math.abs(dy)); if (!steps) return true;
    const h0 = this.map.elev[this.idx(a.x, a.y)] + eye, h1 = this.map.elev[this.idx(tx, ty)] + 0.3;
    for (let s = 1; s < steps; s++) {
      const t = s / steps, x = Math.round(a.x + dx * t), y = Math.round(a.y + dy * t), i = this.idx(x, y);
      if (BUILDING[this.map.surface[i]]) return false;
      if (this.map.elev[i] > h0 + (h1 - h0) * t) return false;
    }
    return true;
  }
  visibleSurfaceAgents(a, type, range, eye) {
    return this.agents.filter(b => b.type === type && b.layer === 'surface' && (!b.move || b.move.tl === 'surface') && this.canSee(a, this.cellOf(b).x, this.cellOf(b).y, range, eye));
  }
  visibleHoles(a, range, eye) { const out = []; for (const [i, h] of this.holes) if (this.canSee(a, h.x, h.y, range, eye)) out.push(i); return out; }

  bump(arr, i, v, radius, cap) {
    const c = this.P(i);
    for (let y = c.y - radius; y <= c.y + radius; y++) for (let x = c.x - radius; x <= c.x + radius; x++) {
      if (!this.inside(x, y)) continue; const d = Math.abs(x - c.x) + Math.abs(y - c.y); if (d > radius) continue;
      const j = this.idx(x, y); arr[j] = Math.min(cap, arr[j] + v / (1 + d));
    }
  }
  rebuildHoleField() {
    const f = this.fleet.holeField; f.fill(0);
    for (const i of this.fleet.knownHoles) { const c = this.P(i);
      for (let y = c.y - 2; y <= c.y + 2; y++) for (let x = c.x - 2; x <= c.x + 2; x++) { if (!this.inside(x, y)) continue; const d = Math.abs(x - c.x) + Math.abs(y - c.y); if (d <= 2) f[this.idx(x, y)] += 2 / (1 + d); } }
  }
  senseRobot(a) {
    const R = RULES.robot; let changed = false;
    for (const r of this.visibleSurfaceAgents(a, 'rat', R.vision, R.eye)) { const c = this.cellOf(r); this.bump(this.fleet.risk, this.idx(c.x, c.y), 0.5, 1, RULES.learn.riskCap); this.fleet.sightings++; }
    for (const i of this.visibleHoles(a, R.vision, R.eye)) if (!this.fleet.knownHoles.has(i)) { this.fleet.knownHoles.add(i); changed = true; }
    for (const i of [...this.fleet.knownHoles]) { const p = this.P(i); if (!this.holes.has(i) && this.canSee(a, p.x, p.y, R.vision, R.eye)) { this.fleet.knownHoles.delete(i); changed = true; } }
    if (changed) this.rebuildHoleField();
  }

  /* ---- Orders and dispatch ---- */
  robotOrders(a) {
    const orders=this.orders.filter(o=>o.robot===a.id&&(o.status==='assigned'||o.status==='carrying'));
    if(a.order && !FINAL[a.order.status] && !orders.includes(a.order))orders.push(a.order);
    return orders;
  }
  syncRobotLoad(a) {
    const orders=this.robotOrders(a);a.orders=orders.map(o=>o.id);a.meals=orders.filter(o=>o.status==='carrying').map(o=>o.id);
    a.carrying=a.meals.length>0;
    if(a.order&&!orders.includes(a.order))a.order=null;
    return orders;
  }
  nextRobotOrder(a) {
    const start=this.idx(a.x,a.y),orders=this.syncRobotLoad(a),candidates=[];
    for(const o of orders){const goal=o.status==='carrying'?o.house.door:o.restaurant.door;
      const plan=this.search(start,(i,j)=>this.surfaceCost('robot',i,j,RULES.robot.speed)*(a.carrying?1+RULES.robot.riskWeight*this.robotRisk(j):1),i=>i===goal);
      if(plan)candidates.push({o,cost:plan.cost});
    }
    candidates.sort((a,b)=>a.cost-b.cost||a.o.deadline-b.o.deadline||a.o.id.localeCompare(b.o.id));
    return candidates[0]?.o||null;
  }
  finishOrder(o, status) {
    if(!o||FINAL[o.status])return;
    o.status = status; o.doneAt = this.time;
    if(this.benchmarkOrders.length<20){
      this.benchmarkOrders.push({status,latency:o.doneAt-o.createdAt});
      if(this.benchmarkOrders.length===20){
        const orders=this.benchmarkOrders,delivered=orders.filter(o=>o.status==='delivered');
        const metrics={sampleSize:orders.length,time:this.time,delivered:delivered.length,stolen:orders.filter(o=>o.status==='stolen').length,timeout:orders.filter(o=>o.status==='timeout').length,successRate:delivered.length/orders.length,avgTime:delivered.length?delivered.reduce((sum,o)=>sum+o.latency,0)/delivered.length:null};
        this.benchmarkResult=Object.freeze({...metrics,fitness:fitness(metrics)});
      }
    }
    if(o.robot){const r=this.robots.find(a=>a.id===o.robot);if(r){if(r.order===o){r.order=null;r.path=[];r.navigation=null;if(!['charging','toCharge'].includes(r.state))r.state='idle';}this.syncRobotLoad(r);}}
  }
  updateOrders() {
    for (const o of this.orders) {
      if (o.status === 'scheduled' && this.time >= o.createdAt) { o.status = 'waiting'; this.event('order', o.id + ' new order · ' + o.house.name + ' ← ' + o.restaurant.name, [], o.house.doorP); }
      if ((o.status === 'waiting' || o.status === 'assigned' || o.status === 'carrying') && this.time >= o.deadline) {
        this.finishOrder(o, 'timeout'); this.event('timeout', o.id + ' timed out · order failed', [], o.house.doorP);
      }
    }
    for (const o of this.orders) {
      if (o.status !== 'waiting' || this.time < o.checkAt) continue;
      const idle = this.robots.filter(r => r.state!=='charging' && r.state!=='toCharge' && (r.energy??100)>20).sort((a, b) => manhattan(a, o.restaurant.doorP) - manhattan(b, o.restaurant.doorP) || (a.id < b.id ? -1 : 1));
      let assigned = false;
      for (const r of idle) {
        if (this.search(this.idx(r.x,r.y),(i,j)=>this.surfaceCost('robot',i,j,RULES.robot.speed),i=>i===o.restaurant.door) && this.search(o.restaurant.door, (i, j) => this.surfaceCost('robot', i, j, 1), i => i === o.house.door)) {
          o.status = 'assigned'; o.robot = r.id; o.unreachable = false; this.syncRobotLoad(r); assigned = true;
          this.event('assign', r.id + ' takes ' + o.id, [r]); break;
        }
      }
      if (!assigned) { if (idle.length) o.unreachable = true; o.checkAt = this.time + 5; }
    }
  }

  /* ---- Agent decisions; called only when an agent is between cells and not busy ---- */
  thinkRobot(a) {
    a.navigation=null;
    const here = this.idx(a.x, a.y);
    const o=this.nextRobotOrder(a);a.order=o;
    if(!['charging','toCharge'].includes(a.state))a.state=o?(o.status==='carrying'?'delivering':'toRestaurant'):'idle';
    let goal = null;
    if(this.chargers.length && ((a.energy??100)<=0 || (!this.robotOrders(a).length&&(a.energy??100)<25) || a.state==='toCharge' || a.state==='charging')){
      goal=this.chargers.slice().sort((i,j)=>manhattan(a,this.P(i))-manhattan(a,this.P(j)))[0];a.state='toCharge';
      if(here===goal){a.state='charging';this.rememberRoute(a,{goal,path:[]});a.busy=RULES.tick;a.busyKind='charge';return;}
    }
    if (goal!=null) {}
    else if (o && a.state === 'toRestaurant') goal = o.restaurant.door;
    else if (o && a.state === 'delivering') goal = o.house.door;
    else if (!o) { const near = this.restaurants.slice().sort((p, q) => manhattan(a, p.doorP) - manhattan(a, q.doorP))[0]; goal = near ? near.door : null; a.state = 'idle'; }
    if (goal == null) { a.busy = RULES.tick; a.busyKind = 'wait'; return; }
    if (here === goal) {
      this.rememberRoute(a,{goal,path:[]});
      if (o && a.state === 'toRestaurant') { a.pickupOrder=o.id;a.busy = RULES.robot.prepTime; a.busyKind = 'pickup'; this.icon(a, '🍱 PICKUP', 2); }
      else if (o && a.state === 'delivering') {
        this.finishOrder(o,'delivered');this.syncRobotLoad(a);a.state='idle';
        this.icon(a, '✓ DELIVERED', 2); this.event('delivery', a.id + ' delivered ' + o.id + ' in ' + Math.round(o.doneAt - o.createdAt) + 's', [a], o.house.doorP);
      } else { a.busy = 1; a.busyKind = 'wait'; }
      return;
    }
    const occupied = new Set(this.people.map(p => { const c = this.cellOf(p); return this.idx(c.x, c.y); }));
    let plan = this.robotPath(a, goal, a.wait > RULES.robot.yieldLimit ? a.blockedCell : -1);
    if (!plan) plan = this.robotPath(a, goal);
    if (!plan || !plan.path.length) { a.busy = 1; a.busyKind = 'stuck'; a.path = []; return; }
    a.path = plan.path; const next = plan.path[0];
    if (occupied.has(next)) { // Rule: robots yield to pedestrians.
      if (a.wait === 0) this.stats.yields++;
      a.wait += RULES.tick; a.blockedCell = next; a.busy = RULES.tick; a.busyKind = 'yield'; if (a.wait <= RULES.tick) this.icon(a, '⏸ YIELD', 1.2); return;
    }
    a.wait = 0; a.startCell = here;
    const boost = 1;
    this.startMove(a, next, this.surfaceCost('robot', here, next, RULES.robot.speed * boost));
  }
  finishRobotBusy(a) {
    const order=this.robotOrders(a).find(o=>o.id===a.pickupOrder)||a.order;
    if(a.busyKind==='pickup'&&order?.status==='assigned'){
      order.status='carrying';order.pickedAt=this.time;a.pickupOrder=null;this.syncRobotLoad(a);a.state='delivering';
      this.event('pickup',a.id+' picked up '+order.id,[a]);
    }
  }

  thinkPerson(a) {
    a.navigation=null;
    const R = RULES.person, here = this.idx(a.x, a.y);
    // Perception: rats first (chase), then holes (plug).
    const rats = this.visibleSurfaceAgents(a, 'rat', R.vision, R.eye).filter(r => r.state !== 'flee');
    if (rats.length && a.state !== 'chase') { const r = rats.sort((p, q) => euclid(a, this.cellOf(p)) - euclid(a, this.cellOf(q)))[0]; a.state = 'chase'; a.target = r.id; a.since = this.time; this.icon(a, '👀 RAT!', 1.2); }
    if (a.state === 'chase') {
      const r = this.agents.find(b => b.id === a.target);
      if (!r || r.layer !== 'surface' || r.state === 'flee' || this.time - a.since > R.chaseGiveUp) { a.state = 'wander'; a.target = null; }
      else {
        const c = this.cellOf(r), goal = this.idx(c.x, c.y), plan = this.rememberRoute(a,this.search(here, (i, j) => this.surfaceCost('person', i, j, R.chaseSpeed), i => i === goal, 60),goal);
        if (plan && plan.path.length) { a.path = plan.path; this.startMove(a, plan.path[0], this.surfaceCost('person', here, plan.path[0], R.chaseSpeed)); return; }
        a.state = 'wander';
      }
    }
    if (a.state !== 'toHole') {
      const holes = this.visibleHoles(a, R.vision, R.eye);
      if (holes.length) { a.state = 'toHole'; a.target = holes.sort((p, q) => euclid(a, this.P(p)) - euclid(a, this.P(q)))[0]; this.icon(a, '🕳 HOLE!', 1.2); }
    }
    if (a.state === 'toHole') {
      if (!this.holes.has(a.target)) { a.state = 'wander'; a.target = null; }
      else if (here === a.target) { a.busy = R.plugTime; a.busyKind = 'plug'; this.icon(a, '🧱 PLUG', R.plugTime); return; }
      else {
        const goal = a.target, plan = this.rememberRoute(a,this.search(here, (i, j) => this.surfaceCost('person', i, j, R.speed), i => i === goal, 120),goal);
        if (plan && plan.path.length) { a.path = plan.path; this.startMove(a, plan.path[0], this.surfaceCost('person', here, plan.path[0], R.speed)); return; }
        a.state = 'wander'; a.target = null;
      }
    }
    // Random walk with momentum: keep heading 70% of the time, avoid reversing unless at a dead end.
    const opts = DIRS.map((d, k) => ({ k, j: this.inside(a.x + d[0], a.y + d[1]) ? this.idx(a.x + d[0], a.y + d[1]) : -1 }))
      .filter(o => o.j >= 0 && Number.isFinite(this.surfaceCost('person', here, o.j, R.speed)));
    if (!opts.length) { a.busy = 1; a.busyKind = 'wait'; return; }
    const forward = opts.find(o => o.k === a.dir), noBack = opts.filter(o => o.k !== (a.dir + 2) % 4);
    const pick = forward && this.rng() < 0.7 ? forward : (noBack.length ? noBack : opts)[Math.floor(this.rng() * (noBack.length ? noBack.length : opts.length))];
    a.dir = pick.k; a.path = [pick.j];
    this.startMove(a, pick.j, this.surfaceCost('person', here, pick.j, R.speed));
  }
  finishPersonBusy(a) {
    if (a.busyKind === 'plug' && this.holes.has(a.target)) {
      const h = this.holes.get(a.target); this.holes.delete(a.target); this.stats.holesPlugged++;
      this.plugLog.push({ x: h.x, y: h.y, at: this.time }); if (this.plugLog.length > 40) this.plugLog.shift();
      this.event('plug', a.id + ' plugged a hole at (' + h.x + ',' + h.y + ')', [a], h);
      a.state = 'wander'; a.target = null;
    }
  }

  nearestRestaurantInSmell(a) {
    return this.restaurants.map(r => ({ r, d: euclid(a, r) })).filter(o => o.d <= RULES.rat.smell).sort((p, q) => p.d - q.d)[0]?.r || null;
  }
  chooseDigSite(a, rest) {
    const R = RULES.rat, c = rest.doorP; let best = -1, score = Infinity;
    for (let y = c.y - R.digRadius; y <= c.y + R.digRadius; y++) for (let x = c.x - R.digRadius; x <= c.x + R.digRadius; x++) {
      if (!this.inside(x, y)) continue; const i = this.idx(x, y);
      if (!this.diggable(i) || this.holes.has(i)) continue;
      const s = Math.abs(manhattan({ x, y }, c) - 3) + 2 * this.colony.danger[i] - 1.5 * this.colony.food[i] + this.rng() * 0.8;
      if (s < score) { score = s; best = i; }
    }
    return best;
  }
  thinkRat(a) {
    a.navigation=null;
    const R = RULES.rat, here = this.idx(a.x, a.y);
    if (a.layer === 'under') {
      if (a.state === 'nest' || a.state === 'home') {
        if (this.nests.has(here) && a.state === 'home') { a.state = 'nest'; a.carrying = false; a.busy = R.restMin + this.rng() * (R.restMax - R.restMin); a.busyKind = 'rest'; return; }
        const rest = a.state === 'nest' ? this.nearestRestaurantInSmell(a) : null;
        if (rest) { // Smells a restaurant: nearest hole first, otherwise dig one near the restaurant door.
          a.target = rest.id; a.home = rest.id;
          const hole = this.ratUnderPath(a, i => this.holes.has(i) && euclid(this.P(i), rest) <= R.smell, 90);
          if (hole) { a.state = 'toHole'; a.goal = hole.goal; }
          else { const site = this.chooseDigSite(a, rest); if (site < 0) { a.busy = 10; a.busyKind = 'rest'; return; } a.state = 'toDig'; a.goal = site; }
        } else { // Aggregation rule: wander back to the nearest nest.
          const plan = this.ratUnderPath(a, i => this.nests.has(i), 400);
          if (plan && plan.path.length) { a.state = 'home'; this.startMove(a, plan.path[0], this.underCost(plan.path[0])); return; }
          a.state = 'nest'; a.busy = R.restMin; a.busyKind = 'rest'; return;
        }
      }
      if (a.state === 'toHole' || a.state === 'toDig') {
        if (a.state === 'toHole' && !this.holes.has(a.goal)) { this.bump(this.colony.danger, a.goal, 1.5, 1, 6); a.state = 'nest'; return this.thinkRat(a); }
        if (here === a.goal) {
          if (a.state === 'toHole') { a.state = 'forage'; a.anchor = this.P(here); a.forageUntil = this.time + R.forageTime; this.climb(a, 'surface'); return; }
          a.busy = R.holeDigTime; a.busyKind = 'dig'; this.icon(a, '⛏ DIG', R.holeDigTime); return;
        }
        const goal = a.goal, plan = this.ratUnderPath(a, i => i === goal, 600);
        if (!plan || !plan.path.length) { a.state = 'nest'; a.busy = 5; a.busyKind = 'rest'; return; }
        this.startMove(a, plan.path[0], this.underCost(plan.path[0])); return;
      }
      a.state = 'home'; return;
    }
    // On the surface.
    if (a.state === 'flee' || a.state === 'return') {
      if (this.holes.has(here)) { a.state = 'home'; this.climb(a, 'under'); return; }
      const plan = this.ratSurfacePath(a, i => this.holes.has(i), a.state === 'flee' ? R.fleeMaxCost : 200);
      if (plan && plan.path.length) { const sp = a.state === 'flee' ? R.fleeSpeed : R.surfaceSpeed; this.startMove(a, plan.path[0], this.surfaceCost('rat', here, plan.path[0], sp)); return; }
      if (this.diggable(here)) { a.busy = R.emergencyDigTime; a.busyKind = 'edig'; this.icon(a, '⛏ DIG!', R.emergencyDigTime); return; }
      const step = this.neighbors(here).filter(j => this.walkable(j)).sort((p, q) => euclid(this.P(q), a.threat || a) - euclid(this.P(p), a.threat || a))[0];
      if (step != null) { this.startMove(a, step, this.surfaceCost('rat', here, step, R.fleeSpeed)); return; }
      a.busy = 1; a.busyKind = 'wait'; return;
    }
    // Forage: chase a meal-carrying robot inside smell range, otherwise loiter near the restaurant door.
    if (a.carrying || this.time > a.forageUntil) { a.state = 'return'; return this.thinkRat(a); }
    const prey = this.robots.filter(r => r.carrying && r.layer === 'surface').map(r => ({ r, c: this.cellOf(r) })).filter(o => euclid(a, o.c) <= R.huntRange).sort((p, q) => euclid(a, p.c) - euclid(a, q.c))[0];
    if (prey) {
      const goal = this.idx(prey.c.x, prey.c.y); this.bump(this.colony.food, goal, 0.15, 0, 6);
      const plan = this.ratSurfacePath(a, i => i === goal, 60);
      if (plan && plan.path.length) { a.mode = 'hunt'; this.startMove(a, plan.path[0], this.surfaceCost('rat', here, plan.path[0], R.surfaceSpeed)); return; }
    }
    a.mode = 'loiter';
    // Loiter around the hole it came out of (rats keep an escape route close), drawn toward learned food spots.
    const anchor = a.anchor || (this.restaurants.find(r => r.id === a.home) || this.restaurants[0]).doorP;
    const opts = this.neighbors(here).filter(j => this.walkable(j) && !this.restaurantDoors.has(j));
    if (!opts.length) { a.busy = 1; a.busyKind = 'wait'; return; }
    const score = j => -manhattan(this.P(j), anchor) * (manhattan(a, anchor) > 2 ? 1.5 : 0.2) + this.colony.food[j] - this.colony.danger[j] + this.rng() * 1.2;
    const pick = opts.sort((p, q) => score(q) - score(p))[0];
    this.startMove(a, pick, this.surfaceCost('rat', here, pick, R.surfaceSpeed) * 1.4);
  }
  finishRatBusy(a) {
    const here = this.idx(a.x, a.y);
    if (a.busyKind === 'dig' || a.busyKind === 'edig') {
      if (!this.holes.has(here)) { this.holes.set(here, { x: a.x, y: a.y, by: a.id, at: this.time }); this.stats.holesDug++; this.event('dig', a.id + (a.busyKind === 'edig' ? ' dug an emergency hole' : ' dug a new hole') + ' (' + a.x + ',' + a.y + ')', [a], { x: a.x, y: a.y }); }
      if (a.busyKind === 'dig') { a.state = 'forage'; a.anchor = { x: a.x, y: a.y }; a.forageUntil = this.time + RULES.rat.forageTime; this.climb(a, 'surface'); }
      else { a.state = 'home'; this.climb(a, 'under'); }
    }
  }

  /* ---- Contacts: Manhattan distance ≤ 1 on the surface, once per pair until cooldown ---- */
  touching(a, b) { const p = this.cellOf(a), q = this.cellOf(b); return p.layer === 'surface' && q.layer === 'surface' && manhattan(p, q) <= RULES.contact.range; }
  ready(id) { const t = this.contacts.get(id); return t == null || this.time >= t; }
  interactions() {
    for (const p of this.people) for (const r of this.rats) {
      const id = 'shoo:' + p.id + ':' + r.id;
      if (r.state === 'flee' || r.busyKind === 'edig' || !this.ready(id) || !this.touching(p, r)) continue;
      this.contacts.set(id, this.time + RULES.contact.cooldown);
      const c = this.cellOf(r); r.state = 'flee'; r.threat = { x: p.x, y: p.y }; r.mode = null;
      if (r.busy > 0 && r.busyKind !== 'edig') { r.busy = 0; r.busyKind = null; }
      this.bump(this.colony.danger, this.idx(c.x, c.y), 3, 1, 6);
      p.state = 'wander'; p.target = null; this.stats.shoos++;
      this.icon(p, '👊 SHOO', 1.5); this.icon(r, '💨 RUN!', 2);
      this.event('shoo', p.id + ' shoos ' + r.id + ' · rat runs for a hole', [p, r], c);
    }
    for (const d of this.robots) for (const r of this.rats) {
      const id = 'steal:' + r.id + ':' + d.id;
      if (!d.carrying || r.state !== 'forage' || r.carrying || !this.ready(id) || !this.touching(d, r)) continue;
      const o=this.robotOrders(d).filter(o=>o.status==='carrying').sort((a,b)=>(a.pickedAt??0)-(b.pickedAt??0)||a.id.localeCompare(b.id))[0],c=this.cellOf(d),i=this.idx(c.x,c.y);
      if(!o)continue;
      if (this.restaurantDoors.has(i)) continue; // Staff guard the doorstep: no theft on a restaurant door cell.
      this.contacts.set(id, this.time + RULES.contact.cooldown);
      this.finishOrder(o, 'stolen'); r.carrying = true; this.stats.thefts++;
      this.bump(this.fleet.risk, i, 3, 2, RULES.learn.riskCap); this.bump(this.colony.food, i, 3, 1, 6);
      this.icon(d, '🍱 STOLEN!', 2.4); this.icon(r, '🍱 +1', 2.4);
      this.event('theft', r.id + ' stole ' + d.id + '’s ' + o.id + ' · order failed', [r, d], c);
    }
  }

  step(dt = RULES.tick) {
    if (this.done) return;
    const n = Math.max(1, Math.round(dt / RULES.tick));
    for (let k = 0; k < n && !this.done; k++) this.tick();
  }
  tick() {
    const dt = RULES.tick;
    for(const a of this.robots){if(a.state==='charging'){a.energy=Math.min(100,(a.energy??100)+dt*20);if(a.energy>=100){a.state=a.order?(a.carrying?'delivering':'toRestaurant'):'idle';a.busy=0;}}else a.energy=Math.max(0,(a.energy??100)-dt*(100/600));}
    this.time = Math.round((this.time + dt) * 100) / 100;
    if(this.continuous&&this.time>=this.nextOrderBatch*RULES.order.window){this.archiveOrders();this.makeOrders(this.nextOrderBatch++);}
    this.updateOrders();
    for (const a of this.robots) if (a.layer === 'surface') this.senseRobot(a);
    for (const a of this.agents) {
      if (a.busy > 0) {
        a.busy -= dt;
        if (a.busy <= 1e-9) { a.busy = 0; const kind = a.busyKind; if (a.type === 'robot') this.finishRobotBusy(a); else if (a.type === 'person') this.finishPersonBusy(a); else this.finishRatBusy(a); if (a.busyKind === kind) a.busyKind = null; }
        else continue;
      }
      if (a.move) { a.move.t += dt; if (a.move.t >= a.move.dur - 1e-9) this.arrive(a); else continue; }
      if (!a.move && a.busy <= 0) { if (a.type === 'robot') this.thinkRobot(a); else if (a.type === 'person') this.thinkPerson(a); else this.thinkRat(a); }
    }
    this.interactions();
    const fr = Math.pow(0.5, dt / RULES.learn.robotHalfLife), cr = Math.pow(0.5, dt / RULES.learn.ratHalfLife);
    for (let i = 0; i < this.n; i++) { this.fleet.risk[i] *= fr; this.colony.food[i] *= cr; this.colony.danger[i] *= cr; }
    const allIn = this.orders.every(o => this.time >= o.createdAt);
    if (!this.continuous&&((allIn && this.orders.every(o => FINAL[o.status])) || this.time >= RULES.maxTime)) {
      for (const o of this.orders) if (!FINAL[o.status]) this.finishOrder(o, 'timeout');
      this.done = true; this.event('end', 'Round over · success ' + pct(this.summary().successRate), []);
    }
  }
  runToEnd() { if(this.continuous)throw new Error('Continuous simulations have no end; advance with tick() or step().');while (!this.done) this.tick(); return this.summary(); }

  summary() {
    const by = s => this.archived[s]+this.orders.filter(o => o.status === s).length;
    const delivered = by('delivered'), stolen = by('stolen'), timeout = by('timeout'), finished = delivered + stolen + timeout;
    const times = this.orders.filter(o => o.status === 'delivered').map(o => o.doneAt - o.createdAt);
    return { time: this.time, total: this.orderCount, delivered, stolen, timeout, finished,
      active: this.orders.filter(o => o.status === 'waiting' || o.status === 'assigned' || o.status === 'carrying').length,
      successRate: finished ? delivered / finished : null,
      avgTime: delivered ? (this.archived.deliveryTime+times.reduce((s, t) => s + t, 0)) / delivered : null,
      holesOpen: this.holes.size, ...this.stats, robotDistance: this.robots.reduce((s, r) => s + r.distance, 0), done: this.done,
      houses: this.houses.length, restaurants: this.restaurants.length };
  }
  describeCell(x, y) {
    const i = this.idx(x, y), flat = k => this.map.surface[k] === 'road' || this.map.surface[k] === 'grass', slopes = flat(i) ? this.neighbors(i).filter(flat).map(j => Math.abs(this.slope(i, j))) : [];
    return { x, y, surface: this.map.surface[i], elevation: this.map.elev[i], maxSlope: Math.max(0, ...slopes), underground: this.under[i],
      hole: this.holes.has(i), robotRisk: +this.robotRisk(i).toFixed(2), robotKnowsHole: this.fleet.knownHoles.has(i),
      ratFood: +this.colony.food[i].toFixed(2), ratDanger: +this.colony.danger[i].toFixed(2),
      building: this.buildingAt.get(i) || null };
  }
}
const FINAL = { delivered: true, stolen: true, timeout: true };
const pct = v => v == null ? '—' : Math.round(v * 100) + '%';

/* ---------- Evaluation and automated evolution ---------- */
function fitness(m) { return m.successRate == null ? -Infinity : m.successRate * 100 - (m.avgTime ?? RULES.order.patience) / 10; }
function evaluate(map, { orderSeeds = [7, 8], learning = true } = {}) {
  const runs = orderSeeds.map(s => new LabSim(map, { orderSeed: s, agentSeed: s + 4, learning }).runToEnd());
  const sum = k => runs.reduce((s, r) => s + (r[k] || 0), 0);
  const delivered = sum('delivered'), finished = sum('finished');
  const times = runs.filter(r => r.avgTime != null);
  const out = { runs: runs.length, delivered, stolen: sum('stolen'), timeout: sum('timeout'), finished,
    successRate: finished ? delivered / finished : null,
    avgTime: times.length ? times.reduce((s, r) => s + r.avgTime * r.delivered, 0) / Math.max(1, times.reduce((s, r) => s + r.delivered, 0)) : null,
    holesDug: sum('holesDug'), holesPlugged: sum('holesPlugged'), thefts: sum('thefts') };
  out.fitness = fitness(out); return out;
}
/* Hill-climbing: epoch 0 generates a map; each later epoch mutates the best map so far, evaluates it, keeps it if fitter. */
function* evolve({ seed = 1, epochs = 10, orderSeeds = [7, 8], relief = 6, start = null, learning = true } = {}) {
  let best = start ? cloneMap(start) : generateMap(seed, { relief }), bestScore = evaluate(best, { orderSeeds, learning });
  yield { epoch: 0, map: best, metrics: bestScore, accepted: true, best, bestMetrics: bestScore };
  for (let e = 1; e < epochs; e++) {
    const cand = mutateMap(best, seed * 1000 + e), m = evaluate(cand, { orderSeeds, learning }), accepted = m.fitness > bestScore.fitness;
    if (accepted) { best = cand; bestScore = m; }
    yield { epoch: e, map: cand, metrics: m, accepted, best, bestMetrics: bestScore };
  }
}

// Rectangle editing is atomic: a water selection must leave buildings, entrances and bridges intact.
function editWaterRegion(map,start,end,water=true){
  if(![start.x,start.y,end.x,end.y].every(Number.isInteger))return {error:'Select a region inside the map.'};
  const x0=Math.min(start.x,end.x),x1=Math.max(start.x,end.x),y0=Math.min(start.y,end.y),y1=Math.max(start.y,end.y);
  if(x0<0||y0<0||x1>=map.w||y1>=map.h)return {error:'Select a region inside the map.'};
  const doors=new Set();
  for(const block of map.blocks||[]){const cells=[];for(let y=block.y;y<block.y+block.d;y++)for(let x=block.x;x<block.x+block.w;x++)cells.push(y*map.w+x);const door=buildingDoor(map,cells);if(door!=null)doors.add(door);}
  const cells=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*map.w+x;
    if(['house','restaurant','facility','bridge','stairs'].includes(map.surface[i])||doors.has(i))return {error:'Keep the selection clear of buildings, entrances and bridges.'};
    cells.push(i);
  }
  const next=cloneMap(map);let changed=false;
  for(const i of cells){
    if(water&&next.surface[i]!=='water'){next.surface[i]='water';next.under[i]='water';next.elev[i]=0;changed=true;}
    else if(!water&&next.surface[i]==='water'){next.surface[i]='road';next.under[i]='soil';next.elev[i]=0;changed=true;}
  }
  if(changed)delete next.river;
  return {map:next,changed,cells};
}
// Continuous brush strokes interpolate missed pointer samples and skip protected cells.
function paintWaterStroke(map,points,water=true){
  const protectedCells=new Set();
  for(const block of map.blocks||[]){const cells=[];for(let y=block.y;y<block.y+block.d;y++)for(let x=block.x;x<block.x+block.w;x++){const i=y*map.w+x;cells.push(i);protectedCells.add(i);}const door=buildingDoor(map,cells);if(door!=null)protectedCells.add(door);}
  const next=cloneMap(map),changed=new Set();
  const dab=(x,y)=>{
    if(x<0||y<0||x>=map.w||y>=map.h)return;const i=y*map.w+x,s=next.surface[i];
    if(protectedCells.has(i)||['bridge','stairs','house','restaurant','facility'].includes(s))return;
    if(water&&s!=='water'){next.surface[i]='water';next.under[i]='water';next.elev[i]=0;changed.add(i);}
    else if(!water&&s==='water'){next.surface[i]='road';next.under[i]='soil';next.elev[i]=0;changed.add(i);}
  };
  let previous=null;
  for(const point of points){
    if(!Number.isInteger(point.x)||!Number.isInteger(point.y)){previous=null;continue;}
    const from=previous||point,steps=Math.max(Math.abs(point.x-from.x),Math.abs(point.y-from.y),1);
    for(let k=0;k<=steps;k++)dab(Math.round(from.x+(point.x-from.x)*k/steps),Math.round(from.y+(point.y-from.y)*k/steps));previous=point;
  }
  if(changed.size)delete next.river;
  return {map:next,changed:changed.size>0,cells:[...changed]};
}
function planBridge(map,x,y){
  const i=y*map.w+x;if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=map.w||y>=map.h||map.surface[i]!=='water')return {error:'Point at water between two banks.'};
  const candidates=[];
  for(const [axis,dx,dy] of [['x',1,0],['y',0,1]]){
    const cells=new Set([i]),banks=[];let valid=true;
    for(const sign of [-1,1]){
      let xx=x,yy=y,land=false;
      for(let k=0;k<16;k++){
        xx+=dx*sign;yy+=dy*sign;if(xx<0||yy<0||xx>=map.w||yy>=map.h)break;
        const j=yy*map.w+xx,s=map.surface[j];
        if(s==='water'){cells.add(j);continue;}
        if(s==='road'||s==='grass'){banks.push(j);land=true;}break;
      }
      if(!land)valid=false;
    }
    if(valid&&cells.size<=12)candidates.push({axis,cells:[...cells].sort((a,b)=>a-b),banks});
  }
  candidates.sort((a,b)=>a.cells.length-b.cells.length);
  return candidates[0]||{error:'A bridge needs clear banks on both ends and a span of at most 12 cells.'};
}
function placeBridge(map,x,y){
  const plan=planBridge(map,x,y);if(plan.error)return plan;
  const next=cloneMap(map);for(const i of plan.cells){next.surface[i]='bridge';next.elev[i]=.48;next.under[i]='water';}
  next.customBridges||=[];next.customBridges.push({...plan,id:'bridge-'+(next.customBridges.length+1)});delete next.river;
  return {map:next,changed:true,bridge:plan};
}
function randomizeMap(seed){
  const rng=mulberry32(seed^0x7f4a7c15),map=generateMap(seed,{relief:0});
  const old=map.blocks;map.blocks=old.filter(()=>rng()<.72);if(map.blocks.length<10)map.blocks=old.slice(0,10);
  for(const b of old)for(let y=b.y;y<b.y+b.d;y++)for(let x=b.x;x<b.x+b.w;x++)map.surface[y*map.w+x]='road';
  const shuffled=map.blocks.slice().sort((a,b)=>a.x-b.x);for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
  const kitchens=2+Math.floor(rng()*Math.min(5,shuffled.length-4)),facilities=1+Math.floor(rng()*Math.min(7,shuffled.length-kitchens-2));
  shuffled.forEach((b,i)=>{b.role=i<kitchens?'restaurant':i<kitchens+facilities?'facility':'house';if(b.role==='facility')b.kind=i%2?'park':'toilet';});paintBlocks(map);protectNests(map);
  for(let i=0;i<map.surface.length;i++){if(map.surface[i]==='bridge'){map.surface[i]='water';map.elev[i]=0;}else if(map.surface[i]==='stairs'){map.surface[i]='road';map.elev[i]=0;}}
  delete map.customBridges;delete map.river;
  let result=map;
  for(let k=0,n=2+Math.floor(rng()*7);k<n;k++){
    const x=Math.floor(rng()*map.w),y=Math.floor(rng()*map.h),end={x:Math.min(map.w-1,x+Math.floor(rng()*4)),y:Math.min(map.h-1,y+Math.floor(rng()*3))};result=paintWaterStroke(result,[{x,y},end]).map;
  }
  for(let k=0,n=1+Math.floor(rng()*4);k<n;k++){
    const candidates=[];for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++)if(!planBridge(result,x,y).error)candidates.push({x,y});
    if(!candidates.length)break;const p=candidates[Math.floor(rng()*candidates.length)];result=placeBridge(result,p.x,p.y).map;
  }
  result.actorCounts={robot:1+Math.floor(rng()*8),person:2+Math.floor(rng()*14),rat:2+Math.floor(rng()*18)};return result;
}
const api = { RULES, INFLUENCES, TOWN, LabSim, townMap, generateMap, randomizeMap, mutateMap, cloneMap, blankMap, roadsConnected, walkConnected, riverClearance, RIVER_CLEARANCE, MAX_ACTOR_COUNT, validActorCounts, editWaterRegion, paintWaterStroke, planBridge, placeBridge, buildingDoor, paintBlocks, flattenBlocks, protectNests, evaluate, evolve, fitness, mulberry32, MUTATIONS, pct };
if (typeof module !== 'undefined') module.exports = api; else root.BluehavenLab = api;
})(typeof window !== 'undefined' ? window : globalThis);
