import React, { useEffect, useRef, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../bytelight';
import { useBackHandler } from '../lib/use-back-handler';
import { act, begin, phase, outfit, type Plant } from '../lib/plant-law';
import './plant-law.css';

const key = 'phone.plantLaw.v1';
const remarks = [
  'The vibes are in compliance. For now.',
  'I was at the couch proposal. I have seniority.',
  'Leaf me alone.',
  'My fan fiction is none of your business.',
  'No fruit beyond this point.',
  'Pip has declined to comment.',
];
type Art = { larry: string; banana: string };
function Larry({ art, days }: { art: Art; days: number }) {
  const award = outfit(days);
  return (
    <svg aria-hidden="true" viewBox="80 215 640 700">
      <defs>
        <clipPath id="plant-cut">
          <path d="M206 349 Q184 272 344 306 L350 265 397 259 390 331 Q430 247 474 314 Q518 267 599 306 L532 363 Q584 337 605 396 L543 383 Q599 417 557 440 L489 446 481 495 Q526 481 551 533 L491 526 486 560 530 554 565 594 593 559 566 545 610 399 687 421 658 546 623 578 Q574 650 538 625 L546 636 Q627 639 588 713 L544 862 Q436 942 312 863 L257 673 Q257 635 328 634 L354 600 317 578 Q281 628 222 612 L242 559 Q134 700 155 548 L226 506 194 501 117 540 Q105 445 185 444 L262 439 158 404 142 416 Q151 314 283 378 L303 357Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#plant-cut)">
        <image href={'/api/files/' + art.larry} width="853" height="1280" />
        <path className="pl-blink" d="M389 466l41 3m19 7 33 3" stroke="#858044" strokeWidth="17" />
      </g>
      <path
        className="pl-zap"
        d="M621 418l-6 -40 26 11 -7 -54 32 57 -14 3 13 35"
        fill="none"
        stroke="#dbf9ff"
        strokeWidth="12"
      />
      {Array.from({ length: Math.min(14, days) }, (_, i) => (
        <ellipse
          key={i}
          cx={326 + 15 * i}
          cy={834 + 12 * Math.sin(i / 4)}
          rx="7"
          ry="15"
          transform={'rotate(28 ' + (326 + 15 * i) + ' 834)'}
          fill="#9eb849"
          stroke="#f2d899"
          strokeWidth="3"
        />
      ))}
      {award === 'tie' && (
        <path
          d="M394 536h64l-22 31 23 75 -32 30 -32 -30 22 -75Z"
          fill="#ae2042"
          stroke="#edc572"
          strokeWidth="6"
        />
      )}
      {award === 'shades' && (
        <path
          d="M370 445l144 14 -21 44 -44 -4 -12 -30 -12 27 -42 -5Z"
          fill="#120d18"
          stroke="#e7bd70"
          strokeWidth="7"
        />
      )}
      {award === 'crown' && (
        <path
          d="M346 288l-30 -68 62 34 26 -38 32 40 61 -31 -28 80Z"
          fill="#ffbd41"
          stroke="#fff1a1"
          strokeWidth="6"
        />
      )}
      {days > 0 && days % 5 === 0 && (
        <text x="260" y="396" fontSize="98">
          🌸
        </text>
      )}
      {new Date().getMonth() === 11 &&
        [0, 1, 2, 3, 4, 5, 6].map((i) => (
          <circle
            key={i}
            cx={185 + i * 58}
            cy={370 + 32 * Math.sin(i / 2)}
            r="11"
            fill={i % 2 ? '#fff1aa' : '#ff6e71'}
            style={{ filter: 'drop-shadow(0 0 8px gold)' }}
          />
        ))}
    </svg>
  );
}
function Banana({ art }: { art: Art }) {
  return (
    <svg viewBox="90 14 132 150" aria-hidden="true">
      <defs>
        <clipPath id="peel-cut">
          <path d="M94 25L114 17 135 39 Q215 48 217 162H145Q147 66 94 40Z" />
        </clipPath>
      </defs>
      <image clipPath="url(#peel-cut)" href={'/api/files/' + art.banana} width="380" height="180" />
      <circle className="pl-eye" cx="159" cy="122" r="6" />
      <circle className="pl-eye other" cx="187" cy="115" r="6" />
    </svg>
  );
}
function Book({
  s,
  art,
  close,
  release,
  failed,
}: {
  s: Plant;
  art: Art;
  close: () => void;
  release: () => void;
  failed: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useBackHandler(true, close);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return createPortal(
    <dialog ref={ref} className="plant-book" onCancel={close}>
      <button onClick={close}>Close</button>
      <h2>Household Incident Ledger</h2>
      <img src={'/api/files/' + art.larry} alt="Larry the Ficus, armed houseplant" />
      <p>
        {s.days} days of growth · {outfit(s.days) || 'probationary management'}
      </p>
      <p>
        Tap Larry once to check in. Four quick taps go to his head. After six hours a peel appears; after
        twelve, a coup. One tap restores order.
      </p>
      {failed && <p role="alert">Couldn’t save to the house yet.</p>}
      <button onClick={release}>Release the banana</button>
      <ol>
        {s.book.map((e, i) => (
          <li key={i}>
            <span aria-hidden="true">
              {{ plant: '🪴', boss: '⚡', coup: '🍌', leaf: '🌿', order: '📋' }[e.kind]}
            </span>{' '}
            <small>{new Date(e.at).toLocaleString()}</small>
            <br />
            {e.note}
          </li>
        ))}
      </ol>
    </dialog>,
    document.body,
  );
}

export function PlantLaw({ slot, room }: { slot: HTMLDivElement | null; room: string }) {
  const [art, setArt] = useState<Art>();
  const [s, set] = useState<Plant>();
  const [now, tick] = useState(Date.now);
  const [book, open] = useState(false);
  const [note, say] = useState('');
  const [burst, pop] = useState(false);
  const [failed, fail] = useState(false);
  const [dirty, change] = useState(0);
  const queue = useRef(Promise.resolve());
  const home = room === 'home' && !!slot;
  const mode = s ? phase(s, now) : 'calm';
  const coup = mode === "coup";
  const active = room !== 'locked';
  useEffect(() => {
    let gone = false;
    async function load() {
      try {
        const res = await apiFetch('/api/settings');
        if (!res.ok) return;
        const { config } = await res.json();
        if (gone || !config['phone.plantLaw.art']) return;
        const art = JSON.parse(config['phone.plantLaw.art']);
        if (![art.larry, art.banana].every((v) => /^[a-f0-9-]{36}$/.test(v))) return;
        const initial = config[key] ? JSON.parse(config[key]) : begin(Date.now());
        if (!Array.isArray(initial.book)) return;
        setArt(art);
        set(initial);
        if (!config[key]) change(1);
      } catch {
        /* Optional magic must never block the house. */
      }
    }
    load();
    return () => {
      gone = true;
    };
  }, []);
  useEffect(() => {
    if (!s || !dirty) return;
    const snapshot = JSON.stringify(s);
    queue.current = queue.current.then(async () => {
      try {
        const res = await apiFetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value: snapshot }),
        });
        fail(!res.ok);
      } catch {
        fail(true);
      }
    });
  }, [s, dirty]);
  useEffect(() => {
    if (!failed) return;
    const id = setTimeout(() => {
      fail(false);
      change((n) => n + 1);
    }, 30000);
    return () => clearTimeout(id);
  }, [failed]);
  function update(action: Parameters<typeof act>[1]) {
    const t = Date.now();
    tick(t);
    set((old) => old && act(old, action, t));
    change((n) => n + 1);
  }
  useEffect(() => {
    if (!art) return;
    const wake = () => {
      if (!document.hidden) tick(Date.now());
    };
    const id = setInterval(wake, 5000);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [art]);
  useEffect(() => {
    if (mode === 'coup' && s && !s.revolt && active) update('record');
  }, [mode, s, active]);
  useEffect(() => {
    if (!home) {
      open(false);
      say('');
      pop(false);
    }
  }, [home]);
  useEffect(() => {
    if (!note && !burst) return;
    const t = setTimeout(() => {
      say('');
      pop(false);
    }, 3600);
    return () => clearTimeout(t);
  }, [note, burst, s?.last]);
  useEffect(() => {
    if (!home || mode !== 'boss') return;
    const dismiss = (e: Event) => {
      if ((e.target as Element)?.closest?.('.bytelight-dock-button')) update('dismiss');
    };
    document.addEventListener('click', dismiss, true);
    return () => document.removeEventListener('click', dismiss, true);
  }, [home, mode]);
  useEffect(() => {
    if (!home || !coup) return;
    const chase = () => window.dispatchEvent(new Event('banana-chase'));
    let repeat: number;
    const id = setTimeout(() => {
      chase();
      repeat = window.setInterval(chase, 24000);
    }, 2900);
    return () => {
      clearTimeout(id);
      clearInterval(repeat);
    };
  }, [home, coup]);
  if (!s || !art || !active) return null;
  function tap() {
    if (!s) return;
    const t = Date.now(),
      next = act(s, 'tap', t);
    if (phase(s, t) === 'coup') {
      pop(true);
      say('Management restored. Damages: emotional.');
    } else say(next.boss > t ? next.book[0].note : remarks[(next.days + next.taps - 2) % remarks.length]);
    update('tap');
  }
  return (
    <>
      {home &&
        slot &&
        createPortal(
          <>
            <button className={'pl-pot ' + mode} aria-label="Check in with Larry" onClick={tap}>
              <Larry art={art} days={s.days} />
            </button>
            <button className="pl-clip" aria-label="Household Incident Ledger" onClick={() => open(true)}>
              <ClipboardList size={23} fill="#322116" color="#ffe4a8" />
            </button>
            {(note || coup) && (
              <div className="pl-note" role="status">
                {coup ? 'Glitterbane has seized the means of confetti! Tap Larry.' : note}
              </div>
            )}
            {book && (
              <Book
                s={s}
                art={art}
                failed={failed}
                close={() => open(false)}
                release={() => {
                  open(false);
                  say('');
                  pop(false);
                  update('release');
                }}
              />
            )}
          </>,
          slot,
        )}
      {(mode === 'peel' || coup || burst) && (
        <div
          aria-hidden="true"
          className={'pl-weather ' + (burst ? 'burst' : mode) + (room === 'messages' ? ' chat' : '')}
        >
          <div className="pl-fruit">
            <Banana art={art} />
          </div>
          {(coup || burst) &&
            Array.from({ length: burst ? 52 : 16 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37) % 100) + '%',
                  background: 'hsl(' + i * 57 + ' 88% 72%)',
                  animationDelay: (burst ? 0.55 + (i % 5) * 0.04 : -i * 1.7) + 's',
                }}
              />
            ))}
        </div>
      )}
    </>
  );
}
