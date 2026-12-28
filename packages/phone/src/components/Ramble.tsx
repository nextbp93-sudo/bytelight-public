import React, {useState} from 'react';
import GodotView from './Workshop';
import './meadow.css';

// Ordered, private Home files; only the engine is shared with the original.
const parts = [
  ['a2ad232a-7ed3-424e-919f-15bd8ed0eed4','99bc9e1b5ec758f4ed3a120874ce0f29e88e0e2ca30b49054d4ed21eebfcf55e'],
  ['460c9cf7-3017-44d2-bf38-c1ed2eef9623','2682cd3cce218b9d8ccb5c6a181473f50616d51b3523bdf379b709375225a814'],
];

export default function Ramble({back}: {back: () => void}) {
  const [status, setStatus] = useState('Opening the pond walk…');
  const [hint, show] = useState(true);
  // No CottageDoor, saved controls, chat, or key lease in the walking study.
  const [stick] = useState(() => ({
    h: 0, v: 0, yaw: 0, pitch: -.11, tapX: 0, tapY: 0,
    inBed: () => false, zoomBed: () => {},
    orbit(dx: number, dy: number) {
      this.yaw -= dx * .005;
      this.pitch = Math.min(1.15, Math.max(-1.2, this.pitch - dy * .005));
    },
  }));
  return <div className="meadow">
    <GodotView ramble={parts} stick={stick} status={setStatus} move={() => show(false)} />
    <div className="meadow-top">
      <button onClick={back}>‹ Rooms</button>
      <button onClick={() => {stick.yaw=0; stick.pitch=-.11;}}>Face north</button>
    </div>
    {(status || hint) && <p role="status">{status || 'Drag to look · Use the circle to walk'}</p>}
  </div>;
}
