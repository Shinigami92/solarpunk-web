/** Names of the keys and buttons for each action. */
export const KEY_NAMES = {
  keyboard: {
    look: ['Mouse'],
    move: ['W', 'A', 'S', 'D'],
    run: ['Shift'],
    jump: ['Space'],
    use: ['E'],
    ride: ['B'],
    sense: ['Q'],
    hint: ['H'],
    map: ['M'],
    reach: ['R'],
    skills: ['K'],
  },
  gamepad: {
    look: ['Right stick'],
    move: ['Left stick'],
    run: ['Right trigger'],
    jump: ['A'],
    use: ['X'],
    ride: ['Y'],
    sense: ['LB'],
    hint: ['D-pad ▼'],
    map: ['View'],
    reach: ['RB'],
    skills: ['D-pad ▶'],
  },
} as const;

export type Device = keyof typeof KEY_NAMES;
type Action = keyof (typeof KEY_NAMES)['keyboard'];

export const keysOf = (device: Device, action: string): readonly string[] =>
  KEY_NAMES[device][action as Action] ?? [action];
