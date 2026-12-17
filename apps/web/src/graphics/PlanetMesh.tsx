"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Mesh, ShaderMaterial } from "three";
import { Vector3 } from "three";
import { CITY_MARKERS } from "./cities";
import { latLngToVector3 } from "./geo";
import { createPlanetMaterial } from "./shaders/planetMaterial";
import { QUALITY_SETTINGS, type QualityTier } from "./quality";
import { useGraphicsStore } from "./store";

type Props = {
  quality: QualityTier;
  paused: boolean;
  /** When false, parent group owns spin (keeps lights glued). */
  spinSelf?: boolean;
};

function skinModeValue(key: string): number {
  if (key === "potato") return 1;
  if (key === "pink_sky") return 2;
  if (key === "hats") return 3;
  return 0;
}

const epicenterVec = new Vector3(0, 1, 0);

export function PlanetMesh({ quality, paused, spinSelf = true }: Props) {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(() => createPlanetMaterial(), []);
  const segments = QUALITY_SETTINGS[quality].planetSegments;
  const slopMask = useGraphicsStore((s) => s.slopMask);
  const skinKey = useGraphicsStore((s) => s.skinKey);
  const epicenterSlug = useGraphicsStore((s) => s.epicenterSlug);
  const quakeAmp = useGraphicsStore((s) => s.quakeAmp);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);

  useFrame((_, delta) => {
    if (paused) return;
    const mat = material as ShaderMaterial;
    mat.uniforms.uTime.value += delta;
    mat.uniforms.uSlopMask.value = slopMask;
    mat.uniforms.uSkinMode.value = skinModeValue(skinKey);
    mat.uniforms.uQuakeAmp.value = quakeAmp;
    mat.uniforms.uQuakeDuration.value = Math.max(0.001, quakeDurationMs / 1000);
    mat.uniforms.uQuakeAge.value =
      quakeStartedAt > 0
        ? Math.max(0, (performance.now() - quakeStartedAt) / 1000)
        : 99;

    const city = CITY_MARKERS.find((c) => c.slug === epicenterSlug);
    if (city) {
      const v = latLngToVector3(city.lat, city.lng, 1);
      epicenterVec.copy(v);
    } else {
      epicenterVec.set(0, 1, 0);
    }
    (mat.uniforms.uEpicenter.value as Vector3).copy(epicenterVec);

    if (spinSelf && meshRef.current) {
      meshRef.current.rotation.y += delta * 0.06;
    }
  });

  return (
    <mesh ref={meshRef} castShadow={false} receiveShadow={false}>
      <sphereGeometry args={[1, segments, segments]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
