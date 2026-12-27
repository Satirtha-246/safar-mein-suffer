# Safar-Mein-Suffer: Game Design Document

## Overview
A browser game where friends join a room, take roles, plan a trip and complete challenges until the trip ends. It is co-operative: the team wins or struggles together.

- **Players:** 2–4 in the MVP, up to 8 later
- **Devices:** phone and laptop browsers
- **Session length:** 15–20 minutes for a full 3-day game
- **Audience:** college friends and casual groups

## Core loop
1. A challenge or event appears.
2. The responsible role leads, and others help or vote.
3. The team picks an option or plays a mini-game.
4. The four meters change and the trip moves forward.

## Game flow
1. **Lobby:** host creates a room, sets options and shares a 6-character code.
2. **Discussion zone (3 min):** the host has already set the room options. Players vote on the trip, chat by text and do any manual choices such as picking roles. It ends early when everyone taps Ready. Then the trip and roles are revealed.
3. **Planning (2 min):** vote on transport, stay and one activity at the chosen destination.
4. **Journey:** each day has three events:
   - Morning: a team vote (45 s).
   - Afternoon: a mini-game everyone plays (60 s).
   - Evening: the responsible role picks a card, others advise, the Cashier may veto spending (45 s). The Health Guard then chooses rest (+10 energy) or night out (+10 fun).
5. **Trip report:** score, awards and a short story of the trip.

## Time budget
| Part | Minutes |
|---|---|
| Lobby and host settings | 1 |
| Discussion zone | 3 |
| Planning | 2 |
| 3 days at about 3.5 each | 10.5 |
| Trip report | 1 |
| **Total** | **about 17.5** |

A mini-game or vote ends as soon as everyone has answered.

## Content plan (per destination)
About half of the items (train late, phone lost) should be shared by both playable destinations, so two need about 54 items, not 72. Build Darjeeling first, then Goa.

| Type | Target | Minimum |
|---|---|---|
| Morning votes | 12 | 9 |
| Afternoon mini-game sets (4 each of packing, bargaining, quiz) | 12 | 9 |
| Evening role cards (3 per role) | 12 | 9 |
| **Total** | **36** | **27** |

A 3-day game uses 3 of each type. Never repeat an item within a game, and prefer items the room has not seen. Write 5 items a week and check all quiz facts.

## Trip cards
Each card shows a picture, a short description, highlights and an estimated team budget (game value, Normal setting).

| Destination | Budget | MVP |
|---|---|---|
| Darjeeling | ₹12,000 | Playable |
| Goa | ₹18,000 | Playable |
| Himachal | ₹16,000 | Coming soon |
| Kerala | ₹20,000 | Coming soon |
| Arunachal | ₹21,000 | Coming soon |
| Kashmir | ₹22,000 | Coming soon |

A tie in the **discussion trip vote** is broken by a random draw (roles are not assigned yet). A tie in a **journey morning vote** is broken by the **Leader** (or random if the Leader did not vote). With no votes, the trip is random. Unchosen or clashing roles are assigned randomly when the timer ends.

## Meters (shared by the team)
| Meter | Start | Range |
|---|---|---|
| Money | Card budget: Normal ×1, Tight about ×0.67, Rich ×1.5 | 0 and up |
| Energy | 100 | 0–100 |
| Fun | 50 | 0–100 |
| Friendship | 70 | 0–100 |

These are first guesses. Change them after playtesting.

## Roles
| Role | Responsibility | Power (once per day) | Weakness |
|---|---|---|---|
| Leader and Planner | Plan, break tied votes | Change one plan | Failed plans cost extra friendship |
| Cashier | Approve spending | Ask for a discount | Wrong accounts cost money |
| Foodie | All food and water | Find a cheap, good eatery | Over-ordering events |
| Health Guard | Health and rest | Restore energy with first aid | Gets tired if rest is skipped |
| Explorer (post-MVP) | Go ahead and find surprises | Unlock a hidden place | Higher risk |
| Navigator (post-MVP) | Route and time | See a shortcut | Loses map without network |
| Luggage Manager (post-MVP) | Packing | Carry one extra item | Blamed for lost items |
| Negotiator (post-MVP) | Bargaining | Lower a price | Sellers may get angry |
| Photographer (post-MVP) | Memories | Friendship bonus | Causes delays |

With fewer than 4 players, some players get two roles so all four MVP roles are filled.

## Room settings
| Setting | Options | Default | MVP |
|---|---|---|---|
| Role mode | Auto, Choose, Host assigns | Auto | Yes |
| Budget | Tight, Normal, Rich | Normal | Yes |
| Trip length | 2, 3 days | 3 | Yes |
| Turn timer | 30, 45, 60 seconds | 45 | Yes |
| Destination | Vote, Host picks, Random | Vote | Yes |
| Discussion time | 2, 3, 4 minutes | 3 | Yes |
| Difficulty | Chill, Normal, Survival | Normal | Later |
| Random events | Few, Medium, Many | Medium | Later |
| Secret missions | On, Off | On | Later |
| Role swap | Off, Once a day | Off | Later |

**Quick Start** uses the defaults and assigns roles randomly. In Choose mode, if two players want the same role, a random draw decides.

## Mini-games
- **Packing:** pick items within a weight limit. Missing items hurt later.
- **Bargaining:** make offers in 3 turns. Too low and the seller walks away.
- **Quiz:** short questions about the destination.

## Winning and losing
The trip is complete after the last day. If money or energy reaches 0, a **rescue challenge** appears. Passing it restores a small amount. Failing it ends the trip early with a report.

**Score** = average of (money left as % of starting room budget clamped 0–100%, energy, fun, friendship) + 5 for each completed challenge. *(For a 3-day game with 9 events, the bonus is up to +45, so finishing around 75% average meters reaches 120.)*

| Score | Rating |
|---|---|
| Below 80 | Survived, barely |
| 80–119 | Good trip |
| 120 and up | Legendary trip |

## Controls
Everything works with tap or click. No keyboard is needed.

## Progression (post-MVP)
Open the other destinations and add voice chat. Add trip albums, secret missions, daily challenges and a leaderboard.

## Art and audio
Bright, clean, low-poly style. The MVP uses cards, icons and illustrations. A 3D map comes later. Use light background music and short sound effects, only from sources whose licence allows it.

## MVP scope
**In:** discussion zone, text chat, Darjeeling and Goa, 4 roles, three role modes, about 54 content items (see Content plan), 3 mini-games, 4 meters, trip report, online rooms.

**Out:** 3D, accounts, voice chat (friends can use a call), secret missions, bots, payments.

## Edge cases
- A player disconnects: they keep their role on rejoin. After 30 seconds the host may act for them.
- The host disconnects: a connected player takes over.
- The timer ends with no vote: the Leader's choice wins. If none, a random option.
- The room is full or the game has started: show a clear message.
- Not enough money for an option: disable it, and keep at least one free option. Forced planning or penalty costs can still lower money to 0 (clamped at 0), triggering the rescue challenge.

## Phase 0 paper walkthrough notes
See [`docs/phase-0-paper-test.md`](phase-0-paper-test.md) for the printable 4 role cards, Darjeeling Day 1 script, and blank friend scorecard. Key pacing fixes from the desk walkthrough (real friend playtest still pending):
- **Tight budget planning costs:** offer cheap planning options (~₹3,200) alongside Normal (~₹6,200) so a Tight ₹8,000 budget is not nearly empty on Day 1.
- **Morning/evening waiting:** end timers as soon as everyone submits, and give waiting players quick advice/reaction chips.
- **Evening pacing:** keep the Cashier veto step snappy (10–15 s) so Foodie → Cashier → Health Guard does not drag past ~60 s.
