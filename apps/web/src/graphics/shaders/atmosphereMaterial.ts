import { Color, ShaderMaterial, BackSide, AdditiveBlending } from "three";

const vertexShader = /* glsl */ `
varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uRimCool;
uniform vec3 uRimHot;
uniform float uIntensity;
uniform float uFlare;

varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  /* BackSide shell: abs() keeps the limb bright and the disc center clear. */
  float ndv = abs(dot(normalize(vNormal), viewDir));
  float rim = pow(1.0 - ndv, 3.6);
  rim *= smoothstep(0.02, 0.28, rim);
  vec3 cool = mix(uRimCool, uRimHot, 0.35);
  vec3 col = mix(cool, uRimHot, uFlare);
  float alpha = rim * (uIntensity + uFlare * 0.55);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createAtmosphereMaterial() {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uRimCool: { value: new Color("#46A0FF") },
      uRimHot: { value: new Color("#7C5CFF") },
      uIntensity: { value: 0.55 },
      uFlare: { value: 0 },
    },
    side: BackSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}
