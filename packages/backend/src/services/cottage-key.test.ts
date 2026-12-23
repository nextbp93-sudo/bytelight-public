import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { cottageKey } from './cottage-key.js';
test('one cottage: migrate, protect Jaclyn, block stale visits and out of order phone saves', (t) => {
  const dir = mkdtempSync(tmpdir() + '/cottage-');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const call = cottageKey(dir + '/key');
  const save = {
    people: [
      { x: 1, y: 2, z: 3 },
      { x: -5.68, y: 1.92, z: -20.72 },
    ],
    active: 0,
    seats: 2,
    sleepers: 0,
    silk: 0,
    lamps: 3,
    mask: 0,
    heading: 0,
    pitch: 0,
    yaw: 0,
    parked: false,
  };
  const visit = { op: 'visit', version: 'empty', seq: 0, save };
  const west = (x: number) => ({
    ...visit,
    save: { ...save, seats: 0, people: [save.people[0], { x, y: 0.4, z: 0 }] },
  });
  assert.throws(() => call(false, west(-155), 0));
  assert.ok(cottageKey(dir + '/west')(false, west(-104), 0));
  const summit = west(0);
  summit.save.people[1] = { x: 0, y: 17, z: -103 };
  assert.ok(cottageKey(dir + '/peak')(false, summit, 0));
  summit.save.people[1].z = -121;
  assert.throws(() => call(false, summit, 0));
  assert.ok(cottageKey(dir + '/east')(false, west(93), 0));
  assert.ok(call(false, visit, 0));
  const open = {
    ...visit,
    op: 'open',
    save: { ...save, seats: 0, sleepers: 1, mask: 63 },
  };
  const phone = call(true, open, 1)!;
  assert.equal(phone.save?.mask, 63);
  assert.equal(phone.save?.seats, 2);
  const v = { ...visit, version: phone.version, save: phone.save! };
  assert.equal(call(false, v, 2), null);
  const close = { ...v, op: 'close', seq: 3 };
  assert.ok(call(true, close, 3));
  assert.equal(call(true, { ...close, seq: 2 }, 4), null);
  assert.equal(
    call(false, { ...v, seq: 3, save: { ...v.save, sleepers: 0 } }, 4),
    null,
  );
  const newer = call(true, open, 5)!;
  assert.equal(call(false, v, 40000), null);
  assert.ok(call(false, { ...v, version: newer.version }, 40000));
  assert.equal(call(true, { ...close, version: newer.version }, 40001), null);
  assert.throws(() => call(true, { ...open, save: { ...save, mask: -1 } }));
});
