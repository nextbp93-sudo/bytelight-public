import { garden } from './meadowGarden';
import { walkers } from './meadowWalkers';
import { inkFigures, storySky } from './meadowInk';
import * as T from 'three';
import {
  height,
  hidingSpots,
  canTag,
  cottageDistance,
  shore,
  walk,
  stride,
  blocked,
  pond,
  occludes,
  planner,
  type Point,
  type WalkSession,
  type Obstacle,
} from '../lib/meadow';

import type { SceneSave } from '../lib/meadowSave';
export function build(
  canvas: HTMLCanvasElement,
  pad: HTMLDivElement,
  active: { current: boolean },
  count: (n: number) => void,
  moved: () => void,
  session: WalkSession,
  saved?: SceneSave,
  save?: (world: SceneSave) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.45));
  canvas.style.background = 'linear-gradient(#719ac7,#ecabc0 34%,#ffdaa9 53%,#cfa1b2)';
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(53, 1, 0.08, 120);
  scene.fog = new T.FogExp2(0xf6c6b5, 0.027);
  scene.add(new T.HemisphereLight(0xfff2e4, 0xe2b6bf, 1.7));
  const sun = new T.DirectionalLight(0xffdfa0, 2.05);
  sun.position.set(-6, 9, -6);
  scene.add(sun);
  storySky(scene);
  const ball = new T.DodecahedronGeometry(1, 0),
    cone = new T.ConeGeometry(1, 1, 8),
    pole = new T.CylinderGeometry(1, 1, 1, 8);
  const mats = new Map<number, T.MeshLambertMaterial>();
  function shape(
    parent: T.Object3D,
    geo: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
  ) {
    if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c, flatShading: true }));
    const m = new T.Mesh(geo, mats.get(c)!);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  let seed = 97;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const ground = new T.PlaneGeometry(110, 110, 112, 112).rotateX(-Math.PI / 2);
  const pos = ground.attributes.position,
    colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z);
    pos.setY(i, y);
    const path = Math.abs(x + 2.8 + 2 * Math.cos(z * 0.31)) < 0.86 && shore(x, z) > 1.05;
    // Consume the original seed so trees, collisions and hiding places stay put.
    if (!path && shore(x, z) > 1.14) rand();
    const color = new T.Color(shore(x, z) < 1.12 ? 0xffdfac : 0xffffff);
    colors.push(color.r, color.g, color.b);
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  const soil = new T.MeshLambertMaterial({ vertexColors: true });
  scene.add(new T.Mesh(ground, soil));
  const lake = new T.MeshBasicMaterial();
  const water = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 64), lake);
  water.scale.set(6.6, 0.1, 5.3);
  water.position.set(pond.x, -0.04, pond.z);
  scene.add(water);
  const crowns: Obstacle[] = [];
  let tree = -1;
  const fades: Array<(values: number[]) => void> = [];
  const batches = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: T.Color; tree: number }[]>();
  const dummy = new T.Object3D();
  function scatter(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle?: number,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.y = angle ?? rand() * 6.28;
    dummy.updateMatrix();
    if (!batches.has(g)) batches.set(g, []);
    batches.get(g)!.push({ tree, matrix: dummy.matrix.clone(), color: new T.Color(c) });
  }
  const obstacles: Obstacle[] = [];
  const leaves = [0, 1, 2].map(() => new T.PlaneGeometry(1, 1));
  const stars = [
    [-1.1, 3],
    [11, -6],
    [-9, -13],
    [-31, 13],
    [29, 20],
    [13, -34],
  ].map(([x, z]) => {
    const gem = new T.Group();
    scene.add(gem);
    gem.position.set(x, height(x, z) + 1, z);
    const mat = new T.MeshBasicMaterial({ color: 0xfff1a0 });
    for (const a of [0, Math.PI / 2]) {
      const ray = new T.Mesh(new T.OctahedronGeometry(), mat);
      ray.scale.set(0.13, a ? 0.35 : 0.55, 0.13);
      ray.rotation.z = a;
      gem.add(ray);
    }
    return gem;
  });
  // Preserve tree and hiding spot layout after replacing the 56 peaks with painted ridges.
  for (let i = 0; i < 56 * 3; i++) rand();
  for (let i = 0; i < 284; i++) {
    const x = rand() * 94 - 47,
      z = rand() * 94 - 47,
      y = height(x, z);
    if (
      cottageDistance(x, z) < 2 ||
      shore(x, z) < 1.35 ||
      Math.abs(x + 2.8 + 2 * Math.cos(z * 0.31)) < 2 ||
      (Math.abs(x) < 5 && z > 0 && z < 16) ||
      stars.some((s) => Math.hypot(x - s.position.x, z - s.position.z) < 2) ||
      (blocked(x, z, obstacles) && Math.hypot(x, z) < 29)
    )
      continue;
    const s = 0.65 + rand() * 0.84;
    tree = crowns.push({ x, z, r: s * (i % 4 ? 1.52 : 2.55) }) - 1;
    obstacles.push({ x, z, r: 0.36 + s * 0.25 });
    scatter(pole, 0x6e443c, x, y + 1.42 * s, z, 0.2 * s, 3.4 * s, 0.2 * s);
    const angle = rand() * Math.PI;
    for (let j = 1; j < (i % 4 ? 3 : 5); j++) rand();
    const canopy = leaves[i % 4 ? (i % 3 ? 0 : 1) : 2];
    const w = i % 4 ? 3.94 : 5.7,
      h = i % 4 ? 5.25 : 4.5;
    for (let j = 0; j < 3; j++)
      scatter(
        canopy,
        j === 0 ? 0xffffff : 0xe7e3dd,
        x,
        y + (1.48 + h / 2) * s,
        z,
        w * s,
        h * s,
        1,
        angle + (j * Math.PI) / 3,
      );
  }
  const planting = garden(scene, crowns);
  soil.map = planting.turf;

  lake.onBeforeCompile = (shader) => {
    shader.uniforms.clockTime = planting.time;
    shader.fragmentShader =
      'uniform float clockTime; varying vec3 pool;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float wave=sin(pool.z*31.+sin(pool.x*4.+clockTime)+clockTime*1.7);
      float light=sin(pool.x*8.+pool.z*14.+clockTime);
      float strip=exp(-pow(abs(pool.x-2.7+wave*.38),2.)*.64);
      diffuseColor.rgb=mix(vec3(.065,.26,.29),vec3(.56,.46,.5),.43+.34*sin(pool.z*.45)+wave*.035);
      diffuseColor.rgb+=vec3(.7,.48,.22)*(strip*.55+smoothstep(1.6,2.,wave+light)*(.33+strip));`,
      );
    shader.vertexShader =
      'varying vec3 pool;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npool=(modelMatrix*vec4(position,1.)).xyz;',
      );
  };
  for (const [geo, batch] of batches) {
    const map = planting.treeMaps[leaves.findIndex((l) => l === geo)];
    const material = map
      ? new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.44 })
      : new T.MeshLambertMaterial({ flatShading: true });
    const mesh = new T.InstancedMesh(geo, material, batch.length);
    // Dither individual trees without making the whole forest transparent or splitting draw calls.
    if (batch.some((b) => b.tree >= 0)) {
      const fade = new T.InstancedBufferAttribute(new Float32Array(batch.length).fill(1), 1);
      geo.setAttribute('treeFade', fade);
      mesh.material.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'attribute float treeFade; varying float visibleTree;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvisibleTree=treeFade;',
          );
        shader.fragmentShader =
          'varying float visibleTree;\n' +
          shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
          if(visibleTree<0.999 && fract(dot(floor(gl_FragCoord.xy),vec2(0.75488,0.56984)))>=visibleTree)discard;`,
          );
      };
      fades.push((values) => {
        let changed = false;
        for (let i = 0; i < batch.length; i++) {
          const n = batch[i].tree;
          if (n >= 0 && Math.abs(fade.getX(i) - values[n]) > 0.001) {
            fade.setX(i, values[n]);
            changed = true;
          }
        }
        if (changed) fade.needsUpdate = true;
      });
    }
    batch.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    scene.add(mesh);
  }
  const rings = Array.from({ length: 5 }, (_, i) => {
    const m = new T.Mesh(
      new T.RingGeometry(0.96, 1, 32),
      new T.MeshBasicMaterial({ color: 0xfff2bd, transparent: true }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(4 + Math.sin(i * 4) * 3, 0.034, -5 + Math.cos(i * 4) * 2);
    scene.add(m);
    return m;
  });
  function person(ash: boolean) {
    const root = new T.Group(),
      body = new T.Group();
    root.add(body);
    scene.add(root);
    const coat = ash ? 0x265064 : 0x813c76,
      hair = ash ? 0x271f30 : 0x803630,
      skin = ash ? 0xc47d50 : 0xf4b18b;
    const shadow = new T.Mesh(
      new T.CircleGeometry(0.46, 16),
      new T.MeshBasicMaterial({ color: 0x251b2a, transparent: true, opacity: 0.24 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    root.add(shadow);
    const limbs = [-1, 1].map((sign) => {
      const leg = new T.Group(),
        arm = new T.Group();
      body.add(leg, arm);
      leg.position.set(sign * 0.117, 0.62, 0);
      arm.position.set(sign * 0.265, 1.09, 0);
      const knee = new T.Group();
      knee.position.y = -0.27;
      leg.add(knee);
      shape(leg, pole, 0x352638, 0, -0.14, 0, 0.093, 0.29);
      shape(knee, pole, 0x523232, 0, -0.13, 0, 0.098, 0.27);
      shape(knee, ball, 0x3a2634, 0, -0.26, 0.04, 0.109, 0.089, 0.16);
      shape(arm, pole, coat, 0, -0.215, 0, 0.089, 0.46);
      shape(arm, ball, skin, 0, -0.47, 0, 0.084);
      shape(body, ball, 0x302132, sign * 0.112, 1.415, 0.271, 0.029, 0.04, 0.026);
      return { leg, knee, arm, sign };
    });
    shape(body, pole, coat, 0, 0.88, 0, 0.25, 0.56, 0.19);
    shape(body, new T.CylinderGeometry(0.22, ash ? 0.29 : 0.39, 0.44, 10), coat, 0, 0.62, 0, 1, 1, 0.83);
    shape(body, pole, 0xd99953, 0, 0.81, 0, 0.26, 0.058, 0.2);
    shape(body, ball, skin, 0, 1.426, 0, 0.317, 0.345, 0.31);
    shape(body, ball, hair, 0, 1.61, -0.05, 0.37, 0.28, 0.36);
    shape(body, ball, hair, 0, ash ? 1.47 : 1.32, -0.19, 0.33, ash ? 0.29 : 0.53, 0.23);
    for (let j = 0; j < 7; j++)
      shape(
        body,
        ball,
        hair,
        Math.cos(j) * 0.248,
        1.635 + Math.sin(j * 4) * 0.05,
        Math.sin(j) * 0.24,
        0.128,
        0.15,
        0.129,
      );
    shape(body, ball, ash ? 0xc55d39 : 0xebac5b, 0, 1.17, 0, 0.305, 0.103, 0.25);
    root.position.set(ash ? 1.18 : 0, 0, ash ? 6.4 : 8);
    root.rotation.y = Math.PI;
    return { root, body, limbs, phase: 0 };
  }
  const people = [person(false), person(true)];
  const ink = inkFigures(people);
  const pair = walkers(people);
  let illustrated = false;
  const visibility = crowns.map(() => 1);
  // An independent, on-demand view. Never copy the player's canvas or HUD.
  const house = new T.Group(),
    roof = new T.Group(),
    front = new T.Group(),
    backWall = new T.Group();
  const sides = [new T.Group(), new T.Group()];
  house.position.set(-3, 1.5, -21);
  scene.add(house);
  house.add(front, roof, backWall, ...sides);
  const box = new T.BoxGeometry();
  const wood = 0x583038,
    plaster = 0xe0ac77,
    gold = 0xffca69;
  const block = (
    g: T.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => shape(g, box, c, x, y, z, w, h, d);
  block(house, 0x90513c, 0, -0.1, 0, 10, 0.24, 8);
  block(house, 0x6c2547, 0, 0.04, 0, 5, 0.025, 4);
  block(house, 0xda885b, 0, 0.06, 0, 4.7, 0.02, 3.7);
  block(house, 0x863658, 0, 0.08, 0, 4.45, 0.01, 3.45);
  block(backWall, plaster, 0, 1.65, -4, 10, 3.3, 0.24);
  block(front, wood, 0, 2.96, 4, 10, 0.68, 0.3);
  for (const sign of [-1, 1]) {
    const side = sides[sign === 1 ? 1 : 0];
    block(side, plaster, 5 * sign, 1.65, 0, 0.24, 3.3, 8);
    block(front, plaster, 3.15 * sign, 1.4, 4, 3.7, 2.8, 0.24);
    for (const wall of [front, backWall]) {
      const face = wall === front ? 1 : -1;
      block(wall, wood, sign * 4.85, 1.65, 4 * face, 0.32, 3.3, 0.38);
      block(wall, wood, sign * 1.32, 1.4, 4 * face, 0.25, 2.8, 0.38);
      block(wall, wood, sign * 3, 1.6, 4 * face, 1.8, 1.8, 0.35);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          block(wall, gold, sign * 3 + a * 0.4, 1.6 + b * 0.4, 4 * face, 0.69, 0.69, 0.4);
    }
    block(roof, 0x59253c, 0, 4.43, sign * 2.25, 11, 0.35, 5.4).rotation.x = sign * 0.54;
    block(house, wood, -3.8, 0.66, sign * 1.38, 1.3, 0.82, 0.24);
  }
  const gable = new T.Shape();
  gable.moveTo(-4, 0);
  gable.lineTo(4, 0);
  gable.lineTo(0, 2.48);
  gable.closePath();
  const attic = new T.Mesh(
    new T.ExtrudeGeometry(gable, { depth: 10, bevelEnabled: false }),
    new T.MeshLambertMaterial({ color: 0x92503c }),
  );
  attic.rotation.y = Math.PI / 2;
  attic.position.set(-5, 3.22, 0);
  roof.add(attic);
  block(roof, wood, 0, 5.6, -3.3, 1.15, 3, 1);
  block(roof, 0xa85f47, 0, 7, -3.3, 1.5, 0.35, 1.3);
  block(house, 0x58604a, -3.8, 0.36, 0, 1.36, 0.65, 2.7);
  block(house, 0x344b43, -4.4, 0.85, 0, 0.4, 1.35, 3);
  block(backWall, 0x704444, 0, 1.25, -3.55, 2.5, 2.5, 1);
  block(backWall, wood, 0, 2.43, -3.5, 3, 0.22, 1.3);
  block(backWall, 0x321c2a, 0, 0.79, -3, 1.8, 1.58, 0.15);
  // A very small fox keeps the fire.
  shape(backWall, ball, 0xd76632, 0, 2.82, -3.26, 0.34, 0.28, 0.25);
  shape(backWall, ball, 0xffdfa9, 0, 2.73, -3.08, 0.2, 0.13, 0.14);
  shape(backWall, ball, wood, 0, 2.76, -2.94, 0.055);
  for (const sign of [-1, 1]) {
    shape(backWall, cone, 0xaa432c, sign * 0.21, 3.04, -3.26, 0.13, 0.32, 0.12);
    shape(backWall, ball, wood, sign * 0.13, 2.85, -3.04, 0.04);
    shape(backWall, pole, 0xffdea8, sign * 1.09, 2.7, -3.26, 0.1, 0.32, 0.1);
    shape(backWall, cone, gold, sign * 1.09, 2.94, -3.26, 0.06, 0.19, 0.06);
    block(backWall, wood, sign * 3, 1.58, -3.76, 0.08, 1.63, 0.08);
    block(backWall, wood, sign * 3, 0.66, -3.7, 2.1, 0.14, 0.52);
    for (const y of [1.57, 2.45]) block(backWall, 0x7e3942, sign * 3, y, -3.72, 1.75, 0.065, 0.06);
    shape(house, ball, sign > 0 ? 0xc47a48 : 0xe7c07b, -4, 0.98, sign * 0.84, 0.24, 0.39, 0.42);
  }
  for (const sign of [-1, 1]) {
    const log = shape(backWall, pole, wood, sign * 0.24, 0.18, -2.67, 0.12, 1.05, 0.12);
    log.rotation.z = sign * 1.28;
  }
  const flames = [-1, 0, 1].map((i) =>
    shape(backWall, cone, i ? 0xff7733 : 0xffcf60, i * 0.43, 0.57, -2.88, 0.4, 1, 0.3),
  );
  const fire = new T.PointLight(0xff9933, 14, 8);
  fire.position.set(0, 1, -2);
  house.add(fire);
  const beacon = new T.Mesh(new T.OctahedronGeometry(0.48), new T.MeshBasicMaterial({ color: 0xffe697 }));
  beacon.position.set(0, 3, 4.4);
  front.add(beacon);
  const heartShape = new T.Shape();
  heartShape.moveTo(0, -0.23);
  heartShape.bezierCurveTo(-0.58, 0.12, -0.14, 0.37, 0, 0.16);
  heartShape.bezierCurveTo(0.14, 0.37, 0.58, 0.12, 0, -0.23);
  const heart = new T.Mesh(
    new T.ShapeGeometry(heartShape),
    new T.MeshBasicMaterial({ color: 0xff6586, side: T.DoubleSide }),
  );
  heart.visible = false;
  scene.add(heart);
  let touchAt = -10000,
    kiss = false;
  let approachingSince = 0;
  const clearBetween = (a: Point, b: Point) =>
    [0.2, 0.4, 0.5, 0.6, 0.8].every((f) => !blocked(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, obstacles));
  session.gesture = (kind, mutual) => {
    const [a, b] = people.map((person) => person.root.position);
    if (session.seeking || a.distanceTo(b) > 2.4 || !clearBetween(a, b)) return false;
    session.goal = 'stay';
    session.turn = 0;
    session.revision++;
    session.holding = kind === 'hand';
    if (kind === 'hand') {
      touchAt = -10000;
      const gap = Math.hypot(b.x - a.x, b.z - a.z);
      const scale = 1.04 / gap;
      const x = a.x + (b.x - a.x) * scale,
        z = a.z + (b.z - a.z) * scale;
      if (gap < 0.01 || blocked(x, z, obstacles)) {
        session.holding = false;
        return false;
      }
      b.set(x, height(x, z), z);
      session.notice?.('We joined hands');
      return true;
    }
    kiss = kind === 'kiss';
    touchAt = performance.now();
    session.notice?.(
      mutual ? (kiss ? 'We kissed' : 'We hugged') : kiss ? 'Jaclyn kissed Ash' : 'Jaclyn hugged Ash',
    );
    return true;
  };
  session.ahead = () => {
    const root = people[1].root;
    return {
      x: root.position.x + 3 * Math.sin(root.rotation.y),
      z: root.position.z + 3 * Math.cos(root.rotation.y),
    };
  };
  function view(offset: number, wide: boolean) {
    if (renderer.getContext().isContextLost()) throw new Error('No WebGL');
    const { root, body } = people[1];
    const w = wide ? 416 : 640,
      h = wide ? 260 : 400;
    const eye = new T.PerspectiveCamera(wide ? 72 : 66, w / h, 0.06, 120);
    eye.position.copy(body.localToWorld(new T.Vector3(0, 1.415, 0.27)));
    eye.lookAt(
      eye.position
        .clone()
        .add(new T.Vector3(Math.sin(root.rotation.y + offset), -0.15, Math.cos(root.rotation.y + offset))),
    );
    const target = new T.WebGLRenderTarget(w, h);
    target.texture.colorSpace = T.SRGBColorSpace;
    const pixels = new Uint8Array(w * h * 4);
    const previous = renderer.getRenderTarget();
    const background = scene.background;
    const visible = root.visible;
    try {
      root.visible = false;
      scene.background = new T.Color(0xffceb5);
      fades.forEach((update) => update(visibility.map(() => 1)));
      renderer.setRenderTarget(target);
      ink.face(eye, illustrated);
      pair.cover();
      renderer.render(scene, eye);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
    } finally {
      renderer.setRenderTarget(previous);
      target.dispose();
      scene.background = background;
      root.visible = visible;
      ink.face(cam, illustrated);
      pair.cover();
      fades.forEach((update) => update(visibility));
    }
    if (!pixels.some(Boolean)) throw new Error('Empty view');
    const photo = document.createElement('canvas');
    photo.width = w;
    photo.height = h;
    const ctx = photo.getContext('2d')!;
    const frame = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      frame.data.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
    }
    ctx.putImageData(frame, 0, 0);
    return photo;
  }
  session.look = async () => {
    const wide = !!session.seeking;
    const front = view(0, wide);
    const photo = wide ? document.createElement('canvas') : front;
    if (wide) {
      photo.width = front.width * 2;
      photo.height = front.height * 2;
      const ctx = photo.getContext('2d')!;
      for (let i = 0; i < 4; i++)
        ctx.drawImage(
          i ? view((-i * Math.PI) / 2, true) : front,
          (i % 2) * front.width,
          Math.floor(i / 2) * front.height,
        );
    }
    return new Promise<Blob>((resolve, reject) =>
      photo.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('No frame'))),
        'image/jpeg',
        wide ? 0.73 : 0.86,
      ),
    );
  };
  let plan: ReturnType<typeof planner> | undefined,
    path: Point[] = [],
    nextPlan = 0,
    revision = -1;
  let targetStar: (typeof stars)[number] | undefined;
  let yaw = 0.275,
    pitch = 0.105,
    joyX = 0,
    joyZ = 0,
    stick = -1,
    look = -1,
    lastX = 0,
    lastY = 0,
    found = 0;
  if (saved && saved.people.every((p) => !blocked(p.x, p.z, obstacles))) {
    saved.people.forEach(({ x, z, y }, i) => {
      people[i].root.position.set(x, height(x, z), z);
      people[i].root.rotation.y = y;
    });
    yaw = saved.yaw;
    pitch = saved.pitch;
    stars.forEach((star, i) => {
      if (saved.stars & (1 << i)) {
        star.visible = false;
        found++;
      }
    });
    count(found);
  }
  const [jackPos, ashPos] = people.map((person) => person.root.position);
  session.cover = () => hidingSpots(jackPos, obstacles, (plan ??= planner(obstacles)));
  session.conceal = ({ x, z }) => {
    touchAt = -10000;
    ashPos.set(x, height(x, z), z);
    people[1].root.rotation.y = Math.atan2(jackPos.x - x, jackPos.z - z);
    checkpoint();
  };
  session.tag = () => canTag(jackPos, ashPos, obstacles);
  session.hint = (level) => {
    const distance = Math.hypot(jackPos.x - ashPos.x, jackPos.z - ashPos.z);
    const heat =
      distance < 3
        ? 'Burning up!'
        : distance < 10
          ? 'Hot'
          : distance < 20
            ? 'Warm'
            : distance < 32
              ? 'Cool'
              : 'Freezing';
    if (level === 1) return heat + '…';
    const angle = Math.atan2(jackPos.x - ashPos.x, jackPos.z - ashPos.z) - yaw;
    const arrow = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8];
    return (
      heat +
      ' · ' +
      arrow +
      (level > 2
        ? ' · ' + (cottageDistance(ashPos.x, ashPos.z) < 0 ? 'Check indoors' : 'Look among the pines')
        : '')
    );
  };
  function checkpoint() {
    save?.({
      people: people.map(({ root }) => ({ x: root.position.x, z: root.position.z, y: root.rotation.y })),
      stars: stars.reduce((mask, star, i) => (star.visible ? mask : mask | (1 << i)), 0),
      yaw,
      pitch,
    });
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal },
    keys = new Set<string>();
  const knob = pad.firstElementChild as HTMLElement;
  function steer(e: PointerEvent) {
    if (e.pointerId !== stick) return;
    const rect = pad.getBoundingClientRect(),
      dx = e.clientX - rect.left - rect.width / 2,
      dz = e.clientY - rect.top - rect.height / 2;
    const length = Math.max(37, Math.hypot(dx, dz));
    joyX = dx / length;
    joyZ = dz / length;
    knob.style.transform = 'translate(' + joyX * 37 + 'px,' + joyZ * 37 + 'px)';
  }
  function stop() {
    stick = -1;
    joyX = joyZ = 0;
    knob.style.transform = '';
  }
  pad.addEventListener(
    'pointerdown',
    (e) => {
      if (stick < 0) {
        stick = e.pointerId;
        pad.setPointerCapture(stick);
        steer(e);
      }
    },
    opts,
  );
  pad.addEventListener('pointermove', steer, opts);
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    pad.addEventListener(
      event,
      (e) => {
        if (e.pointerId === stick) stop();
      },
      opts,
    );
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (look < 0) {
        look = e.pointerId;
        canvas.setPointerCapture(look);
        lastX = e.clientX;
        lastY = e.clientY;
      }
    },
    opts,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (look !== e.pointerId) return;
      yaw -= (e.clientX - lastX) * 0.008;
      pitch = T.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.005, 0.08, 1.05);
      lastX = e.clientX;
      lastY = e.clientY;
    },
    opts,
  );
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      look = -1;
    },
    opts,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (!(e.target instanceof HTMLInputElement)) keys.add(e.code);
    },
    opts,
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts);
  function reset() {
    stop();
    keys.clear();
    look = -1;
  }
  window.addEventListener('pagehide', checkpoint, opts);
  document.addEventListener('visibilitychange', checkpoint, opts);
  canvas.addEventListener('webglcontextlost', checkpoint, opts);
  const autosave = window.setInterval(() => {
    if (!document.hidden) checkpoint();
  }, 2000);
  window.addEventListener('blur', reset, opts);
  document.addEventListener('visibilitychange', reset, opts);
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  });
  resize.observe(canvas);
  let frame = 0,
    previous = 0,
    started = false;
  const focus = new T.Vector3(0, height(0, 8) + 1, 8);
  let close = false,
    bank = false,
    lastSnapshot = -Infinity;
  let lastPlace = { x: 0, z: 8 };
  function tick(ms: number) {
    frame = requestAnimationFrame(tick);
    if (document.hidden || ms - previous < 31) return;
    const dt = Math.min(0.05, (ms - previous) / 1000),
      t = ms * 0.001;
    previous = ms;
    const idx = Number(active.current),
      p = people[idx].root.position,
      other = people[1 - idx].root.position;
    const key = (code: string) => Number(keys.has(code));
    yaw += dt * 2 * (key('ArrowLeft') - key('ArrowRight'));
    const [dx, dz] = stride(
      joyX + key('KeyD') - key('KeyA'),
      joyZ + key('KeyS') - key('KeyW') + key('ArrowDown') - key('ArrowUp'),
      yaw,
      dt,
    );
    const x = p.x,
      z = p.z;
    if (session.holding) {
      // Pivot toward the direction of travel without swapping sides.
      if (Math.hypot(dx, dz) > 0.001) {
        const angle = Math.atan2(p.z - other.z, other.x - p.x);
        const delta = Math.atan2(dx, dz) - angle;
        const turn = T.MathUtils.clamp(
          Math.atan2(Math.sin(2 * delta), Math.cos(2 * delta)) / 2,
          -dt * 4,
          dt * 4,
        );
        const b = { x: p.x + 1.04 * Math.cos(angle + turn), z: p.z - 1.04 * Math.sin(angle + turn) };
        if (!blocked(b.x, b.z, obstacles) && clearBetween(p, b)) {
          other.x = b.x;
          other.z = b.z;
        }
      }
      // Move as a pair. Never pull either person through a wall or tree.
      for (const [u, v] of [
        [dx, 0],
        [0, dz],
      ]) {
        if (!u && !v) continue;
        const a = { x: p.x + u, z: p.z + v },
          b = { x: other.x + u, z: other.z + v };
        if (blocked(a.x, a.z, obstacles) || blocked(b.x, b.z, obstacles) || !clearBetween(a, b)) continue;
        p.x = a.x;
        p.z = a.z;
        other.x = b.x;
        other.z = b.z;
      }
    } else walk(p, dx, dz, [...obstacles, { x: other.x, z: other.z, r: 0.69 }]);
    const distance = Math.hypot(p.x - x, p.z - z);
    if (distance > 0.001) {
      if (!started) {
        started = true;
        moved();
      }
      const root = people[idx].root,
        delta = Math.atan2(p.x - x, p.z - z) - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 15);
    }
    let travel = session.holding ? distance : 0;
    if (session.approach) {
      approachingSince ||= ms;
      const kind = session.approach;
      const ready = Math.hypot(p.x - other.x, p.z - other.z) < 1.5 && session.gesture?.(kind, true);
      if (ready || ms - approachingSince > 18000) {
        session.approach = undefined;
        session.goal = 'stay';
        session.arrived?.(ready ? kind : null);
      }
    } else approachingSince = 0;
    if (revision !== session.revision) {
      revision = session.revision;
      path = [];
      nextPlan = 0;
      const range = (star: (typeof stars)[number]) =>
        Math.hypot(star.position.x - other.x, star.position.z - other.z);
      targetStar = stars.filter((s) => s.visible).sort((a, b) => range(a) - range(b))[0];
    }
    if (!idx && !session.holding && session.goal !== 'stay') {
      const goal = session.goal;
      const dest =
        goal === 'go'
          ? session.point
          : goal === 'meet'
            ? p
            : goal === 'pond'
              ? { x: 4, z: 1 }
              : targetStar?.visible
                ? targetStar.position
                : null;
      if (dest && Math.hypot(dest.x - other.x, dest.z - other.z) > (goal === 'meet' ? 1.35 : 0.49)) {
        if (ms >= nextPlan) {
          plan ??= planner(obstacles);
          path = plan(other, dest);
          nextPlan = ms + (goal === 'meet' ? 650 : 2400);
        }
        const step = path[0];
        if (step) {
          const a = step.x - other.x,
            b = step.z - other.z,
            length = Math.hypot(a, b);
          const x = other.x,
            z = other.z,
            k = Math.min(1, (dt * 4.3) / Math.max(0.001, length));
          walk(other, a * k, b * k, [...obstacles, { x: p.x, z: p.z, r: 0.71 }]);
          travel = Math.hypot(other.x - x, other.z - z);
          if (length <= dt * 4.3) path.shift();
          if (travel > 0.001) {
            const root = people[1].root,
              angle = Math.atan2(other.x - x, other.z - z) - root.rotation.y;
            root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 14);
          }
        }
      } else if (goal !== 'meet') {
        if (goal === 'pond' || goal === 'go')
          session.notice?.(goal === 'pond' ? 'Ash reached the pond' : 'Ash reached the chosen spot');
        session.goal = 'stay';
      } else nextPlan = 0;
    }
    people.forEach(({ root, body, limbs }, i) => {
      root.position.y = height(root.position.x, root.position.z);
      const pace = Math.min(1, (i === idx ? distance : travel) / (dt * 4));
      people[i].phase += dt * (6 + pace * 7);
      const swing = Math.sin(people[i].phase) * pace;
      body.position.y = Math.abs(swing) * 0.06 + Math.sin(t * 2 + i) * 0.01;
      limbs.forEach(({ leg, knee, arm, sign }) => {
        leg.rotation.x = sign * swing * 0.66;
        knee.rotation.x = Math.max(0, sign * swing) * 0.7;
        arm.position.y = 1.09;
        arm.rotation.set(-sign * swing * 0.69, 0, 0);
      });
    });
    const phase = (ms - touchAt) / (kiss ? 1800 : 2800);
    const embrace =
      phase >= 0 && phase < 1 && p.distanceTo(other) < 2.6 && !session.seeking
        ? Math.min(1, phase * 5, (1 - phase) * 5)
        : 0;
    if (!embrace && phase > 0) touchAt = -10000;
    heart.visible = embrace > 0;
    if (embrace) {
      heart.position.lerpVectors(p, other, 0.5);
      heart.position.y += 2.1 + phase * 0.65;
      heart.scale.setScalar(embrace);
    }
    for (const { root, body, limbs } of people) {
      body.position.z = 0;
      body.rotation.set(0, 0, 0);
      if (session.holding) {
        const angle = Math.atan2(p.z - other.z, other.x - p.x);
        const facing = distance > 0.001 ? Math.atan2(p.x - x, p.z - z) : people[0].root.rotation.y;
        root.rotation.y = angle + (Math.cos(angle - facing) < 0 ? Math.PI : 0);
        const sign = (root.position === p ? 1 : -1) * (Math.cos(root.rotation.y - angle) > 0 ? 1 : -1);
        const inner = limbs.find((l) => l.sign === sign)!.arm;
        inner.rotation.set(0, 0, sign * 0.57);
        inner.position.y = 1.09 + (other.y - p.y) * (root.position === p ? 0.5 : -0.5) - body.position.y;
      }
      if (!embrace) continue;
      const dest = root.position === p ? other : p;
      root.rotation.y = Math.atan2(dest.x - root.position.x, dest.z - root.position.z);
      const gap = Math.hypot(p.x - other.x, p.z - other.z);
      body.position.z = (gap - 0.69) * 0.5 * embrace;
      body.rotation.x = (kiss ? 0.055 : 0.02) * embrace;
      body.rotation.z = (kiss ? 0.06 : 0.135) * embrace;
      for (const { arm } of limbs) arm.rotation.x = -(kiss ? 0.95 : 1.55) * embrace;
    }
    flames.forEach((f, i) => (f.scale.y = 1 + 0.23 * Math.sin(9 * t + i * 7)));
    beacon.rotation.y = t;
    stars.forEach((star, i) => {
      if (!star.visible) return;
      const a = star.position;
      star.rotation.y = t * 1.65;
      star.position.y = height(a.x, a.z) + 1 + Math.sin(i + t * 3) * 0.14;
      if (
        Math.hypot(p.x - a.x, p.z - a.z) < 1.18 ||
        (session.goal === 'star' && star === targetStar && Math.hypot(other.x - a.x, other.z - a.z) < 1.18)
      ) {
        session.notice?.(
          (Math.hypot(p.x - a.x, p.z - a.z) < 1.18 ? (idx ? 'Ash' : 'Jaclyn') : 'Ash') +
            ' collected star ' +
            (i + 1),
        );
        star.visible = false;
        count(++found);
        checkpoint();
      }
    });
    if (ms - lastSnapshot > 200) {
      lastSnapshot = ms;
      const [jack, ash] = people.map((w) => w.root.position);
      const distance = Math.hypot(jack.x - ash.x, jack.z - ash.z);
      if (!close && distance < 1.45) session.notice?.('We came within reach');
      if (distance < 1.45) close = true;
      if (distance > 3.5) close = false;
      const d = shore(jack.x, jack.z);
      if (!bank && d < 1.32) session.notice?.('Jaclyn reached the pond');
      if (d < 1.32) bank = true;
      if (d > 1.9) bank = false;
      if (Math.hypot(jack.x - lastPlace.x, jack.z - lastPlace.z) > 10) {
        lastPlace = { x: jack.x, z: jack.z };
        session.notice?.('Jaclyn explored further');
      }
      session.snapshot = 'ready';
      const angle = Math.atan2(p.x + 3, p.z + 17) - yaw;
      session.guide?.(
        cottageDistance(p.x, p.z) < 0
          ? 'Home'
          : ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8],
      );
    }
    planting.time.value = t;
    water.position.y = -0.04 + Math.sin(t) * 0.008;
    rings.forEach((m, i) => {
      const f = (i * 0.21 + t * 0.29) % 1;
      m.scale.setScalar(0.1 + f);
      m.material.opacity = (1 - f) * 0.54;
    });
    focus.lerp(new T.Vector3(p.x, p.y + 1.07, p.z), 1 - Math.exp(-dt * 11));
    const rayX = Math.sin(yaw) * Math.cos(pitch),
      rayZ = Math.cos(yaw) * Math.cos(pitch);
    let arm = cam.aspect < 1 ? 6.5 : 4.4;
    for (let n = 0.55; n < arm; n += 0.28) {
      const x = focus.x + rayX * n,
        z = focus.z + rayZ * n;
      if (height(x, z) + 0.23 > focus.y + n * Math.sin(pitch)) {
        arm = Math.max(1.5, n - 0.4);
        break;
      }
    }
    cam.position.set(focus.x + rayX * arm, focus.y + Math.sin(pitch) * arm, focus.z + rayZ * arm);
    crowns.forEach((tree, i) => {
      const hidden = occludes(p, cam.position, tree) || occludes(focus, cam.position, tree);
      visibility[i] = hidden ? Math.max(0, visibility[i] - dt * 12) : Math.min(1, visibility[i] + dt * 4);
    });
    fades.forEach((update) => update(visibility));
    cam.lookAt(focus);
    if (session.turn) {
      people[1].root.rotation.y += (session.turn * Math.PI) / 2;
      session.turn = 0;
    }
    heart.quaternion.copy(cam.quaternion);
    // Cut away only for the player's camera. Ash's look always sees solid walls.
    const near = cottageDistance(p.x, p.z) < 0.6;
    const wallParts = [roof, front, backWall, ...sides];
    if (near) {
      roof.visible = false;
      front.visible = cam.position.z < -17;
      backWall.visible = cam.position.z > -25;
      sides[0].visible = cam.position.x > -8;
      sides[1].visible = cam.position.x < 2;
    } else if (cottageDistance(cam.position.x, cam.position.z) < 0.5) {
      house.visible = false;
    }
    const activePair = pair.update(
      !session.original,
      dt,
      idx ? [travel, distance] : [distance, travel],
      !!session.holding,
      embrace,
      kiss,
    );
    illustrated = !activePair && session.storybook !== false && !session.holding && !embrace;
    ink.face(cam, illustrated);
    pair.cover();
    renderer.render(scene, cam);
    house.visible = true;
    wallParts.forEach((part) => (part.visible = true));
  }
  frame = requestAnimationFrame(tick);
  return () => {
    clearInterval(autosave);
    checkpoint();
    delete session.cover;
    delete session.conceal;
    delete session.tag;
    delete session.hint;
    delete session.gesture;
    delete session.ahead;
    delete session.look;
    cancelAnimationFrame(frame);
    resize.disconnect();
    abort.abort();
    planting.dispose();
    pair.dispose();
    scene.traverse((object) => {
      if (object instanceof T.Mesh) {
        object.geometry.dispose();
        object.material.dispose();
        if (object instanceof T.InstancedMesh) object.dispose();
      }
    });
    ink.dispose();
    renderer.dispose();
  };
}
