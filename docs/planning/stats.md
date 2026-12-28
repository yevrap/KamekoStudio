---
title: "Your stats"
type: reference
status: active
created: 2026-12-28
tags: [planning, arcade]
---

# Your stats

Yev, 2026-12-28: "tracking how long the player played, wins/losses, stuff like that i would like to have a game stats section in vr and other places. i know many consoles have similar things so games can have a sort of profile they can share and think about. like screentime - if they want to play less or achivments and hours played or games played. different games are different but i would want something like this for this arcade".

**What it is:** a profile page, `stats.html`, with the time you played, how many games and medals you have, the last seven days as bars, and every game's own numbers.

- **Where:** a tile on the home page, a row in every ☰ menu (in a game it unfolds into that game's numbers), and a Stats tab on the handheld menu in VR. In the town the page opens over it, or on the big screen in VR.
- **Sharing:** Share a picture draws a card with your name, your three most played games and your latest medals. A phone opens its share sheet; a computer saves the picture.
- **Playing less:** pick 30 minutes, an hour or two hours, and a short note says so once that day. In VR the words hang in front of you for a few seconds.

- **Small surprises:** the ones you have come across in the games, each with the day you first saw it (`shared/finds.js`). Nothing shows until you have found one, and it never says how many are left. See [River Run](../games/river-run/README.md#bubbles-and-visitors).

## Decisions and why

What Yev asked for is quoted above. The rest are Claude's proposals.

- **Everything stays on the device.** No accounts and nothing sent. A picture leaves only when the player shares it.
- **Time is stated, never praised.** No streaks, no goals for hours, no medals for time. The page is as useful for playing less as for looking back.
- **The reminder is off until chosen, comes once a day, and never stops a game.**
- **Time counts only while you play:** the page is in front and something was touched in the last three minutes. In VR, while the headset is on. The town counts as time, and so do the Lab's games, under the total. The home page doesn't.
- **Each device keeps its own time,** so Export and import adds a phone and a headset together and never counts anything twice. Wins and other counts still take the higher side, like the scores.
- **Different games, different numbers.** Durak and Tysiacha have won and lost; a puzzle has its level. Earlier wins and bests show at once. Time, and runs that nothing counted before, start on 2026-12-28.

## Changing it

`ROWS` in `shared/stats.js` has each game's numbers. They read what a game saves, or what it reports through `KamekoSeason.report`. A new arcade game needs an entry; `tests/stats.test.mjs` fails without one, or if it counts something the game never says.

## Left out

- Seeing a friend's profile inside the arcade. It would need a server or links between players; the picture does it without either.
- In River Run's own VR mode the reminder waits until you are back in the town or on the page.
