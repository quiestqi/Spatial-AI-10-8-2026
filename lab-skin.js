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
  // Bundled and preloaded by index.html: works offline and on GitHub Pages.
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
// Nine-slice SVG keeps every corner step and border stroke at an integer CSS pixel size.
const FRAME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40" shape-rendering="crispEdges"><path fill="#344f68" fill-rule="evenodd" d="M12 0H28V3H33V6H37V11H40V29H37V34H33V37H28V40H12V37H7V34H3V29H0V11H3V6H7V3H12Z M13 2H27V5H32V8H35V12H38V28H35V32H32V35H27V38H13V35H8V32H5V28H2V12H5V8H8V5H13Z"/><path fill="none" stroke="#d9e5d9" stroke-width="1" d="M14 3H26V6H31V9H34V13H37V27H34V31H31V34H26V37H14V34H9V31H6V27H3V13H6V9H9V6H14Z"/></svg>`;
const FRAME_URL = 'url("data:image/svg+xml,' + encodeURIComponent(FRAME_SVG) + '")';
const PIXEL_CSS = `
@font-face{font-family:'Jersey 25';font-style:normal;font-weight:400;font-display:swap;src:url('assets/fonts/jersey-25-latin.woff2') format('woff2'),url('https://fonts.gstatic.com/s/jersey25/v4/ll8-K2eeXj2tAs6F9BX4IIoN.woff2') format('woff2')}
body.lab-mode{--ink:#34475e;--ink2:#435f79;--muted:#566b80;--glass:#fff9e9;--hair:#667c9a;--edge:#344f68;--display:'Jersey 25',monospace;--text:'Jersey 25',monospace;--mono:'Jersey 25',monospace;background:#d8eaf7;font-family:'Jersey 25',monospace!important;font-size:18px}
body.lab-mode *,body.lab-mode input,body.lab-mode button,body.lab-mode select{font-family:'Jersey 25',monospace!important;font-synthesis:none;font-weight:400!important}
body.lab-mode .lab-panel,body.lab-mode .lab-performance{
 background:linear-gradient(#b1e5df 0 53px,#65b5b5 53px 56px,#fff9e9 56px)!important;border:14px solid transparent!important;border-image-source:${FRAME_URL}!important;border-image-slice:14 fill!important;border-image-width:14px!important;border-image-repeat:stretch!important;border-radius:0!important;box-shadow:none!important;padding:12px 12px 14px!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;isolation:isolate;overflow-x:hidden}
body.lab-mode .lab-panel,body.lab-mode .lab-performance,body.lab-mode .lab-heat-card,body.lab-mode .compare-card,body.lab-mode .town-card{clip-path:polygon(12px 0,calc(100% - 12px) 0,calc(100% - 12px) 3px,calc(100% - 7px) 3px,calc(100% - 7px) 6px,calc(100% - 3px) 6px,calc(100% - 3px) 11px,100% 11px,100% calc(100% - 11px),calc(100% - 3px) calc(100% - 11px),calc(100% - 3px) calc(100% - 6px),calc(100% - 7px) calc(100% - 6px),calc(100% - 7px) calc(100% - 3px),calc(100% - 12px) calc(100% - 3px),calc(100% - 12px) 100%,12px 100%,12px calc(100% - 3px),7px calc(100% - 3px),7px calc(100% - 6px),3px calc(100% - 6px),3px calc(100% - 11px),0 calc(100% - 11px),0 11px,3px 11px,3px 6px,7px 6px,7px 3px,12px 3px)}
body.lab-mode .lab-panel::before,body.lab-mode .lab-performance::before{display:none!important}
body.lab-mode .lab-heading,body.lab-mode .lab-performance-heading{isolation:isolate;position:relative;margin:-12px -12px 14px!important;min-height:44px;padding:10px 15px 8px!important;gap:8px;overflow:visible}
body.lab-mode .lab-heading::before,body.lab-mode .lab-performance-heading::before{
 content:'';position:absolute;z-index:-1;inset:0;background:linear-gradient(90deg,#b1e5df,#98dbd7);border-bottom:3px solid #65b5b5;pointer-events:none;
 clip-path:polygon(10px 0,calc(100% - 10px) 0,calc(100% - 10px) 3px,calc(100% - 5px) 3px,calc(100% - 5px) 7px,100% 7px,100% 100%,0 100%,0 7px,5px 7px,5px 3px,10px 3px)}
body.lab-mode .lab-heading h3{font-size:27px!important;line-height:1!important;letter-spacing:.035em!important;text-transform:uppercase;margin:0!important;color:#31445f!important}
body.lab-mode .lab-heading h3::after{display:none!important}
body.lab-mode .lab-heading h3::before{content:'';display:inline-block;width:14px;height:13px;vertical-align:0;margin-right:9px;background:linear-gradient(#344f68,#344f68) 4px 0/7px 2px no-repeat,linear-gradient(#344f68,#344f68) 2px 2px/2px 4px no-repeat,linear-gradient(#344f68,#344f68) 11px 2px/2px 4px no-repeat,linear-gradient(#344f68,#344f68) 0 5px/14px 2px no-repeat,linear-gradient(#344f68,#344f68) 0 5px/2px 8px no-repeat,linear-gradient(#344f68,#344f68) 12px 5px/2px 8px no-repeat,linear-gradient(#344f68,#344f68) 0 11px/14px 2px no-repeat}
body.lab-mode .lab-panel h4,body.lab-mode .lab-heat-card h4{font-size:22px!important;letter-spacing:.025em!important;text-transform:uppercase!important;color:#34475e!important}
body.lab-mode .lab-performance .lab-kicker{font-size:19px!important;letter-spacing:.03em!important;color:#31445f!important}
body.lab-mode .lab-performance-heading:has(details[open]){flex-wrap:wrap}
body.lab-mode .lab-performance details[open]{flex-basis:100%}
body.lab-mode .lab-performance .lab-order-popover{position:static!important;width:100%!important;max-height:230px;overflow:auto;margin-top:8px}
body.lab-mode .lab-performance summary{font-size:15px!important;letter-spacing:.01em!important;color:#34475e!important}
body.lab-mode .lab-panel p,body.lab-mode .lab-panel label,body.lab-mode .lab-row label,body.lab-mode .lab-lin,body.lab-mode .lab-orders,body.lab-mode .compare-detail,body.lab-mode .compare-meta,body.lab-mode .compare-state{font-size:17px!important;letter-spacing:0!important;line-height:1.25!important;color:#435970}
body.lab-mode #distanceAgentValue{font-size:20px!important;line-height:1.25!important}
body.lab-mode .lab-kicker,body.lab-mode .lab-heat-card h4 small{font-size:14px!important;letter-spacing:.06em!important;color:#526b80!important}
body.lab-mode .lab-panel button,body.lab-mode .lab-panel input,body.lab-mode .lab-panel select,body.lab-mode header button,body.lab-mode header select,body.lab-mode .lab-map-controls button,body.lab-mode .lab-map-controls select{
 border-radius:0!important;border:2px solid #55748a!important;background:#fffbef!important;box-shadow:inset 1px 1px #fff,1px 2px 0 #b1c3c6!important;font-size:18px!important;line-height:1.1!important;letter-spacing:.02em!important;min-height:30px}
body.lab-mode .lab-panel button[aria-pressed=true],body.lab-mode .lab-tabs button[aria-selected=true],body.lab-mode #labView button[aria-pressed=true],body.lab-mode #play{background:#a3dfcc!important;color:#2f584d!important;border-color:#507f73!important}
body.lab-mode .lab-tabs,body.lab-mode .lab-map-controls .seg{border-radius:0!important;background:#dce8df!important;box-shadow:none!important}
body.lab-mode .lab-heat-card,body.lab-mode .compare-card,body.lab-mode .town-card{
 background:linear-gradient(#b1e5df 0 53px,#65b5b5 53px 56px,#fff9e9 56px)!important;border:14px solid transparent!important;border-image-source:${FRAME_URL}!important;border-image-slice:14 fill!important;border-image-width:14px!important;border-image-repeat:stretch!important;border-radius:0!important;box-shadow:none!important;padding:8px!important;margin-bottom:14px!important;isolation:isolate}
body.lab-mode .lab-heat-card h4,body.lab-mode .compare-card h4,body.lab-mode .town-card .tc-name{position:relative;isolation:isolate;background:#b1e5df!important;border-bottom:2px solid #65b5b5;margin:-8px -8px 12px!important;padding:6px 8px!important;line-height:1.15!important;min-height:28px;letter-spacing:.02em!important;font-size:22px!important;text-transform:uppercase}
body.lab-mode .town-card .tc-sub,body.lab-mode .tc-chip span{font-size:14px!important;letter-spacing:.02em!important}
body.lab-mode .tc-chip b{font-size:23px!important}
body.lab-mode .tc-chip,body.lab-mode .crowd,body.lab-mode .compare-preview,body.lab-mode .lab-model-cards button,body.lab-mode .lab-model-cards canvas{border-radius:0!important}
body.lab-mode .perf-big{font-size:44px!important;letter-spacing:0!important}
body.lab-mode .perf-legend,body.lab-mode .perf-legend strong,body.lab-mode .perf-sub small,body.lab-mode .perf-big+small,body.lab-mode .tug-row em,body.lab-mode .tug-row{font-size:16px!important;letter-spacing:.01em!important}
body.lab-mode .perf-sub strong,body.lab-mode .tug-row strong{font-size:24px!important}
body.lab-mode header .controls,body.lab-mode .lab-map-controls,body.lab-mode .lab-toast,body.lab-mode .game-top button,body.lab-mode .lab-skin-logo{background:#fff9e9!important;border:2px solid #55748a!important;border-radius:0!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:2px 2px 0 #a2bac7!important}
body.lab-mode .lab-skin-logo b{font-size:28px!important;letter-spacing:.01em!important}
body.lab-mode .lab-skin-logo b i{-webkit-text-stroke:0;color:inherit!important}
body.lab-mode .lab-skin-logo small{font-size:12px!important;letter-spacing:.1em!important}
body.lab-mode .lab-toast,body.lab-mode .game-top button{font-size:18px!important}
body.lab-mode #map canvas{image-rendering:auto!important;filter:none!important}
body.lab-mode .lab-model-cards canvas,body.lab-mode .crowd img{image-rendering:pixelated!important}
body.lab-mode .lab-panel.collapsed.lab-memory{width:88px!important;padding:8px!important}
body.lab-mode .lab-panel.collapsed.lab-memory .lab-heading{margin:0!important;padding:0!important}
body.lab-mode .lab-panel.collapsed.lab-memory .lab-heading::before{display:none}
@media(max-width:760px){body.lab-mode .lab-panel,body.lab-mode .lab-performance{padding:8px!important}body.lab-mode .lab-heading,body.lab-mode .lab-performance-heading{margin:-8px -8px 10px!important;padding:10px 12px 8px!important}body.lab-mode .lab-heading h3{font-size:21px!important}body.lab-mode .lab-panel button,body.lab-mode .lab-panel input,body.lab-mode .lab-panel select{font-size:16px!important}body.lab-mode .lab-heading .lab-kicker{display:none}body.lab-mode .lab-performance .lab-kicker{font-size:16px!important}body.lab-mode .perf-legend,body.lab-mode .perf-legend strong,body.lab-mode .tug-row em{font-size:13px!important}}
`;
const LAYOUT_CSS = `
body.lab-mode{--lab-build-width:clamp(270px,22vw,340px);--lab-rail-width:clamp(300px,26vw,410px);--lab-left:calc(var(--lab-build-width) + 32px);--lab-right:calc(var(--lab-rail-width) + 32px)}
body.lab-mode .lab-panel{display:flex;flex-direction:column;overflow:hidden!important;min-height:0;min-width:0}
body.lab-mode .lab-panel[hidden]{display:none!important}
body.lab-mode #labBuildPanel{left:16px;top:88px;bottom:16px;height:auto;width:var(--lab-build-width);max-height:none!important}
body.lab-mode .lab-heading{flex:none;min-height:44px;align-items:center;flex-wrap:wrap;margin:-12px -12px 10px!important;padding:8px 12px!important}
body.lab-mode .lab-build-actions{flex:none;border-top:2px solid #9bc6bd;margin:8px 0 0!important;padding-top:8px;gap:7px}
body.lab-mode .lab-build-actions #bSave{flex:1;min-width:0;white-space:normal}

body.lab-mode #map{touch-action:none}
body.lab-mode .lab-panel-scroll{min-height:0;min-width:0;flex:1;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:0 1px 10px}
body.lab-mode .lab-panel-scroll .town-card{margin-top:0!important}
body.lab-mode .lab-right-rail{position:fixed;top:16px;right:16px;bottom:16px;width:var(--lab-rail-width);height:auto;display:flex;flex-direction:column;gap:12px;min-height:0}
body.lab-mode .lab-right-rail>.lab-performance{position:relative;flex:none;display:flex;flex-direction:column;min-height:0;max-height:38dvh;width:100%;overflow:hidden!important}
body.lab-mode .lab-performance-heading{flex:none;flex-wrap:wrap;min-height:40px;margin:-12px -12px 8px!important;padding:8px 12px!important}
body.lab-mode .lab-perf-body{min-height:0;overflow:auto;overscroll-behavior:contain}
body.lab-mode .lab-right-rail>.lab-memory{position:relative;top:auto;right:auto;bottom:auto;flex:1;width:100%;min-height:0;max-height:none!important}
body.lab-mode .lab-panel.collapsed.lab-memory{flex:none;width:100%!important;min-height:58px}
body.lab-mode .lab-panel.collapsed.lab-memory .lab-panel-scroll{display:none}
body.lab-mode .lab-panel.collapsed.lab-memory .lab-heading{justify-content:flex-end}
body.lab-mode .lab-tabs{position:sticky;top:0;z-index:4;flex:none;gap:4px;background:#fff9e9!important;margin:0 0 12px;padding:3px 0 6px}
body.lab-mode .lab-tabs button{min-width:0;white-space:normal}
body.lab-mode .lab-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:100%}
body.lab-mode .lab-row label{min-width:0;flex-wrap:wrap;gap:5px}
body.lab-mode input,body.lab-mode select{max-width:100%;min-width:0}
body.lab-mode .lab-count-row{grid-template-columns:minmax(0,1fr) 28px 42px 28px!important;gap:5px!important}
body.lab-mode .lab-count-row:has(>img){grid-template-columns:20px minmax(0,1fr) 28px 42px 28px!important}
body.lab-mode .lab-count-row label{min-width:0;font-size:17px!important;overflow-wrap:anywhere}
body.lab-mode .lab-count-row input{width:100%;text-align:center;padding:3px!important}
body.lab-mode .lab-model-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;min-width:0}
body.lab-mode .lab-model-cards button{min-width:0;padding:4px!important;display:flex;flex-direction:column;align-items:center;gap:5px;white-space:normal;font-size:16px!important}
body.lab-mode .lab-model-cards canvas{width:100%;height:auto;display:block}
body.lab-mode .lab-model-cards span{max-width:100%;overflow-wrap:anywhere}
body.lab-mode .lab-tools{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
body.lab-mode .lab-build .lab-tools button{white-space:normal!important;min-width:0;font-size:16px!important;padding:7px!important;justify-content:center}
body.lab-mode .tc-chips{grid-template-columns:repeat(3,minmax(0,1fr))}
body.lab-mode .tc-chip{min-width:0}
body.lab-mode .lab-heading h3{font-size:25px!important;min-width:0}
body.lab-mode .lab-heading .lab-kicker{font-size:12px!important;letter-spacing:.03em!important}
body.lab-mode .perf-grid{grid-template-columns:minmax(80px,110px) minmax(0,1fr);gap:8px}
body.lab-mode .perf-orbit{width:100%;height:auto;max-height:110px}
body.lab-mode .perf-legend{grid-template-columns:1fr;gap:3px}
body.lab-mode .tug-track .knot{display:none}
body.lab-mode .tug-row em{flex-wrap:wrap;gap:4px;letter-spacing:0!important;font-size:14px!important}
body.lab-mode .lab-map-controls{left:calc(var(--lab-left) + 8px);top:88px;width:190px}
body.lab-mode .lab-panel-scroll,body.lab-mode .lab-perf-body,body.lab-mode .lab-orders,body.lab-mode .lab-order-popover{scrollbar-width:none;-ms-overflow-style:none}
body.lab-mode ::-webkit-scrollbar{width:0!important;height:0!important;display:none}
body.lab-mode .lab-heat-card h4{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;justify-content:space-between}
body.lab-mode .lab-heat-card{min-width:0}
body.lab-mode .lab-heat-card canvas{width:100%;max-width:100%}
body.lab-mode #editStatus{font-size:16px!important;color:#9c4f45}
@media(max-width:1000px) and (min-width:761px){body.lab-mode{--lab-build-width:250px;--lab-rail-width:280px}body.lab-mode .lab-right-rail{top:88px}body.lab-mode .lab-map-controls{width:170px}body.lab-mode .lab-panel{padding:8px!important}body.lab-mode .lab-heading{margin:-8px -8px 10px!important}body.lab-mode .lab-heading .lab-kicker{display:none}body.lab-mode .lab-heading h3{font-size:22px!important}body.lab-mode .lab-model-cards{grid-template-columns:1fr}body.lab-mode .lab-model-cards button{flex-direction:row}body.lab-mode .lab-model-cards canvas{width:66px}}
@media(max-width:760px){body.lab-mode{--lab-left:0px;--lab-right:0px}body.lab-mode #labBuildPanel{left:8px;top:auto;bottom:8px;width:calc(50vw - 12px);height:38dvh}body.lab-mode .lab-right-rail{right:8px;top:auto;bottom:8px;width:calc(50vw - 12px);height:38dvh}body.lab-mode .lab-right-rail>.lab-performance{max-height:15dvh}body.lab-mode .lab-heading h3{font-size:18px!important}body.lab-mode .lab-heading h3::before{display:none}body.lab-mode .lab-heading .lab-kicker{display:none}body.lab-mode .lab-model-cards{grid-template-columns:1fr}body.lab-mode .lab-model-cards button{flex-direction:row}body.lab-mode .lab-model-cards canvas{width:46px}body.lab-mode .lab-count-row,body.lab-mode .lab-count-row:has(>img){grid-template-columns:minmax(0,1fr) 22px 30px 22px!important;gap:2px!important}body.lab-mode .lab-count-row>img{display:none}body.lab-mode .lab-tools{grid-template-columns:1fr}body.lab-mode .lab-map-controls{left:8px;top:76px;width:165px}body.lab-mode .lab-heading{padding:6px!important;min-height:34px}body.lab-mode .lab-heading button{font-size:14px!important;min-height:24px}body.lab-mode .perf-grid{grid-template-columns:1fr}body.lab-mode .perf-orbit{display:none}}
`;
// Frames are overlays, so header colour starts at the actual top edge, including the cut corners.
const FINAL_UI_CSS = `
body.lab-mode .lab-panel,body.lab-mode .lab-performance,body.lab-mode .lab-heat-card,body.lab-mode .compare-card,body.lab-mode .town-card{
 border:0!important;border-image:none!important;border-radius:0!important;background:#fff9e9!important;padding:0!important;box-shadow:none!important;isolation:isolate}
body.lab-mode .lab-panel::after,body.lab-mode .lab-performance::after,body.lab-mode .lab-heat-card::after,body.lab-mode .compare-card::after,body.lab-mode .town-card::after{
 content:'';position:absolute;inset:0;z-index:20;pointer-events:none;border:14px solid transparent;border-image-source:${FRAME_URL};border-image-slice:14;border-image-width:14px;border-image-repeat:stretch}
body.lab-mode .lab-heading,body.lab-mode .lab-performance-heading{
 background:#b1e5df!important;border:0!important;margin:0!important;padding:14px 18px 11px!important;min-height:48px;flex:none;position:relative;overflow:visible}
body.lab-mode .lab-heading::before,body.lab-mode .lab-performance-heading::before{display:none!important}
body.lab-mode .lab-heading h3,body.lab-mode .lab-performance-heading .lab-kicker{border:0!important;text-decoration:none!important;margin:0!important}
body.lab-mode .lab-panel-scroll,body.lab-mode .lab-perf-body{padding:12px 14px 16px!important}
body.lab-mode .lab-heat-card,body.lab-mode .compare-card,body.lab-mode .town-card{position:relative}
body.lab-mode .lab-heat-card h4,body.lab-mode .compare-card h4,body.lab-mode .town-card .tc-name{
 background:#b1e5df!important;border:0!important;text-decoration:none!important;margin:0!important;padding:13px 16px 10px!important;min-height:40px;line-height:1.15!important}
body.lab-mode .tc-sub{margin:8px 16px 0!important;line-height:1.3!important}
body.lab-mode .tc-chips{padding:8px 14px 16px;gap:5px}
body.lab-mode .lab-heat-card>canvas{width:calc(100% - 28px)!important;margin:10px 14px 14px!important}
body.lab-mode #labDistances>p,body.lab-mode #labDistances>div{margin:8px 14px!important}
body.lab-mode #labDistances{padding-bottom:10px!important}
body.lab-mode .compare-card>*:not(h4){margin-left:14px!important;margin-right:14px!important}
body.lab-mode .compare-card>button{width:calc(100% - 28px)!important;margin-bottom:14px!important}
body.lab-mode .lab-build-actions{margin:0 14px 14px!important;padding-top:9px}
body.lab-mode .lab-surface-tools [data-group="g"]{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:1fr 1fr;gap:8px;align-items:stretch}
body.lab-mode [data-group="g"]>[data-tool="water-brush"]{grid-column:1;grid-row:1}
body.lab-mode [data-group="g"]>[data-tool="land-brush"]{grid-column:1;grid-row:2}
body.lab-mode .lab-build [data-group="g"]>.lab-water-bridge{grid-column:2;grid-row:1 / span 2;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:5px!important;min-height:100px}
body.lab-mode .lab-water-bridge canvas{display:block;width:100%;height:auto;image-rendering:pixelated}
body.lab-mode .lab-water-bridge span{font-size:18px}
body.lab-mode .lab-map-controls{width:248px!important;box-sizing:border-box;padding:12px!important;overflow:visible!important}
body.lab-mode #labView{display:grid!important;grid-template-columns:.8fr 1.2fr;gap:4px;width:100%;min-width:0;border:0!important;overflow:visible!important;padding:0!important}
body.lab-mode #labView button{display:block;width:100%;min-width:0!important;padding:8px 4px!important;font-size:18px!important;white-space:nowrap;letter-spacing:0!important;box-sizing:border-box}
body.lab-mode .lab-map-controls label{display:block;margin-top:10px;font-size:15px!important;letter-spacing:.04em!important}
body.lab-mode .lab-map-controls select{display:block;width:100%;margin-top:5px;box-sizing:border-box}
body.lab-mode #labOrdersPanel{position:fixed;right:calc(var(--lab-rail-width) + 28px);left:auto;top:16px;bottom:auto;width:clamp(220px,19vw,290px);max-height:32dvh;z-index:11;display:flex;flex-direction:column}
body.lab-mode #labOrdersPanel .lab-orders{display:grid;gap:10px}
body.lab-mode #labOrdersPanel .lab-order{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;padding-bottom:8px;border-bottom:1px solid #c8d7ce}
body.lab-mode #labOrdersPanel .lab-order>span:first-child{grid-column:1 / -1;overflow-wrap:anywhere;line-height:1.25}
body.lab-mode #labOrdersPanel .lab-order .b{height:7px;min-width:0;align-self:center}
body.lab-mode #labOrdersPanel .lab-order .t{font-size:18px}
body.lab-mode #labOrdersPanel #labFoot{font-size:14px!important;line-height:1.3!important;margin:10px 0 0}
body.lab-mode .lab-panel.collapsed.lab-memory{padding:0!important}
body.lab-mode .lab-panel.collapsed.lab-memory .lab-heading{padding:12px 16px!important;margin:0!important}
@media(max-width:1200px) and (min-width:761px){body.lab-mode .lab-map-controls{top:calc(32dvh + 28px)!important;width:236px!important}body.lab-mode #labOrdersPanel{top:16px!important}}
@media(max-width:760px){body.lab-mode .lab-heading,body.lab-mode .lab-performance-heading{padding:12px 14px 9px!important}body.lab-mode .lab-panel-scroll,body.lab-mode .lab-perf-body{padding:8px 10px 12px!important}body.lab-mode .lab-map-controls{width:228px!important;top:76px!important}body.lab-mode #labView button{font-size:17px!important}body.lab-mode #labOrdersPanel{top:8px;right:8px;width:calc(50vw - 12px);max-height:22dvh}body.lab-mode #labOrdersPanel .lab-heading h3{font-size:20px!important}}
`;
const DOCK_CSS = `
@media(min-width:761px){body.lab-mode{--lab-build-width:clamp(230px,19vw,280px);--lab-rail-width:clamp(260px,22vw,330px)}body.lab-mode #labOrdersPanel{width:clamp(200px,16vw,240px)}body.lab-mode.lab-build-hidden{--lab-left:24px}}
body.lab-mode .lab-dock-arrow{position:fixed;z-index:40;width:24px;min-width:24px;height:34px;min-height:34px;padding:0!important;display:grid;place-items:center;font-family:'Jersey 25',monospace!important;font-size:29px!important;line-height:1!important;background:#b1e5df!important;color:#344f68!important;border:2px solid #344f68!important;border-radius:0!important;box-shadow:none!important;cursor:pointer}
body.lab-mode .lab-dock-arrow:hover{background:#d3f3e9!important}
body.lab-mode .lab-right-rail{pointer-events:none}
body.lab-mode .lab-right-rail>.lab-panel,body.lab-mode .lab-right-rail>.lab-performance{pointer-events:auto}
body.lab-mode .lab-side-hidden{pointer-events:none!important}
body.lab-mode .lab-heading h3{font-size:23px!important}
body.lab-mode .lab-heading .lab-kicker{display:none}
body.lab-mode .lab-tabs button{font-size:17px!important}
body.lab-mode .compare-glyph{flex-wrap:wrap;padding:8px 0}
body.lab-mode .compare-glyph dl{min-width:0}
body.lab-mode .compare-glyph svg{max-width:80px}
`;
const EDIT_FLOW_CSS = `
body.lab-mode .environment-tabs{display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:10px 14px 5px;flex:none}
body.lab-mode .environment-tabs button{padding:7px 4px!important;min-width:0;white-space:normal;font-size:17px!important;line-height:1.1}
body.lab-mode .environment-tabs [aria-selected="true"]{background:#b1e5df!important;color:#244c35!important}
#environmentOwn[hidden],#environmentNYC[hidden],.nyc-stage[hidden]{display:none!important}
body.environment-nyc #labBuildPanel>.lab-build-actions{display:none!important}
#environmentNYC p{font-size:17px;line-height:1.3}#environmentNYC h4{margin-top:15px}#environmentNYC output{display:block;text-align:center;border:2px solid #55748a;background:#fff9e9;line-height:30px;font-size:20px}
.nyc-zip{display:grid;gap:8px;margin-bottom:20px}.nyc-zip>div{display:flex;gap:8px}.nyc-zip input{min-width:0;width:100%;font:inherit;color:inherit;background:#fff9e9;border:3px solid #567789;padding:8px}.nyc-zip button{flex-shrink:0}.nyc-date{display:flex;flex-direction:column;gap:5px;margin:12px 0}#nycDate{max-width:100%;min-width:0;width:100%;font-size:17px}
.nyc-presets{display:grid;gap:6px}.nyc-presets button{text-align:left!important;white-space:normal}
.nyc-legend{display:grid;gap:7px;margin:15px 0;font-size:15px;line-height:1.15}.nyc-legend span{display:flex;gap:7px;align-items:center}.nyc-legend i{display:block;flex:0 0 13px;height:13px;border:1px solid #55748a}
.nyc-selection{padding:10px;background:#e1f0e6;border:2px solid #55748a;white-space:pre-line;margin-bottom:10px}.nyc-rat-count{margin:12px 0}
#nycLoad,#nycChange,#nycRetry,#nycClear{width:100%;margin-top:7px;white-space:normal}#nycLoad{background:#9ad3aa!important}.nyc-note{font-size:14px!important;color:#61778a}
.nyc-stage{position:fixed;left:calc(var(--lab-build-width,270px) + 32px);right:16px;top:112px;bottom:20px;z-index:7;border:2px solid #55748a;background:#dce8e8;overflow:hidden;touch-action:none;font-family:"Jersey 25",monospace;color:#344f68}
body.lab-build-hidden .nyc-stage{left:16px}.nyc-tiles,.nyc-lots{position:absolute;inset:0;width:100%;height:100%}.nyc-tiles{overflow:hidden;pointer-events:none}.nyc-tiles img{position:absolute;width:256px;height:256px;max-width:none;user-select:none}.nyc-lots{overflow:visible}
.nyc-map-tools{position:absolute;left:12px;top:12px;display:flex;gap:6px}.nyc-map-tools button{border:2px solid #55748a;background:#fff9e9;border-radius:0;color:#344f68;min-width:36px;font:20px "Jersey 25",monospace;padding:6px 10px}
.nyc-map-message{position:absolute;left:12px;bottom:45px;max-width:calc(100% - 24px);padding:8px 12px;background:#fff9e9ed;border:2px solid #55748a;font-size:18px;pointer-events:none}
.nyc-attribution{position:absolute;bottom:0;right:0;left:0;padding:6px 10px;font:12px Arial,sans-serif;background:#ffffffeb;line-height:1.3}.nyc-attribution a{color:#315c77}
body.nyc-picking #map canvas{visibility:hidden}
body.nyc-picking .lab-right-rail,body.nyc-picking #labOrdersPanel,body.nyc-picking .lab-map-controls,body.nyc-picking .game-top,body.nyc-picking .lab-toasts,body.nyc-picking .lab-dock-arrow:not([data-panel="labBuildPanel"]){display:none!important}
@media(max-width:760px){.nyc-stage{top:90px;left:8px;right:8px;bottom:calc(38dvh + 20px)}.nyc-map-message{font-size:14px}.nyc-attribution{font-size:10px}.environment-tabs button{font-size:14px!important}}

body.lab-mode .lab-model-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:stretch}
body.lab-mode .lab-model-cards button{font-size:18px!important;padding:7px!important;justify-content:flex-start;min-height:126px}
body.lab-mode .lab-model-cards span{overflow-wrap:normal!important;word-break:normal!important;hyphens:none;line-height:1.12;text-align:center}
@media(max-width:760px){body.lab-mode .lab-model-cards{grid-template-columns:1fr!important}}

body.lab-mode #labOrdersPanel .lab-panel-scroll{min-height:0;overflow-y:auto!important;overscroll-behavior:contain;scrollbar-width:thin}
body.lab-mode #labOrdersPanel button.lab-order{width:100%;text-align:left;background:transparent!important;border:0!important;border-bottom:1px solid #c8d7ce!important;box-shadow:none!important;cursor:pointer;font:inherit;color:inherit;white-space:normal;padding:6px 2px!important}
body.lab-mode #labOrdersPanel button.lab-order:hover,body.lab-mode #labOrdersPanel button.lab-order:focus-visible{background:#def0e3!important;outline:2px solid #55748a}

body.lab-mode .lab-order-volume{display:grid!important;grid-template-columns:minmax(0,1fr) 28px 42px 28px!important;align-items:center;margin:12px 0;gap:5px!important}
body.lab-mode .lab-order-volume label{font-size:17px!important;text-transform:uppercase}
body.lab-mode #orderRate{display:block;border:2px solid #55748a;background:#fff9eb;box-shadow:1px 2px #b1c4c4;text-align:center;font-size:20px;line-height:30px}
body.lab-mode .tc-chips{grid-template-columns:repeat(2,minmax(0,1fr))!important}
body.lab-mode .agent-battery{display:flex;flex-direction:column;gap:4px;margin-top:6px;font-size:17px}
body.lab-mode .agent-battery progress{width:100%;height:12px;accent-color:#9ad3aa;border:2px solid #344f68;border-radius:0;background:#d3d4cc}
body.lab-mode .agent-battery progress::-webkit-progress-bar{background:#d3d4cc}
body.lab-mode .agent-battery progress::-webkit-progress-value{background:#9ad3aa;border-right:2px solid #344f68}

body.lab-mode [data-edit-only]{display:none!important}
body.lab-mode.lab-editing [data-edit-only]{display:block!important}
body.lab-mode #labBuildPanel>.lab-build-actions{display:none!important}
body.lab-mode.lab-editing #labBuildPanel>.lab-build-actions{display:flex!important;border:0!important}
body.lab-mode .lab-build-actions #bSave{width:100%;flex:1;min-height:38px}
body.lab-mode header .controls #play,body.lab-mode .lab-panel #bSave{background:#9ad3aa!important;color:#244c35!important;border-color:#507b5b!important;box-shadow:inset 1px 1px #c9efd0,1px 2px 0 #739980!important}
body.lab-mode .lab-panel #labEdit{min-width:65px}
body.lab-mode .lab-skin-logo b{font-size:23px!important}
body.lab-mode .lab-skin-logo small{font-size:11px!important;letter-spacing:.05em!important}
@media(min-width:761px){body.lab-mode{--lab-rail-width:clamp(235px,19vw,285px)}body.lab-mode #labOrdersPanel{width:clamp(180px,14vw,210px)}}
body.lab-mode .lab-heading h3{font-size:21px!important}
body.lab-mode .lab-tabs button{font-size:16px!important;padding-left:3px!important;padding-right:3px!important}
`;
function installStyle(logoHtml) {
  installFonts();
  const style = document.createElement('style'); style.id = 'labSkinStyle'; style.textContent = CSS + PIXEL_CSS + LAYOUT_CSS + FINAL_UI_CSS + DOCK_CSS + EDIT_FLOW_CSS; document.head.appendChild(style);
  if (!document.querySelector('.lab-skin-logo')) {
    const logo = document.createElement('div'); logo.className = 'lab-skin-logo'; logo.setAttribute('aria-label', 'Delivery Bots · Robot Delivery Simulator');
    logo.innerHTML = logoMark() + '<div><b>DELIVERY BOTS</b><small>robot delivery simulator</small></div>'; document.body.appendChild(logo);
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
const PERF_HTML = `<div class="lab-performance-heading"><span class="lab-kicker">Performance</span></div>
  <div class="perf-grid">
    <svg class="perf-orbit" id="perfOrbit" viewBox="-70 -70 140 140" role="img" aria-label="Order outcomes and active countdowns"></svg>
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
  card.innerHTML = `<div class="tc-name" id="tcName">Delivery City</div><div class="tc-sub" id="tcSub"></div>
    <div class="tc-chips">
      <div class="tc-chip" title="Buildings that can order">${ICONS.house}<b id="tcHouses">0</b><span>buildings</span></div>
      <div class="tc-chip" title="Restaurants, each with a rat nest underneath">${ICONS.restaurant}<b id="tcRest">0</b><span>kitchens</span></div>
      <div class="tc-chip" title="Bridges over the river">${ICONS.river}<b id="tcBridges">0</b><span>bridges</span></div><div class="tc-chip" title="Charging stations">⚡<b id="tcChargers">0</b><span>chargers</span></div>
    </div>`;
  panel.querySelector('.lab-heading').after(card);
  for (const row of panel.querySelectorAll('.lab-count-row')) {
    if(!row.querySelector('input'))continue;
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
  set('tcName', (m.name || 'Delivery City').replace(/Bluehaven/g,'Delivery City')); set('tcSub', (m.lineage || []).slice(-2).join(' → '));
  set('tcChargers',sim.chargers.length);set('tcHouses', sim.houses.length); set('tcRest', sim.restaurants.length);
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
