/** The only interface between the game core and the UI. The core never imports Vue. */
export interface FrameStats {
  fps: number;
  /** Slowest frame since the last update, in milliseconds. */
  worstFrame: number;
  gpuTime: number | null;
  drawCalls: number;
  triangles: number;
  chunks: [loaded: number, total: number];
  /** Memory of buffers and textures in megabytes. */
  memory: number;
  mode: string;
  speed: number;
  position: [x: number, y: number, z: number];
}

export interface GameEvents {
  progress: { value: number; label: string };
  stats: FrameStats;
  /** Pointer lock ended or the tab was hidden. */
  paused: undefined;
  deviceLost: { message: string };
}

export interface GameCommands {
  start(): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

export interface GameHandle extends GameCommands {
  on<K extends keyof GameEvents>(type: K, listener: (payload: GameEvents[K]) => void): () => void;
}
