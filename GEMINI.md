<!-- AUTO-GENERATED from CLAUDE.md by scripts/generate-context-docs.js — DO NOT EDIT DIRECTLY. Edit CLAUDE.md (and context-src/gemini-overrides.md for Gemini-specific sections) instead. -->

# Kameko Studio — Gemini Context

## Where Things Live

This repository is the whole studio — code, planning, decisions and the agent workflows — built in public. Nothing depends on files outside it, and everything committed is public and permanent (see *Public repo* under Working agreements).

| What | Where |
|---|---|
| The map of all of it | `docs/README.md` — the Studio Dashboard (games by tier, open questionnaires, steering); the Obsidian home note |
| What's next | `docs/roadmap.md` — open items by tier; shipped history in `docs/archive/roadmap-history.md` |
| Decisions waiting on Yevster | `docs/questionnaires/` — one file per open decision; consumed ones move to `docs/archive/questionnaires/` |
| Playtest verdicts | `docs/playtest-log.md` — newest first; the strongest steering input |
| Per-game design | `docs/games/<slug>/` — `README.md` (what it is, decisions and why), `ideas.md` (idea inbox), `plans/` (build plans) |
| Studio-wide direction | `docs/brief.md` (taste brief), `docs/mission.md`, `docs/planning/` |
| Shadow Studio | `studio/` (the realm), `docs/studio/` (its handbook), `docs/studio/steering/` — `next.md` (the step due), `restart.md` (the restart brief: **tabled since 2026-09-25**), `direction.md` (the epic and its budget), `backlog.md` (ordered work), board, handoff, inbox, open questions |
| Agent workflows | `.claude/skills/` — see *Skills* under AI Workflow |

## What This Project Is

Kameko Studio is a one-person web game studio. All games are mobile-first progressive web apps built with vanilla HTML, CSS, and JavaScript — no frameworks, no backend, no build step. Everything is static files deployed on GitHub Pages at https://yevrap.github.io/KamekoStudio/.

The studio is a solo creative project with serious engineering habits: version control, clean code, documented decisions. Pace is roughly one hour per day. The games are made for Yevster's own play; nothing is aimed at children.

See `docs/mission.md` for the full studio philosophy.

## Stack Constraints

- **Vanilla JS only** — no React, Vue, or other frameworks unless complexity demands it
- **No backend, no database** — all data lives in the browser (localStorage, IndexedDB)
- **No build step** — source files are served directly; no bundlers or transpilers
- **Three.js** (r128; r185 for Arcade Town) is acceptable for 3D games. Libraries and fonts live in `shared/vendor/` and `shared/fonts/`, never on another site, so pages work offline
- **No Tailwind** — `index.html` was redesigned with plain CSS custom properties; Tailwind is no longer used anywhere
- **GitHub Pages hosting** — everything must work as static files

## Project Structure

```
index.html          — Arcade home
season.html         — The current season's levels (code in shared/season.js)
medals.html         — Every medal you can earn, to pick up and turn over (code in shared/medals.js)
prizes.html         — Prizes to get with the tickets levels and medals earn (code in shared/prizes.js)
stats.html          — Your stats: time played, wins and bests, a picture to share (code in shared/stats.js)
3d.html             — Arcade Town: a 3D town with an arcade you walk into, a cabinet per game (code in shared/3d/)
shared/             — Drawer, theme and utilities used by every page (see shared/CLAUDE.md)
games/              — One folder per game (see games/CLAUDE.md)
sw.js, manifest.webmanifest, offline-files.js — The installable, offline app (see shared/CLAUDE.md)
drafts/             — The Lab: prototypes, plus games taken off the main page (see drafts/CLAUDE.md)
studio/             — Shadow Studio's games (tabled; handbook in docs/studio/)
docs/               — Planning, decisions and design (see docs/CLAUDE.md)
tests/              — Unit tests; tests/studio/ holds the studio's own checks
scripts/            — smoke, e2e, offline checks, version bump, home-screen icons, GEMINI.md generator
.claude/            — Skills, the studio-sprint workflow, session hooks and settings
.agents/skills      — Symlink to .claude/skills, for Antigravity
.github/workflows/  — CI: npm test, smoke and the offline check on every pull request and push to main
GEMINI.md           — This file
```

Modern games are **native ES modules** split by concern (`constants.js`, `state.js`, `gameplay.js`, `ui.js`, `main.js`); `games/durak-dungeon/` is the reference. `shared/settings.js` and `shared/utils.js` stay classic scripts. Modules need HTTP, not `file://`: run `npx serve .` from the repo root.

## Games

| Directory | Title | Where | What it is |
|---|---|---|---|
| `games/durak/` | Durak | Arcade | Classic Russian card game, 2–6 players, vs Computer or hot-seat. The benchmark for quality |
| `games/tysiacha/` | Tysiacha | Arcade | Trick-taking card game to 1000, with a coach and English/Russian |
| `games/keypad-quest/` | Keypad Quest | Arcade | Tower defense driven by T9 flashcard answers |
| `games/materials-run/` | Materials Run | Arcade | Pin movement over grass, water, ice and sand |
| `games/hidden-object/` | Hidden Object | Arcade | Find the emoji against the clock |
| `games/river-run/` | River Runner 3D | Arcade | Three.js river trip with forks and a finish, plus Endless, on the page or in a VR headset. New work goes here; an older fork with power-ups is in `studio/games/river-run/` |
| `games/astro-salon/` | Astro Salon | Arcade | Astrology teaching game, English/Russian |
| `games/pachinko-bazaar/` | Pachinko Bazaar | Arcade | Pachinko roguelike with a shop between rounds |
| `games/black-hole-in-one/` | Black Hole in One | Arcade | Flick golf with gravity: Endless, Explore and Map Maker |
| `games/maze-warden/` | Maze Warden | Arcade | Tower defense where the towers are the walls |
| `games/line-up/` | Line Up | Arcade | Match three that pops the squares under the shapes. One of three calm puzzles for playing beside an audiobook: no timer, no losing, no sound |
| `games/drop-merge/` | Drop & Merge | Arcade | Calm puzzle: drop circles in a jar, two of the same join |
| `games/block-fall/` | Block Fall | Arcade | Calm puzzle: fit block shapes into gaps and fill rows |
| `games/lamplighter/` | Lamplighter | Arcade | Pinball in the dark: a flipper sets the lantern burning, and it lights what it touches. Two hands or one |
| `games/blob-zapper/` | Blob Zapper | Lab | Push blobs with electricity; controls need a rework (p1-31) |
| `games/durak-alchemist/` | Durak Alchemist | Lab | Grid puzzle with Durak cards |
| `games/durak-dungeon/` | Durak Dungeon | Lab | Roguelike dungeon with Durak combat |
| `games/durak-tactics/` | Durak Tactics | Lab | Grid tactics with Durak cards |

*Arcade* games are on the main page; *Lab* games are listed in `shared/lab.js`, for the Lab page and the Lab in the 3D town, and stay playable at their URLs. Prototypes live in `drafts/<slug>/`. For each game's modules, mechanics and saves read `games/CLAUDE.md`; for why it is the way it is, `docs/games/<slug>/README.md`.

## Shared Drawer and Saved Data

Every page loads `shared/settings.js` before `</body>`, with `data-gallery-depth="0"` on root pages and `"2"` in games. It owns the ☰ drawer, the theme and the update check, and fires `settingsOpened` / `settingsClosed`, which games use only to pause and resume. Games add their own drawer sections through `window.KamekoSettings`. **Before changing the drawer or a game's settings, read `shared/CLAUDE.md`.**

All saves are `localStorage` keys, listed in `games/CLAUDE.md` → *localStorage Keys*. Players' saves must survive every change. Every key is also listed once in `shared/saves.js`, with how two devices combine; export, import and Clear all game data read that list, and `npm test` fails for a key that isn't in it.

## Mobile-First

Every game works on phone, tablet and desktop. The basics: pointer events only, `touch-action: none` on game surfaces, 44px minimum tap targets, `100dvh` with a `100vh` fallback, `env(safe-area-inset-*)` around fixed UI, and `body.dark-mode` with CSS custom properties. The full patterns, including the iOS home-screen, canvas-size and scrolling-row fixes, are in `games/CLAUDE.md` → *Mobile-First Patterns*.

## Testing

**Run:** `npm test` (`node --test`, which finds every `*.test.js` / `*.test.mjs` file) — requires Node.js 18+. Don't pass `tests/` as an argument: Node 22 reads it as a file and fails.
**Cloud sessions:** `.claude/hooks/cloud-setup.sh` fetches the full git history and installs `node_modules` at session start. Only the studio's River Run fork still loads from `cdnjs.cloudflare.com`; its checks need the environment to allow it.
**Page-load smoke test:** `npm run smoke` (after a one-time `npm install`) — serves the repo locally and loads every page (gallery, 3d, Lab, all game dirs) in headless system Chrome via `puppeteer-core`, failing on any uncaught error at load. Run it before shipping anything that touches boot paths, `shared/settings.js`, or game `index.html` structure — the unit suite runs gameplay headless and cannot catch a page that crashes on load. Override the browser binary with `CHROME_PATH` if needed.
**Browser e2e tests:** `npm run e2e` (`scripts/e2e.mjs`, same puppeteer-core setup as smoke) (add `-- <word>` to run only the tests whose name has that word) — drives real clicks in headless Chrome and asserts game behavior: the ☰ menu's tabs and Restart in every game, River Run steering itself, Clear All Game Data, and Lab games starting free. Run it whenever touching the settings drawer, or game start flows. Probing trick for module games: `page.evaluate(() => import('/games/<name>/state.js'))` returns the live state singleton (ES modules are cached by URL); for inline-script games, top-level `let` bindings are directly visible from `evaluate`.
**Offline check:** `npm run offline` (`scripts/offline.mjs`) — opens every page with the server gone, runs an update and a half-finished deploy, and restores a backup. Run it when touching `sw.js`, the update check or the install panel. Offline support is off on localhost, so edits show up as usual there.
**After any change to the arcade, run `node scripts/bump-version.js "what's new, in a few words"`.** Players see the words on the update notice, so write them for players and leave them out when there is nothing to see. It rewrites `offline-files.js`, the list installed copies update from; `npm test` fails while the list is out of date.
**What `npm test` covers:** pure game logic for twelve games, `shared/utils.js`, links and frontmatter in `docs/`, a hygiene scan of every tracked markdown file (secrets, contact details, personal paths; a line that must quote a pattern carries `studio-check:allow`), and Shadow Studio's own tests, some of which drive a browser. The file list is in `tests/README.md`.

Browser-side logic (game loops, DOM state, T9 input state machine) is not unit-tested — verify by running the game in a browser.

## Development Notes

- Each game is self-contained in its own directory — editing one never affects others
- When adding a new game: create `games/<name>/` with `index.html`, `style.css`, and ES module files (`main.js` + supporting modules per `games/GEMINI.md`); add a card to `index.html` and a cabinet in the 3D town (`shared/3d/games.js`); use `href="games/<name>/"` (trailing slash — see below); include `shared/utils.js` (if needed) + `settings.js`; add the `lastPlayed` write; add `settingsOpened`/`settingsClosed` pause/resume listeners (full checklist: `docs/promotion-checklist.md`)
- **Game link trailing slash** — links to games in `index.html` and `shared/3d/games.js` must use `href="games/<name>/"` with a trailing slash, **not** `href="games/<name>/index.html"`. `npx serve` redirects `foo/index.html` → `foo/index` → `foo` (strips extension then `index`), landing without a trailing slash. At that URL the browser treats `<name>` as a filename, so relative assets (`style.css`, `main.js`) resolve from the wrong directory and 404. Trailing slash avoids the redirect entirely.
- Inline `//` comments inside single-line JS functions comment out everything after them including closing braces — avoid this pattern; it causes silent syntax errors
- Game state in materials-run uses a `gameState` string: `'menu'`, `'playing'`, `'gameover'`, `'won'`
- All scores stored in localStorage; no server-side persistence anywhere
- `obstacles` arrays in Three.js games store `{ mesh, boundingBox }` objects — access position as `obs.mesh.position`, not `obs.position`

## AI Workflow

Kameko Studio is built by AI agents (Claude Code, Antigravity/Gemini) with Yevster as engineering director: he sets direction, answers questionnaires, gives playtest verdicts and reviews results. Agents plan, implement, test, ship and keep the docs current. The workflow is hands-off by design — agents carry work end to end rather than waiting in chat.

### Roadmap

The source of truth for priorities is `docs/roadmap.md`. It has four tiers (P0–P3) plus a Backlog. Items have IDs (e.g. `p1-01`), effort estimates (S/M/L), and a status field (`open`, `🚧 in progress`, `✅`). Shipped rows move to `docs/archive/roadmap-history.md` when the tables get long.

**The roadmap is agent-authored and can be stale.** It is not derived from the code — it's a snapshot someone (human or agent) wrote down, and it drifts whenever work ships without a matching roadmap edit (e.g. a feature lands as a side effect of an unrelated redesign commit). Do not treat an item's `open` status as proof the work doesn't exist yet. This has already happened once: `p1-01` (Durak card animations) sat marked `open` for months after it fully shipped in commit `b663dfa`, because the roadmap was generated fresh without cross-checking existing code and docs. Before planning or implementing *any* roadmap item, verify it against the current codebase first — see "Verification discipline" below.

### Verification discipline

Agents do not have a human's time pressure and can afford to double-check before acting — an extra grep or file read is nearly free, while implementing something that already exists (or duplicating/conflicting with it) burns a full plan → implement → test cycle and erodes trust in the roadmap itself. Default to more verification, not less speed:
- Before implementing a roadmap item, grep the relevant files for the behavior it describes and read that game's row in `games/CLAUDE.md` — it documents shipped subsystems in real detail and often already answers whether the item is done.
- Before *adding* a new item to the roadmap (via the `improve` or `refine` skill, or otherwise), do the same check in the other direction: confirm the gap is real in the code, not just plausible from a title or a skim.
- If an item turns out to be already done, don't implement anything — mark it `✅` with a note explaining what already covers it and point to the commit if you can find it, then stop and report rather than proceeding on autopilot.

### Working agreements

- **Autonomy.** A well-specified item — clear scope and a verifiable outcome, or an unambiguous small fix — ships end to end without pausing for plan approval. Stop and report only when two reasonable implementations would differ in product behavior (write a questionnaire instead of guessing), an action is destructive or hard to reverse (history rewrite, force push, dropping players' saved data), something touches accounts, money or paid services, or tests can only go green by changing what they assert.
- **Agents merge their own work.** Yevster doesn't review or merge pull requests; he tests on the live site. Work goes on a branch and into a pull request, so the checks run before the site changes. Once they're green, the agent merges it. Never merge red, and don't push straight to `main`. (Shadow Studio's skills still describe their own flow; the restart brings them in line.)
- **Done means shipped.** Tests green → version bumped if the site changed → docs updated → pull request checks green → merged → the Pages deploy succeeded → the live URL serves the change. Merged is not shipped. Then tell Yevster what to try and where.
- **Docs are part of done.** Every ship marks its roadmap row `✅` with the date. A ship that puts in a piece Yevster made, adds a stand-in picture or sound, or settles code owed updates that game's row in `docs/planning/readiness.md`; AI-made pieces never count toward its score. A ship that adds or changes a product surface (a game, mode, mechanic, ruleset) also updates `docs/games/<slug>/README.md` (what it is, decisions and why, cut scope), puts cut or discovered ideas in that game's `ideas.md`, and turns each open judgment call into a questionnaire in `docs/questionnaires/`. A fresh agent reading only `docs/` should know what exists, why it's shaped that way, and what's waiting on a decision.
- **Direction arrives in chat; record it in the repo.** When Yevster gives a verdict, answers a question or drops an idea, write it into the right file — verdicts to `docs/playtest-log.md`, answers into the questionnaire, ideas into `docs/games/<slug>/ideas.md` or `docs/planning/ideas.md` — and commit it with the work it drives. Nothing that matters lives only in chat or in one tool's private memory.
- **Questionnaires over chat back-and-forth.** When a product decision needs Yevster, write the options into `docs/questionnaires/<topic>.md` as checkboxes with a recommendation, and keep working on whatever doesn't depend on the answer.
- **Jams.** A new game needs an original hook: games named in a brief are references for genre and feel, never blueprints. Split a concept's core mechanic from its secondary layers (meta-progression, a second mode) into separate playable iterations, each with its own verdict, and ask before bundling them.
- **Bugs.** Reproduce before fixing. A "not reproducible" verdict must come from walking the exact screen or flow the report names, not the nearest analog.
- **Planning ends with prompts.** A planning session that produces roadmap items ends with one ready-to-paste prompt per item, in ship order, each naming the item ID, the doc that holds its spec, and the skill to run.
- **Multi-agent.** Claude and Gemini agents work the same flow: plain markdown, state in repo files, skills in one place. Products never get per-model personas or model-vs-model branding.
- **Public repo.** Everything committed is public and permanent. Never commit personal or household details (family, health, money, employment), private file paths or note-vault syntax, secrets, or anyone's contact details. `npm test` runs a hygiene scan over the repo's markdown, but it can't recognize names — that part is on the author. Studio documents follow the stricter `docs/studio/public-repo-hygiene.md`.

### Skills (`.claude/skills/`)

| Skill | Say | What it does |
|---|---|---|
| `ship` | "ship p1-22", "ship the next thing" | A roadmap item end to end: verify it's real → plan → implement → test → update docs → pull request → merge when the checks pass → verify the deploy |
| `fix` | "the drawer shows the wrong label", "log this bug" | Bug lane: capture a 🐞 row, or reproduce → root-cause → regression test → ship |
| `triage` | "what should I work on" | Read-only briefing: open rows, decisions waiting, verdicts to act on; recommends and hands over prompts |
| `refine` | "act on the maze warden answers", "plan a sprint for tysiacha" | Ideas, answers and verdicts → agent-shippable roadmap rows and questionnaires; ends with a prompt list |
| `improve` | "quality scan" | Read-only codebase scan → ranked issue list |
| `new-game` | "jam a new game" | Three original pitches → a single-file Lab prototype → deployed, documented, with a verdict questionnaire |
| `studio-iteration` · `studio-standup` · `studio-promote` | "studio next" · "table the studio" · "studio status" · "promote X" | Shadow Studio's scrum team, one step per session (plan, build one ticket, review, close, retro); `docs/studio/steering/next.md` says which step is due and a SessionStart hook loads it — see `docs/studio/`. **Tabled since 2026-09-25:** `next.md` says `restart`, and `docs/studio/steering/restart.md` holds what the sprints taught, the director's feedback and the AI capability baseline |
| `studio-sprint` (skill + workflow) | "run the studio" (optionally "… with focus: X") · "restart the studio" | Runs the studio's current sprint to its retro; on a tabled studio it runs the restart instead (two scouts on what's new in AI tools and practice, then the restart step) and stops before the next plan. Runs the sprint with QA, the Independent Reviewer and the Playtester at review (ADR-0011). In Claude Code the skill starts the saved workflow (`.claude/workflows/`), one fresh agent per step, watched in `/workflows` — saying this is the explicit opt-in. In Antigravity the skill conducts the steps itself, with subagents where it can |
| `studio-request` | "studio request: X", "studio feedback: X", "studio verdict: Keep X" | Files a `studio` GitHub issue: a request (with a `priority:` label) becomes a backlog row at the next plan and is closed when it ships; `feedback` on how a run went goes to the next retro (direction rule 8); a `verdict` overrides the Playtester's |

### Cloud and terminal

The same repo, skills and rules work in both; GitHub is what they share.

- **Start** from the latest `main`: `git fetch origin`, then branch from `origin/main`. A cloud session is given its branch; in a terminal, make one (`git switch -c <topic> origin/main`).
- **Hand over** by pushing the branch. Uncommitted work exists only on the machine it was made on.
- **One branch, one session at a time.** To continue a cloud branch in a terminal, `git fetch origin && git switch <branch>`.
- **Set-up:** cloud sessions set themselves up (`.claude/hooks/cloud-setup.sh`). On a computer, run `npm install` once; smoke and e2e use the installed Google Chrome.
- **GitHub commands:** in a terminal use `gh pr create`, `gh pr checks`, `gh pr merge` and so on. Cloud sessions only have the REST API, so use `gh api` there.

### Antigravity / Gemini notes

Antigravity discovers the same skills through the `.agents/skills` symlink (→ `.claude/skills`). When a skill isn't auto-discovered, read its `SKILL.md` and follow it — "ship p1-22" means follow `.claude/skills/ship/SKILL.md`. The working agreements and the definition of done are the same for every agent. "Run the studio" loads the `studio-sprint` skill: follow its *Anywhere else* section and conduct the sprint yourself (the Claude Code workflow it mentions isn't available here).

### Sync discipline: CLAUDE.md → GEMINI.md

`GEMINI.md` (and the `docs/`, `drafts/`, `games/`, `shared/` `GEMINI.md` files) are **generated** from their `CLAUDE.md` counterparts — never hand-edit a `GEMINI.md` file directly, it will be overwritten. After editing any `CLAUDE.md` file, run `node scripts/generate-context-docs.js` to regenerate; run `node scripts/generate-context-docs.js --check` to verify all `GEMINI.md` files are in sync (non-zero exit if stale). Sections that must read differently for Gemini/Antigravity are wrapped inline in `CLAUDE.md` with a pair of GEMINI-OVERRIDE HTML comment markers (see `scripts/generate-context-docs.js` for the exact syntax); the actual replacement text for each key lives in `context-src/gemini-overrides.md`.
