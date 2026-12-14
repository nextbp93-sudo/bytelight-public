import React from 'react';

export function Hat({worn}:{worn:string[]}) {
  return <g stroke="#42192b" strokeWidth=".6">
    {worn.includes('crown') && <path d="M10 5L9 0L13 2L15 -2L17 2L21 0L20 5Z" fill="#ffdc78"/>}
    {worn.includes('bow') && !worn.some(a=>['crown','cap','berry','wizard'].includes(a)) && <path d="M19 4L24 6L28 3V10L24 8L19 10Z" fill="#e9a5ff"/>}
    {worn.includes('wizard') && <>
      <path d="M4 5L9 3L13 -7L21 -10L18 -6L22 3L26 5V7H4Z" fill="#6746aa"/>
      <path d="M9 3H22V5H9Z M15 -6L16 -4L18 -3L16 -2L15 0L14 -2L12 -3L14 -4Z" fill="#ffe097" stroke="none"/>
    </>}
    {(worn.includes('berry') || worn.includes('cap')) && <>
      <path d="M4 6V2H6V-1H9V-3H12V-4H18V-3H21V-1H24V2H26V6Z" fill="#eb3853"/>
      {worn.includes('berry') ? <>
        <path fill="#8cb854" d="M14 -4L13 -8H16V-5L22 -6L18 -3L20 0L15 -2L10 0L12 -3L8 -5Z"/>
        <path fill="#ffe58c" stroke="none" d="M8 1h1v2H8zM13 2h1v2h-1zM18 2h1v2h-1zM22 1h1v2h-1z"/>
      </> : <path stroke="none" fill="#fff2c9" d="M7 0h3v3H7zM13 -3h4v4h-4zM20 0h3v3h-3zM5 4h20v2H5z"/>}
    </>}
    {worn.includes('specs') && <g fill="none" stroke="#ffdf87" strokeWidth="1">
      <circle cx="8.5" cy="12.5" r="4"/><circle cx="21.5" cy="12.5" r="4"/><path d="M12 12Q15 10 18 12"/>
    </g>}
  </g>;
}

export function Back({worn}:{worn:string[]}) {
  return <>
    {worn.includes('wings') && <path fill="#733e89" stroke="#cf92ee" strokeWidth=".6" d="M15 19Q0 4 -7 6L-5 20Q0 15 2 21Q7 17 9 24H21Q23 17 28 21Q30 15 35 20L37 6Q30 4 15 19Z"/>}
    {worn.includes('cape') && <path fill="#a71648" stroke="#ffd977" strokeWidth=".7" d="M6 16L-4 26H34L24 16Z"/>}
  </>;
}
