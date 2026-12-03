# Bluehaven · Environment Lab

![Bluehaven Environment Lab](docs/environment-lab.png)

**Live simulation:** https://quiestqi.github.io/Spatial-AI-10-8-2026/ (after you publish this version)

Delivery dogs, rats and pedestrians share the 3D town of Bluehaven, drawn with toon (cel-shaded) materials on a real terrain. The Environment Lab is an environment-design tool: you generate or hand-build variations of the town, switch between the surface and underground, and compare saved environments without extra live simulations. Each town is scored by delivery success rate and delivery time.

## Run

Open `index.html` in a WebGL browser (no build, no internet needed), or serve the folder with `python3 -m http.server 8000`.

- **Start / Pause / Reset** in the toolbar drive the simulation. Speed: Normal 4×, Fast 15×, Slow 1×.
- Drag to orbit, Shift-drag to pan, scroll to zoom. *Town view* resets the camera, *Find dog* follows the selected agent.
- The current town runs continuously. New orders keep appearing until you pause, reset, or generate another town.

## Look

| Surface concept | Underground concept |
|---|---|
| ![Surface concept](docs/concept-surface.jpg) | ![Underground concept](docs/concept-underground.png) |

The 3D scene follows these two concept images (`diorama.js`, presentation only):

- **Floating island.** The town sits on an island with a two-cell grassy rim, a soil cliff with a stone band, grass dripping over the lip and roots hanging underneath. The canal leaves the island as a small waterfall.
- **Puffy trees.** Every tree is a cluster of faceted balls with a dark outline, darker underneath and lighter on top. Lawns get round bushes and white and yellow flowers; houses stand on lawns, restaurants on patios.
- **One light.** All diorama meshes use baked colours with a fixed light from the upper left (tops brightest, left faces lighter, right faces darker), like a pixel-art illustration.
- **Underground.** Warm soil cells, darker tunnels, straw rat nests under the restaurants with a lamp and stolen food, blue-grey boulders on rock, stone culvert walls along the canal (tunnels cannot cross it) and pale basement slabs under the buildings. A grassy crust and the same soil cliff frame it.
- **Order pins.** Zoomed out, each building shows a small pin (food icon and number of open orders, red when an order is nearly late) instead of the full order card, so the cards no longer cover the town. Zoom in and the full cards return.
- The underground concept image is rendered with three.js from `docs/concept/underground.html` (open it in a browser to regenerate it).

## Layout and comparisons

- **Build** on the left contains generation, seeds, terrain/building brushes, import/export and draft evaluation. Use *Run this town* to run a draft in the main map.
- **Surface / Underground** at the map's upper left switches the single 3D view. The dropdown applies Robot, Rat or Elevation heat to that view.
- The right rail aligns the three-row **Performance** card with **Memory map / Compare**. Memory map displays the three live 2D heatmaps directly.
- **Compare** replaces the old automatic Evolve UI. It contains exactly two static history cards: **historical best** and **previous environment**. Generating/running another environment saves the departing main environment. Reset and historical replay do not overwrite the previous card.
- The benchmark freezes after the first **20 resolved orders**: `Fitness = success rate × 100 − average delivery seconds / 10`. The city continues running, and its live counters can keep changing. An environment left before 20 outcomes is marked unscored and cannot become best.
- Best records are compared only with the same order seed, agent seed and learning setting. Each card records its settings and elapsed simulation time. When available, browser local storage retains the best and previous records; unavailable/full storage falls back to the current session.
- Snapshot previews use the **existing 3D renderer** only on load, at the benchmark and when leaving a town, downscaled to 384 × 240. History cards are ordinary images; they create no additional running cities or WebGL contexts. *Run again in main map* starts that saved environment again using its saved settings.
- Map-local event popups show only theft, timeout, delivery, digging, shooing and plugged holes, at most five at once, each for two wall-clock seconds.

## What the agents do

- **Rats** start gathered in nests under the restaurants (3 each). There are no holes at first. A hungry rat that smells a restaurant within 6 cells uses the nearest hole or digs a new one. Above ground it steals the meal from any delivery dog it touches.
- **Pedestrians** start at random house doors and walk randomly. They plug every hole they see and shoo every rat they touch; a shooed rat runs for a hole or digs an emergency one.
- **Delivery dogs** know the streets but not the rats. Rats and holes they see go into a shared learning map, and while carrying a meal they route around it. They always yield to pedestrians.
- **Terrain.** Hills come with real slopes (dogs ≤ 20%, people ≤ 45%, rats any). Hills and buildings block sight. The underground layer 3 m down holds soil, rock, tunnels and nests, and the canal blocks tunnels.
- **Movement** is grid by grid: one cell (4 m) per step, with slope-dependent step time.
- **Orders:** the interactive city generates 20 orders in each 600-second simulation window, continuously. Each order has a 240-second deadline. Completed order details are archived between batches while cumulative counters and the fixed 20-order benchmark are retained. Engine evaluation tests still use finite runs by default.

Full definitions are in the semantic model: [docs/semantic-model.md](docs/semantic-model.md).

## Tests

```
node tests/lab.cjs        # finite engine evaluation regressions
node tests/lab-ui.cjs     # popup timing, filtering and heatmaps
node tests/lab-comparison.cjs # continuous orders, fixed benchmarks and history
# Optional: npm install --no-save linkedom; node tests/lab-ui-dom.cjs
node tests/city-life.cjs  # original delivery game
node tests/spatial.cjs    # Position + Movement predicates
node tests/agents.cjs     # earlier spatial-agents engine (agents.js, kept for reference)
```

## Files

- `lab-engine.js`: deterministic rules, maps, seeds, mutations, evaluation and evolution (no DOM; runs in Node).
- `lab3d-view.js`: draws the main town, controls, live heatmaps and static history cards.
- `lab-skin.js`: glass UI, type and data graphics (presentation only).
- `diorama.js`: floating-island rim and cliff, puffy trees, bushes and the underground props (presentation only).
- `lab-ui.js`: shared heatmap colors, transient events and settings-aware saved comparisons.
- `city3d.js`, `terrain.js`, `spatial.js`: the original town scene, canal/bridges and Position + Movement workshop.
- `docs/`: semantic model, earlier assignment notes, screenshots and decks.

Source town and earlier workshop base: https://github.com/Wanerrrrr/Spatial-AI-10-8-2026 at `29f36266769c5b5b76ee00026026cfc07c3ce0f6`. See THIRD_PARTY_LICENSES.txt for the bundled 3D engine license. Add real student/team names when submitting.
