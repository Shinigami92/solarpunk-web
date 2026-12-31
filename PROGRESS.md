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

- Step 4 to 6: light, sky, materials, skyscrapers, houses, water, vegetation and street furniture run in the game. The normal game held 60 fps at 2560 x 1440 for 36 s at full resolution on this M1 Max (one late frame, 03:30). Main pass 466 of 500 draw calls. Without the frame limit it reaches between 60 and 86 fps, because macOS changes the clock of the graphics chip.
- Step 7: residents, trams, boats, airships, drones and birds, sound and music (nobody has listened to it yet).
- `scripts/play.ts` at 03:20: all 14 checks ok, with furniture, residents and sun drops.
- The opening, played by a bot with real keys: first seed after 2 s, first bloom after 6 s, flight after 9 s, second heart after 44 s, sky garden on a skyscraper after 52 s.
- 162 tests passed at 03:16.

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

- 02:47 The first flight has its own ring trail from the first heart to the nearest skyscraper. One gust per jump lifts the glider where the ground is awake.
- 02:58 Chunk meshes are marked `static` and skip updates (`src/rendering/still.ts`). Call `refreshStill()` after changing a uniform or texture that they read. Values that change every frame need `.setGroup(renderGroup)`.
- 03:09 The start is a planted garden. Trams stand still until the tram site runs.
- 03:14 Sun drops: chains of small lights on streets, quays, trellises, bridges and roofs. 40 of them grow into a seed.
- 03:17 A seed, a heart and a lift wait where the first flight ends.
- 03:30 The resolution guard looks at late frames instead of GPU time. On weak chips it also thins out plants.
- 03:36 The visible sky is darker by day, haze is blue, clouds throw shadows.
- 03:42 The street agent rebuilds the five puzzle sites as real places (`src/world/sites/`), until 05:30.

## Open problems

- Lawns are dark at full dusk.
- Not tested: pointer lock, gamepad, the deploy workflow, a base M1.
- Sound and fun can only be judged by a person.

## 04:05 Independent visual review, round 1

An agent that did not build the scene scored 48 pictures (12 viewpoints and 12 random corners, day and dusk). Average **3.06 of 5**.

| Set | Light | Materials | Detail | Vegetation | Composition |
| --- | --- | --- | --- | --- | --- |
| Day, viewpoints | 3.50 | 3.08 | 2.83 | 3.17 | 3.50 |
| Day, random corners | 2.92 | 2.83 | 2.75 | 3.25 | 3.33 |
| Dusk, viewpoints | 3.75 | 3.08 | 3.08 | 2.92 | 3.67 |
| Dusk, random corners | 2.58 | 2.75 | 2.58 | 2.58 | 3.08 |

Costliest flaws: empty paving, flat shade by day, dark bare strips between houses and kerbs, lamps and windows that do not light their surroundings, blank facades, lifeless glass, uniform plants, smeared rock banks, stiff people, rings that clutter the sky.

Plan: streets, plants, light and rock (me), facades and glass (agent). Then round 2 with the same corners.

## 05:20 After review round 1

- The five puzzle sites are real places now (`src/world/sites/`). `scripts/play.ts` passes all 14 checks at 05:10, but it moves the player between the goals. Solar and garden were not solved with real keys from start to end.
- Paving has waves, mosaic ribbons, open hexagons with grass and fallen petals (`src/rendering/paving.ts`). Trams run through lawn (`src/world/life/greens.ts`), rails and their stone beds are exact geometry.
- Steps: own step logic in `src/player/physics.ts` instead of the one from Rapier. 2160 of 2160 attempts pass, 0 of 300 roofs trap the player.
- Residents turn and cheer when a place wakes up. Faces, hair and skin reworked.
- Houses have murals, pipes, lamps, shutters and furnished rooms, glass reflects the sky (`src/world/architecture/`). Vines stay off murals.
- Trees change detail one by one, without a dotted transition.

Measured at 05:16 on the M1 Max without other work, development server:

| Setting | Result |
| --- | --- |
| High, 2560 x 1440, normal game, 36 s of walking | 60 fps after the first 8 s, 2 late frames in all |
| High, 2560 x 1440, GPU per view | start 13.2, centre 15.5, canal 14.5, market 15.2, terraces 13.8, above 13.3 ms. **Three of six are over the budget of 14 ms** |
| Medium, 1920 x 1080 | 9.3 to 12.1 ms GPU, 85 to 109 fps without a limit |
| Low, 1920 x 1080 | 7.1 to 8.1 ms GPU, 123 to 139 fps without a limit |

A base M1 has about a quarter of the GPU cores. Medium will probably not reach 60 fps there without the resolution guard. Not tested.

## 05:25 Independent visual review, round 2

A new agent, same places, same brief, no knowledge of round 1. Average **3.20 of 5** (3.06 in round 1). The goal of 4 is not reached. Pictures: `.screenshots/round2/`.

| Set | Light | Materials | Detail | Vegetation | Composition |
| --- | --- | --- | --- | --- | --- |
| Day, viewpoints | 3.58 | 2.92 | 3.08 | 3.08 | 3.25 |
| Day, random corners | 3.33 | 3.17 | 3.25 | 3.33 | 3.50 |
| Dusk, viewpoints | 3.25 | 3.00 | 3.17 | 3.00 | 3.50 |
| Dusk, random corners | 2.92 | 3.17 | 3.17 | 2.92 | 3.50 |

Random corners improved most, fixed viewpoints hardly at all. Costliest flaws: bare paving, lamps that light little at dusk, flat green ground under thin grass, wave bands that look like wrong shadows, vine curtains that repeat, solid tree crowns, towers in one blue-grey, flat shade by day, stretched stone on slopes, viewpoints with something in the way.

Split until 06:45: plants (agent), towers (agent), ground, lamps, shade and bugs (me).

## 06:05 After review round 2

- Dusk: brighter lamps closer together, light from shop windows on the paving, threads of light in all streets (`lamp-light.ts`, `paving.ts`, `street/lamps.ts`). Overlapping light saturates softly.
- Day: whiter and fewer clouds, less light in the shade, sunlight that comes back from the towers of the centre in patches.
- Ground: coloured waves of small stones, wheel tracks and green joints in cobbled streets, dry leaves at the kerb. Its noise comes from a map now (`noise-map.ts`) instead of about 17 computed values per pixel. The gain is not measured yet, because agents use the GPU.
- Reward for a whole district: a flower of light opens over the square and stays (`blossom-sign.ts`), residents cheer.
- Fixed: gap between canal walls and paving, legs through long skirts, a tram stop that vanished from the wetlands when lamps moved.
- The rooftop garden was played with real keys in the browser: stairs, bridge and all six roofs in 26 s, including two climbs of 2.5 and 3.1 m.

## 06:35 Fewer triangles, better squares, towers

- Triangles per frame in `canal` fell from about 10.8 to 5.8 million. The worker sorts each block into cells of 32 m that every pass can skip (`split.ts`). The far shadow cascade gets the blocks around the player in the next coarser level, and no people, vehicles or flowers (`layers.ts`). Large flowers and trellis rungs are drawn up to 220 and 240 m only (`near-instances.ts`).
- Squares: mosaic borders instead of blank slabs, floors without holes behind streets that end there, grass on their lawns.
- Bridges carry real plants. The slabs along the canals sink into the paving. Feet of masts reach into sloped ground. The distant sea fades into the sky.
- Mirrors of the solar array are made of golden hexagons. Before, they showed a flat brown half.
- Skyscrapers have five finishes (pearl, timber, terracotta, bronze, planted), lit floors and vertical blocks at dusk (tower agent).
- Checks at 06:27 and 06:33: 198 of 198 tests, `scripts/play.ts` all 14 checks, the opening bot reaches the top of the first tower after 55 s. The solar array was solved with real keys in 21 s.
- The page was broken from 05:58:10 to 05:59:38 while an agent tried a shader. Nothing of that was committed.

## 07:10 Visual review round 3 and what followed

An independent agent scored the 48 pictures again (taken 06:41 to 06:44, 1 to 5): 3.22 on average, after 3.20 in round 2 and 3.06 in round 1. The goal of 4 is not reached after three rounds, so its flaws are logged here.

| Set | Light | Materials | Detail | Vegetation | Composition |
| --- | --- | --- | --- | --- | --- |
| Day, viewpoints | 3.42 | 2.92 | 3.08 | 3.17 | 3.33 |
| Day, random corners | 3.42 | 3.25 | 3.33 | 3.08 | 3.33 |
| Dusk, viewpoints | 3.42 | 3.08 | 3.17 | 3.08 | 3.50 |
| Dusk, random corners | 3.08 | 3.08 | 3.33 | 3.00 | 3.33 |

Changed after the review, not scored again:

- Dusk: pools of warm light with blue between them, more lit rooms that outshine the mirrored sky, a finer thread of light that pulses instead of a white stripe.
- Paving: stone waves without slab joints running through them, the ribbon in cobbled streets lies in smooth stone, lawns between rails end in curves.
- More furniture along streets, grass on banks up to about 50 degrees, stronger traces of soil and rain on walls, finer leaves in crowns and shrubs, thicker distant flight rings.
- Bugs: the cut-off ribbon at the canal, the river that left the world through a gorge with 50 m walls. The other reported overlaps (signpost in a bench, wind sculptures) are only perspective, the objects stand 0.4 m or more apart. The seam in `market` at dusk looks like the edge of a tower's shadow, which I did not prove.

Still open from the review: wide empty paving in the foreground of some streets, plain facades from close up, lawns of one height, shop interiors that look flat, weak contact shadows below small things.

Measured without agents at 06:41 (normal game, High, 1440p): 60.0 fps, no late frame. GPU at 06:59 per view: start 11.6, centre 14.9, canal 13.4, market 14.0, terraces 11.9, above 12.3 ms. Only `centre` is over the budget of 14 ms.

Played after the changes to the streets (07:01 to 07:03): `scripts/play.ts` all 14 checks, the opening bot reaches the top of the first tower after 56 s, two crossings of the city without a frame over 33 ms (99th percentile 16.8 ms, 655 MB of GPU memory).

## 07:25 Defects in the game logic

A read-only agent looked for dead ends and lost progress. Fixed, each with a test or a run in the browser:

- Rings, sun drops and records were lost when the player left in the air. Pausing saves always now, with the last safe place on the ground. Checked in the browser: leaving in mid-flight and reloading keeps the ring.
- Puzzles that were begun started from zero after a reload. Their state is part of the save now (`puzzles` in `SaveData`). Older saves still load.
- The back of an airship counted as a safe place, so falling into the river put the player back into empty air.
- The garden objective and the compass pointed back to the site after the second blossom. They lead to the next blossom now.
- A gamepad could open the pause menu and the map but not leave them (`src/ui/gamepad-menu.ts`). Tested with a simulated gamepad only.
- Walking along a wall pulled the player up every trellis. Climbing needs a look towards the wall now.

Also since 07:10: distant meadows have tufts and drifts of clover, shops glow more in the evening. The finale at 1440p takes 14.7 ms of GPU time. The production build is playable after 7.5 s with an empty cache, loads 2.25 MB and contacts no other address.

## 07:36 Final verification

- `pnpm check` passes with 201 tests. `scripts/play.ts`, `scripts/cross.ts`, the opening with real keys, the production build and the pictures of title, map, pause menu and finale show no problem.
- The GPU times rose by 2 to 3 ms after 07:28. Compared in turns with a build from 07:11, both versions vary in the same range, so it is the state of the Mac and not the code.
- Main pass: 455 draw calls in `canal`, 452 in `start`.
- The report for 08:00 is in `REPORT.md`. Nothing new was started after 07:30.

## 18:40 to 19:25 First part of the backlog

Fixed and built in one hour while a player used the same Mac, so no frame times were measured. `BACKLOG.md` lists what is done and what is left.

- Loudness of an offline render at the normal setting (LUFS, about): asleep -30.5 before and -22.5 now, awake street -21.6 and -14.0, a restored site -18.6 and -13.0. The highest peak is -2.4 dB, nothing clips.
- Quay walls had collision only on top. They reach down to the bed now, so that swimmers meet the wall they see.
- Trunks come from the finished chunks, because placing the plants again on the main thread takes 10 ms per chunk.
- Talks with residents take their hints from the compass, so distance and direction are true.
- Warm air pulls with at most 2.4 m/s sideways. The pull is measured from the strength of the air 4 m to each side.
- The bicycle takes the slope from the way of the player, because the height map doesn't know bridges. Streets rise and fall by up to 19 %.
- `scripts/play.ts` passes all 14 checks. One test for speed (`furniture.test.ts`) failed once while the browser and the tests ran together, and passed alone.

## 28 December, 02:00 Second night

Until 08:00, free choice of what makes the game better. Same rules as in the first night (`prompt.md`): local commits only, nothing to the internet, from 07:30 nothing new. The Mac was on battery (51 %) at the start.

Agents until about 04:00: residents (`life/figure`, `people`), houses (`world/architecture`), street furniture and site machines (`world/street`, `world/sites`), trams with stations and boarding (`life/tram`, `movers`). The brief for all of them is in the scratchpad (`night2/brief.md`).

The lead, in this order: slopes of streets, M and Escape close the map, answers of the wind turbine, starting over without a reload, riddles that need thinking, tutorial with bicycle and glider as rewards, the own way on the map, slow first start, frame times. After that a review of the pictures by an independent agent, birds nearby, a light story.

## 28 December, 02:00 to 06:30 What the second night built

`BACKLOG.md` lists the result under "Done on 28 December 2026". Decisions and lessons that the code doesn't show:

- **Riddles.** Each site has a mechanism of its own that needs a plan. Shortest solutions: wind 6 turns, water 7 pours, tram 16 pulls, cistern 10 touches. After many tries the objective gives hints that get clearer, up to the full order in the cistern.
- **Riddles were tested by agents that saw only the screen.** The first one could solve all three it got, but found the cistern unfair: a stone had one more lit part than gold rings, so counted by the rings there was no solution. Unit tests had not found that, because the logic was right and only the picture was wrong.
- **The cistern is a world of its own** (`src/rendering/cistern/`), 45 m below the city, built when the player comes within 60 m of the lift. The city is not drawn while the player is down there.
- **Goals come from one sequence of random numbers.** Each change of streets, water or furniture can move all seeds and flowers. Saves keep places instead of numbers, and `src/gameplay/moved.ts` maps them to the nearest new place. New residents and drops are added last with their own random numbers.
- **Volumes for planning and for collision differ on purpose.** `sailVolumes` are only for the player, because lifts, rings and drops are planned from `towerVolumes`.
- **Black areas on the ground** came from `normalize()` of a zero vector on level ground: NaN spreads through a mix even with weight 0. They depended on the view, so they seemed to come and go.
- **Clouds** are baked in a worker from thousands of balls into one strip of 4096 x 640, lit for the sun of the hour. Real volumes would have cost too much on High.
- **Postcards** compare size in the picture, free view, time of day and height. The motif is judged again at the moment of the click.
- `scripts/lessons.ts` plays the lessons like a new player, `scripts/ride.ts` rides trams and airships, `scripts/play.ts` has 18 checks now.

## 28 December, 06:30 to 07:20 Last fixes and measurements

- A second tester solved the tram and the cistern from the screen. After its report: arrows from the levers to their tracks, prompts with the room of a siding, a lamp for each wagon in its place, "gold bands" instead of "rings", and a message when a stone goes dark.
- **The ground shader is the most sensitive place.** Sand, river beds and rock were computed for each pixel of ground in the whole city and had cost 6 to 7 fps in the centre. They are in branches now. Several results leave such a branch as the columns of one matrix, because a TSL function returns only one value.
- To find what costs time, builds of several commits were measured in turns (`git archive` into a temporary folder). Single measurements differ by up to 5 fps, so one run proves nothing.
- **Tests with a time limit** run on GitHub before each deploy, on a slower machine. `taskpolicy -b` runs them on the efficiency cores, which are about six times slower, and shows limits that are too tight.

## 29 December, 02:20 Third night

Until 09:00, same rules as before. `BACKLOG.md` lists the result under "Done on 29 December 2026". Every finished piece is a commit of its own, so `main` can be pushed at any time. Decisions and lessons that the code doesn't show:

- **Commits while agents share the folder.** Only chosen lines are staged. The staged state is exported into a folder of its own, where types, lint, format and all tests run, and for larger pieces also `play.ts`, `ride.ts` and `lessons.ts` from a second server.
- **One queue for heavy work.** Five workers on one Mac had filled 8 GB of swap. Since then at most two browsers and one heavy job for the processor run at once, and everybody waits for a turn. Everything got faster.
- **First start.** three.js writes the whole lighting into the shaders of the prepass and compiles them one after another in the first frame. `shape-only.ts` leaves it out (120,000 characters became 2,000), `Pipeline.compile` compiles both passes in parallel, and `compileRest` prepares what is hidden or outside of the view. To test it, a script changes a number in every shader, so that no cache knows them: 82 s until playable became 24 s on the busy Mac, and the worst frame of a tour through the city 81 ms instead of 1,700 ms.
- **The occlusion node** of three.js sets itself up again for every material that reads it. `setUpOnce` stops that.
- **Skills never decide whether something is possible.** All 20 cost more crystals than the city gives, so there is a real choice, and pruning is free.
- **The voices** can't be judged by a machine. A spectrogram shows vowels and consonants like those of speech, but nobody has listened to them.
- **Trams** brake for whoever is close to the rails, and somebody at the edge of a platform had counted as well. Whoever stands higher than the rails now only counts within 0.3 m.
- **The wing** stalled for whoever looked straight ahead (3.6 m/s and falling). It now keeps about 9.5 m/s unless the player looks up.
- The work ended at 06:40 because the usage limit was nearly reached.

## 30 December, 23:10 New Year's Eve shift

The game counts as complete: no new mechanics and no new riddles. Order of work: lifts, thanks at the end, bugs and collisions, more buildings to go inside. Decisions and lessons that the code doesn't show:

- **Rooms are planned from the design of their house.** Windows, door and floor come from the front that already existed, so no house had to change on the outside. One function furnishes each kind, and the same plan serves the picture, the collision, the residents and the sounds.
- **Room light is baked per vertex** into the mesh of the block, with an occlusion value that tells the shader it is indoors. Real lights would have cost a pass for each house.
- **Hosts are only people to talk to.** There is nothing to collect or to solve in the houses, on purpose.
- **Collision and picture take gaps in bridge railings from one plan** (`gaps` in `planBridges`). Before, the picture showed a railing where the player could walk through.
- **Back sides are measured without a browser** (`tests/soup.ts`): thousands of looks from places where eyes can be, and each one that meets a back side first counts. Pictures had found only the big ones.
- **Changes that move street furniture move seeds and flowers.** Things that may not stand in front of a door are therefore left out at the very end of the plan.
- **Ceilings needed their own light.** The light from below is that of the dark ground outside, so white ceilings turned brown. `bake.ts` gives surfaces that look down more light and takes the brown out.
- **Moving a flower is safe, moving the first one isn't.** Saves find the nearest place, but the lessons and their tests expect the first seed right ahead of the start.
- **Meshes have to say that they are gone.** `geometry.dispose()` is not enough with the WebGPU renderer of three.js 0.188: it keeps an object for each mesh, with all arrays, until the mesh or its material sends `dispose`. Materials are shared here, so `release` in `city.ts` sends it for the mesh. The counter for graphics memory in the debug panel doesn't show such a leak. `performance.memory` and the backing storage in the heap usage of the browser do.
- **After that fix:** twelve minutes of cycling and gliding all over the city stayed between 480 and 670 MB, with 16.6 ms for the median frame. No shader is compiled a second time, because other parts of the city always keep each one in use.
- **Testers who play for an hour find what tests don't:** the leak, the evening that fell after the finale, and a wish that covered the task of a riddle.
- **Agents:** ten at once burned the usage quota too fast and waited for each other most of the time. At most five, and the queue for the graphics card serves whoever came first.
