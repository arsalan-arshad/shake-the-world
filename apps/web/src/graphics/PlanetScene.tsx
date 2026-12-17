"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Vignette,
} from "@react-three/postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { Group } from "three";
import { Vector2 } from "three";
import { AlgorithmBoss } from "./AlgorithmBoss";
import { Atmosphere } from "./Atmosphere";
import { CityLights } from "./CityLights";
import { CITY_MARKERS } from "./cities";
import { latLngToVector3 } from "./geo";
import { PlanetMesh } from "./PlanetMesh";
import { QUALITY_SETTINGS, type QualityTier } from "./quality";
import { useGraphicsStore } from "./store";

type SceneProps = {
  quality: QualityTier;
  paused: boolean;
};

function EpicenterFocus({ paused }: { paused: boolean }) {
  const epicenterSlug = useGraphicsStore((s) => s.epicenterSlug);
  const quakeAmp = useGraphicsStore((s) => s.quakeAmp);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);
  const { camera } = useThree();
  const basePos = useRef(camera.position.clone());
  const target = useMemo(() => {
    if (!epicenterSlug) return null;
    const city = CITY_MARKERS.find((c) => c.slug === epicenterSlug);
    if (!city) return null;
    return latLngToVector3(city.lat, city.lng, 2.6);
  }, [epicenterSlug]);

  useFrame((_, delta) => {
    if (paused) return;
    if (target) {
      camera.position.lerp(target, 1 - Math.exp(-delta * 1.4));
      basePos.current.copy(camera.position);
    }

    const age =
      quakeStartedAt > 0
        ? (performance.now() - quakeStartedAt) / Math.max(1, quakeDurationMs)
        : 1;
    const shake = quakeAmp * Math.max(0, 1 - age);
    if (shake > 0.01) {
      const t = performance.now() * 0.04;
      camera.position.x = basePos.current.x + Math.sin(t * 1.7) * shake * 0.08;
      camera.position.y = basePos.current.y + Math.cos(t * 2.1) * shake * 0.06;
      camera.position.z = basePos.current.z + Math.sin(t * 1.3) * shake * 0.04;
    }
    camera.lookAt(0, 0, 0);
  });

  return null;
}

function QuakeDecay({ paused }: { paused: boolean }) {
  const clearQuake = useGraphicsStore((s) => s.clearQuake);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);
  const bloomBoost = useGraphicsStore((s) => s.bloomBoost);

  useFrame(() => {
    if (paused || quakeStartedAt <= 0) return;
    const age = performance.now() - quakeStartedAt;
    if (age > quakeDurationMs + 200 && bloomBoost > 0) {
      clearQuake();
    }
  });

  return null;
}

function ImpactFx({ quality }: { quality: QualityTier }) {
  const bloomBoost = useGraphicsStore((s) => s.bloomBoost);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);
  const [impact, setImpact] = useState(0);
  const offset = useMemo(() => new Vector2(0.0008, 0.0008), []);

  useFrame(() => {
    const age =
      quakeStartedAt > 0
        ? (performance.now() - quakeStartedAt) / Math.max(1, quakeDurationMs)
        : 1;
    const next = bloomBoost * Math.max(0, 1 - age);
    setImpact((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
  });

  if (!QUALITY_SETTINGS[quality].bloom) return null;

  offset.set(0.0008 * (1 + impact * 8), 0.0008 * (1 + impact * 8));

  return (
    <EffectComposer>
      <Bloom
        intensity={0.45 + impact * 1.4}
        luminanceThreshold={0.55 - impact * 0.2}
        luminanceSmoothing={0.4}
        mipmapBlur
      />
      {impact > 0.08 ? <ChromaticAberration offset={offset} /> : null}
      <Vignette offset={0.25} darkness={0.55 + impact * 0.25} />
    </EffectComposer>
  );
}

function RotatingWorld({ quality, paused }: SceneProps) {
  const groupRef = useRef<Group>(null);

  useFrame((_, delta) => {
    if (paused || !groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.06;
  });

  return (
    <group ref={groupRef}>
      <PlanetMesh quality={quality} paused={paused} spinSelf={false} />
      <CityLights quality={quality} paused={paused} spinSelf={false} />
      {QUALITY_SETTINGS[quality].atmosphere ? <Atmosphere /> : null}
    </group>
  );
}

function SceneContents({ quality, paused }: SceneProps) {
  const quakeAmp = useGraphicsStore((s) => s.quakeAmp);

  return (
    <>
      <color attach="background" args={["#050a12"]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[4, 2, 3]} intensity={1.35} color="#e8f1ff" />
      <Stars
        radius={80}
        depth={40}
        count={quality === "low" ? 400 : quality === "mid" ? 900 : 1600}
        factor={3}
        saturation={0}
        fade
        speed={paused ? 0 : 0.4}
      />
      <RotatingWorld quality={quality} paused={paused} />
      <AlgorithmBoss paused={paused} />
      <EpicenterFocus paused={paused} />
      <QuakeDecay paused={paused} />
      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={2.1}
        maxDistance={5.5}
        autoRotate={!paused && quakeAmp < 0.15}
        autoRotateSpeed={0.25}
        rotateSpeed={0.55}
      />
      <ImpactFx quality={quality} />
    </>
  );
}

type PlanetCanvasProps = {
  quality: QualityTier;
  paused: boolean;
  className?: string;
};

export function PlanetCanvas({ quality, paused, className }: PlanetCanvasProps) {
  const settings = QUALITY_SETTINGS[quality];

  useEffect(() => {
    void useGraphicsStore.getState().epicenterSlug;
  }, []);

  return (
    <Canvas
      className={className}
      dpr={settings.dpr}
      gl={{
        antialias: settings.antialias,
        powerPreference: quality === "high" ? "high-performance" : "default",
        alpha: false,
      }}
      camera={{ position: [0, 0.35, 2.85], fov: 42, near: 0.1, far: 200 }}
      frameloop={paused ? "demand" : "always"}
      onCreated={({ gl }) => {
        gl.setClearColor("#050a12");
      }}
    >
      <Suspense fallback={null}>
        <SceneContents quality={quality} paused={paused} />
      </Suspense>
    </Canvas>
  );
}
