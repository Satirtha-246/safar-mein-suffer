# Rules for Contributors and AI Agents

Read `GDD.md`, `ARCHITECTURE.md` and `TASKS.md` before changing code.

## Workflow
- Do one task from `TASKS.md` at a time, then tick it.
- Do not add features outside the MVP unless asked.
- If a change conflicts with the documents, ask first, then update the document.
- Run `npm run lint` and `npm test` before every commit.
- Use short commit messages such as `feat: add role assignment`.

## Naming
- Files: `camelCase.js`. JSON ids: `kebab-case`.
- Variables and functions: `camelCase`. Constants: `UPPER_SNAKE_CASE`.
- CSS classes: `kebab-case`.

## Code style
- ES modules, `const` by default, no `var`.
- Small functions with JSDoc for exported ones.
- Prettier formats the code.

## Hard rules
- Only files in `src/firebase/` import Firebase.
- `src/game/` stays pure: no DOM, no network, no `Math.random()`. Use the seeded `rng.js`.
- Only the host engine writes `state`.
- Challenges live in JSON, never inside code.
- Show player names with `textContent`, never `innerHTML`.
- Never commit `.env` files or private keys. Firebase web config is not a secret, so data is protected by database rules.
- Never open the database rules to everyone.
- Write unit tests for all logic in `src/game/`.
- Ask before adding a new dependency. The developer's machine has little storage.
- Design for a 360 px wide phone first.

## Definition of done
The task works on phone and laptop, tests and lint pass, and the documents still match the code.
