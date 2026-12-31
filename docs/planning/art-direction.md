---
title: "Art direction"
type: reference
status: active
created: 2026-12-27
tags: [planning, arcade, art]
---

# Art direction

One look for the home page, the ☰ menu, the games and the arcade town. Yev, 2026-12-27: "upgrade the art and assets of the arcade with the new model ... i want it nice and fluid and intuitive and good ux. still keep track of whats going on and what eventually needs to be replaced". And on style: "i've been watching sword art online and do like that style. pokemon also comes up as an interaction style i like".

**Everything drawn to this page is a stand-in.** It is AI-made, marked ◐ in [readiness.md](readiness.md), and never counts toward a game's score. Yev's own piece replaces it and may change this page: their drawing sets the style, not the other way round.

## Where the look comes from

- **Yev's app icon** gives the colors and the drawing style: chunky shapes, a thick dark plum outline, two or three flat tones.
- **Sword Art Online** gives the air: a huge clean sky, tall clouds, clear light panels floating over the world, one warm color for the thing you've chosen.
- **Pokemon** gives the way you act: walk up to something, one prompt appears, one press opens a short choice.

They are inspiration only. No characters, creatures, logos, names, fonts, music, landmarks (no floating castle) or copied menu layouts from either, so a game can still be published.

## Colors

| Use | Colors |
|---|---|
| Night | `#0e0b2b` `#180f38` `#2b1a59` `#4a3390` |
| Day sky | `#58b1f0` `#a5d9fa` `#e4f5ff`, clouds white |
| Outline | plum `#3a1030` |
| Warm | peach `#ffb074` · coral `#ff8570` · rose `#ff5570` · berry `#9c2850` · cream `#ffe3b8` · gold `#ffd166` |
| Cool | mint `#6ff5d0` · teal `#2a9d9a` · violet `#5b3fa8` |
| The chosen or main thing | orange `#ff9a4d`, with dark text `#2a1238` on it |
| "Go here", good news, a best score | mint `#6ff5d0` at night, `#0b7a68` by day |
| Text | `#f1edff` on night, `#24304f` on day |

## Drawing

- Outline about 1.5% of the picture's width, round corners and ends. Backgrounds have no outline, so the subject stands out.
- Light from the upper left: one base tone, one shade, at most one highlight. No gradients on objects, only in skies.
- One clear subject that still reads at 76 px wide.
- SVG, drawn by hand in code. A game's cover is `shared/covers/<slug>.svg`, 400 × 300. The home page, the menu and the town all use that one file, so replacing it replaces it everywhere.

## Panels and touch

- **Fit first, scroll last** (Yev, 2026-12-27: scrolling "should be avoided if there is screen space for a better layout"). The main button is in view from a 375 × 553 phone up. The picture gives up its height first; in a wide window it goes beside the words.
- Panels are light glass by day and violet glass by night, with a thin bright edge and corners of 12 to 16 px.
- Orange marks one thing on a screen: the main button, or the tile you're on.
- Things light up under a pointer but never move, because a headset's ray shakes. A press answers at once.
- Changes take about a fifth of a second. Nothing moves or glows by itself unless it tells you something.
- One prompt, one press, then two to four big choices with the first already chosen. Back always closes it.
- Everything works by thumb, mouse, arrow keys and Enter, and a headset pointer.

## How to play

Yev, 2026-12-31: "In general I want the about sections to be more clear and visual and easy to understand".

- Picture cards, two across on a phone, made with `shared/how.js`. Four is enough, six at most. No paragraphs.
- A card is one still scene from the game's own art that shows what you do and what it causes, with about six words under it.
- A white hand is a tap or a drag, a mint arrow is "this happens", a mint tick is good, a rose cross is bad.
- Leave out what a player finds out by playing. Only the card games keep their full rules, folded away under the pictures.
