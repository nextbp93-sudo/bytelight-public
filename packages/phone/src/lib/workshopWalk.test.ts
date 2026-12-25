import test from 'node:test';
import assert from 'node:assert/strict';
import { controls } from './workshopWalk';
import { stride, walk } from './meadow';
import { roomBlocked } from './cottage';

test('Workshop uses meadow speed outside and allows simultaneous independent movement', () => {
  const s = controls();
  s.v = 1;
  const start = s.step(0);
  s.world.goal = 'pond';
  s.world.revision++;
  const next = s.step(1 / 60);
  assert.ok(Math.abs(next.z - start.z - stride(0, 1, 0, 1 / 60)[1]) < 1e-6);
  assert.notDeepEqual([next.ox, next.oz], [start.ox, start.oz]);
  s.stop();
  const stopped = s.step(1 / 60);
  assert.deepEqual([stopped.ox, stopped.oz], [next.ox, next.oz]);
});
test('Turning then stepping moves Ash, not Jaclyn or her camera', () => {
  const s = controls();
  s.world.turn = 1;
  s.world.revision++;
  const a = s.step(0.016);
  assert.equal(a.heading, 0);
  s.world.point = s.world.ahead!();
  s.world.goal = 'go';
  s.world.revision++;
  for (let i = 0; i < 40; i++) s.step(0.016);
  const b = s.step(0.016);
  assert.ok(b.oz - a.oz > 1.5);
  assert.deepEqual([a.x, a.z, a.yaw], [b.x, b.z, b.yaw]);
});
test('Eye request requires matching frame and rejects on stop', async () => {
  const s = controls();
  const frame = s.world.look!();
  s.receive(s.request - 1, 'AAAA');
  s.receive(s.request, '/9j/AA==');
  assert.equal((await frame).type, 'image/jpeg');
  const pending = s.world.look!();
  s.stop();
  await assert.rejects(pending);
});
test('Workshop can ascend and descend the cottage stairs', () => {
  const s = controls();
  s.v = -1;
  for (let i = 0; i < 570; i++) s.step(1 / 60);
  const top = s.step(0);
  assert.equal(top.y, 3);
  assert.ok(top.z >= -3.56);
  s.v = 1;
  for (let i = 0; i < 570; i++) s.step(1 / 60);
  assert.ok(s.step(0).z > 6);
});

test('Paired poses expire, handholding walks, hunts block gestures', () => {
  const s = controls();
  for (const kind of ['hug', 'kiss'] as const) {
    assert.equal(s.world.gesture?.(kind), true);
    assert.equal(s.step(0.01).pose, kind);
    for (let i = 0; i < 180; i++) s.step(1 / 60);
    assert.equal(s.step(0).pose, '');
  }
  assert.ok(s.world.gesture?.('hand'));
  s.v = 1;
  const a = s.step(0),
    b = s.step(0.03);
  assert.ok(b.oz > a.oz && b.z > a.z);
  s.world.seeking = true;
  assert.equal(s.world.gesture?.('kiss'), false);
});
test('Stars collect once, survive reload; Ash can hide out of reach', () => {
  const s = controls();
  s.world.goal = 'star';
  s.world.revision++;
  for (let i = 0; i < 220; i++) s.step(1 / 60);
  assert.equal(s.collected(), 1);
  const restored = controls();
  restored.restore(s.save());
  assert.equal(restored.collected(), 1);
  restored.resetStars();
  assert.equal(restored.collected(), 0);
  restored.setTrees(JSON.stringify([{ x: 16, z: -18, r: 0.65 }]));
  const spot = restored.world.cover!()[0];
  assert.ok(spot);
  restored.world.conceal!(spot);
  assert.equal(restored.world.tag!(), false);
  assert.equal(restored.world.gesture!('hug'), false);
  assert.ok(restored.world.hint!(2));
});

test('den furniture blocks walking, leaves aisles and frees older bookmarks', () => {
  for (const [u, v] of [
    [-1.76, -0.1],
    [-4.46, -2.06],
    [-3.61, -0.07],
    [-4.4, -3.36],
  ]) {
    const x = u - 3,
      z = v - 21;
    if (u !== -3.61) assert(roomBlocked(x, z));
    const s = controls(),
      saved = JSON.parse(s.save());
    saved.people[0] = { x, y: 1.92, z };
    saved.mask = 3;
    s.restore(JSON.stringify(saved));
    const restored = JSON.parse(s.save());
    const p = restored.people[0];
    assert(!roomBlocked(p.x, p.z));
    assert(Math.hypot(p.x - x, p.z - z) < 2);
    assert.equal(restored.mask, 3);
  }
  for (const [u, v] of [
    [-4.4, 0],
    [-3, -1.9],
    [-3, 1.7],
    [-5, 0],
  ])
    assert(!roomBlocked(u - 3, v - 21));
});

function inDen() {
  const s = controls();
  s.restore(
    JSON.stringify({
      ...JSON.parse(s.save()),
      people: [
        { x: -5.7, y: 1.92, z: -19.3 },
        { x: -6, y: 1.92, z: -23 },
      ],
    }),
  );
  return s;
}
test('both walkers can pass the couch, park the table and sit independently', () => {
  for (const active of [0, 1]) {
    const s = inDen();
    s.active = active;
    const save = JSON.parse(s.save());
    save.people[active] = { x: -5.7, y: 1.92, z: -19.3 };
    s.restore(JSON.stringify(save));
    s.v = -1;
    for (let i = 0; i < 28; i++) s.step(0.05);
    assert(s.step(0).z < -1.53);
    s.v = 0;
    assert(s.moveTable());
    assert(s.couch(true));
    settle(s);
    assert.equal(s.step(0).seats, 3);
    const copy = controls();
    copy.restore(s.save());
    assert.equal(copy.step(0).seats, 3);
    assert.equal(copy.step(0).parked, true);
    copy.h = 1;
    assert.equal(copy.step(0.02).seats, active === 0 ? 2 : 1);
    copy.world.doorstep!();
    assert.equal(copy.step(0).seats, 0);
  }
});
test('table will not move into a person and sitting requires the den', () => {
  const s = controls();
  assert(!s.couch(true));
  const d = inDen(),
    save = JSON.parse(d.save());
  save.people[1] = { x: -6.61, z: -18.95, y: 1.92 };
  d.restore(JSON.stringify(save));
  assert(!d.moveTable());
  assert(!d.step(0).parked);
});

test('table blocks the real walk at its saved location only', () => {
  for (const parked of [true, false]) {
    const s = inDen();
    s.restore(JSON.stringify({ ...JSON.parse(s.save()), parked }));
    s.setTrees('[]');
    for (const z of [-21.07, -18.95]) {
      const save = JSON.parse(s.save());
      save.people[0] = { x: -7.41, z, y: 1.92 };
      s.restore(JSON.stringify(save));
      s.h = 1;
      for (let i = 0; i < 6; i++) s.step(0.05);
      const x = s.step(0).x;
      if (parked === z > -20) assert(x < -4.28);
      else assert(x > -3.8);
    }
  }
});

test('bookcase opens from the den, not outdoors or in a hunt', () => {
  let opens = 0;
  const s = controls();
  s.openShelf = () => { opens++; };
  s.bookshelf();
  assert.equal(opens, 0);
  s.restore(inDen().save());
  s.world.seeking = true;
  s.bookshelf();
  assert.equal(opens, 0);
  s.world.seeking = false;
  s.bookshelf();
  assert.equal(opens, 1);
});

test('Bloom Room furniture frees old saves and both can sit, resume and stand', () => {
  for (const [u,v] of [[-6.45,-1.56],[-7.25,1.69],[-6.56,0],[-8.39,0],[-5.62,1.96]]) {
    assert(roomBlocked(u-3,v-21));
  }
  const s = controls();
  s.restore(JSON.stringify({...JSON.parse(s.save()),people:[
    {x:-9.56,y:1.92,z:-21},{x:-9.45,y:1.92,z:-22.56}
  ]}));
  for(const p of JSON.parse(s.save()).people) assert(!roomBlocked(p.x,p.z));
  assert(s.couch(true));
  settle(s);
  const copy = controls();
  copy.restore(s.save());
  assert(copy.bothSeated());
  for(const p of JSON.parse(copy.save()).people) {
    assert(p.x < -8 && !roomBlocked(p.x,p.z));
  }
  assert(copy.couch(true));
  assert(!copy.bothSeated());
  assert(!copy.moveTable());
});

test('linked walkers steer and reverse as a pair with either leader', () => {
  for (const active of [0, 1]) {
    const s = controls();
    s.active = active;
    assert(s.world.gesture?.('hand'));
    for (const [h, v] of [[1,0], [0,-1], [0,1], [-1,0]]) {
      s.h = h;
      s.v = v;
      for (let i = 0; i < 40; i++) {
        const a = s.step(1/60);
        assert.equal(a.pose, 'hand');
        assert.equal(a.heading, a.facing);
        assert(Math.abs(Math.hypot(a.x-a.ox,a.z-a.oz)-0.94) < 0.001);
      }
      const a = s.step(0);
      assert(Math.sin(a.heading)*h + Math.cos(a.heading)*v > .99);
    }
  }
});

test('wicker chair seats one, survives save and lets the other use the sofa', () => {
  const s = controls();
  assert(!s.wicker());
  s.restore(JSON.stringify({...JSON.parse(s.save()),people:[
    {x:-8.6,y:1.92,z:-21},{x:-8.6,y:1.92,z:-20.4}
  ]}));
  assert(s.wicker());
  s.active = 1;
  assert(!s.wicker());
  assert(s.couch(false));
  settle(s);
  assert(!s.bothSeated());
  const copy = controls();
  copy.restore(s.save());
  assert.equal(copy.step(0).chair, 1);
  assert.equal(copy.step(0).seats, 3);
  copy.active = 0;
  copy.h = 1;
  assert.equal(copy.step(.02).chair, 0);
  assert.equal(copy.step(0).seats, 2);
  assert(copy.wicker());
  copy.h=0;
  assert(copy.couch(true));
  settle(copy);
  assert(copy.bothSeated());
  assert.equal(copy.step(0).chair, 0);
});

test('Ash turns through a manual reversal rather than snapping 180 degrees', () => {
  const s = controls();
  s.active = 1;
  s.h = 1;
  const start = s.step(0).heading;
  const first = s.step(1 / 60).heading;
  assert.ok(Math.abs(first - start) > 0 && Math.abs(first - start) < .25);
  for (let i = 0; i < 35; i++) s.step(1 / 60);
  assert.ok(Math.sin(s.step(0).heading) > .999);
});

test('A failed or dropped eye frame gets one fresh capture in the same look', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const s = controls();
  for (const bad of [undefined, '', 'AAAA', '/9j/' + 'A'.repeat(240000)]) {
    const frame = s.world.look!();
    const id = s.request;
    if (bad === undefined) t.mock.timers.tick(3000);
    else s.receive(id, bad);
    assert.equal(s.request, id + 1);
    s.receive(s.request, '/9j/AA==');
    assert.equal((await frame).type, 'image/jpeg');
  }
  const failed = s.world.look!();
  t.mock.timers.tick(6001);
  await assert.rejects(failed);
});

test('A slow first render can still win; a previous look cannot', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const s = controls();
  const frame = s.world.look!();
  const first = s.request;
  t.mock.timers.tick(3200);
  s.receive(first, '/9j/AA==');
  t.mock.timers.tick(3000);
  assert.equal((await frame).size, 4);
  const next = s.world.look!();
  s.receive(first + 1, '/9j/AA==');
  s.stop();
  await assert.rejects(next);
});

test('sofa approach is continuous, cancellable and releases each walker after rising', () => {
  const s = inDen();
  let prev = s.step(0);
  assert(s.couch(true));
  assert.equal(s.step(0).seats, 0);
  for (let n=0;n<420;n++) {
    const now=s.step(1/60);
    assert(Math.hypot(now.x-prev.x,now.z-prev.z)<.04);
    assert(Math.hypot(now.ox-prev.ox,now.oz-prev.oz)<.04);
    for(const p of JSON.parse(s.save()).people) {
      assert(!roomBlocked(p.x,p.z));
      assert(Math.hypot(p.x+6.61,p.z+21.07)>=.68);
    }
    prev=now;
  }
  assert.equal(prev.seats,3);
  assert(prev.sitJ>2 && prev.sitA>2);
  s.h=1;
  assert.equal(s.step(.02).z,prev.z);
  for(let n=0;n<160;n++) s.step(1/60);
  assert.equal(s.step(0).sitJ,0);
  assert.equal(s.step(0).seats,2);
  assert.notEqual(s.step(0).z,prev.z);
  const copy=inDen();
  assert(copy.couch(true));
  copy.v=1;
  copy.step(.02);
  copy.v=0;
  settle(copy);
  assert.equal(copy.step(0).seats,2);
});

function settle(s: ReturnType<typeof controls>) {
  for(let n=0;n<480;n++) s.step(1/60);
}

test('stillness joins hands once; release waits for separation, not another timer', () => {
  const s = controls();
  s.world.doorstep!();
  let joined = 0;
  s.onJoin = () => { joined++; };
  for (let i=0;i<180;i++) s.step(1/60);
  assert.equal(s.step(0).pose, '');
  settle(s);
  assert.equal(s.step(0).pose, 'hand');
  assert.equal(joined, 1);
  s.world.holding = false;
  settle(s);
  assert.equal(s.step(0).pose, '');
  s.world.doorstep!();
  settle(s);
  assert.equal(joined, 2);
});

test('no idle gesture while occupied or after a decline', () => {
  const s = controls();
  s.world.doorstep!();
  s.idleAllowed = false;
  settle(s);
  assert.equal(s.step(0).pose, '');
  s.idleAllowed = true;
  s.world.seeking = true;
  settle(s);
  assert.equal(s.step(0).pose, '');
  s.world.seeking = false;
  s.leaveSpace();
  settle(s);
  assert.equal(s.step(0).pose, '');
  assert(s.world.gesture?.('hand'));
});

test('Kitchen keeps stove and breakfast furniture solid, with an open crossing to the forge', () => {
  for (const [x,z] of [[0,-24.4],[1.4,-23.5],[1.4,-22.5],[.92,-18.71],[.92,-19.76],[.92,-17.66]])
    assert.ok(roomBlocked(x,z), [x,z].join(','));
  for (let x=-1.7; x<4; x+=.1) assert.ok(!roomBlocked(x,-21));
  for (let z=-23.65; z<-19; z+=.1) assert.ok(!roomBlocked(0,z));
  assert.ok(!roomBlocked(.88,-18.33,true));
});
test('Kitchen chairs support two independent diners and restore to safe exits', () => {
  const s=controls();
  assert(!s.dine('north'));
  s.restore(JSON.stringify({...JSON.parse(s.save()),people:[
    {x:0,y:1.92,z:-24.4},{x:.88,y:1.92,z:-18.33}
  ]}));
  for (const p of JSON.parse(s.save()).people) assert(!roomBlocked(p.x,p.z));
  assert(s.dine('north'));
  s.active=1;
  assert(!s.dine('north'));
  assert(s.dine('south'));
  assert(s.bothSeated());
  const b=controls();
  b.restore(s.save());
  assert.equal(b.step(.02).chair,3);
  assert(b.dine('south'));
  assert.equal(b.step(.02).chair,1);
  b.active=0;
  b.v=1;
  assert.equal(b.step(.02).chair,0);
});

test('Sit together in the kitchen keeps an existing diner on their side', () => {
  const s = controls();
  s.restore(JSON.stringify({...JSON.parse(s.save()), people:[
    {x:0,y:1.92,z:-21},{x:.88,y:1.92,z:-21}
  ]}));
  assert(s.dine('south'));
  assert(s.couch(true));
  const pair = s.step(.02);
  assert.equal(pair.chair, 3);
  assert(pair.z > pair.oz);
  assert(s.bothSeated());
  assert(s.couch(true));
  assert.equal(s.step(.02).seats, 0);
});

test('walk through front door, turn right past breakfast and reach sink without squeezing', () => {
  for (const lane of [1.65,2.1,2.55,3.05]) {
    const p = {x:-3,z:-16.5,y:1.92};
    for(let i=0;i<32;i++) walk(p,0,-.05,[]);
    for(let i=0;i<Math.round(lane*20);i++) walk(p,.05,0,[]);
    for(let i=0;i<104;i++) walk(p,0,-.05,[]);
    assert.ok(Math.abs(p.z+23.3)<.01 && Math.abs(p.x+3-lane)<.01, JSON.stringify(p));
    for(let i=0;i<104;i++) walk(p,0,.05,[]);
    assert.ok(Math.abs(p.z+18.1)<.01);
  }
});

test('Elsewhere follows local time, previews light without changing the saved walk', () => {
  const s=controls(), now=new Date(2026,11,22,23,30);
  assert.equal(s.skyHour(now),23.5);
  const saved=s.save();
  for(const hour of [12,18,0]){
    s.skyPreview=hour;
    assert.equal(s.skyHour(now),hour);
  }
  const fresh=controls();
  fresh.restore(saved);
  assert.equal(fresh.skyHour(new Date(2026,11,23,0,15)),.25);
});

test('bed and lamps work independently; bedtime saves, walking wakes only the mover', () => {
  const s=controls();
  assert(!s.bed(true));
  s.restore(JSON.stringify({...JSON.parse(s.save()),people:[
    {x:-6.8,y:4.92,z:-19},{x:-6.45,y:4.92,z:-19}
  ]}));
  const state=JSON.parse(s.save());
  for(const p of state.people) assert(!roomBlocked(p.x,p.z,true));
  assert(s.bed(false));
  assert.equal(s.step(.02).sleepers,1);
  s.lamp(0);
  assert.equal(s.step(.02).lamps,2);
  s.lamp(1);
  assert(s.bed(true));
  const b=controls();
  b.restore(s.save());
  assert.equal(b.step(.02).sleepers,3);
  assert.equal(b.step(.02).lamps,0);
  assert(!b.world.gesture?.('hand'));
  b.h=1;
  assert.equal(b.step(.02).sleepers,2);
  b.world.doorstep?.();
  assert.equal(b.step(.02).sleepers,0);
});

test('entering bed during a look requests a new angle, then waking still gives fresh eyes', async () => {
  const s = controls();
  s.restore(JSON.stringify({...JSON.parse(s.save()), people:[
    {x:-6.8,y:4.92,z:-19},{x:-6.45,y:4.92,z:-19}
  ]}));
  const frame = s.world.look!();
  const before = s.request;
  assert(s.bed(true));
  s.receive(before, '/9j/AA==');
  s.receive(s.request, '/9j/AQ==');
  assert.equal(new Uint8Array(await (await frame).arrayBuffer())[3], 1);
  assert(s.request > before);
  for (const asleep of [true, false]) {
    if (!asleep) assert(s.bed(true));
    const jpg = s.world.lookJpeg!();
    const id = s.step(.02).request;
    s.receive(id - 1, '/9j/AA==');
    s.receive(id, '/9j/Ag==');
    assert.equal(await jpg, '/9j/Ag==');
  }
});

test('bed orbit and zoom leave walking controls alone; silk survives waking and reload', () => {
  const s=controls();
  s.restore(JSON.stringify({...JSON.parse(s.save()),people:[
    {x:-6.8,y:4.92,z:-19},{x:-6.45,y:4.92,z:-19}
  ]}));
  const {yaw,pitch}=s;
  assert(s.bed(true));
  s.orbit(100,-70);
  s.zoomBed(400);
  const view=s.step(.02);
  assert.equal(view.sleepers,3);
  assert.equal(view.bedZoom,1);
  assert(view.bedYaw<0 && view.bedTilt<0);
  assert.equal(s.pitch,pitch);
  assert.equal(s.yaw,yaw);
  s.roomView();
  assert.equal(s.step(.02).bedZoom,0);
  assert(s.bed(true));
  assert.equal(s.step(.02).silk,3);
  const b=controls();
  b.restore(s.save());
  assert.equal(b.step(.02).silk,3);
  b.changeClothes();
  assert.equal(b.step(.02).silk,0);
  b.changeClothes();
  assert.equal(b.step(.02).silk,3);
  b.orbit(100,50);
  assert.notEqual(b.yaw,yaw);
});

test('missed eyes rebuild on a fresh request, reject stale chunks and recover repeatedly', async (t) => {
  t.mock.timers.enable({apis:['setTimeout']});
  const s=controls();
  for(let n=0;n<15;n++){
    const frame=s.world.lookJpeg!();
    const old=s.request;
    assert.equal(s.step(.01).repairEyes,false);
    if(n%2) s.receive(old,''); else t.mock.timers.tick(3001);
    const next=s.step(.01);
    assert.equal(next.repairEyes,true);
    assert(next.request>old);
    s.eyePart(old,0,2,'/9j/');
    s.eyePart(next.request,1,2,'Ag==');
    s.eyePart(next.request,0,2,'/9j/');
    s.eyePart(next.request,1,2,'AQ==');
    assert.equal(await frame,'/9j/AQ==');
  }
});

test('Bath: clear approach from landing, solid fixtures upstairs only', () => {
  for (const [u, v] of [[3, -3.35], [4.45, -3.3], [2.8, -.55], [4.34, -.68], [3.87, -2.64]])
    assert.ok(roomBlocked(u - 3, v - 21, true), 'fixture at ' + [u, v]);
  for (let x = 1.26; x <= 4.1; x += .04)
    assert.ok(!roomBlocked(x - 3, -22.925, true));
  for (let z = -2.54; z <= -1.22; z += .04)
    assert.ok(!roomBlocked(.15, z - 21, true));
  assert.ok(!roomBlocked(-.2, -21.55));
});

test('Bath: restore older saves safely without leaving the upper floor', () => {
  const s = controls();
  s.restore(JSON.stringify({...JSON.parse(s.save()), people: [
    { x: 0, z: -24.4, y: 4.92 }, { x: 1.35, z: -21.68, y: 4.92 },
  ]}));
  const [a,b] = JSON.parse(s.save()).people;
  for (const p of [a,b]) {
    assert.ok(!roomBlocked(p.x, p.z, true));
    assert.equal(p.y, 4.92);
    assert.ok(p.x > -.75 && p.z > -23.7 && p.z < -22.12);
  }
  assert.ok(Math.hypot(a.x-b.x, a.z-b.z) > .6);
});

test('stair cadence stays under 3.5 treads/sec and small steering errors do not turn us sideways', () => {
  for (const direction of [-1, 1]) {
    const s = controls();
    s.restore(JSON.stringify({ ...JSON.parse(s.save()), yaw: .32, people: [
      { x: -3, y: 3.42, z: -21.31 }, { x: -5, y: 1.92, z: -21 },
    ] }));
    s.v = direction;
    const start = s.step(0);
    for (let n = 0; n < 60; n++) s.step(1/60);
    const end = s.step(0);
    const steps = direction * (end.z - start.z) / .26;
    assert.ok(steps > 2.4 && steps < 3.5, 'steps/sec: ' + steps);
    assert.ok(Math.abs(end.x - start.x) < .06);
  }
});

test('Ash walks through the door, sits independently and goes exploring', () => {
  const s=controls(), w=s.world;
  s.setTrees('[{"west":true,"x":40,"z":0,"r":0.5}]');
  const before=JSON.parse(s.save());
  for(const action of ['den','sit','stand','sunroom','sit','coast','peaks','wildlands','heartwood','kitchen','sit','stand']){
    assert.match(w.choose!(action),/^(Walking|Sitting|Standing)/);
    for(let i=0;i<1800 && (i<200 || w.goal!=='stay');i++) s.step(.04);
    const after=JSON.parse(s.save());
    assert.equal(!!(after.seats&2),action==='sit',action);
    assert.deepEqual(after.people[0],before.people[0]);
    assert.equal(after.yaw,before.yaw);
    if(!['sit','stand'].includes(action))
      assert.ok(Math.hypot(after.people[1].x-w.point!.x,after.people[1].z-w.point!.z)<.2,action+JSON.stringify(after.people[1]));
  }
  for (const key of ['seeking','holding'] as const) {
    w[key]=true;
    assert.match(w.choose!('den'),/Unavailable/);
    w[key]=false;
  }
});

test('two empty captures allow a delayed fresh retry, never an obsolete frame',async(t)=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const s=controls();
  const frame=s.world.lookJpeg!();
  const original=s.request;
  s.receive(original,'');
  s.receive(original+1,'');
  t.mock.timers.tick(500);
  assert.equal(s.request,original+2);
  s.receive(original+1,'/9j/AAAA');
  s.eyePart(s.request,0,1,'/9j/Ag==');
  assert.equal(await frame,'/9j/Ag==');
});

test('Ash can join a seated Jaclyn in the Bloom Room without unseating her',()=>{
  const s=controls();
  const bookmark=JSON.parse(s.save());
  bookmark.people[0]={x:-9.82,z:-21.82,y:1.92};
  bookmark.people[1]={x:-8.6,z:-16,y:1.5};
  bookmark.seats=1;
  s.restore(JSON.stringify(bookmark));
  assert.equal(s.step(.01).seats,1);
  s.world.choose!('sunroom');
  for(let i=0;i<350;i++) s.step(.04);
  assert.match(s.world.choose!('bearings'),/Sunroom/);
  assert.match(s.world.choose!('sit'),/^Sitting/);
  for(let i=0;i<200;i++) s.step(.04);
  assert.equal(s.step(.01).seats,3);
  assert.deepEqual(JSON.parse(s.save()).people[0],bookmark.people[0]);
});

test('camera reports an empty rebuild separately from timeout or cancellation',async(t)=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const s=controls();
  const a=s.world.lookJpeg!();
  s.receive(s.request,''); s.receive(s.request,'');
  t.mock.timers.tick(400);
  s.receive(s.request,'');
  await assert.rejects(a,/empty capture/);
  const b=s.world.lookJpeg!();
  t.mock.timers.tick(6100);
  await assert.rejects(b,/capture timeout/);
  const c=s.world.lookJpeg!();
  s.stop();
  await assert.rejects(c,/interrupted capture/);
});
