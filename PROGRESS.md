# Progress

Read this first when starting or resuming. The task is in `prompt.md`.

## Now

- **Step:** 2, world in greybox
- **Next action:** finish the city plan (check `.screenshots/map.png`, add plan tests), then move plan creation into a worker, stream chunks, add player, bicycle, collision and the debug API

## Rules to remember

- Deadline 08:00 on 2026-12-27. Start nothing new from 07:30.
- Commit locally on `main` with Conventional Commits, no attribution lines, never push. Write nothing to the internet.
- `rm` is blocked: move unneeded files to `.trash/`.

## Done and verified

- WebGPU works on this Mac in the Playwright MCP browser and in headless Chrome (`channel: 'chrome'`), with timestamp queries
- Pointer lock fails in the Playwright MCP browser
- Step 1: scaffold, unsupported-browser page (tested without WebGPU and without an adapter), deploy workflow (not run)

## Decisions

- The run started in the session that wrote the prompt, at 01:18
- Top priorities from the user: stunning visuals and a fun gameplay loop. `GAMEPLAY.md` describes the loop.
- `FEATURES.md` is the triage of the AAA feature list that the user sent at about 01:25. Work through it step by step and keep its status current.
- TypeScript stays on version 6, because `vue-tsc` can't use version 7 yet
- Imports inside `src` end in `.ts`, so that Node can run the world generator directly (`node scripts/render-map.ts`). No parameter properties or enums in `src/world`.

## Open problems

None yet.
