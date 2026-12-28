# Safar-Mein-Suffer

A co-operative browser game: join your friends, take a role, vote on a trip and survive the challenges together.

**Status:** Live MVP playable at [https://safar-mein-suffer.web.app](https://safar-mein-suffer.web.app) (Solo Darjeeling + Online 2–4 player rooms for Darjeeling & Goa).

## Screenshots
> Add real screenshots to `public/screenshots/` and uncomment the lines below once captured on a phone (360 px) and laptop.

| View | Capture checklist |
| --- | --- |
| Home & Lobby | Room code, players list, settings panel, Quick Start |
| Discussion Zone | 6 trip cards (Darjeeling & Goa playable), countdown, chat |
| Challenge & Mini-games | Meters bar + Packing / Bargaining / Quiz on 360 px phone |
| Trip Report | Score, rating badge, final meters, trip story |

<!--
![Home screen](public/screenshots/home.png)
![Discussion zone](public/screenshots/discussion.png)
![Challenge card on mobile](public/screenshots/mobile-challenge.png)
![Trip report](public/screenshots/report.png)
-->

## Prerequisites
- Node.js 22.12 or newer
- A Firebase project with Anonymous Auth and Realtime Database
- Git

## Setup
```bash
git clone <your-repo-url>
cd safar-mein-suffer
npm install
cp .env.example .env.local
```

Fill `.env.local` with your Firebase web config:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
```

## Commands
| Task | Command |
|---|---|
| Run locally | `npm run dev` |
| Test | `npm test` |
| Lint | `npm run lint` |
| Format check | `npm run format:check` |
| Build | `npm run build` |
| Preview build | `npm run preview` |

## Deploy
```bash
firebase login
firebase use --add
npm run build
firebase deploy --only hosting,database
```
Database rules are defined in `database.rules.json` (root closed, auth required, host-only state/settings/roles).

## Documents
- [GDD.md](docs/GDD.md): what we are building
- [ARCHITECTURE.md](docs/ARCHITECTURE.md): how it is built
- [TASKS.md](docs/TASKS.md): what to do next
- [AGENTS.md](docs/AGENTS.md): coding rules
