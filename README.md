# DriveZone 2.0

A playable offline-first, open-world vehicle game with an optional online city.
The original React / Vite /
Three.js / React Three Fiber / Drei / Rapier application is extended, not
replaced. Tailwind CSS, Lucide and Web Audio power the interface and sound.
Offline driving needs no backend, account, paid API or real-money payment.
The online city uses a separate authenticated Node/Colyseus/PostgreSQL backend.

## Run

Use Node.js 22.18+ or a supported newer release.

```sh
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. Vite will report another port if it is occupied.

```sh
npm test         # Real Rapier simulation and service regression tests
npm run build    # Production files in dist/
npm run preview  # Serve the production build
```

To play on a phone on a **trusted** local network:

```sh
npm run dev -- --host 0.0.0.0
```

Open the network URL Vite prints. This exposes the development server to that
network; use the default loopback host otherwise.

## Expansion delivered

### Living city: pedestrian phase 1

The living-city section starting around prompt line 1284 explicitly requests
phased implementation. **Phase 1 is implemented; the full living-world
specification is not yet complete.**

- 64 residents navigate a connected central-city sidewalk graph, with
  destination routing, idle pauses, traffic-signal waits and marked crossings.
- Four locally bundled, CC0 Quaternius male/female character variants use real
  skinned GLBs, independent skeletons, and blended walking/running/idle clips.
- Pedestrians check approaching vehicles, including reversing players, before
  crossing. Central junctions now include an exclusive all-red pedestrian phase;
  AI vehicles stop before crosswalks and yield to occupied crossings.
- Static routes avoid buildings, parked cars and tree trunks. Blocked residents
  wait, retreat or choose another route. Rapier colliders prevent the player's
  car from simply driving through people; no injury simulation is included.
- High quality renders at most 24 nearby residents; Low renders at most 12.
  Distant animation updates are reduced, while logical residents keep moving.
  Pause and restart retain their existing behavior.
- Residents now use role profiles and daily schedule phases, including commute,
  work, lunch, rest and role-specific destinations. Rush hours and night periods
  change population density and traffic pressure.
- NPCs meet, talk, argue and recover; uncommon fights use a bounded state
  machine. Horn presses and close/dangerous player vehicles trigger fleeing.
- Controlled vehicle-breakdown and minor-collision events can block nearby
  traffic and make nearby residents call for help.
- Bus, truck, van, car, motorcycle and scooter profiles use different speed,
  braking, following and congestion behavior.
- Online rooms publish shared, interest-filtered NPC, vehicle and event snapshots;
  clients render the shared NPCs and traffic without creating duplicate worlds.

Choose **Free Roam / Start Driving** to see pedestrians on the arrival street.
Allow roughly 40 seconds for the first crossing completions; crossing decisions
depend on the signal, arrival time and traffic. Offline NPCs use the full local
population/schedule engine. Online rooms use a server-authoritative shared
population snapshot within their interest radius.

See [LIVING_CITY_DEVELOPMENT.md](LIVING_CITY_DEVELOPMENT.md) for phase status,
files, limitations, test commands and measured performance, and
[asset credits](public/models/pedestrians/CREDITS.md) for licensing/provenance.

```sh
npx playwright install chromium  # Once, if the test browser is missing
npm run test:pedestrians-ui       # Actual animation, crossings, pause, driving, FPS
npm run assets:pedestrians        # Optional regeneration; assets are already included
```

### New online multiplayer: phases 1-3

The multiplayer section appended to the prompt explicitly starts with server
connection, authenticated identity/rooms and synchronized player movement.
Those starting phases are implemented without replacing the offline simulator:

- **Online City** opens registration/sign-in, an online profile, public room
  browser and join/leave controls. Two independent browser sessions can join
  the same city with different accounts.
- A Node.js/TypeScript **Colyseus 0.18** server sends schema delta patches over
  real WebSockets. PostgreSQL persists accounts, salted scrypt password hashes,
  hashed expiring session tokens and server-owned profile/progression fields.
- Each account has a stable UUID, username, avatar colour and starter garage.
  Online accounts are separate from offline LocalStorage; offline wallets,
  levels, ownership and backups cannot change online state.
- Players walk with WASD/arrows, run with Shift, or use the on-screen movement
  buttons. Procedural characters animate, rotate and display name tags.
- The server accepts **directional input only**, never client positions or
  time steps. Fixed-tick Rapier character collisions use the existing city
  building/tree/boundary data. Diagonal movement is normalized; stale input
  stops after 250 ms; sequence numbers and payload validation reject bad input.
- A public roster lists everyone in the room. Only nearby avatar transforms
  are synchronized through per-client schema views. No world geometry is
  transmitted. Default capacity is 16, with a 160 m interest radius.
- The client interpolates server poses over 100 ms and shows connection state,
  latency and join/leave/recovery notices. It does **not** yet predict movement;
  the server remains the only source of position and collision outcomes.
- Temporary socket loss holds a slot for 20 seconds by default. Reconnection
  preserves identity and position; input stops while disconnected. Reload,
  reopen **Online City** within that window, and the tab's saved recovery token
  rejoins the same room. Expired recovery returns an explicit lobby error.
- Accounts persist across server restarts; live room positions do not. Room
  leave is immediate; unexpected disconnection retains a capacity slot until
  recovery succeeds or expires.

**Online scope:** on-foot multiplayer in Chennai Central (the central city,
bounded to +/-220 m). The other six regions and all driving activities remain
available offline. Online XP/wallet/ownership are initialized by the server
but cannot be earned or spent yet. There are deliberately no pretend chat,
friends, private-room, passenger, driving or reward buttons.

#### Install and start the backend

Install PostgreSQL 14+ and ensure it is running. Create a dedicated non-superuser
role and database, using a real password at the password prompt:

```sh
createuser --pwprompt drivezone
createdb --owner=drivezone drivezone
npm install
npm --prefix server install
cp server/.env.example server/.env
```

Edit `server/.env` with your own `DATABASE_URL` and browser origins. Never commit
it. Then run these in separate terminals:

```sh
# Apply the initial schema once, then run the backend:
npm --prefix server run migrate
npm run server:dev

# Frontend:
npm run dev
```

Open **http://127.0.0.1:5173**, choose **Online City**, create two accounts in
independent browser profiles/private windows, and join the same public room.
`GET http://127.0.0.1:2567/health` should return `{"status":"ready"}`.
There is no in-memory production database fallback: an unavailable or
unmigrated PostgreSQL database causes backend startup to fail explicitly.

The development frontend proxies `/online` HTTP and WebSocket traffic to
the backend. Vite's production preview does **not** provide this proxy:
use the deployment gateway below, or build with an explicit backend URL.
For other computers on a trusted LAN, bind Vite with `--host 0.0.0.0`
and add that exact LAN frontend origin to `ALLOWED_ORIGINS`. Through this
proxy the backend can stay loopback-only. Never expose a development server
or plaintext passwords/tokens on the public Internet.

#### Environment variables

Backend (`server/.env`, examples in `server/.env.example`):

| Variable | Default / requirement |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL connection URL; TLS for a remote database |
| `ALLOWED_ORIGINS` | Required comma-separated exact frontend origins, no trailing slash |
| `HOST` / `PORT` | `127.0.0.1` / `2567` |
| `ROOM_CAPACITY` | `16`, allowed 2-32 |
| `SIMULATION_HZ` / `PATCH_HZ` | `30` / `20` |
| `INTEREST_RADIUS` | `160` metres, allowed 20-300 |
| `RECONNECT_SECONDS` | `20`, allowed 5-60 |
| `TRUST_PROXY` | `false`; enable only behind one trusted proxy |
| `NODE_ENV` | Use `production` when deployed; requires HTTPS browser origins |

Frontend (root environment; examples in `.env.example`):

| Variable | Purpose |
| --- | --- |
| `MULTIPLAYER_PROXY_TARGET` | Development-only backend URL; defaults to `http://127.0.0.1:2567` |
| `VITE_MULTIPLAYER_URL` | Optional build-time HTTP(S) backend base URL; empty uses same-origin `/online` |

Browser input is sent at 20 Hz. Passwords must be 12-128 characters; usernames
use 3-24 letters, numbers or underscores. Sessions last seven days; sign-out
revokes the token and disconnects the account. Tokens are kept in per-tab
session storage, not offline backups. Only one active city connection per
account is allowed. API/auth/join rate limits, allowed-origin checks, WebSocket
payload limits and room message limits are enforced.

#### Deployment architecture

```text
Browsers on different computers
          | HTTPS + WSS
          v
TLS reverse proxy (static frontend + /online gateway)
          | HTTP + WebSocket on a private/loopback interface
          v
One Node/Colyseus process ---- private PostgreSQL
```

1. Provision a dedicated PostgreSQL database/role and protected backend
   environment. Do not copy local/test credentials to production.
2. Run `npm ci`, `npm --prefix server ci`, `npm run build`,
   `npm run server:build`, then apply `npm --prefix server run migrate`.
3. Run `npm --prefix server start` under a service manager, with
   `NODE_ENV=production`, the public HTTPS origin allowlisted, and a private
   database connection. Backend output is `server/dist/server/src/index.js`.
   The build includes the existing shared JS collision/map data under
   `server/dist/src`; deploy the **whole** server build directory.
4. Serve root `dist/` and proxy `/online/` (stripping that prefix) to the backend.
   Preserve WebSocket Upgrade headers and allow long-lived connections.
   [server/nginx.conf.example](server/nginx.conf.example) is a gateway template;
   configure your own hostname, certificate paths and static root.
5. Keep database/backend ports private. Back up PostgreSQL and monitor process,
   DB and WebSocket health. Restarting the process loses current rooms, not
   accounts; clients can rejoin from the lobby.

This is a **single-process deployment**. Do not horizontally replicate it
behind a round-robin proxy: distributed Colyseus presence/driver, cross-process
identity reservations and coordinated rate limits are phase-7 work. Hosted
public-Internet/multi-region/load testing, password recovery, moderation and
production operations are not claimed complete.

#### Online validation

```sh
npm test
npm run build
npm run server:build
npm run server:test

# Install a test browser once, unless Chrome is already available:
npx playwright install chromium
npm run test:online-ui
# Prefer the full GPU-backed Chromium channel for rendering/reload checks:
PLAYWRIGHT_CHANNEL=chromium npm run test:online-ui
# Alternatively:
PLAYWRIGHT_CHANNEL=chrome npm run test:online-ui
```

The server and browser suites need `initdb`, `postgres` and `pg_isready` on PATH.
They provision isolated PostgreSQL clusters through a private Unix socket;
they do **not** read `server/.env` or touch an existing database. Clusters,
accounts and test servers are removed after each suite. The browser suite
starts its own Vite instance and two isolated Chromium contexts.

Verified: **42 offline tests**, **4 server tests**, **1 pedestrian browser test**,
**1 two-browser multiplayer test**, and both production builds pass.
The multiplayer browser test registers separate
accounts, verifies matching room/unique identities, measures remote avatar
movement, drops a real game WebSocket, verifies recovery and reload recovery,
checks mobile HUD width, verifies leave removal, and returns to offline play.
Server tests cover real PostgreSQL auth, invalid requests, wrong-origin
requests, room capacity, duplicate identities, speed/solid geometry, nearby
interest filtering, reconnection and logout revocation. Production dependency
audits reported no known vulnerabilities at implementation time.

For disposable manual testing only, `npm --prefix server run test:world`
starts an isolated backend on port 2567; stopping it deletes all test accounts.
It is not a persistent development database or a production mode.

#### Remaining multiplayer phases

- **Phase 4:** server-authoritative vehicles, entry/exit, passengers, vehicle
  collision validation and local prediction/reconciliation for driving.
- **Phase 5:** friends/requests, invitations, private rooms, chat, mute/report
  and moderation. No simulated voice chat is present.
- **Phase 6:** authoritative races, taxi/delivery/parking/cooperative missions,
  convoys and transactional rewards.
- **Phase 7:** distributed scaling, recovery across server restarts, further
  load/abuse testing, deployment automation and production hardening.

### Phase 1: garage, specifications and vehicle physics

- 17 procedural vehicles: sports car, supercar, sedan, hatchback, SUV, off-road
  car, city bus, school bus, mini bus, delivery van, pickup, heavy cargo truck,
  motorcycle, sports bike, scooter, mountain bicycle and road bicycle.
- A rotatable 3D garage preview, category filters, ownership/level locks,
  specifications, vehicle selection, six paint colours and locked-vehicle
  test drives.
- Different dimensions, collider sizes, mass, acceleration, top speed, braking,
  wheelbase, steering, grip, off-road performance and engine pitch.
- Heavy vehicles turn more widely and brake more slowly. Two-wheelers lean;
  bicycles have pedal animation and no engine noise. Cockpit cameras adapt to
  the vehicle. Selected vehicle and paint are used in the actual driving scene.
- All names and specifications are **fictional game-balance values**, not
  claims about real production vehicles. Acceleration/braking figures are
  balance estimates; displayed units and upgrade comparisons are explicit.

### Phase 2: connected world and navigation

- Seven selectable, interconnected environments: Chennai Central, Coast
  Expressway, Tamarind Village, Eastern Ghats Road, Paddy Country, North Port
  Works and Marina Coast.
- Instanced buildings, trees, streetlights, signs, parking areas, road markings,
  intersections, coastal water, farms and an elevated mountain-road circuit.
- Full-screen interactive SVG map and player-centred minimap.
- Click a road or a named landmark to set a destination. Dijkstra routing uses
  the same offline road graph as the rendered road network; points snap to
  reachable roads instead of drawing lines through buildings or water.
- GPS road markers, destination beacon, remaining distance, estimated travel
  time, direction cues, checkpoints, arrival detection and off-route rerouting.
- **Free roam here** starts in the selected region. **Drive with route** keeps
  the current route. M opens the map and N toggles GPS visibility.

The city is a **fictional Chennai-inspired layout**, not a geographic replica.
No OpenStreetMap extract or external map service is used, so there are no tile
requests, API keys or unverified geographic/live-traffic claims. All roads and
destinations are stored/generated locally.

### Phase 3: missions and rewards

- Six open jobs plus twelve career jobs, with available, accepted, in-progress,
  completed and failed states.
- Passenger pickup/drop-off, parcel collection/delivery, four-token collection,
  timed arrivals, precision parking and cargo transport.
- Stop within a pickup/drop-off zone and press **F**, or use the on-screen
  action. Collectibles disappear when collected. Parking requires the whole
  vehicle inside the bay, north-facing, stationary for two seconds.
- Real deadlines, failure on timeout/recovery/abandonment, cargo damage from
  contacts, vehicle eligibility and multi-stop final-round deliveries.
- Credits, XP, star ratings and time/accuracy/careful-driving bonuses are
  awarded once on completion. No payment for failed or abandoned jobs.

### Phase 4: progression, economy and profile

- Seven levels: Beginner Driver, City Explorer, Skilled Driver, Professional
  Driver, Expert Driver, Master Driver and Driving Legend.
- Five career rounds. Unlocking a round requires its level **and** completion
  of the preceding round. Jobs can be replayed to improve stars and earn XP.
- A wallet with balance, lifetime earnings/spending and a bounded transaction
  history. Earn credits through jobs, challenges, safe driving, discoveries and
  achievements; spend them on vehicles, paint and upgrades.
- Engine, brakes, tyres, suspension, handling and acceleration upgrades, each
  with three levels and actual physics effects. The garage shows before/after
  values for the selected upgrade.
- Player name, XP, ownership, selected map/vehicle, achievements, recent
  activities and personal leaderboard. Rankings are local, not online.
- Versioned saves, legacy-save migration, validated JSON export/import and an
  explicit typed-confirmation reset. Corrupt/unsupported saves are not silently
  overwritten; recovery instructions appear on screen.

### Phase 5: expanded traffic, heavy vehicles and optimisation

- 30 lane-following AI vehicles across all seven environments, with cars, vans,
  buses and trucks, proximity braking and real player collision detection.
- Left-side road conventions on city/regional circuits; the expressway is
  northbound. Signal-controlled intersections use alternating red/amber/green
  phases that the AI observes.
- Fixed 60 Hz physics with bounded catch-up, render interpolation, continuous
  collision detection, instancing, shared repeated geometry and a ~10 Hz HUD.
- High/Low graphics, capped pixel ratio, one local shadow map, keyboard and
  multi-touch input, three cameras, synthesized audio and pause-on-focus-loss.

## Controls

| Control | Action |
| --- | --- |
| W / Up | Accelerate; brake while reversing |
| S / Down | Brake, then hold to reverse |
| A / D or Left / Right | Steer |
| Space | Handbrake |
| C | Chase / cockpit / overhead camera |
| R | Recover vehicle to the mode start; **fails an active mission** |
| E | Stop/start the engine |
| H | Horn |
| M | Full world map |
| N | Show/hide GPS |
| F | Passenger/package/cargo interaction when stopped in its zone |
| Escape | Pause/resume, or close an open panel |

Mobile devices show steering, accelerator, brake, horn and handbrake controls
automatically. Multiple touches work together. Camera, map and pause buttons
remain in the HUD; mission interactions have a touch button. The pause menu
also provides engine control, garage, missions and profile. Settings can force
touch controls on desktop. Playing disables accidental page scrolling.

## Modes and entry points

- **Start Driving / Free Roam:** unlimited exploration; missions are optional.
- **Career Mode:** five rounds with tracked objectives and unlock conditions.
- **Missions:** passenger, delivery, collection, timed, parking and cargo jobs.
- **Highway Challenge:** the original ~2.2 km northbound run with traffic,
  distance scoring, contact penalties and completion rewards.
- **Parking Challenge:** the original timed/accuracy-scored bay challenge.
  Oversized vehicles are explicitly rejected for the small bay.
- **Vehicle Garage > Test drive:** try any vehicle without granting ownership,
  charging credits or awarding progression. Returning to the menu restores the
  owned selected vehicle.
- **World Map > Free roam here:** start in any of the seven regions.
- **Player Profile / Leaderboard / Settings:** working local management panels.

Free driving earns two score points per metre; highway earns five. Contacts
deduct 100 score points. Credits and XP are separate from this driving score.
The starter garage includes the Volt GT and Ridge MTB, with 3,500 credits.

## Saves and mission recovery

Progress is checkpointed every five simulated seconds, on pause, on important
actions and on page exit. Active mission stage, remaining deadline, cargo
damage, collected tokens and position are included. A **Resume saved mission**
button appears after returning home or reloading. Resume starts stationary;
the mission deadline/progress continues, while the per-drive HUD timer starts
a new drive. Starting a different drive replaces the saved active job.

Import validates the entire backup before changing state and returns to the
home screen. Reset requires typing `RESET`. Storage is per browser origin:
changing host/port creates a separate profile. The existing `drivezone.v1`
storage key is retained for migration; its payload now has `version: 2`.

## Code layout

- `src/services/VehicleService.js`: catalogue and paint definitions.
- `src/services/VehiclePhysicsService.js`: performance and upgrade calculations.
- `src/services/VehicleGarageService.js`: ownership, purchase, paint and upgrades.
- `src/services/MapService.js`: regions, roads, graph, landmarks and elevation.
- `src/services/NavigationService.js`: routing, rerouting and navigation state.
- `src/services/MissionService.js`: mission definitions and eligibility.
- `src/services/MissionProgressService.js`: mission state machine.
- `src/services/RewardService.js`, `LevelService.js`: economy and progression.
- `src/services/PlayerProfileService.js`, `SaveGameService.js`, `storage.js`:
  validation, backup, profile operations and persistence.
- `src/services/TrafficService.js`: left-lane paths and intersection signals.
- `src/game/physics/Simulation.js`: Rapier world and fixed-step orchestration.
- `src/game/vehicle/`: detailed sports car and configurable procedural models.
- `src/game/environment/`: city, regional scenery, terrain and GPS markers.
- `src/game/traffic/`: instanced traffic fleet and matching visual signals.
- `src/game/camera/`, `audio/`, `engine/`, `modes/`: presentation and input.
- `src/components/`: responsive menus, garage, world map, profile, missions,
  live HUD and touch controls.
- `tests/`: simulation, route traversability, garage/economy, saves, missions,
  round gates, traffic lights and regression cases.

## Verification

`npm test` tests real Rapier movement, steering, braking/reverse, collisions,
pause/restart, fixed-step equivalence and speed caps, plus expansion behaviour.
Route tests sample paths to every region/landmark and check them against the
actual building and boundary layout, not just graph connectivity.

Browser checks cover all 17 previews, vehicle test driving, camera switching,
speed/gear updates, pause, passenger pickup and saved-stage restoration,
world-map routing, profile/career menus and responsive layouts. Multi-touch
acceleration/steering was checked with emulated touch events. The development
host measured approximately 60 rendering FPS during a gameplay smoke test;
this is not a guarantee for all physical mobile devices.

## Honest limitations

- This is a simplified arcade simulator with procedural assets, not AAA
  photorealism or licensed manufacturer models.
- Vehicles are height-constrained to the road/terrain surface. Mountain roads
  climb, but there is no full suspension, rollover, jumping, tyre-temperature
  model or physically simulated motorcycle fall. Two-wheel lean is a
  presentation animation coupled to steering/speed.
- AI follows predefined circuits with simplified cornering and shared signal
  phases. It does not plan arbitrary trips, change lanes intelligently or
  obey a complete real-world traffic code. Kinematic traffic cannot be pushed.
- Fuel capacity is a specification, not a fuel-consumption mechanic. Cargo
  damage is numeric, not deformable geometry. Interiors are simplified.
- No live traffic, geographic accuracy, offline-save cloud sync or online
  leaderboard is claimed. On-foot online multiplayer is available as described
  above; online driving is not yet implemented. All seven offline regions are
  unlocked for free roaming.
- WebGL 2 / hardware acceleration is required. Use Low graphics on slower
  devices. Physical-device testing across every browser has not been done.
- Vite reports large vendor chunks for Three.js and embedded Rapier WASM.
  Rapier currently emits a harmless upstream initialisation deprecation warning;
  the installed public API still exposes a no-argument `init()`.

