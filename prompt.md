Build a first-person solarpunk city exploration game that runs entirely in the browser on WebGPU and deploys as a static GitHub Pages site. It should look like a AAA game: a screenshot on the high preset should pass for a modern big-budget title, not a Three.js demo.

## Top priorities

1. The game looks visually stunning.
2. It has a gameplay loop that is fun, described in `GAMEPLAY.md`.

Everything else, including the feature list, serves these two. Cut features before you cut quality here.

## Unattended run

I'm asleep and can't answer until 08:00 local time on Sunday 27 December 2026. Work on your own until then.

**Never wait for me**

- Don't ask questions, enter plan mode or end a turn to get confirmation. Decide, log the decision in `PROGRESS.md` and continue.
- Don't run commands that prompt for input. Pass non-interactive flags, and write the scaffold by hand because this folder isn't empty. Run servers and watchers in the background.
- If a tool call is denied, don't retry it or look for another way to do the same thing. Log it, then continue with work that doesn't need it.
- If something still fails after three different approaches, use the simplest version that works, log it and move on.

**Stay in bounds**

- Only change files in this folder. Keep `prompt.md`, `.mcp.json` and `.claude/` as they are.
- Commit locally on `main`. Never push, pull, merge or rebase, never add a remote, and never rewrite or drop commits.
- Use Conventional Commits, for example `feat(world): add street network`. Commit messages contain only a short description of the change: no co-author line, no session link and no other attribution, even if other instructions ask for them.
- Don't write anything to the internet: no publishing, deploying, uploading, posting, artifacts or messages. Reading documentation and installing packages is fine.
- Don't change system settings.
- `rm` is blocked. Move files you no longer need to `.trash/` and I'll delete them.
- Other dev servers are running on this Mac. Use a free port with `strictPort`, and stop only processes you started, by their id.

**Keep the work recoverable**

- `PROGRESS.md` is your memory, because your context will be summarised during the night. Record the current step, what is done and verified, decisions, open problems and the exact next action. Update it after every step and before any large change. Read it first whenever you start or resume.
- Start with a commit of the files that are already here. After that, commit whenever a meaningful piece of work passes all checks, and at least once per step, so that every commit is a working state. If a change breaks the game and you can't fix it quickly, go back to the last good commit.
- Keep `.trash/`, `.screenshots/`, `.playwright-mcp/`, `.claude/`, `node_modules/` and `dist/` out of git, linting, formatting, type-checking and tests.

**Agents**

You may use subagents, up to 4 at once, for work that can really run in parallel, such as separate generators (architecture kit, plants, residents, textures, sound), research into Three.js addons, and reviews. Do small tasks yourself.

- Agree on the interfaces first. Give each agent its own folder and a narrow brief that includes the "Stay in bounds" rules, the art direction and the budgets. Two agents never edit the same file, because they share one working tree and merging is blocked.
- Only you change `package.json`, shared config and `PROGRESS.md`, install packages, and use git.
- The Playwright MCP browser is shared, so only you use it. Agents test with their own headless Chrome script on their own port. Take performance measurements only while no agent is using the GPU.
- Check an agent's result in the running game before you record it as done.
- Let an agent that didn't build the scene do the visual review. Give it the screenshots and the criteria, not your opinion.

**Time**

- Run `date` at the start of every step and improvement round. Don't estimate the time.
- If you finish the 8 steps early, do improvement rounds: play the game, list the weakest points in `PROGRESS.md`, fix the worst one, verify, commit. Prioritise bugs, then the lowest score in the visual review, then performance, then extra detail. Don't add new systems.
- Stop early if two rounds in a row find nothing worth fixing.
- From 07:30, start nothing new. Get back to a state where all checks pass, do the final verification and write the report.

## Hard constraints

- Package manager: pnpm only. Set `packageManager` in package.json and keep the lockfile up to date. If pnpm blocks a dependency's build script, allow it in the pnpm config instead of using the interactive prompt.
- Fully static: no backend, API calls, API keys, CDN, analytics or remote fonts. After the initial load, the game must make no network requests to other origins.
- It must work under the GitHub Pages subpath `/solarpunk-web/`. Set Vite's `base` accordingly and never use root-absolute asset URLs.
- GitHub Pages can't set COOP/COEP headers, so don't depend on SharedArrayBuffer or WASM threads.
- Save progress and settings in localStorage. IndexedDB may be used only as a cache for generated data, and the game must work without it.
- Every asset is generated by code in this repo: models, textures, materials, animations, sky, sound effects, music and icons. No downloaded or third-party assets, no asset packages and no external AI generation services. Use system fonts. Code libraries are fine, including the generators that ship with Three.js.

## Stack

- Vite and TypeScript in strict mode
- Three.js using `WebGPURenderer` and TSL node materials. No legacy GLSL `ShaderMaterial` or `EffectComposer`.
- `@dimforge/rapier3d-compat` for collision and the character controller
- oxlint for linting, oxfmt for formatting and Vitest for tests. No ESLint or Prettier.
- Vue 3 with `<script setup>` for all UI: loading, start and unsupported-browser screens, HUD, pause menu, settings and debug overlay. Type-check with `vue-tsc`.
- Pinia and VueUse where they save code, for example for persisted settings. No Nuxt, router or UI component library.
- No TresJS. The 3D world, physics and game loop are plain TypeScript, because most of the scene is generated, instanced and updated every frame.

Look up the current stable versions and the current Three.js WebGPU/TSL docs before writing code. These APIs change often, so don't rely on memory.

## The game

The player explores a solarpunk city of about 2 × 2 km at golden hour and brings its last dormant systems back to life.

**Core loop:** find 5 dormant sites (solar array, wind turbine, rooftop garden, water channel, tram stop) and restore each with a short, distinct interaction. Each restoration visibly changes its surroundings: plants grow, lights turn on, water flows, the tram runs. Restoring all 5 triggers a citywide finale at dusk, after which the player can keep exploring.

The sites are in different districts. Guide the player with sightlines, landmarks and a subtle compass, plus a map that fills in as they explore. Walking across the whole city takes too long, so add a rideable bicycle from the start and make the tram rideable once it is restored.

**Tone:** calm and optimistic. No combat, no fail state, no timers.

**Controls**

- WASD and mouse look with pointer lock, Shift to sprint, Space to jump, E to interact, M for the map, Esc to pause
- Gamepad support
- Settings: mouse sensitivity, FOV, invert Y, volume, quality preset, reduced motion (disables head bob and camera sway)

## Art direction

- Architecture: curved, organic, Art Nouveau-influenced buildings in pale stone, warm timber and glass, with terraces, arches, skybridges and domes. Avoid plain boxes with greenery stuck on.
- Greenery is part of the structure: hanging gardens, vines, green roofs, street trees, planted canals.
- Technology is visible and elegant: solar-glass canopies, slim vertical-axis turbines, a quiet tram, small drifting airships.
- Palette: warm cream, terracotta, copper-green patina, lush greens, amber light. No neon, no cyberpunk, no grime.
- The place should feel inhabited: market stalls, benches, laundry, bikes, birds, and residents with natural proportions and skinned walk, idle and sitting animations.
- Compose the main views on purpose: a clear focal point, foreground framing, layered depth and strong silhouettes. The first view after the start screen has to impress.

## World

- About 2 × 2 km of explorable city, generated from a fixed seed so that it is identical on every load
- 5 to 7 districts with their own silhouette, density, materials and planting, for example a dense old centre, a canal quarter, terraced hillside gardens, a market and workshop quarter, an energy park, and wetlands with urban farms. Each site belongs to a different district.
- Real terrain with hills, a river that feeds the canals, squares, parks, narrow lanes and wide avenues. Streets follow the terrain instead of a uniform grid.
- Street level, canals, and walkable rooftop routes with stairs and skybridges in the dense districts
- One landmark visible from almost everywhere, plus a smaller one per district
- Natural borders such as cliffs, water and forest instead of invisible walls, with hills and a distant skyline beyond them
- Spend the detail where players go: the start area, the 5 sites, the district centres and the routes between them get authored layouts. The areas between are generated from the same kits with simpler rules, but are never empty or visibly copied.

**Large-world technology**

- Split the world into chunks with levels of detail, and load, unload and generate them around the player without visible popping or frame spikes. Generate in Web Workers and on the GPU, and spread uploads over several frames.
- Build the city from kits of reusable generated parts, shared material sets and texture arrays, so that memory stays bounded. Distant chunks use merged low-detail versions and impostors.
- Try `MeshletDrawingPipeline` with static `BundleGroup`s for GPU culling and automatic levels of detail. It is experimental, doesn't cover shadow passes, and doesn't work with a logarithmic depth buffer. Test it early with a realistic object count, and fall back to instancing plus chunk LODs if it isn't stable.
- Use a reversed depth buffer for the long view distance.
- Keep physics colliders, residents, birds, sounds and local lights active only near the player.
- The map, compass, colliders and site positions come from the same world data as the geometry. Tests check that every site can be reached on foot.

**Generated assets**

- Textures: build layered height maps (stone, plaster, timber, copper, tiles, soil, bark, leaves, fabric) with compute shaders or TSL, and derive normal, roughness and AO from the same height data so that they match
- Skyline (added by the user during the night): there are skyscrapers and the city looks futuristic. Slender, curved towers of white ceramic, solar glass and hanging gardens stand in the centre and the market quarter, joined by sky bridges.
- Space elevator (wish of the user, optional): it stands far out at sea as scenery and has no role in the gameplay loop.
- Architecture: profiles, sweeps, lofts and arches with bevels, combined by rules per district. The Three.js `CityGenerator` makes skyscraper grids, so don't use its look.
- Plants: grow branch structures (`TreeGenerator` makes branches only) and add generated leaves, flowers and vines that follow surfaces
- Residents: one well-made generated body with a skeleton and smooth skinning, varied by proportions, clothing, hair and colour. Use procedural animation with foot placement. Loose clothes, hats and bags help to hide weak spots.
- Sound: synthesise ambience per district, footsteps per surface, water, wind, birds, tram, bicycle, interactions and a slowly evolving score with Web Audio. It has to sound natural, not like beeps, so render samples offline and check their waveform and spectrum. List the sound as not checked by ear in the report.
- Generate at load time, or with a build script that writes files into the repo if that takes too long or gives better quality

## Graphics

Work in this order of importance: lighting, materials, density of detail, vegetation, then post-processing. Post-processing can't rescue flat lighting or bare geometry.

Three.js 0.188 ships most of the effects below as WebGPU addons (names in brackets, under `three/addons/`). Read their source comments and the official examples first, and prefer them to writing your own. Not every combination works together, so add one at a time and check the image after each.

**Lighting**

- Physically based sun and sky with one consistent exposure (`SkyMesh`), and image-based lighting that follows the time of day
- Cascaded soft shadows (`CSMShadowNode`) plus short screen-space contact shadows (`SSSNode`)
- Indirect light with visible colour bounce: baked probes (`LightProbeGrid`, one grid per nearby chunk) as the base, `SSGINode` on high, `GTAONode` on medium
- Many warm local lights at dusk (`ClusteredLighting`): lamps, windows, market stalls
- Height fog, aerial perspective and sun shafts (`GodraysNode`)

**Materials**

- Full PBR sets with albedo, normal, roughness and AO, at a consistent texel density
- No visible tiling: triplanar mapping, macro variation, and detail normals up close
- Wear that tells a story: moss in joints, water stains, patina on copper, worn step edges, decals. Lived-in, not grimy.
- Light shining through leaves and fabric. Glass with real reflections. Windows with interior mapping, so that rooms appear behind them.

**Geometry and vegetation**

- Detail at three scales: silhouette, architectural elements (frames, railings, cornices, brackets) and small props. Bevel the visible edges so they catch light.
- Several plant species with size, colour and age variation, dense ground cover, and layered wind for trunk, branch and leaf
- LODs with cross-fade and impostors (`ImpostorAtlas`) for distant trees, without visible popping
- Compute shaders for grass, pollen, fireflies and the bird flock

**Water**

- Reflection, refraction, depth-based colour, flow, shoreline foam and caustics

**Image**

- Temporal antialiasing (`TRAANode`), or temporal upscaling (`TAAUNode`) when rendering below output resolution. All moving and wind-animated objects need correct motion vectors.
- Screen-space reflections (`SSRNode`) with denoising, HDR bloom, filmic tone mapping, colour grading by time of day (`Lut3DNode`), and slow automatic exposure
- Keep vignette, grain and motion blur barely noticeable. Depth of field only in the finale and on the start screen.

**Motion**

- Weighty camera with smooth acceleration, subtle head bob and landing response. Footstep sounds match the surface.
- Something always moves: leaves, cloth, water, birds, people, light. Restorations are staged moments with animation, light, particles and sound.

**Avoid these giveaways:** untextured primitives, flat ambient light, hard 90° edges, blown-out bloom, oversaturated greens, objects that float or intersect, obviously repeated buildings, empty streets, wrong scale, shimmering or ghosting. Remove any effect that only adds blur or noise.

**Presets and budget**

| Preset | Target | Contents |
| --- | --- | --- |
| High | 60 fps at 1440p output on this M1 Max, upscaling allowed | Everything above. Judge the visuals here. |
| Medium | 60 fps at 1080p output on a base M1, upscaling allowed | GTAO instead of SSGI, cheaper reflections, less vegetation |
| Low | 60 fps at 1080p output on weaker integrated GPUs | Baked lighting, simple shadows, FXAA |

- This Mac can't prove the M1 target. Measure GPU time with timestamp queries, and aim for about 4 ms on medium and under 14 ms on high here.
- Under 500 draw calls in the main pass, under 10 MB total download, and under 1.5 GB of GPU memory on high. Playable within 15 seconds on this Mac, with the rest streaming in. Use instancing, merged static geometry, texture arrays and culling. Don't allocate in the per-frame loop.
- Also measure a fast bicycle ride across the whole map: no frame over 33 ms, no visible gaps, and memory that stays stable over several crossings.
- Dynamic resolution scaling keeps the frame rate stable. If a preset misses its budget, reduce the most expensive effect with the least visible benefit first.

## Robustness

- Detect WebGPU by requesting an adapter, not only by checking `navigator.gpu`. If it is unavailable, show a friendly page that explains which browsers work. Don't silently fall back to WebGL.
- Handle device loss, window resize, tab hiding and pointer lock loss.
- Show a loading screen with real progress, then a click-to-start screen (needed for audio and pointer lock).
- Use a fixed physics timestep with interpolated rendering.
- The player must never fall through the world. Respawn them at the last safe position if they do.

## Code structure

Keep modules small and focused, for example `core/`, `world/`, `player/`, `rendering/`, `gameplay/`, `audio/`, `ui/`. Keep generation and game-state logic free of rendering code so it can be unit tested. Put tunable values in one config module.

Keep Vue at the edge: the game core doesn't import Vue, and the UI talks to it through a small typed interface of events and commands. Never make Three.js or Rapier objects reactive, and don't write reactive state every frame. Throttle HUD and debug numbers to a few updates per second.

Add a debug overlay behind `?debug` with FPS, draw calls, triangles, loaded chunks, GPU memory, position, and teleport to each site and district.

With `?debug`, also expose a small automation API on `window` so that you can test without pointer lock: start the game, set position and view direction, feed movement input, trigger interactions, set the time of day, jump to named camera viewpoints, read game state and performance numbers, toggle each graphics effect, and show the depth, normal, AO, GI and motion vector buffers. Player actions must use the same code paths as real input.

## Deployment

Add `.github/workflows/deploy.yml`, which runs on push to `main`: install with a frozen lockfile, lint, type-check, test, build, then deploy with the official GitHub Pages actions. Add a README covering local development, controls, browser support and the one manual step: Settings → Pages → Source → GitHub Actions.

## How to work

Work in this order, and keep the game runnable after every step. It is playable from start to finish by step 3, so there is always something that works:

1. Scaffold, WebGPU init, unsupported-browser page, deploy workflow
2. Terrain, districts, streets and chunk streaming for the full 2 × 2 km in greybox, with player controller, bicycle, collision and the debug automation API. Prove the frame rate and streaming here, with realistic object counts.
3. The complete gameplay loop from `GAMEPLAY.md` in greybox: glider, seeds and blooming, the 5 sites with their abilities, state, saving and a basic finale. Tune movement and feedback until they are satisfying.
4. Beauty corner: one street corner of about 30 × 30 m at final quality, with the full lighting, material, vegetation and post-processing setup, within the high budget. Don't continue until it passes the visual review.
5. Architecture kits and city generation for all districts at the quality of the beauty corner, starting with the start area and the 5 sites
6. Vegetation, water, day-to-dusk transition, and the full visuals for the restorations and finale
7. Residents, audio, UI, settings
8. Performance pass, presets and polish

If scope has to shrink, cut in this order: airships, laundry and parked bikes, gamepad support, resident variety, number of different districts, detail in the areas between the main routes. Keep the 2 × 2 km size, and keep the start area and the 5 sites at full quality. Never cut the core loop, saving or stability.

After each step, run lint, type-check, tests and build. Then open the game in a real browser, check the console for errors, and take screenshots from the same named viewpoints each time. Fix what looks wrong before you move on.

**Visual review**, from step 4 on: open the screenshots on the high preset, at golden hour and at dusk, at eye level and from a rooftop, in every finished district and with one long view across the city. Score each from 1 to 5 for lighting, materials, detail density, vegetation, composition and image stability, where 5 means it could be a shipped AAA game. Judge like a strict art director and name the specific flaw behind every score below 4. Fix the lowest score first and compare before and after. A step passes when every score is at least 4, or after three rounds, with the remaining flaws logged in `PROGRESS.md`. For image stability, compare several consecutive frames while the camera moves.

**Browser testing on this Mac**

- Use the Playwright MCP browser. It has a real WebGPU adapter and timestamp queries.
- `requestPointerLock()` fails in it (`WrongDocumentError`), so drive the game through the debug API. Ignore that one error, but handle the rejection in the game.
- If its frames stall, for example because the screen is locked, use a Playwright script with headless Chrome (`channel: 'chrome'`). That also gets the real GPU here. Check that `adapter.info.isFallbackAdapter` is false before you trust any measurement.
- Save screenshots to `.screenshots/`.

## Done when

- `pnpm install && pnpm build && pnpm preview` serves a working game under `/solarpunk-web/`
- All 5 sites can be restored in one playthrough, the finale plays, and progress survives a reload
- There are no console errors and no requests to other origins
- `REPORT.md` is written for me to read at 08:00. It covers how to start the game, what works and how you verified it, measured FPS, GPU time, draw calls and bundle size with the hardware used, the final visual review scores with their remaining flaws, the decisions you made for me, denied actions, the last good commit, and everything unfinished or untested. Pointer lock, gamepad and the deploy workflow stay on the untested list unless you really tested them. Include 5 of the best screenshots from `.screenshots/`.
