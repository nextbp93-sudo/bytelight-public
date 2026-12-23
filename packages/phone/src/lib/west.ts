// World metres; the same curve drives the rendered beach and the walking limit.
export const surf = (z: number) =>
  -110 + 2 * Math.cos(z * 0.21) - 1.4 * Math.sin(z * 0.37);
export const onMap = (x: number, z: number) =>
  Math.hypot(x, z) <= 42 ||
  (z < -30 && z >= -111 && Math.abs(x) <= 27) ||
  (x > 30 && x <= 105 && Math.abs(z) <= 28) ||
  (x < -30 && Math.abs(z) <= 28 && x >= surf(z) + 0.8);
export function woods(x: number, z: number, base: number) {
  const distance = x - surf(z);
  const dune = Math.min(1, Math.max(0, (distance - 6) / 13));
  const floor = 0.12 + 0.055 * distance;
  return floor + (base + 0.36 * Math.sin(0.21 * x + 0.32 * z) - floor) * dune;
}

export function highland(x: number, z: number, hills: number) {
  const rise = Math.min(1, Math.max(0, (-z - 49) / 57));
  const pass = x - 8 * Math.sin((z + 55) * 0.115);
  const shoulder = Math.min(1, Math.max(0, (Math.abs(pass) - 3) / 24));
  const rock =
    10 + 3 * Math.sin(x * 0.23 + z * 0.31) + 2 * Math.cos(x * 0.39 - z * 0.09);
  const blend = Math.min(1, rise * 9);
  return (
    hills * (1 - blend) +
    blend *
      (1.4 +
        rise * (15 + rock * shoulder * shoulder) +
        0.48 * Math.sin(x * 0.24 + z * 0.28))
  );
}
export function prairie(x: number, z: number, base: number) {
  const mix = Math.min(1, (x - 49) / 12);
  return (
    base * (1 - mix) +
    mix *
      (2.1 + 1.25 * Math.sin(x * 0.143 + z * 0.063) + 0.54 * Math.cos(z * 0.25))
  );
}
export function region(x: number, z: number) {
  if (z < -42) return 'Crown Peaks';
  if (x > 42) return 'Wildlands';
  if (x < -92) return 'Glass Coast';
  if (x < -42) return 'Heartwood';
  return '';
}
