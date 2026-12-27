# Progress

Read this first when starting or resuming. The task is in `prompt.md`.

## Now (02:40)

- **Step:** 5 to 7 at the same time. The loop, the look and the sound are in the game and get better round by round.
- **In the game and committed:** generated surfaces, houses, skyscrapers with lifts and sky gardens, landmark, bridges, quays, plants, grass, street lamps, day cycle, sky rings, warm air, water lifts, lanterns of the finale, far shadows, new interface with the live city behind the title, sound and music, graphics presets with a resolution guard, wall climbing after the garden is restored.
- **Agents that still run:** plants (`src/rendering/plants/`, `src/world/vegetation/scatter.ts`, until about 03:05), life with residents, trams, drones, boats and birds (`src/rendering/life/`, `src/world/life/`, until about 03:10), street furniture and squares (`src/world/street/` except `lamps.ts`, until 03:30). Finished: architecture, materials, sound, skyscrapers.
- **Next:** connect `CityLife` in `src/core/engine.ts`, then measure at 1440p while no agent uses the graphics chip, then bundle size and loading time, then fun: play the loop from start to finale and shorten what drags.
- **Known flaws:** distant trees look mustard yellow and the willow hangs in rectangles (sent to the plants agent). GPU time at 1440p is 14 to 18 ms with agents running, the goal is 14 ms without them. Nobody has listened to the sound yet.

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
- `node scripts/play.ts` plays the game from start to finale. Run it alone, because it walks in real time.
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

- 02:20 The interface is dark glass with thin lines instead of cream paper, because the user wants a futuristic look.
- 02:28 The sun stands at the side of the first view instead of behind the skyline. Shadows beyond 420 m come from one map of the whole city (`src/rendering/far-shadow.ts`) that is drawn again when the sun has moved.
- 02:30 The garden ability lets players climb any wall of a blooming house. Before, it only existed as a text.
- 02:36 Towers and houses hand their planting places to the plant system up to 260 m. Farther away the towers keep modelled plants.

## Open problems

None yet.
