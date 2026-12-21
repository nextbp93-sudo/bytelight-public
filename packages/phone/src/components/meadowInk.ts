import * as T from 'three';

export function storySky(scene: T.Scene) {
  const dusk = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader: `varying vec3 dir;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float haze(vec2 p){return .52*noise(p)+.27*noise(p*2.1)+.14*noise(p*4.3)+.07*noise(p*9.);}
    void main(){
    vec3 d=normalize(dir);float y=d.y;
    float r=distance(d,normalize(vec3(-.394,.193,-1.)));
    vec3 c=mix(vec3(1.,.72,.52),vec3(.95,.54,.58),smoothstep(.04,.22,y));
    c=mix(c,vec3(.23,.18,.47),smoothstep(.15,.44,y));
    vec2 uv=d.xz*9.+vec2(0.,y*38.);
    float cloud=haze(uv);
    c=mix(c,vec3(1.,.77,.67),smoothstep(.48,.74,cloud)*.54);
    c+=vec3(.32,.21,.08)*exp(-r*8.)+vec3(.22,.2,.15)*exp(-r*26.);
    c=mix(c,vec3(1.,1.,.89),1.-smoothstep(.019,.021,r));
    for(int i=0;i<3;i++){
      float j=float(i);
      float h=.047-.032*j+.118*haze(d.xz*22.+j*23.)+.017*noise(d.xz*181.);
      vec3 ridge=mix(vec3(.75,.5,.62),vec3(.36,.29,.47),j*.44);
      c=mix(c,ridge+vec3(.36,.23,.12)*exp(-r*6.),1.-smoothstep(h,h+.002,y));}
    vec2 q=d.xy-normalize(vec3(-.215,.303,-1.)).xy;
    if(d.z<0.)c+=vec3(1.,.93,.73)*(.5*exp(-length(q)*155.)+exp(-min(abs(q.x),abs(q.y))*1300.-length(q)*92.));
    gl_FragColor=vec4(c + (hash(floor(gl_FragCoord.xy))-.5)*.026,1.);
    }`,
    }),
  );
  dusk.frustumCulled = false;
  dusk.renderOrder = 100;
  scene.add(dusk);
}

// Pixel bounds (left, top, right, bottom) in the transparent 1024 x 1536 atlas.
// Profile faces right and is mirrored for leftward travel.
const frames = [
  [
    [35, 14, 304, 731],
    [342, 16, 682, 715],
    [731, 13, 995, 731],
  ],
  [
    [41, 753, 306, 1524],
    [314, 753, 697, 1513],
    [712, 753, 980, 1524],
  ],
];

export function inkFigures(people: { root: T.Group; body: T.Group }[]) {
  let ready = false;
  const atlas = new T.TextureLoader().load('/elsewhere-ink.webp', () => {
    ready = true;
  });
  atlas.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map: atlas, alphaTest: 0.48 });
  const figures = people.map(({ root }, i) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), material);
    mesh.name = 'ink';
    mesh.visible = false;
    root.add(mesh);
    return { mesh, index: -1 };
  });
  return {
    face(camera: T.Camera, enabled: boolean) {
      figures.forEach((state, i) => {
        const { root, body } = people[i];
        const { mesh } = state;
        mesh.visible = enabled && ready;
        body.visible = !mesh.visible;
        if (!mesh.visible) return;
        const bearing = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
        const angle = bearing - root.rotation.y;
        mesh.rotation.y = angle;
        mesh.position.y = body.position.y;
        const front = Math.cos(angle);
        const index = front > 0.67 ? 0 : front < -0.67 ? 2 : 1;
        if (index !== state.index) {
          const [l, t, r, b] = frames[i][index];
          const uv = mesh.geometry.attributes.uv;
          for (let j = 0; j < 4; j++) uv.setXY(j, (j % 2 ? r : l) / 1024, 1 - (j < 2 ? t : b) / 1536);
          uv.needsUpdate = true;
          state.index = index;
          mesh.scale.y = i ? 1.89 : 1.76;
          mesh.scale.x = (mesh.scale.y * (r - l)) / (b - t);
        }
        mesh.scale.x = Math.abs(mesh.scale.x) * (index === 1 && Math.sin(angle) > 0 ? -1 : 1);
      });
    },
    dispose: () => atlas.dispose(),
  };
}
