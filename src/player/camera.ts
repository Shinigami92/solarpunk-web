import type { PerspectiveCamera } from 'three/webgpu';
import { CONFIG } from '../config.ts';
import { clamp, lerp } from '../world/random.ts';
import type { Mode, Player } from './player.ts';

/** Turns the player's movement into a camera that has weight. */
export class CameraRig {
  fov: number = CONFIG.camera.fov;
  reducedMotion = false;
  private readonly camera: PerspectiveCamera;
  private height: number = CONFIG.camera.eyeHeight;
  private smoothY = Number.NaN;
  private lifted = 0;
  private dip = 0;
  private dipSpeed = 0;
  private bob = 0;
  private roll = 0;
  private kick = 0;
  private flutter = 0;

  constructor(camera: PerspectiveCamera) {
    this.camera = camera;
    camera.rotation.order = 'YXZ';
  }

  /** Lets the knees give in after a landing. */
  land(speed: number): void {
    this.dipSpeed -= Math.min(speed, 20) * 0.09;
  }

  /** Forgets smoothing, for example after a teleport. */
  cut(): void {
    this.smoothY = Number.NaN;
    this.dip = this.dipSpeed = this.roll = 0;
  }

  /** Lifts the camera for the title. `share` goes from 1 to 0 when the game starts. */
  rise(share: number, time: number): void {
    const { camera } = this;
    const eased = share * share * (3 - 2 * share);
    const drift = this.reducedMotion ? 0 : eased;
    const yaw = camera.rotation.y;
    const back = 5 * eased;
    camera.position.x += Math.sin(yaw) * back + Math.cos(yaw) * Math.sin(time * 0.11) * 3 * drift;
    camera.position.z += Math.cos(yaw) * back - Math.sin(yaw) * Math.sin(time * 0.11) * 3 * drift;
    camera.position.y += 5.5 * eased + Math.sin(time * 0.17) * 0.5 * drift;
    camera.rotation.y += Math.sin(time * 0.07) * 0.1 * drift;
    camera.rotation.x -= 0.03 * eased;
  }

  update(player: Player, alpha: number, yaw: number, pitch: number, delta: number): void {
    const { camera } = this;
    const { previous, position, mode } = player;
    const y = lerp(previous.y, position.y, alpha);
    // Steps and kerbs shouldn't shake the view, but falls and climbs should follow at once.
    const follow = player.grounded && mode !== 'climb' ? 16 : 60;
    // Whatever carries the player takes the eyes along. Otherwise they fall behind in a fast lift
    // and catch up with a jerk, again and again.
    this.smoothY += player.lifted - this.lifted;
    this.lifted = player.lifted;
    const lost = !Number.isFinite(this.smoothY) || Math.abs(y - this.smoothY) > 1.2;
    if (lost || player.hoisted) this.smoothY = y;
    this.smoothY = lerp(this.smoothY, y, 1 - Math.exp(-follow * delta));

    const eyes: Partial<Record<Mode, number>> = { ride: 1.72, glide: 1.45, swim: 1.62 };
    // Whoever winds up for a leap ducks down.
    const eye =
      (player.diving ? CONFIG.swim.dive.eye : (eyes[mode] ?? CONFIG.camera.eyeHeight)) -
      player.windUp * 0.34;
    const pace = mode === 'swim' ? 5 : 9;
    this.height = lerp(this.height, eye, 1 - Math.exp(-pace * delta));
    this.dipSpeed += (-this.dip * 190 - this.dipSpeed * 20) * delta;
    this.dip = clamp(this.dip + this.dipSpeed * delta, -0.35, 0.1);

    const speed = player.groundSpeed;
    let bobX = 0;
    let bobY = 0;
    if (!this.reducedMotion && player.grounded && mode === 'walk') {
      this.bob += (delta * Math.PI * speed) / (1.05 + speed * 0.04);
      const strength = clamp(speed / 6, 0, 1);
      bobX = Math.sin(this.bob) * 0.022 * strength;
      bobY = -Math.abs(Math.cos(this.bob)) * 0.034 * strength + 0.017 * strength;
    }
    // Rising air shakes the wing a little.
    this.flutter += delta;
    const shake = this.reducedMotion ? 0 : player.carried;
    const t = this.flutter;
    bobY += shake * 0.016 * (Math.sin(t * 17) + Math.sin(t * 27.3));
    const tremble = shake * 0.0035 * (Math.sin(t * 13.1) + Math.sin(t * 21.7));
    const lean = this.reducedMotion ? 0 : player.lean;
    this.roll = lerp(this.roll, mode === 'glide' ? lean : lean * 0.55, 1 - Math.exp(-8 * delta));
    const wide = this.reducedMotion ? 0 : clamp((speed - 6) / 20, 0, 1) * 13;
    this.kick = lerp(this.kick, wide, 1 - Math.exp(-3.5 * delta));

    camera.position.set(
      lerp(previous.x, position.x, alpha) + Math.cos(yaw) * bobX,
      this.smoothY + this.height + this.dip + bobY,
      lerp(previous.z, position.z, alpha) - Math.sin(yaw) * bobX,
    );
    camera.rotation.set(pitch, yaw, this.roll + tremble);
    const fov = this.fov + this.kick;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}
