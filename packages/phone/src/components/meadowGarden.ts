import * as T from 'three';
import { cottageDistance, height, shore, type Obstacle } from '../lib/meadow';

// Keep visual randomness independent of the collision / hide-and-seek seed.
export function garden(scene: T.Scene, trees: Obstacle[]) {
  let seed = 4517;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const pick = (colors: string[]) => colors[Math.floor(rand() * colors.length)];
  const time = { value: 0 };
  const textures: T.Texture[] = [];
  function paint(size: number, draw: (g: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d')!;
    draw(g);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    textures.push(tex);
    return tex;
  }
  function dab(g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number, a = 0) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, w, h, a, 0, Math.PI * 2);
    g.fill();
  }
  // A worn track from the near meadow to the door, skirting the west bank.
  function track(z: number) {
    const d = T.MathUtils.smoothstep(z, -17, 7);
    return (
      -3 +
      3 * d -
      2.38 * Math.sin(d * Math.PI) ** 2 +
      0.8 * Math.sin(z * 0.35) * T.MathUtils.smoothstep(z, 7, 15)
    );
  }
  const turf = paint(1024, (g) => {
    g.fillStyle = '#90a965';
    g.fillRect(0, 0, 1024, 1024);
    g.translate(512, 512);
    g.scale(1024 / 110, 1024 / 110);
    g.globalAlpha = 0.21;
    for (let i = 0; i < 5800; i++)
      dab(
        g,
        pick(['#426d58', '#f4d67c', '#447f65', '#bad477']),
        rand() * 110 - 55,
        rand() * 110 - 55,
        rand() * 3,
        0.2 + rand() * 1.1,
        rand() - 0.5,
      );
    for (let z = -17; z < 55; z += 0.07) {
      dab(g, '#dfbb87', track(z) + rand() * 0.28 - 0.14, z, 0.78 + rand() * 0.36, 0.39);
      dab(g, '#ffe0a3', track(z) + rand() - 0.5, z, 0.2, 0.1);
    }
    // Small sunlit stones embedded in the track.
    for (let i = 0; i < 570; i++) {
      const z = rand() * 59 - 17;
      dab(g, pick(['#785a47', '#fff0cf']), track(z) + rand() * 1.5 - 0.75, z, 0.04 + rand() * 0.11, 0.058);
    }
    for (const { x, z, r } of trees) {
      const shade = g.createRadialGradient(x, z, 0, x, z, r * 1.5);
      shade.addColorStop(0, '#282038');
      shade.addColorStop(1, '#28203800');
      g.globalAlpha = 0.56;
      g.fillStyle = shade;
      g.fillRect(x - r * 1.5, z - r * 1.5, r * 3, r * 3);
    }
  });
  const treeMaps = [
    ['#283e45', '#335653', '#50775b', '#779655', '#b6bd69', '#f6d780'],
    ['#302f46', '#444b51', '#4e645f', '#668775', '#97ac84', '#e3ce89'],
    ['#66394c', '#9e475b', '#c76371', '#ea8c8a', '#ffb69b', '#ffe0b2'],
  ].map((colors) =>
    paint(512, (g) => {
      // Forks and individual brush marks keep the outer edge irregular.
      const branches = [];
      for (let i = 0; i < 42; i++) {
        const a = i * 2.4,
          r = Math.sqrt(rand()),
          x = 256 + Math.cos(a) * r * 190,
          y = 226 + Math.sin(a) * r * 148;
        g.beginPath();
        g.moveTo(256, 500);
        g.quadraticCurveTo(244 + rand() * 24, 370, x, y);
        g.lineWidth = 2 + rand() * 5;
        g.strokeStyle = '#553742';
        g.stroke();
        branches.push({ x, y });
      }
      for (const { x, y } of branches.sort((a, b) => a.y - b.y)) {
        for (let i = 0; i < 84; i++) {
          const a = i * 2.4,
            r = Math.sqrt(rand()),
            dx = Math.cos(a) * r * 55,
            dy = Math.sin(a) * r * 48;
          const k = T.MathUtils.clamp(
            Math.floor(1.7 + (230 - y) / 155 - dy / 29 - dx / 58 + rand() * 1.45),
            0,
            5,
          );
          dab(g, colors[k], x + dx, y + dy, 9 + rand() * 12, 5 + rand() * 9, rand() - 0.5);
          for (let j = 0; j < 3; j++)
            dab(
              g,
              colors[Math.min(5, k + 1)],
              x + dx + rand() * 27 - 15,
              y + dy - 10 + rand() * 12,
              2 + rand() * 5,
              2 + rand() * 2,
              rand() * 2 - 1,
            );
        }
      }
    }),
  );
  const patches = [0, 1, 2, 3, 4].map((kind) =>
    paint(256, (g) => {
      for (let i = 0; i < 76; i++) {
        const x = 22 + rand() * 212,
          y = kind ? 162 + rand() * 86 : 35 + rand() * 175;
        const lean = rand() * 36 - 18;
        g.fillStyle = pick(['#4c7452', '#6b925a', '#92ac5a', '#b5bc65', '#dfce7a']);
        g.beginPath();
        g.moveTo(x - 4, 256);
        g.quadraticCurveTo(x, y + 20, x + lean, y);
        g.lineTo(x + 4, 256);
        g.fill();
      }
      if (!kind) return;
      for (let i = 0; i < 6; i++) {
        const x = 28 + i * 38 + rand() * 13,
          y = 40 + rand() * 105;
        g.beginPath();
        g.moveTo(x + 8, 256);
        g.quadraticCurveTo(x - 12, 168, x, y);
        g.strokeStyle = '#527657';
        g.lineWidth = 2.6;
        g.stroke();
        for (let j = 0; j < 4; j++)
          dab(g, '#809a50', x + (j % 2 ? 5 : -11), y + 36 + j * 18, 14, 4, j % 2 ? -0.8 : 0.8);
        if (kind === 1) {
          for (let j = 0; j < 22; j++)
            dab(g, pick(['#fffde3', '#fff6d8', '#ffe0b8']), x + rand() * 37 - 18, y + rand() * 12, 3.8, 3.6);
        } else if (kind === 2) {
          for (let j = 0; j < 12; j++)
            dab(
              g,
              pick(['#8665ad', '#ad89cf', '#e3b8eb']),
              x + (j % 2 ? 4 : -4),
              y + j * 4,
              4,
              7,
              j % 2 ? 0.6 : -0.6,
            );
        } else {
          const c = kind === 3 ? '#ffe9d1' : '#f48875';
          for (let j = 0; j < 8; j++) {
            const a = (j * Math.PI) / 4;
            dab(g, c, x + 9 * Math.cos(a), y + 9 * Math.sin(a), 10, 5, a);
          }
          dab(g, '#efac35', x, y, 6, 6);
        }
      }
    }),
  );
  const beds = patches.map(() => [] as T.Matrix4[]);
  const dummy = new T.Object3D();
  for (let i = 0; i < 16500; i++) {
    const z = rand() * 88 - 44;
    const x = i < 15700 ? rand() * 88 - 44 : track(z) + (i % 2 ? 1 : -1) * (0.96 + rand() * 1.35);
    const d = Math.abs(x - track(z));
    if (shore(x, z) < 1.075 || cottageDistance(x, z) < 0.38 || (d < 0.78 && z > -17)) continue;
    const flowers = rand() < (d < 2.3 && z > -17 ? 0.43 : 0.21) + 0.13 * Math.sin(x * 1.8 + z * 0.67);
    const kind = flowers
      ? 1 + Math.floor((0.5 + 0.24 * Math.cos(x * 0.92) + 0.24 * Math.sin(z * 1.43)) * 4)
      : 0;
    const h = (flowers ? 0.32 + 0.39 * rand() : 0.18 + 0.26 * rand()) * (z > -17 && d < 1.25 ? 0.7 : 1);
    dummy.position.set(x, height(x, z) - (flowers ? 0.066 : 0.095), z);
    dummy.rotation.y = rand() * Math.PI;
    dummy.scale.set(h * (flowers ? 1.22 : 1.62), h, 1);
    dummy.updateMatrix();
    beds[kind].push(dummy.matrix.clone());
  }
  beds.forEach((bed, i) => {
    const mat = new T.MeshBasicMaterial({
      map: patches[i],
      side: T.DoubleSide,
      alphaTest: 0.31,
      alphaToCoverage: true,
    });
    mat.onBeforeCompile = (s) => {
      s.uniforms.breeze = time;
      s.vertexShader =
        'uniform float breeze;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
    vec2 place=instanceMatrix[3].xz;
    transformed.x+=uv.y*uv.y*(.09*sin(breeze*1.55+dot(place,vec2(.66,.49)))+.038*cos(breeze*2.3+place.y*2.));`,
        );
    };
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), mat, bed.length);
    bed.forEach((m, j) => mesh.setMatrixAt(j, m));
    scene.add(mesh);
  });
  return { turf, treeMaps, time, dispose: () => textures.forEach((t) => t.dispose()) };
}
