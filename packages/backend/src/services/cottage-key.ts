import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

type Point = { x: number; y: number; z: number };
type Save = {
  people: Point[];
  active: number;
  seats: number;
  sleepers: number;
  silk: number;
  lamps: number;
  mask: number;
  heading: number;
  pitch: number;
  yaw: number;
  parked: boolean;
};
function valid(s: Save) {
  return (
    s &&
    JSON.stringify(s).length < 2048 &&
    Array.isArray(s.people) &&
    s.people.length === 2 &&
    s.people.every(
      (p) =>
        p &&
        [p.x, p.y, p.z].every(Number.isFinite) &&
        (Math.hypot(p.x, p.z) <= 42 ||
          (p.z >= -111 && p.z < -30 && Math.abs(p.x) <= 27) ||
          (p.x > 30 && p.x <= 105 && Math.abs(p.z) <= 28) ||
          (p.x >= -114 && p.x < -30 && Math.abs(p.z) <= 28)) &&
        p.y >= -2 &&
        p.y <= (p.z < -42 ? 36 : 5),
    ) &&
    [s.heading, s.pitch, s.yaw].every(Number.isFinite) &&
    s.pitch >= -0.48 &&
    s.pitch <= 1.12 &&
    [0, 1].includes(s.active) &&
    [s.seats, s.sleepers, s.silk, s.lamps].every((n) =>
      [0, 1, 2, 3].includes(n),
    ) &&
    Number.isInteger(s.mask) &&
    s.mask >= 0 &&
    s.mask <= 63 &&
    typeof s.parked === 'boolean'
  );
}
type RecordState = {
  version: string;
  seq: number;
  until: number;
  seeded: boolean;
  save: Save | null;
};
// Both doors run in the same backend. No await between checking ownership and atomic rename.
export function cottageKey(file: string) {
  return function exchange(
    phone: boolean,
    b: {
      op: string;
      version?: string;
      seq: number;
      save: Save;
      previous?: string;
    },
    now = Date.now(),
  ) {
    const state: RecordState = existsSync(file)
      ? JSON.parse(readFileSync(file, 'utf8'))
      : { version: 'empty', seq: 0, until: 0, seeded: false, save: null };
    function commit(next: RecordState) {
      writeFileSync(file + '.next', JSON.stringify(next), { mode: 0o600 });
      renameSync(file + '.next', file);
      return next;
    }
    if (phone && b.op === 'open' && valid(b.save)) {
      let save = state.save ?? b.save;
      // First phone supplies the old private bookmark. Import only Ash from a pre-seed visit.
      if (!state.seeded && state.save) {
        save = {
          ...b.save,
          people: [b.save.people[0], save.people[1]],
          heading: save.heading,
          seats: (b.save.seats & 1) | (save.seats & 2),
          sleepers: (b.save.sleepers & 1) | (save.sleepers & 2),
        };
      } else if (
        state.seeded &&
        b.previous === state.version &&
        Number.isSafeInteger(b.seq) &&
        b.seq > state.seq
      )
        save = b.save;
      return commit({
        save,
        version: randomUUID(),
        seq: 0,
        until: now + 30000,
        seeded: true,
      });
    }
    if (
      phone &&
      (b.op === 'save' || b.op === 'close') &&
      valid(b.save) &&
      Number.isSafeInteger(b.seq)
    ) {
      if (!state.seeded || b.version !== state.version || b.seq <= state.seq)
        return null;
      return commit({
        ...state,
        save: b.save,
        seq: b.seq,
        until: b.op === 'close' ? 0 : now + 30000,
      });
    }
    if (!phone) {
      if (state.until > now) return null;
      if (b.op === 'read') return state;
      if (b.op === 'visit' && valid(b.save)) {
        if (b.version !== state.version || b.seq !== state.seq) return null;
        const old = state.save;
        if (
          old &&
          (JSON.stringify(old.people[0]) !== JSON.stringify(b.save.people[0]) ||
            ['active', 'yaw', 'pitch', 'parked', 'mask'].some(
              (k) => old[k as keyof Save] !== b.save[k as keyof Save],
            ) ||
            ((old.seats ^ b.save.seats) |
              (old.sleepers ^ b.save.sleepers) |
              (old.silk ^ b.save.silk)) &
              1)
        )
          return null;
        return commit({
          ...state,
          version: randomUUID(),
          seq: 0,
          until: 0,
          save: b.save,
        });
      }
    }
    throw Error('Invalid cottage request');
  };
}
export function keyRoute(file: string, phone: boolean): RequestHandler {
  const exchange = cottageKey(file);
  return (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const result = exchange(phone, req.body ?? {});
      if (!result) res.sendStatus(409);
      else res.json(result);
    } catch (e) {
      res.sendStatus(
        e instanceof Error && e.message === 'Invalid cottage request'
          ? 400
          : 503,
      );
    }
  };
}
