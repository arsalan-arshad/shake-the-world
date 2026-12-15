"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  PointsMaterial,
} from "three";
import { CITY_MARKERS } from "./cities";
import { latLngToVector3 } from "./geo";
import { QUALITY_SETTINGS, type QualityTier } from "./quality";
import { useGraphicsStore } from "./store";

type Props = {
  quality: QualityTier;
  paused: boolean;
  spinSelf?: boolean;
};

export function CityLights({ quality, paused, spinSelf = true }: Props) {
  const groupRef = useRef<Points>(null);
  const epicenterSlug = useGraphicsStore((s) => s.epicenterSlug);
  const size = QUALITY_SETTINGS[quality].cityPointSize;

  const { geometry, baseColors } = useMemo(() => {
    const count = CITY_MARKERS.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const foam = new Color("#ffd29a");
    const fault = new Color("#ff6b4a");
    const tmp = latLngToVector3(0, 0, 1.01);

    CITY_MARKERS.forEach((city, i) => {
      latLngToVector3(city.lat, city.lng, 1.022, tmp);
      positions[i * 3] = tmp.x;
      positions[i * 3 + 1] = tmp.y;
      positions[i * 3 + 2] = tmp.z;
      const c = city.slug === epicenterSlug ? fault : foam;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    });

    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("color", new BufferAttribute(colors, 3));
    return { geometry: geo, baseColors: colors.slice() };
  }, [epicenterSlug]);

  const material = useMemo(
    () =>
      new PointsMaterial({
        size,
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: true,
        sizeAttenuation: true,
        blending: AdditiveBlending,
      }),
    [size],
  );

  useFrame((state, delta) => {
    if (paused || !groupRef.current) return;
    if (spinSelf) {
      groupRef.current.rotation.y += delta * 0.06;
    }
    const t = state.clock.elapsedTime;
    const attr = geometry.getAttribute("color") as BufferAttribute;
    for (let i = 0; i < CITY_MARKERS.length; i++) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 2.2 + i * 1.7);
      attr.setXYZ(
        i,
        baseColors[i * 3]! * pulse,
        baseColors[i * 3 + 1]! * pulse,
        baseColors[i * 3 + 2]! * pulse,
      );
    }
    attr.needsUpdate = true;
  });

  return <points ref={groupRef} geometry={geometry} material={material} />;
}
