"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { CITY_MARKERS } from "./cities";
import { latLngToVector3 } from "./geo";
import { QUALITY_SETTINGS, type QualityTier } from "./quality";
import { useGraphicsStore } from "./store";

type Props = {
  quality: QualityTier;
  paused: boolean;
  spinSelf?: boolean;
};

const scratch = new Object3D();
const foam = new Color("#FFC85A");
const fault = new Color("#FF6E3C");
const hot = new Color("#fff4d6");

const cityVertex = /* glsl */ `
attribute vec3 instanceColorAttr;
varying vec3 vColor;
varying vec2 vUv;
void main() {
  vUv = uv;
  vColor = instanceColorAttr;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

const cityFragment = /* glsl */ `
varying vec3 vColor;
varying vec2 vUv;
uniform float uOpacity;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = length(p);
  float core = smoothstep(1.0, 0.0, d);
  float halo = smoothstep(1.0, 0.2, d);
  float a = (core * 0.95 + halo * 0.4) * uOpacity;
  if (a < 0.02) discard;
  gl_FragColor = vec4(vColor * (0.55 + core), a);
}
`;

/** Instanced glowing quads at city positions (GDD city lights). */
export function CityLights({ quality, paused, spinSelf = true }: Props) {
  const meshRef = useRef<InstancedMesh>(null);
  const colorAttrRef = useRef<InstancedBufferAttribute | null>(null);
  const epicenterSlug = useGraphicsStore((s) => s.epicenterSlug);
  const quakeAmp = useGraphicsStore((s) => s.quakeAmp);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);
  const size = QUALITY_SETTINGS[quality].cityPointSize;

  const { geometry, material, colorArray } = useMemo(() => {
    const geo = new PlaneGeometry(1, 1);
    const colors = new Float32Array(CITY_MARKERS.length * 3);
    for (let i = 0; i < CITY_MARKERS.length; i++) {
      colors[i * 3] = foam.r;
      colors[i * 3 + 1] = foam.g;
      colors[i * 3 + 2] = foam.b;
    }
    const attr = new InstancedBufferAttribute(colors, 3);
    attr.setUsage(DynamicDrawUsage);
    geo.setAttribute("instanceColorAttr", attr);
    colorAttrRef.current = attr;

    const mat = new ShaderMaterial({
      vertexShader: cityVertex,
      fragmentShader: cityFragment,
      uniforms: { uOpacity: { value: 0.95 } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: AdditiveBlending,
      side: DoubleSide,
    });

    return { geometry: geo, material: mat, colorArray: colors };
  }, []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const tmp = latLngToVector3(0, 0, 1.01);
    CITY_MARKERS.forEach((city, i) => {
      latLngToVector3(city.lat, city.lng, 1.028, tmp);
      scratch.position.copy(tmp);
      /* Face outward so quads read from orbit (not edge-on). */
      scratch.lookAt(tmp.x * 2, tmp.y * 2, tmp.z * 2);
      scratch.scale.setScalar(size * (city.slug === epicenterSlug ? 2.8 : 1.6));
      scratch.updateMatrix();
      mesh.setMatrixAt(i, scratch.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [epicenterSlug, size]);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh || paused) return;
    if (spinSelf) mesh.rotation.y += delta * 0.06;

    const t = state.clock.elapsedTime;
    const age =
      quakeStartedAt > 0
        ? (performance.now() - quakeStartedAt) / Math.max(1, quakeDurationMs)
        : 1;
    const qEnv = quakeAmp * Math.max(0, 1 - age);
    material.uniforms.uOpacity.value = 0.9 + qEnv * 0.45;

    const tmp = latLngToVector3(0, 0, 1.01);
    const attr = colorAttrRef.current;
    CITY_MARKERS.forEach((city, i) => {
      latLngToVector3(city.lat, city.lng, 1.028, tmp);
      scratch.position.copy(tmp);
      scratch.lookAt(tmp.x * 2, tmp.y * 2, tmp.z * 2);
      const isEpicenter = city.slug === epicenterSlug;
      const pulse = 0.78 + 0.22 * Math.sin(t * 2.4 + i * 1.7);
      const boost = isEpicenter ? 1.4 + qEnv * 1.2 : 1;
      scratch.scale.setScalar(size * (isEpicenter ? 2.8 : 1.6) * pulse * boost);
      scratch.updateMatrix();
      mesh.setMatrixAt(i, scratch.matrix);

      const base = isEpicenter ? fault : foam;
      const glow = isEpicenter && qEnv > 0.05 ? hot : base;
      const mix = isEpicenter ? Math.min(1, qEnv) : 0;
      colorArray[i * 3] = (base.r * (1 - mix) + glow.r * mix) * pulse;
      colorArray[i * 3 + 1] = (base.g * (1 - mix) + glow.g * mix) * pulse;
      colorArray[i * 3 + 2] = (base.b * (1 - mix) + glow.b * mix) * pulse;
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (attr) attr.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, CITY_MARKERS.length]}
      frustumCulled={false}
    />
  );
}
