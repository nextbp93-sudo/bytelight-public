import React, { memo, useEffect, useRef, useState } from 'react';
import { Hat, Back } from './FoxCouture';
import { usePipZoomies } from './usePipZoomies';

type Place = 'home' | 'chat' | 'rooms';
type Reaction = 'pet' | 'send';
export function foxPose(place: Place, typing: boolean, reaction: Reaction | null) {
  return reaction ?? (typing ? 'perk' : place === 'rooms' ? 'sleep' : 'watch');
}

const ink = '#451a2b', rust = '#bc4826', copper = '#f67b32', honey = '#ffb555', cream = '#fff0d2';

function Ear() {
  return <g className="fox-ear">
    <path fill={ink} d="M3 12V6H2V0H5V1H7V3H9V5H11V9Z"/>
    <path fill={copper} d="M4 10V5H3V2H5V3H7V5H9V8Z"/>
    <path fill={rust} d="M5 10V5H6V6H8V9Z"/>
    <path fill="#ffadb0" d="M5 9V6H6V7H7V9Z"/>
  </g>;
}

function Paw() {
  return <g>
    <path fill={ink} d="M5 21H6V20H11V21H12V25H11V26H6V25H5Z"/>
    <path fill={cream} d="M6 22H7V21H10V22H11V25H6Z"/>
    <path fill="#dfa080" d="M7 24H8V25H7ZM9 24H10V25H9Z"/>
  </g>;
}

function Eyes({ closed }: { closed: boolean }) {
  return closed ? <path fill={ink} d="M6 13H7V14H10V13H11V15H7V14H6Z"/> :
    <g className="fox-eye">
      <path fill={ink} d="M6 11H7V10H10V11H11V15H7V14H6Z"/>
      <path fill="#ffac3d" d="M8 13H10V14H8Z"/>
      <path fill="white" d="M7 11H9V12H7Z"/>
    </g>;
}

export const PerchFox = memo(function PerchFox({ place, typing = false, sends = 0, zoomies = false, onHeist, onDen, onMail, accessory }:
  { place: Place; typing?: boolean; sends?: number; zoomies?: boolean; onHeist?: () => void; onDen?: () => void; onMail?: () => void; accessory?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const sleeping = usePipZoomies(ref, zoomies, onHeist);
  const hold = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const cancel = () => window.clearTimeout(hold.current);
  useEffect(() => cancel, []);

  const previous = useRef(sends);
  const [reaction, react] = useState<{ kind: Reaction } | null>(null);
  useEffect(() => {
    if (previous.current !== sends) react({ kind: 'send' });
    previous.current = sends;
  }, [sends]);
  useEffect(() => {
    if (!reaction) return;
    const id = setTimeout(() => react(null), 1350);
    return () => clearTimeout(id);
  }, [reaction]);
  const pose = sleeping && !reaction ? "sleep" : foxPose(place, typing, reaction?.kind ?? null);
  const worn = accessory?.split(' ') ?? [];
  const closed = pose === 'sleep' || pose === 'pet';
  return <button ref={ref} type="button" className="perch-fox" data-place={place} data-pose={pose}
    aria-label={onMail ? 'Open Pip’s letter' : 'Pet the fox'}
    onPointerDown={e => {
      held.current = false;
      if (!onDen || !e.isPrimary) return;
      cancel();
      hold.current = window.setTimeout(() => { held.current = true; onDen(); }, 520);
    }}
    onPointerCancel={cancel} onPointerLeave={cancel} onPointerUp={cancel}
    onContextMenu={e => { if (onDen) e.preventDefault(); }}
    onMouseDown={e => e.preventDefault()} onClick={e => {
      if (held.current && e.detail) return;
      if (onMail) onMail(); else react({kind:'pet'});
    }}>
    {/* Keep couture inside the SVG's own raster bounds. Safari clips artwork that
        lives above the viewBox while the whole sprite is compositor-animated;
        crowns and berry leaves therefore appeared to stay on the perch when Pip
        ran. The taller viewBox preserves the fox's 2x pixel scale and gives hats
        ten source pixels of real room above his ears. */}
    <svg viewBox="0 -10 40 36" width="80" height="72" shapeRendering="crispEdges" aria-hidden="true">
      <g className="fox-tail">
        <path fill={ink} d="M20 23V17H24V14H27V11H29V9H32V8H36V7H39V14H38V17H36V20H33V22H30V23Z"/>
        <path fill={rust} d="M22 22V18H25V15H28V12H30V10H33V9H38V14H37V17H35V19H32V21H29V22Z"/>
        <path fill={copper} d="M25 20V16H28V12H31V10H36V16H34V18H31V20Z"/>
        <path fill={cream} d="M29 12V11H30V10H32V9H36V8H38V14H37V16H36V15H34V13H32V14H31V12Z"/>
      </g>
      <Back worn={worn}/>
      <path fill={ink} d="M3 23V20H5V17H24V18H27V20H29V23Z"/>
      <path fill={rust} d="M4 22V21H6V18H23V19H26V21H28V22Z"/>
      <path fill={cream} d="M10 18H20V21H17V23H13V21H10Z"/>
      <g className="fox-head">
        <Ear/><g transform="translate(30 0) scale(-1 1)"><Ear/></g>
        <path fill={ink} d="M1 16V14H3V10H4V8H7V6H10V5H13V4H17V5H20V6H23V8H26V10H27V14H29V16H27V18H24V19H21V20H18V21H12V20H9V19H6V18H3V16Z"/>
        <path fill={copper} d="M3 15H4V10H5V9H7V7H11V6H14V5H16V6H19V7H23V9H25V10H26V15H27V16H23V18H19V19H11V18H7V16H3Z"/>
        <path fill={honey} d="M9 8H12V9H9ZM18 8H21V9H18ZM14 7H16V10H15V9H14Z"/>
        <path fill={cream} d="M3 15H8V16H12V15H14V13H16V15H18V16H22V15H27V16H25V17H23V18H20V19H17V20H13V19H10V18H7V17H5V16H3Z"/>
        <Eyes closed={closed}/><g transform="translate(30 0) scale(-1 1)"><Eyes closed={closed}/></g>
        <path className="fox-nose" fill={ink} d="M13 15H17V16H16V17H14V16H13Z"/>
        <path fill="#ff9a84" d="M5 15H8V16H5ZM22 15H25V16H22Z"/>
        <Hat worn={worn}/>
      </g>
      <g className="fox-foot"><Paw/></g><g className="fox-foot" transform="translate(30 0) scale(-1 1)"><Paw/></g>
      {worn.includes('pjs') && <g>
        <path fill="#196650" d="M4 20H26V24H4Z"/>
        <path fill="#df4256" d="M4 21H26V23H4Z"/>
        <path fill="#fff0d2" d="M6 20H8V24H6ZM22 20H24V24H22Z"/>
      </g>}
      {onMail ? <g stroke={ink} strokeWidth=".6">
        <rect x="7" y="17" width="16" height="10" fill="#fff1bf"/>
        <path d="M7 17L15 23L23 17" fill="#ffdec4"/><circle cx="15" cy="23" r="2" fill="#b52052"/>
      </g> : <path fill="#ffce59" stroke={ink} strokeWidth=".45" d="M15 20L16 22L19 23L16 24L15 26L14 24L11 23L14 22Z"/>}
      {!onMail && worn.includes('bow') && worn.some(a=>['crown','cap','berry','wizard'].includes(a)) && <path fill="#dfa1ff" stroke={ink} strokeWidth=".6" d="M9 20L15 22L21 20V26L15 24L9 26Z"/>}
      {pose === 'pet' && <path className="fox-love" fill="#ff95b8" stroke="#ffe2b0" strokeWidth=".5" d="M29 2H30V1H32V2H33V3H34V2H35V1H37V2H38V5H37V6H36V7H35V8H34V9H33V8H32V7H31V6H30V5H29Z"/>}
      {pose === 'send' && <path className="fox-love" fill="#ffe39b" d="M31 0L32 3L35 4L32 5L31 8L30 5L27 4L30 3ZM38 3V5H40V6H38V8H37V6H35V5H37V3Z"/>}
    </svg>
  </button>;
});
