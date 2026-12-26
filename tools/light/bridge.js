import { controls } from '/home/bytelight/workspace/bytelight/packages/phone/src/lib/workshopWalk';
const s = (window.workshop = controls());
s.idleAllowed = false;
let hour = 14; s.skyHour = () => hour;
const base = JSON.parse(s.save());
window.pose = (h, j, a, yaw, pitch, y) => {
  hour = h;
  const p=(q)=>({x:q[0],y:y??q[2]??0.6,z:q[1]});
  s.restore(JSON.stringify({...base, active:0, yaw, pitch, heading: a[3]??0, people:[p(j),p(a)], seats:0, sleepers:0}));
  // one hair of movement lets the controller settle height
  for(const who of [0,1]){s.active=who;s.v=-0.02;for(let i=0;i<4;i++)s.step(0.01);s.v=0;s.step(0.01);} s.active=0;
  s.yaw=yaw; s.pitch=pitch;
  return JSON.parse(s.save()).people;
};
