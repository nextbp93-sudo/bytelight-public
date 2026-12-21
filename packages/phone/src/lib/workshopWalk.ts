import { floorY, roomName, stairs, upper } from './cottage';
import {
  shore,
  height,
  walk,
  stride,
  cottageDistance,
  planner,
  type Point,
  type Obstacle,
  type WalkSession,
} from './meadow';

export function controls() {
  const [jaclyn, ash] = [-3, -1.55].map((x) => ({
    x,
    y: height(x, -13),
    z: -13,
  }));
  const people = [jaclyn, ash];
  let trees: Obstacle[] = [],
    heading = -Math.PI / 2,
    revision = 0,
    plan: ReturnType<typeof planner> | undefined;
  let path: Point[] = [],
    cooldown = 0;
  let pending: ((data: string) => void) | undefined;
  const world: WalkSession = {
    goal: 'stay',
    snapshot: 'ready',
    revision: 0,
    ahead: () => ({
      x: ash.x + 1.6 * Math.sin(heading),
      z: ash.z + 1.6 * Math.cos(heading),
    }),
    look: () =>
      new Promise<Blob>((resolve, reject) => {
        const id = ++stick.request;
        const timer = setTimeout(() => {
          if (stick.request === id) pending = undefined;
          reject(Error('Eye view timed out'));
        }, 6000);
        pending = (data) => {
          clearTimeout(timer);
          pending = undefined;
          if (!data || data.length >= 240000) {
            reject(Error('No frame'));
            return;
          }
          resolve(
            new Blob([Uint8Array.from(atob(data), (v) => v.charCodeAt(0))], {
              type: 'image/jpeg',
            }),
          );
        };
      }),
  };
  function moveAsh(dt: number) {
    if (revision !== world.revision) {
      revision = world.revision;
      heading += ((world.turn || 0) * Math.PI) / 2;
      world.turn = 0;
      path = [];
      cooldown = 0;
    }
    const meet = world.goal === 'meet';
    const dest = meet
      ? jaclyn
      : world.goal === 'pond'
        ? { x: 4, z: 1 }
        : world.goal === 'go'
          ? world.point
          : null;
    if (!dest) return;
    const gap = Math.hypot(dest.x - ash.x, dest.z - ash.z);
    if (upper(dest) === upper(ash) && gap < (meet ? 1.25 : 0.08)) {
      if (meet) heading = Math.atan2(dest.x - ash.x, dest.z - ash.z);
      else world.goal = 'stay';
      cooldown = 0;
      return;
    }
    if (world.goal === 'go') path = [dest];
    else if ((cooldown -= dt) <= 0) {
      plan ??= planner(trees);
      path = plan(ash, dest);
      cooldown = 0.55;
    }
    if (!path.length) return;
    const x = ash.x,
      z = ash.z,
      a = path[0].x - x,
      b = path[0].z - z;
    const scale = Math.min(
      1,
      (dt * (stairs(x, z) ? 1.65 : 4.8)) / Math.max(0.001, Math.hypot(a, b)),
    );
    walk(ash, a * scale, b * scale, trees);
    if (scale === 1) path.shift();
    if (Math.hypot(ash.x - x, ash.z - z) > 0.0001)
      heading = Math.atan2(ash.x - x, ash.z - z);
    else if (world.goal === 'go') world.goal = 'stay';
  }
  const place = () =>
    roomName(jaclyn.x, jaclyn.z, upper(jaclyn)) ||
    (shore(jaclyn.x, jaclyn.z) < 1.36 ? 'Pond' : 'Meadow');
  let last = place(),
    anchor = { ...jaclyn };
  const stick = {
    save() {
      return JSON.stringify({
        people,
        heading,
        yaw: this.yaw,
        pitch: this.pitch,
        active: this.active,
      });
    },
    restore(raw: string) {
      try {
        const s = JSON.parse(raw);
        if (
          !Array.isArray(s.people) ||
          s.people.length !== 2 ||
          ![0, 1].includes(s.active) ||
          ![s.heading, s.pitch, s.yaw].every(Number.isFinite) ||
          s.pitch < -0.48 ||
          s.pitch > 1.12 ||
          !s.people.every(
            (p: typeof jaclyn) =>
              [p.x, p.y, p.z].every(Number.isFinite) &&
              Math.hypot(p.x, p.z) <= 42 &&
              p.y >= -2 &&
              p.y <= 5,
          )
        )
          return;
        people.forEach((person, i) => {
          const { x, y, z } = s.people[i];
          Object.assign(person, { x, y, z });
        });
        this.active = s.active;
        this.yaw = s.yaw;
        this.pitch = s.pitch;
        heading = s.heading;
        last = place();
        anchor = { ...jaclyn };
      } catch {
        /* Discard a malformed local bookmark. */
      }
    },
    world,
    request: 0,
    active: 0,
    yaw: 0,
    pitch: 0.18,
    h: 0,
    v: 0,
    distance: 0,
    stop() {
      world.goal = 'stay';
      world.turn = 0;
      world.point = undefined;
      world.revision++;
      pending?.('');
    },
    receive(id: number, data: string) {
      if (id === this.request) pending?.(data);
    },
    spawnHeight(index: number) {
      return people[index].y - floorY;
    },
    setTrees(data: string) {
      trees = JSON.parse(data);
    },
    step(dt: number) {
      const p = people[this.active],
        o = people[1 - this.active],
        x = p.x,
        z = p.z;
      const speed =
        cottageDistance(x, z) < 1.6 ? (stairs(x, z) ? 0.26 : 0.4) : 1;
      const [dx, dz] = stride(this.h, this.v, this.yaw, dt * speed);
      if (dx || dz) walk(p, dx, dz, trees);
      if (this.active === 0) {
        moveAsh(dt);
        if (p.x !== x || p.z !== z) {
          const here = place();
          if (
            here !== last ||
            Math.hypot(jaclyn.x - anchor.x, jaclyn.z - anchor.z) > 12
          ) {
            world.notice?.('Jaclyn reached ' + here);
            last = here;
            anchor = { ...jaclyn };
          }
        }
      } else if (x !== p.x || z !== p.z) heading = Math.atan2(p.x - x, p.z - z);
      world.events = [
        'Ash: ' +
          (roomName(ash.x, ash.z, upper(ash)) || 'Meadow') +
          '; ' +
          world.goal,
      ];
      return {
        x: p.x + 3,
        y: p.y - floorY,
        z: p.z + 21,
        ox: o.x + 3,
        oy: o.y - floorY,
        oz: o.z + 21,
        heading,
        request: this.request,
        active: this.active,
        pitch: this.pitch,
        yaw: this.yaw,
      };
    },
  };
  return stick;
}
