import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import { apiFetch } from '../bytelight/api';
import { cottageView } from '../lib/cottageView';
import { floorY, upper } from '../lib/cottage';

export async function loadCottage(signal: AbortSignal) {
  const response = await apiFetch('/api/files/f3a4469e-edba-45f3-8d09-943fff5ee722', { signal });
  if (!response.ok) throw Error('Cottage unavailable');
  const zip = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(zip['house.glb']).buffer, '');
  return scene;
}

export function cottage(scene: T.Scene, house: T.Group, renderer: T.WebGLRenderer) {
  const hinge = new T.Group();
  hinge.position.set(-1.13, 0, 4.18);
  house.add(hinge);
  const sky = new T.Plane(new T.Vector3(0, -1, 0), 100);
  const wall = new T.Plane(new T.Vector3(0, 0, -1), 100);
  const landing = wall.clone();
  renderer.localClippingEnabled = true;
  for (const o of [...house.children]) {
    if (!(o instanceof T.Mesh)) continue;
    if (o.name.startsWith('Door')) hinge.attach(o);
    const m = o.material;
    m.side = T.DoubleSide;
    if (m.transparent) m.depthWrite = false;
    // Keep the floorboards underfoot when the near walls peel away.
    const floor = /^(bf8051|d09964|cf9360|d69c68|ca9259)$/.test(m.name);
    // Some boards on both floors share a material in the GLB.
    if (floor && o.name.startsWith('04')) {
      o.material = m.clone();
      o.material.clippingPlanes = [sky, landing];
    } else m.clippingPlanes = floor ? [sky] : [sky, wall];
  }
  house.position.set(-3, floorY, -21);
  scene.add(house);
  return {
    door(people: T.Vector3[], dt: number) {
      const open = people.some((p) => !upper(p) && Math.abs(p.x + 3) < 2.6 && Math.abs(p.z + 17) < 3.9);
      hinge.rotation.y = T.MathUtils.damp(hinge.rotation.y, open ? -Math.PI / 2 : 0, 10, dt);
    },
    // Temporary dollhouse cutaway only for the local camera. The companion
    // camera must never see through walls during hide and seek.
    cut(p: T.Vector3, eye: T.Vector3, yaw: number) {
      const { ceiling, behind } = cottageView(p, eye);
      const x = -Math.sin(yaw),
        z = -Math.cos(yaw);
      sky.normal.set(0.025 * x, -1, 0.025 * z).normalize();
      sky.constant = -sky.normal.dot(p) + ceiling - p.y;
      // Tilt the cut slightly so that passing a parallel wall reveals
      // the room gradually from the top down, not in a single frame.
      wall.normal.set(x, -0.24, z).normalize();
      wall.constant = -wall.normal.dot(p) + behind + 0.28;
      // An upper floor in front of the stair camera is a ceiling until
      // we reach the landing. Slide its near edge back as we climb.
      landing.copy(wall);
      landing.constant += 9 * T.MathUtils.smoothstep(p.y - floorY, 2.65, 3);
    },
    restore() {
      sky.constant = wall.constant = landing.constant = 100;
    },
  };
}
