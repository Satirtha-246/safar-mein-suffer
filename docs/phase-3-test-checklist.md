# Phase 3: Multiplayer Test Checklist (Tabs & 4 Real Phones)

Run this checklist **after** deploying the updated `database.rules.json` and Hosting build.

## 1. Quick Check in 2–4 Browser Tabs (Incognito / Different Profiles)
- Note: Use **different browser profiles or incognito windows** (same normal profile shares one anonymous Firebase Auth UID across tabs!).
- [ ] Open `https://safar-mein-suffer.web.app` at **360 px width** (DevTools device toolbar) and on **desktop**.
- [ ] Tab 1: enter name → **Create room** → copy 6-character code.
- [ ] Tabs 2–4: enter names → paste code → **Join room** → verify all names appear live in Lobby.
- [ ] Try joining with a **wrong code** → clear error message appears.
- [ ] Try joining with a **5th player** → clear `"room is full"` error appears.
- [ ] Host changes settings (Budget, Days, Role mode = **Choose**) → other tabs update live.
- [ ] Host taps **Start discussion zone** → all tabs jump to Discussion with countdown timer.
- [ ] Vote on Darjeeling vs Goa, send chat messages (check 200-char counter, try `<b>hi</b>` and confirm it renders as plain text, NOT bold!).
- [ ] Tap **Ready** on every tab → Discussion ends early and shows **Role Reveal** with all 4 roles assigned.
- [ ] Host taps **Start planning / Start Day 1** → vote on events, try **Daily role power** once per day (verify button disables afterwards).
- [ ] Play through to **Trip Report** → verify score, rating, meters, and trip story match.

## 2. Disconnect & Host Takeover Check
- [ ] During Journey, close **Tab 2** briefly → verify Tab 2 shows **Offline** in Lobby/state. Reopen with the same profile → rejoins keeping its role.
- [ ] Close the **Host** tab → verify a connected player claims Host automatically and can keep advancing the game.

## 3. Real 4-Phone Check (Mobile Data + Wi-Fi)
- [ ] Repeat the full game with 4 friends on real phones.
- [ ] Confirm no horizontal side-scrolling, readable buttons, smooth chat, and clear error messages.
- [ ] Tick **"Test with 4 real phones"** in [`docs/TASKS.md`](TASKS.md) once finished!

## 4. Firebase Console Rules Playground Check (Optional Extra Safety)
Open **Firebase Console → Realtime Database → Rules → Rules Playground**:
- Simulate **unauthenticated read** on `/rooms/ABC234` → **Denied**.
- Simulate **authenticated read** on `/secrets/ABC234/other-uid` as `my-uid` → **Denied**.
- Simulate **authenticated write** on `/rooms/ABC234/state` as a **non-host** UID → **Denied**.
- Simulate **chat write** with empty text or >200 chars → **Denied**.
