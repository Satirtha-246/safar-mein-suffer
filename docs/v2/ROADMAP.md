# Safar-Mein-Suffer v2 — Honest Solo-Student Roadmap

> **Reality Check:** Building **6 full 3D destinations + 9 real-time multiplayer roles + authoritative backend + voice chat** solo and part-time (~8–10 hrs/week) is a **12–18 month** project if you try everything at once. This roadmap uses **strict vertical-slice discipline**: prove **1 fun 3D hub (Darjeeling) + 4 distinct roles** FIRST before expanding!

---

## Priority Tiers
- **Must-have (v2.0 Launch):** Refactor + server-authoritative ready architecture, **3D Third-Person Darjeeling + Goa**, **4 distinct physical role jobs** (Leader, Cashier, Foodie, Health Guard), Planning loadout, Evening campfire, Rescue scramble, 2D top-down fallback, external call button, rebalanced economy, content validator.
- **Should-have (v2.1 Update):** **All 9 roles** (`5–8 players`), **Secret Missions**, **Photographer Trip Album** (IndexedDB postcards), **Difficulty modes** (`Chill`/`Normal`/`Survival`), **Himachal + Kerala**, authoritative **Cloudflare Durable Objects** server + PWA install.
- **Later (v2.2+):** **Arunachal + Kashmir**, **Daily/Weekly seeded challenges & public leaderboard**, **LiveKit built-in voice**, cosmetic hats/scarves, role swap mode.

## Cut List (Do NOT Build in v2.0!)
- ❌ Seamless open-world driving between Indian cities *(keep compact ~80×80 m hubs + animated transition cutscenes!)*
- ❌ Full physics engine (Rapier / Cannon.js) *(simple circle/AABB collisions are 10× smaller, faster, and bug-free!)*
- ❌ Custom skeletal animations for 9 distinct human rigs *(shared base mesh + procedural walk/arm bob + hats/props!)*
- ❌ P2P mesh WebRTC voice chat *(breaks on mobile NATs & burns battery for 8p!)*
- ❌ Accounts, passwords, payments, ads, or native App Store builds.

---

## Phase 0 — Lock v1 & Prepare Repo *(Must-have · ~2–4 hrs · Week 1)*
- [ ] Merge `feat/phase-1..5` cleanly into `main` and tag `v1.0-mvp`
- [ ] Create `v2` branch (`feat/v2-refactor`)
- [ ] Collect 2 quick real-phone notes from v1 (what worked in chat/lobby vs what felt slow)
- [ ] Decide backend path: **RTDB prototype first → Cloudflare DO later**
- **Playable result:** Clean tagged `v1.0-mvp` still live on `https://safar-mein-suffer.web.app`.
- **Done when:** `main` builds cleanly, `npm test` passes, and `v1.0-mvp` tag exists on GitHub.

---

## Phase 1 — Core Refactor & Shared Simulation *(Must-have · ~18–24 hrs · Weeks 2–4)*
- [ ] Split `src/main.js` (852 lines) into `router.js`, `soloController.js`, and `netController.js` *(4 hrs)*
- [ ] Build persistent shell layers: `#scene-layer`, `#hud-layer`, `#overlay-layer` (so a canvas never unmounts!) *(3 hrs)*
- [ ] Add `src/game/constants.js` and `src/game/movement.js` (2D `x/z` plane, bounds, circle/AABB collisions, unit tests) *(5 hrs)*
- [ ] Add `src/game/simulation.js` pure reducer: `stepSimulation(state, inputs, dt)` *(6 hrs)*
- [ ] Add `src/game/economy.js` (45% upfront planning costs, vendor scam flag logic, rebalanced scoring) *(3 hrs)*
- [ ] Write `scripts/validateContent.js` + `scripts/checkBundleSize.js` *(3 hrs)*
- [ ] Switch countdown timers to Firebase `.info/serverTimeOffset` *(2 hrs)*
- **Playable result:** Existing v1 rooms still work on the clean refactored shell, with `src/main.js` under 80 lines.
- **Done when:** `npm test` covers movement/collision/economy/reducer; shell bundle `< 150 KB` gzipped.

---

## Phase 2 — 3D Engine & Darjeeling Hub (Offline Vertical Slice!) *(Must-have · ~35–45 hrs · Weeks 5–9)*
> **Approve `three` (and optionally `@gltf-transform/cli` in CI/temp) before starting this phase!**
- [ ] Lazy-loaded `src/world3d/renderer.js` with DPR cap, quality ladder, and clean `dispose()` *(4 hrs)*
- [ ] Portrait-friendly 3rd-person `cameraRig.js` (follow + gentle drag orbit + wall clamp) *(5 hrs)*
- [ ] Left-thumb mobile **virtual joystick** + keyboard `WASD` + right contextual **Action** button *(5 hrs)*
- [ ] `src/world3d/avatarRig.js` — chunky low-poly avatar with procedural walk bob + 4 role accessories *(6 hrs)*
- [ ] Procedural **Darjeeling Town Square** (~80×80 m): terrain grid, Toy Train station, Mall Road stalls, tea gate, Viewpoint, Homestay *(10 hrs)*
- [ ] **2D top-down Canvas fallback** (`src/world2d/topDownCanvas.js`) reading the EXACT same `darjeeling.json` hub data *(6 hrs)*
- [ ] Diegetic interaction rings, floating role/stamina badges, fog weather particles, and `?debug=1` FPS/draw-call overlay *(5 hrs)*
- **Playable result:** Walk around 3D Darjeeling on your phone with smooth joystick + switch seamlessly to 2D mode!
- **Done when:** Mid-range Android hits **≥ 40 FPS** (Medium quality), `≤ 45` draw calls, `< 4 s` load after tapping Start.

---

## Phase 3 — The 4 Core Roles Doing Real Physical Jobs *(Must-have · ~25–32 hrs · Weeks 10–13)*
- [ ] **Leader & Planner:** Map Board station + live 3D glowing waypoint pins + Rally Call pulse *(6 hrs)*
- [ ] **Cashier:** Vendor counter station + physical **Inspect / Approve / Veto** bill UI + scam detection + Flash Discount *(7 hrs)*
- [ ] **Foodie:** Momos/tea stall tray pickup + carry visual + hand snack to self/NPCs/teammates + Secret Eatery ping *(7 hrs)*
- [ ] **Health Guard:** First-aid backpack + visible cold/stamina rings + sprint revive + Field First Aid ring *(6 hrs)*
- [ ] Live **Planning Loadout** (transport, stay, budget deduction), **Evening Campfire**, and **30 s 3D Rescue Scramble** *(6 hrs)*
- **Playable result:** Solo/local Darjeeling plays like a **real 3D co-op game** — zero quiz-card slog!
- **Done when:** Every single role feels visibly & mechanically distinct in a 5-minute test run.

---

## Phase 4 — Real-Time Multiplayer Sync (2–4 Players) *(Must-have · ~30–40 hrs · Weeks 14–18)*
- [ ] Build compact **server-authoritative WebSocket room** (`server/`) running `src/game/simulation.js` at 10–15 Hz *(10 hrs)* *(OR temporary RTDB sync if staying no-card for testing!)*
- [ ] Client prediction & remote avatar linear interpolation (`lerp` so friends glide smoothly on 4G!) *(8 hrs)*
- [ ] Reconnect tokens (**60 s seat hold** + auto-snap back to role/position) *(5 hrs)*
- [ ] Integrate **existing chat drawer** + quick world emote bubbles (`Help!`, `Over here!`, `Scam!`, `Tea?`) *(4 hrs)*
- [ ] Optional **External Voice Call** link button in Lobby & HUD *(2 hrs)*
- [ ] Rate limiting, room TTL cleanup, and strict server-side validation *(5 hrs)*
- **Playable result:** 4 friends on 4 phones run around 3D Darjeeling together in real time, yelling in chat/call while doing their own jobs!
- **Done when:** **20-minute 4-phone test** completes with zero desyncs, zero crashes, and working reconnect after turning airplane mode on/off for 15 s.

---

## Phase 5 — Goa Biome, Audio & v2.0 Public Polish *(Must-have · ~25–35 hrs · Weeks 19–22)*
- [ ] Author **`src/content/hubs/goa.json`** + Goa low-poly assets (beach shacks, scooters, palms, Old Goa arch, UV heat shimmer) *(12 hrs)*
- [ ] **3D India Trip Map** (with flat SVG 2D fallback!) for voting between Darjeeling & Goa *(6 hrs)*
- [ ] Positional SFX cues + 2 short CC0 ambient loops (`≤ 350 KB` each) + separate Music/SFX sliders *(5 hrs)*
- [ ] Accessibility pass (colorblind role shapes, caption badges, reduced motion, 44 px touch targets) *(4 hrs)*
- [ ] Playwright CI smoke tests (360 px + 2D fallback) + Privacy Notice + PWA `manifest.json` *(6 hrs)*
- [ ] **2 friend-group playtests** → tune difficulty & prices → tag & launch **`v2.0`**! *(6 hrs)*
- **Playable result:** **v2.0 shipped** — 2 full 3D/2D destinations, 4 distinct physical roles, smooth 2–4p online co-op!
- **Done when:** Full game averages **15–20 min**, mid-range Android ≥ 40 FPS, `Normal` wins feel earned (~20–30% Legendary, ~50% Good, ~20–30% Survived Barely/Fail).

---

## Phase 6 — 9 Roles (5–8 Players), Secret Missions & Trip Album *(Should-have · ~40–55 hrs · Months 6–8)*
- [ ] **Negotiator** station (live sweet-spot timing bar!) *(6 hrs)*
- [ ] **Luggage Manager** station (3D roof-rack weight balance + sliding bags!) *(8 hrs)*
- [ ] **Photographer** viewfinder + real PNG postcard capture + `IndexedDB` **Trip Album** *(10 hrs)*
- [ ] **Explorer** off-trail hidden viewpoints + shortcut gates *(6 hrs)*
- [ ] **Navigator** fog/traffic compass beacons + signal dead zones *(6 hrs)*
- [ ] **Secret Missions** (private delivery via server/`secrets/`, end-of-trip reveals) *(6 hrs)*
- [ ] **Difficulty modes** (`Chill`/`Normal`/`Survival`) + 8-player stress test on 4G *(8 hrs)*
- **Playable result:** Chaotic, hilarious **8-player** Indian road trips with real photo postcards!

---

## Phase 7 — Remaining 4 Destinations *(Should-have / Later · ~18–25 hrs each)*
- [ ] **Himachal** *(Should-have · ~3 weeks)* — Tempo Traveller, snow gusts, campfire ridge
- [ ] **Kerala** *(Should-have · ~3 weeks)* — Houseboat deck, monsoon rain, floating market
- [ ] **Arunachal** *(Later · ~3 weeks)* — 4×4 Sumo, permits, altitude/signal zones
- [ ] **Kashmir** *(Later · ~3 weeks)* — Shikara on Dal Lake, slippery ice, kahwa boats

---

## Phase 8 — Daily Challenges, Leaderboards & Optional Voice *(Later · ~25–35 hrs)*
- [ ] Server-verified Daily/Weekly seeded challenges + public leaderboard *(12 hrs)*
- [ ] Cosmetic unlocks earned from Safar Passport stamps *(8 hrs)*
- [ ] Evaluate **LiveKit Cloud** built-in voice *only if* players ask for it *(10–15 hrs)*

---

## Honest Total Time Estimate (1 Student, ~8–10 hrs/week)
| Milestone | Effort (hrs) | Realistic Calendar Time |
| --- | --- | --- |
| **v2.0 MVP** (Darjeeling + Goa, 4 real 3D roles, 2–4p, 2D fallback) | **~135–180 hrs** | **~5–6 months** *(including exams/breaks!)* |
| **v2.1 Full Roster** (9 roles, 8 players, Secret Missions, Album, Himachal + Kerala) | **~80–105 hrs** | **+3–4 months** |
| **v2.2 Complete Vision** (Arunachal + Kashmir, Leaderboards, Cosmetics) | **~60–85 hrs** | **+2–3 months** |
| **Full v2 Grand Total** | **~275–370 hrs** | **~10–13 months part-time** |

*(Tip: Celebrate shipping **v2.0** first — even **Darjeeling-only 3D + 4 real roles** in Month 3 is an incredible college portfolio piece!)*
