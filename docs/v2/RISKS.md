# Safar-Mein-Suffer v2 — Risk Register & Mitigations

| # | Risk | Likelihood | Impact | Mitigation / Fallback |
| --- | --- | --- | --- | --- |
| 1 | **Scope explosion (solo student burnout)** — trying 6 3D worlds + 9 roles + voice at once and never shipping | **Very High** | Critical | Strict vertical slice: ship **Darjeeling 3D + 4 roles** first, then Goa (`v2.0`), then expand. Follow the **Cut List** in `ROADMAP.md`. |
| 2 | **Mid-range Android overheating / low FPS (< 28 FPS)** | High | High | Low-poly palette-atlas meshes, `InstancedMesh`, DPR cap (`1.25` Medium / `1.0` Low), zero dynamic shadows on Low, **automatic 2D top-down Canvas fallback** with full gameplay parity. |
| 3 | **MacBook Air M2 low storage (`24 GiB` free!)** | High | High | No Unity/Unreal, no Docker, no local Java Firebase Emulator. Keep raw assets `< 200 MB`, run Playwright tests in **GitHub Actions CI**, store optional Blender files on an external drive / cloud. |
| 4 | **Surprise cloud billing** (Firebase Blaze / Cloudflare DO) | Medium | High | Keep prototyping on **no-card** free tiers / local Node server. If enabling a card later: set **hard \$1–\$5 budget alerts**, rate-limit WebSocket messages, cap room count & auto-close idle rooms after 10 min. |
| 5 | **3D controls feel clunky on 360 px portrait phones** | High | High | Test joystick + follow camera on a **real Android phone in Phase 2** before building any other destination! Keep camera elevated (`~38–42°`) with generous auto-aim interact radius (`2.5–3 m`). |
| 6 | **Multiplayer desync / rubber-banding on Indian 4G** | Medium | High | Compact 10 Hz quantized snapshots (`~60–90 B/player`), client-side prediction + `lerp` smoothing, **60 s reconnect token hold**. Never stream raw Three.js matrices! |
| 7 | **Cheating on public leaderboards** (host-browser trust) | Medium | Medium | Do **not** launch public leaderboards or daily challenges until game logic runs on an **authoritative server** (Phase 4 / Phase 8). Keep v1/early-v2 rooms marked *friends-only*. |
| 8 | **WebGL context lost / phone locks screen mid-game** | Medium | Medium | Listen for `webglcontextlost` event; pause rendering cleanly and restore state from the store/server (or offer instant 2D mode switch). |
| 9 | **Asset licence violations (copyrighted models/audio)** | Low | High | Only use **CC0** (`Kenney`, `Quaternius`, verified `Poly Pizza` / `Freesound`) or **original** procedural meshes/Web Audio. Keep a `CREDITS.md` file logging every external URL & licence. |
| 10 | **Content fatigue (writing 6 biomes alone)** | High | Medium | Share station mechanics across biomes; reuse props with palette swaps; keep each hub compact (`~80×80 m`, 5–7 stations) so quality stays high instead of empty filler. |
| 11 | **Voice chat NAT failures & mobile battery drain** | High (if P2P) | Medium | Default to **external call button** (Discord/WhatsApp/Meet) for v2.0. Never build 8-player P2P mesh WebRTC. |
| 12 | **Privacy / inappropriate chat in public rooms** | Medium | Medium | Keep rooms **invite-only by 6-char code** (no public lobby browser!). Plain-text `textContent` rendering, rate-limit `1 msg/s`, simple client **Mute player** button, zero personal data stored. |
| 13 | **Editor/branch drift (seen in v1 with stale `src/main.js` tab)** | Low | Low | Close old tabs after pulls, merge `feat/phase-*` into `main` at each milestone, run GitHub Actions CI checks on PRs. |

---

## Biggest Strategic Warning (Technical Director Note)
If after Phase 2 (**Darjeeling 3D Hub**) walking around and interacting with stations already makes **2 friends laugh out loud on a phone**, you have a **hit** — keep going! If it feels confusing or sluggish on Android, **fix the camera, controls, and 2D/3D clarity BEFORE adding a single line of Goa, Himachal, or 8-player code.**
