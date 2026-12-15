"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  Color,
  DoubleSide,
  type InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  type Group,
} from "three";
import { useGraphicsStore } from "./store";

/** Procedural orbiting Algorithm — instanced spikes, no large assets. */
export function AlgorithmBoss({ paused }: { paused: boolean }) {
  const active = useGraphicsStore((s) => s.bossActive);
  const hpRatio = useGraphicsStore((s) => s.bossHpRatio);
  const group = useRef<Group>(null);
  const spikes = useRef<InstancedMesh>(null);
  const count = 24;
  const dummy = useMemo(() => new Object3D(), []);
  const mat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: new Color("#6b3cff"),
        emissive: new Color("#2a1040"),
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.4,
        side: DoubleSide,
      }),
    [],
  );

  useFrame(({ clock }, delta) => {
    if (paused || !active || !group.current) return;
    const t = clock.elapsedTime;
    group.current.rotation.y += delta * 0.35;
    group.current.position.x = Math.cos(t * 0.4) * 1.85;
    group.current.position.z = Math.sin(t * 0.4) * 1.85;
    group.current.position.y = Math.sin(t * 0.7) * 0.25;
    group.current.scale.setScalar(0.35 + 0.25 * Math.max(0.15, hpRatio));

    if (!spikes.current) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + t * 0.8;
      const r = 0.55 + 0.08 * Math.sin(t * 3 + i);
      dummy.position.set(Math.cos(a) * r, Math.sin(a * 2) * 0.2, Math.sin(a) * r);
      dummy.lookAt(0, 0, 0);
      dummy.scale.set(0.08, 0.08, 0.28 + 0.12 * Math.sin(t * 4 + i));
      dummy.updateMatrix();
      spikes.current.setMatrixAt(i, dummy.matrix);
    }
    spikes.current.instanceMatrix.needsUpdate = true;
    mat.emissiveIntensity = 0.35 + 0.45 * (1 - hpRatio);
  });

  if (!active) return null;

  return (
    <group ref={group}>
      <mesh>
        <icosahedronGeometry args={[0.35, 1]} />
        <meshStandardMaterial
          color="#3a1a5c"
          emissive="#a040ff"
          emissiveIntensity={0.4}
          wireframe
        />
      </mesh>
      <instancedMesh ref={spikes} args={[undefined, undefined, count]}>
        <coneGeometry args={[0.08, 0.35, 4]} />
        <primitive object={mat} attach="material" />
      </instancedMesh>
      {/* HP bar billboard-ish */}
      <mesh position={[0, 0.7, 0]}>
        <planeGeometry args={[0.8, 0.08]} />
        <meshBasicMaterial color="#1a1218" />
      </mesh>
      <mesh position={[-(0.4 * (1 - hpRatio)), 0.7, 0.01]} scale={[hpRatio, 1, 1]}>
        <planeGeometry args={[0.8, 0.06]} />
        <meshBasicMaterial color={hpRatio > 0.35 ? "#e8b44a" : "#c44a3a"} />
      </mesh>
    </group>
  );
}
