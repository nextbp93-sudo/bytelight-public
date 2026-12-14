import React from 'react';
import { DEFAULT_SEND_ICON_ID, getSendIcon } from '../lib/sendIcons';

export function StardustSend({ id, presses }: { id?: string; presses: number }) {
  const Icon = getSendIcon(id);
  const plane = Icon === getSendIcon(DEFAULT_SEND_ICON_ID);
  return (
    <span className="stardust-send" aria-hidden="true">
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
        {plane && <g className="stardust-plane">
          <path d="M-10 35Q-5 33 2 33T17 27" stroke="#ffd79e" strokeWidth=".9" strokeDasharray="1 2" strokeLinecap="round"/>
          <path d="M-6 31h1M2 36h1M6 30h1M12 31h1" stroke="#ffebbe" strokeWidth="1.4" strokeLinecap="round"/>
          <path d="M10 22L30 15L23 33L20 28L16 31V25Z" fill="#ea9751" stroke="#ffdf9d" strokeWidth=".8" strokeLinejoin="round"/>
          <path d="M10 22L30 15L16 25Z" fill="#fff0bc"/>
          <path d="M16 25L30 15L18 27L16 31Z" fill="#9b482c"/>
          <path d="M30 15L18 27L23 33Z" fill="#ffc37d"/>
          <path d="M18 27L30 15L23 33" stroke="#ffedbc" strokeWidth=".8"/>
        </g>}
        <g transform="translate(32 11)">
          <path key={presses} className={presses ? 'star-flash' : undefined}
            d="M0-7L1-2L4-4L2-1L6 0L2 1L4 4L1 2L0 7L-1 2L-4 4L-2 1L-6 0L-2-1L-4-4L-1-2Z"
            fill="#ff9eba" stroke="#ffe3c6" strokeWidth=".45"/>
          <circle r="1.25" fill="#fff7d8"/>
        </g>
      </svg>
      {!plane && <Icon size={18} className="absolute left-[11px] top-[15px]" />}
    </span>
  );
}
