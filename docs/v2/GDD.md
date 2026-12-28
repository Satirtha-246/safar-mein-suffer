# Safar-Mein-Suffer v2 — Game Design Document

> **Design Pivot from v1 Playtest:** In v1, joining a room was smooth and the chat box worked well, **but the game felt like a quiz/voting app** rather than a real co-op game. **Version 2 transforms Safar-Mein-Suffer into a stylized low-poly 3D third-person co-op road-trip adventure** where every player runs around the same Indian destination together and **performs distinct, physical, role-specific jobs** — no endless multiple-choice voting!

---

## 1. High Concept & Pillars
- **Genre:** Co-operative 3D third-person party adventure (think *Overcooked* meets *A Short Hike* on an Indian friends' trip).
- **Players:** 2–4 core (vertical slice & MVP), scaling up to **8 players** with 9 roles.
- **Session length:** **15–20 minutes** (3 compact days × ~5 min active 3D play + 2–3 min lobby/debrief).
- **Controls:**
  - **Phone (primary):** Left-thumb virtual joystick + right-thumb contextual **Interact / Action / Role Power** button + camera drag + quick emote/chat pill.
  - **Laptop:** `WASD`/arrows + `E`/`Space` interact + `Shift` sprint + mouse drag camera.

### Core Design Pillars
1. **Your Role Is What You *Do*, Not a Badge:** No two players repeat the same interaction loop. If the Cashier ignores a stall, the bill spikes; if the Health Guard ignores cold rings, teammates collapse.
2. **Real Movement Creates Real Comedy:** Running to the wrong taxi, yelling in chat while carrying luggage, or snapping a selfie during a landslide produces stories that quiz cards never can.
3. **One Shared 3D Diorama per Stop:** Compact ~80×80 m explorable hubs keep friends always visible within 5–10 seconds of each other (zero empty open-world walking!).
4. **Phones First, Zero Bloat:** Low-poly stylized India aesthetic loads fast on mid-range Android phones and gracefully falls back to a **2D top-down canvas map** when WebGL is weak or toggled off.

---

## 2. Core Loop & Meta Loop

### Core Loop (In-World, ~5 min per Trip Day)
1. **Arrive at Stop (3D Hub):** The trip vehicle (Toy Train / Shared Jeep / Scooter Convoy / Houseboat) drops the group at a compact destination zone with live landmarks, NPC vendors, weather, and a visible **Trip Clock**.
2. **Role Objectives Appear Simultaneously (Real-Time!):** Everyone runs to **their own world stations** — zero waiting for teammates to read a card!
   - *Morning:* Reach the landmark / solve a live travel obstacle (e.g., blocked road detour, scooter rental check, luggage load).
   - *Afternoon:* **Active District Rush** — parallel 90-second co-op scramble combining stalls, bargaining, packing, photo spots, and hazards.
   - *Evening:* Reach the homestay/camp before dusk, handle dinner/billing/rest, and trigger the **Campfire Summary** (day meters + next-day unlock).
3. **Live Complications (Not Quiz Popups!):** Fog rolls in, rain drains warmth, a vendor tries to overcharge, a bag slips off the roof rack, a hidden tea stall opens — solved physically inside the 3D scene!
4. **Extract / Advance:** Gather at the glowing **Departure Gate** (holding/clicking Ready) or rush in before the sunset horn!

### Meta Loop (Between Sessions — Replay Value)
- **Trip Album & Postcards:** Every Photographer snapshot and completed trip saves a real lightweight postcard gallery (local `IndexedDB` + optional cloud later).
- **Destination Mastery Stamps:** Complete each of the 6 destinations across `Chill`, `Normal`, and `Survival` to stamp a virtual **Safar Passport**.
- **Weekly / Daily Seeded Challenge:** Same destination, weather hazard, and tight starting wallet for everyone (server-authoritative leaderboard only **after** moving game logic off the host's browser!).
- **Cosmetic Unlocks (Free, Gameplay-Earned):** Hats, raincoats, scarves, backpack charms, and horn sounds — **zero pay-to-win, zero ads/payments in v2.**

---

## 3. All 9 Roles — Distinct Third-Person Gameplay (2–8 Players)

| # | Role (`id`) | Tier | Physical 3D Job / Station | Active Power (1×/Day) | Weakness / Risk |
| --- | --- | --- | --- | --- | --- |
| 1 | **Leader & Planner** (`leader`) | MVP (2–4p) | Interacts with the **Map Board & Waypoint Beacons** to drop glowing route pins visible to all; starts departure countdown; breaks **only** tie-style team calls. | **Rally Call:** Visible golden pulse restores `+10` speed & `+8` Friendship to nearby friends for 12 s. | Leaving teammates behind (>30 m away) drains Friendship. |
| 2 | **Cashier** (`cashier`) | MVP (2–4p) | Walks to **Vendor Counters & Ticket Booths** with the shared wallet; holds physical **Approve / Veto / Inspect Bill** buttons to catch overcharges. | **Flash Discount:** Knocks 25% off the active stall/ticket price once per day. | Approving a flagged scam bill silently loses ₹400–₹800. |
| 3 | **Foodie** (`foodie`) | MVP (2–4p) | Visits **Food Stalls / Dhabas / Shacks**, picks up physical snack/tea trays, and hands them to teammates to refill Hunger/Energy & boost Fun. | **Secret Eatery:** Pings a glowing hidden stall offering half-price high-Energy food. | Tempted by bonus snack crates — over-ordering drains Money fast. |
| 4 | **Health Guard** (`health-guard`) | MVP (2–4p) | Carries the **First-Aid Backpack**; sees floating cold/heat/stamina rings over teammates; sprints to hand tea/ORS/jackets and revives exhausted players. | **Field First Aid:** Instantly restores `+25` Energy to self + nearby teammates inside a 6 m heal ring. | Skipping rest zones drains own stamina 1.5× faster next morning. |
| 5 | **Explorer** (`explorer`) | Expansion (5–8p) | Hunts off-trail glowing **Hidden Viewpoints, Shortcut Gates & Surprise Crates** marked only by subtle sound/particle cues. | **Trail Sense:** Reveals all hidden shortcuts & bonus chests on the mini-map for 20 s. | Taking risky trails can trigger ankle-sprain or mud slowdowns. |
| 6 | **Navigator** (`navigator`) | Expansion (5–8p) | Operates **Road Signs, GPS Towers & Junction Switches**; draws a glowing floor arrow path guiding vehicles/friends through fog or traffic. | **Clear Signal:** Lifts fog/hazard overlay & marks the fastest route for 15 s. | Low-signal dead zones scramble the compass until reaching a ridge. |
| 7 | **Luggage Manager** (`luggage-manager`) | Expansion (5–8p) | Physically picks up **3D suitcases/daypacks**, loads them onto the **jeep roof rack / boat deck** inside real weight & balance slots; catches sliding bags! | **Extra Strap:** Locks roof cargo securely and boosts team carry capacity for the day. | Dropped/forgotten bags spawn a frantic retrieve-or-pay penalty. |
| 8 | **Negotiator** (`negotiator`) | Expansion (5–8p) | Stands face-to-face at **Cab Stands & Markets**, plays a live **3-second tension/sweet-spot timing bar** to haggle prices before the vendor patience ring empties. | **Silver Tongue:** Freezes vendor patience and widens the sweet-spot zone for one deal. | Failing twice makes that vendor close shop (`Angry!` emote). |
| 9 | **Photographer** (`photographer`) | Expansion (5–8p) | Aims a **live 3D camera viewfinder**, frames teammates + landmarks inside the rule-of-thirds box, and snaps real PNG postcards for **Fun + Friendship bonuses**. | **Group Selfie:** Slows nearby friends briefly for a perfect shot (`+15` Friendship, saved postcard). | Falling behind while framing triggers minor delay pressure. |

### Scaling Rules (2–8 Players)
- **2 players:** Each gets **2 core roles** (e.g., Leader+Health, Cashier+Foodie) with simplified single-press secondary prompt.
- **3 players:** One rotating player holds a 2nd core role; all 4 core roles always active.
- **4 players:** Exact **1:1 core roles** (Leader, Cashier, Foodie, Health Guard) — **sweet spot for vertical slice!**
- **5–8 players:** Add roles 5 → 9 in unlock order: `Negotiator` (5), `Luggage Manager` (6), `Photographer` (7), `Explorer` (8), `Navigator` (bonus swap/choice).

---

## 4. Secret Missions (Optional Mode, 4–8 Players)
Hidden per-player side objective delivered privately via `secrets/{code}/{uid}` (never readable by teammates!) — adds replayable social comedy **without** breaking co-op:
- *Example (Foodie):* "Sneak at least 2 street snacks into teammates' hands before dusk."
- *Example (Cashier):* "Reject at least 1 overpriced vendor and keep ≥₹1,000 reserve."
- *Example (Photographer):* "Capture 2 photos with at least 3 friends inside the frame."
- *Example (Health Guard):* "Don't let any teammate drop below 25 Energy."
- *Example (Troublemaker / Fun twist — optional):* "Spend at least ₹500 on one totally silly souvenir without the team going broke."
- Completing a secret mission awards `+15` personal badge points and a hilarious reveal line in the **Trip Report**.

---

## 5. Difficulty, Meters & Rebalanced Economy
Addresses the **v1 balance audit** (where 100% of random runs survived and scored 123–132!).

| Setting | Wallet Multiplier | Planning Cost (Paid Upfront) | Drain Rate | Rescue Limit |
| --- | --- | --- | --- | --- |
| **Chill** | `×1.35` | `30%` of budget | `0.75×` | 2 rescues |
| **Normal** | `×1.00` | `45%` of budget | `1.00×` | 1 rescue |
| **Survival** | `×0.72` | `50%` of budget | `1.35×` | 1 hard rescue |

### Shared Team Meters + Personal Stamina
- **Shared (Team HUD):** `Money (₹)`, `Fun (0–100)`, `Friendship (0–100)`, `Trip Clock`.
- **Personal (Floating Ring + Bottom Bar):** `Stamina / Energy (0–100)` + `Warmth / Hydration (0–100)` depending on destination biome!
  - If **one** player hits `0` Energy, they sit down exhausted until the **Health Guard** (or any teammate helping at 50% speed) brings tea/first-aid!
  - If **everyone** collapses OR **Money** hits `0` during a mandatory toll/stay, a **Live 30 s Rescue Scramble** triggers inside the 3D scene (e.g., help load crates at the cafe for ₹800, or gather firewood to warm up). Failing ends the trip early with a report.

### Rebalanced Scoring Formula
- `Score = round(0.35 × Money% + 0.25 × AvgTeamStamina + 0.20 × Fun + 0.20 × Friendship + CompletedObjectives × 3 + SecretMissionBonus)`
- **Rating bands:**
  - `< 60`: **Trip Disaster (Hilarious!)**
  - `60–79`: **Survived, Barely**
  - `80–99`: **Good Trip**
  - `100–114`: **Legendary Trip**
  - `115+`: **Hall of Fame** *(target: top ~10% of coordinated teams!)*

---

## 6. Destinations Overview (All 6 Biomes)
| # | Destination | Base Budget | Signature Biome Hazard | Vehicle | Key Physical Stations |
| --- | --- | --- | --- | --- | --- |
| 1 | **Darjeeling** *(Vertical Slice)* | ₹12,000 | Fog + Cold Wind | Toy Train & Shared Jeep | Mall Road Stalls, Tea Estate Gate, Viewpoint Deck, Momos Stand |
| 2 | **Goa** *(MVP #2)* | ₹18,000 | Heat / UV + Rush Traffic | Scooters | Rental Check Lot, Beach Shack Kitchen, Old Goa Arch, Flea Market |
| 3 | **Himachal** *(Expansion)* | ₹16,000 | Steep Slope + Snow Gusts | Tempo Traveller | Campfire Ridge, Landslide Detour, River Bridge, Gear Shop |
| 4 | **Kerala** *(Expansion)* | ₹20,000 | Monsoon Rain + Boat Drift | Houseboat | Spice Dock, Boat Deck Cargo, Floating Market, Backwater Jetty |
| 5 | **Arunachal** *(Expansion)* | ₹21,000 | High Altitude + Weak Signal | 4×4 Sumo | Permit Checkpoint, Monastery Steps, Fuel Can Rack, Noodle Stall |
| 6 | **Kashmir** *(Expansion)* | ₹22,000 | Freezing Mist + Slippery Ice | Shikara & Cab | Dal Lake Dock, Carpet Market, Snow Pass, Kahwa Boat |

---

## 7. What We Deliberately Keep from v1 vs Cut
- **Keep:** Smooth 6-char room code join, plain-text 200-char chat box, `src/game/` pure rules style, zero-dependency Web Audio synth (upgraded), mobile-first UI, `textContent` XSS safety, Firebase anonymous sessions.
- **Replace:** Quiz/voting challenge cards as the primary gameplay loop → **real-time 3D role stations + physical interactions**. (Quick 10-second vote bubbles stay *only* for lobby destination choice and optional emergencies!)
- **Cut / Defer:** Public global voice servers, open-world continuous roads connecting cities, real-time cloth/hair physics, accounts/passwords, paid cosmetics, native iOS/Android App Store builds.
