# Progress

Read this first when starting or resuming. The task is in `prompt.md`.

## Now

- **Step:** 4, beauty corner (steps 1 to 3 are done)
- **Next action:** main session builds sky, light, shadows, post-processing, terrain and water in `src/rendering/`. Four agents started at 01:44 and work in their own folders:
  - architecture: `src/world/architecture/`, `lab/architecture/`, port 47931
  - materials: `src/rendering/materials/`, `lab/materials/`, port 47932
  - plants: `src/world/vegetation/`, `src/rendering/plants/`, `lab/plants/`, port 47933
  - sound: `src/audio/`, `lab/audio/`, port 47934
  - skyscrapers (started 01:51): `src/world/towers/`, `lab/towers/`, port 47935
- **Wish of the user from 01:49: skyscrapers and a futuristic look.** Done so far: 71 tower lots in the plan (`roof: 'tower'`, see `SKYLINES` in `src/world/plan/buildings.ts`), surfaces `ceramic`, `curtain`, `lightline`, art direction passed on to the agents
- **Done in the main session:** atmosphere, light shafts, image pipeline, water. Next: terrain material with crisp streets, then integration of the agents' work
- **Wish of the user from 01:59:** a space elevator in the distance, scenery only, optional. Done, see `src/rendering/elevator.ts`
- **After that:** integrate their results, then an agent for street furniture, stalls, tram and boats, and one for residents
- **Known flaws:** houses block the view from the start terrace, river banks show 2 m steps, the river gap at the western border shows the sky, toasts cover the map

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

- Step 3: complete loop in greybox with seeds, 60 hearts, 5 sites, abilities, map, saving and a basic finale. `scripts/play.ts` plays it in the browser up to the finale and a reload.
- Climbing: a test climbs 40 trellises to the roof.

## Tools

- `node scripts/render-map.ts` draws the city plan to `.screenshots/map.png`
- `node scripts/play.ts` plays the game from start to finale
- `node scripts/shoot.ts <label> [views]` takes screenshots and measurements, `node scripts/cross.ts` tests streaming. Both need the dev server on port 47920 (`npx vite` in the background).

## Decisions

- The run started in the session that wrote the prompt, at 01:18
- Top priorities from the user: stunning visuals and a fun gameplay loop. `GAMEPLAY.md` describes the loop.
- `FEATURES.md` is the triage of the AAA feature list that the user sent at about 01:25. Work through it step by step and keep its status current.
- TypeScript stays on version 6, because `vue-tsc` can't use version 7 yet
- Imports inside `src` end in `.ts`, so that Node can run the world generator directly (`node scripts/render-map.ts`). No parameter properties or enums in `src/world`.

- The debug object is `window.debugGame`. `window.game` is the canvas, because browsers expose elements by id.
- All static city geometry shares one vertex format and material, see `src/world/surface.ts`. The wind is in `src/rendering/wind.ts`.
- Roofs of kind `terrace` lie exactly at `lot.y + lotHeight(floors)` and stay walkable, because goals and trellises depend on it.

- `src/rendering/atmosphere.ts` keeps a small map of the sky for haze, reflections and ambient light. Set the render target before drawing a `QuadMesh`, or it draws to the canvas.
- Format only your own files while agents are working (`npx oxfmt <files>`), never the whole `src`.
- Screenshot scripts block Vite's live updates, because file changes by agents reload the page.
- URL switches for measurements: `?debug&off=occlusion,shafts,bloom`.

## Open problems

None yet.
