---
title: "Medals"
type: reference
status: active
created: 2026-12-28
tags: [planning, arcade]
---

# Medals

Yev, 2026-12-28: "i do want the achievements to matter somewhat more. maybe a way to see medals and have them feel interesting".

**What it is:** every arcade game has one medal with its own name and picture, in bronze, silver and gold. Two more are for the arcade as a whole: Grand Tour (play the games) and Year Round (earn medals in seasons). They never reset. The coins of the [seasons](seasons.md) are kept with them.

- **Earning one:** a spinning medal shows over the game for a few seconds. It never takes a tap.
- **Seeing them:** `medals.html`, from the tile on the home page. Pick a medal and it fills the screen: drag to spin it, tap to turn it over. The back says what it was for and when. Medals you haven't looked at are marked New, and arrive spinning, with sparkles and a chime.
- **In the town:** a stand in the middle of the arcade shows which ones you have. It opens the same page over the town, or on the big screen in VR.

## Decisions and why

Yev asked for a way to see medals and for them to be interesting. The rest are Claude's proposals.

- **One medal with three grades per game, not a long list.** Each means something, and there is always one next step to see.
- **Old play counts.** Where a game already saved its wins or best, the medal reads that. Those medals carry the date they were first counted.
- **Nothing is locked behind them.** Outfits and themes stay free for everyone.
- **New until you look.** Opening it is the moment, so a medal earned in the middle of a game isn't missed.

## Changing it

`GAME_MEDALS` and `WIDE_MEDALS` in `shared/medals.js` hold the names, goals and pictures. A new arcade game needs an entry there; `tests/medals.test.mjs` fails without one, or if a medal counts something its game never reports. The numbers come from reading the code, not from play, so expect to tune them. A medal already earned stays when its goal changes.

The pictures are AI-made stand-ins, listed in [readiness](readiness.md).

## For later

- A currency for changing the town and your character, in VR and on the phone. Yev wants that in a session of its own. `medal_saves` keeps when each grade was earned, so medals could pay out for the past too.
