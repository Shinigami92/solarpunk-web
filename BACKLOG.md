# Backlog

Feedback from four players of the live game between 27 and 30 December 2026, sorted by priority. What is done stands at the end.

The game feels complete since 30 December 2026: no new mechanics and no new riddles. What follows makes the existing city better.

## Next: buildings, bugs and collisions

- **Rest of the open houses.** 49 houses with 22 kinds of rooms and the halls of three skyscrapers can be entered, see below. All others are solid, and their rooms are only painted by the shader. A new room is one file in `src/world/rooms/kinds/` and one line in `src/world/rooms/houses.ts`. Upper floors stay closed, except in the library. The energy quarter has only a few, because hardly any house there stands on flat ground.
- **Listening to the new sounds.** Every kind of room has its own quiet sounds and its own echo. They are measured, but nobody has listened to them.
- **Known gaps in the collision.** Hanging planters, handles of carts and some thin things that stick out let the player through. Guests in the houses do as well, because they come and go.
- **Two large bare floors.** The sail loft and one of the indoor farms have room for more things.

## Then: a livelier city

- **Rest of the models with more detail.** Residents, houses, street furniture, shops, trams, stations, trees, flowers, sites, bicycles, boats, skyscrapers and sky gardens were rebuilt. Still plain when seen closely: bark below 1 m. More variety between copies matters more now than more triangles.
- **Rest of the new ways across the water.** Residents cross six of the nine now. The island and the stepping pads are still only for the player. The hanging bridge and the island draw more triangles than planned.
- **Rest of the talks with residents.** They give hints, talk about their quarter and what they sell, have wishes and a voice. Missing: lines for children, and voices for the letters of Juna.
- **Rest of the guidance in the world.** Signposts point to sites and districts and carry the names of their streets, and light on the ground runs to the next goal. Still open: symbols, and names at the borders of districts.
- **Rest of the quick travel.** The map takes the player to every restored site and every stone flower that blooms. Squares, lifts, sky gardens and open houses can't be chosen yet.
- **Rest of the graphics settings.** "Custom" offers resolution, shadows, textures, grass, plants, residents and light effects, and the frame rate can be shown. A limit of 60 or 30 pictures a second saves battery. Missing: shadows, textures, residents and effects that change without a reload.

## Later: large items that need a plan

- **More of the story.** Thirteen letters from Juna, the last gardener, tell why the city fell asleep, one after each big step. They are only text. The journey to the space elevator is the end of it now. Voices and places that belong to the letters are missing.
- **Rest of the beach.** The south has sand, surf, dunes, parasols, boats, a fire, strollers, gulls and a city of sand now. Missing: a wooden walk.
- **Play on a phone.** "Can the game also be played on phone?" Not yet: there are no touch controls, only mouse, keyboard and gamepad. It needs a stick for walking, a drag to look around, buttons for jump, use, sense and map, menus and HUD for small screens, and landscape format. It also has to be tested on real phones, because even the Low preset, which draws at most 1280 x 720 pixels, takes 7 to 9 ms per frame on an M1 Max, and the game used 520 to 655 MB of graphics memory on High. A "Phone" preset will be necessary. Starting also calls `requestPointerLock` without checking that it exists (`src/player/input.ts`), so the game may already fail there.

## Done on 1 January 2027

- The sound was far too loud. Volume and music start at 40 %, which sounds like 10 % and 20 % did before, and 100 % is as loud as it was. Saved sliders are converted, and whoever never touched them gets the new start values. The menu shows both in percent, in steps of 1 %.

## Done on 30 and 31 December 2026

Tests, scripts and pictures have checked these points, but nobody has played them yet.

- 49 houses to go inside, all over the city: cafés, bakeries, potteries, repair workshops, instrument makers, a library with a gallery, a seed house, the study of a naturalist, homes, schools, shared kitchens, herb rooms, bath houses, puppet theatres, sail lofts, indoor farms, star rooms, glass workshops, swap shops, print shops, radio stations and toy makers. Each has furniture of its own, a host with a name who tells other things after the quarter has woken up, a sign over the door, and its name on the map.
- Three skyscrapers with an open hall, where the lift waits inside.
- Rooms sound like rooms: steps on the floor, a small echo, and the music and the street behind the walls.
- After the last flower, the game says thanks for playing, and that the city stays open or can start over in the menu.
- The glass lifts and the space elevator no longer shake.
- Four footpaths lead straight to the places on the hills.
- Columns, posts, railings and planters of the skyscrapers are solid, and so are mirrors, levers and winches. Two places where players got stuck for good have a way out.
- Railings of bridges are open where another street meets them.
- Hundreds of missing back sides and flickering surfaces on crossings, trams, boats, bicycles, stations and sites.
- Residents walk around the bells, and starting over leaves nothing of the old game behind.
- Water in pools and basins moves, water in the baths falls, and there is steam over warm pools and pots.
- **The game no longer loses memory.** Each part of the city that was exchanged for a finer or coarser one stayed in memory for good, about 0.8 GB for each kilometre. After a long walk the picture froze. Two rounds through the city need 0.5 GB now instead of 3.2 GB.
- Two complete games by testers who saw only the screen, one up to the garden in the sky, and one through the 32 newest houses. What they found is fixed: evening falls while the camera of the finale flies, wooden decks close the gaps between the roofs of the great vine, riddles keep their task on the screen while a neighbour has a wish, the map shows the way to the pier after the finale, and no lawn shows between the slabs of the plazas.
- The rings around the skybridges are solid, and so are the hosts in their houses. Cyclists keep away from the open doors of the trams.
- An earlier hour of play by a tester: whoever lands too early in the lessons reads how to get back up, the marker stays clear of the counters, the winding stairs have solid railings, no lamp stands in a stone flower, and the map counts flowers instead of showing a misleading percentage.

## Done on 29 December 2026

Built in the third night. Tests, scripts and pictures have checked these points, but nobody has played them yet.

- The sidings of the tram riddle are as long as what fits on them, with a painted outline for each wagon.
- The winches of the wind riddle turn both ways, and hints come sooner and in smaller steps.
- H shows a hint in every riddle. The plan in the light gardens is smaller and folds away. Escape leaves the menu.
- The flower on the loading screen always turns, and the bar follows the work.
- A real skill tree on a screen of its own (K): 20 skills that branch and join, eleven of them new moves such as the falcon dive, the vine rope, lily steps and the flower catapult. There are more skills than crystals, and pruning is free.
- Neighbours with names and small wishes, from hide and seek to a race against a drone.
- Residents have voices, made live from the text and in the key of the music.
- The foot of the Solar Lily is open, with the city as a model that wakes together with the real one.
- Light on the ground leads to the next goal. Q asks for it.
- Finer bicycles and boats, skyscrapers with real storeys, and sky gardens with ponds, tea houses, orchards, observatories and wind sculptures.
- A faster first start. With an empty cache, the game compiled about 230 shaders one after another, and stopped for up to two seconds whenever something new came into view. Now the start takes about a third of the time, and the rest compiles while the start screen is read.
- About 17 % shorter frames at 2560 x 1440 on High in the centre (16.2 to 13.4 ms), with about 130 MB less graphics memory.
- 112 streets, squares and ways along the water have names. They stand on plates at the signposts, in the colour of the district, and on the map after zooming in.
- Far sense and Bird's eyes show seeds as far as they promise.
- The space elevator is a destination: a pier, a train across the sea, an island, a climber with a view of the whole city, and a garden in the sky with a stone flower.
- A second hall below the city: living roots under the Solar Lily, with eight levels of a riddle about ways that can be used only once.
- Summer showers with wet streets, puddles, the sound of rain and a rainbow at the end.
- Players can set their own mark on the map, a pink flag that the light on the ground leads to.
- Houses wake up together with their block: windows light up and colours return.
- Trams stop at the platform even when somebody waits at its edge, and say so when somebody stands on the rails.
- The wing holds its height better for whoever looks straight ahead.
- After an hour of play by a tester who saw only the screen: sites and light gardens have names on the map, the goal moves on from the light rings, the compass starts with two sites, levers behind the back don't answer, pressing Space twice no longer folds the wing, and the skill screen says that crystals don't pay for everything.
- The bicycle no longer sinks into walls, and bells, soup and letters give more time.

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
