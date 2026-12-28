# Phase 5: Launch Checklist & Balance Audit

Live link to share: **https://safar-mein-suffer.web.app**

## 1. Automated Balance Audit (3,000 Simulated 3-Day Runs)
Ran across `Darjeeling` and `Goa` (500 random-affordable runs each mode) using the actual game modules in `src/game/`:

| Destination | Mode | Survive | Avg Score | Legendary | Good | Survived, barely | Avg End ₹ | Avg E | Avg Fun | Avg Fr |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Darjeeling | Tight | 100% | 123 | 336 | 164 | 0 | ₹4,871 | 76 | 85 | 89 |
| Darjeeling | Normal | 100% | 126 | 409 | 91 | 0 | ₹8,795 | 78 | 84 | 90 |
| Darjeeling | Rich | 100% | 127 | 415 | 85 | 0 | ₹14,870 | 77 | 83 | 88 |
| Goa | Tight | 100% | 127 | 412 | 88 | 0 | ₹8,115 | 79 | 93 | 89 |
| Goa | Normal | 100% | 131 | 462 | 38 | 0 | ₹14,059 | 80 | 94 | 90 |
| Goa | Rich | 100% | 132 | 468 | 32 | 0 | ₹23,188 | 80 | 94 | 90 |

### Findings & Recommended Tuning (ask before updating `docs/GDD.md`)
- **Too generous right now:** ~80–94% of random playthroughs reach **Legendary trip** (≥ 120), and **0** hit **Survived, barely** (< 80) or the **Rescue Challenge**.
- **Two easy fixes after real friend playtesting:**
  1. Add the **Planning phase upfront cost** (e.g., ~₹3,200 Tight / ~₹6,200 Normal for Darjeeling) before Day 1 starts, just like the Final Game Plan example.
  2. Tighten **rating bands** or increase event costs/energy drains (e.g., *Good trip* `95–129`, *Legendary trip* `130+`, OR drop challenge bonus from `+5` to `+3`).

## 2. Main Bugs Fixed in Phase 5
- **Chat draft & focus wipe:** typing in the chat box no longer gets cleared or loses keyboard focus when another player votes, chats, or toggles Ready.
- **Vote highlight in multiplayer:** your chosen option card now highlights clearly with a **"Your vote"** badge and `aria-pressed="true"`.

## 3. Friend Group Playtest Log (Target: 15–20 minutes per 3-day game)

### Group 1
- **Date / players:** __________
- **Destination & settings:** __________
- **Total time:** _____ min *(target: 15–20 min)*
- **Funniest moment:** __________
- **Anything confusing or slow:** __________
- **Bugs seen (phone model + browser):** __________

### Group 2
- **Date / players:** __________
- **Destination & settings:** __________
- **Total time:** _____ min *(target: 15–20 min)*
- **Funniest moment:** __________
- **Anything confusing or slow:** __________
- **Bugs seen (phone model + browser):** __________

## 4. Launch Verification Checklist
- [x] Deployed to Firebase Hosting (`https://safar-mein-suffer.web.app`)
- [x] Hardened Realtime Database rules active (`auth != null`, host-only writes, locked root & secrets)
- [ ] Playtest with Group 1 and Group 2
- [ ] Apply balance tuning based on playtest feedback
- [ ] Capture 4 screenshots and uncomment them in `README.md`
- [ ] Open PR & merge `feat/phase-5-launch` into `main`
