# Safar-Mein-Suffer v2 — 3D Art, World, Assets & Performance Spec

> **Golden Rule:** Every 3D object must help gameplay **read instantly on a 6-inch phone screen** at arm's length. Pretty screenshots mean nothing if a mid-range Android phone hits 15 FPS or takes 12 seconds to load.

---

## 1. Visual Art Direction
- **Style:** Bright, joyful, **stylized low-poly India** (clean flat-shaded/toon-stepped palettes, chunky silhouettes, crisp rims — inspired by *A Short Hike*, *Tunic*, and *Overcooked*).
- **Color Storytelling:** Distinct warm/cool palette per destination so players recognize the biome in `< 0.5 s`:
  - **Darjeeling:** Tea-leaf emerald, colonial cream/terracotta, crisp misty sky blue, warm lantern amber.
  - **Goa:** Turquoise water, sun-bleached sand, coral shack awnings, palm green, mango sunset.
  - **Himachal:** Pine green, granite grey, glacier white, prayer-flag pops of red/yellow/blue.
  - **Kerala:** Deep backwater teal, paddy green, teak wood brown, marigold accents.
  - **Arunachal:** Slate mist, crimson monastery walls, misty gold sunbeams, turquoise river.
  - **Kashmir:** Snow blue-white, chinar crimson/amber, dark walnut houseboats, deep lake indigo.
- **Player Readability:** Every role wears a **high-contrast silhouette + hat/backpack icon** (Leader = golden cap/map board, Cashier = teal vest/coin satchel, Foodie = orange apron/tray, Health Guard = crisp white/red cross medkit) + subtle **floating role badge** + **ground ring color** so players never confuse who is who in third person!

---

## 2. 3D Elements: Gameplay Purpose & 2D Fallback

| 3D Element | How It Helps Play | Simple 2D Fallback (Canvas / Card) |
| --- | --- | --- |
| **3D Trip Map (India Route Diorama)** | Replaces boring text destination cards — players see India's relief, clickable low-poly pins, route arcs, and weather clouds before voting. | Flat SVG illustrated India map with tappable city pins & budget tags. |
| **Third-Person Destination Hub (~80×80 m)** | Shows spatial relationships immediately: *"Food stall is downhill, Health tent is by the bus, friends are waving over there!"* | Clean 2D top-down HTML5 Canvas mini-map with moving colored dots, icons, and tap/joystick movement! |
| **Role Stations (Vendor, Dhaba, Med Tent, Map Board, Roof Rack)** | Diegetic interaction cues (glowing floor rings, bobbing icons, smoke/steam, price boards) remove wall-of-text tutorials. | Labeled station tiles with radial progress rings on the 2D top-down map. |
| **Trip Vehicles (Toy Train, Jeep, Scooters, Houseboat, Shikara, 4×4)** | Visualizes departure countdown, arrival transitions, cargo loading (Luggage Manager!), and team togetherness. | Side-scrolling 2D SVG vehicle progress bar across route milestones. |
| **Low-Poly Player Avatars (Capsule/Stylized Characters)** | Instant body-language comedy: carrying trays, sprinting with medkits, shivering in fog, waving when calling for help! | Colored circular avatar tokens with role icon + bobbing state bubbles. |
| **Weather & Time-of-Day (Fog, Rain, UV Glow, Dusk)** | Communicates danger without reading meters (fog hides paths → Navigator shines; dusk turns lanterns on → hurry to homestay!). | Subtle CSS tint overlay + crisp icon badge (`Fog`, `Heat`, `Dusk`). |
| **Photographer Viewfinder Overlay** | Frames friends + landmarks directly inside the live 3D scene to create real PNG postcards for the Trip Album. | Stylized postcard snapshot card composited from avatar icons + landmark SVG. |

---

## 3. Camera, Lighting & Animation
- **Third-Person Camera:**
  - Smooth follow camera (`lerp` damping) behind/above the player (`~10–12 m` distance, `~38°–42°` downward tilt — keeps **both** your avatar AND upcoming stations/friends visible on narrow 360 px portrait phones!).
  - Drag horizontally to orbit gently; auto-clamps pitch so players never flip under terrain.
  - Lightweight raycast/height-clamp so walls never block the player.
  - Subtle **trauma shake** (`game-feel`!) only on impacts (slipped bag, honked jeep, failed bargain) — disabled when `prefers-reduced-motion` is on.
- **Lighting (Ultra-Cheap for Mobile WebGL):**
  - **1× `HemisphereLight`** (sky/ground bounce — zero shadows, huge warmth!).
  - **1× `DirectionalLight`** (sun/moon with low-res `512×512` baked or single tight shadow map around the active player on Medium/High quality; **shadows OFF** on Low/Android fallback!).
  - **No** real-time point-light spam (emissive materials + fake glowing floor disc meshes for lanterns/stalls!).
  - Vertex colors + **1 shared 256×256 palette gradient texture** across almost all meshes = drastic draw-call reduction!
- **Animation:**
  - Prefer **procedural squash-and-stretch, bobbing walk cycles, leaning turns, and arm swings** on chunky low-poly limb groups before importing heavy skeletal rigs (huge storage & RAM savings!).
  - Idle props: gently spinning prayer flags, steam puffs (10–20 instanced billboards), bobbing station rings.

---

## 4. Asset List, Sources, Licences, Formats & Size Budgets

> **MacBook Air M2 storage rule:** Keep **all** raw assets inside a small budget (`< 200 MB` source total), avoid Unity/Unreal, and run **compressed GLB** (`Draco` or `Meshopt` via `@gltf-transform/cli` only when processing assets).

| Asset Category | Source (Free First!) | Licence | Format | Max Size Budget |
| --- | --- | --- | --- | --- |
| **Base Low-Poly Props** (trees, crates, tents, lanterns, rocks, boats, food stalls) | [Kenney.nl](https://kenney.nl/assets), [Quaternius](https://quaternius.com/), [Poly Pizza](https://poly.pizza/) | CC0 (no attribution required, verify each pack!) | `.glb` (Meshopt/Draco) | `≤ 400 KB` per destination pack |
| **Custom India Hero Props** (Toy train, Darjeeling gate, momo stall, Goa shack, shikara, monastery) | Simple **procedural Three.js meshes** first → optional Blender (`~800 MB`, external SSD if tight) | Original (project owned) | `.glb` / JS module | `≤ 250 KB` per hero prop |
| **Character Avatars** (9 roles: shared rig + swappable hat/vest/prop) | Shared base low-poly mesh + vertex colors / accessory swap | Original / CC0 | `.glb` (1 shared base!) | `≤ 180 KB` **total** for all 9 roles |
| **Palette & UI Icons** | 1 shared `256×256` atlas + inline SVG icons | Original / Lucide (ISC) | `.png`/`.webp` + inline SVG | `≤ 30 KB` total |
| **Environment Ground / Terrain** | Heightfield / chunked low-poly grid generated procedurally from tiny JSON seed | Original | JSON + JS generator | `≤ 20 KB` per destination |
| **Sky / Environment Map** | Procedural CSS/shader gradient dome (no 4K HDRI files!) | Original | GLSL / Canvas gradient | `≤ 2 KB` |
| **Audio SFX & Music** | Web Audio synth (v1) + optional short loops from Kenney/Freesound (CC0) | CC0 / Original | `.ogg` / `.mp3` mono 64–96 kbps | `≤ 350 KB` per biome loop, `≤ 150 KB` SFX |
| **Fonts** | System UI stack (zero download!) or 1 subset `.woff2` display font | System / OFL | `.woff2` | `0–45 KB` |

### Per-Destination Load Budget
- **Initial Shell (Home / Lobby — NO 3D yet):** **`≤ 150 KB` gzipped** *(lazy-load `three` only when entering 3D map or game hub!)*.
- **Shared 3D Core (`three` subset + avatar + FX):** **`≤ 280 KB` gzipped**.
- **Per-Destination Pack (lazy-loaded on demand!):** **`≤ 1.2 MB` total** (GLB + textures + biome audio loop).

---

## 5. Mid-Range Android Performance Targets & How to Measure

*Reference device: Snapdragon 695 / Helio G99 Android phone, 4–6 GB RAM, Chrome Mobile, 4G network.*

| Metric | Target (Good) | Hard Red Line (Fallback to 2D) | How to Measure |
| --- | --- | --- | --- |
| **Frame rate (3D hub)** | **45–60 FPS** (cap DPR at `1.5`, Low mode `1.0`) | `< 28 FPS` sustained for 5 s → offer 2D mode | Built-in dev FPS overlay + Chrome Remote Debugging Perf trace |
| **Draw calls per frame** | `≤ 45` (`InstancedMesh` for trees/rocks/flags) | `> 80` | `renderer.info.render.calls` logged in `?debug=1` mode |
| **Triangles visible** | `≤ 25,000` (vertical slice) / `≤ 45,000` (max) | `> 80,000` | `renderer.info.render.triangles` |
| **Initial load (Home, 4G)** | **`≤ 2.0 s`** LCP | `> 3.5 s` | Lighthouse Mobile (Slow 4G) |
| **Destination 3D load** | **`≤ 4.0 s`** from tapping Start | `> 7.0 s` | Custom `performance.mark()` around dynamic import + GLB load |
| **JS Heap + GPU Memory** | `≤ 120 MB` tab RAM (`dispose()` every scene switch!) | `> 220 MB` (Android tab kill risk) | Chrome DevTools Memory + `renderer.info.memory` |
| **Download per destination** | `≤ 1.2 MB` | `> 2.5 MB` | Vite bundle analyzer + Network tab transfer column |

### Automatic Graphics Quality Ladder
1. **High** (desktop / flagship phones): DPR `≤ 1.75`, 1 soft shadow map (`1024`), weather particles (`60`).
2. **Medium** (default Android): DPR `≤ 1.25`, simple blob shadow discs, weather particles (`25`), fog enabled.
3. **Low** (battery saver / weak GPU): DPR `1.0`, zero dynamic shadows, flat shading only, simplified particles (`8`).
4. **2D Mode** (no WebGL / user toggle / sustained `< 25 FPS`): crisp 2D top-down Canvas hub — **full gameplay parity with every role!**
