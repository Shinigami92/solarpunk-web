# Gameplay loop

The two top priorities of this project are stunning visuals and a loop that is fun. When something has to give, features go before either of them.

**Promise:** the city sleeps, and everything you do visibly wakes it up. No combat, no fail state, no timers.

## The loop

1. **Spot** something: a seed glowing on a roof, a dull block, a landmark that stands still.
2. **Get there** in a way that is fun by itself: ride, climb, jump, glide.
3. **Wake it:** plant the seed or solve the site. The change is immediate, large and permanent.
4. **See farther:** the bloom reveals the next goals, and new abilities open quicker and more playful routes.

## Moving

| Way     | Feel                                                                                                  | Available                                    |
| ------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| On foot | quick, forgiving: coyote time, jump buffer, climbing over low edges                                   | from the start                               |
| Bicycle | momentum, leaning, fast downhill, can be called at any time                                           | from the start                               |
| Glider  | dive for speed, pull up for height, a gust lifts it from awake ground, warm air above blooming blocks | from the start, updrafts after the wind site |
| Tram    | rest, look, travel between districts                                                                  | after the tram site                          |

## Seeds and blooming

- 60 seeds: about 10 per district. A third is in plain sight, a third needs a rooftop or a glide, a third is hidden behind a small riddle of the place.
- Each block has a dormant planter, the green heart. Planting a seed there makes the block bloom in a wave that runs outwards: plants grow, windows light up, water runs, residents come out, a music layer joins in.
- Each district shows its bloom on the map. In a fully blooming district, the residents cheer, petals rise and a flower of light opens above the square. It stays in the skyline as a sign.
- Never punish: seeds can't be lost, and there are more seeds than needed for the ending.

## Sites

Any order works. Abilities create shortcuts and joy, they never lock the way, so the player can't get stuck.

| Site           | Puzzle                                               | Change in the city                          | Ability                                   |
| -------------- | ---------------------------------------------------- | ------------------------------------------- | ----------------------------------------- |
| Solar array    | turn mirrors until the light chain reaches the tower | solar glass lights up, lamps glow at dusk   | **Sun sense:** a pulse shows seeds nearby |
| Wind turbine   | release the blades and turn the head into the wind   | turbines spin on all hills, airships rise   | **Updrafts** carry the glider             |
| Rooftop garden | guide a growing vine across the roofs to the light   | roofs turn green across the centre          | **Vines** to climb walls at marked places |
| Water channel  | set sluices so that water reaches all basins         | canals flow, fountains and water wheels run | **Water lifts** raise you to the roofs    |
| Tram stop      | connect the overhead line by switching the points    | the tram runs, squares fill with people     | **Tram** travel                           |

**Finale:** when all five sites run, dusk falls and the whole city lights up in a wave that starts at the central tower. Afterwards the player can keep exploring and finish the bloom.

## Checks

- Within the first 60 seconds the player has moved, seen the city and planted a first seed.
- From any place on a main route, at least one goal is visible or shown by the compass.
- A scripted playthrough reaches the finale. It proves that the game can be completed, not that it is fun. That has to be judged by a person, so `REPORT.md` asks for it.
