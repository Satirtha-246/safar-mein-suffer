# Safar-Mein-Suffer: Final Game Plan

Dec 27, 2026 · @Satirtha Singha

Safar-Mein-Suffer is a co-operative browser game where friends pick a trip, take roles and try to survive it together. A full 3-day game takes about 17.5 minutes. The first version has Darjeeling and Goa, 4 roles and 2 to 4 players.

## Game flow

| Step | What happens | Minutes |
| --- | --- | --- |
| Lobby | Players join with a 6-character code; the host sets the room and taps Start | 1 |
| Discussion zone | Trip vote, text chat, manual choices such as roles | 3 |
| Planning | Votes on transport, stay and one activity | 2 |
| Journey | 3 days, about 3.5 minutes each | 10.5 |
| Trip report | Score, awards and the story of the trip | 1 |

## Discussion zone

Players see six trip cards, each with a picture, short details, highlights and a team budget. They vote, chat and, in manual mode, pick roles before the timer ends. It ends early when everyone taps Ready. A tie goes to a random draw, and missing or clashing role picks are assigned randomly.

| Destination | Team budget (game value) | First version |
| --- | --- | --- |
| Darjeeling | ₹12,000 | Playable |
| Goa | ₹18,000 | Playable |
| Himachal | ₹16,000 | Coming soon |
| Kerala | ₹20,000 | Coming soon |
| Arunachal | ₹21,000 | Coming soon |
| Kashmir | ₹22,000 | Coming soon |

Budgets are for the Normal setting. Tight is about two thirds of it and Rich is one and a half times. They are not real travel prices.

## Roles

| Role | Job | Power, once a day | Weakness | Version |
| --- | --- | --- | --- | --- |
| Leader and Planner | Plans, breaks tied votes | Change one plan | Failed plans cost friendship | First |
| Cashier | Controls spending, can veto | Ask for a discount | Wrong accounts cost money | First |
| Foodie | All food and water | Find a cheap, good eatery | Over-ordering events | First |
| Health Guard | Health and rest | Restore energy with first aid | Tires if rest is skipped | First |
| Explorer | Goes ahead to find surprises | Unlock a hidden place | Higher risk | Later |
| Navigator | Route and time | See a shortcut | Loses map without network | Later |
| Luggage Manager | Packing | Carry one extra item | Blamed for lost items | Later |
| Negotiator | Bargaining | Lower a price | Sellers may get angry | Later |
| Photographer | Memories | Friendship bonus | Causes delays | Later |

With 2 or 3 players, some get two roles so all four first-version roles are filled.

## Room settings

| Setting | Options | Default |
| --- | --- | --- |
| Role mode | Auto, Choose, Host assigns | Auto |
| Destination | Vote, Host picks, Random | Vote |
| Budget | Tight, Normal, Rich | Normal |
| Trip length | 2 or 3 days | 3 |
| Discussion time | 2, 3 or 4 minutes | 3 |
| Turn timer | 30, 45 or 60 seconds | 45 |

**Quick Start** uses these defaults. Difficulty, event frequency, secret missions and role swapping come later.

## A day in the game

1. **Morning:** a team vote, such as what to do when the road is closed (45 seconds).
2. **Afternoon:** a mini-game everyone plays: packing, bargaining or a destination quiz (60 seconds).
3. **Evening:** the responsible role picks a card, others advise and the Cashier may veto (45 seconds). The Health Guard then picks rest (+10 energy) or a night out (+10 fun).

**Example from Darjeeling, Day 1.** The team starts with ₹12,000 and spends ₹6,200 on the train, jeep and homestay. A blocked road splits the vote 2–2, and the Leader chooses the toy train (₹400). The team bargains a jacket down to ₹800. The Foodie wants a cafe, the Cashier vetoes it and they eat momos (₹400). The day ends with ₹4,200 and two days left.

## Meters, winning and losing

| Meter | Start | Range |
| --- | --- | --- |
| Money | Trip budget | 0 and up |
| Energy | 100 | 0–100 |
| Fun | 50 | 0–100 |
| Friendship | 70 | 0–100 |

If money or energy reaches 0, a rescue challenge appears. Passing restores a little; failing ends the trip early with a report.

**Score** is the average of money left (as % of budget), energy, fun and friendship, plus 5 per successful challenge. Below 80 is “Survived, barely”, 80–119 is “Good trip” and 120 or more is “Legendary trip”. All numbers need playtesting.

## Content

The first version needs about 54 items, with Darjeeling written first.

| Set | Items |
| --- | --- |
| Shared by both trips (train late, phone lost) | 18 |
| Darjeeling only | 18 |
| Goa only | 18 |

Each destination then has 36 items: 12 morning votes, 12 mini-game sets and 12 evening cards. A game uses 9, with no repeats, and unseen items come first. Content lives in JSON files.

## Technical design

- **Frontend:** JavaScript, HTML and CSS built with Vite. Design for phones first.
- **Backend:** Firebase Anonymous Auth, Realtime Database and Hosting.
- **Game logic:** the host’s browser runs it. A host could cheat, which is acceptable among friends. Move it to a server before adding a public leaderboard.
- **Safety:** database rules limit who can write what. Chat messages are capped at 200 characters and shown as plain text.
- **Disconnects:** a returning player keeps the role. If the host leaves, another player takes over.
- **Storage on the MacBook:** keep the project small, avoid Unity and Unreal, and use GitHub Codespaces if space runs out.

## Roadmap (part-time)

| Weeks | Work | Done when |
| --- | --- | --- |
| 1 | Paper test of one full day | Friends want to play again |
| 2–5 | Setup and single-player Darjeeling | A trip can be finished |
| 6–10 | Rooms, settings, roles and votes | Friends can play online |
| 11–12 | Discussion zone and text chat | Trip and roles are chosen together |
| 13–15 | Three mini-games | Every day has all three events |
| 16–18 | Goa content | Both trips are playable |
| 19–20 | Art, animation and sound | It looks and sounds finished |
| 21–22 | Testing, fixes and launch | Public link shared |

Write 3 or 4 content items a week from week 2, so writing does not delay the launch.

## Risks

| Risk | What to do |
| --- | --- |
| The game is not fun | Test on paper before coding |
| Players wait and get bored | Give everyone something to do in each event |
| Events repeat | Write shared events early and track seen items |
| The project grows too big | Finish Darjeeling before starting Goa |

## After launch

- Voice chat
- 3D map with Three.js
- Secret missions and the other five roles, for up to 8 players
- Himachal, Kerala, Arunachal and Kashmir
- Trip album, daily challenge and leaderboard

## Next step

- [ ] Write Darjeeling Day 1 on paper
- [ ] Play it with friends and time it
- [ ] Change anything that feels slow or dull
