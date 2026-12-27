# Architecture

## Tech stack
| Part | Choice |
|---|---|
| Language | JavaScript (ES modules) with JSDoc types |
| Build tool | Vite |
| UI | HTML, CSS and plain JavaScript |
| Backend | Firebase Anonymous Auth, Realtime Database, Hosting |
| Tests | Vitest |
| Lint and format | ESLint, Prettier |
| 3D (post-MVP) | Three.js |

## Folder structure
```
trip-with-friends/
├── index.html
├── public/            # images, sounds
├── src/
│   ├── main.js        # startup and screen switching
│   ├── firebase/      # config.js, auth.js, rooms.js (only Firebase code)
│   ├── game/          # pure logic: roles.js, meters.js, events.js, score.js, rng.js
│   ├── host/          # engine.js (runs only on the host)
│   ├── state/         # store.js
│   ├── ui/            # screens/, components/
│   ├── minigames/     # packing.js, bargain.js, quiz.js
│   ├── content/       # roles.json, darjeeling.json, goa.json, common.json, destinations.json
│   └── styles/
├── tests/
├── database.rules.json
├── firebase.json
├── .env.example
└── package.json
```

## Data flow
1. A player taps something, and the UI calls a function in `firebase/rooms.js`.
2. The player writes only their own vote or choice.
3. The host's `engine.js` reads it, applies the rules in `game/` and writes the new state.
4. Every client listens to the room and redraws.

The Realtime Database is the single source of truth. `store.js` holds a local copy and notifies the screens. Modules in `game/` never touch Firebase or the page.

## Database schema
```
rooms/{code}
  meta:     { hostId, status: "lobby"|"playing"|"ended", createdAt }
  settings: { roleMode, budget, days, timer, destinationMode, discussionTime }
  players/{uid}: { name, choice, roles: { cashier: true }, connected, ready }
  rolePicks/{uid}: roleId
  chat/{messageId}: { uid, text, sentAt }
  state:    { phase: "lobby"|"discussion"|"planning"|"journey"|"report", destination, day, slot, money, energy, fun, friendship, challengeId, deadline, seed }
  votes/{roundId}/{uid}: optionId
  results/{uid}: { missionDone }          # post-MVP

secrets/{code}/{uid}: { missionId }        # post-MVP
```
Secrets sit outside `rooms` because a read permission on a parent also covers its children.

## Content format
```json
{
  "id": "toy-train-full",
  "slot": "morning",
  "role": "leader",
  "text": "The toy train is full. What now?",
  "options": [
    { "id": "jeep", "label": "Take a shared jeep",
      "effects": { "money": -600, "energy": -5, "fun": 0, "friendship": 0 } },
    { "id": "wait", "label": "Wait for the next train",
      "effects": { "money": 0, "energy": -15, "fun": 10, "friendship": -5 } }
  ]
}
```
A challenge may have `"minigame": "bargain"` in place of options. All prices are game values.

## Internal API
| Function | Does |
|---|---|
| `createRoom(name, settings)` | returns the room code |
| `joinRoom(code, name)` | adds the player |
| `watchRoom(code, callback)` | live updates |
| `submitVote(code, roundId, optionId)` | saves own vote |
| `assignRoles(players, mode, seed)` | returns roles per player (pure) |
| `applyEffects(state, effects)` | returns the new state (pure) |

## Security rules (`database.rules.json`)
```json
{
  "rules": {
    "rooms": {
      "$code": {
        ".read": "auth != null",
        "meta": {
          ".write": "auth != null && ((!data.exists() && newData.child('hostId').val() === auth.uid) || data.child('hostId').val() === auth.uid || (newData.child('hostId').val() === auth.uid && root.child('rooms').child($code).child('players').child(auth.uid).exists() && root.child('rooms').child($code).child('players').child(data.child('hostId').val()).child('connected').val() === false))"
        },
        "settings": { ".write": "root.child('rooms').child($code).child('meta/hostId').val() === auth.uid" },
        "state": { ".write": "root.child('rooms').child($code).child('meta/hostId').val() === auth.uid" },
        "players": {
          "$uid": { ".write": "auth.uid === $uid || root.child('rooms').child($code).child('meta/hostId').val() === auth.uid" }
        },
        "votes": { "$round": { "$uid": { ".write": "auth.uid === $uid" } } },
        "rolePicks": { "$uid": { ".write": "auth.uid === $uid" } },
        "chat": {
          "$msg": {
            ".write": "!data.exists() && newData.child('uid').val() === auth.uid && root.child('rooms').child($code).child('players').child(auth.uid).exists()",
            ".validate": "newData.hasChildren(['uid','text','sentAt']) && newData.child('text').isString() && newData.child('text').val().length <= 200"
          }
        },
        "results": { "$uid": { ".write": "auth.uid === $uid" } }
      }
    },
    "secrets": {
      "$code": {
        "$uid": {
          ".read": "auth.uid === $uid",
          ".write": "root.child('rooms').child($code).child('meta/hostId').val() === auth.uid"
        }
      }
    }
  }
}
```
Test these rules before launch. Because the host's browser runs the game, a host could cheat. That is acceptable for friends. Move the logic to a server before adding public leaderboards.
