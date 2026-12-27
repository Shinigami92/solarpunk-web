import { mix, normalView, positionViewDirection, property, vec3 } from 'three/tsl';
import { MeshStandardNodeMaterial, PhysicalLightingModel, type Node } from 'three/webgpu';

type V3 = Node<'vec3'>;

/** Colour of the light that comes through thin cloth from behind. Black for everything else. */
export const clothGlow = property('vec3', 'lifeClothGlow');

interface DirectLight {
  lightDirection: V3;
  lightColor: V3;
  reflectedLight: { directDiffuse: V3; directSpecular: V3 };
}

/** Standard lighting plus sunlight that shines through capes, dresses, parasols and awnings. */
class ClothLighting extends PhysicalLightingModel {
  override direct(light: never, builder: never): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as DirectLight;
    const behind = normalView.dot(lightDirection).negate().add(0.25).div(1.25).clamp();
    const towards = positionViewDirection.dot(lightDirection.negate()).clamp();
    const sum = reflectedLight.directDiffuse as unknown as { addAssign(value: Node): void };
    sum.addAssign(
      lightColor
        .mul(clothGlow)
        .mul(behind)
        .mul(mix(vec3(0.16), vec3(0.42), towards.pow(2))),
    );
  }
}

/** For everything that people wear or that hangs in the wind. Call `clothGlow.assign` in the colour. */
export class ClothMaterial extends MeshStandardNodeMaterial {
  override setupLightingModel(): PhysicalLightingModel {
    return new ClothLighting();
  }
}
