"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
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
  const { camera } = useThree();
  const target = useMemo(() => {
    if (!epicenterSlug) return null;
    const city = CITY_MARKERS.find((c) => c.slug === epicenterSlug);
    if (!city) return null;
    return latLngToVector3(city.lat, city.lng, 2.6);
  }, [epicenterSlug]);

  useFrame((_, delta) => {
    if (paused || !target) return;
    camera.position.lerp(target, 1 - Math.exp(-delta * 1.4));
    camera.lookAt(0, 0, 0);
  });

  return null;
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
  const settings = QUALITY_SETTINGS[quality];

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
      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={2.1}
        maxDistance={5.5}
        autoRotate={!paused}
        autoRotateSpeed={0.25}
        rotateSpeed={0.55}
      />
      {settings.bloom ? (
        <EffectComposer>
          <Bloom
            intensity={0.45}
            luminanceThreshold={0.55}
            luminanceSmoothing={0.4}
            mipmapBlur
          />
        </EffectComposer>
      ) : null}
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
    // Warm store epicenter stub so Phase 6 can call setEpicenterSlug.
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
