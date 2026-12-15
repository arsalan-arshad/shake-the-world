import { Vector3 } from "three";

/** Convert geographic lat/lng (degrees) to a unit-sphere position (Y-up, +Z toward 0°E/0°N equator front). */
export function latLngToVector3(
  lat: number,
  lng: number,
  radius = 1,
  target = new Vector3(),
): Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return target.set(x, y, z);
}
