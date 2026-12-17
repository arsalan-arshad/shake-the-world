import { Color, ShaderMaterial, Vector3 } from "three";

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uQuakeAmp;
uniform float uQuakeAge;
uniform float uQuakeDuration;
uniform vec3 uEpicenter;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying float vWave;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);

  vec3 pos = position;
  float life = uQuakeDuration > 0.0
    ? clamp(uQuakeAge / uQuakeDuration, 0.0, 1.0)
    : 1.0;
  float envelope = uQuakeAmp * (1.0 - life) * (1.0 - life);

  /* Great-circle proxy on unit sphere. */
  float ang = acos(clamp(dot(normalize(position), normalize(uEpicenter)), -1.0, 1.0));
  float wave = sin(ang * 18.0 - uQuakeAge * 9.0) * exp(-ang * 2.2) * envelope;
  pos += normal * wave * 0.045;
  vWave = wave;

  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uOcean;
uniform vec3 uLand;
uniform vec3 uIce;
uniform vec3 uNight;
uniform vec3 uFault;
uniform vec3 uLightDir;
uniform float uSlopMask;
uniform float uSkinMode; /* 0 default, 1 potato, 2 pink_sky, 3 hats */
uniform float uQuakeAmp;
uniform float uQuakeAge;
uniform float uQuakeDuration;
uniform vec3 uEpicenter;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying float vWave;

/* Cheap hash / value noise — procedural continents, no textures. */
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.05;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 light = normalize(uLightDir);

  /* Spherical UV from normal for stable continents while planet rotates. */
  float lon = atan(n.z, n.x);
  float lat = asin(clamp(n.y, -1.0, 1.0));
  vec2 sp = vec2(lon * 1.6 + 0.35, lat * 2.4);

  float landMask = smoothstep(0.42, 0.58, fbm(sp * 2.2));
  float iceMask = smoothstep(0.72, 0.92, abs(n.y)) * (0.55 + 0.45 * fbm(sp * 3.0));
  float coast = smoothstep(0.48, 0.55, landMask) * (1.0 - smoothstep(0.55, 0.62, landMask));

  vec3 landCol = uLand;
  vec3 oceanCol = uOcean;
  /* Skin swaps via uniforms only — no textures. */
  if (uSkinMode > 0.5 && uSkinMode < 1.5) {
    landCol = mix(uLand, vec3(0.72, 0.58, 0.28), 0.85); /* potato */
  } else if (uSkinMode > 1.5 && uSkinMode < 2.5) {
    oceanCol = mix(uOcean, vec3(0.55, 0.22, 0.42), 0.55); /* pink sky bleed */
  }

  vec3 albedo = mix(oceanCol, landCol, landMask);
  albedo = mix(albedo, uIce, iceMask);
  albedo = mix(albedo, uFault * 0.55 + albedo * 0.45, coast * 0.35);

  /* Slop glitch mask — darkens / posterizes bands. */
  float slopBand = step(0.55, fract(lat * 3.0 + lon + uTime * 0.02));
  albedo = mix(albedo, albedo * vec3(0.25, 0.22, 0.35), uSlopMask * slopBand);

  float ndl = max(dot(n, light), 0.0);
  float night = 1.0 - smoothstep(0.0, 0.35, ndl);
  float cityGlow = night * landMask * (0.35 + 0.65 * noise(sp * 28.0 + uTime * 0.05));

  vec3 lit = albedo * (0.12 + 0.88 * ndl);
  lit += uNight * cityGlow * 0.55;
  lit += uFault * coast * night * 0.12;
  if (uSkinMode > 2.5) {
    /* hats cue: warm rim flecks (instanced hats are separate) */
    lit += vec3(0.9, 0.7, 0.35) * landMask * night * 0.08;
  }

  float fresnel = pow(1.0 - max(dot(n, normalize(-vWorldPos)), 0.0), 3.0);
  vec3 fresCol = uSkinMode > 1.5 && uSkinMode < 2.5
    ? vec3(0.95, 0.45, 0.7)
    : vec3(0.35, 0.55, 0.85);
  lit += fresCol * fresnel * 0.22;

  /* Seismic rings + epicenter cracks (GDD quake FX). */
  float life = uQuakeDuration > 0.0
    ? clamp(uQuakeAge / uQuakeDuration, 0.0, 1.0)
    : 1.0;
  float qEnv = uQuakeAmp * (1.0 - life);
  float ang = acos(clamp(dot(n, normalize(uEpicenter)), -1.0, 1.0));
  float ring = abs(sin(ang * 22.0 - uQuakeAge * 10.0));
  ring = smoothstep(0.82, 1.0, ring) * exp(-ang * 1.6) * qEnv;
  float crack = (1.0 - smoothstep(0.0, 0.22 + uQuakeAmp * 0.18, ang))
    * qEnv
    * (0.45 + 0.55 * noise(sp * 40.0));
  lit += uFault * (ring * 1.4 + crack * 1.8 + abs(vWave) * 4.0);
  lit += vec3(1.0, 0.55, 0.25) * ring * 0.35;

  gl_FragColor = vec4(lit, 1.0);
}
`;

export function createPlanetMaterial() {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uOcean: { value: new Color("#0a2a4a") },
      uLand: { value: new Color("#1a4a3a") },
      uIce: { value: new Color("#d8ecff") },
      uNight: { value: new Color("#ffb06a") },
      uFault: { value: new Color("#ff6b4a") },
      uLightDir: { value: [0.55, 0.35, 0.75] },
      uSlopMask: { value: 0 },
      uSkinMode: { value: 0 },
      uQuakeAmp: { value: 0 },
      uQuakeAge: { value: 0 },
      uQuakeDuration: { value: 1 },
      uEpicenter: { value: new Vector3(0, 1, 0) },
    },
  });
}
