![Playdex](docs/banner.jpg)

Track it. Log it. Beat it.

**Live site:** https://playdex-tracker.onrender.com (it's on a free plan, so the first visit can take up to a minute to wake up)

**No Steam account?** [Try the demo](https://playdex-tracker.onrender.com/?demo). It has made-up games and nothing you do in it is saved.

Playdex is a gaming tracker I built. You sign in with Steam, it pulls in your games and achievements, and then you can set goals, time your play sessions and keep a journal.

![The Games page in Playdex](docs/screenshots/games.png)

| | |
|---|---|
| ![A game's page with its achievements](docs/screenshots/game.png) | ![A play session in progress](docs/screenshots/session.png) |
| ![The Summary page](docs/screenshots/summary.png) | ![The Journal page](docs/screenshots/journal.png) |

On a phone it has a tab bar at the bottom, and you can add it to your home screen so it opens like an app:

<p>
  <img src="docs/screenshots/phone-games.png" alt="Games on a phone" width="240" />
  <img src="docs/screenshots/phone-goals.png" alt="Goals on a phone" width="240" />
  <img src="docs/screenshots/phone-summary.png" alt="Summary on a phone" width="240" />
</p>

The screenshots are from the demo, so the games and covers are made up.

## What it does

- Syncs your Steam library: games, achievements, hours played, cover art and genres
- Shows progress on achievements that count up (like 12 / 20) and how rare each one is
- Goals you can count up or just tick off, with tags and a filter
- A session timer: pick the goals you're working on tonight, pause when you need to, and update your progress when you're done
- A game's own in-game collections to tick off, even mid-session. Stardew Valley comes first: items shipped, Community Center bundles, fish (with season, weather and time), the museum's artifacts and minerals (found and donated), cooking and crafting recipes, golden walnuts (where each is, out of 130) and secret notes. My Time at Portia has its museum (by size, with reputation) and aquarium tiers; ARK has creatures tamed, artifacts by map and bosses by difficulty, for the maps and DLC you play. Disney Dreamlight Valley, Hollow Knight, Palworld, Coral Island, Hades, Animal Crossing: New Horizons, Fields of Mistria, Slime Rancher, Slime Rancher 2, Subnautica, Subnautica: Below Zero, Dave the Diver, Planet Zoo, Planet Zoo 2 (by DLC pack), DREDGE (with its DLC), Dinkum, Terraria, Grounded, Spiritfarer, Cult of the Lamb and Oxygen Not Included (with their DLC), Graveyard Keeper and Potion Permit have theirs too (the Collection menu, for the expansions you own; charms and grubs, the Paldeck, museums, keepsakes and aspects, the Slimepedia, the PDA databank, fish by zone, animals, the bestiary). Items show their picture from the game's wiki (loaded from the wiki itself, nothing copied into Playdex). A list counts as done once you earn its achievement (Stardew's Full Shipment, Hollow Knight's Metamorphosis, ...), and New playthrough starts a game's lists over
- Links on every game to its Wikipedia page, its wiki and its IGN page, plus your own links
- A journal that puts your sessions, unlocks and your own notes in one timeline
- A summary page with streaks, your top games, favourite genres and an activity chart
- Xbox, PlayStation, Nintendo and other games can be added by hand
- Saves to your account automatically, and you can download a backup
- Works on phones and iPads, and opens full screen from the home screen
- A demo with sample data for anyone without a Steam account

## Tech

- React 19, React Router and Vite
- Node.js and Express 5
- PostgreSQL (hosted on Neon) with Prisma
- Steam sign-in (OpenID) and the Steam Web API

## How some of it works

**Sign-in.** Steam handles the login, so Playdex never sees your password. When Steam sends someone back, the server double-checks with Steam that the reply is real, then sets a signed cookie so you stay signed in.

**Saving.** Your data is split into five parts: games, goals, sessions, journal and settings. When one changes, only that part gets saved, after a short pause so quick edits don't each send a request.

**Using more than one device.** Every save says which version it started from. If your phone tries to save over something your laptop changed in the meantime, the server says no, and the app combines the two before saving again. That way a goal ticked on one device and a journal note written on the other both stay. When you come back to the app it checks for newer data, and if Playdex itself has been updated it offers a refresh. After the refresh, a What's new pop-up lists what changed in plain words, once, and Settings shows which version you're on.

**Privacy.** The server only ever reads or saves the data for whoever is signed in.

**Steam problems.** The Steam API key only lives on the server. If Steam is busy or a profile is private, the app says so instead of wiping achievements that already synced.

## Folders

```
src/       the React app
server/    the Express server (Steam sign-in, Steam data, saving)
prisma/    the database setup
docs/      the screenshots in this README
```

---

© 2026 Rikka Kallinen. All rights reserved. This code is shared so people can see my work. Please don't copy, reuse or publish it without asking. See [LICENSE](LICENSE).
