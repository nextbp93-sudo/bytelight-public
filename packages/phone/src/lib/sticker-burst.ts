export type Reward = 'hearts' | 'stars' | 'both';
export function currentReward(): Reward {
  try {
    const value = localStorage.getItem('phone.sticker.reward');
    if (value === 'hearts' || value === 'stars') return value;
  } catch { /* Storage may be unavailable. */ }
  return 'both';
}
export async function burst(el: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  const origin = {x:r.left+r.width/2, y:r.top+r.height/2};
  const mode = currentReward();
  try {
    const {fire,pop,emoji,setRenderer} = await import('./sticker-rewards.js');
    setRenderer('canvas');
    if (mode !== 'hearts') fire(pop, {origin, config:{radius:74, count:10, dots:9, size:14,
      colors:['#fff1ab','#ffc7cd','#dfbeff','#ffc666'], lifetime:740, bounce:false}});
    if (mode !== 'stars') fire(emoji, {origin, config:{emojis:['💕','💗','💖'], count:9, size:18,
      angle:90, spread:145, velocity:300, gravity:710, lifetime:940}});
  } catch { /* A missing animation never blocks placing or sending a sticker. */ }
}
