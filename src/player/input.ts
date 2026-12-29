import { CONFIG } from '../config.ts';

/** What the player wants to do in this simulation step, independent of the device. */
export interface Intent {
  /** To the right, from -1 to 1. */
  moveX: number;
  /** Forwards, from -1 to 1. */
  moveZ: number;
  sprint: boolean;
  jumpHeld: boolean;
  /** Pressed since the last step. */
  jump: boolean;
  interact: boolean;
  bicycle: boolean;
  sense: boolean;
  hint: boolean;
  /** Throws a vine, once the player has learned that. */
  reach?: boolean;
}

/** What only the camera of photo mode listens to. */
export interface Flight {
  /** Up and down, from -1 to 1. */
  rise: number;
  /** Change of the lens. Negative values bring things closer. */
  zoom: number;
}

type Action =
  | 'jump'
  | 'interact'
  | 'bicycle'
  | 'sense'
  | 'hint'
  | 'pause'
  | 'map'
  | 'reach'
  | 'skills'
  | 'photo'
  | 'light'
  | 'snap';

const KEYS: Record<string, Action> = {
  Space: 'jump',
  KeyE: 'interact',
  KeyB: 'bicycle',
  KeyQ: 'sense',
  KeyH: 'hint',
  KeyM: 'map',
  KeyR: 'reach',
  KeyK: 'skills',
  KeyP: 'photo',
  KeyT: 'light',
  Enter: 'snap',
};
const BUTTONS: Record<number, Action> = {
  0: 'jump',
  2: 'interact',
  3: 'bicycle',
  4: 'sense',
  5: 'reach',
  8: 'map',
  9: 'pause',
  12: 'photo',
  13: 'hint',
  15: 'skills',
};
const DEAD_ZONE = 0.15;

const axis = (value: number): number =>
  Math.abs(value) < DEAD_ZONE
    ? 0
    : (Math.sign(value) * (Math.abs(value) - DEAD_ZONE)) / (1 - DEAD_ZONE);

/** Merges keyboard, mouse, gamepad and scripted input. */
export class Input {
  readonly intent: Intent = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    jumpHeld: false,
    jump: false,
    interact: false,
    bicycle: false,
    sense: false,
    hint: false,
  };
  readonly flight: Flight = { rise: 0, zoom: 0 };
  /** What the player has used last, so that hints name the right buttons. */
  device: 'keyboard' | 'gamepad' = 'keyboard';
  yaw = 0;
  pitch = 0;
  sensitivity = 1;
  invertY = false;
  /** Scripted movement of the debug API. It takes the same way as real input. */
  readonly script = { moveX: 0, moveZ: 0, sprint: false, jumpHeld: false };
  onPause: () => void = () => {};
  onMap: () => void = () => {};
  onSkills: () => void = () => {};
  onPhoto: () => void = () => {};
  /** Another light or a picture, for photo mode. */
  onCamera: (action: 'light' | 'snap') => void = () => {};
  onLockFailed: () => void = () => {};

  private readonly canvas: HTMLCanvasElement;
  private readonly held = new Set<string>();
  private readonly pressed = new Set<Action>();
  private readonly buttons: boolean[] = [];
  private readonly abort = new AbortController();
  private active = false;
  /** When the mouse was last asked for. */
  private lockAt = 0;
  /** Turns of the mouse wheel since the last step. */
  private wheel = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const { signal } = this.abort;
    window.addEventListener('keydown', (event) => this.onKey(event), { signal });
    window.addEventListener('keyup', (event) => this.held.delete(event.code), { signal });
    window.addEventListener('blur', () => this.held.clear(), { signal });
    document.addEventListener('mousemove', (event) => this.onMouse(event), { signal });
    document.addEventListener(
      'pointerlockchange',
      () => {
        if (this.active && document.pointerLockElement !== canvas) this.onPause();
      },
      { signal },
    );
    canvas.addEventListener(
      'click',
      () => {
        if (!this.active) return;
        if (document.pointerLockElement === canvas) this.press('snap');
        else this.lock(true);
      },
      { signal },
    );
    window.addEventListener(
      'wheel',
      ({ deltaY, ctrlKey }) => {
        if (this.active && !ctrlKey) this.wheel += Math.min(120, Math.max(-120, deltaY));
      },
      { signal, passive: true },
    );
  }

  activate(): void {
    this.active = true;
    this.pressed.clear();
    this.lock();
  }

  release(): void {
    this.active = false;
    this.held.clear();
    this.pressed.clear();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  /** `sure` is true for a click, after which only a browser without this feature refuses. */
  private lock(sure = false): void {
    if (document.pointerLockElement === this.canvas) return;
    this.lockAt = performance.now();
    // The game stays playable with keys and a gamepad when the browser refuses the lock.
    Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => {
      if (sure) this.onLockFailed();
    });
  }

  press(action: Action): void {
    if (action === 'pause') this.onPause();
    else if (action === 'map') this.onMap();
    else if (action === 'skills') this.onSkills();
    else if (action === 'photo') this.onPhoto();
    else if (action === 'light' || action === 'snap') this.onCamera(action);
    else this.pressed.add(action);
  }

  private onKey(event: KeyboardEvent): void {
    if (!this.active) return;
    this.device = 'keyboard';
    if (event.code === 'Escape') this.onPause();
    const action = KEYS[event.code];
    if (action || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    this.held.add(event.code);
    if (action) this.press(action);
    // After Escape a browser only gives the mouse back when the player does something else, and not
    // before a second has passed. The first step does it, so that nobody has to click.
    if (this.active && event.code !== 'Escape' && performance.now() - this.lockAt > 300)
      this.lock();
  }

  private onMouse(event: MouseEvent): void {
    // Without the pointer lock, the player looks around by dragging.
    const dragging = event.buttons === 1 && event.target === this.canvas;
    if (!this.active || (document.pointerLockElement !== this.canvas && !dragging)) return;
    this.device = 'keyboard';
    const scale = CONFIG.look.mouse * this.sensitivity;
    this.look(-event.movementX * scale, -event.movementY * scale * (this.invertY ? -1 : 1));
  }

  look(yaw: number, pitch: number): void {
    const limit = CONFIG.look.maxPitch;
    this.yaw = (this.yaw + yaw) % (Math.PI * 2);
    this.pitch = Math.min(limit, Math.max(-limit, this.pitch + pitch));
  }

  private readonly key = (...codes: string[]): number =>
    codes.some((code) => this.held.has(code)) ? 1 : 0;

  /** Reads all devices once per simulation step. */
  poll(delta: number): Intent {
    const { intent, flight, script, key } = this;
    let x = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + script.moveX;
    let z = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + script.moveZ;
    let sprint = key('ShiftLeft', 'ShiftRight') === 1 || script.sprint;
    let jumpHeld = key('Space') === 1 || script.jumpHeld;
    flight.rise = key('KeyE', 'Space') - key('KeyQ', 'KeyC');
    flight.zoom = this.wheel * 0.0012;
    this.wheel = 0;

    const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
    if (pad) {
      const used =
        pad.buttons.some(({ pressed }) => pressed) || pad.axes.some((v) => axis(v) !== 0);
      if (used) this.device = 'gamepad';
      x += axis(pad.axes[0] ?? 0);
      z -= axis(pad.axes[1] ?? 0);
      const stick = CONFIG.look.stick * this.sensitivity * delta;
      const up = axis(pad.axes[3] ?? 0) * (this.invertY ? -1 : 1);
      this.look(-axis(pad.axes[2] ?? 0) * stick, -up * stick);
      sprint ||= (pad.buttons[7]?.value ?? 0) > 0.3 || pad.buttons[10]?.pressed === true;
      jumpHeld ||= pad.buttons[0]?.pressed === true;
      const down = (index: number): number => (pad.buttons[index]?.pressed ? 1 : 0);
      flight.rise += down(5) - down(4);
      flight.zoom += (down(14) - down(15)) * 0.9 * delta;
      for (const [index, action] of Object.entries(BUTTONS)) {
        const held = down(Number(index)) === 1;
        if (held && !this.buttons[Number(index)]) this.press(action);
        this.buttons[Number(index)] = held;
      }
    }
    const length = Math.hypot(x, z);
    const scale = length > 1 ? 1 / length : 1;
    intent.moveX = x * scale;
    intent.moveZ = z * scale;
    intent.sprint = sprint;
    intent.jumpHeld = jumpHeld;
    intent.jump = this.pressed.has('jump');
    intent.interact = this.pressed.has('interact');
    intent.bicycle = this.pressed.has('bicycle');
    intent.sense = this.pressed.has('sense');
    intent.hint = this.pressed.has('hint');
    intent.reach = this.pressed.has('reach');
    this.pressed.clear();
    return intent;
  }

  dispose(): void {
    this.release();
    this.abort.abort();
  }
}
