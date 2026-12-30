import * as THREE from "three";

export const FACADE_FLOOR_M = 3.2;
export const FACADE_BAY_M = 2.8;
const FLOOR_LINE_SHADE = 0.72;
const WINDOW_SHADE = 0.8;
const AVERAGE_SHADE = 1 - (1 - FLOOR_LINE_SHADE) * 0.04 - (1 - WINDOW_SHADE) * 0.55 * 0.7;

const VERTEX_DECL = "varying vec3 vFacadePos;\nvarying vec3 vFacadeNormal;\n";

export function withFacadeDetail(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.uniforms.facadeFloor = { value: FACADE_FLOOR_M };
    shader.uniforms.facadeBay = { value: FACADE_BAY_M };
    shader.vertexShader = VERTEX_DECL + shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
      vFacadePos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vFacadeNormal = normalize(mat3(modelMatrix) * objectNormal);`,
    );
    shader.fragmentShader =
      `${VERTEX_DECL}uniform float facadeFloor;\nuniform float facadeBay;\n` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 facadeN = normalize(vFacadeNormal);
        if (abs(facadeN.y) < 0.3) {
          vec2 along = normalize(vec2(-facadeN.z, facadeN.x));
          float fy = vFacadePos.y / facadeFloor;
          float fx = dot(vFacadePos.xz, along) / facadeBay;
          float wy = max(fwidth(fy), 1e-4);
          float wx = max(fwidth(fx), 1e-4);
          float storey = fract(fy);
          float bay = fract(fx);
          float line = 1.0 - smoothstep(0.04, 0.04 + wy, storey);
          float rows = smoothstep(0.3 - wy, 0.3 + wy, storey) - smoothstep(0.85 - wy, 0.85 + wy, storey);
          float cols = smoothstep(0.15 - wx, 0.15 + wx, bay) - smoothstep(0.85 - wx, 0.85 + wx, bay);
          float detail = mix(1.0, ${FLOOR_LINE_SHADE.toFixed(2)}, line) * mix(1.0, ${WINDOW_SHADE.toFixed(2)}, rows * cols);
          float fade = 1.0 - smoothstep(0.12, 0.3, max(wy, wx));
          diffuseColor.rgb *= mix(${AVERAGE_SHADE.toFixed(3)}, detail, fade);
        }`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|facade-detail`;
  material.needsUpdate = true;
  return material;
}
