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

export interface HudState {
  prompt: string;
  /** False when the prompt only explains something. */
  usable: boolean;
  seeds: number;
  carried: number;
  /** How far the next seed has grown from sun drops, from 0 to 1. */
  growth: number;
  hearts: number;
  heartTotal: number;
  sites: string[];
  canSense: boolean;
  /** Sky rings that were flown through. */
  rings: number;
  ringTotal: number;
  /** A flight through a ring trail: rings so far and tenths of a second. */
  run: { rings: number; time: string } | undefined;
  /** Metres that rising air has carried the glider up, 0 outside of it. */
  climbed: number;
  /** The next thing worth doing. */
  objective: { title: string; text: string } | undefined;
}

export interface CompassMark {
  kind: string;
  /** Angle to the goal, relative to the view, in radians. Positive is to the right. */
  bearing: number;
  distance: number;
}

export interface Toast {
  title: string;
  text: string;
  big: boolean;
}

export interface MapMark {
  kind: 'player' | 'heart' | 'bloomed' | 'site' | 'restored' | 'seed';
  x: number;
  z: number;
  yaw?: number;
}

/** Every value of the graphics on its own. */
export interface CustomQuality {
  /** Lines of the picture on a screen in 16:9. */
  lines: number;
  shadows: number;
  textures: number;
  /** Shares from 0 to 1. */
  grass: number;
  plants: number;
  life: number;
  occlusion: boolean;
  shafts: boolean;
  bloom: boolean;
}

export interface Settings {
  sensitivity: number;
  fov: number;
  invertY: boolean;
  volume: number;
  /** Share of the volume that the music gets. */
  music: number;
  /** Size of texts and symbols, 1 is normal. */
  uiScale: number;
  quality: 'low' | 'medium' | 'high' | 'custom';
  /** Used when the quality is `custom`. */
  custom: CustomQuality;
  /** Draws fewer pixels for a while when the graphics chip can't keep up. */
  autoResolution: boolean;
  showFps: boolean;
  reducedMotion: boolean;
}

/** Part of the city that the map shows. */
export interface MapView {
  /** Middle in metres. */
  x: number;
  z: number;
  /** 1 shows the whole city. */
  zoom: number;
}

/**
 * Draws the map into a square canvas. The ground takes long, so it is only drawn again when `sharp`
 * is set. Until then the last one is stretched.
 */
export type MapPainter = (
  context: CanvasRenderingContext2D,
  size: number,
  view: MapView,
  sharp: boolean,
) => void;

/** A place on the map that the player can travel to. */
export interface VisitedPlace extends Destination {
  x: number;
  z: number;
}

export interface Destination {
  id: string;
  name: string;
}

export interface GameEvents {
  hud: HudState;
  /** Sent on every frame. Listeners must not turn it into reactive state. */
  compass: { yaw: number; marks: CompassMark[] };
  toast: Toast;
  /** The player wants to see the map or stands at a tram stop. */
  map: undefined;
  travel: Destination[];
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
  apply(settings: Settings): void;
  /** The city as the player knows it at this moment. */
  openMap(): MapPainter;
  /** Restored sites and blooming flowers. The player can go back to them at any time. */
  visited(): VisitedPlace[];
  travelTo(id: string): void;
  hasSave(): boolean;
  /** Deletes the progress. The page has to be loaded again afterwards. */
  resetSave(): void;
  dispose(): void;
}

export interface GameHandle extends GameCommands {
  on<K extends keyof GameEvents>(type: K, listener: (payload: GameEvents[K]) => void): () => void;
}
