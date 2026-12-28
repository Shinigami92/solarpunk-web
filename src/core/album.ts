import type { Storage } from '../gameplay/state.ts';

const KEY = 'solarpunk-postcards';
const WIDTH = 320;
const HEIGHT = 200;

/** Keeps small copies of the postcards in the browser. The game works without them, too. */
export class Album {
  private pictures: Record<string, string> = {};
  private readonly storage: Storage;

  constructor(storage: Storage) {
    this.storage = storage;
    try {
      const saved: unknown = JSON.parse(storage.getItem(KEY) ?? '{}');
      for (const [id, picture] of Object.entries(saved ?? {})) {
        // Nothing but own pictures may get into the page.
        if (typeof picture === 'string' && picture.startsWith('data:image/')) {
          this.pictures[id] = picture;
        }
      }
    } catch {
      // A broken album is an empty one.
    }
  }

  of(id: string): string | undefined {
    return this.pictures[id];
  }

  /** Copies the middle of the canvas. Only right after drawing it still holds the picture. */
  keep(id: string, canvas: HTMLCanvasElement): void {
    const copy = document.createElement('canvas');
    copy.width = WIDTH;
    copy.height = HEIGHT;
    const context = copy.getContext('2d');
    if (!context) return;
    const scale = Math.max(WIDTH / canvas.width, HEIGHT / canvas.height);
    const [w, h] = [canvas.width * scale, canvas.height * scale];
    context.imageSmoothingQuality = 'high';
    context.drawImage(canvas, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
    this.pictures[id] = copy.toDataURL('image/jpeg', 0.82);
    this.save();
  }

  clear(): void {
    this.pictures = {};
    this.storage.removeItem(KEY);
  }

  private save(): void {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.pictures));
    } catch {
      // The storage is full. The pictures stay until the page is closed.
    }
  }
}
