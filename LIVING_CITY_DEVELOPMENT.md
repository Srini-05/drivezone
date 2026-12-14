# Living-city development status

## Scope

Implements **Phase 1: animated pedestrians walking on sidewalks and crossing
roads**, from the living-city section beginning around line 1284 of
[prompt.txt](prompt.txt). This is not a completion claim for the full eight-phase
city simulation or its full acceptance checklist.

## Implemented

- NPC role profiles and configurable daily schedules for office workers,
  shopkeepers, students, customers, delivery/construction/security/vendor,
  tourist and maintenance roles. Schedule transitions include commute,
  work, lunch, rest and role-specific destinations.
- Rush-hour and night density, deterministic world time, weather state and
  population-budget changes.
- Local social meeting, talking, arguing, scripted fighting, recovery,
  return-to-work and flee states. Horn and dangerous-player contact triggers
  pedestrian reactions.
- Controlled vehicle-breakdown/minor-collision events with blocked traffic,
  nearby NPC call-for-help reactions and clearing lifetimes.
- Expanded traffic profiles for buses, trucks, vans, cars, motorcycles and
  scooters, congestion/following-distance behavior and crossing/incident yields.
- Spatial 80 m population buckets for nearby NPC and vehicle interactions.
- Server-authoritative online NPC, AI traffic and event snapshots with
  interest-radius filtering and separate real skinned NPC rendering.

- 64 deterministic central-city residents with different outfits, male/female
  models, heights, walking speeds and animation offsets.
- Four licensed, genuinely skinned human GLBs, cloned skeletons, animation
  mixers, speed-matched walk/run clips and smooth transitions to idle.
- A connected 64-node graph with 64 sidewalk edges and 34 usable marked
  crossings. Distance-weighted pathfinding includes crossing penalties.
  Paths are checked against actual buildings, parked vehicles and tree trunks.
  The park's tree-lined path is inset to avoid its trees.
- Functional WALKING, CROSSING, WAITING and IDLE behavior. Residents pick new
  destinations, pause briefly, wait for vehicles, retreat from blocked sidewalks
  and reroute after prolonged crossing blockage.
- Shared traffic rules: central signals retain the two vehicle phases, then
  use an all-red interval in a 46-second cycle. Crossing admission starts only
  after intersection clearance and requires enough remaining time to finish.
  Regional signals retain the original 24-second cycle.
- Approaching/stationary/reversing vehicle checks, including player velocity.
  AI traffic brakes before crosswalks, and active pedestrian reservations keep
  it yielding even if a pedestrian is delayed beyond the signal window.
- Non-graphic Rapier contact colliders. Walking paths and the player's vehicle
  cannot simply pass through each other.
- Pause freezes logical movement and animation; restart resets population,
  colliders, routes, random seed and crossing statistics.
- Shared mesh/material resources and preallocated actors. High: maximum 24
  residents within 160 m; Low: maximum 12 within 100 m. Skeletons update at
  approximately 30 Hz nearby and 10 Hz farther away; hidden actors do not
  animate. The logical population remains continuous across the central city.
- Explicit asset-load failures use the existing error screen with Reload,
  rather than silently replacing people with placeholder shapes.

## Verification and performance

Commands:

```sh
npm test
npm run build
npm run server:build
npm run server:test
npx playwright install chromium
npm run test:pedestrians-ui
PLAYWRIGHT_CHANNEL=chromium npm run test:online-ui
```

PostgreSQL tools must be on PATH for the server/multiplayer suites. They use
isolated disposable databases, not the configured application database.
The pedestrian browser test needs no backend. It selects full Chromium
(new headless mode) by default, checks a minimum **30 FPS**, and prints the
actual GPU, frame timings, rendered population and draw counts. Rendering
benchmarks require hardware-accelerated WebGL 2.

Results on this development Mac:

| Check | Result |
| --- | --- |
| Offline service/physics regressions | 36 tests passing |
| Pedestrian browser scenario | Passing: four rendered variants, changing bone poses and positions, real crossing completions, pause, quality budget, driving, restart and asset-load error |
| Backend regressions | 4 tests passing |
| Independent multiplayer browser contexts | Passing: room identity, visible remote movement, socket/reload recovery and leave |
| Frontend and backend builds | Passing; existing large Three/Rapier chunk warning remains |
| Built production preview | All four GLBs served at expected sizes; scene startup, acceleration and pause passed with no page errors |
| High-quality render sample | 1280 x 800, 24 visible residents, Apple M5 / ANGLE Metal, approximately 60 FPS, p95 frame interval 16.8 ms |
| Representative whole-scene render load | Approximately 390 draw calls and 353,000 triangles, including shadow rendering |
| 180-second fixed-step city simulation | 64 residents, 30 vehicles, 114 completed crossings |
| Full simulation CPU cost under concurrent browser-test load | Mean 0.50 ms / tick; p95 1.12 ms / tick |
| Character downloads | Four GLBs total 4,927,392 bytes; about 61% smaller than the source glTFs |

The render sample is a stationary central-city sample, not a guarantee for all
devices, routes or crowded multiplayer rooms. A separate integrated-browser
sample also measured approximately 60 FPS (p95 17.1 ms). Software-only
SwiftShader measured approximately 3.6 FPS at High and failed the performance
threshold; its slow reload also exceeded the multiplayer fixture's five-second
recovery window. Full GPU-backed Chromium passed both scenarios. No timing
threshold was relaxed to hide this limitation.

Tests exercise route traversability, safe/unsafe crossing admission, reverse
motion, a three-minute continuous mixed-traffic simulation, obstruction
recovery, actual GLB bones/clips, independent animation instances, physical
player contact and existing driving behavior. Browser verification inspects
real rendered skeletal poses, not just logical NPC records.

## Files added or changed

| File | Purpose |
| --- | --- |
| [PedestrianNavigationService.js](src/services/PedestrianNavigationService.js) | Sidewalk graph, pathfinding and vehicle-path checks |
| [NPCManager.js](src/services/NPCManager.js) | Resident state, movement, destinations and crossing reservations |
| [CharacterAnimationService.js](src/services/CharacterAnimationService.js) | Skinned cloning, scale normalization and blended animation |
| [PedestrianPopulation.jsx](src/game/npc/PedestrianPopulation.jsx) | Nearby render budget and animation update rates |
| [TrafficService.js](src/services/TrafficService.js) | Shared central pedestrian signal window and stop lines |
| [traffic.js](src/game/traffic/traffic.js) | Yielding to occupied crossings |
| [TrafficSignals.jsx](src/game/traffic/TrafficSignals.jsx) | Matching visible central/regional light phases |
| [Simulation.js](src/game/physics/Simulation.js) | Fixed-step NPC integration and contact bodies |
| [GameScene.jsx](src/game/engine/GameScene.jsx) | Population rendering |
| [pedestrians.test.js](tests/pedestrians.test.js) | Navigation, safety, recovery, traffic and real-asset tests |
| [simulation.test.js](tests/simulation.test.js) | Pause/restart and pedestrian contact regression tests |
| [pedestrians.browser.mjs](tests/pedestrians.browser.mjs) | Actual browser behavior and performance checks |
| [prepare-pedestrians.mjs](scripts/prepare-pedestrians.mjs) | Reproducible licensed-asset conversion |
| [public/models/pedestrians/](public/models/pedestrians/) | Four GLBs, license, credits and source/output hashes |
| [package.json](package.json), [package-lock.json](package-lock.json) | Asset tooling and test scripts |
| [README.md](README.md), this document | Usage and development status |

## Dependencies and assets

New development dependencies: `@gltf-transform/core` and
`@gltf-transform/functions`. They prune unused clips/resources, deduplicate
data and write GLBs. There are **no new runtime dependencies**; rendering uses
the existing Three.js GLTFLoader, SkeletonUtils and AnimationMixer.

Assets are Quaternius Ultimate Modular Men/Women, under CC0 1.0.
[Credits and provenance](public/models/pedestrians/CREDITS.md) identify official
pack pages, the pinned download mirror and all hashes. Assets are bundled:
normal play requires no third-party model service or paid API. The conversion
script fails explicitly on unsuccessful downloads or missing animations.

## Remaining phases

| Phase | Status / remaining work |
| --- | --- |
| 2: daily routines | **Core implemented:** role profiles, schedule phases and generated destinations. Still needed: enterable workplaces/shops, persistent attendance and fully bespoke interiors |
| 3: richer continuous traffic | **Core implemented:** bus/truck/van/car/motorcycle/scooter profiles, congestion, following, signal and incident yielding. Still needed: full road-graph routing, spawn/despawn tuning, parking, bus passengers and bicycle pathing |
| 4: social interactions | **Core implemented:** talk/argue/fight/recover/return/flee behavior, horn and dangerous-driving reactions. Still needed: groups, persistent relationships and selected-NPC conversations |
| 5: emergencies | **Core implemented:** generated breakdown/collision events, traffic blocks and NPC reactions. Still needed: police/ambulance dispatch, reporting UI and service vehicles |
| 6: licensed live traffic | Not implemented; no provider, API key or live-data claim. Vehicles are simulated |
| 7: online living world | **Shared core implemented:** server NPC/vehicle/event state, interest-filtered maps and real-client rendering. Still needed: server-side validation for all NPC interactions, authoritative collision/events and full road-routing parity |
| 8: large-world optimization | **Initial implementation:** 80 m spatial buckets and render/animation budgets. Still needed: coarse distant simulation, mesh LODs, streaming, server load testing and automated large-city profiling |

Day/night, rush hours, weather, opening hours, guardians/children, older
characters, all requested occupations, sitting/eating/shopping animations,
interiors, vehicle boarding and on-foot offline player interaction remain
future work. No dummy service classes or non-functional buttons were added
for these features.

## Known limitations

- Population is offline-only in Chennai Central. Online City retains its
  existing server-authoritative on-foot players without unsynchronized local
  NPC duplicates. Other offline regions have traffic but not pedestrians.
- These are stylized low-poly humans, not photorealistic characters. Outfits
  do not imply implemented occupations or daily routines.
- Pedestrians may share a sidewalk corridor or gather at a curb; dense-crowd
  reciprocal avoidance and formation/group movement are not implemented.
- NPC logic and collision bodies currently step at 60 Hz for the bounded
  64-person population. Reduced update rates apply to animation, not distant
  authoritative movement. Scaling to thousands needs Phase 8.
- Render-distance/budget transitions can pop; no mesh-LOD or fade system yet.
- Vehicle prediction is conservative and local, not a full prediction of
  future junction turns. A player deliberately blocking an exit can delay
  crossing clearance; reservations keep AI traffic yielding.
- No injury, ragdoll, emergency response or NPC persistence across drives.
  Pause intentionally stops the world; a new drive restarts it.

Next implementation milestone: **Phase 2 daily schedules and functional
destinations**, built on the verified movement/navigation layer.
