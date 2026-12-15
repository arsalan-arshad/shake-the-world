"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Mesh, ShaderMaterial } from "three";
import { createPlanetMaterial } from "./shaders/planetMaterial";
import { QUALITY_SETTINGS, type QualityTier } from "./quality";

type Props = {
  quality: QualityTier;
  paused: boolean;
  /** When false, parent group owns spin (keeps lights glued). */
  spinSelf?: boolean;
};

export function PlanetMesh({ quality, paused, spinSelf = true }: Props) {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(() => createPlanetMaterial(), []);
  const segments = QUALITY_SETTINGS[quality].planetSegments;

  useFrame((_, delta) => {
    if (paused) return;
    const mat = material as ShaderMaterial;
    mat.uniforms.uTime.value += delta;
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
