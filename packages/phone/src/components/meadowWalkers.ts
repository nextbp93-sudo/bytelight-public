import { alignWalkCycle } from '../lib/meadowTiming';
import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import { apiFetch } from '../bytelight/api';

// The private Home attachment, never copied into the public phone bundle.
const source = '/api/files/91fdd818-5eac-4737-bdd8-58f8074e03e2';

function release(model: GLTF) {
  model.scene.removeFromParent();
  model.scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.geometry.dispose();
    if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
    for (const m of [obj.material].flat()) {
      m.map?.image?.close?.();
      m.map?.dispose();
      m.dispose();
    }
  });
}

// Aim in world space so either actor can stand on either side, even on a slope.
function aim(bone: T.Object3D, end: T.Object3D, target: T.Vector3) {
  const start = bone.getWorldPosition(new T.Vector3());
  const from = end.getWorldPosition(new T.Vector3()).sub(start).normalize();
  const to = target.clone().sub(start).normalize();
  turn(bone, from, to);
}

function turn(bone: T.Object3D, from: T.Vector3, to: T.Vector3) {
  const parent = bone.parent!.getWorldQuaternion(new T.Quaternion());
  const delta = new T.Quaternion().setFromUnitVectors(from, to);
  bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
}

function walker(model: GLTF, root: T.Group, isAsh: boolean) {
  const rig = model.scene;
  const clip = model.animations[0];
  const mixer = new T.AnimationMixer(rig);
  alignWalkCycle(clip);
  if (isAsh) {
    // The hips already counter-rotate. Soften the extra chest twist, passing
    // the removed yaw to the head to keep his gaze steady on this rig.
    const chest = clip.tracks.find((t) => t.name === 'chest.quaternion');
    const head = clip.tracks.find((t) => t.name === 'head.quaternion');
    if (chest && head && chest.times.length === head.times.length &&
        chest.times.every((time, i) => time === head.times[i])) {
      const twist = new T.Quaternion();
      const gaze = new T.Quaternion();
      const neutral = new T.Quaternion();
      for (let i = 0; i < chest.values.length; i += 4) {
        twist.fromArray(chest.values, i);
        gaze.fromArray(head.values, i).premultiply(twist);
        twist.slerp(neutral, 0.3).toArray(chest.values, i);
        gaze.premultiply(twist.invert()).toArray(head.values, i);
      }
    }
  }
  const action = mixer.clipAction(clip).play();
  const arms = [1, -1].map((sign) => {
    const side = sign > 0 ? 'L' : 'R';
    const bone = (name: string) => rig.getObjectByName(name + side)!;
    const upper = bone('arm'),
      lower = bone('forearm'),
      hand = bone('hand');
    if (!upper || !lower || !hand) throw Error('Missing arm');
    return { sign, upper, lower, hand, wrist: hand.quaternion.clone(), rest: upper.quaternion.clone(), elbow: lower.quaternion.clone() };
  });
  const head = rig.getObjectByName('head')!;
  const gaze = head.quaternion.clone();
  const nod = new T.Quaternion();
  rig.visible = false;
  root.add(rig);
  let weight = 0;
  return (dt: number, distance: number, holding: boolean, embrace: number, kiss: boolean, other: T.Group) => {
    const speed = distance / Math.max(dt, 0.001);
    weight = T.MathUtils.damp(weight, Math.min(1, speed / 0.8), 16, dt);
    const gap = Math.hypot(root.position.x - other.position.x, root.position.z - other.position.z);
    head.quaternion.copy(gaze);
    rig.position.y = embrace * ((other.position.y - root.position.y) / 2 + (isAsh ? -0.034 : 0.016));
    rig.position.z = (gap - (kiss ? 0.291 : 0.34)) * 0.5 * embrace;
    rig.rotation.x = embrace * (isAsh ? 0.054 : 0.028);
    rig.rotation.z = embrace * (kiss ? 0.013 : 0.059);
    // Restore procedural adjustments before sampling (also when the mixer caches a stationary pose).
    for (const a of arms) {
      a.upper.quaternion.copy(a.rest);
      a.lower.quaternion.copy(a.elbow);
      a.hand.quaternion.copy(a.wrist);
    }
    action.setEffectiveWeight(weight * (1 - embrace));
    mixer.update(dt * Math.min(2.35, speed / 0.85));
    gaze.copy(head.quaternion);
    if (embrace) {
      // Pitch around the character's lateral axis, not the imported bone's local X.
      const parent = head.parent!.getWorldQuaternion(new T.Quaternion());
      const axis = new T.Vector3(1, 0, 0).applyQuaternion(root.quaternion).applyQuaternion(parent.invert());
      nod.setFromAxisAngle(axis, embrace * (kiss ? (isAsh ? 0.38 : -0.38) : 0.13));
      head.quaternion.premultiply(nod);
    }
    const local = root.worldToLocal(other.position.clone());
    for (const { sign, upper, lower, hand } of arms) {
      const joined = holding && sign * local.x > 0;
      if (!joined && !embrace && weight > 0.999) continue;
      const shoulder = root.worldToLocal(upper.getWorldPosition(new T.Vector3()));
      const target = new T.Vector3(shoulder.x + sign * 0.075, shoulder.y - 0.59, 0.055);
      if (joined) target.set(local.x / 2 - sign * 0.035, 0.986 + local.y / 2, 0.11);
      if (embrace) {
        const high = kiss ? !isAsh : isAsh;
        const y = high ? (kiss ? 1.47 : 1.33) : 1.08;
        target.lerp(new T.Vector3(sign * 0.065, y + sign * 0.04 + local.y / 2, gap / 2 + 0.151), embrace);
      }
      const elbow = shoulder.clone().lerp(target, 0.52);
      if (embrace) elbow.y += (kiss ? (isAsh ? -0.17 : 0.08) : (isAsh ? -0.06 : -0.12)) * embrace;
      elbow.z -= joined ? 0.11 : 0.065 - embrace * 0.108;
      elbow.x += sign * (0.025 + 0.211 * embrace);
      const up = upper.quaternion.clone(),
        lo = lower.quaternion.clone();
      aim(upper, lower, root.localToWorld(elbow));
      aim(lower, hand, root.localToWorld(target));
      const blend = joined ? 1 : Math.max(embrace, 1 - weight);
      upper.quaternion.slerp(up, 1 - blend);
      lower.quaternion.slerp(lo, 1 - blend);
      if (joined) {
        // Bring palms together rather than letting the fingertips cross below the wrists.
        const wrist = hand.getWorldPosition(new T.Vector3());
        const from = wrist.clone().sub(lower.getWorldPosition(new T.Vector3())).normalize();
        const to = root.localToWorld(new T.Vector3(local.x / 2, 0.99 + local.y / 2, 0.12)).sub(wrist).normalize();
        turn(hand, from, to);
      }
    }
  };
}

export function walkers(people: { root: T.Group; body: T.Group }[]) {
  const abort = new AbortController();
  const models: GLTF[] = [];
  let updates: ReturnType<typeof walker>[] = [];
  let enabled = false;
  async function load() {
    const res = await apiFetch(source, { signal: abort.signal });
    if (!res.ok) throw Error('Unavailable models');
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const loader = new GLTFLoader();
    // The house allows blob: in img-src, not connect-src. ImageBitmapLoader
    // fetches embedded JPEGs, so use the browser's image element instead.
    loader.register((parser) => ({
      name: 'ElsewhereEmbeddedPaint',
      async loadTexture(index) {
        const image = parser.json.textures[index].source;
        const texture = await parser.loadTextureImage(index, image, new T.TextureLoader());
        // GLTFLoader can silently return null. Keep the original figures
        // instead of swapping in an unpainted pair if decoding fails.
        if (!texture) throw new Error('Missing character texture');
        return texture;
      },
    }));
    for (const name of ['Jaclyn.glb', 'Ash.glb']) {
      if (abort.signal.aborted) return;
      const model = await loader.parseAsync(new Uint8Array(files[name]).buffer, '');
      if (abort.signal.aborted) {
        release(model);
        return;
      }
      models.push(model);
    }
    updates = models.map((model, i) => walker(model, people[i].root, i === 1));
  }
  load().catch(() => {
    models.splice(0).forEach(release);
    if (!abort.signal.aborted) console.warn('Elsewhere: using original figures');
  });
  return {
    update(dt: number, steps: number[], holding: boolean, embrace: number, kiss: boolean) {
      enabled = updates.length === 2;
      updates.forEach((update, i) => {
        models[i].scene.visible = enabled;
        if (enabled) update(dt, steps[i], holding, embrace, kiss, people[1 - i].root);
      });
      return enabled;
    },
    cover() {
      if (enabled) people.forEach((p) => (p.body.visible = false));
    },
    dispose() {
      abort.abort();
      models.splice(0).forEach(release);
    },
  };
}
