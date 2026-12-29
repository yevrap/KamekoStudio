---
title: "Tickets and prizes"
type: reference
status: active
created: 2026-12-28
tags: [planning, arcade]
---

# Tickets and prizes

Yev, 2026-12-28: "i think in another session we can work on getting currency or something that can be used to mod the town and char. like incentive to play and customize things in vr, 3d mode, but also in the regular phone/web app". Then: "let's do the currency for customization. i don't want it to feel like gambling or predatory but fun and seasonal and personal".

**What it is:** you earn tickets by playing and choose prizes with them: things for your character, decorations for the town, and skies for the arcade's pages.

- **Earning:** 10 tickets for each [season](seasons.md) level, and 20, 30 and 50 for a bronze, silver and gold [medal](medals.md). Medals from before tickets existed count.
- **Choosing:** `prizes.html`, from the home page, shows your own character trying things on. The stall on the town's square opens the same page, on the big screen in VR. The Wardrobe and the Workshop have the prizes among their choices; what you got to wear is in the Wardrobe, the only place where you put it on.
- **Each season brings two that belong to it,** one to wear and one for the town. First Snow has earmuffs and a snowman. They stay for good afterwards.
- **Personal:** two spots on the square hold the decorations you pick, one of which is a sign with your own name. Your character's picture is on the home page and on [your stats](stats.md).

## What keeps it fair

These rules come from Yev's "i don't want it to feel like gambling or predatory". Keep them when changing anything here.

- Tickets come only from levels and medals. Never from money, time played, streaks or luck.
- Every price is on the thing. Nothing is random.
- Nothing sells out or leaves. A season adds prizes and never takes any away, so there is nothing to miss.
- Any prize can be given back for all it cost. A boost is used up by its run, and can be put back until the run begins.
- Everything that was free before stays free, and every game can be played to its end without a ticket. The arcade once had tokens that games cost; Yev had those removed on 2026-07-12.

## Decisions and why

Yev asked for the currency and the feeling. The name, the prices, the prizes and these choices are Claude's proposals.

- **Trying on is free.** In the Wardrobe and the Workshop a prize you don't have shows at once, and is only kept when you get it.
- **Small prices, 30 to 80.** An evening's level or two gets you closer, and the first medal is nearly a prize.
- **The balance is worked out, not stored.** It is what your levels and medals earned, less what your prizes cost, so nothing can be counted twice.
- **Two devices put together keep every prize from both.** If that costs more than you earned, the difference is forgiven.

- **Two prizes can be found too.** The golden wings cost 80 tickets or all seven golden picks in the town. The little goo costs 60 tickets or a trip to the end of the cellar under the Lab. What tickets paid for can be given back; what you found stays yours.

## Boosts, for one run

Yev, 2026-12-29: "there should be something consumable i can buy. maybe boosts that can be used in games or dungeons", and "not always stronger better but different play styles". They began in the [cellar under the Lab](../games/music-town/README.md), with four that cost 2 tickets each. This is what they must keep to:

- **Another way to play, not a better one.** Each gives something and takes something away, and says both before you pay.
- **Few at a time.** One for each place, two places in the cellar.
- **Anything with a price can be tapped.** Yev, 2026-12-29, about these on the Prizes page: "What’s going on here? I can’t click on them". They only described what the stands in the cellar have. Now a tap there picks one, which waits in the cellar (`pickBoost()`), and another puts it back. The weather below works the same.
- **Paid when the run really begins,** and never lost to a closed page: they stay until that run is over.
- **Not in the Wardrobe.** What you wear is only looks.

The price is low because tickets come only from levels and medals: a season level is worth five. The list is `BOOSTS` in `shared/prizes.js`, with `beginRun()` and `endRun()` for a game to call.

## Weather for the town

Yev, 2026-12-29: "there should be something consumable i can buy. maybe ... special weather on a timer". Three globes stand in the Workshop: Snowfall, which lies on everything, Sun shower, with a rainbow, and Falling stars, some of which land near you. Each is 2 tickets for ten minutes. All of this is Claude's proposal (p3-64).

- **At the globes, or with a tap on the Prizes page.** Outside there is no button and no clock, only a line when it begins and ends. Yev, the same day: "Less is more".
- **Only time outside in the town counts.** Games, rooms, menus and a closed page use up none of it.
- **Stop it and go on later.** The globe keeps the minutes that are left, and says how many.
- **Paid when you walk out into it.** Until then it can be put back.
- **The free snow stays free.** Snow in the Workshop's "In the air" and the Snow theme are as they were.

The list is `WEATHERS` in `shared/prizes.js`. What each does to the colors, and the time, are in `shared/3d/weather.js`; the drops and flakes in `air.js`; the rainbow and the stars in `weather-sky.js`; the globes in `shops.js`.

## Changing it

`PRIZES` in `shared/prizes.js` lists everything; `tests/prizes.test.mjs` checks each one can be drawn and that every season has its two. `people.js` in `shared/3d/` draws what you wear, `pieces.js` the decorations, `air.js` what drifts by, and `shared/settings.css` the skies. What tickets are worth is in `shared/season.js`: `LEVEL_TICKETS` and `MEDALS`. The prices were chosen by counting what can be earned, not from play, so expect to tune them.

All the prizes are AI-made stand-ins, listed in [readiness](readiness.md).

## Ideas, not asked for

- Something of Yev's own as a prize: a drawing on a flag or a poster for the square.
- Card backs and table colors for Durak. Those are planned as a free choice (p2-32), so they would stay free.
