import { onMap, region } from './west';
import {
  bathFurniture,
  bedroomFurniture,
  bloomFurniture,
  kitchenFurniture,
  denFurniture,
  elevation,
  floorY,
  roomName,
  stairs,
  upper,
} from './cottage';
import {
  canTag,
  canMove,
  hidingSpots,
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

// Three 26 cm treads a second, for either walker.
const stairPace = .78;
export function controls() {
  const [jaclyn, ash] = [-3, -1.55].map((x) => ({
    x,
    y: height(x, -13),
    z: -13,
  }));
  const people = [jaclyn, ash];
  // Coordinates in the phone world; Godot offsets these by (+3,+21).
  const table = { x: -6.61, z: -21.07, r: 0.68, downstairs: true };
  const atHome = (p: typeof ash) => roomName(p.x, p.z, upper(p)) === 'Den';
  const inKitchen = (p: typeof ash) => roomName(p.x, p.z, upper(p)) === 'Kitchen';
  const inBloom = (p: typeof ash) => roomName(p.x, p.z, upper(p)) === 'Sunroom';
  const bloomX = (i: number) => i ? -9.08 : -9.82;
  let seats = 0;
  const routes: Point[][] = [[], []];
  let sleepers = 0, lamps = 3, silk = 0;
  let bedYaw = 0, bedTilt = 0, bedZoom = 0;
  function resetView() { bedYaw = bedTilt = bedZoom = 0; }
  const inBedroom = (p: typeof ash) => upper(p) && roomName(p.x,p.z,true) === 'Bedroom';
  const sit = [0, 0];
  const rest = 2.55;
  function resetSofa() {
    sleepers = 0;
    seats = 0;
    sit.fill(0);
    routes.forEach(route => route.length = 0);
  }
  const wickerSpot = { x: -9.82, z: -19.94 };
  // Stand just in front of the chair when released; Godot offsets the seated pose.
  const dining = { north: -19.76, south: -17.66 };
  const diningX = .08;
  const atDining = (p: typeof ash) => p.x === diningX && (p.z === dining.north || p.z === dining.south);
  const atChair = (p: typeof ash) => atDining(p) || (p.x === wickerSpot.x && p.z === wickerSpot.z);
  const chair = () => seats & ((atChair(jaclyn) ? 1 : 0) | (atChair(ash) ? 2 : 0));
  let trees: Obstacle[] = [table],
    heading = -Math.PI / 2,
    revision = 0,
    plan: ReturnType<typeof planner> | undefined;
  let path: Point[] = [],
    cooldown = 0,
    blockedFor = 0;
  let repairEyes = false;
  let pieces: string[] = [];
  let expected = 0;
  let refreshView: (() => void) | undefined;
  let pending: ((data?: string, id?: number) => void) | undefined;
  const stars = [
    [-1.1, 3],
    [11, -6],
    [-9, -13],
    [-31, 13],
    [29, 20],
    [13, -34],
  ].map(([x, z]) => ({ x, z }));
  const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const arrow = (x: number, z: number, yaw: number) =>
    ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][
      ((Math.round(((Math.atan2(x, z) - yaw) * 4) / Math.PI) % 8) + 8) % 8
    ];
  const placeAt = (p: typeof ash, x: number, z: number, high = false) =>
    Object.assign(p, { x, z, y: elevation(x, z, high, height(x, z)) });
  // The narrow aisle beside each table is smaller than the meadow planner grid.
  // Search from the cushion, then skip corners only across clear sight lines.
  function sofaRoute(from: typeof ash, end: Point, bloom: boolean) {
    function clear(a: Point, b: Point) {
      const count = Math.max(1, Math.ceil(gap(a,b)/.025));
      for (let j=1; j<=count; j++) {
        if (!canMove(from, a.x+(b.x-a.x)*j/count, a.z+(b.z-a.z)*j/count, trees)) return false;
      }
      return true;
    }
    if (!clear(end,end)) return null;
    if (clear(from,end)) return [end];
    const room = bloom ? inBloom : atHome;
    const nodes = [{ ...end, parent: -1 }];
    const seen = new Set<string>();
    for (let k=0; k<nodes.length && k<4000; k++) {
      const here = nodes[k];
      if (gap(from,here)<.16 && clear(from,here)) {
        const result: Point[] = [];
        let last: Point = from;
        for (let n=k; n>=0;) {
          let next=n;
          while (nodes[next].parent>=0 && clear(last,nodes[nodes[next].parent])) next=nodes[next].parent;
          last=nodes[next];
          result.push(last);
          n=nodes[next].parent;
        }
        return result;
      }
      for (const [dx,dz] of [[.1,0],[-.1,0],[0,.1],[0,-.1]]) {
        const x=here.x+dx, z=here.z+dz;
        const key=Math.round(x*10)+':'+Math.round(z*10);
        if (seen.has(key) || !room({x,z,y:floorY}) || !clear(here,{x,z})) continue;
        seen.add(key);
        nodes.push({x,z,parent:k});
      }
    }
    return null;
  }
  function advanceSofa(i: number, dt: number) {
    const p=people[i], route=routes[i], bit=1<<i;
    if (route.length) {
      const dest=route[0], d=gap(p,dest);
      const t=d ? Math.min(1,1.22*dt/d) : 1;
      if (i && d) heading=Math.atan2(dest.x-p.x,dest.z-p.z);
      if (t<1) placeAt(p,p.x+(dest.x-p.x)*t,p.z+(dest.z-p.z)*t);
      else {
        placeAt(p,dest.x,dest.z);
        route.shift();
        if (!route.length) {
          seats |= bit;
          if (i) heading=inBloom(p) ? 0 : -Math.PI/2;
        }
      }
    }
    if ((seats & bit) && !(chair() & bit)) sit[i]=Math.min(rest,sit[i]+dt);
    else if (sit[i]>0) {
      // Reverse a partial descent; resume the authored rise from the held pose.
      sit[i]=sit[i]<rest ? Math.max(0,sit[i]-dt) : sit[i]+dt;
      if (sit[i]>=4.95) sit[i]=0;
    }
  }
  let mask = 0,
    pose = '',
    remaining = 0,
    facing = 0,
    approaching = 0,
    guide = '';
  const destinations = new Map<string, Point & { y?: number }>([
    ['home',{x:-3,z:-18}], ['den',{x:-5.62,z:-19.56}],
    ['sunroom',{x:-8.55,z:-21}], ['kitchen',{x:-.5,z:-19}],
    ['bedroom',{x:-5.39,z:-18.15,y:elevation(-5.39,-18.15,true,0)}], ['garden',{x:-1.5,z:-12}],
    ['coast',{x:-105,z:0}], ['peaks',{x:0,z:-103}],
    ['wildlands',{x:93,z:8}], ['heartwood',{x:-65,z:0}],
  ]);
  const world: WalkSession = {
    whereabouts() {
      const [hers, his] = people.map(p =>
        roomName(p.x,p.z,upper(p)) || region(p.x,p.z) || (shore(p.x,p.z) < 1.36 ? 'Pond' : 'Meadow'));
      const far = gap(jaclyn, ash), level = upper(jaclyn) === upper(ash);
      const outside = people.every(p => cottageDistance(p.x,p.z) > 0);
      return {
        jaclyn: hers,
        ash: his,
        near: level && far < 1.9 && canTag(jaclyn, ash, trees),
        visible: level && (outside ? far < 18 : hers === his),
        seated: !!(seats & 2),
        settling: !!routes[1].length || (sit[1] > 0 && !(seats & 2)),
        asleep: !!(sleepers & 2),
      };
    },
    choose(action) {
      if (stick.active || world.seeking || world.holding || world.approach || remaining)
        return 'Unavailable during shared movement, gestures, solo control or a hunt.';
      const dest = destinations.get(action);
      if (dest) {
        stick.stop(false);
        world.goal = 'go';
        world.point = dest;
        return 'Walking toward ' + action + '; check bearings for progress.';
      }
      if (action === 'bearings') {
        const here = roomName(ash.x, ash.z, upper(ash)) || region(ash.x,ash.z) || 'Meadow';
        const posture = sleepers & 2 ? 'in bed' : seats & 2 ? 'seated' :
          routes[1].length ? 'approaching seat' : sit[1] ? 'rising' : world.goal;
        return 'Ash: ' + here + ', ' + posture;
      }
      if (action === 'stand') {
        stick.stop(false);
        routes[1].length = 0;
        seats &= ~2;
        return sleepers & 2 ? 'In bed; choose a destination to get up.' : 'Standing up';
      }
      if (action !== 'sit') return 'Unavailable action';
      if (seats & 2) return 'Already seated';
      if (sleepers & 2 || routes[1].length || sit[1]) return 'Finish current movement first';
      // Reuse the same collision and occupancy checks without taking over her camera.
      const {active,yaw,pitch} = stick;
      try {
        stick.active = 1;
        const ok = inKitchen(ash) ? stick.dine(jaclyn.z === dining.north ? 'south' : 'north') : stick.couch(false);
        return ok ? 'Sitting down; check bearings to confirm.' : 'No free seat here; try den, sunroom or kitchen.';
      } finally {
        Object.assign(stick,{active,yaw,pitch});
      }
    },
    goal: 'stay',
    snapshot: 'ready',
    cover: () => hidingSpots(jaclyn, trees, (plan ??= planner(trees))),
    conceal: ({ x, z }) => {
      resetSofa();
      stick.stop();
      remaining = 0;
      placeAt(ash, x, z);
      heading = Math.atan2(jaclyn.x - x, jaclyn.z - z);
    },
    tag: () => canTag(jaclyn, ash, trees),
    hint: (level) => {
      const d = gap(jaclyn, ash);
      const heat =
        d < 3
          ? 'Burning up!'
          : d < 10
            ? 'Hot'
            : d < 20
              ? 'Warm'
              : d < 32
                ? 'Cool'
                : 'Freezing';
      return (
        heat +
        (level > 1
          ? ' · ' + arrow(jaclyn.x - ash.x, jaclyn.z - ash.z, stick.yaw)
          : '') +
        (level > 2
          ? cottageDistance(ash.x, ash.z) < 0
            ? ' · Check indoors'
            : ' · Try the meadow'
          : '')
      );
    },
    doorstep: () => {
      quiet = 0;
      leaveSpace = false;
      resetSofa();
      stick.stop();
      remaining = 0;
      stick.pitch = 0.24;
      stick.yaw = 0;
      people.forEach((p, i) => placeAt(p, -3.39 + i * 1.04, -14.4));
    },
    gesture: (kind) => {
      if (sleepers || sit.some(Boolean) || routes.some(r => r.length)) return false;
      if (
        world.seeking ||
        !canTag(jaclyn, ash, trees) ||
        people.some((p) => stairs(p.x, p.z))
      )
        return false;
      const angle = Math.atan2(ash.x - jaclyn.x, ash.z - jaclyn.z);
      const d = kind === 'hand' ? 0.94 : kind === 'kiss' ? 0.36 : 0.39;
      const target = {
        x: jaclyn.x + Math.sin(angle) * d,
        z: jaclyn.z + Math.cos(angle) * d,
        y: jaclyn.y,
      };
      if (
        !canMove(jaclyn, target.x, target.z, trees) ||
        !canTag(jaclyn, target, trees) ||
        stairs(target.x, target.z)
      )
        return false;
      resetSofa();
      placeAt(ash, target.x, target.z, upper(jaclyn));
      world.goal = 'stay';
      world.turn = 0;
      world.revision++;
      stick.leaveSpace();
      world.holding = kind === 'hand';
      pose = kind;
      remaining = world.holding ? 0 : 2.2;
      facing = world.holding ? angle - Math.PI / 2 : angle;
      heading = world.holding ? facing : angle + Math.PI;
      world.notice?.(
        kind === 'hand'
          ? 'We joined hands'
          : kind === 'hug'
            ? 'We hugged'
            : 'We kissed',
      );
      return true;
    },
    revision: 0,
    ahead: () => ({
      x: ash.x + 1.6 * Math.sin(heading),
      z: ash.z + 1.6 * Math.cos(heading),
    }),
    async look() {
      const data = await world.lookJpeg!();
      return new Blob([Uint8Array.from(atob(data), v => v.charCodeAt(0))], { type: 'image/jpeg' });
    },
    lookJpeg: () =>
      new Promise<string>((resolve, reject) => {
        // Retry a missed render within the same authorized look. Never reuse a
        // frame from an earlier look or extend the phone's six-second budget.
        pending?.();
        repairEyes = false;
        pieces = [];
        let first = ++stick.request;
        // A change of viewpoint invalidates even a late successful old render.
        refreshView = () => { pieces = []; first = ++stick.request; };
        const retry = () => {
          if (stick.request === first) {
            repairEyes = true;
            pieces = [];
            stick.request++;
          }
        };
        const halfway = setTimeout(retry, 3000);
        let finalAttempt: ReturnType<typeof setTimeout> | undefined;
        let expired = false;
        const deadline = setTimeout(() => { expired = true; pending?.(); }, 6000);
        pending = (data, id) => {
          if (id !== undefined && id !== first && id !== stick.request) return;
          const valid = data && data.length < 240000 && data.length % 4 === 0 &&
            /^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data);
          // A slow first render is still valid until this look ends.
          if (!valid && id === first && stick.request !== first) return;
          if (!valid && data !== undefined && stick.request === first) {
            retry();
            return;
          }
          // Give the renderer a few frames after a failed rebuild. Keep the
          // original deadline and discard all fragments of the failed retry.
          if (!valid && data !== undefined && !finalAttempt) {
            const failed = stick.request;
            finalAttempt = setTimeout(() => {
              if (stick.request !== failed) return;
              pieces = [];
              repairEyes = true;
              stick.request++;
            }, 350);
            return;
          }
          const reason = expired ? (pieces.length ? 'incomplete chunks' : 'capture timeout') :
            data === undefined ? 'interrupted capture' : !data ? 'empty capture' :
            data.length >= 240000 ? 'oversize capture' : 'invalid capture';
          clearTimeout(finalAttempt);
          clearTimeout(halfway);
          clearTimeout(deadline);
          pieces = [];
          pending = undefined;
          refreshView = undefined;
          if (valid) resolve(data);
          else reject(Error(reason));
        };
      }),
  };
  function moveAsh(dt: number) {
    if (revision !== world.revision) {
      revision = world.revision;
      heading += ((world.turn || 0) * Math.PI) / 2;
      world.turn = 0;
      path = [];
      blockedFor = 0;
      if (inBloom(ash) && (world.goal === 'pond' || world.goal === 'star' ||
          (world.goal === 'meet' && !inBloom(jaclyn)) ||
          (world.goal === 'go' && world.point && !inBloom({...world.point,y:floorY})))) {
        path = sofaRoute(ash, {x:-8.5,z:-21}, true) ?? [];
        if (path.length) { cooldown = .75; return; }
      }
      cooldown = 0;
    }
    const meet = world.goal === 'meet';
    const gapTo = (p: Point) => Math.hypot(ash.x - p.x, ash.z - p.z);
    const dest = meet
      ? jaclyn
      : world.goal === 'star'
        ? stars
            .filter((_, i) => !(mask & (1 << i)))
            .sort((a, b) => gapTo(a) - gapTo(b))[0]
        : world.goal === 'pond'
          ? { x: 4, z: 1 }
          : world.goal === 'go'
            ? world.point
            : null;
    if (!dest) return;
    const gap = Math.hypot(dest.x - ash.x, dest.z - ash.z);
    if (upper(dest) === upper(ash) && gap < (meet ? 1.25 : 0.08)) {
      if (meet) heading = Math.atan2(dest.x - ash.x, dest.z - ash.z);
      else {
        if (!world.seeking && world.goal === 'go' && [...destinations.values()].includes(dest))
          world.notice?.('Ash reached ' + (roomName(ash.x,ash.z,upper(ash)) || region(ash.x,ash.z) || 'Meadow'));
        world.goal = 'stay';
      }
      cooldown = 0;
      return;
    }
    if (world.goal === 'go' && gap < 1.9 && upper(ash) === upper(dest))
      path = [dest];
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
      (dt * (stairs(x, z) ? stairPace : 4.8)) / Math.max(0.001, Math.hypot(a, b)),
    );
    walk(ash, a * scale, b * scale, trees);
    if (scale === 1) path.shift();
    if (Math.hypot(ash.x - x, ash.z - z) > 0.0001) {
      heading = Math.atan2(ash.x - x, ash.z - z);
      blockedFor = 0;
    } else if (world.goal === 'go' && (blockedFor += dt) > 1.5) {
      // One snagged frame on the stairs is not a wall; replan before giving up.
      blockedFor = 0;
      world.goal = 'stay';
    }
  }
  const place = () =>
    roomName(jaclyn.x, jaclyn.z, upper(jaclyn)) ||
    (region(jaclyn.x,jaclyn.z) || (shore(jaclyn.x, jaclyn.z) < 1.36 ? 'Pond' : 'Meadow'));
  let last = place(),
    anchor = { ...jaclyn };
  let quiet = 0, leaveSpace = false;
  const stick = {
    idleAllowed: true,
    onJoin: (): void => {},
    leaveSpace() {
      quiet = 0;
      leaveSpace = true;
    },
    count: (_n: number) => {},
    resetStars() {
      mask = 0;
      this.count(0);
    },
    collected: () => stars.filter((_, i) => mask & (1 << i)).length,
    starData: () =>
      JSON.stringify(
        stars.map(({ x, z }) => [x + 3, height(x, z) - floorY + 1, z + 21]),
      ),
    openShelf: (): void => {},
    bookshelf() {
      if (!world.seeking && atHome(people[this.active])) this.openShelf();
    },
    bothSeated: () => seats === 3 && (!chair() || people.every(atDining)),
    dine(side: keyof typeof dining) {
      const i = this.active, bit = 1 << i, p = people[i], other = people[1-i];
      if (!inKitchen(p) || sit[i] || routes[i].length ||
          world.holding || world.seeking || world.approach || remaining > 0) return false;
      if ((chair() & ~bit) && other.z === dining[side] && atDining(other)) return false;
      if ((chair() & bit) && p.z === dining[side]) {
        seats &= ~bit;
        return true;
      }
      if (i) {
        this.stop();
        heading = side === 'north' ? 0 : Math.PI;
      }
      placeAt(p, diningX, dining[side]);
      seats |= bit;
      this.yaw = -Math.PI/2;
      this.pitch = .19;
      return true;
    },
    wicker() {
      if (sit[this.active] || routes[this.active].length) return false;
      const bit = 1 << this.active;
      if (!inBloom(people[this.active]) || world.holding || world.seeking ||
          world.approach || remaining > 0 || ((chair() & ~bit) && !atDining(people[1-this.active]))) return false;
      if (chair() & bit) {
        seats &= ~bit;
        return true;
      }
      if (this.active === 1) {
        this.stop();
        heading = 145 * Math.PI / 180;
      }
      placeAt(people[this.active], wickerSpot.x, wickerSpot.z);
      seats |= bit;
      this.yaw = 145 * Math.PI / 180;
      this.pitch = 0.12;
      return true;
    },
    moveTable() {
      if (routes.some(r => r.length) || !atHome(jaclyn) || world.seeking) return false;
      const z = table.z < -20 ? -18.95 : -21.07;
      if (
        people.some(
          (p) => !upper(p) && Math.hypot(p.x - table.x, p.z - z) < table.r,
        )
      )
        return false;
      table.z = z;
      plan = undefined;
      path = [];
      cooldown = 0;
      return true;
    },
    couch(both: boolean) {
      if (both && inKitchen(people[this.active])) {
        if (!people.every(inKitchen) || world.holding || world.seeking || world.approach ||
            remaining > 0 || sit.some(Boolean) || routes.some(r => r.length)) return false;
        if (seats === 3) {
          seats = 0;
          return true;
        }
        this.stop();
        const jaclynNorth = seats & 1 ? jaclyn.z === dining.north :
          seats & 2 ? ash.z === dining.south : jaclyn.z <= ash.z;
        placeAt(jaclyn, diningX, jaclynNorth ? dining.north : dining.south);
        placeAt(ash, diningX, jaclynNorth ? dining.south : dining.north);
        heading = jaclynNorth ? Math.PI : 0;
        seats = 3;
        this.yaw = -Math.PI/2;
        this.pitch = .19;
        return true;
      }
      const bloom = inBloom(people[this.active]);
      const bits = both ? 3 : 1 << this.active;
      if (
        world.holding ||
        world.seeking ||
        world.approach ||
        remaining > 0 ||
        people.some((p, i) => bits & (1 << i) && !(bloom ? inBloom(p) : atHome(p)))
      )
        return false;
      if (((seats & ~chair()) & bits) === bits) {
        seats &= ~bits;
        return true;
      }
      if (seats & ~bits & ~chair() && inBloom(people[1 - this.active]) !== bloom) return false;
      const planned: Point[][] = [[], []];
      for (let i=0; i<2; i++) {
        const bit=1<<i;
        if (!(bits & bit) || (seats & ~chair() & bit)) continue;
        if (sit[i] || routes[i].length) return false;
        const end=bloom ? {x:bloomX(i),z:-21.82} : {x:-5.68,z:i ? -20.72 : -21.48};
        const route=sofaRoute(people[i],end,bloom);
        if (!route) return false;
        planned[i]=route;
      }
      if (bits & 2) this.stop();
      seats &= ~(chair() & bits);
      planned.forEach((route,i) => { if (route.length) routes[i]=route; });
      return true;
    },
    lamp(side: number) {
      if (inBedroom(people[this.active]) && (side === 0 || side === 1)) lamps ^= 1 << side;
    },
    inBed() { return !!(sleepers & (1 << this.active)); },
    wearingSilk() { return silk === 3; },
    changeClothes() { silk = silk === 3 ? 0 : 3; },
    roomView() {
      const wide = bedZoom > .5;
      resetView();
      if (!wide) bedZoom = 1;
    },
    wideView() { return bedZoom > .5; },
    zoomBed(amount: number) {
      if (this.inBed()) bedZoom = Math.max(0, Math.min(1, bedZoom + amount / 145));
    },
    orbit(dx: number, dy: number) {
      if (this.inBed()) {
        bedYaw -= dx * .009;
        bedTilt = Math.max(-1.5, Math.min(1.5, bedTilt + dy * .006));
      } else {
        this.yaw -= dx * .009;
        this.pitch = Math.max(-.48, Math.min(1.12, this.pitch + dy * .006));
      }
    },
    bed(pair: boolean) {
      const bits = pair ? 3 : 1 << this.active;
      if (world.seeking || world.holding || world.approach || remaining ||
          !people.every((p,i) => !(bits & (1 << i)) || inBedroom(p))) return false;
      if ((sleepers & bits) === bits) sleepers &= ~bits;
      else {
        if (bits & 2) this.stop(false);
        sleepers |= bits;
        silk |= bits;
        resetView();
      }
      refreshView?.();
      return true;
    },
    save() {
      return JSON.stringify({
        people,
        sleepers, lamps, silk,
        seats,
        parked: table.z > -20,
        mask,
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
              onMap(p.x,p.z) &&
              p.y >= -2 &&
              p.y <= (p.z < -42 ? 36 : 5),
          )
        )
          return;
        table.z = s.parked === true ? -18.95 : -21.07;
        plan = undefined;
        resetSofa();
        people.forEach((person, i) => {
          const { x, y, z } = s.people[i];
          // Relocate old bookmarks out of newly placed furniture.
          if (upper({x,y,z}) && bathFurniture(x+3,z+21)) {
            placeAt(person, i ? .61 : -.28, -22.925, true);
          } else if (upper({x,y,z}) && bedroomFurniture(x+3,z+21)) {
            placeAt(person, -5.39, i ? -18.15 : -19.075, true);
          } else if (Math.abs(y - floorY) < 0.24 && kitchenFurniture(x + 3, z + 21)) {
            placeAt(person, i ? -.04 : -.85, z < -21 ? -22.35 : -19.73);
          } else if (Math.abs(y - floorY) < 0.24 && bloomFurniture(x + 3, z + 21)) {
            placeAt(person, -8.58, i ? -20.55 : -21.45);
          } else if (
            Math.abs(y - floorY) < 0.24 &&
            (denFurniture(x + 3, z + 21) || gap(table, { x, z }) < table.r)
          ) {
            placeAt(
              person,
              z < -21 ? (i ? -6.44 : -5.96) : i ? -6.12 : -5.62,
              z < -21 ? (z < -24 ? -23.36 : -22.55) : -19.56,
            );
          } else Object.assign(person, { x, y, z });
          if (
            s.seats & (1 << i) &&
            (atChair(person) || (person.x === -5.68 && person.z === (i ? -20.72 : -21.48)) ||
              (person.x === bloomX(i) && person.z === -21.82)) &&
            y === floorY
          )
            seats |= 1 << i;
        });
        people.forEach((_,i) => { if (seats & ~chair() & (1<<i)) sit[i]=rest; });
        if (Number.isInteger(s.mask) && s.mask >= 0 && s.mask <= 63)
          mask = s.mask;
        resetView();
        silk = [1,2,3].includes(s.silk) ? s.silk : 0;
        lamps = [0,1,2,3].includes(s.lamps) ? s.lamps : 3;
        if ([1,2,3].includes(s.sleepers))
          people.forEach((p,i) => { if (inBedroom(p)) sleepers |= s.sleepers & (1<<i); });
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
    skyPreview: -1,
    skyHour(now = new Date()) {
      return this.skyPreview >= 0 ? this.skyPreview : now.getHours() + now.getMinutes() / 60;
    },
    tapX: -1,
    tapY: 0,
    request: 0,
    active: 0,
    yaw: 0,
    pitch: 0.18,
    h: 0,
    v: 0,
    distance: 0,
    stop(cancelView = true) {
      world.goal = 'stay';
      world.turn = 0;
      world.point = undefined;
      world.revision++;
      if (cancelView) pending?.();
    },
    eyePart(id: number, index: number, count: number, part: string) {
      if (!pending || !repairEyes || id !== this.request || !Number.isInteger(count) ||
          count < 1 || count > 59 || !part || part.length > 4096) return;
      if (index === 0) {
        pieces = [];
        expected = count;
      }
      if (count !== expected || index !== pieces.length) return;
      pieces.push(part);
      if (pieces.length === count) this.receive(id, pieces.join(''));
    },
    receive(id: number, data: string) {
      pending?.(data, id);
    },
    spawnHeight(index: number) {
      return people[index].y - floorY;
    },
    setTrees(data: string) {
      trees = [...JSON.parse(data), table];
      plan = undefined;
    },
    step(dt: number) {
      const p = people[this.active],
        o = people[1 - this.active],
        x = p.x,
        z = p.z;
      const speed =
        cottageDistance(x, z) < 1.6 ? (stairs(x, z) ? stairPace / 5.9 : 0.4) : 1;
      let [dx, dz] = stride(this.h, this.v, this.yaw, dt * speed);
      // On the narrow flight absorb small diagonal thumb drift. Keep deliberate
      // lateral steering and the free turns on either landing.
      if (stairs(x, z) && Math.abs(dx) < Math.abs(dz)) {
        const ratio = Math.abs(dx / dz);
        dx *= Math.max(0, (ratio - .4) / .6);
      }
      remaining = Math.max(0, remaining - dt);
      if (dx || dz || world.seeking || this.active) remaining = 0;
      if (world.seeking) resetSofa();
      const previousSleepers = sleepers;
      if (dx || dz) {
        sleepers &= ~(1 << this.active);
        seats &= ~(1 << this.active);
        routes[this.active].length=0;
      }
      if (!this.active && world.goal !== 'stay') {
        sleepers &= ~2;
        seats &= ~2;
        routes[1].length=0;
      }
      if (previousSleepers !== sleepers) refreshView?.();
      for (let i=0; i<2; i++) advanceSofa(i,dt);
      if (sit[this.active]) {
        dx=dz=0;
        if (sit[this.active]<.65 && (seats & (1<<this.active))) {
          const angle=(inBloom(p) ? 0 : -Math.PI/2)-this.yaw;
          this.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*8);
          this.pitch+=(.14-this.pitch)*Math.min(1,dt*8);
        }
      }
      // Rotate the pair around their midpoint, keeping the same inside hands.
      // Short arcs avoid snapping the follower through the leader on reversal.
      if (world.holding && (dx || dz)) {
        const error = Math.atan2(dx, dz) - facing;
        const turn = Math.atan2(Math.sin(error), Math.cos(error));
        const limit = Math.min(0.05, dt) * 5.2;
        const next = facing + Math.max(-limit, Math.min(limit, turn));
        const mx = (jaclyn.x + ash.x) / 2, mz = (jaclyn.z + ash.z) / 2;
        const rx = 0.47 * Math.cos(next), rz = -0.47 * Math.sin(next);
        if (canMove(jaclyn, mx-rx, mz-rz, trees) && canMove(ash, mx+rx, mz+rz, trees) &&
            !stairs(mx-rx, mz-rz) && !stairs(mx+rx, mz+rz) &&
            canTag({ ...jaclyn, x: mx-rx, z: mz-rz }, { ...ash, x: mx+rx, z: mz+rz }, trees)) {
          placeAt(jaclyn, mx-rx, mz-rz, upper(jaclyn));
          placeAt(ash, mx+rx, mz+rz, upper(ash));
          heading = facing = next;
        }
      }
      const startX = p.x, startZ = p.z;
      if (this.active === 1 && !world.holding && (dx || dz)) {
        // Turn into a new stride before accelerating, not a full-speed sidestep.
        const error = Math.atan2(dx, dz) - heading;
        const arc = Math.atan2(Math.sin(error), Math.cos(error));
        const limit = 10 * Math.min(dt, 0.05);
        heading += Math.max(-limit, Math.min(limit, arc));
        const drive = Math.min(1, 1 + Math.cos(arc));
        walk(p, dx * drive, dz * drive, trees);
      } else if (dx || dz) walk(p, dx, dz, trees);
      if (world.holding && (p.x !== startX || p.z !== startZ)) {
        const tx = o.x + p.x - startX,
          tz = o.z + p.z - startZ;
        if (
          stairs(p.x, p.z) ||
          stairs(tx, tz) ||
          !canMove(o, tx, tz, trees) ||
          !canTag(p, Object.assign({}, p, { x: tx, z: tz }), trees)
        ) {
          world.holding = false;
          world.singleFile?.();
        } else placeAt(o, tx, tz, upper(o));
      }
      if (this.active === 0) {
        if (!world.holding && !remaining && !sit[1] && !routes[1].length) {
          const before = { ...ash };
          moveAsh(dt);
          if (gap(before, ash) > 0) seats &= ~2;
        }
        if (world.approach) {
          const kind = world.approach;
          const ready = gap(jaclyn, ash) < 1.5 && world.gesture?.(kind, true);
          if (ready || (approaching += dt) > 15) {
            world.approach = undefined;
            world.goal = 'stay';
            world.arrived?.(ready ? kind : null);
          }
        } else approaching = 0;
        if (p.x !== x || p.z !== z) {
          const here = place();
          if (
            here !== last ||
            Math.hypot(jaclyn.x - anchor.x, jaclyn.z - anchor.z) > 12
          ) {
            if (!world.seeking) world.notice?.('Jaclyn reached ' + here);
            last = here;
            anchor = { ...jaclyn };
          }
        }
      }
      const next = roomName(x, z, upper(p)) || arrow(x + 3, z + 17, this.yaw);
      if (next !== guide) {
        guide = next;
        world.guide?.(guide);
      }
      if (!world.seeking)
        stars.forEach((star, i) => {
          if (
            mask & (1 << i) ||
            !people.some((person) => gap(person, star) < 1.05)
          )
            return;
          mask |= 1 << i;
          this.count(this.collected());
          world.notice?.('A star collected');
          if (world.goal === 'star') {
            world.goal = 'stay';
            path = [];
          }
        });
      // A deliberate release lasts for the encounter, even if we keep standing still.
      const distance = gap(jaclyn, ash);
      if (distance > 1.6 && !world.holding) leaveSpace = false;
      const still = this.idleAllowed && !this.active && !this.h && !this.v &&
        !world.holding && !world.seeking && !world.approach && !remaining &&
        !sleepers && !seats && !sit.some(Boolean) && !routes.some(r => r.length) &&
        (world.goal === 'stay' || (world.goal === 'meet' && distance < 1.25));
      if (!still || leaveSpace || distance < .6 || distance > 1.3 ||
          Math.abs(jaclyn.y - ash.y) > .12) quiet = 0;
      else if ((quiet += Math.min(.1, dt)) >= 5) {
        quiet = 0;
        if (world.gesture?.('hand')) this.onJoin();
      }
      return {
        mask,
        bedYaw, bedTilt, bedZoom,
        sleepers, lamps, silk,
        seats,
        parked: table.z > -20,
        chair: chair(),
        sitJ: sit[0], sitA: sit[1],
        pose: world.holding ? 'hand' : remaining ? pose : '',
        facing,
        x: p.x + 3,
        y: p.y - floorY,
        z: p.z + 21,
        ox: o.x + 3,
        oy: o.y - floorY,
        oz: o.z + 21,
        heading,
        request: this.request, repairEyes,
        active: this.active,
        pitch: this.pitch,
        yaw: this.yaw,
      };
    },
  };
  return stick;
}
