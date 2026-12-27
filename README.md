# Safar-Mein-Suffer

A co-operative browser game: join your friends, take a role, vote on a trip and survive the challenges together.

**Status:** planning. The commands below will work after Phase 1 in `TASKS.md`.

## Screenshots
To be added.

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
| Build | `npm run build` |
| Preview build | `npm run preview` |

## Deploy
```bash
npx firebase login
npx firebase use --add
npm run build
npx firebase deploy --only hosting,database
```
Set the Hosting public folder to `dist` during `firebase init`.

## Documents
- [GDD.md](docs/GDD.md): what we are building
- [ARCHITECTURE.md](docs/ARCHITECTURE.md): how it is built
- [TASKS.md](docs/TASKS.md): what to do next
- [AGENTS.md](docs/AGENTS.md): coding rules
