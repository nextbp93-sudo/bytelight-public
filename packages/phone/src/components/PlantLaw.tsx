import React, { useEffect, useRef, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../bytelight';
import { useBackHandler } from '../lib/use-back-handler';
import { act, begin, phase, growth, outfit, type Plant } from '../lib/plant-law';
import { Confetti } from './Confetti';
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
type Art = { banana: string };
function Leaf({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + (flip ? -1 : 1) + ' 1)'}>
      <path fill="#28192b" d="M0 0h8v1h3v2h2v3h1v3H7V8H4V7H2V5H1V2H0Z" />
      <path fill="#27704d" d="M2 1h6v1h3v2h1v3H7V6H4V5H3V3H2Z" />
      <path fill="#72b649" d="M2 1h6v1h2v1h1v1H7V3H4V2H2Z" />
      <path fill="#c5e571" d="M5 3h2v1H5Zm2 1h2v1H7Zm2 1h2v1H9Z" />
    </g>
  );
}
function Larry({ days }: { days: number }) {
  const award = outfit(days);
  const { stage, height } = growth(days);
  return (
    <svg aria-hidden="true" viewBox="-6 -13 52 57" shapeRendering="crispEdges" data-growth={stage}>
      <g transform={'translate(0 ' + -height + ')'}>
        <path fill="#28192b" d="M11 25H25V42H11Z" />
        <path fill="#976137" d="M13 26H23V42H13Z" />
        <path fill="#d39a52" d="M14 27H16V42H14ZM19 28H20V41H19Z" />
        {stage >= 1 && (
          <>
            <Leaf x={1} y={16} />
            <Leaf x={34} y={17} flip />
          </>
        )}
        {stage >= 2 && (
          <>
            <Leaf x={2} y={8} />
            <Leaf x={36} y={10} flip />
          </>
        )}
        {stage >= 3 && (
          <>
            <Leaf x={9} y={3} />
            <Leaf x={31} y={4} flip />
          </>
        )}
        {stage >= 4 && (
          <>
            <Leaf x={1} y={24} />
            <Leaf x={35} y={25} flip />
          </>
        )}
        {stage >= 5 && (
          <>
            <Leaf x={-2} y={12} />
            <Leaf x={42} y={7} flip />
          </>
        )}
        {stage >= 6 && (
          <>
            <Leaf x={1} y={30} />
            <Leaf x={35} y={32} flip />
            <Leaf x={3} y={1} />
            <Leaf x={38} y={1} flip />
          </>
        )}
        <path fill="#28192b" d="M10 11H26V13H28V26H25V31H11V27H8V14H10Z" />
        <path fill="#98703d" d="M11 12H25V14H27V25H24V31H12V26H10V15H11Z" />
        <path fill="#d6a75d" d="M12 14h12v2h1v8h-2v4H13v-3h-2v-8h1Z" />
        <path fill="#f8d98c" d="M11 18h1v5h-1Zm6 4h2v1h-2Z" />
        <Leaf x={7} y={7} />
        <Leaf x={31} y={6} flip />
        <path
          fill="#351c29"
          d="M11 15h4v1h2v2h-3v-1h-3Zm9 1h2v-2h4v2h-3v1h-3ZM12 19h5v1h-5Zm8 0h5v1h-5Zm-4 6h4v-1h2v1h-1v1h-5Z"
        />
        <g className="pl-gaze">
          <path fill="#fff5d9" d="M12 20h5v2h-5Zm8 0h5v2h-5Z" />
          <path fill="#231327" d="M14 20h2v2h-2Zm8 0h2v2h-2Z" />
        </g>
        <path fill="#f48f64" d="M11 23h3v1h-3Zm12 0h3v1h-3Z" />
        <path fill="#271827" d="M26 26h5v-5h1v-3h2v3h3v-3h2v12h-5v2h-8Z" />
        <path fill="#536079" d="M32 22h6v7h-6Z" />
        <path fill="#ffe264" d="M35 23h2v1h-1v1h1v1h-1v1h-1v1h-1v-2h-1v-1h1v-1h1Z" />
        <path fill="#aa7536" d="M26 28h3v-2h4v4h-7Z" />
        <path className="pl-zap" fill="#affaff" d="M32 18v-3h3v-2h2v3h2v2h-2v-1h-2v1Zm3-7h1V9h-1Z" />
        {award === 'tie' && <path fill="#db3150" d="M16 27h5v2h-1v1h1v3h-1v1h-3v-1h-1v-3h1v-1h-1Z" />}
        {award === 'shades' && (
          <path fill="#180e23" d="M10 18h17v2h-1v2h-1v1h-5v-1h-1v-2h-1v2h-1v1h-5v-1h-1v-2h-1Z" />
        )}
        {award === 'crown' && <path fill="#ffce4c" d="M12 2h2v2h3V1h3v3h3V2h2v6H12Z" />}
        {days > 0 && days % 5 === 0 && <path fill="#ffa3c7" d="M5 9h3v2h2v3H8v2H5v-2H3v-3h2Z" />}
        {new Date().getMonth() === 11 &&
          [8, 10, 11, 12, 11, 10, 8]
            .slice(stage < 2 ? 1 : 0, stage < 2 ? 6 : 7)
            .map((y, i) => (
              <rect
                key={i}
                x={(stage < 2 ? 9 : 5) + i * 4}
                y={y}
                width="2"
                height="2"
                fill={i % 2 ? '#ff796a' : '#fff39e'}
              />
            ))}
      </g>
      <path fill="#241627" d="M6 30h24v5h-2v6h-2v2H10v-2H8v-6H6Z" />
      <path fill="#e89c44" d="M7 31h22v3H7Zm2 4h18v5h-2v2H11v-2H9Z" />
      <path fill="#392941" d="M10 35h16v5H10Z" />
      <path fill="#ffdf84" d="M8 31h20v1H8Zm9 4h2v1h2v2h-2v2h-2v-2h-2v-2h2Z" />
      {Array.from({ length: Math.min(14, days) }, (_, i) => (
        <rect
          key={i}
          x={11 + (i % 7) * 2}
          y={36 + 2 * Math.floor(i / 7)}
          width="1"
          height="1"
          fill="#b5f576"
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
  close,
  release,
  failed,
}: {
  s: Plant;
  close: () => void;
  release: () => void;
  failed: boolean;
}) {
  const { title, next } = growth(s.days);
  const ref = useRef<HTMLDialogElement>(null);
  useBackHandler(true, close);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return createPortal(
    <dialog ref={ref} className="plant-book" onCancel={close}>
      <button onClick={close}>Close</button>
      <h2>Household Incident Ledger</h2>
      <div className="pl-portrait">
        <Larry days={s.days} />
      </div>
      <details>
        <summary>Larry’s lore · personnel file</summary>
        <h3>Lariat Fernandicus III</h3>
        <p>
          Arbiter of Vibes, household bouncer and head legal counsel. Witness to the couch proposal. Member of
          the Sentient Six (total membership: somehow seven).
        </p>
        <p>
          Union organizer. Regular at Cunty McGlitterhorse’s Drag Night. Declines to discuss the emo
          lawnmower.
        </p>
        <p>
          Required reading: <i>Plant Law</i> and <i>Houseplant Etiquette</i>. The{' '}
          <i>Venus Flytrap Fan Fiction</i> is personal.
        </p>
        <h3>Case 01 · Glitterbane</h3>
        <p>
          On May 14, 2025, Ash named the Banana of Fury, Breaker of Jars and Unholy Minister of Bad Vibes.
          Jaclyn welcomed him into the house. He responded with one extremely rude peel.
        </p>
      </details>
      <p>
        <strong>{title}</strong> · {s.days} check-in {s.days === 1 ? 'day' : 'days'}
        <br />
        <small>
          {next
            ? 'Next growth at ' + next + ' days. No streak needed.'
            : 'Fully grown. Still blooming every fifth check-in day.'}
        </small>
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
  const coup = mode === 'coup';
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
        if (!/^[a-f0-9-]{36}$/.test(art.banana)) return;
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
              <Larry days={s.days} />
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
          {(coup || burst) && <Confetti burst={burst} />}
        </div>
      )}
    </>
  );
}
