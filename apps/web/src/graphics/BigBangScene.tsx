"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Suspense, useMemo, useRef } from "react";
import {
  Color,
  type Group,
  type InstancedMesh,
  Object3D,
  Vector3,
} from "three";

type Frame = {
  phase: string;
  shardBurst: number;
  flash: number;
};

type Props = {
  frame: Frame;
  shardCount: number;
  className?: string;
};

const scratch = new Object3D();

function ShatterPlanet({
  frame,
  shardCount,
}: {
  frame: Frame;
  shardCount: number;
}) {
  const planetRef = useRef<Group>(null);
  const shardsRef = useRef<InstancedMesh>(null);
  const dirs = useMemo(() => {
    const out: Vector3[] = [];
    for (let i = 0; i < shardCount; i++) {
      const u = (i + 0.5) / shardCount;
      const lon = u * Math.PI * 2;
      const lat = Math.asin(2 * ((i * 0.618) % 1) - 1);
      out.push(
        new Vector3(
          Math.cos(lat) * Math.cos(lon),
          Math.sin(lat),
          Math.cos(lat) * Math.sin(lon),
        ).normalize(),
      );
    }
    return out;
  }, [shardCount]);

  useFrame((_, delta) => {
    if (planetRef.current) {
      planetRef.current.rotation.y += delta * 0.35;
      const scale =
        frame.phase === "fade" || frame.phase === "new_planet"
          ? 0.15 + (1 - frame.shardBurst) * 0.2
          : 1 + frame.shardBurst * 0.35;
      planetRef.current.scale.setScalar(Math.max(0.05, scale));
      planetRef.current.visible = frame.phase !== "shatter" || frame.shardBurst < 0.85;
    }

    const mesh = shardsRef.current;
    if (!mesh) return;
    const burst = frame.shardBurst;
    for (let i = 0; i < shardCount; i++) {
      const dir = dirs[i]!;
      const dist = 1.05 + burst * (1.8 + (i % 5) * 0.35);
      scratch.position.copy(dir).multiplyScalar(dist);
      scratch.scale.setScalar(0.04 + burst * 0.08 + (i % 3) * 0.01);
      scratch.rotation.set(burst * i * 0.2, burst * i * 0.15, burst * 1.2);
      scratch.updateMatrix();
      mesh.setMatrixAt(i, scratch.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = burst > 0.02;
  });

  const coreColor =
    frame.phase === "new_planet"
      ? new Color("#3a8f6a")
      : frame.phase === "survives"
        ? new Color("#2a6a8a")
        : new Color("#1a4a3a");

  return (
    <>
      <group ref={planetRef}>
        <mesh>
          <sphereGeometry args={[1, 48, 48]} />
          <meshStandardMaterial
            color={coreColor}
            emissive={frame.flash > 0.05 ? "#ffb06a" : "#0a2a4a"}
            emissiveIntensity={0.2 + frame.flash * 2.5}
            roughness={0.65}
            metalness={0.15}
          />
        </mesh>
        <mesh scale={1.08}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshBasicMaterial
            color={frame.flash > 0.2 ? "#ff8a4a" : "#7ec8ff"}
            transparent
            opacity={0.06 + frame.flash * 0.25}
            depthWrite={false}
          />
        </mesh>
      </group>
      <instancedMesh ref={shardsRef} args={[undefined, undefined, shardCount]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#e8b44a"
          emissive="#ff6b4a"
          emissiveIntensity={0.8 + frame.flash}
          roughness={0.4}
        />
      </instancedMesh>
      {frame.phase === "shockwave" || frame.flash > 0.4 ? (
        <mesh scale={1.2 + frame.shardBurst * 2.5}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshBasicMaterial
            color="#fff8e8"
            transparent
            opacity={Math.max(0, frame.flash * 0.35)}
            depthWrite={false}
          />
        </mesh>
      ) : null}
    </>
  );
}

function Scene({ frame, shardCount }: { frame: Frame; shardCount: number }) {
  return (
    <>
      <color attach="background" args={["#050508"]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 2, 4]} intensity={1.4} color="#ffe8c8" />
      <pointLight
        position={[0, 0, 2]}
        intensity={1 + frame.flash * 4}
        color="#ffb06a"
      />
      <ShatterPlanet frame={frame} shardCount={shardCount} />
      <EffectComposer>
        <Bloom
          intensity={0.5 + frame.flash * 2}
          luminanceThreshold={0.35}
          mipmapBlur
        />
      </EffectComposer>
    </>
  );
}

/** R3F Big Bang cinematic — crack → shatter → flash → new planet. */
export function BigBangCanvas({ frame, shardCount, className }: Props) {
  return (
    <Canvas
      className={className}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.2, 3.2], fov: 42 }}
      gl={{ antialias: true, alpha: false }}
      onCreated={({ gl }) => gl.setClearColor("#050508")}
    >
      <Suspense fallback={null}>
        <Scene frame={frame} shardCount={shardCount} />
      </Suspense>
    </Canvas>
  );
}
