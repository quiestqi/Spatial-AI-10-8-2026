# Delivery Bots — Semantic Model

This document defines the semantic model for **Delivery Bots**, a robot food-delivery simulation. It defines the world, entities, relationships, distance measures, agent decisions, and performance criteria. The purpose is to explore how the design of a city and interactions among robots, rats, and pedestrians affect delivery outcomes.

**Implementation status:** Random restaurant assignment and multi-order robot delivery are implemented in the website. Restaurant-entrance protection is retained. Normal 1× playback uses the former 4× simulation pace; per-frame interpolation keeps movement continuous between decision updates.

The implementation reference is `lab-engine.js`, with interaction and visualization in `lab3d-view.js`, `lab-ui.js`, and `lab-skin.js`.

## 1. World, space, and time

| Concept | Definition |
| --- | --- |
| Spatial domain | A 32 × 38 grid; each cell represents 4 × 4 metres. |
| Coordinates | `x` increases eastward; `y` increases southward. Physical height is `z`, in metres. |
| Surface layer | Buildings, restaurants, infrastructure, paving, grass, water, bridges, charging stations, and agents. |
| Underground layer | Soil, rock, tunnels, restaurant nests, and water. Underground positions are 3 metres below their surface elevation. |
| Connections between layers | Rats use holes to enter and leave the underground layer. Robots and pedestrians stay on the surface. |
| Simulation time | Decisions update every 0.5 simulated seconds. Rendering interpolates movement between cells. Playback speed changes how quickly simulated time passes. |
| Duration | The main simulation runs continuously until paused or reset; it does not stop when a comparison score is recorded. |

The current editor keeps ordinary ground flat. Bridge elevations and underground depth still matter. Surface and Underground are two selectable views of the same environment, not two independent simulations.

## 2. Entities and attributes

### Environment entities

| Entity | Principal attributes | Meaning |
| --- | --- | --- |
| Cell | Surface type, elevation, underground material | Defines passability and movement cost. Paving and grass are walkable; buildings and open water are obstacles. |
| Restaurant | Footprint, entrance, visual model | Origin of meals and location of an underground rat nest. |
| Delivery building | Footprint, entrance, visual model | Generates customer orders. Residential and office appearances share this functional role. |
| Infrastructure | Footprint, entrance, visual model | Occupies space but does not generate customer orders. |
| Bridge | Deck cells, orientation, banks | Connects walkable banks across water; agents must enter and leave along the bridge axis. |
| Charging station | Surface cell | A destination where robots restore battery energy. Players can place additional stations. |
| Hole | Cell, creator, creation time | Connects the two layers. Rats create holes; pedestrians fill them. Initially there are no holes. |
| Tunnel | Underground cell | A persistent passage made when a rat digs through soil. Filling a surface hole does not remove its tunnel. |

Building entrances are reachable cells outside their footprints. Agents deliver to entrances rather than entering building geometry. Restaurant entrances are protected: theft cannot occur there.

### Agents

All agents have an identifier, type, position, layer, heading, movement state, current action, and navigation target. Their attributes describe different abilities and priorities. Under the revised delivery model, each robot also has a collection of assigned orders, a collection of carried meals linked to order IDs, and a queue of pickup and delivery stops.

| Agent | Default population | Movement | Main objective |
| --- | --- | --- | --- |
| Delivery robot | 4 | 1.8 m/s on paving; grass takes 1.15 times as long | Pick up meals, deliver them, avoid learned risks, and recharge. |
| Pedestrian | 8 | 1.2 m/s walking; 1.9 m/s chasing | Wander, chase rats, and fill holes. |
| Rat | 3 per restaurant unless a population is specified | 1.45 m/s on the surface; 2.4 m/s fleeing; 1.2 m/s in tunnels; 0.6 m/s digging through soil | Leave the nest, seek food, steal meals, escape pedestrians, and return underground. |

The player can change populations in Edit mode. The dice randomizes populations as well as the environment. Robots start at restaurant entrances, pedestrians at delivery-building entrances, and rats in nests below restaurants. Population placement requires suitable entrances or nests.

### Orders

An order contains its ID, customer building, restaurant, creation time, deadline, assigned robot, pickup time, completion time, and status.

```text
scheduled → waiting → assigned → carrying → delivered
                       ↘ stolen / timeout
```

A waiting order can also time out before assignment. These states belong to individual orders: a robot may have several orders at different stages simultaneously. Theft applies only to a meal already being carried; a failed order does not automatically fail the robot’s other orders.

- The default demand is **10 orders per simulated minute**. The player adjusts this by **1 order per minute** with the minus and plus buttons, within 1–80.
- Each minute's batch has seeded random release times between 10 and 60 seconds into that minute. Demand is a batch total, not evenly spaced arrivals.
- Customers are selected from delivery buildings. Infrastructure never orders food.
- **Revised restaurant selection:** Select a restaurant uniformly at random from the restaurants in the environment when creating each order, using the order seed for reproducibility. Selection is independent of customer distance. Keep that restaurant assigned to the order rather than silently replacing it with the nearest one. If no feasible route exists, retry dispatch; the order can eventually time out.
- Each order expires **240 simulated seconds after release**.
- **Revised carrying model:** A robot may be assigned multiple orders and carry multiple meals simultaneously. Each meal retains its own order ID, restaurant, customer, deadline, and outcome. A robot need not finish its current delivery before accepting another order. No numerical carrying-capacity limit is specified in this revision.

## 3. Relationships

| Relationship | Definition |
| --- | --- |
| `occupies(agent, cell)` | The agent's occupied cell, updated according to progress through its current movement. |
| `adjacent(cell A, cell B)` | Cells share a north, south, east, or west edge. |
| `entranceOf(cell, building)` | The cell is the building's accessible entrance. |
| `nestUnder(nest, restaurant)` | A rat nest lies beneath the restaurant footprint. |
| `connects(hole, surface, underground)` | A hole permits a rat to change layers at the same horizontal position. |
| `assignedTo(order, robot)` | Each order has at most one responsible robot; one robot can have multiple active orders. |
| `carries(robot, meal)` | Each carried meal belongs to one order. Multiple meals can be carried at once. |
| `nextStop(robot, entrance)` | The immediate pickup, delivery, or charging destination, distinct from the robot’s full task queue. |
| `visibleTo(entity, agent)` | The entity is within sight range and the sampled line of sight is unobstructed. Buildings can block sight. |
| `inContact(agent A, agent B)` | Both occupy the surface and their occupied cells have Manhattan distance at most one cell. |
| `remembers(species, cell)` | A species shares learned information associated with that location. |

Robots see approximately 3 cells; pedestrians see approximately 4 cells. Rats use restaurant smell within 6 cells and seek carrying robots within 3 cells. Contact interactions have a 5-second cooldown per pair.

## 4. Two notions of distance

Both displayed distances refer to the **same agent position and the same current navigation target**. They use metres, so they can be compared directly.

### 4.1 Euclidean distance: direct spatial separation

For physical positions A and B:

```text
D_euclidean(A, B) = sqrt((Bx − Ax)^2 + (By − Ay)^2 + (Bz − Az)^2)
```

Horizontal grid coordinates are multiplied by 4 before measuring. This distance ignores intervening obstacles and route safety. The map displays it as an **orange dashed line**.

### 4.2 Planned-route distance: length of a feasible chosen route

For the remaining route with points P0 = the current position, followed by P1 … Pn = the target:

```text
D_route = sum of D_euclidean(Pi, Pi+1) over all remaining segments
```

Buildings, water, bridge orientation, terrain costs, and learned risks influence route selection. Rats can also plan underground routes and move vertically through holes. Navigation is planned in stages: a rat's displayed target may be an intermediate hole, dig site, or nest rather than a complete future food-seeking journey.

The map displays the selected route in **blue**. Its length updates as the agent moves. An unreachable target has no finite route; an idle agent without navigation has no active-target distance.

**Route choice and route length are distinct.** Dijkstra search minimizes a movement cost based on travel time and, where applicable, learned safety penalties. The displayed route distance is the physical length of that chosen route, not the cost in seconds or risk units. This contextual route measure is not claimed to be a universal symmetric mathematical metric across all agents and states.

**Example:** Two locations on opposite riverbanks can be close in Euclidean distance but far apart along a route to a bridge. A robot carrying food may take a longer route around remembered rat activity. A rat may use an underground passage unavailable to a robot.

Clicking a robot, rat, or pedestrian shows its purpose and both distances above its head and selects it in the Distances panel. Under multi-order delivery, both distances describe the robot’s next stop, not the sum of every remaining pickup and delivery. Queued orders do not create multiple conflicting active targets.

## 5. Agent behaviour and proximity rules

### Delivery robot

```text
Idle → receive one or more orders → choose next stop
Next stop = restaurant → pick up relevant meals → update task queue
Next stop = customer → deliver relevant meals → update task queue
Queue still has tasks → choose next stop; queue empty → Idle
Low battery → charging station → charging → resume remaining tasks
Theft or deadline expiry → remove affected order → continue remaining tasks
```

- **IF** a waiting order has a feasible pickup-and-delivery route and a suitable robot has sufficient energy and is not charging, **THEN** it may be assigned to that robot even if the robot already has active orders. Add pickup before delivery to its task queue. Prefer a robot near the restaurant; being busy is not itself a reason to exclude it.
- **IF** the robot reaches a pickup entrance, **THEN** prepare/pick up its assigned meals at that restaurant, allowing 4 seconds per meal, and add them to its carried-meal collection.
- **IF** the robot reaches a customer entrance, **THEN** complete the carried orders for that customer and keep the other meals.
- **Next-stop policy for the revised model:** Choose the nearest reachable pending pickup or delivery by planned travel cost, considering only deliveries whose meals have been picked up. Break ties by earliest deadline, then order ID. Reconsider after completing a stop or when an order fails; do not interrupt an atomic movement step.
- **IF** a pedestrian occupies its next cell, **THEN** wait; after 3 seconds of yielding, attempt a detour.
- **IF** a robot carrying meals contacts an eligible rat outside a restaurant entrance, **THEN** the rat steals one carried meal and only that meal’s order fails. The robot continues its other tasks. For a reproducible multi-meal rule, select the earliest-picked-up meal, breaking ties by order ID.
- **Restaurant protection is retained:** Theft cannot occur on any restaurant entrance cell. Everywhere else on the surface, an eligible rat–robot contact can trigger theft; theft is not restricted to the area around restaurants. A rat already carrying stolen food cannot steal another meal until it returns to food-seeking. The contact cooldown still applies.
- **IF** a known risky area lies on a candidate route while carrying food, **THEN** increase its planning cost and prefer a safer alternative when appropriate.

### Battery and charging

- Battery is a percentage from 0 to 100.
- Full battery represents **600 simulated seconds (10 minutes)** of endurance. Noncharging robots consume `100 / 600` percentage points per second, including waiting time.
- Charging restores **20 percentage points per simulated second**: empty to full takes **5 seconds**.
- A robot with no active orders below 25% seeks a charging station; robots at 20% or less do not receive additional orders. A robot with active tasks seeks charging if its energy reaches zero. Charging suspends the remaining task queue; it does not discard carried meals or stop their deadlines.
- Robots route toward the nearest station by grid proximity. A robot resumes its remaining active pickup and delivery tasks after charging. Orders that expire during charging are removed individually.
- Charging progress and selected-robot battery information use percentage bars. The five-second recharge is a simplified simulation rule, not a physical battery model.

### Rat

```text
Rest in nest → seek an exit or dig a hole → surface → forage / chase food
Steal food or finish foraging → return through a hole → nest
Pedestrian contact → flee → use a hole or dig an emergency exit
```

- **IF** a robot carrying at least one meal is within hunting range, **THEN** pursue it; otherwise explore near food opportunities. A successful theft takes one meal, subject to restaurant-entrance protection; then the rat returns toward its nest.
- **IF** an exit is needed and no suitable hole exists, **THEN** choose a dig site. Normal digging takes 6 seconds; emergency digging takes 4 seconds.
- **IF** a pedestrian shoos the rat, **THEN** flee and increase remembered danger at that location.
- **IF** underground soil is traversed, **THEN** convert it into a tunnel. Rock and water remain impassable.
- Rats forage for up to 60 seconds before returning; nest rest normally lasts 8–25 seconds.

### Pedestrian

```text
Wander → see rat → chase → shoo → wander
Wander → see hole → approach → fill → wander
```

- **IF** a visible rat is present, **THEN** prioritize chasing it over filling a hole.
- **IF** contact with a rat occurs, **THEN** shoo it; chasing can last up to 12 seconds.
- **ELSE IF** a visible hole is present, **THEN** approach and fill it in 3 seconds.
- **ELSE** continue wandering with directional persistence and random choices.

A shoo is processed before a theft in the same interaction update. Movement is rendered continuously, but route decisions remain constrained to grid neighbours.

## 6. Learning and feedback

There are two shared spatial learning maps. They represent accumulated experience, not exact forecasts.

| Map | Information learned | Effect |
| --- | --- | --- |
| Robot fleet | Rat sightings, theft locations, and observed holes | Increases the cost of risky delivery routes. Robots update known holes when they see that holes have been filled. |
| Rat colony | Food opportunities and dangerous locations associated with pedestrians or blocked exits | Encourages food-seeking and discourages revisiting dangerous places. |

Numerical risk, food, and danger values are capped at 6 and decay with a 400-second half-life. Known-hole records require observation to remove; they do not simply decay away.

Examples of feedback chains:

1. Repeated deliveries attract rats → thefts increase robot risk memory → later robots select safer routes.
2. Pedestrians chase rats → rats retreat underground → pedestrians fill visible holes → rats need another exit.
3. A player adds water → routes become constrained → a bridge creates a crossing → delivery travel and encounters change.
4. A player adds a charging station → a new recharge destination becomes available → robot availability and delivery travel can change.

These effects emerge from local rules; their outcomes are not predetermined.

## 7. Player actions and environment state

The player generates a seeded town or uses the dice to vary building roles and counts, agent populations, water, and bridges. Edit mode supports:

- Restaurant, delivery-building, infrastructure, and charging-station placement.
- Freehand water and land brushes.
- Bridge placement across suitable water spans.
- Agent populations and orders per minute.

Edits are saved before running the draft. Randomizing while editing keeps editing controls open. Water and buildings affect passability; placing a visually attractive town does not guarantee that all customers are reachable. The editor checks connectivity and placement restrictions.

Only one main simulation runs. The Learning map panel visualizes shared robot and rat experience. The Compare panel stores static environment images and scores for the previous environment and the historical best under matching comparison settings.

## 8. Performance and comparison

| Measure | Definition |
| --- | --- |
| Delivered | Orders successfully delivered. |
| Stolen | Individual orders failed because their meals were stolen. One theft does not mark all orders carried by that robot as stolen. |
| Timed out | Orders failed because the deadline expired. |
| Success rate | Delivered / (delivered + stolen + timed out). Pending orders are excluded until resolved. |
| Average delivery time | Mean completion time minus creation time for delivered orders, including dispatch waiting and pickup. |
| Rat performance | Holes dug and meals stolen. |
| Pedestrian performance | Rats shooed and holes filled. |
| Fitness | `100 × success rate − average delivery time in seconds / 10`. If no order was delivered, the time term uses the 240-second patience value. |

Live statistics continue changing. For comparison, the model freezes a benchmark after the **first 20 resolved orders**, regardless of the selected per-minute demand. The benchmark uses completion order, not necessarily order-ID order. The main simulation keeps running afterward.

Comparison settings include order seed, agent seed, learning setting, configured populations, and demand rate. Matching settings control these inputs but cannot guarantee identical realized workloads when the number or placement of customer buildings differs. Historical images do not run independent live simulations.

## 9. Assumptions and boundaries

- This is an exploratory, rule-based model; it is not calibrated to real delivery operations or real animal behaviour.
- A cell represents 4 metres, so contact and obstacle tests are coarse approximations. Rendered silhouettes are not exact collision geometry.
- Robots may carry multiple meals under the revised rules. Carrying more meals does not change speed or battery consumption in this abstraction. There are no traffic vehicles, staffing limits, monetary costs, or charging queues.
- Charging stations can serve multiple robots; agents generally share cells except for robot yielding to pedestrians.
- Underground travel is available only to rats. There is no tunnel passage through water or rock.
- Ordinary ground-height editing is absent from the current UI, although movement code retains elevation-related costs.
- A missing route or inaccessible charging station can prevent useful progress; the model does not teleport agents to solve accessibility problems.
- Fixed seeds support reproducible rule-based runs. Editing the environment, changing demand, or changing populations changes the experiment.

## 10. Implementation references

The files below describe the implementation. `tests/multi-orders.cjs` verifies random restaurants, concurrent assignments, multiple carried meals, independent outcomes, theft, and entrance protection.

| File | Responsibility |
| --- | --- |
| `lab-engine.js` | Entities, world state, routing, distances, interactions, orders, battery, learning, and benchmark scoring. |
| `lab3d-view.js` | Editor, agent selection, distance lines, charging-station geometry, and scene coordination. |
| `lab-ui.js` | Event handling, building order displays, and comparison history. |
| `lab-skin.js` | Interface styling, city counts, performance displays, and learning-map visualization. |
| `tests/lab.cjs` | Core model behaviour checks. |
| `tests/lab-distances.cjs` | Physical distance and navigation-progress checks. |
| `tests/charging-rate.cjs` | Order rate, five-second charging, and ten-minute endurance checks. |
| `tests/lab-comparison.cjs` | Continuous running, fixed benchmarks, and comparison history checks. |
