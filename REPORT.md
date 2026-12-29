# Report of the third night, 29 December 2026

The city got a journey to the space elevator, a second hall below the ground, summer showers and a real skill tree, and it starts much faster. Work ended at 06:40, when the usage limit was nearly reached. Everything is committed on `main`, nothing is pushed.

## Try this first

1. **The space elevator:** once the whole city is awake, a train leaves from the pier at the beach.
2. **The living roots:** after the rooftop garden, step onto the round plate in the hall of the Solar Lily.
3. **K for the skill tree**, with eleven new moves.
4. **A click on the map** sets your own mark, and Q shows the way to it.
5. **A shower** comes by itself after about eight minutes.

`BACKLOG.md` has the full list under "Done on 29 December 2026".

## Measured on the M1 Max

|                                              | Before  | After   |
| -------------------------------------------- | ------- | ------- |
| Playable after an empty cache, on a busy Mac | 82 s    | 24 s    |
| Centre, 2560 x 1440 on High                  | 16.2 ms | 13.4 ms |
| Avenue                                       | 18.7 ms | 15.0 ms |
| Canal                                        | 15.2 ms | 12.2 ms |

These were taken before the journey, the showers and the root hall were added. Rain costs up to 3.6 ms more. From the pier towards the city it was 31 fps while other work was running.

## Not checked

- Nobody has listened to the voices, the rain or the root hall.
- The gamepad was only simulated.
- Levels 6 and 7 of the root hall were solved by tests, but not walked in the browser.
- A review of the new parts for bugs was stopped before it had a result.
- The final state has no new frame times and no start time of the production build.
