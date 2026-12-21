import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import { apiFetch } from '../bytelight/api';
import { footprint, floorY, stairs, upper } from '../lib/cottage';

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
  const upstairs: T.Object3D[] = [],
    covers: T.Object3D[] = [];
  renderer.localClippingEnabled = true;
  for (const o of [...house.children]) {
    if (!(o instanceof T.Mesh)) continue;
    if (o.name.startsWith('Door')) hinge.attach(o);
    if (/^(04|Nursery)/.test(o.name)) upstairs.push(o);
    if (/^(05|07|09)/.test(o.name)) covers.push(o);
    const m = o.material;
    m.side = T.DoubleSide;
    if (m.transparent) m.depthWrite = false;
    // Keep the floorboards underfoot when the near walls peel away.
    const floor = /^(bf8051|d09964|cf9360|d69c68|ca9259)$/.test(m.name);
    m.clippingPlanes = floor ? [sky] : [sky, wall];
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
      const near = footprint(p.x, p.z) < 0.68;
      const climbing = stairs(p.x, p.z);
      if (near) {
        covers.forEach((o) => (o.visible = false));
        const high = upper(p);
        upstairs.forEach((o) => (o.visible = high || climbing));
        sky.constant = p.y + 2.15;
      }
      if (near || footprint(eye.x, eye.z) < 1) {
        wall.normal.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        wall.constant = -wall.normal.dot(p) + (near ? 0.37 : 0.76);
      }
    },
    restore() {
      sky.constant = wall.constant = 100;
      upstairs.forEach((o) => (o.visible = true));
      covers.forEach((o) => (o.visible = true));
    },
  };
}
