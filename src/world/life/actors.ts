import { BODIES, SHOULDER_SHIFT } from './people.ts';
import { clip, CLIPS, HOLD } from './poses.ts';

/** Most people that can be animated at the same time. */
export const SLOTS = 640;
/** Numbers per person in the buffer that the GPU reads. */
export const STRIDE_FLOATS = 28;

/** What a person looks like. Names are kept as indices into the lists of `people.ts`. */
export interface Look {
  body: number;
  face: number;
  /** Haircut. */
  style: number;
  beard: number;
  top: number;
  bottom: number;
  shoe: number;
  skin: number;
  /** Colour of the hair. */
  hair: number;
  palette: number;
  /** Printed pattern of the clothes, 0 is plain. */
  print: number;
  /** Embroidery along the hems. */
  border: number;
  /** Bits of the things this person carries, see `WEAR`. */
  wears: number;
  /** 1 is an adult of average height. */
  scale: number;
  /** Width in relation to the height. */
  width: number;
  /** Length of the legs in relation to the upper body. */
  legs: number;
  /** 0 stands upright, 1 has the bent back of old age. */
  stoop: number;
  /** Size of the head in relation to the body. */
  head: number;
  /** From 0 to 1, for small differences such as the colour of the eyes. */
  seed: number;
}

/**
 * State of everybody who is near the camera, in the layout that the GPU reads:
 * 0 x, y, z, yaw | 4 scale, width, head turn, reset | 8 clip, phase, second clip, its phase |
 * 12 blend, right arm clip, right arm weight, left arm weight | 16 skin, hair, palette, print |
 * 20 shoulder shift, legs, stoop, head | 24 grip of the right and left hand, seed, border
 */
export class Actors {
  readonly data = new Float32Array(SLOTS * STRIDE_FLOATS);
  /** Who has the slot. */
  readonly looks: (Look | undefined)[] = Array.from({ length: SLOTS });
  readonly used = new Uint8Array(SLOTS);
  /** Slots from here on are free. */
  end = 0;
  private readonly free: number[] = [];

  constructor() {
    for (let slot = SLOTS - 1; slot >= 0; slot--) this.free.push(slot);
  }

  get available(): number {
    return this.free.length;
  }

  /** Reserves a slot, or returns -1. */
  add(look: Look): number {
    const slot = this.free.pop();
    if (slot === undefined) return -1;
    this.used[slot] = 1;
    this.looks[slot] = look;
    this.end = Math.max(this.end, slot + 1);
    const at = slot * STRIDE_FLOATS;
    const { data } = this;
    data.fill(0, at, at + STRIDE_FLOATS);
    data[at + 4] = look.scale;
    data[at + 5] = look.width;
    data[at + 7] = 1;
    data[at + 13] = clip('wave');
    data[at + 16] = look.skin;
    data[at + 17] = look.hair;
    data[at + 18] = look.palette;
    data[at + 19] = look.print;
    data[at + 20] = SHOULDER_SHIFT[BODIES[look.body] ?? 'lean'];
    data[at + 21] = look.legs;
    data[at + 22] = look.stoop;
    data[at + 23] = look.head;
    data[at + 24] = data[at + 25] = 0.2;
    data[at + 26] = look.seed;
    // Everybody who shaves or has a beard gets 8 on top.
    data[at + 27] = look.border + (look.beard > 0 ? 8 : 0);
    return slot;
  }

  remove(slot: number): void {
    if (slot < 0 || this.used[slot] === 0) return;
    this.used[slot] = 0;
    this.free.push(slot);
    while (this.end > 0 && this.used[this.end - 1] === 0) this.end--;
  }

  /** Where everybody near the camera is. Used for pictures and checks. */
  where(): { x: number; y: number; z: number; yaw: number; scale: number }[] {
    const result = [];
    for (let slot = 0; slot < this.end; slot++) {
      if (this.used[slot] === 0) continue;
      const [x, y, z, yaw, scale] = this.data.subarray(slot * STRIDE_FLOATS);
      result.push({ x: x!, y: y!, z: z!, yaw: yaw!, scale: scale! });
    }
    return result;
  }

  place(slot: number, x: number, y: number, z: number, yaw: number): void {
    const at = slot * STRIDE_FLOATS;
    this.data[at] = x;
    this.data[at + 1] = y;
    this.data[at + 2] = z;
    this.data[at + 3] = yaw;
  }

  /** Two clips and how much of the second one is visible. */
  animate(
    slot: number,
    first: number,
    phase: number,
    second: number,
    secondPhase: number,
    blend: number,
  ): void {
    const at = slot * STRIDE_FLOATS;
    this.data[at + 8] = first;
    this.data[at + 9] = phase - Math.floor(phase);
    this.data[at + 10] = second;
    this.data[at + 11] = secondPhase - Math.floor(secondPhase);
    this.data[at + 12] = blend;
    for (const hand of [0, 1]) {
      const a = HOLD[CLIPS[first]!][hand]!;
      this.data[at + 24 + hand] = a + (HOLD[CLIPS[second]!][hand]! - a) * blend;
    }
  }

  /**
   * Turns the head, and lays clips over the arms. The left arm holds a basket up to 1. Beyond that
   * it follows the clip of the right arm, 2 is all of it. Call it after `animate`.
   */
  gesture(slot: number, head: number, rightClip: number, right: number, left: number): void {
    const at = slot * STRIDE_FLOATS;
    this.data[at + 6] = head;
    this.data[at + 13] = rightClip;
    this.data[at + 14] = right;
    this.data[at + 15] = left;
    const over = HOLD[CLIPS[rightClip]!];
    const carry = Math.min(left, 1);
    const joins = Math.max(left - 1, 0);
    const grips = [over[0] * right, left > 1 ? over[1] * joins : HOLD.basket[1] * carry];
    const covered = [right, left > 1 ? joins : carry];
    for (const hand of [0, 1]) {
      this.data[at + 24 + hand] = this.data[at + 24 + hand]! * (1 - covered[hand]!) + grips[hand]!;
    }
  }

  scale(slot: number, scale: number): void {
    this.data[slot * STRIDE_FLOATS + 4] = scale;
  }

  /** After a frame nobody is new any more. */
  settle(): void {
    for (let slot = 0; slot < this.end; slot++) this.data[slot * STRIDE_FLOATS + 7] = 0;
  }
}
