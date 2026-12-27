import { useEventListener, useFullscreen } from '@vueuse/core';
import type { Ref } from 'vue';

interface KeyboardLock {
  lock?: (keys: string[]) => Promise<void>;
  unlock?: () => void;
}

const { isFullscreen, isSupported, toggle } = useFullscreen(document.documentElement);

/** Fullscreen for the whole page, so that the menus stay visible. */
export function useGameScreen(): {
  isFullscreen: Ref<boolean>;
  isSupported: Ref<boolean>;
  toggle: () => Promise<void>;
} {
  return {
    isFullscreen,
    isSupported,
    toggle: async () => {
      const { keyboard } = navigator as Navigator & { keyboard?: KeyboardLock };
      try {
        await toggle();
        // Chrome then leaves Esc to the game, which pauses. Holding Esc leaves fullscreen.
        if (isFullscreen.value) await keyboard?.lock?.(['Escape']);
        else keyboard?.unlock?.();
      } catch {
        // The browser may refuse. The game goes on in the window.
      }
    },
  };
}

/** F switches between window and fullscreen, in the game and in the menus. */
export function useFullscreenKey(): void {
  const screen = useGameScreen();
  useEventListener(window, 'keydown', ({ code, repeat, metaKey, ctrlKey, altKey }) => {
    if (code === 'KeyF' && !repeat && !metaKey && !ctrlKey && !altKey) void screen.toggle();
  });
}
