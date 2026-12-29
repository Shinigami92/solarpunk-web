/** Tunable values for the whole game. Units are metres, seconds and radians unless noted. */
export const CONFIG = {
  loop: {
    /** Fixed physics step. */
    step: 1 / 60,
    /** Upper bound of simulated steps per rendered frame, so that a stall can't spiral. */
    maxSteps: 5,
  },
  camera: { fov: 72, near: 0.08, far: 20000, eyeHeight: 1.68 },
  look: { mouse: 0.0021, stick: 2.6, maxPitch: 1.5 },
  walk: {
    speed: 4.8,
    sprint: 7.6,
    groundAcceleration: 42,
    airAcceleration: 14,
    gravity: 23,
    jump: 8.4,
    /** Time after leaving an edge in which a jump still counts. */
    coyote: 0.13,
    /** Time before landing in which a jump is remembered. */
    buffer: 0.14,
    /** Highest edge that can be climbed, measured from the feet. */
    climb: 2.2,
    climbTime: 0.34,
  },
  swim: {
    speed: 2.7,
    sprint: 4.4,
    acceleration: 9,
    /** Height of the feet while the body floats, and heights where swimming starts and ends. */
    float: -1.32,
    start: -1.15,
    end: -1.05,
    /** Speed at which the player climbs a bank or a quay wall out of the water. */
    climb: 3,
    /** Highest edge that can be reached from the water, measured from the feet. */
    highest: 6.5,
    /** Distance from the middle of the world at which a current turns swimmers back. */
    limit: 1060,
    dive: {
      /** Whoever looks down further than this while swimming forwards goes below the surface. */
      pitch: -0.42,
      /** Speed upwards with the key for jumping, and without any key. */
      up: 2.6,
      drift: 0.32,
      /** A diver lies in the water, so the eyes are closer to the feet. */
      eye: 0.62,
    },
  },
  ride: {
    speed: 10,
    sprint: 15,
    acceleration: 6,
    brake: 14,
    drag: 0.35,
    turn: 2.6,
    hop: 5.2,
    length: 1.05,
  },
  glide: {
    launch: 9,
    min: 6,
    max: 30,
    /** Speed gained or lost by diving and climbing. */
    lift: 11,
    drag: 0.0085,
    sink: 1.1,
    /** The wing keeps about this speed for whoever just looks ahead. */
    cruise: 9.5,
    /** Seconds after opening in which the same key doesn't fold it again. */
    sure: 0.7,
    turn: 1.9,
    /** Upward speed, seconds and forward speed of the gust over blooming ground. */
    gust: { rise: 14.5, time: 1.15, speed: 15 },
    /** Metres to feel for stronger rising air, and the sideways speed towards it. */
    pull: { reach: 4, strength: 2.4 },
  },
  stats: { updatesPerSecond: 4 },
} as const;
