import * as T from 'three';
import { storySky } from './meadowInk';

const ink = new T.Color(0x3d2a22);
function painted(color: number, paper = 0.14) {
  const material = new T.MeshLambertMaterial({ color });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.paperStrength = { value: paper };
    shader.fragmentShader = `uniform float paperStrength;
      float paper(vec2 p){return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);}
    ` + shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
       float grain=(paper(gl_FragCoord.xy*.48)-.5)*paperStrength;
       gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.953,.902,.816),max(0.,grain));
       gl_FragColor.rgb*=1.-max(0.,-grain)*.42;`,
    );
  };
  return material;
}

function mesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  position: [number, number, number],
  scale: [number, number, number],
) {
  const item = new T.Mesh(geometry, material);
  item.position.set(...position);
  item.scale.set(...scale);
  parent.add(item);
  return item;
}

function outline(source: T.Mesh, width = 1.035) {
  const line = new T.Mesh(
    source.geometry,
    new T.MeshBasicMaterial({ color: ink, side: T.BackSide, transparent: true, opacity: 0.72 }),
  );
  line.position.copy(source.position);
  line.rotation.copy(source.rotation);
  line.scale.copy(source.scale).multiplyScalar(width);
  line.renderOrder = -1;
  source.parent?.add(line);
}

function person(scene: T.Scene, ash: boolean, x: number) {
  const root = new T.Group();
  root.position.set(x, 0, 1.15);
  root.rotation.y = Math.PI;
  scene.add(root);
  const skin = painted(ash ? 0xb97149 : 0xd99a73, 0.1);
  const hair = painted(ash ? 0x241a17 : 0x824528, 0.2);
  const cloth = painted(ash ? 0x332d2c : 0x762f42, 0.2);
  const trouser = painted(0x665347, 0.18);
  const boot = painted(0x3e2923, 0.14);
  const sphere = new T.SphereGeometry(1, 16, 12);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 12);
  const torso = mesh(root, new T.CylinderGeometry(0.7, ash ? 0.9 : 1.05, 1, 12), cloth, [0, 1.18, 0], [.35, .62, .25]);
  outline(torso);
  const head = mesh(root, sphere, skin, [0, 2.04, 0], [.27, .34, .27]);
  outline(head, 1.04);
  const hairMass = mesh(root, sphere, hair, [0, 2.18, -.025], [ash ? .33 : .36, ash ? .27 : .3, .31]);
  outline(hairMass, 1.035);
  if (!ash) {
    for (const side of [-1, 1]) {
      const lock = mesh(root, cylinder, hair, [side * .24, 1.65, -.04], [.07, .72, .07]);
      lock.rotation.z = side * .15;
    }
    for (const y of [.85, .55, .25]) {
      const tier = mesh(root, new T.CylinderGeometry(.73, 1, .5, 16), cloth, [0, y, 0], [.58 + (.85 - y) * .11, 1, .45]);
      outline(tier, 1.025);
    }
  }
  for (const side of [-1, 1]) {
    const arm = mesh(root, cylinder, cloth, [side * .38, 1.25, 0], [.085, .55, .085]);
    arm.rotation.z = side * -.08;
    mesh(root, sphere, skin, [side * .42, .69, 0], [.085, .11, .085]);
    if (ash) {
      mesh(root, cylinder, trouser, [side * .15, .43, 0], [.13, .67, .14]);
      mesh(root, sphere, boot, [side * .15, -.16, -.08], [.16, .13, .26]);
    } else {
      mesh(root, sphere, boot, [side * .15, -.16, -.08], [.15, .12, .24]);
    }
  }
  if (ash) {
    const locket = mesh(root, sphere, painted(0xd8c4a2, .05), [0, 1.47, -.27], [.06, .085, .025]);
    outline(locket, 1.07);
  }
  return root;
}

export async function buildDoorstep(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.45));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0xf3e6d0);
  scene.fog = new T.Fog(0xf3e6d0, 13, 28);
  storySky(scene);
  const camera = new T.PerspectiveCamera(43, 1, .1, 80);
  let yaw = 0;
  camera.position.set(0, 2.45, 7.7);
  scene.add(new T.HemisphereLight(0xffedda, 0x6a557a, 2.25));
  const sun = new T.DirectionalLight(0xffc98c, 3.2);
  sun.position.set(-7, 7, 4);
  scene.add(sun);

  const ground = mesh(scene, new T.CircleGeometry(14, 64).rotateX(-Math.PI / 2), painted(0xb09a68, .25), [0, -.23, -2], [1, 1, 1]);
  outline(ground, 1.002);
  const wallMat = painted(0xd7aa78, .24), roofMat = painted(0xa85b43, .2), woodMat = painted(0x50342d, .16);
  const cottage = new T.Group();
  cottage.position.set(0, 0, -3.3);
  scene.add(cottage);
  const wall = mesh(cottage, new T.BoxGeometry(1, 1, 1), wallMat, [0, 1.35, 0], [5.7, 3.15, 1.1]);
  outline(wall, 1.018);
  for (const side of [-1, 1]) {
    const roof = mesh(cottage, new T.BoxGeometry(1, 1, 1), roofMat, [side * 1.48, 3.13, 0], [3.7, .25, 1.55]);
    roof.rotation.z = side * .44;
    outline(roof, 1.02);
  }
  const door = mesh(cottage, new T.BoxGeometry(1, 1, 1), woodMat, [0, .9, .58], [1.25, 1.9, .12]);
  outline(door, 1.035);
  for (const side of [-1, 1]) {
    const window = mesh(cottage, new T.BoxGeometry(1, 1, 1), painted(0xf1bd67, .07), [side * 1.8, 1.55, .58], [.72, .85, .1]);
    outline(window, 1.045);
  }
  const step = mesh(cottage, new T.BoxGeometry(1, 1, 1), painted(0xa58266, .2), [0, -.05, .9], [1.75, .18, .85]);
  outline(step, 1.025);

  const trunk = new T.CylinderGeometry(.11, .17, 2.8, 8);
  const crown = new T.ConeGeometry(.55, 4.8, 12);
  for (const x of [-3.5, 3.5]) {
    mesh(scene, trunk, woodMat, [x, 1.1, -2.7], [1, 1, 1]);
    const top = mesh(scene, crown, painted(0x3f584b, .23), [x, 3.2, -2.7], [1, 1, 1]);
    outline(top, 1.025);
  }
  const stemMat = painted(0x536548, .15), flowerMat = painted(0x80669a, .24);
  for (let i = 0; i < 44; i++) {
    const x = -5.7 + (i % 22) * .54 + Math.sin(i * 4.3) * .12;
    const z = 2.25 + Math.floor(i / 22) * .5 + Math.cos(i * 2.7) * .1;
    const h = .42 + (i % 5) * .07;
    mesh(scene, new T.CylinderGeometry(.012, .018, 1, 5), stemMat, [x, h / 2 - .2, z], [1, h, 1]);
    mesh(scene, new T.SphereGeometry(.09, 7, 5), flowerMat, [x, h - .16, z], [1, 1.45, 1]);
  }
  person(scene, false, -.52);
  person(scene, true, .56);

  const paper = new T.CanvasTexture(document.createElement('canvas'));
  paper.dispose(); // Paper grain is injected in materials; keep the proof allocation-free.
  let down = false, last = 0;
  const start = (event: PointerEvent) => { down = true; last = event.clientX; canvas.setPointerCapture(event.pointerId); };
  const move = (event: PointerEvent) => { if (down) { yaw += (event.clientX - last) * .004; last = event.clientX; } };
  const end = () => { down = false; };
  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  let frame = 0;
  const render = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * renderer.getPixelRatio()) || canvas.height !== Math.round(height * renderer.getPixelRatio())) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    camera.position.x = Math.sin(yaw) * 7.7;
    camera.position.z = Math.cos(yaw) * 7.7 + .35;
    camera.lookAt(0, 1.3, -.7);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  };
  render();
  return () => {
    cancelAnimationFrame(frame);
    canvas.removeEventListener('pointerdown', start);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', end);
    canvas.removeEventListener('pointercancel', end);
    scene.traverse((object) => {
      if (object instanceof T.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    renderer.dispose();
  };
}
