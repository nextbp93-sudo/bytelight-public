import React from 'react';

// Small gold-ink illustrations for the lock screen only.
export function LockSky({ code, day }: { code: number; day: boolean }) {
  const sky = code <= 1 ? (day ? 'Sun' : 'Moon')
    : code === 2 ? (day ? 'Partly sunny' : 'Partly cloudy night')
    : code === 45 || code === 48 ? 'Fog'
    : code < 50 ? 'Cloudy'
    : code >= 95 ? 'Thunderstorm'
    : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'Snow' : 'Rain';
  const star = <path fill="#ffe198" stroke="none" d="M0-5Q.6-.6 4 0Q.6.6 0 5Q-.6.6-4 0Q-.6-.6 0-5"/>;
  return (
    <svg role="img" aria-label={sky} width="33" height="33" viewBox="0 0 40 40"
      fill="none" stroke="#ffe19d" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round">
      {code <= 2 && <g transform={code === 2 ? 'translate(25 12) scale(.59)' : 'translate(20 20)'}>
        {day ? <>
          <circle r="8" fill="#ffc783" fillOpacity=".3"/>
          {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30})`} d={i % 2 ? 'M0 11V14' : 'M0 11V18'}/>)}
        </> : <>
          <path fill="#ffe5a4" d="M3-15A15 15 0 1 0 15 5A13 13 0 0 1 3-15Z"/>
          <g transform="translate(10 -7)">{star}</g>
        </>}
      </g>}
      {code >= 2 && <g transform={code === 2 ? 'translate(0 9)' : sky === 'Cloudy' ? 'translate(0 5)' : undefined}>
        <path fill="#542638" fillOpacity=".32" d="M12 23C1 24 2 12 11 13C13 2 27 2 29 12C38 10 39 23 29 23H12Z"/>
        <path stroke="#fff3df" strokeWidth="1.2" d="M11 13q4 0 5 3"/>
      </g>}
      {code > 2 && <g transform="translate(7 7) scale(.8)">{star}</g>}
      {sky === 'Rain' && <path fill="#ffdccf" stroke="none" d="M13 26q1 10-4 7q-2-1 4-7M22 28q1 11-4 8q-2-1 4-8M31 26q1 10-4 7q-2-1 4-7"/>}
      {sky === 'Snow' && [10,20,30].map(x => <g key={x} transform={`translate(${x} ${x === 20 ? 34 : 29})`}>{star}</g>)}
      {sky === 'Thunderstorm' && <path fill="#fff0b6" d="M21 21L14 30H20L18 38L28 26H22L26 21Z"/>}
      {sky === 'Fog' && <path d="M6 29Q13 27 20 29T34 29M10 34Q15 32 20 34T30 34"/>}
    </svg>
  );
}
