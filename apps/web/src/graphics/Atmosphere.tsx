"use client";

import { BackSide } from "three";

export function Atmosphere() {
  return (
    <mesh scale={1.08}>
      <sphereGeometry args={[1, 48, 48]} />
      <meshBasicMaterial
        color="#7ec8ff"
        transparent
        opacity={0.055}
        side={BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
