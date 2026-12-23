// World metres; the same curve drives the rendered beach and the walking limit.
export const surf = (z: number) =>
  -110 + 2 * Math.cos(z * 0.21) - 1.4 * Math.sin(z * 0.37);
export const onMap = (x: number, z: number) =>
  Math.hypot(x, z) <= 42 ||
  (x < -30 && Math.abs(z) <= 28 && x >= surf(z) + 0.8);
export function woods(x: number, z: number, base: number) {
  const distance = x - surf(z);
  const dune = Math.min(1, Math.max(0, (distance - 6) / 13));
  const floor = 0.12 + 0.055 * distance;
  return floor + (base + 0.36 * Math.sin(0.21 * x + 0.32 * z) - floor) * dune;
}
