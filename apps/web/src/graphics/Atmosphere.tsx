"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { BackSide, type Mesh, type MeshBasicMaterial } from "three";
import { useGraphicsStore } from "./store";

export function Atmosphere() {
  const matRef = useRef<MeshBasicMaterial>(null);
  const meshRef = useRef<Mesh>(null);
  const quakeAmp = useGraphicsStore((s) => s.quakeAmp);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);

  useFrame(() => {
    const mat = matRef.current;
    if (!mat) return;
    const age =
      quakeStartedAt > 0
        ? (performance.now() - quakeStartedAt) / Math.max(1, quakeDurationMs)
        : 1;
    const flare = quakeAmp * Math.max(0, 1 - age);
    mat.opacity = 0.035 + flare * 0.09;
    mat.color.setRGB(0.49 + flare * 0.5, 0.78 - flare * 0.35, 1 - flare * 0.55);
    if (meshRef.current) {
      const s = 1.12 + flare * 0.04;
      meshRef.current.scale.setScalar(s);
    }
  });

  return (
    <mesh ref={meshRef} scale={1.12}>
      <sphereGeometry args={[1, 48, 48]} />
      <meshBasicMaterial
        ref={matRef}
        color="#7ec8ff"
        transparent
        opacity={0.035}
        side={BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
