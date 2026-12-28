# Backlog

Feedback from four players of the live game on 27 December 2026, sorted by priority. What is done stands at the end.

## Next: bugs and quick improvements

- **Slow first start.** One of four loads of the live game with an empty cache took 47 s until playable, the others 10 to 12 s. The cause is unknown. Found by a measurement on 27 December 2026, not by playing.
- **Frame times after the changes of the evening.** Nothing was measured, because a player used the same Mac. Compare with the values in `PROGRESS.md`, above all for solid tree trunks, the writing on signs and the thicker furniture.
- **Rest of the back sides.** Street furniture is covered by a test. The machines of the five sites still have some thin parts without a back side (0.5 to 4 % of the views). Stone flowers, lifts, trams and glider have their own materials and were not checked.

## Then: more to do and a livelier city

- **Models with more detail.** The fourth player finds the models too simplistic, and when asked which ones: all of them. So this is about the look of the whole game and needs several rounds, sorted by how close and how often the player sees something: first residents (smooth doll bodies, simple hands and faces) and everything within 5 m of the way, such as doors, shop windows, benches, lamps and the controls of the sites, then house fronts and roofs, trams, boats and bicycles, then trees, and skyscrapers last. More triangles alone won't fix it: edges with bevels, joints, screws and seams, folds in clothes, wear and dirt, and more variety between copies matter more. Build one street corner to the new level first and compare pictures before and after, then use it as the measure for the rest. Some views already draw more than 7 million triangles, so put small details into textures and normal maps, show real geometry only nearby, and measure the frame time in every round.
- **More ways across the water.** "You only get across the canals by the (few) bridges." There are 18 bridges. The longest stretch without one is about 250 m on the canals and about 800 m on the river. Add small footbridges, stepping stones, a rope ferry or boats to ride, and show the bridges clearly on the map. Swimming works now, so this is about comfort.
- **Rest of the talks with residents.** E lets a resident stop, turn, wave and say a line: a hint to the nearest seed, flower or site, or something of their own. Missing: lines about their own district, a voice or sound, lines for children, and small wishes that the player can fulfil.
- **Something to do with the drones.** "Can I do something with the drones?" Up to 130 delivery drones fly between skyscrapers and roof terraces, but only as decoration. Ideas: call one on a terrace and let it carry the player to its other stop, let it drop a parcel with sun drops, or follow one to a hidden seed. The shader moves them (`createDrones` in `src/rendering/life/sky.ts`), so the game logic would have to calculate their positions as well.
- **A port for the airships.** "Is there a zeppelin airport somewhere?" No: five airships fly endless loops, 88 to 194 m high, and never land (`LOOPS` in `src/world/life/air.ts`). The only way on board is to land on the back of one with the glider. Build a sky port, for example at the top of a skyscraper or on a hill, with a mooring mast, a landing platform and a lift, where airships dock and leave. Let the player board there, stand in the gondola and look out over the city, with further stops at towers. It could belong to the reward of the wind site.
- **Rest of the guidance in the world.** Signposts point to sites and districts now. Still open: names on streets and districts, symbols, and light in the golden thread of the paving that runs towards the next goal.
- **Rest of the quick travel.** The map takes the player to every restored site and every stone flower that blooms. Squares, lifts and sky gardens can't be chosen yet. Think about what is left for the tram stops, which only offer the districts.
- **Rest of the swimming.** The player floats and swims at the surface and climbs out at every bank. Diving, a view and muffled sound under water, and waves around the swimmer are missing.
- **Rest of the graphics settings.** "Custom" offers resolution, shadows, textures, grass, plants, residents and light effects, and the frame rate can be shown. Missing: a limit for the frame rate, and shadows, textures, residents and effects that change without a reload.
- **Turbines with a task of their own.** The wind site wakes the turbines on the hills one after another now, and the message says why. Each of them could get its own short task instead, if all of them can be reached.

## Later: large items that need a plan

- **More of the story.** Twelve letters from Juna, the last gardener, tell why the city fell asleep, one after each big step. They are only text. Voices, places that belong to the letters, and an end at the space elevator are missing.
- **Buildings to go inside.** All buildings are solid. The rooms behind the windows are only painted by the shader, and even the lobbies of the skyscrapers are closed. Start with a few places that are worth a visit, for example a tower lobby with its lift, a library, a greenhouse or market hall and a café, each with something to find. Real interiors need their own geometry, light, collision and sound, so this is a large item.
- **Something below the ground.** "Is there also an underground system?" No, there is nothing below the streets. Ideas that fit the city: a cistern hall below the water gate, tunnels with glowing mushrooms and roots, an underground garden with light shafts, or a metro that connects the districts without a tram track. The ground is one closed height map, in the picture and for collision (`src/player/physics.ts`), so entrances need holes in it, and the rooms need the same work as real interiors. Best planned together with "Buildings to go inside".
- **Travel to the space elevator.** "You want to go to the spaceport, but at the water you get reset." It draws players to the shore, but it stands 3.3 km outside the world and is only scenery (`src/rendering/elevator.ts`). Make it a destination, for example by ferry, airship or a sea bridge, with a harbour to explore and a ride up with a view of the whole city. It would be a strong goal after the finale. Until then the shore should say why the way ends here.
- **A beach at the lake in the south.** "There is no beach area between ocean and land." The meadow runs straight into the water. The waterline lies only 1 to 18 m from the southern edge of the world, partly beyond it, so a beach needs a wider and flatter shore, either by moving the land or the edge of the world (`src/world/plan/terrain.ts`). Add dry and wet sand, foam where waves run out, shells, driftwood, dune grass, a wooden walk, places to sit, boats and gulls, with fitting steps and surf. It would also be a good way into the water, and a good spot to look at the space elevator.
- **Play on a phone.** "Can the game also be played on phone?" Not yet: there are no touch controls, only mouse, keyboard and gamepad. It needs a stick for walking, a drag to look around, buttons for jump, use, sense and map, menus and HUD for small screens, and landscape format. It also has to be tested on real phones, because even the Low preset, which draws at most 1280 x 720 pixels, takes 7 to 9 ms per frame on an M1 Max, and the game used 520 to 655 MB of graphics memory on High. A "Phone" preset will be necessary. Starting also calls `requestPointerLock` without checking that it exists (`src/player/input.ts`), so the game may already fail there.

## Done on 28 December 2026

Built in the second night. Tests, scripts and pictures have checked these points, but nobody has played them yet.

- M and Escape close the map.
- The wind turbine answers every turn with sound, light and a message that says how far it still has to go.
- "Start over" resets the city within half a second, without loading the page again.
- Streets and bridges are never steeper than about 10 %, and the land follows them.
- 36 riddles of light in three gardens. The first four in each garden give a crystal, the other eight are for people who want more. Q asks for help after some thinking.
- Crystals buy skills: nine skills in three rows.
- Thirteen lessons lead a new player through the first minutes, from the first look to diving and climbing with the glider. They can be skipped and repeated in the pause menu.
- Bicycle and glider are rewards of the lessons.
- The map draws the own way: on foot, by bicycle, in the air and in the water.
- Platforms at all 15 tram stops, with roof, bench and line map. The player walks into the tram, stands or sits, and gets off anywhere on the line. Before the line runs, stops and trams explain why.
- Residents with seven kinds of bodies, faces, hands, 17 hairstyles and many clothes, of every age, some with a cane or a wheelchair.
- Small birds on paving and lamps, which fly off when somebody comes close.
- Letters from Juna tell the story of the city.
- The time of day can be chosen in the settings: with the story, a cycle, always day or always evening.
- Old saves keep their progress when places in the city move.

## Done on 27 December 2026

- The glider rises in warm air in every position of the view, and the pale streaks at the wind turbine carry it up from the beginning.
- Warm air draws the glider gently to its middle, shakes it a little, rushes louder and shows the climbed metres.
- All 70 glass lifts end at a place with a way out, and the crowns are solid.
- Tree trunks are solid.
- Missing back sides of furniture, bridges and tower terraces, and a complete bicycle that tilts with the ground.
- The mix is about 8 dB louder at the same setting, with a slider for the music.
- All controls in the pause menu, fullscreen with a button and F, a text size that grows with the window and can be set.
- The compass names the mark in the middle. Sleeping stone flowers send up green light while the player carries seeds. The messages say how many seeds that are, instead of talking about a bag.
- The map zooms with pinch and wheel and moves by dragging. A pinch doesn't zoom the page any more.
- Clouds are slower and move with the wind and with their shadows.
- Travel to any blooming stone flower and any restored site from the map.
- Signposts point to real places, with name and distance.
- Swimming, with a way out at every bank.
- Residents answer when the player says hello with E.
- Custom graphics settings and a display of the frame rate.
- The wind site wakes the turbines on the hills one after another.

## Worked well, keep it

- The riddle together with the music was a nice surprise. The mirrors were the favourite.
- Collectibles explain the ladders without a word: they lead the player up the trellises. Use the same idea to teach other things, such as climbing with the glider.
- Flying through the trails of rings feels good. Keep the speed, the push of each ring and the distances between them when the glider changes.
- The second player called the game beautiful, a great idea and very life-affirming, with nice music, and had real fun. The mini games are "really nice", with the solar array as the example, and the glider physics are "super cool".
