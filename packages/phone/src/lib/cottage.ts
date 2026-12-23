// Cottage03, Blender +Y maps to Three -Z. The meadow origin of the front door is (-3,-17).
export const floorY = 1.92;
type Spot = { x: number; z: number; y?: number };
export const upper = (p: Spot) =>
  (p.y ?? 0) > floorY + 0.24 && Math.abs(p.x + 3) < 5 && Math.abs(p.z + 21) < 4;
export const stairs = (x: number, z: number) => Math.abs(x + 3) <= 0.46 && z + 21 >= -2.52 && z + 21 <= 1.9;
export const footprint = (x: number, z: number) =>
  Math.min(
    Math.max(Math.abs(x + 3) - 5, Math.abs(z + 21) - 4),
    Math.max(Math.abs(x + 1.5) - 10.6, Math.abs(z + 21) - 2.55),
  );
// Ground floor only; coordinates relative to the cottage centre.
export function denFurniture(u: number, v: number) {
  return u < -1.2 && u > -4.85 && (
    (u > -2.49 && Math.abs(v + 0.1) < 1.42) || // velvet sofa
    (u < -3.88 && Math.abs(v + 2.06) < 0.73) || // record cabinet
    (v < -2.94 && v > -3.9) // bookcases
  );
}
export function bloomFurniture(u: number, v: number) {
  return u < -5.4 && u > -8.95 && Math.abs(v) < 2.47 && (
    (u > -7.72 && v < -0.91) || // cream sofa
    Math.hypot(u + 6.56, v + 0.02) < 0.75 || // tea table
    Math.hypot(u + 7.25, v - 1.69) < 0.63 || // wicker chair
    Math.hypot(u + 8.39, v + 0.12) < 0.55 || // lemon tree
    Math.hypot(u + 7.99, v + 1.22) < 0.48 ||
    Math.hypot(u + 5.62, v - 1.96) < 0.5
  );
}
export function kitchenFurniture(u: number, v: number) {
  return u > 1.05 && u < 4.91 && Math.abs(v) < 3.95 && (
    v < -2.77 || // farmhouse sink and counters
    (u > 3.79 && v < -.85) || // range and basket
    (Math.abs(u - 3.92) < .64 && Math.abs(v - 2.29) < .92) ||
    (Math.abs(Math.abs(v - 2.29) - 1.05) < .5 && Math.abs(u - 3.92) < .54)
  );
}
// Upstairs only. Keep the east-west lane from the landing clear.
export function bathFurniture(u: number, v: number) {
  return u > 1.95 && u < 4.95 && v < -.08 && v > -3.92 && (
    (v < -2.68 && u < 4.12) || // clawfoot tub and fern
    (v < -2.83 && u > 3.96) || // high tank
    Math.hypot(u - 3.87, v + 2.64) < .39 || // tea stool
    (v > -1.06 && u < 3.68) || // dresser
    (v > -1.32 && u > 3.71) // shower
  );
}
export function bedroomFurniture(u: number, v: number) {
  return u > -4.95 && u < -2.52 && v > .08 && v < 3.9 &&
    (Math.abs(v - 2) < 1.04 || (u < -4.13 && Math.abs(v - 2) < 1.56));
}
export function roomBlocked(x: number, z: number, high = false) {
  const u = x + 3,
    v = z + 21,
    a = Math.abs(u),
    b = Math.abs(v);
  if (high) {
    if (bedroomFurniture(u, v) || bathFurniture(u, v)) return true;
    if (a > 4.49 || b > 3.56) return true;
    if (a <= 0.46 && v <= 1.65) return false;
    if (a < 1.14 && v > -2.85 && v < 2.27) return true;
    if (a > 1.45 && a < 2.25 && (Math.abs(b - 1.925) > 0.32 || (u < 0 && v < 0))) return true;
    return a >= 1.45 && (b < 0.4 || (u < 0 && v < 0));
  }
  if (stairs(x, z) || (a <= 0.46 && v > 1.89 && v < 2.3)) return false;
  if (a < 1.2 && v > -3.95 && v < 2.23) return true;
  if (a < 1.45 && v > 1.97 && v < 2.28 && a > 0.46) return true;
  if (a < 5.4 && b < 4.4) {
    if (b > 3.55) return v < 0 || a > 0.71;
    if (a > 4.55) return b > 0.59;
    if (denFurniture(u, v) || kitchenFurniture(u, v)) return true;
    if (u < -1.53 && u > -4.28 && v < -2.79) return true;
    return a > 0.65 && a < 1.45 && Math.abs(b - 1.54) < 0.77;
  }
  if (u < -4.55 && u > -9.52 && b < 2.96) {
    const d = Math.hypot(Math.min(0, u + 6.55), v);
    return bloomFurniture(u, v) || (d > 2.05 && d < 2.96);
  }
  if (u > 5.39 && u < 7.6) {
    return Math.abs(b - 1.24) < 0.46 || (u < 5.8 && b > 0.8 && b < 1.72);
  }
  if (u >= 7.6 && u < 12.45 && b < 2.91) {
    if (u < 8.44) return b > 0.68;
    if (u > 11.56 || v < -2.03) return true;
    if (v > 2.03) return Math.abs(u - 10) > 0.83;
    return (u > 9.6 && v < -0.02) || (Math.abs(u - 9.8) < 0.84 && Math.abs(v - 1.22) < 0.54);
  }
  return a > 0.73 && a < 5.35 && v >= 4.4 && v < 5.45;
}
export function elevation(x: number, z: number, high: boolean, terrain: number) {
  const u = x + 3,
    v = z + 21;
  if (stairs(x, z)) return floorY + (3 * (1.9 - v)) / 4.42;
  if (high) return floorY + 3;
  if (Math.abs(u) < 1.1 && v > 4 && v < 5.32)
    return floorY - 0.42 * Math.min(1, Math.max(0, (v - 4.28) / 1.04));
  if (footprint(x, z) <= 0) {
    if (u > 5 && u < 8 && Math.abs(v) > 1.35) return terrain;
    if (u < -6.55 && Math.hypot(u + 6.55, v) > 2.5) return terrain;
    return floorY;
  }
  return terrain;
}
export function roomName(x: number, z: number, high: boolean) {
  const u = x + 3,
    v = z + 21;
  if (stairs(x, z)) return 'Stairs';
  if (high) return Math.abs(u) < 1.86 ? 'Landing' : u < 0 ? 'Bedroom' : v < 0 ? 'Bath' : 'Craft room';
  if (footprint(x, z) > 0) return '';
  return u < -5
    ? 'Sunroom'
    : u > 8
      ? 'Forge'
      : u > 5
        ? 'Walkway'
        : u > 1
          ? 'Kitchen'
          : u < -1
            ? 'Den'
            : 'Home';
}
