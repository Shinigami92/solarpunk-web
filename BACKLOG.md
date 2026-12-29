# Backlog

Feedback from four players of the live game on 27 and 28 December 2026, sorted by priority. What is done stands at the end.

## Next: bugs and quick improvements

- **The sidings of the tram riddle look longer than they are.** "Something at the tram riddle feels broken. It is not clear why only one park lane can hold more than one." The rule and the picture contradict each other: a wagon is 2.6 m long, but when a short siding is "full", 3.9 m of rail are still free in front of the wagon. Even the full long siding has 3.6 m left. The exit track is right, its last wagon stands close to the turntable. So shorten the others in `YARD` (`src/world/sites/routes.ts`) in the same way: `last` about 6.7, 3.95 and 3.95, `end` about 8.4, 5.65 and 5.65. Then one wagon fills a short siding, and everybody sees why. A painted outline for each place would make it even clearer.
- **The wind riddle needs too many tries.** "I need too many tries to get the energy park wind wheel riddle (could not solve it yet)." Six pulls are enough, but a winch only turns forwards, so one pull too many costs seven more or a new start with the lever at the mast. The first hint comes after 14 pulls, the second after 30, and the second one asks for a calculation. The lever at the mast also sets the count of pulls back to 0 (`WindRings.reset`), so whoever starts over often never sees a hint. That is a bug. Ideas: winches that also turn back, a number or marks on each dial for the steps that a ring still needs, the hint key for this riddle too, and a last hint that says how often to pull which winch.
- **Escape should also leave the pause menu.** "When pressing ESC and I'm in the menu, I would like to press ESC again to leave it." The map already works like that (`src/ui/App.vue`). Browsers may refuse to catch the mouse again right after Escape, so check that looking around works at once, or say that a click is needed.
- **The plan in the light gardens takes too much of the view.** "The card on the right takes too much space of the view." It is up to 19 rem or 30 % of the window wide and stands in the middle of the right side (`.plan` in `src/ui/style.css`). Ideas: smaller and in a corner, more transparent, or a key that folds it away.
- **Skills are easy to overlook.** "I nearly overlooked them that I can invest points into them." They are only a section of the pause menu, below the buttons, and only appear there after the first crystal. The only other signs are a short message, a small number in the corner, and from two crystals on a text in the objective. Ideas: a key and a screen of their own like the map, a clear moment when the first crystal arrives, and a sign that stays as long as crystals can be spent.
- **Something always moves while the game loads.** "Something should always be animated to indicate that the site did not freeze, e.g. the flower could rotate." The indicator (`src/ui/LoadingScreen.vue`) only changes when a step of the loading is done. Use a CSS animation of `transform` or `opacity`, because those keep running while the main thread builds the city. Keep it calm for people who prefer reduced motion. It also helps with the slow first start.
- **H for a hint in the light gardens.** "A hint could be shown with hotkey H instead of Q." H hides the interface everywhere at the moment, also in photo mode. Either H only means "hint" while the player is in a riddle, or hiding the interface gets another key. Prompts, list of controls and README have to follow. The other riddles could use the same key.
- **Slow first start.** One of four loads of the live game with an empty cache took 47 s until playable, the others 10 to 12 s. The cause is unknown. Found by a measurement on 27 December 2026, not by playing.
- **More reserve for 60 fps.** At 2560 x 1440 on High the busiest views reach 60 to 65 fps without a limit on an M1 Max, about 10 % less than the version of 27 December. The ground shader, plants and the number of draw calls (up to 1455) are the first places to look at. Graphics memory grew to about 1 GB.
- **Rest of the back sides.** Street furniture is covered by a test. The machines of the five sites still have some thin parts without a back side (0.5 to 4 % of the views). Stone flowers, lifts, trams and glider have their own materials and were not checked.

## Then: more to do and a livelier city

- **A real skill tree.** "The skills feel very simple", "this is not a skill tree". They are three rows of three (`src/gameplay/skills.ts`), mostly plain bonuses such as "faster" or "higher". There is no real choice either: all nine together cost 12 crystals, and the gardens give exactly 12. Needed: a tree that branches and joins, drawn as a living plant that grows with each choice, more to buy than crystals to spend, and skills that change how one plays instead of numbers, such as a new move with the glider, planting from afar, calling a drone or an updraft. More sources of crystals than the light gardens would help too. Nothing in the city should need a skill, so that nobody can choose wrong.
- **Rest of the models with more detail.** Residents, houses up to the first floor, street furniture, shops, trams, stations, trees, flowers and the five sites were rebuilt in the second night. Still plain when seen closely: bark below 1 m, bicycles and boats, skyscrapers above their base, and the middle of large sky gardens. More variety between copies matters more now than more triangles, because some views draw more than 6 million of them.
- **Rest of the new ways across the water.** Residents cross six of the nine now. The island and the stepping pads are still only for the player. The hanging bridge and the island draw more triangles than planned.
- **Rest of the talks with residents.** They give hints, talk about their own quarter and about what they sell. Missing: a voice or sound, lines for children, and small wishes that the player can fulfil.
- **Rest of the guidance in the world.** Signposts point to sites and districts now. Still open: names on streets and districts, symbols, and light in the golden thread of the paving that runs towards the next goal.
- **Rest of the quick travel.** The map takes the player to every restored site and every stone flower that blooms. Squares, lifts and sky gardens can't be chosen yet. Think about what is left for the tram stops, which only offer the districts.
- **Rest of the swimming.** Diving works, with fish, weeds and sun drops on the bed. Missing: something to discover below the sea in front of the beach.
- **Rest of the graphics settings.** "Custom" offers resolution, shadows, textures, grass, plants, residents and light effects, and the frame rate can be shown. Missing: a limit for the frame rate, and shadows, textures, residents and effects that change without a reload.
- **Small faults that are left.** A loose twig hangs beside the willow near (-180, 110). The paving ends in a pointed tip at (-216, 66). The furniture of the sky gardens has no collision. At the tram stop a wagon can hide the big board from the first lever.
- **Turbines with a task of their own.** The wind site wakes the turbines on the hills one after another now, and the message says why. Each of them could get its own short task instead, if all of them can be reached.

## Later: large items that need a plan

- **More of the story.** Thirteen letters from Juna, the last gardener, tell why the city fell asleep, one after each big step. They are only text. Voices, places that belong to the letters, and an end at the space elevator are missing.
- **Buildings to go inside.** All buildings are solid. The rooms behind the windows are only painted by the shader, and even the lobbies of the skyscrapers are closed. Start with a few places that are worth a visit, for example a tower lobby with its lift, a library, a greenhouse or market hall and a café, each with something to find. Real interiors need their own geometry, light, collision and sound, so this is a large item.
- **More below the ground.** The old cistern below the water channel is the first hall under the city, with a lift and a riddle of its own. It is a world of its own (`src/rendering/cistern/`), so more halls can follow the same way: tunnels with roots, an underground garden, or a metro.
- **Travel to the space elevator.** "You want to go to the spaceport, but at the water you get reset." It draws players to the shore, but it stands 3.3 km outside the world and is only scenery (`src/rendering/elevator.ts`). Make it a destination, for example by ferry, airship or a sea bridge, with a harbour to explore and a ride up with a view of the whole city. It would be a strong goal after the finale. Until then the shore should say why the way ends here.
- **Rest of the beach.** The south has sand, surf, dunes, parasols, boats, a fire, strollers, gulls and a city of sand now. Missing: a wooden walk, shells to collect, and something to do with the rowing boats.
- **Play on a phone.** "Can the game also be played on phone?" Not yet: there are no touch controls, only mouse, keyboard and gamepad. It needs a stick for walking, a drag to look around, buttons for jump, use, sense and map, menus and HUD for small screens, and landscape format. It also has to be tested on real phones, because even the Low preset, which draws at most 1280 x 720 pixels, takes 7 to 9 ms per frame on an M1 Max, and the game used 520 to 655 MB of graphics memory on High. A "Phone" preset will be necessary. Starting also calls `requestPointerLock` without checking that it exists (`src/player/input.ts`), so the game may already fail there.

## Done on 28 December 2026

Built in the second night. Tests, scripts and pictures have checked these points, but nobody has played them yet.

Riddles and goals:

- The five sites need thinking now. Mirrors of the solar array turn each other, the wind turbine has three rings of sails and winches that turn two of them, the water channel shares water between three basins, and the tram stop needs four wagons in the right order, with a turntable and three sidings.
- An old cistern below the water channel: a lift, a hall with columns, mosaics and mirror water, and six singing stones that have to ring at once.
- Photo mode (P) with lenses, light and saving. It recognises 15 motifs, and each new postcard brings a seed.
- Messenger drones at street corners lead the player to a hidden seed.
- Diving, with schools of fish, water weeds and sun drops on the bed of river, canals and sea.
- One golden goal shows the next step, and the finale is seen from the air.

Places:

- A sky port north of the towers. An airship lands there about every minute and carries the player on a round over the whole city.
- A beach in the south with surf, dunes, parasols, boats, a fire, strollers and a city of sand.
- Nine more ways across river and canals: six footbridges, two rows of stepping pads and an island. Residents cross the bridges and stop at the railings.
- A full market square with sellers and customers at stalls of five trades, shops with their own wares, and a clear fountain.
- Garden site, light gardens, sky gardens and the turbines on the hills in more detail.
- River banks of layered rock with moss and plants on their ledges, and lawns with high grass, mown paths, shrubs, young trees and stones.

Look and sound:

- Houses with doors, signs, shutters and roofs in detail nearby. Trees with roots and bark, real flower heads, and reeds at the quays.
- Heaped clouds around the horizon, a golden sky around the sun, an earlier evening with strong light, sunbeams that start at the eye, and water that mirrors its banks.
- Butterflies over awake flowers and ducks with their young on the water.
- Steps on sand, rolling wagons, gulls over the surf, and a dull, bubbling sound below water.
- Warm pools of light below the lamps in the evening.
- Rings around swimmers, and clearer water close by.
- Larger text on large screens, and menus that fit small windows.

Everything else:

- Two testers played the lessons, the five sites and the riddles from the screen only, and their findings are fixed: wheels are chosen by the view, small gauges stand at the valves, gates light up on the dials, stones have as many rings as touches they last, and postcards need a free view of the motif.
- The sails on the roofs of two kinds of skyscrapers are solid, and a lift that ends in front of a wall turns the view gently to the open side.
- M and Escape close the map.
- The wind turbine answers every turn with sound, light and a message that says how far it still has to go.
- "Start over" resets the city within half a second, without loading the page again.
- Streets and bridges are never steeper than about 10 %, and the land follows them.
- 36 riddles of light in three gardens. The first four in each garden give a crystal, the other eight are for people who want more. Q asks for help after some thinking. First feedback after the gardens of mirrors and colours: "by FAR more fun now", "nice and well done".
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
