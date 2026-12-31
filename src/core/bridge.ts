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
  /** What the key of the sense does here, if anything. */
  second: string;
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
  objective:
    | {
        title: string;
        text: string;
        goal?: string;
        stays?: boolean;
        help?: boolean;
        state?: string;
      }
    | undefined;
  /** What the player learns at this moment. */
  lesson: LessonCard | undefined;
  /** The camera shows something, so everything else steps back. */
  scene: boolean;
  /** Below ground there is nothing for the compass to point at. */
  deep: boolean;
  /** The input that was used last. Hints name its buttons. */
  device: 'keyboard' | 'gamepad';
  /** Light crystals that can be spent on skills. */
  crystals: number;
  /** A skill can be learned now. */
  learnable: boolean;
  /** A move that is possible at this moment, shown next to the middle of the view. */
  offer: { action: 'reach' | 'use'; text: string; ready: boolean } | undefined;
  /** Plan of the light garden that the player is in. */
  riddle: RiddlePlan | undefined;
  /** Plan of the living roots below the Solar Lily, while the player is there. */
  roots: RootPlan | undefined;
}

export interface LessonCard {
  id: string;
  title: string;
  text: string;
  /** Names of actions, see `KEY_NAMES` of the interface. */
  keys: string[];
  /** From 0 to 1. */
  progress: number;
  step: number;
  steps: number;
}

/** The goal of a lesson on the screen. Both shares go from -1 to 1, up and right are positive. */
export interface GoalMark {
  x: number;
  y: number;
  /** False behind the player or outside of the picture. Then `x` and `y` lie on the edge. */
  visible: boolean;
  distance: number;
  /** The player has set this mark on the map. */
  own?: boolean;
}

/** The roots in the lake below the Solar Lily, from above. Places go from -1 to 1, y points down. */
export interface RootPlan {
  /** Gold and blue have to take turns. */
  turns: boolean;
  asleep: boolean;
  islands: { x: number; y: number; light: boolean; hinted: boolean }[];
  ways: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    /** 0 is a jetty to the shore. */
    strands: number;
    /** Strands that are still dark. */
    left: number;
    oneWay: boolean;
    /** 0 is gold and 1 is blue. */
    color: number;
    /** The light can go here now. */
    open: boolean;
    hinted: boolean;
  }[];
  player: { x: number; y: number; turn: number };
}

/** A light garden from above. Cells count from 0, north is up. */
export interface RiddlePlan {
  name: string;
  level: number;
  levels: number;
  /** Number of the riddle beyond the crystals, or 0 before that. */
  extra: number;
  extras: number;
  hint: string;
  /** The garden would show a mirror now. */
  helps: boolean;
  solved: boolean;
  size: number;
  pieces: {
    kind: string;
    x: number;
    z: number;
    /** 0 is `/` and 1 is `\`. */
    turn: number;
    /** Bits: red 1, green 2, blue 4. */
    color: number;
    way: number;
    /** Number of the sign that connects pieces, or -1. */
    sign: number;
    lit: boolean;
    /** The garden shows that this mirror has to turn. */
    hinted: boolean;
    target: boolean;
  }[];
  rays: { x: number; z: number; axis: number; color: number }[];
  player: { x: number; z: number; yaw: number };
}

export interface SkillState {
  crystals: number;
  taken: string[];
  /** Where crystals come from, with how many the player has got there and all that there are. */
  sources: { id: string; title: string; text: string; got: number; of: number }[];
}

/** A light crystal that has just arrived. */
export interface CrystalNews {
  /** What it was given for. */
  title: string;
  /** All that can be spent now. */
  crystals: number;
  /** The very first one of this city. */
  first: boolean;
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
  /** Most pictures a second, 0 is as many as the screen shows. */
  maxFps: number;
  reducedMotion: boolean;
  /** `story` moves towards evening with every site, `cycle` lets day and night take turns. */
  time: 'story' | 'cycle' | 'day' | 'evening';
  /** Draws the way of the player on the map. */
  showWay: boolean;
  /** Now and then a summer shower passes over the city. */
  showers: boolean;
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
  showWay: boolean,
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

/** What photo mode shows below the picture. */
export interface PhotoState {
  /** Focal length in millimetres. */
  lens: number;
  light: string;
  /** Pictures that were saved since the start. */
  taken: number;
  /** The motif of a postcard that is in the picture. */
  motif: { title: string; fresh: boolean } | undefined;
}

export interface PostcardView {
  id: string;
  title: string;
  text: string;
  hint: string;
  taken: boolean;
  /** A small picture as a data address, if the browser kept it. */
  picture: string | undefined;
}

export interface LetterView {
  id: string;
  title: string;
  /** Empty as long as nobody has found it. */
  text: string;
  where: string;
}

export interface GameEvents {
  hud: HudState;
  /** Sent on every frame. Listeners must not turn it into reactive state. */
  compass: { yaw: number; marks: CompassMark[]; goal: GoalMark | undefined };
  toast: Toast;
  /** The player wants to see the map or stands at a tram stop. */
  map: undefined;
  travel: Destination[];
  /** The player wants to see the skill tree. */
  skills: undefined;
  crystal: CrystalNews;
  progress: { value: number; label: string };
  stats: FrameStats;
  /** Photo mode begins or changes. Undefined when it ends. */
  photo: PhotoState | undefined;
  /** The player has found a letter of the last gardener. */
  letter: LetterView;
  /** The last seed is planted and the whole earth has answered. */
  finished: undefined;
  /** Pointer lock ended or the tab was hidden. */
  paused: undefined;
  deviceLost: { message: string };
}

export interface GameCommands {
  start(): void;
  /** With `quiet` the city stays audible, but softly. */
  pause(quiet?: boolean): void;
  resume(): void;
  apply(settings: Settings): void;
  /** The city as the player knows it at this moment. */
  openMap(): MapPainter;
  /** Sets the player's own mark on the map, or takes it away. */
  setMark(place: { x: number; z: number } | undefined): void;
  /** The player's own mark. `null` while the lessons decide where to go. */
  ownMark(): { x: number; z: number } | undefined | null;
  /** Restored sites and blooming flowers. The player can go back to them at any time. */
  visited(): VisitedPlace[];
  skills(): SkillState;
  /** Spends light crystals. Returns false when there are too few, or a skill before it is missing. */
  learn(skill: string): boolean;
  /** Gives a skill back, with all that grew only from it. */
  prune(skill: string): boolean;
  /** All postcards, taken or not. */
  postcards(): PostcardView[];
  /** All letters, found or not. */
  letters(): LetterView[];
  /** Whether the first lessons still go on. */
  learning(): boolean;
  skipLessons(): void;
  repeatLessons(): void;
  travelTo(id: string): void;
  hasSave(): boolean;
  /** Whether the whole city is awake. */
  finished(): boolean;
  /** Deletes the progress. The page has to be loaded again afterwards. */
  /** Begins a new game in the same city. */
  startOver(): void;
  dispose(): void;
}

export interface GameHandle extends GameCommands {
  on<K extends keyof GameEvents>(type: K, listener: (payload: GameEvents[K]) => void): () => void;
}
