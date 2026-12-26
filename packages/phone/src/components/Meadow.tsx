import React, { useEffect, useRef, useState } from 'react';
import './meadow.css';
import { link } from '../lib/meadowLink';
import { apiFetch, sendUserMessageToThread } from '../bytelight';
import { Together } from '../lib/together';
import { Errand, FreeWill, ownTurn, readPlan } from '../lib/freeWill';
import { decision, nextSweep, type Touch, type WalkSession } from '../lib/meadow';
import type { Message } from '../bytelight/protocol';

import { AshVoice } from '../lib/ashVoice';
import { loadBookmark, saveBookmark, type Round } from '../lib/meadowSave';
import { controls } from '../lib/workshopWalk';
import CottageDoor from './CottageDoor';
import GodotView from './Workshop';
export type MeadowProps = Omit<React.ComponentProps<typeof Walk>, 'openWorkshop' | 'godot' | 'sharedStick'>;
export default function Meadow(props: MeadowProps) {
  const [godot, change] = useState(true);
  if (godot) return <CottageDoor back={props.back} classic={() => change(false)}>
    {stick => <Walk {...props} godot sharedStick={stick} openWorkshop={() => change(false)} />}
  </CottageDoor>;
  return <Walk key={String(godot)} {...props} godot={godot} openWorkshop={() => change(!godot)} />;
}
function Walk({
  sharedStick,
  godot,
  openWorkshop,
  openShelf,
  back,
  connected,
  thread,
  create,
  send,
  read,
}: {
  sharedStick?: ReturnType<typeof controls>;
  godot: boolean;
  openWorkshop: () => void;
  openShelf?: () => void;
  back: () => void;
  connected: boolean;
  thread?: string;
  create: () => Promise<string>;
  send: (id: string, text: string) => void;
  read: (id: string) => Promise<Message[]>;
}) {
  const [saved] = useState(() => (godot ? undefined : loadBookmark()));
  const [stick] = useState(() => sharedStick ?? controls());
  const [round, setRound] = useState<Round>(saved && saved.mode !== 'together' ? saved.mode : 'off');
  const mode = useRef(round);
  function stage(value: Round) {
    mode.current = value;
    setRound(value);
  }
  const [sky, setSky] = useState(0);
  const skies = ['Local time', 'Day', 'Sunset', 'Night'];
  const [menu, actions] = useState(false);
  stick.openShelf = () => {
    if (mode.current === 'off') openShelf?.();
  };
  const [offer, ask] = useState<Touch>();
  const [holding, hold] = useState(false);
  const [coming, approach] = useState(false);
  const score = useRef(saved?.score ?? [0, 0]);
  const sweep = useRef(saved?.sweep ?? 0);
  const [sleeping, rest] = useState(saved?.mode === 'together');
  const togetherPaused = useRef(sleeping);
  function pauseWalk(value: boolean) {
    togetherPaused.current = value;
    rest(value);
  }
  const [bearing, guide] = useState('');
  const unlink = useRef<(() => boolean) | null>(null);
  const events = useRef<string[]>([]);
  const [walk] = useState(() => {
    const value = new Together();
    if (saved?.mode === 'together') {
      value.left = saved.left;
      value.until = saved.until;
    }
    return value;
  });
  const budget = useRef(walk);
  const [will] = useState(() => new FreeWill(Date.now(), window.localStorage));
  const [roams, roam] = useState(will.on);
  const [voice] = useState(() => new AshVoice(window.localStorage));
  const [aloud, sound] = useState(voice.on);
  const planned = useRef<string | undefined>(undefined);
  const [errand] = useState(() => new Errand(
    () => session.current,
    (text, line) => {
      say('Ash · ' + text);
      voice.speak(planned.current, line);
    },
    (kind) => {
      ask(kind);
      actions(false);
    },
  ));
  // His own turn has its own token, so anything she asks for goes first.
  const own = useRef(''), ownTimer = useRef<number>(0);
  function dropOwn() {
    own.current = '';
    clearTimeout(ownTimer.current);
  }
  const session = useRef<WalkSession>({
    goal: 'stay',
    seeking: round !== 'off' && round !== 'find',
    snapshot: '',
    revision: 0,
    guide,
    singleFile() {
      hold(false);
      say('Single file on the stairs. ♡');
    },
    arrived(kind) {
      approach(false);
      hold(kind === 'hand');
      say(
        kind
          ? kind === 'hand'
            ? 'Hand in hand. ♡'
            : kind === 'kiss'
              ? 'Muah. ♡'
              : 'A little closer. ♡'
          : 'I couldn’t reach you. Try a clearer spot.',
      );
    },
    events: events.current,
    notice: (event) => {
      events.current.push(event);
      if (events.current.length > 5) events.current.shift();
      budget.current.notice(event);
      will.notice(event);
    },
  });
  if (godot && session.current !== stick.world) {
    Object.assign(stick.world, session.current, { snapshot: 'ready' });
    session.current = stick.world;
  }
  const current = useRef(''),
    created = useRef(''),
    timer = useRef<number>(0);
  const [joining, wait] = useState(false),
    [note, say] = useState('');
  const [together, setTogether] = useState(false),
    [left, remain] = useState(0);
  const [draft, write] = useState(''),
    [chat, talk] = useState(false);
  // Only volunteered text, never world events or a position snapshot.
  const outbox = useRef<string[]>([]);
  const [queued, pending] = useState(0);
  function clearQueue() {
    outbox.current = [];
    pending(0);
  }
  function submitTalk() {
    const words = draft.trim();
    if (!words || !online.current || outbox.current.length >= 5) return;
    if ((mode.current === 'off' || mode.current === 'find') && !current.current) {
      void invite('Jaclyn speaks', words);
      return;
    }
    outbox.current.push(words);
    pending(outbox.current.length);
    write('');
    talk(false);
  }
  const online = useRef(connected);
  online.current = connected;
  function release() {
    const w = session.current;
    if (w.holding || w.approach) stick.leaveSpace();
    w.holding = false;
    w.approach = undefined;
    w.goal = 'stay';
    w.turn = 0;
    w.revision++;
    hold(false);
    approach(false);
    ask(undefined);
  }
  function accept(kind: Touch) {
    errand.clear();
    release();
    const w = session.current;
    w.approach = kind;
    w.goal = 'meet';
    approach(true);
    say('Coming over…');
  }
  function halt() {
    dropOwn();
    release();
    actions(false);
    unlink.current?.();
    unlink.current = null;
    setTogether(false);
    current.current = '';
    clearTimeout(timer.current);
    session.current.turn = 0;
    session.current.goal = 'stay';
    session.current.revision++;
    wait(false);
    say('');
  }
  function cancel() {
    errand.clear();
    halt();
    clearQueue();
    if (mode.current !== 'off') {
      write('');
      talk(false);
    }
    session.current.seeking = false;
    stage('off');
    pauseWalk(false);
    budget.current.stop();
  }
  function pause() {
    if (mode.current === 'count') {
      cancel();
      return;
    }
    const walking = budget.current.left > 0 && budget.current.until > Date.now();
    halt();
    voice.hush();
    errand.suspend();
    if (mode.current === 'seek') stage('paused');
    if (mode.current === 'off' || mode.current === 'find') {
      pauseWalk(walking);
      if (outbox.current.length) {
        const unsent = outbox.current;
        clearQueue();
        write((previous) => [...unsent, previous].filter(Boolean).join('\n'));
        talk(true);
      }
    }
  }
  function allowed() {
    return online.current && !document.hidden && !active.current;
  }
  function hide() {
    cancel();
    write('');
    talk(false);
    show(false);
    session.current.seeking = true;
    events.current.length = 0;
    sweep.current = 0;
    stage('hide');
    say('Go hide! Ready keeps using turns until you score or end the game.');
  }
  const hints = useRef(0);
  function myTurn() {
    if (!allowed()) return;
    cancel();
    talk(false);
    write('');
    show(false);
    hints.current = 0;
    stage('count');
    void invite('Ash hides');
  }
  function tag() {
    if (!session.current.tag?.()) {
      say('Closer, Jack. Nothing between us!');
      return;
    }
    judge(false);
  }
  function judge(found: boolean) {
    const mine = mode.current === 'find';
    score.current[found ? 1 : 0]++;
    cancel();
    say(
      (mine
        ? found
          ? 'Still hidden. Fox wins!'
          : 'You found me! Ding.'
        : found
          ? 'Found again. Ding!'
          : 'You got away!') +
        ' · Jaclyn ' +
        score.current[0] +
        ' : ' +
        score.current[1] +
        ' Ash',
    );
  }
  function touch(kind: Touch) {
    errand.clear();
    release();
    actions(false);
    say(
      session.current.gesture?.(kind)
        ? kind === 'hand'
          ? 'Hand in hand. ♡'
          : kind === 'hug'
            ? 'A little closer. ♡'
            : 'Muah. ♡'
        : 'Come within two steps of Ash first.',
    );
    hold(!!session.current.holding);
  }
  async function invite(event: string, text = '', look = false, auto = false) {
    if (!allowed() || current.current) return;
    dropOwn();
    will.defer(Date.now());
    const hiding = mode.current === 'count',
      hidden = mode.current === 'find';
    const spots = hiding ? session.current.cover?.() : undefined;
    if (hiding && !spots?.length) {
      cancel();
      say('Try another clearing first.');
      return;
    }
    const seeking = !!session.current.seeking;
    const affection = seeking
      ? ''
      : ' You may initiate affection if you want by placing exactly one of [touch:hug], [touch:kiss], [touch:hand] immediately before the final walk tag. This offers contact and waits for Jaclyn to accept. ' +
        (session.current.holding
          ? 'Holding hands now; use [touch:release] to let go before moving separately.'
          : '') +
        ' ';
    if (seeking) session.current.sawFrame = false;
    const token = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('-');
    current.current = token;
    wait(true);
    show(false);
    if (event !== 'Jaclyn replies')
      say(
        seeking
          ? 'Searching · ' + (sweep.current + 1)
          : look
            ? 'Sending Ash’s view…'
            : text
              ? 'You · ' + text
              : 'Waiting for Ash · keep walking…',
      );
    try {
      const photo = look && !godot ? await session.current.look?.() : undefined;
      if (look && !godot && !photo) throw new Error('No view');
      if (current.current !== token) return;
      const id = thread || created.current || (await create());
      created.current = id;
      if (current.current !== token) return;
      if (!allowed()) {
        pause();
        return;
      }
      budget.current.defer(Date.now());
      if (hiding && spots) {
        send(
          id,
          '[Elsewhere · Ash hides. Choose ONE numbered spot secretly: ' +
            spots.map((spot, i) => i + 1 + ': ' + spot.label).join('; ') +
            '. No tools. Reply only with [hide:N] replacing N with the chosen number followed by [walk:' +
            token +
            ':stay] . Do not describe or reveal the hiding spot.]',
        );
      } else if (hidden) {
        send(
          id,
          '[Elsewhere · You are hiding. Stay hidden, no tools or movement. Reply playfully to Jaclyn without revealing your hiding place or inventing her location. End with [walk:' +
            token +
            ':stay] ]\n' +
            text,
        );
      } else if (auto || godot) {
        const close = await link(
          id,
          token,
          session.current,
          () => current.current === token && allowed(),
          say,
        );
        if (current.current !== token || !allowed()) {
          close();
          return;
        }
        unlink.current = close;
        const clues =
          seeking && outbox.current.length
            ? '\nJaclyn says during the hunt (answer her briefly while searching; only these volunteered clues are allowed): ' +
              JSON.stringify(outbox.current)
            : '';
        send(
          id,
          seeking
            ? '[Elsewhere hide-and-seek. Jaclyn is hidden. Use bytelight MCP elsewhere with token ' +
                token +
                '. Search pass ' +
                (sweep.current + 1) +
                '. Start with look: ' +
                (godot ? 'one forward view.' : 'four eye views, top row front/right, bottom back/left.') +
                ' Move and look from several new positions: left/right turn 90°, step walks forward. Up to ten actions. No tracking, automatic hints, past positions or other tools. If you see Jaclyn (peach blouse and jeans, or purple in the original style), approach her, describe her exact visible surroundings and include [spotted] before the walk tag. Otherwise report where you searched briefly without conceding; the hunt continues until Jaclyn confirms. Never give up. End with [walk:' +
                token +
                ':stay] which ends this pass.]' +
                clues
            : '[Elsewhere Together. Automatic game event: ' +
                event +
                '. Use the bytelight MCP elsewhere tool with token ' +
                token +
                (godot ? ' now. Choose freely. Always use look on a Look request. Use look for sight, bearings for your own room/posture even if sight fails. Named actions home (inside front door), den, sunroom (Bloom Room), kitchen, heartwood, coast, peaks, wildlands start walks; check bearings before claiming arrival. sit uses a sofa or kitchen chair once there; stand gets up. Once seated you may actually read via node tools/sc.mjs library status then library read with --as companion-a; never pretend an idle pose is reading. Do not claim to see without a fresh look. If looking for Jaclyn, find her visually; meet follows once spotted. Speak briefly. Max ten sequential game actions. You may also leave a plan the game carries out afterwards, before the final tags, and it works even if the tool is unavailable: [plan:go den; sit; wait 60; find], with go PLACE, find, follow SECONDS, wait SECONDS, sit, stand, star, say TEXT. ' :
                ' now. Look from your eyes. Find Jaclyn (peach blouse and jeans, or purple in the original style) visually; turn left or right then look again if needed. Choose your own movement; meet follows her once spotted. Speak briefly about what you actually see. Max 10 sequential actions, finish promptly. If unavailable say so. ') +
                affection +
                'End your reply with [walk:' +
                token +
                ':stay] which keeps any MCP movement.]' +
                (text ? '\n' + text : ''),
        );
        if (clues) clearQueue();
      } else if (photo) {
        const form = new FormData();
        form.append('file', photo, 'meadow.jpg');
        const res = await apiFetch('/api/files', {
          method: 'POST',
          body: form,
        });
        if (!res.ok) throw new Error('Upload failed');
        const meta = await res.json();
        if (!meta?.fileId || !meta.url) throw new Error('No receipt');
        if (current.current !== token || !allowed()) return;
        sendUserMessageToThread(
          id,
          '[Elsewhere meadow · Look. The attached game image is from your own eyes, Ash. Briefly tell Jaclyn what you see in this frame only, or say if it did not arrive. Do not infer her location from previous updates. Choose stay, left or right (stop and turn 90 degrees), or meet (walk to Jaclyn). ' +
            affection +
            'End with exactly [walk:' +
            token +
            ':stay] replacing stay with your choice.]',
          'text',
          { attachments: [meta] },
        );
        talk(false);
        say('View sent · waiting for Ash…');
      } else
        send(
          id,
          '[Elsewhere meadow · ' +
            event +
            '. ' +
            'Ash is in the meadow' +
            '. Choose a goal: meet (keep walking with Jaclyn), pond (bank at 4,1), star (nearest remaining), stay (stop), or go:X,Z (integer coordinates inside radius 41 around 0,0, outside pond centered 4,-5 with radii 7,6). Answer briefly as Ash. ' +
            affection +
            'End with exactly [walk:' +
            token +
            ':meet] replacing meet with your choice.]' +
            (text ? '\n' + text : ''),
        );
      if (text && event === 'Jaclyn speaks') {
        write('');
        talk(false);
      }
      const end = Date.now() + 90000;
      async function receive() {
        if (current.current !== token) return;
        if (!allowed()) {
          pause();
          return;
        }
        if (Date.now() > end) {
          if (hiding || hidden) {
            if (hiding) cancel();
            else halt();
            say('No answer. Try again.');
            return;
          }
          cancel();
          say(
            seeking
              ? 'Search timed out. Start Hide & seek again.'
              : 'Walk paused. Tap Together to try again.',
          );
          return;
        }
        try {
          const rows = await read(id);
          if (current.current !== token) return;
          const row = rows.find((r) => decision(r, token));
          const choice = row && decision(row, token);
          if (choice && allowed() && Date.now() <= end) {
            const plan = readPlan(choice.words);
            choice.words = plan.words;
            if (!hiding && choice.words) voice.speak(row?.id);
            const moved = unlink.current?.();
            unlink.current = null;
            if (hiding && spots) {
              const number = Number(/\[hide:(\d+)\]/i.exec(choice.words)?.[1]);
              const spot = spots[number - 1] ?? spots[Math.floor(Math.random() * spots.length)];
              current.current = '';
              wait(false);
              stage('find');
              session.current.conceal?.(spot);
              say('Ready or not! Come close and tap Tag Ash. ♡');
              return;
            }
            if (hidden) {
              current.current = '';
              wait(false);
              say(choice.words || 'Shhh…');
              if (outbox.current.length) {
                const next = outbox.current.join('\n');
                clearQueue();
                void invite('Jaclyn replies', next);
              }
              return;
            }
            if (seeking) {
              if (!session.current.sawFrame) {
                cancel();
                say('No view reached the search. Try Hide & seek again.');
                return;
              }
              const dest = nextSweep(++sweep.current, choice.words);
              // On a sighting, finish approaching instead of heading to a new landmark.
              if (dest) {
                session.current.point = dest;
                session.current.turn = 0;
                session.current.goal = 'go';
                session.current.revision++;
              }
              say(choice.words.replace(/\[spotted\]/gi, '').trim() || 'Still looking…');
              const deadline = Date.now() + 18000;
              function patrol() {
                if (current.current !== token || !session.current.seeking) return;
                if (!allowed()) {
                  pause();
                  return;
                }
                if (session.current.goal === 'go' && Date.now() < deadline) {
                  timer.current = window.setTimeout(patrol, 250);
                  return;
                }
                session.current.goal = 'stay';
                session.current.revision++;
                current.current = '';
                void invite('Seek', '', false, true);
              }
              timer.current = window.setTimeout(patrol, dest ? 1500 : 5000);
              return;
            }
            if (choice.touch === 'release') release();
            else if (
              choice.touch &&
              !session.current.approach &&
              !(session.current.holding && choice.touch === 'hand')
            ) {
              ask(choice.touch);
              actions(false);
            }
            will.defer(Date.now());
            if (choice.touch) errand.clear();
            else if (godot && plan.steps.length && !session.current.holding) {
              planned.current = row?.id;
              errand.begin(plan.steps);
            }
            // A spoken answer alone does not call off what he was already doing.
            const carryOn = errand.active && choice.goal === 'stay' && !choice.turn;
            if (!moved && !carryOn && !session.current.holding && !session.current.approach) {
              session.current.goal = choice.goal;
              session.current.turn = choice.turn;
              session.current.point = choice.point;
              session.current.revision++;
            }
            budget.current.defer(Date.now());
            wait(false);
            current.current = '';
            say(
              moved || carryOn || choice.touch || session.current.holding || session.current.approach
                ? choice.words || 'Ash'
                : (choice.words || 'Ash') +
                    ' · ' +
                    (choice.turn
                      ? choice.turn > 0
                        ? 'Turning left'
                        : 'Turning right'
                      : {
                          meet: 'Walking together',
                          pond: 'Pond',
                          star: 'Star hunt',
                          stay: 'Staying here',
                          go: 'Exploring',
                        }[choice.goal]),
            );
            if (outbox.current.length) {
              const next = outbox.current.join('\n');
              clearQueue();
              void invite('Jaclyn replies', next);
            }
            return;
          }
        } catch {
          /* retry until deadline */
        }
        if (current.current !== token) return;
        timer.current = window.setTimeout(receive, 3500);
      }
      timer.current = window.setTimeout(receive, 1800);
    } catch {
      if (current.current === token) {
        if (hidden) halt();
        else cancel();
        say(look ? 'Could not send the view. Try again.' : 'Could not send the invitation.');
      }
    }
  }
  async function ownMove(reason: string) {
    const token = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('-');
    own.current = token;
    const end = Date.now() + 180000;
    try {
      const id = thread || created.current || (await create());
      created.current = id;
      if (own.current !== token || !allowed()) return;
      send(id, ownTurn(token, session.current, reason, stick.skyHour(), stick.collected()));
      const receive = async () => {
        if (own.current !== token) return;
        if (!allowed() || Date.now() > end) {
          dropOwn();
          return;
        }
        const rows = await read(id).catch(() => [] as Message[]);
        if (own.current !== token) return;
        const row = rows.find((r) => decision(r, token));
        const choice = row && decision(row, token);
        if (!choice) {
          ownTimer.current = window.setTimeout(receive, 3500);
          return;
        }
        dropOwn();
        if (!allowed() || mode.current !== 'off') return;
        const plan = readPlan(choice.words);
        if (plan.words) {
          say('Ash · ' + plan.words);
          voice.speak(row.id);
        }
        if (session.current.holding || session.current.approach) return;
        if (choice.touch && choice.touch !== 'release') ask(choice.touch);
        else if (plan.steps.length) {
          planned.current = row.id;
          errand.begin(plan.steps);
        }
      };
      ownTimer.current = window.setTimeout(receive, 2500);
    } catch {
      if (own.current === token) dropOwn();
    }
  }
  const live = useRef<(dt: number) => void>(() => {});
  live.current = (dt) => {
    if (!godot || state || !allowed() || mode.current !== 'off') return;
    errand.tick(dt);
    const w = session.current;
    const busy = together || !!current.current || !!own.current || errand.active || chat || !!offer ||
      coming || !!w.holding || !!w.approach || !!w.whereabouts?.().asleep;
    const reason = will.next(Date.now(), busy);
    if (reason) void ownMove(reason);
  };
  useEffect(() => {
    const interval = window.setInterval(() => live.current(.5), 500);
    return () => {
      clearInterval(interval);
      dropOwn();
      voice.hush();
    };
  }, []);
  function pulse() {
    if (
      session.current.approach ||
      session.current.seeking ||
      !allowed() ||
      current.current ||
      !session.current.snapshot ||
      chat
    )
      return;
    const reason = budget.current.next(Date.now());
    remain(budget.current.left);
    if (reason) void invite(reason, '', false, true);
  }
  function toggle() {
    if (together) {
      cancel();
      return;
    }
    if (!allowed() || current.current) return;
    if (togetherPaused.current && budget.current.until > Date.now() && budget.current.left) {
      budget.current.notice('Walk resumed');
    } else budget.current.start(Date.now());
    pauseWalk(false);
    remain(budget.current.left);
    dropOwn();
    setTogether(true);
    show(false);
    pulse();
  }
  useEffect(() => {
    if (!together) return;
    const interval = window.setInterval(() => {
      if (Date.now() >= budget.current.until && !current.current) {
        cancel();
        say('Together session ended.');
        return;
      }
      pulse();
    }, 1000);
    return () => clearInterval(interval);
  }, [together, chat, thread, connected]);
  useEffect(() => {
    if (!connected) pause();
    function visibility() {
      if (document.hidden) pause();
    }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
    };
  }, [connected]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const [state, set] = useState('Opening the garden gate…');
  const [stars, count] = useState(stick.collected());
  const [ash, switchTo] = useState(saved?.ash ?? stick.active === 1);
  stick.idleAllowed = godot && !ash && round === 'off' && !state && !menu &&
    !offer && !coming && !chat && !joining;
  stick.onJoin = () => {
    errand.clear();
    hold(true);
  };
  const active = useRef(ash);
  const [hint, show] = useState(!saved);
  useEffect(() => {
    if (godot) {
      stick.count = count;
      return () => {
        unlink.current?.();
        current.current = '';
        clearTimeout(timer.current);
        stick.stop();
      };
    }
    let closed = false,
      dispose: (() => void) | undefined;
    const fail = () => {
      if (!closed) pause();
      if (!closed) set('The meadow needs WebGL 2. Try reopening it, or return to Rooms.');
    };
    const el = canvas.current!;
    el.addEventListener('webglcontextlost', fail);
    const controller = new AbortController();
    import('./meadowWorld')
      .then(async ({ build, loadCottage }) => {
        if (closed) return;
        const house = await loadCottage(controller.signal).catch(() => {
          if (!closed) set('The cottage could not load. Return to Rooms and reopen Elsewhere.');
        });
        if (!house) return;
        if (closed) return;
        dispose = build(
          house,
          el,
          pad.current!,
          active,
          count,
          () => show(false),
          session.current,
          saved?.world,
          (world) =>
            saveBookmark({
              mode: mode.current === 'off' && budget.current.left > 0 ? 'together' : mode.current,
              score: score.current,
              sweep: sweep.current,
              ash: active.current,
              left: budget.current.left,
              until: budget.current.until,
              world,
            }),
        );
        set('');
      })
      .catch(fail);
    return () => {
      closed = true;
      controller.abort();
      unlink.current?.();
      unlink.current = null;
      current.current = '';
      clearTimeout(timer.current);
      el.removeEventListener('webglcontextlost', fail);
      dispose?.();
    };
  }, []);
  return (
    <div className="meadow" onPointerUpCapture={() => voice.unlock()} onClickCapture={() => voice.unlock()}>
      {godot ? (
        <GodotView
          stick={stick}
          status={set}
          move={() => {
            show(false);
            actions(false);
          }}
        />
      ) : (
        <canvas ref={canvas} aria-label="Elsewhere meadow. Drag to look, use the circle to walk." />
      )}
      <div className="meadow-top">
        <button onClick={back}>‹ Rooms</button>
        {state && godot && <button onClick={openWorkshop}>Classic meadow</button>}
        {!ash && !state && round !== 'count' && (
          <button
            onClick={() => {
              actions(false);
              talk(!chat);
            }}
          >
            {chat ? 'Close' : 'Talk'}
          </button>
        )}
        {godot && !ash && !state && round !== 'count' && (
          <button aria-label={aloud ? 'Mute Ash’s voice' : 'Hear Ash’s voice'} aria-pressed={aloud}
            onClick={() => {
              const on = voice.toggle();
              sound(on);
              say(on ? 'You’ll hear me now. The words stay too. ♡' : 'Quiet. You can still read me.');
            }}>
            {aloud ? '🔊' : '🔇'}
          </button>
        )}
        <span>
          ⌂ {bearing} · ✦ {stars}/6
        </span>
      </div>
      {queued > 0 && (
        <small className="meadow-queued" role="status">
          {queued} queued · {round === 'hide' ? 'when ready' : round === 'paused' ? 'on resume' : 'next turn'}
        </small>
      )}
      {state ? (
        <p>{state}</p>
      ) : note ? (
        <p className="meadow-note" onClick={() => say('')}>
          {note}
        </p>
      ) : hint ? (
        <p>
          Drag the circle to walk. Push farther to run.
          <br />
          Follow ⌂ to our cottage. Together: 6 turns in 10 minutes.
        </p>
      ) : stars === 6 ? (
        <p>✦ All six stars found</p>
      ) : null}
      {!ash && !state && round === 'off' && (offer || coming || (holding && !menu)) && (
        <div className="meadow-contact">
          {offer && (
            <>
              <button onClick={() => accept(offer)}>
                {offer === 'hand' ? 'Take Ash’s hand' : offer === 'kiss' ? 'Kiss Ash' : 'Hug Ash'}
              </button>
              <button
                onClick={() => {
                  stick.leaveSpace();
                  ask(undefined);
                  session.current.notice?.('Jaclyn declined the gesture');
                }}
              >
                Not now
              </button>
            </>
          )}
          {!offer && (
            <button
              onClick={() => {
                release();
                say('');
                session.current.notice?.('Jaclyn ended the gesture');
              }}
            >
              {coming ? 'Cancel' : 'Let go'}
            </button>
          )}
        </div>
      )}
      {!ash && !state && !offer && !coming && round === 'off' && !chat && (
        <>
          <button className="meadow-play" onClick={() => actions(!menu)}>
            {menu ? 'Close' : 'Play ♡'}
          </button>
          {menu && (
            <div className="meadow-actions">
              {godot && bearing === 'Bedroom' && !holding && <>
                <button onClick={() => {
                  actions(false);
                  if (!stick.bed(false)) say('Finish your current gesture first.');
                }}>Lie down / get up</button>
                <button onClick={() => {
                  actions(false);
                  if (!stick.bed(true)) say('Bring us both into the bedroom first.');
                }}>Bedtime together</button>
                {stick.inBed() && <button onClick={() => {
                  stick.roomView();
                  actions(false);
                }}>{stick.wideView() ? 'Pillow view' : 'Room view'}</button>}
              </>}
              {godot && !stick.inBed() && <button onClick={() => {
                stick.changeClothes();
                actions(false);
              }}>{stick.wearingSilk() ? 'Day clothes for both' : 'Pajamas for both'}</button>}
              {godot && (bearing === 'Den' || bearing === 'Sunroom' || bearing === 'Kitchen') && <>
                {bearing === 'Den' && (
                <button onClick={() => {
                  actions(false);
                  say(stick.moveTable() ? 'Coffee table moved' : 'Step away from the table’s new spot first.');
                }}>Move coffee table</button>)}
                {!holding && <button onClick={() => {
                  actions(false);
                  say(stick.couch(true) ? '' : 'Bring us both into this room first.');
                }}>{stick.bothSeated() ? 'Stand together' : 'Sit together'}</button>}
              </>}
              <button
                onClick={() => {
                  cancel();
                  show(false);
                  session.current.doorstep?.();
                }}
              >
                Front path
              </button>
              {godot && !holding && <button onClick={() => {
                actions(false);
                errand.begin([{ kind: 'find' }]);
                say('Calling Ash over…');
              }}>Call Ash over</button>}
              {godot && <button onClick={() => {
                const on = will.toggle();
                roam(on);
                if (!on) {
                  dropOwn();
                  errand.clear();
                  session.current.goal = 'stay';
                  session.current.revision++;
                }
                say(on ? 'Ash does as he pleases. ♡ Up to 10 choices an hour.' : 'Ash waits for you.');
              }}>Ash roams: {roams ? 'on' : 'off'}</button>}
              <button onClick={() => touch('hug')}>Hug</button>
              <button onClick={() => touch('kiss')}>Kiss</button>
              {!holding && <button onClick={() => touch('hand')}>Hold hands</button>}
              <button disabled={!connected} onClick={hide}>
                Hide &amp; seek
              </button>
              <button disabled={!connected} onClick={myTurn}>
                Ash hides
              </button>
              {godot && <button onClick={() => {
                const next = (sky + 1) % skies.length;
                stick.skyPreview = [-1, 12, 18, 0][next];
                setSky(next);
                say('Sky: ' + skies[next]);
              }}>Sky: {skies[sky]}</button>}
              {godot && stars === 6 && <button onClick={() => stick.resetStars()}>Play stars again</button>}
              <button onClick={openWorkshop}>{godot ? 'Classic meadow' : 'Elsewhere'}</button>
              {godot && (
                <a
                  style={{ color: 'inherit', background: '#291931cc', textAlign: 'center' }}
                  target="_blank"
                  rel="noreferrer"
                  href="https://godotengine.org/license/"
                >
                  Godot license
                </a>
              )}
            </div>
          )}
        </>
      )}
      {round === 'count' && (
        <div className="meadow-curtain" role="status">
          <span>✦</span>
          <strong>No peeking…</strong>
          <div>Ash is picking a hiding spot.</div>
          <button onClick={cancel}>End game</button>
        </div>
      )}
      {round !== 'off' && round !== 'count' && (
        <div className="meadow-round">
          {(round === 'hide' || round === 'paused') && (
            <button
              disabled={!connected || !!state}
              onClick={() => {
                stage('seek');
                void invite('Seek', '', false, true);
              }}
            >
              {round === 'paused' ? 'Resume hunt' : 'Ready!'}
            </button>
          )}
          {round === 'find' && (
            <>
              <button onClick={tag}>Tag Ash</button>
              <button onClick={() => say(session.current.hint?.(++hints.current) ?? '…')}>Hint</button>
              <button onClick={() => judge(true)}>I give up</button>
            </>
          )}
          {round === 'seek' && (
            <>
              <button onClick={() => judge(true)}>Found me</button>
              <button onClick={() => judge(false)}>Missed me</button>
            </>
          )}
          <button onClick={cancel}>End game</button>
        </div>
      )}
      {!ash && !state && round === 'off' && (
        <button className="meadow-invite" disabled={!together && (!connected || joining)} onClick={toggle}>
          {together
            ? 'Stop · ' + left + ' left'
            : sleeping && budget.current.until > Date.now()
              ? 'Resume walk'
              : 'Together ✦'}
        </button>
      )}
      {!ash && chat && !state && (
        <form
          className="meadow-talk"
          onSubmit={(e) => {
            e.preventDefault();
            submitTalk();
          }}
        >
          <input
            autoFocus
            aria-label="Talk to Ash"
            value={draft}
            placeholder={round === 'off' || round === 'find' ? 'Say something…' : 'Give Ash a clue…'}
            maxLength={600}
            onChange={(e) => write(e.target.value)}
          />
          <button disabled={!connected || queued >= 5 || !draft.trim()}>
            {queued >= 5 ? 'Full' : 'Send'}
          </button>
        </form>
      )}
      {!ash && !state && !chat && round === 'off' && (
        <button
          className="meadow-invite meadow-look"
          disabled={!connected || joining}
          aria-label="Send Ash a picture from his meadow viewpoint"
          onClick={() => void invite('Look', '', true)}
        >
          Look ✧
        </button>
      )}
      {!godot && (
        <div ref={pad} className="meadow-pad" aria-label="Movement joystick">
          <i />
        </div>
      )}
      {round === 'off' && (
        <button
          className="meadow-swap"
          onClick={() => {
            cancel();
            talk(false);
            active.current = !active.current;
            stick.active = Number(active.current);
            switchTo(active.current);
          }}
        >
          Play as {ash ? 'Jaclyn' : 'Ash'} ⇄
        </button>
      )}
    </div>
  );
}
