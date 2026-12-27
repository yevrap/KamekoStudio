# Kameko Studio — Games

Hub: [the Studio Dashboard](../README.md).

The lineup: what's in the arcade, what's in the Lab, and what was killed, with each game's design doc. What's next is in [the roadmap](../roadmap.md); decisions waiting on Yevster are listed on [the Studio Dashboard](../README.md).

**The plan:** [Kameko Studio — Agent Game Loop Roadmap](../planning/agent-game-loop.md) — the agent game loop (jam → playtest → verdict → invest)
**Running (iteration 00 shipped Sept 19, 2026):** [Shadow Studio](../studio/steering/design.md) — an agent "scrum company" that builds and runs an experimental realm inside this repo (`studio/`), started with one sentence in chat, with self-checks, a git-versioned trail, and a Board and Scorecard in `docs/studio/steering/`. Hub: [Shadow Studio Index](../studio/steering/README.md). Latest report: [Shadow Studio — Handoff](../studio/steering/handoff.md). Open decisions: [Shadow Studio — Questionnaire](../studio/steering/questionnaire.md) and [Shadow Studio — Realm Design Brief](../studio/steering/realm-design-brief.md). Live: https://yevrap.github.io/KamekoStudio/studio/
**Steering:** [Kameko Studio Questionnaire — Taste and Tiers](../questionnaires/taste-and-tiers.md) *(tiers below; Q3 jam-directions closed July 14, 2026 via the New Game Directions questionnaire — only **Q7, free space,** still open)* · [Kameko Playtest Log](../playtest-log.md) *(one line after each play session)*
**Live questionnaires:** listed with each one's status and the roadmap rows it gates on [the Studio Dashboard](../README.md).

Black Hole in One's Next Arc Questionnaire answered & archived 2026-07-18 — the Orbits & Star Map arc it fed is now in progress (TAP-1–4 shipped; ORB-3/ORB-4 + the star-map wave still open), see [Black Hole in One](black-hole-in-one/README.md).
**In planning (pre-jam):** [Kameko Studio — Action Physics Directions (July 2026)](../planning/action-physics-directions.md) — a fast-paced **real-time gravity** action/adventure game (BHiO's physics made *live*; momentum-as-weapon). Wildcard direction from Yev's July 21 ask; picks in [Kameko Studio Questionnaire — Action Physics Game (July 2026)](../questionnaires/action-physics-game.md), all answered by 2026-07-29 (defaults applied); the jam itself hasn't started. Lead pick: A1 Slingshot Smash.

**The 3D page, awaiting verdict:** **Arcade Town** — a 3D town with a door to every game, whose places play Yev's own recordings, in a browser or in VR; still gray boxes · [overview](music-town/README.md).

**Also in the Lab, awaiting verdict:** **Skazka Trail** — a **turn-based, choice-driven anthology of Slavic/Soviet-origin folk tales** (Morozko, Vasilisa/Baba Yaga, Ivan Tsarevich & the Grey Wolf…) where real choices lead to genuinely different endings. Un-shelved Pitch B from [What to Build Next — Proposals & Questionnaire (July 2026)](../questionnaires/what-to-build-next.md); full design in [Skazka Trail — Concept & Directions](skazka-trail/plans/concept-and-directions.md) and the answered [Skazka Trail Questionnaire — Design Decisions](../archive/questionnaires/skazka-trail-design-decisions.md). Pilot tale jammed 2026-07-22: **Vasilisa the Beautiful** (Q3 overrode the concept doc's own Morozko ⭐ pick) — reusable engine + content-pack architecture (Q10), 3 endings, dev debug graph view + in-fiction "story so far" page (Q12). See [Skazka Trail — Jam Brief (Vasilisa Pilot)](skazka-trail/plans/jam-brief-vasilisa-pilot.md), [Skazka Trail Backlog](skazka-trail/backlog.md), and [Kameko Playtest Log](../playtest-log.md) (agent-verified keep, awaiting Yev's own play).

**Settings & automation:** ✅ fully complete — all 5 sprints shipped July 12, 2026 (tokens removed, Watch Mode unified, drawer regrouped). Archived: [Kameko Studio — Settings & Automation Cleanup Sprint (July 2026)](../archive/plans/kameko-studio-settings-and-automation-cleanup-sprint-july-2026.md).

Each game's `ideas.md` is an **idea inbox** — raw improvement ideas that feed [the roadmap](../roadmap.md). Arcade-wide ideas: [Improvements](../planning/ideas.md). Consumed questionnaires and shipped design docs: `docs/archive/`.

## Games — tiers set July 12, 2026; promotions/moves since kept current through July 18, 2026

**Invest** (agents build features):
1. **Durak** — the benchmark · [overview](durak/README.md) · [Improvements](durak/ideas.md)
2. **Tysiacha (1000)** — [overview](tysiacha/README.md) · [Improvements](tysiacha/ideas.md)
3. **Keypad Quest** — "fun visualiser and learning things" · [overview](keypad-quest/README.md) · [Improvements](keypad-quest/ideas.md) · [Keypad Quest Questionnaire — Sprint Direction](../questionnaires/keypad-quest-sprint-direction.md) (new July 22, 2026 — **open**)
4. **Materials Run** — "I like the mechanic and somewhat chaotic play" · [overview](materials-run/README.md) · [Improvements](materials-run/ideas.md)
5. **River Run** — "cool visualiser but needs better auto run" · [overview](river-run/README.md) · **forked into the Shadow Studio on 2026-09-22**: the gallery opens the arcade build (`games/river-run/`, bug fixes and VR only), the 3D page's portal opens the studio fork (`studio/games/river-run/`, where its feature work now happens). Its modernization rows moved to the [studio backlog](../studio/steering/backlog.md); the [modernization questionnaire](../archive/questionnaires/river-run-modernization.md) is answered and archived · [Improvements](river-run/ideas.md)
6. **Hidden Object** · [overview](hidden-object/README.md)
7. **Astro Salon** — promoted from the Lab 2026-07-14 (round-3 keep verdict) · [overview](astro-salon/README.md) · [Improvements](astro-salon/ideas.md)
8. **Pachinko Bazaar** — promoted from the Lab 2026-07-14 (round-1 keep verdict) · [overview](pachinko-bazaar/README.md) · [Improvements](pachinko-bazaar/ideas.md)
9. **Black Hole in One** — promoted from the Lab 2026-07-15; by a wide margin the most actively developed game in the studio since (Orbits, Map Maker, Open World/Explore mode, Thruster flight, fuel economy — full history in its own [Dev Log](../archive/dev-logs/black-hole-in-one.md)) · [overview](black-hole-in-one/README.md) · [Improvements](black-hole-in-one/ideas.md)
10. **Maze Warden** — promoted from the Lab 2026-07-21, after iteration 7's gold-sink fix earned Yev's own playtest **keep** ("i want to keep the game and promote it") · [overview](maze-warden/README.md) · [Improvements](maze-warden/ideas.md)

**In the Lab** (off the main page, still playable from the Lab's "Shelved from the arcade" section):
- **Durak Alchemist** ([Improvements](durak-alchemist/ideas.md)) · **Durak Dungeon** · **Durak Tactics** — moved 2026-07-12 (p1-29), "mixed mechanics are interesting but not worth the main page spot"
- **Blob Zapper** — moved 2026-07-15 (p1-41); controls need rework (roadmap p1-31) before it's worth a main-page spot again

**Killed** (stays in the Lab as a curio, not iterated on):
- **Flow Glider** — jammed and killed same-day 2026-07-14 ("uninspired copy of Tiny Wings") · [overview](flow-glider/README.md)

**Deleted** (p1-30 ✅ shipped 2026-07-12):
- **Waterfall** — code stays in git history
