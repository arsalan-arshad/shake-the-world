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
varying vec3 vObjNormal;

void main() {
  vUv = uv;
  vObjNormal = normalize(normal);
  vNormal = normalize(normalMatrix * normal);

  vec3 pos = position;
  float life = uQuakeDuration > 0.0
    ? clamp(uQuakeAge / uQuakeDuration, 0.0, 1.0)
    : 1.0;
  float envelope = uQuakeAmp * (1.0 - life) * (1.0 - life);

  /* Great-circle proxy on unit sphere. */
  float ang = acos(clamp(dot(normalize(position), normalize(uEpicenter)), -1.0, 1.0));
  float wave = sin(ang * 18.0 - uQuakeAge * 9.0) * exp(-ang * 2.2) * envelope;
  /* Secondary slower ripple for magnitude readability. */
  wave += sin(ang * 9.0 - uQuakeAge * 4.5) * exp(-ang * 1.4) * envelope * 0.45;
  pos += normal * wave * 0.055;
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
varying vec3 vObjNormal;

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

/* Cheap Voronoi edge distance for epicenter cracks. */
float voronoiEdge(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float md = 8.0;
  float md2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash(i + g), hash(i + g + vec2(17.0, 9.0)));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) {
        md2 = md;
        md = d;
      } else if (d < md2) {
        md2 = d;
      }
    }
  }
  return sqrt(md2) - sqrt(md);
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 on = normalize(vObjNormal);
  vec3 light = normalize(uLightDir);
  vec3 viewDir = normalize(cameraPosition - vWorldPos);

  /* Spherical UV from object normal — stable continents while planet rotates. */
  float lon = atan(on.z, on.x);
  float lat = asin(clamp(on.y, -1.0, 1.0));
  vec2 sp = vec2(lon * 1.6 + 0.35, lat * 2.4);

  float landMask = smoothstep(0.42, 0.58, fbm(sp * 2.2));
  float iceMask = smoothstep(0.72, 0.92, abs(on.y)) * (0.55 + 0.45 * fbm(sp * 3.0));
  float coast = smoothstep(0.48, 0.55, landMask) * (1.0 - smoothstep(0.55, 0.62, landMask));
  float mountains = landMask * smoothstep(0.55, 0.78, fbm(sp * 5.5));

  vec3 landCol = uLand;
  vec3 oceanCol = uOcean;
  if (uSkinMode > 0.5 && uSkinMode < 1.5) {
    landCol = mix(uLand, vec3(0.72, 0.58, 0.28), 0.85); /* potato */
  } else if (uSkinMode > 1.5 && uSkinMode < 2.5) {
    oceanCol = mix(uOcean, vec3(0.55, 0.22, 0.42), 0.55); /* pink sky bleed */
  }

  vec3 albedo = mix(oceanCol, landCol, landMask);
  albedo = mix(albedo, landCol * 1.15, mountains * 0.35);
  albedo = mix(albedo, uIce, iceMask);
  albedo = mix(albedo, uFault * 0.55 + albedo * 0.45, coast * 0.35);

  /* Slop glitch mask — darkens / posterizes bands. */
  float slopBand = step(0.55, fract(lat * 3.0 + lon + uTime * 0.02));
  albedo = mix(albedo, albedo * vec3(0.25, 0.22, 0.35), uSlopMask * slopBand);

  float ndl = max(dot(n, light), 0.0);
  float wrap = max(dot(n, light) * 0.5 + 0.5, 0.0);
  float night = 1.0 - smoothstep(0.0, 0.38, ndl);
  float terminator = exp(-pow((ndl - 0.12) * 7.0, 2.0));

  /* Specular ocean glints on day side. */
  vec3 halfV = normalize(light + viewDir);
  float spec = pow(max(dot(n, halfV), 0.0), 48.0) * (1.0 - landMask) * ndl;

  /* Clustered city glow on night-side land. */
  float cityNoise = noise(sp * 28.0 + uTime * 0.05);
  float cityClusters = smoothstep(0.55, 0.85, fbm(sp * 14.0));
  float cityGlow = night * landMask * cityClusters * (0.35 + 0.65 * cityNoise);

  vec3 lit = albedo * (0.08 + 0.55 * wrap + 0.45 * ndl);
  lit += vec3(1.0, 0.55, 0.28) * terminator * 0.18;
  lit += vec3(0.75, 0.9, 1.0) * spec * 0.55;
  lit += uNight * cityGlow * 0.85;
  lit += uFault * coast * night * 0.14;
  if (uSkinMode > 2.5) {
    lit += vec3(0.9, 0.7, 0.35) * landMask * night * 0.08;
  }

  float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  vec3 fresCol = uSkinMode > 1.5 && uSkinMode < 2.5
    ? vec3(0.95, 0.45, 0.7)
    : vec3(0.27, 0.63, 1.0);
  lit += fresCol * fresnel * 0.28;

  /* Seismic rings + Voronoi cracks (GDD quake FX). */
  float life = uQuakeDuration > 0.0
    ? clamp(uQuakeAge / uQuakeDuration, 0.0, 1.0)
    : 1.0;
  float qEnv = uQuakeAmp * (1.0 - life);
  float ang = acos(clamp(dot(on, normalize(uEpicenter)), -1.0, 1.0));
  float ring = abs(sin(ang * 22.0 - uQuakeAge * 10.0));
  ring = smoothstep(0.78, 1.0, ring) * exp(-ang * 1.5) * qEnv;
  float ring2 = abs(sin(ang * 11.0 - uQuakeAge * 5.0));
  ring2 = smoothstep(0.85, 1.0, ring2) * exp(-ang * 1.1) * qEnv * 0.65;

  float crackMask = (1.0 - smoothstep(0.0, 0.28 + uQuakeAmp * 0.22, ang)) * qEnv;
  float voro = smoothstep(0.02, 0.08, voronoiEdge(sp * 18.0 + uEpicenter.xy * 3.0));
  float crack = crackMask * voro * (0.55 + 0.45 * noise(sp * 40.0));

  lit += uFault * (ring * 1.65 + ring2 * 1.1 + crack * 2.4 + abs(vWave) * 4.2);
  lit += vec3(1.0, 0.55, 0.25) * (ring + ring2) * 0.45;
  lit += vec3(1.0, 0.92, 0.75) * crack * 0.55;

  gl_FragColor = vec4(lit, 1.0);
}
`;

export function createPlanetMaterial() {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uOcean: { value: new Color("#061828") },
      uLand: { value: new Color("#1a4a3a") },
      uIce: { value: new Color("#d8ecff") },
      uNight: { value: new Color("#FFC85A") },
      uFault: { value: new Color("#FF6E3C") },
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
