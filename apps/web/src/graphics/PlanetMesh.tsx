"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Mesh, ShaderMaterial } from "three";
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

export function PlanetMesh({ quality, paused, spinSelf = true }: Props) {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(() => createPlanetMaterial(), []);
  const segments = QUALITY_SETTINGS[quality].planetSegments;
  const slopMask = useGraphicsStore((s) => s.slopMask);
  const skinKey = useGraphicsStore((s) => s.skinKey);

  useFrame((_, delta) => {
    if (paused) return;
    const mat = material as ShaderMaterial;
    mat.uniforms.uTime.value += delta;
    mat.uniforms.uSlopMask.value = slopMask;
    mat.uniforms.uSkinMode.value = skinModeValue(skinKey);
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
