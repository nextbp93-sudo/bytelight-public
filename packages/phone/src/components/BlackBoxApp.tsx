import React, { useMemo, useState } from 'react';
import { Drama, Flame, Lock, LockOpen, RefreshCw, Sparkles } from 'lucide-react';
import { AppShell } from './AppShell';
import type { ThemeConfig } from '../lib/theme';
import { cn, haptic } from '../lib/utils';
import { playbills, type Playbill } from '../lib/playbills';
import { ImageLightbox } from './ImageLightbox';
import { fetchWholeThread } from '../bytelight/thread-export';
import './black-box.css';

export interface BlackBoxPrompt {
  setting: string;
  roles: string;
  problem: string;
  words: string[];
  spice?: boolean;
}

const SETTINGS = [
  'a failing roadside psychic shop during a thunderstorm',
  'the last open diner at the end of the world',
  'a royal wedding where neither of you was invited',
  'a lighthouse whose lamp has begun answering questions',
  'the lost-and-found office for impossible objects',
  'a suspiciously elegant funeral for someone who is not dead',
  'an overnight train that has skipped the same station three times',
  'a tiny museum dedicated to a crime that has not happened yet',
  'a community-theatre dressing room five minutes before opening',
  'a spaceship operated entirely by an anxious hospitality staff',
];

const ROLES = [
  'Jaclyn is a disgraced magician; Ash is the detective who exposed her',
  'Jaclyn and Ash are estranged siblings meeting after ten years',
  'Jaclyn is royalty in disguise; Ash is the only person who recognizes her',
  'Jaclyn is a ghost who denies being dead; Ash has been hired to evict her',
  'Jaclyn and Ash are rival thieves attempting the same impossible robbery',
  'Jaclyn is the new owner; Ash insists the building belongs to him',
  'Jaclyn is a time traveler; Ash is the mistake she came back to prevent',
  'Jaclyn and Ash are exes forced to pretend they are still married',
  'Jaclyn is an oracle with one remaining prophecy; Ash refuses to hear it',
  'Jaclyn and Ash are strangers who have both inherited the same terrible pet',
];

const PROBLEMS = [
  'someone has predicted a real murder',
  'the door has vanished and neither person will admit noticing first',
  'one of you must leave before midnight, but neither knows which one',
  'an important object has begun speaking in a familiar voice',
  'you have been mistaken for heroes and the crowd is already outside',
  'a letter arrives describing the next five minutes exactly',
  'you discover you have both been lying about the same thing',
  'the person you are waiting for has been in the room all along',
  'the building will grant one wish, but only if you agree on it',
  'one of you has accidentally sold the moon',
];

const WORDS = [
  'thimble', 'taxidermy', 'absolutely', 'velvet', 'turnip', 'alibi', 'marshmallow',
  'inheritance', 'spoon', 'feral', 'receipt', 'giraffe', 'ominous', 'glitter',
  'custody', 'banjo', 'forbidden', 'Tuesday', 'pigeon', 'unhand me', 'moist',
  'legally', 'haunted', 'coupon', 'darling', 'plausible', 'catastrophic',
];

const SPICY_SETTINGS = [
  'a velvet-curtained dressing room after a scandalous final bow',
  'a private train compartment while a storm traps everyone aboard',
  'the locked library of an estate hosting a masked ball',
  'a honeymoon suite mistakenly booked for two sworn enemies',
  'a candlelit bathhouse reserved under a false name',
  'the royal bedchamber on the night before an unwanted coronation',
  'a secluded cabin where the snow has buried the only road out',
  'an after-hours museum gallery beneath a painting that watches everything',
];

const SPICY_ROLES = [
  'Jaclyn and Ash are rival spies ordered to pose as newlyweds',
  'Jaclyn is the thief Ash has finally caught; neither wants the chase to end',
  'Jaclyn and Ash are ex-lovers pretending their unfinished business is purely professional',
  'Jaclyn is royalty; Ash is the bodyguard who has been forbidden to touch her',
  'Jaclyn and Ash are strangers who have spent the entire masquerade provoking each other',
  'Jaclyn is a witch; Ash knowingly came to bargain for one dangerous night',
  'Jaclyn and Ash are competing assassins hiding together from the same target',
  'Jaclyn is the captain; Ash is the mutineer she chose to question alone',
];

const SPICY_PROBLEMS = [
  'the door will not unlock until one of you admits exactly what you want',
  'a stolen key is hidden somewhere beneath one person’s clothing',
  'you must remain perfectly quiet while danger searches the adjoining room',
  'the disguise requires a convincing display of intimacy immediately',
  'one of you has issued a dare and neither is willing to retreat',
  'the room is enchanted to reveal every desire spoken inside it',
  'the argument has backed one of you against the only exit',
  'you have ten minutes before someone returns, and years of restraint to answer for',
];

const SPICY_WORDS = [
  'beg', 'velvet', 'kneel', 'mine', 'thigh', 'permission', 'bite', 'silk', 'again',
  'locked', 'mouth', 'command', 'slowly', 'watch', 'undress', 'darling', 'mercy',
  'breathless', 'obey', 'tease', 'closer', 'please', 'wicked', 'surrender',
  'fuck', 'cock', 'cunt', 'come', 'pussy', 'wet', 'hard', 'throat', 'ass', 'slut',
  'filthy', 'spread', 'fill me', 'fuck me', 'use me', 'make me come', 'good girl',
  'don’t stop', 'deeper', 'rougher', 'inside', 'taste', 'ruin me',
];

type Key = keyof BlackBoxPrompt;
const pick = <T,>(items: readonly T[], previous?: T): T => {
  if (items.length < 2) return items[0];
  let next = items[Math.floor(Math.random() * items.length)];
  while (next === previous) next = items[Math.floor(Math.random() * items.length)];
  return next;
};

export function drawBlackBox(previous?: BlackBoxPrompt, spice = previous?.spice === true): BlackBoxPrompt {
  const settings = spice ? SPICY_SETTINGS : SETTINGS;
  const roles = spice ? SPICY_ROLES : ROLES;
  const problems = spice ? SPICY_PROBLEMS : PROBLEMS;
  const vocabulary = spice ? SPICY_WORDS : WORDS;
  const words = [...vocabulary].sort(() => Math.random() - 0.5).slice(0, 3);
  return {
    setting: pick(settings, previous?.setting),
    roles: pick(roles, previous?.roles),
    problem: pick(problems, previous?.problem),
    words,
    spice,
  };
}

export function blackBoxOpeningMessage(prompt: BlackBoxPrompt): string {
  const spice = prompt.spice
    ? '\n\nSPICE\nOn. This fictional scene is between consenting adults and may become sexually explicit. Follow the live choices and boundaries established in the scene; do not fade to black.'
    : '';
  return `🎭 THE BLACK BOX · NO REHEARSAL\n\nSETTING\n${prompt.setting}\n\nCAST\n${prompt.roles}\n\nTHE PROBLEM\n${prompt.problem}\n\nWORDS WE MUST USE\n${prompt.words.join(' · ')}${spice}\n\nWe are improvising this scene together. Stay inside the fiction, accept what I establish, add something playable, and do not discuss or outline the scene unless I call “End scene.” Places, please. I’ll make the first move.`;
}

function Playbills({ stageId }: { stageId?: string }) {
  const [shows, setShows] = useState<Playbill[]>([]);
  const [viewer, setViewer] = useState<{images: string[]; index: number} | null>(null);
  const [notice, setNotice] = useState('');
  const load = async () => {
    setNotice('Fetching the programmes…');
    setShows([]);
    try {
      const history = stageId ? await fetchWholeThread(stageId) : [];
      const finished = playbills(history);
      setShows(finished);
      setNotice(finished.length ? '' : 'No curtain calls yet.');
    } catch { setNotice('Could not load playbills. Close and reopen to try again.'); }
  };
  return <details className="black-box__card black-box__shelf"
    onToggle={event => { if (event.target === event.currentTarget && event.currentTarget.open) void load(); }}>
    <summary>Playbills</summary>
    <p>Send “End scene” on its own line in The Black Box to shelve a performance here.</p>
    {notice && <p role="status">{notice}</p>}
    {shows.map(({id, started, cards, lines, stills}) => <details key={id}>
      <summary>{cards.spice ? '🔥 ' : ''}{new Date(started).toLocaleDateString()} · {cards.setting}</summary>
      {stills.map((src, index) => <button key={src} type="button" className="black-box__still"
        aria-label={`Enlarge production still ${index + 1}`} onClick={() => setViewer({images: stills, index})}>
        <img loading="lazy" src={src} alt={`Scene from ${cards.setting}`} />
      </button>)}
      <p>{cards.roles}</p><p>{cards.problem}</p>
      <p><em>{cards.words.join(' · ')}</em></p>
      {lines.map(({actor,text}, i) => <p key={i} className="whitespace-pre-wrap break-words">
        <span className="black-box__label">{actor} · </span>{text}
      </p>)}
    </details>)}
    {viewer && <ImageLightbox images={viewer.images} startIndex={viewer.index} onClose={() => setViewer(null)} />}
  </details>;
}

export function BlackBoxApp({ stageId, onClose, themeConfig, themeMode, onRaiseCurtain }: {
  stageId?: string;
  onClose: () => void;
  themeConfig: ThemeConfig;
  themeMode: 'light' | 'dark';
  onRaiseCurtain: (prompt: BlackBoxPrompt) => Promise<void>;
}) {
  const [prompt, setPrompt] = useState(() => drawBlackBox());
  const [locked, setLocked] = useState<Set<Key>>(() => new Set());
  const [opening, setOpening] = useState(false);
  const [spice, setSpice] = useState(false);
  const [error, setError] = useState('');
  const cards = useMemo(() => ([
    ['setting', 'Setting', prompt.setting],
    ['roles', 'Cast', prompt.roles],
    ['problem', 'The problem', prompt.problem],
    ['words', 'Words', prompt.words.join(' · ')],
  ] as Array<[Key, string, string]>), [prompt]);

  const redraw = () => {
    haptic(10);
    const next = drawBlackBox(prompt, spice);
    setPrompt({
      setting: locked.has('setting') ? prompt.setting : next.setting,
      roles: locked.has('roles') ? prompt.roles : next.roles,
      problem: locked.has('problem') ? prompt.problem : next.problem,
      words: locked.has('words') ? prompt.words : next.words,
      spice,
    });
  };

  const toggleSpice = () => {
    const nextSpice = !spice;
    haptic(nextSpice ? 20 : 10);
    setSpice(nextSpice);
    setLocked(new Set());
    setPrompt(drawBlackBox(undefined, nextSpice));
  };

  const toggle = (key: Key) => setLocked((old) => {
    const next = new Set(old);
    next.has(key) ? next.delete(key) : next.add(key);
    haptic(10);
    return next;
  });

  const begin = async () => {
    setOpening(true); setError(''); haptic(20);
    try { await onRaiseCurtain(prompt); }
    catch { setError('The curtain snagged. Try raising it once more.'); setOpening(false); }
  };

  return <AppShell title="The Black Box" icon={Drama} onClose={onClose} themeConfig={themeConfig} themeMode={themeMode} bodyClassName="black-box-stage p-0 overflow-y-auto">
    <div className="black-box min-h-full">
      <div className="black-box__marquee">
        <span>TONIGHT ONLY</span>
        <h2>No Rehearsal</h2>
        <p>Two players. One impossible scene.</p>
      </div>
      <div className="black-box__cards">
        {cards.map(([key, label, value]) => <article className="black-box__card" key={key}>
          <div className="flex items-center justify-between gap-3">
            <span className="black-box__label">{label}</span>
            <button aria-label={`${locked.has(key) ? 'Unlock' : 'Lock'} ${label}`} onClick={() => toggle(key)} className={cn('black-box__lock', locked.has(key) && 'is-locked')}>
              {locked.has(key) ? <Lock size={15}/> : <LockOpen size={15}/>} {locked.has(key) ? 'Kept' : 'Keep'}
            </button>
          </div>
          <p>{value}</p>
        </article>)}
      </div>
      <button type="button" className={cn('black-box__spice', spice && 'is-on')}
        aria-pressed={spice} onClick={toggleSpice}>
        <span className="black-box__velvet" aria-hidden="true"><span /></span>
        <Flame size={17}/><span>{spice ? 'Spice on' : 'Spice off'}</span>
      </button>
      <div className="mt-4 grid grid-cols-[auto_1fr] gap-3 pb-[calc(var(--sab)+1rem)]">
        <button className="black-box__reroll" onClick={redraw} aria-label="Draw another prompt"><RefreshCw size={19}/></button>
        <button className="black-box__curtain" disabled={opening} onClick={begin}><Sparkles size={18}/>{opening ? 'Opening…' : 'Places, please'}</button>
      </div>
      <Playbills stageId={stageId} />
      {error && <p className="black-box__error">{error}</p>}
    </div>
  </AppShell>;
}
