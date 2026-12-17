"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Mesh, ShaderMaterial } from "three";
import { Color } from "three";
import { createAtmosphereMaterial } from "./shaders/atmosphereMaterial";
import { useGraphicsStore } from "./store";

/** Fresnel atmosphere shell — cyan→violet rim; orange flare during quake. */
export function Atmosphere() {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(() => createAtmosphereMaterial(), []);
  const quakeAmp = useGraphicsStore((s) => s.quakeAmp);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);
  const skinKey = useGraphicsStore((s) => s.skinKey);

  useFrame(() => {
    const mat = material as ShaderMaterial;
    const age =
      quakeStartedAt > 0
        ? (performance.now() - quakeStartedAt) / Math.max(1, quakeDurationMs)
        : 1;
    const flare = quakeAmp * Math.max(0, 1 - age);
    mat.uniforms.uFlare.value = flare;
    mat.uniforms.uIntensity.value = 0.5 + flare * 0.35;

    if (skinKey === "pink_sky") {
      (mat.uniforms.uRimCool.value as Color).set("#ff7ab8");
      (mat.uniforms.uRimHot.value as Color).set("#ff4fa3");
    } else if (flare > 0.05) {
      (mat.uniforms.uRimCool.value as Color).set("#46A0FF");
      (mat.uniforms.uRimHot.value as Color).setRGB(
        1.0,
        0.43 + (1 - flare) * 0.2,
        0.24 + (1 - flare) * 0.5,
      );
    } else {
      (mat.uniforms.uRimCool.value as Color).set("#46A0FF");
      (mat.uniforms.uRimHot.value as Color).set("#7C5CFF");
    }

    if (meshRef.current) {
      meshRef.current.scale.setScalar(1.14 + flare * 0.05);
    }
  });

  return (
    <mesh ref={meshRef} scale={1.14}>
      <sphereGeometry args={[1, 64, 64]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
