import { useRafFn } from '@vueuse/core';
import { watch, type Ref } from 'vue';

const A = 0;
const B = 1;
const VIEW = 8;
const START = 9;
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;
const ARROWS: Partial<Record<number, string>> = {
  [UP]: 'ArrowUp',
  [DOWN]: 'ArrowDown',
  [LEFT]: 'ArrowLeft',
  [RIGHT]: 'ArrowRight',
};
const STICK = 0.6;

const FOCUSABLE = 'button, select, input, a[href]';

function focused(): { items: HTMLElement[]; index: number } {
  const items = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)];
  return { items, index: items.indexOf(document.activeElement as HTMLElement) };
}

function move(step: number): void {
  const { items, index } = focused();
  if (items.length === 0) return;
  const next = index < 0 ? 0 : (index + step + items.length) % items.length;
  items[next]!.focus();
  items[next]!.scrollIntoView({ block: 'nearest' });
}

/** Moves a slider or picks another option, like the arrow keys do. */
function change(step: number): void {
  const item = document.activeElement;
  if (item instanceof HTMLInputElement && item.type === 'range') {
    if (step > 0) item.stepUp();
    else item.stepDown();
  } else if (item instanceof HTMLSelectElement) {
    const next = Math.min(item.options.length - 1, Math.max(0, item.selectedIndex + step));
    if (next === item.selectedIndex) return;
    item.selectedIndex = next;
  } else {
    move(step);
    return;
  }
  item.dispatchEvent(new Event('input', { bubbles: true }));
  item.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Lets a gamepad use the menus: D-pad or left stick, A to choose, B, View or Start to go back. */
export function useGamepadMenu(open: Ref<boolean>, back: () => void): void {
  /** Buttons that were pressed in this menu. A button held since before does nothing. */
  const pressed = new Set<number>();
  let before = new Set<number>();

  /** A screen may have a better idea where an arrow leads, like the skill tree. */
  const taken = (button: number): boolean => {
    const code = ARROWS[button];
    if (!code) return false;
    const event = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true });
    return !(document.activeElement ?? document.body).dispatchEvent(event);
  };
  const act = (button: number): void => {
    if (taken(button)) return;
    if (button === UP) move(-1);
    else if (button === DOWN) move(1);
    else if (button === LEFT) change(-1);
    else if (button === RIGHT) change(1);
  };
  const release = (button: number): void => {
    if (button === A) {
      const { items, index } = focused();
      items[index]?.click();
    } else if (button === B || button === VIEW || button === START) back();
  };

  const loop = useRafFn(
    () => {
      const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
      if (!pad) return;
      // Browsers follow `autofocus` only once per page. Without a gamepad nothing gets the focus, so
      // that a key which is still held can't press a button.
      if (focused().index < 0) document.querySelector<HTMLElement>('[autofocus]')?.focus();
      const now = new Set<number>();
      pad.buttons.forEach((button, i) => button.pressed && now.add(i));
      const [x = 0, y = 0] = pad.axes;
      if (y < -STICK) now.add(UP);
      if (y > STICK) now.add(DOWN);
      if (x < -STICK) now.add(LEFT);
      if (x > STICK) now.add(RIGHT);
      const down = [...now].filter((button) => !before.has(button));
      const up = [...pressed].filter((button) => !now.has(button));
      before = now;
      for (const button of down) {
        pressed.add(button);
        act(button);
      }
      // The game reads the same buttons, so a menu closes only when they are up again.
      for (const button of up) {
        pressed.delete(button);
        release(button);
      }
    },
    { immediate: false },
  );

  watch(
    open,
    (value) => {
      pressed.clear();
      // Until the first look at the gamepad, every button counts as held.
      before = new Set(Array.from({ length: 20 }, (_, i) => i));
      if (value) loop.resume();
      else loop.pause();
    },
    { immediate: true },
  );
}
