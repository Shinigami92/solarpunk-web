/** Tunable values for the whole game. Units are metres, seconds and radians unless noted. */
export const CONFIG = {
  loop: {
    /** Fixed physics step. */
    step: 1 / 60,
    /** Upper bound of simulated steps per rendered frame, so that a stall can't spiral. */
    maxSteps: 5,
  },
  camera: { fov: 72, near: 0.08, far: 6000, eyeHeight: 1.68 },
  stats: { updatesPerSecond: 4 },
} as const;
