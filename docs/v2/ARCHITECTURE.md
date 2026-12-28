# Safar-Mein-Suffer v2 — Technical Architecture

> **Core architectural shift:** v1 rebuilds the entire DOM on every Firebase snapshot inside an 852-line `src/main.js`, and trusts the host's browser with game state. v2 separates a **persistent 3D/2D rendering shell** from **DOM overlays**, prepares a **clean server-authoritative game loop**, and handles real-time **8-player movement + role station interactions** smoothly on mid-range Android phones.

---

## 1. Screens, Player Flow & State Machine

```mermaid
stateDiagram-v2
  [*] --> Home
  Home --> Lobby: Create / Join (6-char code)
  Home --> Album: Local Postcards & Passport
  Home --> SoloPlay: Practice Mode (No Network)
  Lobby --> MapSelect: Host Starts (3D India Map)
  MapSelect --> RoleSelect: Destination Chosen + Roles Locked
  RoleSelect --> PlanningLoad: Brief Planning & Luggage Load (60s)
  PlanningLoad --> DayActive: Spawn in 3D Destination Hub
  DayActive --> RescueScramble: Money==0 or All Stamina==0
  RescueScramble --> DayActive: Passed
  RescueScramble --> Report: Failed
  DayActive --> EveningCamp: Clock Ends / All Ready at Gate
  EveningCamp --> DayActive: Next Day (Days 2–3)
  EveningCamp --> Report: Final Day Done
  Report --> Album: Save Postcards & Stamp
  Report --> Lobby: Play Again
```

### Every Screen
1. **Home:** Play Online (Create / Join), Practice Solo, Trip Album, Settings (Graphics: Auto / Low / 2D, Sound, Reduced Motion).
2. **Lobby:** Shareable 6-char code + QR code, up to **8 players**, live avatar color preview, host settings (difficulty, days, secret missions, role swap, 2D/3D hint), **External Voice Call** link pill (optional).
3. **3D Trip Map (or SVG 2D fallback):** Interactive India map showing all 6 destinations, route arc, weather preview, and quick vote pins.
4. **Role Select & Secret Mission Reveal:** Pick/swap roles across the 9-role roster; **private** secret mission card appears only on your device.
5. **Planning Loadout (60 s):** Live budget deduction (45% Normal baseline) — pick transport tier, stay tier, and load starting supplies onto the vehicle (fixes v1's over-easy economy!).
6. **Active 3D Day Hub (Core Gameplay!):**
   - Persistent `#scene-layer` (Three.js **or** 2D top-down Canvas fallback).
   - Lightweight `#hud-layer`: Team Money/Fun/Friendship/Clock pill, Personal Stamina/Warmth ring, active Role Objective arrow, mute/graphics toggle, chat bubble drawer (**kept from v1!**).
   - Mobile controls: Left virtual joystick + Right contextual Interact / Role Power button.
7. **Evening Campfire Summary:** Short 15–20 s debrief showing day deltas, hilarious event highlights, and next-day weather teaser.
8. **Rescue Scramble:** Live 30 s emergency task in the 3D scene (not a static quiz!).
9. **Trip Report & Album:** Score breakdown, awards (*Bargain Boss*, *Life Saver*, *Selfie King*, *Over-Orderer*), secret mission reveal, saved PNG postcards, Replay / Share link.

---

## 2. Target Folder Structure (After Refactoring `src/main.js`)

```text
safar-mein-suffer/
├── index.html
├── public/
│   └── assets/                  # Lazy-loaded per destination!
│       ├── shared/              # avatar.glb, palette.png, sfx/
│       └── destinations/
│           ├── darjeeling/      # props.glb, loop.ogg
│           ├── goa/
│           └── ...
├── scripts/
│   ├── validateContent.js       # Validates all 6 destination JSONs & asset budgets
│   └── checkBundleSize.js       # Fails CI if shell > 150 KB gz or pack > 1.2 MB
├── server/                      # Authoritative game room (Cloudflare DO / Node)
│   ├── roomState.js             # Shared pure simulation wrapper
│   └── index.js                 # WebSocket handler + tick loop
├── src/
│   ├── main.js                  # Tiny boot (< 80 lines): mounts shell + router
│   ├── app/
│   │   ├── router.js            # Screen transitions without tearing down #scene-layer
│   │   ├── soloController.js    # Runs exact same shared simulation offline
│   │   └── netController.js     # Client sync, prediction & interpolation
│   ├── game/                    # 100% PURE shared sim (browser + server + Vitest!)
│   │   ├── constants.js         # Roles, biomes, limits, difficulties
│   │   ├── simulation.js        # Pure tick(state, inputs, dt) reducer
│   │   ├── movement.js          # Collision, bounds, stamina drain
│   │   ├── stations.js          # Physical interaction logic per role
│   │   ├── economy.js           # Planning costs, prices, vendor scam flags
│   │   ├── missions.js          # Secret mission checks
│   │   ├── rng.js / score.js / roles.js / roomCode.js / votes.js
│   ├── world3d/                 # Lazy-loaded ONLY when entering 3D!
│   │   ├── renderer.js          # WebGLRenderer, DPR cap, quality ladder, dispose()
│   │   ├── sceneManager.js      # Loads/disposes destination hub & props
│   │   ├── cameraRig.js         # Portrait-friendly 3rd-person follow + orbit
│   │   ├── avatarRig.js         # Low-poly procedural characters + role accessories
│   │   ├── particles.js         # Fog, rain, steam, rally pulse
│   │   └── photographer.js      # Live viewfinder + PNG postcard capture
│   ├── world2d/                 # Zero-WebGL / Low-end fallback renderer!
│   │   └── topDownCanvas.js     # 2D map with same movement, stations & avatars
│   ├── content/
│   │   ├── roles.json           # All 9 roles + unlock order
│   │   ├── destinations.json    # All 6 biomes metadata & palettes
│   │   ├── missions.json        # Secret mission templates
│   │   └── hubs/                # Per-destination station coords, NPCs, events
│   │       ├── darjeeling.json
│   │       ├── goa.json
│   │       └── ...
│   ├── net/                     # Only networking code lives here
│   │   ├── auth.js              # Anonymous session
│   │   ├── transport.js         # Adapter interface (RTDB in transition → WS server)
│   │   └── presence.js          # Server time offset + reconnect tokens
│   ├── ui/
│   │   ├── components/          # hud, joystick, chatDrawer, stationPrompt, muteBtn
│   │   └── screens/             # home, lobby, mapSelect, roleSelect, report, album
│   ├── storage/
│   │   └── albumDb.js           # IndexedDB for saved postcards & seen stats
│   └── styles/
└── tests/
    ├── unit/                    # Pure simulation & role tests (Vitest)
    └── e2e/                     # Playwright 360px + 2-player smoke tests
```

---

## 3. Core Data Models

### Authoritative Room State (In-Memory on Server, Snapshotted at ~10 Hz)
```json
{
  "roomCode": "TR7K9M",
  "phase": "day_active",
  "day": 1,
  "destination": "darjeeling",
  "difficulty": "normal",
  "clockRemainingMs": 214500,
  "serverNowMs": 1798400000000,
  "seed": 8839201,
  "team": { "money": 5800, "fun": 62, "friendship": 74, "objectivesDone": 3 },
  "weather": { "type": "fog", "intensity": 0.6 },
  "players": {
    "uid_1": {
      "name": "Asha",
      "roles": ["leader"],
      "x": 12.4, "z": -6.1, "yaw": 1.57,
      "speed": 5.2, "stamina": 84, "warmth": 70,
      "carrying": null, "powerCooldownDay": 0, "connected": true
    }
  },
  "stations": {
    "momo-stall": { "kind": "food", "x": 18, "z": -12, "price": 400, "flaggedScam": false, "stock": 4 },
    "jacket-shop": { "kind": "vendor", "x": -8, "z": 5, "price": 1200, "flaggedScam": true, "bargainState": "idle" }
  },
  "pins": [{ "id": "p1", "x": 18, "z": -12, "label": "Eat here", "by": "uid_1" }]
}
```
- **Movement bandwidth rule:** Clients send compact input vectors (`{ seq, dx, dz, action }`) at **15 Hz max**; server validates speed/collisions and broadcasts **quantized positions** (`x/z` rounded to `0.05 m`) at **10 Hz** — tiny packets (`~60–90 bytes`/player) that work cleanly on Indian 4G!
- **Private Secret Missions:** Stored **outside** public room state (`secrets/{uid}`) and sent over the player's own socket / read-restricted RTDB path so nobody can peek in DevTools.

---

## 4. Content Pipeline & Validation (All 6 Destinations)
- **Authoring format:** Each destination is ONE structured JSON file under `src/content/hubs/<id>.json` describing:
  - Terrain bounds & obstacle circles/boxes (shared identically by 3D renderer, 2D fallback, **and** server collision checks — single source of truth!).
  - Role station coordinates, prices, scam chances, stock, and Biome hazards.
  - Landmark photo spots, secret Explorer caches, and quiz/bargain data.
- **Automated validator (`npm run validate:content`):**
  - Verifies every station is inside walkable bounds and not colliding with walls.
  - Checks prices vs `Tight` budget (`45%` planning deducted!) so no destination soft-locks.
  - Verifies unique `kebab-case` IDs, valid asset paths, and **file size budgets** (`≤ 1.2 MB` per destination folder!).

---

## 5. Online Backend Comparison (Moving Logic Off Host Browser!)

| Option | Authoritative Tick? | Real-Time 10–15 Hz Movement? | Free Tier & Card Required? | Monthly Cost at ~500 Active Groups | Verdict |
| --- | --- | --- | --- | --- | --- |
| **A. Firebase RTDB (Host Browser)** *(current v1)* | **No** (host cheats possible) | Weak (expensive bandwidth + latency) | Spark: **Free, no card** | ₹0 (up to 100 concurrent) | Keep **only** for Phase v2.1–v2.2 prototyping; **not** for final 8p / leaderboards |
| **B. Firebase Cloud Functions + RTDB** | Partial (slow cold starts, no 10 Hz loop!) | **Poor** (not built for game loops) | **Blaze plan (card required!)** | ₹0–₹500 (risk of runaway bills!) | **Skip** for real-time 3D movement |
| **C. Cloudflare Workers + Durable Objects (WebSockets)** | **YES!** Single room actor | **Excellent** (stateful WebSockets, Hibernation API, edge latency near India) | Workers Free tier (DO limits apply; **Paid plan \$5/mo needs card** for heavy DO usage) | **\$0–\$5/mo (~₹0–₹420)** | **Recommended for v2 production!** |
| **D. Node.js + Colyseus / `ws` on Render / Fly / Railway** | **YES!** Great game-room DX | **Excellent** | Free tiers sleep/throttle or limited hours (no-card options are fragile) | \$0 dev / **\$5–\$7/mo** always-on | Great fallback if Cloudflare DO feels unfamiliar |
| **E. Supabase Edge Functions + Realtime** | Partial (stateless functions) | Medium (Broadcast OK, server loop tricky) | Free tier, no card | ₹0 dev / \$25/mo Pro | Good for leaderboards/albums, weaker for real-time physics |

> **Recommended path (Smartest for a student!):**
> 1. **Prototype the 3D vertical slice offline + peer/RTDB** (zero cost, zero card!).
> 2. **For real multiplayer + cheat-proof leaderboards:** move `src/game/simulation.js` into **Cloudflare Durable Objects** (or a tiny free-to-develop `Colyseus` / Node WebSocket server on your Mac, deployed later to Cloudflare \$5/mo or Fly/Render once players arrive!).
> 3. **Keep Firebase Anonymous Auth + Hosting** (free, already working!) **or** migrate Hosting free to Cloudflare Pages too.

### Security, Reconnects & Cost Controls
- **Security:** Server owns all RNG, prices, scams, timers, wallet, roles, and secret missions. Client only sends intent (`move`, `interact`, `buy`, `veto`, `heal`, `photo`).
- **Room privacy:** Require signed-in session + room-code join token; never allow listing all rooms; rate-limit chat (`1 msg / s`, `≤ 200 chars`) and actions (`20 / s`).
- **Reconnects:** Issue a session reconnect token per `(roomCode, uid)`. Dropping on 4G gives a **60 s seat hold** (avatar sits down idle with `Reconnecting...` bubble). Returning snaps right back into your exact role, position, and secret mission!
- **Room TTL / Cleanup:** In-memory Durable Object auto-deletes 10 minutes after Trip Report; if using RTDB during transition, purge finished rooms via scheduled cleanup / console export.

---

## 6. Voice Chat Comparison

| Option | Build Effort | Bandwidth / Cost | Quality on 4G | Verdict |
| --- | --- | --- | --- | --- |
| **A. External Call Button** *(Discord / WhatsApp / Meet link pasted by host)* | **1 hour** | **₹0 forever** | Excellent (native phone echo cancel!) | **Must-have (v2.0 default!)** |
| **B. P2P Mesh WebRTC (no SFU)** | ~2 weeks | Free STUN (TURN costs money!) | **Fails often on Indian mobile NATs & drains battery for 8 players** (`7×` uploads per phone!) | **Avoid for 5–8 players** |
| **C. LiveKit Cloud (SFU)** | ~1.5–2 weeks | Free tier (limited participant-minutes; paid beyond) | Great | **Later (only if friends refuse external calls)** |

**Recommendation:** Ship an **optional Party Call link button** in Lobby & HUD for v2.0. Spend your precious solo time making the **3D game fun**, not debugging mobile WebRTC audio!

---

## 7. Audio, Accessibility, Testing, Analytics, Privacy & Release
- **Audio:** Upgrade `src/ui/audio.js` with **positional cues** (distant toy train horn, momo sizzle, coins, footsteps, wind), **1 short biome ambient loop** (`≤ 350 KB` `.ogg`/`.mp3`), **separate Music & SFX sliders + Mute**. Never autoplay before first user tap (mobile browser policy).
- **Accessibility:**
  - Full **2D top-down mode** fallback (same gameplay, great for motion sickness or older phones).
  - `prefers-reduced-motion` disables camera shake & heavy bobbing.
  - Colorblind-safe role design: **shape + icon + ground ring + text badge**, never color alone!
  - High-contrast HUD pills, `≥ 44×44 px` touch buttons, **caption badges** for audio cues (`"Horn!"`, `"Scam alert!"`, `"Friend calling!"`).
- **Testing Strategy:**
  - **Vitest unit tests:** Every pure module in `src/game/` (`simulation.js`, movement collisions, all 9 role stations, economy, secret missions).
  - **Content validator:** `npm run validate:content` in CI before every deploy.
  - **Playwright E2E tests** *(run in GitHub Actions CI to save your Mac's disk space!)*: 360 px mobile viewport + 2-player tab flow + 2D fallback smoke test.
- **Analytics & Crash Reporting (Privacy-First!):**
  - Lightweight, **cookie-free** events only (opt-in or anonymous aggregate): `room_created`, `destination_started`, `day_completed`, `fps_tier_selected`, `js_error_count`.
  - **Never** log chat text, player nicknames, IP addresses, or emails.
  - Short **Privacy Notice** link in footer (explains anonymous ID, local postcards in `IndexedDB`, and no personal data sold).
- **Release & CI/CD:**
  - GitHub Actions runs `lint`, `format:check`, `validate:content`, `test`, `build`, `checkBundleSize` on every PR.
  - Keep **Firebase Preview Channels** (free!) for testing branches on real phones before promoting to production.
  - Add a **PWA Web App Manifest** (`manifest.json` + icons) so friends can *"Add to Home Screen"* like a real mobile game (`< 5 KB` overhead!).
