# Safar-Mein-Suffer — Journey Plan Progress Tracker

> **Source of truth:** `docs/JOURNEY_PLAN.md` (wins whenever `docs/v2/` or `docs/AGENTS.md` disagree).  
> **Scope rule:** **Darjeeling only** until the full 20-minute trip is fun. Other 5 places stay "Coming soon".  
> **Workflow rule:** One step at a time, on its own branch. Run lint, tests, and build after every task, then commit. Ask before pushing, deploying, deleting files, or adding dependencies.

**Current step:** Step 1 — Multiplayer in 3D (`feat/step-1-multiplayer-3d`, code done; 2-phone test pending)  
**Base branch:** `fix/step-0-safety-fixes` (`9982618`, pushed)  
**Mac disk available:** `~22 GiB` free (`public/assets/` = `47 MB` total)

---

## Document Conflicts (`docs/JOURNEY_PLAN.md` Wins)

| Topic | Earlier Docs / Current Code | `docs/JOURNEY_PLAN.md` (Winner) |
|---|---|---|
| Places in scope | `docs/v2/` builds Darjeeling + Goa, then 4 more | **Darjeeling only** until fun |
| Game loop | `docs/v2/` uses 3 days × morning/afternoon/evening | **8 sequential stages (~20 min)**: room → ticket → station → train → climb → stay → 3 tasks → return |
| Backend | `docs/v2/ARCHITECTURE.md` suggests Cloudflare Durable Objects | **Firebase RTDB** with server-synced stage & positions |
| Map data | `darjeelingRealMap.js` uses hand-placed landmarks | **OpenStreetMap** (ODbL, `"© OpenStreetMap contributors"`, **no Google Maps**), NJP → Siliguri → Sukna → Tindharia → Kurseong → Sonada → Ghum → Batasia Loop → Darjeeling |
| Player count | `docs/v2/` scales to 8 players / 9 roles | **2–4 friends** |
| Asset budget | `docs/v2/ART_3D.md` calls for `≤ 1.2 MB`/stop flat low-poly | CC0 props; keep **room `< 8 MB`** and load per stage |
| Task tracker | `docs/AGENTS.md` points to `TASKS.md` (v1) | `docs/JOURNEY_PROGRESS.md` (Steps 0–7) |

---

## Step 0 — Safety and Fixes (`fix/step-0-safety-fixes`)

- [x] **0.1 Audit git status & unpushed commits** — *Done when:* branch, status, and all 12 unpushed commits are listed and push waits for approval.
- [x] **0.2 Create `docs/JOURNEY_PROGRESS.md`** — *Done when:* Steps 0–7 have atomic tasks with "done when" tests and conflicts are listed.
- [x] **0.3 Fix multiplayer timer (`Date.now()` vs server time)** — *Done when:* `src/host/engine.js` computes deadlines from passed `serverNow()` (via `computeDeadline`), `src/app/netController.js` passes `serverNow()`, and `tests/hostTimer.test.js` passes with a skewed local clock.
- [x] **0.4 Fix `database.rules.json` role-tampering bug** — *Done when:* non-host players cannot edit `players/$uid/roles` (neither directly nor on join), while create/join/reconnect/ready/presence/`pos` still work; `tests/databaseRules.test.js` verifies all rules.
- [x] **0.5 Audit broken/unfinished items in 3D build** — *Done when:* all known gaps and untested items are logged honestly below (zero unrequested features added).

### Current 3D Build Audit (Broken / Unfinished / Untested)
1. **Multiplayer NOT wired to 3D:** `src/app/worldController.js` runs solo locally. `updatePlayerTransform()` and `syncRemotePlayers()` exist, unused in live rooms.
2. **`pos` rule bounds too small:** `database.rules.json` limits `players/$uid/pos` `x`/`z` to `[-60, 60]`, which will reject moves across the larger `±600 m` Darjeeling world once Step 1 connects live rooms.
3. **Route source mismatch:** `src/world3d/darjeelingRealMap.js` does not use OpenStreetMap data yet and does not include NJP → Siliguri → Sukna → Tindharia → Kurseong → Sonada.
4. **Extra 5 destinations still bundled:** `public/assets/` totals `47 MB` across all 6 biomes (`dist/` `48 MB`). Needs Darjeeling-only scoping & per-stage lazy loading in Step 7.
5. **v1 flow still drives multiplayer:** `src/app/netController.js` renders v1 discussion/reveal/journey/rescue/report quiz cards instead of the 8-stage Journey Plan flow.
6. **Legacy 3D files still in repo:** `darjeelingScene.js`, `avatarRig.js`, `biomeBuilders.js`, `detailedAssets.js`, `terrain.js`, `gltfLoader.js` remain untouched until deletion is approved.
7. **Untested visually in a real browser:** Automated Chrome remote debugging is unavailable here, so mocap animations (`general.glb`/`movement.glb`), bike saddle alignment (`seatOffset`), `UnrealBloomPass`, and mobile FPS have not been visually verified yet.
8. **Untested on live Firebase rule simulator:** Updated `database.rules.json` requires user approval to deploy (`firebase deploy --only database`) and live 2-tab verification.
9. **Untracked pre-existing docs:** `docs/JOURNEY_PLAN.md` and `docs/PROJECT_PROGRESS_SUMMARY.md` remain untracked until user approves committing them.

---

## Step 1 — Multiplayer in 3D (`feat/step-1-multiplayer-3d`)
- [x] **1.1 Define server-synced `stage` value** in RTDB `rooms/$code/state/stage` (host writes only) — *Done when:* unit tests validate stage transitions and rules (`src/game/stages.js`, `tests/stages.test.js`, `src/firebase/rooms.js`, `database.rules.json`, `tests/databaseRules.test.js`).
- [x] **1.2 Expand `players/$uid/pos` bounds** in `database.rules.json` to match the active stage/map bounds (`[-600, 600]`) — *Done when:* rules tests pass (`tests/databaseRules.test.js`).
- [x] **1.3 Wire live room into 3D scene** with rate-limited writes (`>= 120 ms` / `~8 Hz` + dead-band) & remote avatar `lerp` smoothing — *Done when:* `src/app/worldController.js`, `src/app/netController.js`, `src/main.js` sync live room state, stage pill, host stage advance button, and `"Enter 3D Darjeeling Together"` lobby button. *(Live 2-tab visual check still pending user test.)*
- [x] **1.4 Handle leave, rejoin & host takeover** cleanly in 3D (remove disconnected avatars via `syncRemotePlayers`, clear transform via `clearPlayerTransform` on exit, return to lobby room state, keep server stage) — *Done when:* wired in `src/app/worldController.js` & `src/main.js`. *(Live disconnect/rejoin test still pending user test.)*
- [ ] **1.5 10-minute 2-phone sync check** — *Done when:* two phones stay in sync for 10 minutes with zero desync or crash.

---

## Step 2 — The Planning Room *(Not started)*
- [ ] **2.1 Source small CC0 Indian common room props** (`< 8 MB` total: table, chairs, fan, window, wall map, 6 postcards) & log in `CREDITS.md` — *Done when:* folder size `< 8 MB`.
- [ ] **2.2 Build 3D common room scene** with seated avatars & clickable/walkable postcards — *Done when:* renders cleanly on `360 px` phone and desktop.
- [ ] **2.3 Wire existing chat, voting, role pick, Ready & timer** onto the room overlay — *Done when:* only **Darjeeling** is selectable; other 5 show "Coming soon".
- [ ] **2.4 Keep crisp 2D fallback** for weak/no-WebGL phones — *Done when:* full planning flow works in 2D mode too.

---

## Step 3 — Tickets and Station (Stages 2 & 3) *(Not started)*
- [ ] **3.1 Build Stage 2 Ticket Counter** (choose class, pay with game money, budget vs comfort) — *Done when:* pure economy test passes & money deducts once via host.
- [ ] **3.2 Build Stage 3 Sealdah Platform** (compact platform, signs, coach door, departure timer) — *Done when:* players walk to board before timer ends.
- [ ] **3.3 Disconnect-safe boarding logic** — *Done when:* one disconnected player never blocks the rest from boarding.

---

## Step 4 — Night Train (Stage 4) *(Not started)*
- [ ] **4.1 Build walkable train coach** (keep coach still, scroll scenery outside windows) — *Done when:* smooth FPS on phone with `< 3 min` duration.
- [ ] **4.2 Add 2 co-op events** (guard bags & share food) updating shared money/energy — *Done when:* unit tests cover success & fail outcomes and both events finish under 3 min.

---

## Step 5 — Real Route and Climb (Stage 5) *(Not started)*
- [ ] **5.1 One-time OpenStreetMap route script** (no Google Maps!) fetching NJP → Siliguri → Sukna → Tindharia → Kurseong → Sonada → Ghum → Batasia Loop → Darjeeling, simplifying, adding open elevation, saving compact JSON — *Done when:* JSON is small & validated.
- [ ] **5.2 Show 2D preview of route & stops for approval** — *Done when:* user approves before 3D build starts.
- [ ] **5.3 Build Stage 5 climb section by section** (load one section at a time, jeep & toy train choices, landslide & motion sickness events) — *Done when:* team can climb from NJP to Darjeeling smoothly.
- [ ] **5.4 Add OpenStreetMap attribution** (`"© OpenStreetMap contributors"`, ODbL) in game UI & `CREDITS.md` — *Done when:* visible in credits/map screen.

---

## Step 6 — Stay, Tasks and Return (Stages 6–8) *(Not started)*
- [ ] **6.1 Stage 6 homestay check-in** (room price vs quality) — *Done when:* team checks in using shared budget.
- [ ] **6.2 Stage 7 three role-led Darjeeling tasks** placed from the OpenStreetMap route data — *Done when:* all 3 tasks are playable end-to-end.
- [ ] **6.3 Stage 8 short return scene + back to room** with mission success/failure & trip report — *Done when:* success requires all required tasks done, money > 0, energy > 0, and whole team back.

---

## Step 7 — Phone Test & Asset Trimming *(Not started)*
- [ ] **7.1 Measure load time, FPS & MB downloaded per player** on real phones (`?debug=1` + Network tab) — *Done when:* metrics logged in this doc.
- [ ] **7.2 Per-stage asset loading** (load each stage's assets only when needed) — *Done when:* initial room download stays `< 8 MB`.
- [ ] **7.3 Fix top bottlenecks & write honest test report** — *Done when:* biggest issues fixed and untested items clearly listed.
