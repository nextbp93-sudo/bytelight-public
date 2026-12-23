import { onMap } from '../packages/phone/src/lib/west';
import { controls } from '../packages/phone/src/lib/workshopWalk';
import { roomName, upper } from '../packages/phone/src/lib/cottage';
const s = (window.workshop = controls());
s.idleAllowed = false;
s.restore(JSON.stringify(window.initialSave));
const before = window.initialSave ?? JSON.parse(s.save());
const save = () => JSON.parse(s.save());
const step = s.step.bind(s);
// Jaclyn is not in a solo session. Keep her saved position but hide her in the renderer.
s.active = 0;
s.step = () => {
  const state = step(0);
  return {
    ...state,
    x: 0,
    y: -100,
    z: 0,
    sitJ: 0,
    seats: state.seats & 2,
    chair: state.chair & 2,
    sleepers: state.sleepers & 2,
  };
};
window.play = (commands) => {
  const trace = [];
  for (const cmd of commands) {
    s.active = 0;
    const w = s.world;
    s.stop();
    if (cmd === 'pond' || /^go:-?[0-9.]+,-?[0-9.]+$/.test(cmd)) {
      const [x, z] =
        cmd === 'pond' ? [4, 1] : cmd.slice(3).split(',').map(Number);
      if (!onMap(x, z)) throw Error('Invalid goal');
      w.goal = 'go';
      w.point = { x, z };
      w.revision++;
      for (let i = 0; i < 1100 && w.goal !== 'stay'; i++) step(0.04);
      const p = save().people[1];
      if (Math.hypot(x - p.x, z - p.z) > 0.18)
        throw Error('Route blocked ' + cmd + ' at ' + JSON.stringify(p));
    } else if (cmd === 'left' || cmd === 'right') {
      w.turn = cmd === 'left' ? 1 : -1;
      w.revision++;
      step(0.04);
    } else if (cmd === 'sit') {
      s.active = 1;
      if (save().seats & 2 || save().sleepers & 2 || !s.couch(false))
        throw Error('No available sofa');
      for (let i = 0; i < 350; i++) step(0.04);
      if (!(save().seats & 2)) throw Error('Missed sofa');
    } else if (cmd === 'lamp') {
      s.active = 1;
      const old = save().lamps;
      s.lamp(1);
      if (old === save().lamps) throw Error('Not in bedroom');
    } else throw Error('Unknown action: ' + cmd);
    s.active = 0;
    const p = save().people[1];
    trace.push([
      cmd,
      roomName(p.x, p.z, upper(p)) ||
        (p.x < -92 ? 'Glass Coast' : p.x < -42 ? 'Heartwood' : 'Meadow'),
      p,
    ]);
  }
  const end = save();
  const result = {
    ...before,
    heading: end.heading,
    people: [before.people[0], end.people[1]],
    seats: (before.seats & 1) | (end.seats & 2),
    sleepers: (before.sleepers & 1) | (end.sleepers & 2),
    lamps: end.lamps,
  };
  return { trace, save: result };
};
window.eye = () =>
  new Promise((resolve, reject) => {
    s.receive = (_, data) =>
      data ? resolve(data) : reject(Error('Empty eye'));
    s.request++;
  });
