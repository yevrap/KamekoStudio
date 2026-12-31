---
title: "Astro Salon"
type: game
slug: astro-salon
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/astro-salon/
code: games/astro-salon/
tags: [game, teaching]
---

# Astro Salon 🔮

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Open questionnaire](../../questionnaires/astro-salon-promotion-decisions.md)

> Jammed July 13, 2026 from the arcade-wide inbox ask: *"new game to teach astrology with dialogue and rules… major names and rules… relationships and times of year… daily horoscope?"* Promoted to the arcade July 14, 2026; depth sprint (Chart Reading room + year-of-horoscopes) shipped July 15, 2026.

**Play it:** https://yevrap.github.io/KamekoStudio/games/astro-salon/ · repo `games/astro-salon/`

## Learning, and a real sky (2026-12-31, p2-67)

Yev: "I don't know much about astrology but want to make the game better as a learning look and horoscope and whatever else people like about this sort of thing". The start screen now leads with learning, then three things about you, then the two quiz rooms.

- **Ten lessons, from zero.** The year, the signs, elements, starters and keepers, planets, Sun-Moon-rising, houses, how signs get along, the sky now. Three cards, then five questions about just those cards. A missed question comes back until it's right, so nobody fails a lesson. The quiz rooms tested what nothing had taught.
- **The horoscope uses the real sky.** The Moon's sign, counted from yours, gives the house it's visiting and the mood of the day, which is how newspaper horoscopes are made. Mercury's retrograde and Jupiter's year carry real dates. A Do and a Skip line, because those are what people enjoy most in Co-Star. The sky part shows how it was worked out, so the horoscope teaches too.
- **My chart.** Birthday, nearest big city, and the time if known: Sun, Moon and rising sign, then Mercury, Venus and Mars, on a wheel. Without a time there's no rising sign, and the Moon says when it could be either of two signs. The horoscope follows the chart's Sun sign.
- **Two signs.** The angle between them, by its real name, and what it's like. No percentages: they'd be made up. It asks for signs only, never someone else's birthday.

**Why it's built this way**

- **The birthday stays on the device**, and out of exports, and can be forgotten with one button (Yev, 2026-12-28: "stay away from regulation and storing user info").
- **Own astronomy in place of a library:** about 150 lines against 116 KB. Checked against astronomy-engine for 1920-2050, everything within 0.2°. Signs are 30° wide.
- **"The sky is worked out for real. What it means is tradition, and for fun."** That line is under every reading. In Pew's 2025 survey 20% of US adults use astrology, tarot or fortune tellers mostly for fun and 10% mostly for insight ([Pew](https://www.pewresearch.org/religion/2025/05/21/3-in-10-americans-consult-astrology-tarot-cards-or-fortune-tellers/)).
- **The invented year theme is gone.** "The Year of Quiet Momentum" was for 2026 only. Jupiter's sign takes its place: true, different for each sign, and it renews itself. The random sign of the day went too, in favor of the Moon's.
- **All the words are AI-written stand-ins** until Yev writes the readings ([readiness](../../planning/readiness.md)).

## The quiz rooms (as of 2026-07-18)

**Live in the main arcade gallery.** Two session types, chosen on the start screen, both full EN/RU:

- **🔮 Salon** — the original mode. Five of the twelve zodiac signs visit in disguise each session; you guess who they are on the zodiac wheel, then answer one follow-up per guest (element, modality, ruling planet, opposite sign, or element-compatibility). Read-then-confirm wheel picker (tap previews the sign big in the hub, tap again commits). Scoring: 2⭐ first try, 1⭐ second try, streak bonuses, rule-on-miss teaching.
- **🌅 Chart Reading** — four *returning*, undisguised guests, each with a birth time. Per guest: place their **rising sign** (simplified sunrise rule: sun sign rises at dawn, ascendant advances one sign per ~2 hours), then answer three **whole-sign house** questions (count clockwise from the rising sign). All 12 houses are dealt exactly once per session. Same scoring model as the Salon; separate best-score tracking.
- The end-screen fortune quotes the same line of the day as the horoscope. No streak mechanic (considered, explicitly cut).

Best-session-stars persist per room; dark/light mode; settings-drawer integration (pause, quick game switcher); pointer events throughout.

**Open decision:** expert-mode shape (roadmap p2-35) — Yev has answered Q4 of [Astro Salon Questionnaire — Promotion Decisions](../../questionnaires/astro-salon-promotion-decisions.md) (build something an astrology-literate player would find worth testing their knowledge against, and would also learn from) but it hasn't been picked up into a build yet; needs a short design pass first. That questionnaire is the one live open thread for this game.

**History (condensed):** jam → v19 (round-1 "meh": teaching felt like guessing) → v20 (round-2 "meh": readability/depth) → v21 (round-3 "keep", promoted same day) → Sprint 1 promotion (module split, tests, dark/light, settings integration) → Sprint 2 (Chart Reading room + year-of-horoscopes). Full sprint-by-sprint detail is archived: [Astro Salon — Promotion & Depth Sprints (July 2026)](../../archive/plans/astro-salon-promotion-and-depth-sprints-july-2026.md) (sprint plan, both sprints shipped) and [Astro Salon — Chart Reading Room Design](../../archive/plans/astro-salon-chart-reading-room-design.md) (Chart Reading room design pass, shipped as designed). Earlier verdict questionnaires (rounds 1–3): [Astro Salon Questionnaire — Verdict & Direction](../../archive/questionnaires/astro-salon-verdict-and-direction.md) (archived).

## The look (2026-12-27)

Twelve drawn guests, one per sign, who wear a mask until you name them; the wheel in flat element colors; drawn marks for signs, planets, elements and seasons; six small sounds. All of it is AI-made or code-made and stands in until Yev makes it ([art direction](../../planning/art-direction.md)).

- **A Choose button joins the second tap.** Tap a sign to read it, then tap it again or press *Choose Leo*. Reading and choosing stay two steps.
- **Marks are drawn, not typed.** Phones show ♈ as an emoji tile, each brand its own, so `dress()` in `art.js` puts the salon's own mark in every text.
- **The sign to count from has a dashed edge** in the questions about opposites, rising signs and houses.
- **Once a question is answered, only the right answer and your misses stay**, so the reason fits on a phone.
- Language is on the start card, and the cheat sheet is in the top bar and the ☰ menu; leaving a session keeps it, with *Keep going* on top. The top bar has two buttons in place of four.

## Design decisions and why (still live reference)

- **Read-then-confirm over one-tap answers** — inspection and commitment are different intents; splitting them makes the wheel browsable for a beginner at the cost of one extra tap. Reconfirmed multiple times (round-3 Q3, and again for any future expert mode) — this stays in every mode, it is not up for revisiting.
- **Start date only on wedges** — "from Mar 21" per wedge; the boundary between wedges *is* the cusp, so ranges are readable from the ring itself, and the full range shows big in the hub on tap.
- **Signs-as-personas, incognito (Salon only)** — the guess reveals the character, so personality traits become a *hint channel* for the date drill instead of decoration. Chart Reading guests are undisguised on purpose: there the sun sign is an input to the rising computation, not the puzzle.
- **Aries at 12 o'clock, clockwise** — friendlier than chart-authentic 9-o'clock/counterclockwise.
- **Modern rulers** (Scorpio→Pluto etc.) — kept; traditional/modern toggle stays a cut idea.
- **Compatibility = element pairing only** — kept; one teachable rule per session.
- **Whole-sign houses only, simplified rising rule** — no Placidus, no cusps, no latitude/season/true-dawn. The arithmetic (2 hours per sign) *is* the lesson for the beginner room; real-chart accuracy is explicitly out of scope there. Deeper accuracy is one of the ideas feeding the expert-mode decision.
- **Russian persona grammar follows the sign's grammatical gender** — Дева speaks with feminine verb forms, Весы/Рыбы use genderless phrasing; cheap authenticity a literal translation would miss.
- **Language switch re-renders in place** — game state stores keys (sign ids, element/planet keys), never display strings, so mid-question toggling rebuilds the exact view including feedback and wedge marks.

## Open threads

- **Expert mode (p2-35)** — see "Open decision" above; tracked in [Astro Salon Questionnaire — Promotion Decisions](../../questionnaires/astro-salon-promotion-decisions.md).
- Smaller ideas (per-sign chart intros, richer house-question pools, cusp/decan depth, sign personas with memory, sounds, cosmetics) live in [Improvements](ideas.md).
