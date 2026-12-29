import { float, Fn, normalLocal, positionLocal, smoothstep, uniform, vec2, vec3 } from 'three/tsl';
import { BackSide, Mesh, MeshBasicNodeMaterial, SphereGeometry, type Node } from 'three/webgpu';
import { noise4 } from '../noise-map.ts';

/** Clouds that race past the glass of the climber. They also hide the change to the sky. */
export class Mist {
  readonly mesh: Mesh;
  /** 0 is clear air, 1 is a white wall. */
  readonly thick = uniform(0);
  /** Metres that the climber has moved. */
  readonly run = uniform(0);
  readonly light = uniform(1);

  constructor(dusk: Node<'float'>) {
    const material = new MeshBasicNodeMaterial({
      side: BackSide,
      transparent: true,
      fog: false,
      depthWrite: false,
    });
    const { thick, run, light } = this;
    const p = positionLocal;
    // Two projections, so that no seam is seen in any direction.
    const wisps = Fn(() => {
      const y = p.y.mul(0.16).add(run.mul(0.02));
      const a = noise4(vec2(p.x.mul(0.34).add(p.z.mul(0.12)), y.mul(2)));
      const b = noise4(vec2(p.z.mul(0.31).sub(p.x.mul(0.1)).add(7.3), y.mul(3.1)));
      const w = normalLocal.z.abs();
      return a.x
        .mul(w)
        .add(b.y.mul(float(1).sub(w)))
        .add(b.z.mul(0.4))
        .mul(0.7)
        .add(0.5);
    })().toVar();
    const day = vec3(1.5, 1.56, 1.64);
    const evening = vec3(0.62, 0.42, 0.44);
    material.colorNode = day
      .mul(float(1).sub(dusk))
      .add(evening.mul(dusk))
      .mul(light)
      .mul(wisps.mul(0.36).add(0.76)) as never;
    // Thin wisps first, then everything is white.
    material.opacityNode = smoothstep(
      float(1).sub(thick.mul(1.5)),
      float(1.35).sub(thick.mul(1.5)),
      wisps,
    )
      // The last wisps get thin, or they look like a hole in the sky.
      .mul(smoothstep(0, 0.5, thick))
      .max(smoothstep(0.72, 1, thick)) as never;
    this.mesh = new Mesh(new SphereGeometry(1, 48, 32).scale(5.4, 7, 5.4), material);
    this.mesh.position.y = 1.8;
    this.mesh.renderOrder = 11;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  update(mist: number, run: number): void {
    this.thick.value = mist;
    this.run.value = run;
    this.mesh.visible = mist > 0.01;
  }
}
