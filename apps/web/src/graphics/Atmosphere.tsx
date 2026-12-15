"use client";

import { BackSide } from "three";

export function Atmosphere() {
  return (
    <mesh scale={1.12}>
      <sphereGeometry args={[1, 48, 48]} />
      <meshBasicMaterial
        color="#7ec8ff"
        transparent
        opacity={0.035}
        side={BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
