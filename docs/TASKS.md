# Tasks

Work from top to bottom. Each task should take 30 minutes to a few hours.

## Phase 0: Test on paper
- [x] Write the 4 role cards (see `docs/phase-0-paper-test.md`)
- [x] Write one full day (morning, afternoon, evening) on paper (see `docs/phase-0-paper-test.md`)
- [ ] Play it with friends, time it, and note where anyone waits or gets bored *(desk walkthrough done; real friend playtest still pending)*
- [x] Update `GDD.md`

## Phase 1: Setup
- [x] Create the GitHub repository and add these documents
- [x] Create the Vite project (vanilla JavaScript)
- [x] Add ESLint, Prettier and Vitest with their config and npm scripts
- [x] Create the Firebase project, enable Anonymous Auth and Realtime Database
- [x] Add `.env.example`, `.gitignore` and `firebase/config.js`
- [x] Run `firebase init` for Hosting and Database (created `firebase.json` and locked `database.rules.json`; link your project with `firebase use --add`)
- [x] Deploy an empty page (deployed single-player prototype + locked rules to https://safar-mein-suffer.web.app)

## Phase 2: Single-player prototype
- [x] Write `rng.js` (seeded random) with tests
- [x] Write `meters.js` (apply effects, limits) with tests
- [x] Write `roles.js` (Auto, Choose, Host assigns) with tests
- [x] Write `events.js` (pick the next challenge) with tests
- [x] Write `score.js` with tests
- [x] Add `roles.json`
- [x] Add the first 5 challenges to `darjeeling.json`
- [x] Build the challenge card screen
- [x] Build the meters bar
- [x] Build the trip report screen
- [x] Reach 9 items (3 morning, 3 mini-game, 3 evening)
- [ ] Content batch 1: up to 14 items
- [ ] Content batch 2: up to 19 items
- [ ] Content batch 3: up to 24 items
- [ ] Content batch 4: up to 30 items
- [ ] Content batch 5: up to 36 items (can continue during later phases)
- [ ] Skip items the room has already seen

## Phase 3: Multiplayer
- [x] Add anonymous sign-in
- [x] Write create room and join room
- [x] Build the home and lobby screens
- [x] Build the room settings panel and Quick Start
- [x] Build role reveal and role choosing
- [x] Write `store.js` and live room listening
- [x] Add voting and tie-break
- [x] Write `destinations.json` for the 6 trip cards
- [x] Build the discussion screen with cards and countdown
- [x] Add role picking and Ready button to it
- [x] Add text chat with a 200-character limit
- [x] Write Goa content and shared events
- [x] Write the host engine
- [x] Add the turn timer
- [x] Add role powers
- [x] Add the rescue challenge
- [x] Handle player reconnect
- [x] Handle host takeover
- [x] Add and test database rules *(hardened rules + static audit test in `tests/databaseRules.test.js`; deploy & run live Console Playground / 4-phone test next)*
- [ ] Test with 4 real phones

## Phase 4: Mini-games and polish
- [x] Packing mini-game
- [x] Bargaining mini-game
- [x] Destination quiz
- [x] Icons, illustrations and animations
- [x] Sounds with a mute button
- [x] Mobile layout fixes

## Phase 5: Launch
- [ ] Playtest with two friend groups; a full game must take 15–20 minutes *(log sheet in `docs/phase-5-launch-checklist.md`)*
- [ ] Balance meters and prices *(3,000-game simulation done in `docs/phase-5-launch-checklist.md`; tuning awaits approval)*
- [x] Fix the main bugs *(preserved chat draft/focus on live updates + highlighted active vote card)*
- [x] Write the README screenshots section
- [x] Deploy to Firebase Hosting and share the link *(live at https://safar-mein-suffer.web.app)*

## Later
- [ ] 3D map with Three.js
- [ ] Secret missions
- [ ] Extra roles and player limit of 8
- [ ] Destination voting and more destinations
- [ ] Trip album and leaderboard
