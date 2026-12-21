import { footprint } from './cottage';

// Sample the whole sight line: both ends may be outdoors on opposite sides
// of the sunroom. Slide the cut planes rather than toggling entire storeys.
type Position = { x: number; y: number; z: number };
function smooth(distance: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (distance - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function cottageView(p: Position, eye: Position) {
  const d = footprint(p.x, p.z);
  const dx = eye.x - p.x,
    dz = eye.z - p.z;
  let nearest = d;
  for (let i = 1; i <= 12; i++) {
    nearest = Math.min(nearest, footprint(p.x + (dx * i) / 12, p.z + (dz * i) / 12));
  }
  // Leave the roof intact on approach; remove it fully at the threshold.
  // A slight slope keeps an entire flat ceiling from disappearing at once.
  const ceiling = p.y + 2.23 + 11 * smooth(d, 0.1, 1.95);
  const behind = 0.47 + 0.28 * smooth(d, 0, 1.5) + (Math.hypot(dx, dz) + 3) * smooth(nearest, 0.18, 1.4);
  return { ceiling, behind };
}
