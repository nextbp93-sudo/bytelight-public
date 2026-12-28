// A 100-unit jeweller's die. Each design is gold wire, a rose North Star
// (x, y, radius), and optional solid foil. No text or wallpaper in the tile.
type Design = [wire: string, x: number, y: number, radius: number, foil?: string];
const designs: Record<string, Design> = {
  conservatory: ['M14 79H86M20 79V49C20 32 37 29 50 17C63 29 80 32 80 49V79M34 79V49Q34 33 50 17Q66 33 66 49V79M20 49H34M66 49H80M50 78V53M50 74Q37 71 39 59Q50 60 50 74M50 74Q63 71 61 59Q50 60 50 74',50,42,14],
  library: ['M50 78Q37 66 14 73L23 47Q40 43 50 55Q60 43 77 47L86 73Q63 66 50 78ZM50 40V78M21 64Q38 60 50 73Q62 60 79 64',50,29,19,'M39 14A15 15 0 0 0 39 44A19 19 0 0 1 39 14M72 19L74 24L79 26L74 28L72 33L70 28L65 26L70 24Z'],
  messages: ['M32 72C2 54 17 20 50 20C93 20 99 72 53 74L27 84Z',50,46,20],
  status: ['M12 52H29L39 30L51 74L62 44L68 52H88',65,26,13],
  integrations: ['M43 34C25 15 1 49 24 63Q37 71 47 59M57 66C75 85 99 51 76 37Q63 29 53 41',50,50,18],
  agent: ['M45 23L26 27L18 44L27 72L50 81L73 72L82 44L74 27L55 23M29 45L44 52M71 45L56 52M43 65H57',50,23,14],
  packs: ['M36 29C36 9 64 9 64 29M22 71L25 39Q26 27 40 27H60Q74 27 75 39L78 71Q78 80 68 80H32Q22 80 22 71ZM25 42L37 49M75 42L63 49M36 67H64',50,49,14],
  commandcenter: ['M16 78H84M22 78V45A28 28 0 0 1 78 45V78M32 78V45A18 18 0 0 1 68 45V78',50,50,15],
  canvas: ['M48 22H22V78H78V52M34 65L42 47L71 18L82 29L53 58ZM42 47L53 58',69,33,13],
  companions: ['M50 80C38 68 4 48 19 29Q29 16 43 29M50 80C62 68 96 48 81 29Q71 16 57 29M32 44Q34 54 49 62Q66 52 68 44',50,36,17],
  memory: ['M43 26A9 9 0 1 1 57 26M50 26A24 28 0 1 0 50 82A24 28 0 1 0 50 26M21 49V59M78 49V59',50,54,19],
  neuralis: ['M50 17L23 36L27 67L50 82L76 67L79 36ZM23 36L76 67M79 36L27 67M50 17V82M18 36A5 5 0 1 0 28 36A5 5 0 1 0 18 36M71 67A5 5 0 1 0 81 67A5 5 0 1 0 71 67',50,51,17],
  journal: ['M32 18H75V71H32Q18 71 25 81H75M24 76V27Q24 18 32 18M35 19V70M65 72V84L58 79L52 84V72',55,44,17],
  letters: ['M16 27H84V74H16ZM17 29L50 55L83 29M17 73L37 51M83 73L63 51',50,53,14],
  elsewhere: ['M11 48L50 14L89 48M21 41V81H79V41M38 81V60A12 12 0 0 1 62 60V81M66 27V17H76V36',50,34,10,'M53 65h4v4h-4z'],
  ramble: ['M12 75Q44 44 88 75M48 87Q68 76 44 69T54 60M26 63V36M12 54L26 22L40 54ZM72 65V40M60 56L72 28L84 56Z',49,22,10],
  blackbox: ['M15 35Q35 43 55 33L56 51C56 72 44 83 36 84C25 82 14 68 15 35ZM28 64Q36 74 45 63M44 34L44 15Q64 23 85 15C87 46 76 65 65 66L56 62M60 52Q66 45 73 52',26,21,12,'M21 47Q28 44 32 51Q24 55 21 47M39 51Q42 44 50 46Q47 54 39 51M52 30Q60 28 62 35Q54 39 52 30M68 35Q71 28 79 30Q76 39 68 35'],
  theater: ['M19 41H81V77H19ZM19 41L15 27L76 13L80 27ZM32 24L44 34M54 19L66 29',66,58,10,'M38 48V70L55 59Z'],
  fieldnotes: ['M15 47L57 24L70 48L24 63ZM57 24L68 18L81 42L70 48M48 56L34 81M48 56L61 81',30,26,13],
  drawer: ['M17 36L28 22H72L83 36V75H17ZM17 36H83M31 49Q50 75 69 49',50,55,13],
  yulecabinet: ['M21 80V32H79V80ZM16 32H84M50 35V79M22 56H78M33 44H38M62 44H67M33 68H38M62 68H67',50,22,15],
  rook: ['M17 36L29 25Q44 15 54 34Q62 48 81 64L63 61L70 75Q25 73 29 39ZM42 44Q44 54 59 59M42 69L39 79H31',70,30,15,'M38 28a3 3 0 1 0 .1 0Z'],
  monsterhouse: ['M26 74C13 74 12 53 25 51C23 34 40 27 50 35C60 27 77 34 75 51C88 53 87 74 74 74ZM34 58Q50 69 66 58M41 61L44 67L47 62M53 62L56 67L59 61',50,24,15,'M38 48a2.8 2.8 0 1 0 .1 0ZM62 48a2.8 2.8 0 1 0 .1 0Z'],
  spotify: ['M77 33A31 31 0 1 0 79 63M28 41Q48 33 69 43M32 52Q48 46 64 54M36 63Q48 58 59 64',72,26,15],
  treehouse: ['M17 45L50 22L83 45M28 39V65H72V39M18 65H82M41 66L35 84M56 66L50 84M39 75H52M17 55Q5 20 36 24M64 24Q95 20 83 55',50,46,14],
  studio: ['M31 57L67 17Q72 12 79 21L44 67ZM31 57C15 55 25 74 14 79Q42 84 44 67M42 46L54 56',69,62,18],
  files: ['M17 70V26H40L49 36H77V46M17 74L26 46H86L77 74Z',52,58,15],
  inbox: ['M14 58L30 27H36M64 27H70L86 58V76H14V58H37Q50 76 63 58H86',50,35,20],
  weather: ['M35 72H70C92 72 88 46 72 47C66 22 34 33 35 50C13 45 12 72 35 72Z',33,28,17],
  artifacts: ['M15 39L31 22H69L85 39L50 80ZM15 39H85M31 22L50 80L69 22',50,39,17],
  xray: ['M13 50Q50 10 87 50Q50 90 13 50ZM50 15V22M25 21L30 28M75 21L70 28M50 78V85',50,50,17],
  settings: ['M50 20A30 30 0 1 0 50 80A30 30 0 1 0 50 20M50 12V26M50 74V88M12 50H26M74 50H88',50,50,24],
  notes: ['M23 18H76V59L54 81H23ZM54 81V59H76M35 33H53M35 46H44',63,42,14],
  pigeonpost: ['M15 36L28 68L83 20L62 77L45 58M15 36L83 20L45 58L29 68',33,31,14],
  games: ['M50 33a7 7 0 1 0 0-14a7 7 0 1 0 0 14M50 33V80M32 42H68M22 54Q23 74 50 80Q77 74 78 54M19 64L22 54L31 61M69 61L78 54L81 64',50,55,10],
  apps: ['M22 22H42V42H22ZM58 58H78V78H58ZM22 58H42V78H22Z',68,32,17],
};

export function jewel(id: string): string | undefined {
  if (!Object.hasOwn(designs, id)) return;
  const [wire,x,y,r,foil] = designs[id];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
    <defs>
      <linearGradient id="foil" gradientUnits="userSpaceOnUse" x1="26" y1="6" x2="60" y2="93">
        <stop stop-color="#ffbc59"/><stop offset=".23" stop-color="#ffedb0"/><stop offset=".42" stop-color="#ec9246"/><stop offset=".6" stop-color="#fff0ac"/><stop offset=".82" stop-color="#f39a42"/><stop offset="1" stop-color="#ffe192"/>
      </linearGradient>
      <radialGradient id="glass" r=".66"><stop stop-color="#602040"/><stop offset=".63" stop-color="#36132f"/><stop offset=".87" stop-color="#571d43"/><stop offset="1" stop-color="#230e25"/></radialGradient>
      <linearGradient id="shine" x2="0" y2="1"><stop stop-color="#ffc9de" stop-opacity=".65"/><stop offset=".11" stop-color="#f574b6" stop-opacity=".16"/><stop offset=".36" stop-opacity="0"/><stop offset=".88" stop-opacity="0"/><stop offset="1" stop-color="#ef80bd" stop-opacity=".36"/></linearGradient>
      <radialGradient id="rose"><stop stop-color="white"/><stop offset=".3" stop-color="#ffddac"/><stop offset=".68" stop-color="#ff83a2"/><stop offset="1" stop-color="#ffbb68"/></radialGradient>
      <radialGradient id="halo"><stop stop-color="#ff688b" stop-opacity=".8"/><stop offset="1" stop-color="#ff648f" stop-opacity="0"/></radialGradient>
    </defs>
    <rect x="1.6" y="1.6" width="96.8" height="96.8" rx="23" fill="url(#glass)" stroke="url(#foil)" stroke-width="2.5"/>
    <rect x="4" y="4" width="92" height="92" rx="21" fill="url(#shine)"/>
    <path d="${wire}" fill="none" stroke="url(#foil)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${foil ? `<path fill="url(#foil)" d="${foil}"/>` : ''}
    <g transform="translate(${x} ${y}) scale(${r/20})">
      <circle r="26" fill="url(#halo)"/>
      <path d="M0-20L3-6L11-11L6-3L20 0L6 3L11 11L3 6L0 20L-3 6L-11 11L-6 3L-20 0L-6-3L-11-11L-3-6Z" fill="url(#rose)" stroke="#ffdf87" stroke-width="1.5" stroke-linejoin="round"/>
    </g>
  </svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
