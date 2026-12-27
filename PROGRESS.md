# Progress

Read this first when starting or resuming. The task is in `prompt.md`.

## Now

- **Step:** 3, gameplay loop in greybox (step 2 is done)
- **Next action:** build seeds, green hearts and blooming, then the 5 sites with their abilities, state, saving and a basic finale, as described in `GAMEPLAY.md`. Also open the view from the start terrace, which houses block at the moment.

## Rules to remember

- Deadline 08:00 on 2026-12-27. Start nothing new from 07:30.
- Commit locally on `main` with Conventional Commits, no attribution lines, never push. Write nothing to the internet.
- `rm` is blocked: move unneeded files to `.trash/`.

## Done and verified

- WebGPU works on this Mac in the Playwright MCP browser and in headless Chrome (`channel: 'chrome'`), with timestamp queries
- Pointer lock fails in the Playwright MCP browser
- Step 1: scaffold, unsupported-browser page (tested without WebGPU and without an adapter), deploy workflow (not run)

- Step 2: the full 2 x 2 km greybox streams in chunks. 60 fps at 1600 x 900 in all viewpoints, GPU 1 to 6 ms. Two crossings at 60 m/s had no frame over 33 ms and stable memory (46 MB).
- Player: walking, jumping, cycling, gliding and the return from water are tested against the real city. Climbing edges is written but has no test yet.

## Tools

- `node scripts/render-map.ts` draws the city plan to `.screenshots/map.png`
- `node scripts/shoot.ts <label> [views]` takes screenshots and measurements, `node scripts/cross.ts` tests streaming. Both need the dev server on port 47920 (`npx vite` in the background).

## Decisions

- The run started in the session that wrote the prompt, at 01:18
- Top priorities from the user: stunning visuals and a fun gameplay loop. `GAMEPLAY.md` describes the loop.
- `FEATURES.md` is the triage of the AAA feature list that the user sent at about 01:25. Work through it step by step and keep its status current.
- TypeScript stays on version 6, because `vue-tsc` can't use version 7 yet
- Imports inside `src` end in `.ts`, so that Node can run the world generator directly (`node scripts/render-map.ts`). No parameter properties or enums in `src/world`.

## Open problems

None yet.
