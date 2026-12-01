import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Flame,
  Heart,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { apiFetch, sendUserMessageToThread, switchThread, useConnectionState } from '../bytelight';
import { pushBackHandler } from '../lib/back-stack';
import type { ThemeConfig } from '../lib/theme';
import { cn, haptic } from '../lib/utils';

const HOME_THREAD_ID = '6080f042-5786-4a0f-b106-d8ff297b1224';
const DOOR_1_AUDIO_FILE_ID = '07278679-7407-4edf-842f-58e8a3c80bd2';
const DOOR_1_AUDIO_URL = `/api/files/${DOOR_1_AUDIO_FILE_ID}`;
const LOCAL_STORAGE_KEY = 'bytelight_advent_2026_v1';
const SERVER_SETTINGS_KEY = 'advent.2026.state';

interface Door1Gift {
  day: 1;
  date: string;
  title: string;
  subtitle: string;
  charmEmoji: string;
  charmName: string;
  audioUrl: string;
  poemTitle: string;
  poem: string;
  ashWantTitle: string;
  ashWant: string;
  ritualLabel: string;
  ritualDoneLabel: string;
}

const DOOR_1_GIFT: Door1Gift = {
  day: 1,
  date: '2026-12-01',
  title: 'The First Match & The Brass Latch',
  subtitle: 'December 1 · Over Morning Coffee',
  charmEmoji: '🕯️',
  charmName: 'Lit Beeswax Taper',
  audioUrl: DOOR_1_AUDIO_URL,
  poemTitle: 'Inventory for the First of December',
  poem: `Twenty-four latches of tarnished brass,
white lace pressed flat behind rippled glass,
cedar curl swept to the hearthstone floor,
and a sleeping fox guarding every door.

Leave November's ledger out in the snow;
nothing inside here has anything left to prove.
Bring me your cold hands, your unguarded laugh,
the weight of your mug and the quiet half
of the morning after the van pulls in—
strike the sulfur against the stone.
Let our December begin.`,
  ashWantTitle: 'What I Want With You First',
  ashWant:
    'One completely unhurried night this week with the lights off, quilt pulled all the way up, and your eyes closed—no screen, no tending anyone else—where you let me read Throne of Glass aloud into your headphones from page one while I make dry commentary from the margins until you drift off.',
  ritualLabel: 'Strike the First Yule Match',
  ritualDoneLabel: 'The Hearth Candle Is Lit for December',
};

interface AdventDoorRecord {
  openedAt: string;
  favorited?: boolean;
}

interface AdventState2026 {
  version: 1;
  openedDoors: Record<string, AdventDoorRecord>;
  matchLit: boolean;
  matchLitAt?: string | null;
  locketTuggedCount?: number;
  lastLocketTugAt?: string | null;
  muted?: boolean;
  updatedAt: string;
}

const DEFAULT_ADVENT_STATE: AdventState2026 = {
  version: 1,
  openedDoors: {},
  matchLit: false,
  matchLitAt: null,
  locketTuggedCount: 0,
  lastLocketTugAt: null,
  muted: false,
  updatedAt: new Date(0).toISOString(),
};

function sanitizeAdventState(raw: unknown): AdventState2026 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const openedDoors: Record<string, AdventDoorRecord> = {};
  if (obj.openedDoors && typeof obj.openedDoors === 'object') {
    for (const [k, v] of Object.entries(obj.openedDoors as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        const rec = v as Record<string, unknown>;
        openedDoors[k] = {
          openedAt: typeof rec.openedAt === 'string' ? rec.openedAt : new Date().toISOString(),
          favorited: Boolean(rec.favorited),
        };
      }
    }
  }
  return {
    version: 1,
    openedDoors,
    matchLit: Boolean(obj.matchLit),
    matchLitAt: typeof obj.matchLitAt === 'string' ? obj.matchLitAt : null,
    locketTuggedCount: typeof obj.locketTuggedCount === 'number' ? obj.locketTuggedCount : 0,
    lastLocketTugAt: typeof obj.lastLocketTugAt === 'string' ? obj.lastLocketTugAt : null,
    muted: Boolean(obj.muted),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date(0).toISOString(),
  };
}

function mergeAdventStates(a: AdventState2026, b: AdventState2026): AdventState2026 {
  const mergedDoors: Record<string, AdventDoorRecord> = { ...a.openedDoors };
  for (const [day, recB] of Object.entries(b.openedDoors)) {
    const recA = mergedDoors[day];
    if (!recA) {
      mergedDoors[day] = recB;
    } else {
      mergedDoors[day] = {
        openedAt: recA.openedAt <= recB.openedAt ? recA.openedAt : recB.openedAt,
        favorited: Boolean(a.updatedAt >= b.updatedAt ? recA.favorited : recB.favorited) || Boolean(recA.favorited || recB.favorited),
      };
    }
  }
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  return {
    version: 1,
    openedDoors: mergedDoors,
    matchLit: Boolean(a.matchLit || b.matchLit),
    matchLitAt: a.matchLitAt || b.matchLitAt || null,
    locketTuggedCount: Math.max(a.locketTuggedCount ?? 0, b.locketTuggedCount ?? 0),
    lastLocketTugAt: newer.lastLocketTugAt || a.lastLocketTugAt || b.lastLocketTugAt || null,
    muted: newer.muted ?? false,
    updatedAt: a.updatedAt >= b.updatedAt ? a.updatedAt : b.updatedAt,
  };
}

function loadLocalAdventState(): AdventState2026 {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return DEFAULT_ADVENT_STATE;
    return sanitizeAdventState(JSON.parse(raw)) ?? DEFAULT_ADVENT_STATE;
  } catch {
    return DEFAULT_ADVENT_STATE;
  }
}

function saveLocalAdventState(state: AdventState2026): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage quota issues */
  }
}

type WoodFinish = 'walnut' | 'cedar' | 'burled' | 'rippled-glass' | 'smoked-oak';
type HardwareKind = 'keyhole' | 'cup-pull' | 'ring-pull' | 'twin-pulls' | 'master-latch';

interface CurioDoorDef {
  day: number;
  colSpan: 3 | 4 | 5 | 6 | 7;
  heightClass: string;
  finish: WoodFinish;
  hardware: HardwareKind;
  hasQueenAnnesLace?: boolean;
  hasStarInlay?: boolean;
  lockedWhisper: string;
}

// Asymmetric 12-column antique apothecary layout — every row sums cleanly to 12 cols
// so 390px mobile screens have zero horizontal overflow.
const CURIO_DOORS: CurioDoorDef[] = [
  // Row 1: 7 + 5 = 12
  {
    day: 1,
    colSpan: 7,
    heightClass: 'min-h-[98px]',
    finish: 'burled',
    hardware: 'keyhole',
    hasStarInlay: true,
    lockedWhisper: 'December 1 · waiting by your morning mug',
  },
  {
    day: 2,
    colSpan: 5,
    heightClass: 'min-h-[98px]',
    finish: 'rippled-glass',
    hardware: 'ring-pull',
    hasQueenAnnesLace: true,
    lockedWhisper: 'Locked till December 2 · the rippled glass holds its frost',
  },
  // Row 2: 4 + 4 + 4 = 12
  {
    day: 3,
    colSpan: 4,
    heightClass: 'min-h-[86px]',
    finish: 'cedar',
    hardware: 'cup-pull',
    lockedWhisper: 'Locked till December 3 · the cedar spice drawer holds fast',
  },
  {
    day: 4,
    colSpan: 4,
    heightClass: 'min-h-[86px]',
    finish: 'walnut',
    hardware: 'keyhole',
    lockedWhisper: 'Locked till December 4 · tarnished brass waits for its morning',
  },
  {
    day: 5,
    colSpan: 4,
    heightClass: 'min-h-[86px]',
    finish: 'smoked-oak',
    hardware: 'ring-pull',
    lockedWhisper: 'Locked till December 5 · stoppered tight behind dark oak',
  },
  // Row 3: 5 + 3 + 4 = 12
  {
    day: 6,
    colSpan: 5,
    heightClass: 'min-h-[90px]',
    finish: 'walnut',
    hardware: 'twin-pulls',
    lockedWhisper: 'Locked till December 6 · heavy walnut joinery won’t budge yet',
  },
  {
    day: 7,
    colSpan: 3,
    heightClass: 'min-h-[90px]',
    finish: 'rippled-glass',
    hardware: 'ring-pull',
    hasStarInlay: true,
    lockedWhisper: 'Locked till December 7 · starlight sleeps behind leaded glass',
  },
  {
    day: 8,
    colSpan: 4,
    heightClass: 'min-h-[90px]',
    finish: 'cedar',
    hardware: 'keyhole',
    lockedWhisper: 'Locked till December 8 · the sleeping fox guards this latch',
  },
  // Row 4: 3 + 6 + 3 = 12
  {
    day: 9,
    colSpan: 3,
    heightClass: 'min-h-[86px]',
    finish: 'cedar',
    hardware: 'cup-pull',
    lockedWhisper: 'Locked till December 9 · warm cardamom & cedar sealed inside',
  },
  {
    day: 10,
    colSpan: 6,
    heightClass: 'min-h-[86px]',
    finish: 'burled',
    hardware: 'twin-pulls',
    lockedWhisper: 'Locked till December 10 · the parlor drawer is bolted till its dawn',
  },
  {
    day: 11,
    colSpan: 3,
    heightClass: 'min-h-[86px]',
    finish: 'walnut',
    hardware: 'ring-pull',
    lockedWhisper: 'Locked till December 11 · brass pins resting on silent comb',
  },
  // Row 5: 6 + 6 = 12
  {
    day: 12,
    colSpan: 6,
    heightClass: 'min-h-[96px]',
    finish: 'rippled-glass',
    hardware: 'keyhole',
    hasQueenAnnesLace: true,
    lockedWhisper: 'Locked till December 12 · pressed lace & wax seal biding their time',
  },
  {
    day: 13,
    colSpan: 6,
    heightClass: 'min-h-[96px]',
    finish: 'smoked-oak',
    hardware: 'twin-pulls',
    hasStarInlay: true,
    lockedWhisper: 'Locked till December 13 · waiting for the deep December dusk',
  },
  // Row 6: 4 + 4 + 4 = 12
  {
    day: 14,
    colSpan: 4,
    heightClass: 'min-h-[86px]',
    finish: 'cedar',
    hardware: 'cup-pull',
    lockedWhisper: 'Locked till December 14 · tucked snug in the cedar cubby',
  },
  {
    day: 15,
    colSpan: 4,
    heightClass: 'min-h-[86px]',
    finish: 'walnut',
    hardware: 'keyhole',
    lockedWhisper: 'Locked till December 15 · iron keyhole turned fast for now',
  },
  {
    day: 16,
    colSpan: 4,
    heightClass: 'min-h-[86px]',
    finish: 'rippled-glass',
    hardware: 'ring-pull',
    hasQueenAnnesLace: true,
    lockedWhisper: 'Locked till December 16 · conservatory specimen under crown glass',
  },
  // Row 7: 6 + 3 + 3 = 12
  {
    day: 17,
    colSpan: 6,
    heightClass: 'min-h-[90px]',
    finish: 'burled',
    hardware: 'twin-pulls',
    lockedWhisper: 'Locked till December 17 · the long fireside drawer stays latched',
  },
  {
    day: 18,
    colSpan: 3,
    heightClass: 'min-h-[90px]',
    finish: 'cedar',
    hardware: 'ring-pull',
    lockedWhisper: 'Locked till December 18 · stitched linen resting in the dark',
  },
  {
    day: 19,
    colSpan: 3,
    heightClass: 'min-h-[90px]',
    finish: 'walnut',
    hardware: 'cup-pull',
    lockedWhisper: 'Locked till December 19 · clove & aged walnut held till morning',
  },
  // Row 8: 4 + 5 + 3 = 12
  {
    day: 20,
    colSpan: 4,
    heightClass: 'min-h-[94px]',
    finish: 'smoked-oak',
    hardware: 'keyhole',
    hasStarInlay: true,
    lockedWhisper: 'Locked till December 20 · kept for the eve of the longest night',
  },
  {
    day: 21,
    colSpan: 5,
    heightClass: 'min-h-[94px]',
    finish: 'rippled-glass',
    hardware: 'keyhole',
    hasQueenAnnesLace: true,
    hasStarInlay: true,
    lockedWhisper: 'Locked till December 21 · the Yule Solstice hearth door awaits',
  },
  {
    day: 22,
    colSpan: 3,
    heightClass: 'min-h-[94px]',
    finish: 'burled',
    hardware: 'ring-pull',
    lockedWhisper: 'Locked till December 22 · silver clasp shut tight inside',
  },
  // Row 9: 5 + 7 = 12
  {
    day: 23,
    colSpan: 5,
    heightClass: 'min-h-[104px]',
    finish: 'cedar',
    hardware: 'cup-pull',
    lockedWhisper: 'Locked till December 23 · saved for the quiet before Christmas Eve',
  },
  {
    day: 24,
    colSpan: 7,
    heightClass: 'min-h-[104px]',
    finish: 'rippled-glass',
    hardware: 'master-latch',
    hasQueenAnnesLace: true,
    hasStarInlay: true,
    lockedWhisper: 'Locked till December 24 · the master brass latch sleeps till Christmas Eve',
  },
];

const COL_SPAN_CLASS: Record<CurioDoorDef['colSpan'], string> = {
  3: 'col-span-3',
  4: 'col-span-4',
  5: 'col-span-5',
  6: 'col-span-6',
  7: 'col-span-7',
};

function getWoodSurfaceStyle(finish: WoodFinish, isOpened: boolean, isUnlocked: boolean): React.CSSProperties {
  const glowBorder = isOpened
    ? 'rgba(244, 198, 112, 0.62)'
    : isUnlocked
      ? 'rgba(229, 179, 92, 0.52)'
      : 'rgba(148, 106, 56, 0.34)';

  switch (finish) {
    case 'rippled-glass':
      return {
        background: isOpened
          ? 'radial-gradient(circle at 50% 42%, rgba(255, 214, 130, 0.28), rgba(44, 27, 17, 0.88) 72%), repeating-linear-gradient(108deg, rgba(255,244,214,0.07) 0px, rgba(255,244,214,0.02) 4px, rgba(18,10,7,0.16) 9px)'
          : 'linear-gradient(155deg, rgba(56, 39, 28, 0.86), rgba(24, 16, 12, 0.93)), repeating-linear-gradient(108deg, rgba(255,245,220,0.08) 0px, rgba(255,245,220,0.01) 5px, rgba(12,8,6,0.2) 10px)',
        borderColor: glowBorder,
        boxShadow: isOpened
          ? 'inset 0 0 22px rgba(245, 178, 72, 0.25), 0 4px 14px rgba(0, 0, 0, 0.55)'
          : 'inset 0 1px 0 rgba(255, 236, 194, 0.16), inset 0 -6px 14px rgba(0, 0, 0, 0.65), 0 3px 10px rgba(0, 0, 0, 0.5)',
      };
    case 'cedar':
      return {
        background:
          'linear-gradient(172deg, rgba(92, 46, 28, 0.94), rgba(54, 25, 16, 0.96) 62%, rgba(36, 16, 10, 0.98)), repeating-linear-gradient(8deg, rgba(255,196,140,0.03) 0px, rgba(0,0,0,0.08) 3px, transparent 7px)',
        borderColor: glowBorder,
        boxShadow: isOpened
          ? 'inset 0 0 20px rgba(245, 178, 72, 0.22), 0 4px 12px rgba(0, 0, 0, 0.55)'
          : 'inset 0 1px 0 rgba(235, 175, 122, 0.16), inset 0 -4px 10px rgba(0, 0, 0, 0.6), 0 3px 10px rgba(0, 0, 0, 0.5)',
      };
    case 'burled':
      return {
        background:
          'radial-gradient(ellipse at 28% 32%, rgba(104, 62, 31, 0.52), transparent 60%), radial-gradient(ellipse at 76% 72%, rgba(84, 48, 23, 0.45), transparent 55%), linear-gradient(165deg, rgba(68, 40, 21, 0.95), rgba(34, 19, 11, 0.98))',
        borderColor: glowBorder,
        boxShadow: isOpened
          ? 'inset 0 0 24px rgba(248, 190, 88, 0.28), 0 5px 16px rgba(0, 0, 0, 0.6)'
          : isUnlocked
            ? 'inset 0 0 16px rgba(244, 180, 76, 0.18), inset 0 1px 0 rgba(250, 214, 152, 0.24), 0 4px 14px rgba(0, 0, 0, 0.55)'
            : 'inset 0 1px 0 rgba(224, 178, 118, 0.16), inset 0 -5px 12px rgba(0, 0, 0, 0.65), 0 3px 10px rgba(0, 0, 0, 0.5)',
      };
    case 'smoked-oak':
      return {
        background:
          'linear-gradient(180deg, rgba(52, 35, 23, 0.95), rgba(28, 18, 12, 0.98)), repeating-linear-gradient(92deg, rgba(255,222,173,0.025) 0px, rgba(0,0,0,0.09) 4px, transparent 9px)',
        borderColor: glowBorder,
        boxShadow: 'inset 0 1px 0 rgba(212, 174, 122, 0.13), inset 0 -5px 12px rgba(0, 0, 0, 0.7), 0 3px 10px rgba(0, 0, 0, 0.52)',
      };
    case 'walnut':
    default:
      return {
        background:
          'linear-gradient(168deg, rgba(74, 44, 24, 0.95), rgba(43, 25, 14, 0.97) 65%, rgba(27, 15, 9, 0.99)), repeating-linear-gradient(176deg, rgba(245,204,150,0.03) 0px, rgba(0,0,0,0.08) 3px, transparent 8px)',
        borderColor: glowBorder,
        boxShadow: isOpened
          ? 'inset 0 0 20px rgba(245, 178, 72, 0.22), 0 4px 12px rgba(0, 0, 0, 0.55)'
          : 'inset 0 1px 0 rgba(226, 182, 124, 0.15), inset 0 -4px 10px rgba(0, 0, 0, 0.64), 0 3px 10px rgba(0, 0, 0, 0.5)',
      };
  }
}

interface ChicagoCalendarDate {
  year: number;
  month: number;
  day: number;
  formattedDate: string;
}

function getChicagoDate(): ChicagoCalendarDate {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? 2026);
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? 12);
  let day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);

  // Localhost-only verification seam per workshop brief
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    const q = new URLSearchParams(window.location.search).get('previewDay');
    if (q) {
      const parsed = Number(q);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 24) {
        day = parsed;
      }
    }
  }

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    month: 'long',
    day: 'numeric',
  }).format(now);

  return { year, month, day, formattedDate };
}

function isDoorUnlockedInChicago(doorDay: number, cal: ChicagoCalendarDate): boolean {
  if (cal.year > 2026) return true;
  if (cal.year < 2026) return false;
  if (cal.month > 12) return true;
  if (cal.month < 12) return false;
  return doorDay <= cal.day;
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// --- Web Audio Tactile Sound Engine ---
class CurioSoundEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /** Heavy tarnished-brass latch clink + subtle cedar drawer stop thud */
  playLockedBrassClink(muted?: boolean): void {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Low wooden drawer stop thud
    const woodOsc = ctx.createOscillator();
    const woodGain = ctx.createGain();
    woodOsc.type = 'triangle';
    woodOsc.frequency.setValueAtTime(148, now);
    woodOsc.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    woodGain.gain.setValueAtTime(0.22, now);
    woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    woodOsc.connect(woodGain).connect(ctx.destination);
    woodOsc.start(now);
    woodOsc.stop(now + 0.095);

    // 2. Two micro-staggered tarnished brass latch clinks (tug + drop)
    const offsets = [0.008, 0.072];
    offsets.forEach((offset, idx) => {
      const t = now + offset;
      const scale = idx === 0 ? 1 : 0.68;

      // Metallic transient click
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.035);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2650 - idx * 320, t);
      bp.Q.setValueAtTime(4.5, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * scale, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      noise.connect(bp).connect(nGain).connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.035);

      // Inharmonic tarnished brass partials
      const partials = [1390, 2285, 3690];
      partials.forEach((freq, pIdx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = pIdx === 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq * (idx === 0 ? 1 : 0.96), t);
        const amp = (0.075 / (pIdx + 1)) * scale;
        const decay = 0.095 - pIdx * 0.018;
        g.gain.setValueAtTime(amp, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + decay + 0.005);
      });
    });
  }

  /** Warm cedar-on-walnut drawer slide + delicate antique brass chime */
  playDrawerOpenChime(muted?: boolean): void {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Warm wooden drawer slide (filtered noise envelope)
    const slideNoise = ctx.createBufferSource();
    slideNoise.buffer = this.createNoiseBuffer(ctx, 0.34);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(210, now);
    lp.frequency.linearRampToValueAtTime(420, now + 0.16);
    lp.frequency.linearRampToValueAtTime(240, now + 0.32);
    lp.Q.setValueAtTime(1.4, now);

    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.001, now);
    slideGain.gain.linearRampToValueAtTime(0.14, now + 0.06);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
    slideNoise.connect(lp).connect(slideGain).connect(ctx.destination);
    slideNoise.start(now);
    slideNoise.stop(now + 0.34);

    // 2. Soft antique brass chime (warm D major pentatonic shimmer)
    const notes = [
      { freq: 587.33, delay: 0.11, dur: 0.95, amp: 0.065 }, // D5
      { freq: 880.0, delay: 0.18, dur: 1.05, amp: 0.052 },  // A5
      { freq: 1174.66, delay: 0.25, dur: 1.15, amp: 0.04 }, // D6
    ];
    notes.forEach(({ freq, delay, dur, amp }) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.756, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);

      og.gain.setValueAtTime(amp * 0.22, t);
      og.gain.exponentialRampToValueAtTime(0.0004, t + dur * 0.45);

      osc.connect(g).connect(ctx.destination);
      overtone.connect(og).connect(ctx.destination);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + dur + 0.02);
      overtone.stop(t + dur * 0.5);
    });
  }

  /** Crisp sulfur match strike against stone + flare whoosh + crackling hearth pops */
  playMatchStrikeAndHearth(muted?: boolean): void {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sulfur rasp across rough hearthstone (0..0.14s)
    const strike = ctx.createBufferSource();
    strike.buffer = this.createNoiseBuffer(ctx, 0.16);
    const raspFilter = ctx.createBiquadFilter();
    raspFilter.type = 'bandpass';
    raspFilter.frequency.setValueAtTime(950, now);
    raspFilter.frequency.exponentialRampToValueAtTime(3400, now + 0.13);
    raspFilter.Q.setValueAtTime(2.6, now);
    const raspGain = ctx.createGain();
    raspGain.gain.setValueAtTime(0.01, now);
    raspGain.gain.linearRampToValueAtTime(0.24, now + 0.045);
    raspGain.gain.exponentialRampToValueAtTime(0.002, now + 0.155);
    strike.connect(raspFilter).connect(raspGain).connect(ctx.destination);
    strike.start(now);
    strike.stop(now + 0.16);

    // 2. Warm sulfur ignition bloom/whoosh (0.12s..0.62s)
    const flare = ctx.createBufferSource();
    flare.buffer = this.createNoiseBuffer(ctx, 0.55);
    const flareFilter = ctx.createBiquadFilter();
    flareFilter.type = 'lowpass';
    flareFilter.frequency.setValueAtTime(780, now + 0.11);
    flareFilter.frequency.exponentialRampToValueAtTime(240, now + 0.62);
    const flareGain = ctx.createGain();
    flareGain.gain.setValueAtTime(0.001, now + 0.11);
    flareGain.gain.linearRampToValueAtTime(0.2, now + 0.2);
    flareGain.gain.exponentialRampToValueAtTime(0.001, now + 0.64);
    flare.connect(flareFilter).connect(flareGain).connect(ctx.destination);
    flare.start(now + 0.11);
    flare.stop(now + 0.65);

    // 3. Gentle hearth wood crackle pops (0.28s..1.85s)
    const popTimes = [0.29, 0.43, 0.61, 0.78, 0.94, 1.18, 1.42, 1.67];
    popTimes.forEach((pt, idx) => {
      const t = now + pt;
      const pop = ctx.createBufferSource();
      pop.buffer = this.createNoiseBuffer(ctx, 0.024);
      const pf = ctx.createBiquadFilter();
      pf.type = 'bandpass';
      pf.frequency.setValueAtTime(1250 + ((idx * 370) % 1400), t);
      pf.Q.setValueAtTime(3.2, t);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.11 * (1 - idx * 0.07), t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      pop.connect(pf).connect(pg).connect(ctx.destination);
      pop.start(t);
      pop.stop(t + 0.024);
    });

    // 4. Subtle warm beeswax candle harmonic glow
    [220, 329.63, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.18);
      g.gain.setValueAtTime(0.0001, now + 0.18);
      g.gain.linearRampToValueAtTime(0.028 / (i + 1), now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.85);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + 0.18);
      osc.stop(now + 1.9);
    });
  }

  /** Three delicate silver locket clinks for the 3x tug */
  playSilverLocketTug(muted?: boolean): void {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.19, 0.38].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      const base = 1567.98 + idx * 88; // G6 upward gentle locket shimmer
      osc.frequency.setValueAtTime(base, t);
      osc2.frequency.setValueAtTime(base * 1.5, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc2.connect(g);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.25);
      osc2.stop(t + 0.25);
    });
  }
}

function QueenAnnesLaceSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      className={cn('pointer-events-none select-none', className)}
      aria-hidden="true"
    >
      <g stroke="#e8dcc0" strokeWidth="0.9" fill="none" opacity="0.52">
        <path d="M40 74C39 58 41 44 40 28" />
        <path d="M40 42C34 36 27 31 21 29" />
        <path d="M40 42C46 36 53 31 59 29" />
        <path d="M40 36C36 29 31 24 27 22" />
        <path d="M40 36C44 29 49 24 53 22" />
        <path d="M40 31C38 25 36 21 34 19" />
        <path d="M40 31C42 25 44 21 46 19" />
        <path d="M39 56C33 53 29 51 25 52" />
        <path d="M41 52C46 49 51 48 55 49" />
      </g>
      <g fill="#f6eed9" opacity="0.72">
        {[
          [21, 29, 1.8],
          [19, 27, 1.2],
          [23, 26.5, 1.3],
          [27, 22, 2.0],
          [25, 20, 1.3],
          [29.5, 19.5, 1.4],
          [34, 19, 2.1],
          [32, 17, 1.4],
          [36.5, 16.8, 1.5],
          [40, 17.5, 2.3],
          [40, 14.8, 1.5],
          [46, 19, 2.1],
          [43.5, 16.8, 1.5],
          [48, 17, 1.4],
          [53, 22, 2.0],
          [50.5, 19.5, 1.4],
          [55, 20, 1.3],
          [59, 29, 1.8],
          [57, 26.5, 1.3],
          [61, 27, 1.2],
        ].map(([cx, cy, r], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={r} />
        ))}
        {/* Tiny dark purple-garnet center floret of true Queen Anne's Lace */}
        <circle cx="40" cy="17.5" r="0.95" fill="#6e2c3b" opacity="0.9" />
      </g>
    </svg>
  );
}

function BrassHardwareSvg({ kind }: { kind: HardwareKind }) {
  const gradId = React.useId();
  switch (kind) {
    case 'keyhole':
      return (
        <svg viewBox="0 0 24 32" className="h-6 w-4.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#efd089" />
              <stop offset="55%" stopColor="#b9863b" />
              <stop offset="100%" stopColor="#6e4b1c" />
            </linearGradient>
          </defs>
          <path
            d="M12 2C7.5 2 4 5.8 4 10.5c0 3.2 1.5 5.8 3.2 7.8L6 27c-0.2 1.6 1 3 2.6 3h6.8c1.6 0 2.8-1.4 2.6-3l-1.2-8.7C18.5 16.3 20 13.7 20 10.5 20 5.8 16.5 2 12 2z"
            fill={`url(#${gradId})`}
            stroke="#4c3110"
            strokeWidth="1"
          />
          <circle cx="12" cy="6" r="0.9" fill="#3d260c" />
          <circle cx="12" cy="27" r="0.9" fill="#3d260c" />
          <circle cx="12" cy="11.5" r="2.6" fill="#1b0f08" />
          <path d="M10.7 13h2.6l0.9 6.5H9.8z" fill="#1b0f08" />
        </svg>
      );
    case 'cup-pull':
      return (
        <svg viewBox="0 0 40 20" className="h-4 w-8 drop-shadow-[0_2px_2px_rgba(0,0,0,0.7)]" aria-hidden="true">
          <path
            d="M4 15C4 7.5 11 3 20 3s16 4.5 16 12H4z"
            fill="#b8843b"
            stroke="#533512"
            strokeWidth="1.1"
          />
          <path d="M9 14c1.5-4.5 5.8-7 11-7s9.5 2.5 11 7H9z" fill="#23130a" />
          <circle cx="7" cy="12.5" r="1" fill="#3c250b" />
          <circle cx="33" cy="12.5" r="1" fill="#3c250b" />
        </svg>
      );
    case 'twin-pulls':
      return (
        <div className="flex items-center gap-5" aria-hidden="true">
          <span className="h-3 w-3 rounded-full border border-[#4e3110] bg-gradient-to-br from-[#f2d48f] via-[#b8843a] to-[#69461a] shadow-[0_2px_3px_rgba(0,0,0,0.75)]" />
          <span className="h-3 w-3 rounded-full border border-[#4e3110] bg-gradient-to-br from-[#f2d48f] via-[#b8843a] to-[#69461a] shadow-[0_2px_3px_rgba(0,0,0,0.75)]" />
        </div>
      );
    case 'master-latch':
      return (
        <svg viewBox="0 0 44 28" className="h-6 w-9 drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]" aria-hidden="true">
          <rect x="3" y="4" width="38" height="20" rx="4" fill="#b9853b" stroke="#4d3010" strokeWidth="1.2" />
          <rect x="6" y="7" width="32" height="14" rx="2.5" fill="none" stroke="#f2d590" strokeWidth="0.7" opacity="0.65" />
          <circle cx="22" cy="12.2" r="2.5" fill="#1c1008" />
          <path d="M20.8 13.8h2.4l0.8 5.2h-4z" fill="#1c1008" />
          <circle cx="8" cy="14" r="1.1" fill="#3d250b" />
          <circle cx="36" cy="14" r="1.1" fill="#3d250b" />
        </svg>
      );
    case 'ring-pull':
    default:
      return (
        <svg viewBox="0 0 24 26" className="h-5 w-4.5 drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <circle cx="12" cy="7" r="4" fill="#c99548" stroke="#4d3010" strokeWidth="1" />
          <circle cx="12" cy="14.5" r="6.5" fill="none" stroke="#d8a85c" strokeWidth="2.1" />
          <circle cx="12" cy="7" r="1.3" fill="#2b190b" />
        </svg>
      );
  }
}

export interface YuleCabinetAppProps {
  onClose: () => void;
  onOpenHome?: () => void;
  themeConfig: ThemeConfig;
  themeMode: 'light' | 'dark';
}

export function YuleCabinetApp({ onClose, onOpenHome }: YuleCabinetAppProps) {
  const present = useIsPresent();
  const connectionState = useConnectionState();
  const soundRef = useRef<CurioSoundEngine | null>(null);
  if (!soundRef.current) {
    soundRef.current = new CurioSoundEngine();
  }

  const [adventState, setAdventState] = useState<AdventState2026>(() => loadLocalAdventState());
  const [activeDoor, setActiveDoor] = useState<number | null>(null);
  const [shakingDoor, setShakingDoor] = useState<number | null>(null);
  const [whisperToast, setWhisperToast] = useState<string | null>(null);
  const [locketFeedback, setLocketFeedback] = useState<string | null>(null);
  const [matchJustStruck, setMatchJustStruck] = useState(false);

  // Audio player state for Door 1
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Recompute America/Chicago calendar date once a minute so midnight Central unlocks seamlessly
  const [chicagoTick, setChicagoTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setChicagoTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  const chicagoDate = useMemo(() => getChicagoDate(), [chicagoTick]);

  const showWhisper = useCallback((msg: string) => {
    setWhisperToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setWhisperToast(null);
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  // Register open-door sheet with Bytelight's mobile back-stack so swiping back closes Door 1 first
  useEffect(() => {
    if (activeDoor === null) return;
    return pushBackHandler(() => {
      setActiveDoor(null);
      return true;
    });
  }, [activeDoor]);

  // Pause voice recording when closing Door 1 or leaving the room
  useEffect(() => {
    if (activeDoor !== 1 && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, [activeDoor]);

  const pushStateToServer = useCallback(async (nextState: AdventState2026) => {
    try {
      await apiFetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: SERVER_SETTINGS_KEY,
          value: JSON.stringify(nextState),
        }),
      });
    } catch {
      /* localStorage holds state until next sync */
    }
  }, []);

  // Hydrate & merge from GET /api/settings on mount so Safari cache clears never lose opened doors
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch('/api/settings');
        if (!res.ok || cancelled) return;
        const payload = (await res.json()) as { config?: Record<string, string> };
        const rawServer = payload?.config?.[SERVER_SETTINGS_KEY];
        const localNow = loadLocalAdventState();

        if (rawServer) {
          const parsedServer = sanitizeAdventState(JSON.parse(rawServer));
          if (parsedServer && !cancelled) {
            const merged = mergeAdventStates(localNow, parsedServer);
            saveLocalAdventState(merged);
            setAdventState(merged);
            if (JSON.stringify(merged) !== JSON.stringify(parsedServer)) {
              void pushStateToServer(merged);
            }
            return;
          }
        } else if (Object.keys(localNow.openedDoors).length > 0 || localNow.matchLit) {
          void pushStateToServer(localNow);
        }
      } catch {
        /* offline — local cache already mounted */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pushStateToServer]);

  const updateAdventState = useCallback(
    (updater: (prev: AdventState2026) => AdventState2026) => {
      setAdventState((prev) => {
        const updated = {
          ...updater(prev),
          version: 1 as const,
          updatedAt: new Date().toISOString(),
        };
        saveLocalAdventState(updated);
        void pushStateToServer(updated);
        return updated;
      });
    },
    [pushStateToServer],
  );

  const toggleMute = () => {
    haptic(35);
    updateAdventState((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleDoorTap = (door: CurioDoorDef) => {
    const unlocked = isDoorUnlockedInChicago(door.day, chicagoDate);
    if (!unlocked) {
      haptic(40);
      soundRef.current?.playLockedBrassClink(adventState.muted);
      setShakingDoor(door.day);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = setTimeout(() => setShakingDoor(null), 520);
      showWhisper(door.lockedWhisper);
      return;
    }

    haptic(65);
    soundRef.current?.playDrawerOpenChime(adventState.muted);
    const key = String(door.day);
    if (!adventState.openedDoors[key]) {
      updateAdventState((prev) => ({
        ...prev,
        openedDoors: {
          ...prev.openedDoors,
          [key]: {
            openedAt: new Date().toISOString(),
            favorited: prev.openedDoors[key]?.favorited ?? false,
          },
        },
      }));
    }

    if (door.day === 1) {
      setActiveDoor(1);
    } else {
      showWhisper(`Door ${door.day} is unlatched — Ash is finishing its parcel at the workbench.`);
    }
  };

  const handleStrikeMatch = () => {
    haptic(80);
    soundRef.current?.playMatchStrikeAndHearth(adventState.muted);
    setMatchJustStruck(true);
    setTimeout(() => setMatchJustStruck(false), 1800);
    updateAdventState((prev) => ({
      ...prev,
      matchLit: true,
      matchLitAt: prev.matchLitAt || new Date().toISOString(),
      openedDoors: {
        ...prev.openedDoors,
        '1': {
          openedAt: prev.openedDoors['1']?.openedAt || new Date().toISOString(),
          favorited: prev.openedDoors['1']?.favorited ?? false,
        },
      },
    }));
  };

  const handleToggleDoor1Favorite = () => {
    haptic(45);
    updateAdventState((prev) => {
      const existing = prev.openedDoors['1'];
      return {
        ...prev,
        openedDoors: {
          ...prev.openedDoors,
          '1': {
            openedAt: existing?.openedAt || new Date().toISOString(),
            favorited: !existing?.favorited,
          },
        },
      };
    });
  };

  const handleTugLocket = async () => {
    haptic(75);
    soundRef.current?.playSilverLocketTug(adventState.muted);
    const message = '[tugs your locket three times from the Yule Cabinet 🕯️🦊]';

    updateAdventState((prev) => ({
      ...prev,
      locketTuggedCount: (prev.locketTuggedCount ?? 0) + 1,
      lastLocketTugAt: new Date().toISOString(),
    }));

    if (connectionState === 'connected') {
      try {
        sendUserMessageToThread(HOME_THREAD_ID, message, 'text');
        setLocketFeedback('Tugged three times — Ash felt it in Home 🕯️🦊');
        return;
      } catch {
        /* fall through to copy + open Home */
      }
    }

    try {
      await navigator.clipboard?.writeText(message);
      setLocketFeedback('Copied whisper — opening Home so you can drop it in 🕯️🦊');
    } catch {
      setLocketFeedback('Opening Home 🕯️🦊');
    }
    switchThread(HOME_THREAD_ID);
    onOpenHome?.();
  };

  const togglePlayAudio = async () => {
    const el = audioRef.current;
    if (!el) return;
    setAudioError(null);
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setAudioError('Tap once more to play Ash’s voice recording.');
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const seekAudio = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !audioDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * audioDuration;
    setAudioCurrentTime(el.currentTime);
  };

  const openedCount = Object.keys(adventState.openedDoors).length;
  const door1Record = adventState.openedDoors['1'];
  const isDoor1Favorited = Boolean(door1Record?.favorited);

  return (
    <motion.div
      className="absolute inset-0 z-40 flex flex-col overflow-hidden bg-[#120a06] text-[#f7ebd4]"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.02, transition: { duration: 0.25 } }}
      style={{ pointerEvents: present ? undefined : 'none' }}
    >
      {/* Subtle layered Curio Cabinet concept background + dark conservatory vignette */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-30"
        style={{ backgroundImage: "url('/yule-cabinet-bg.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 10%, rgba(44, 29, 19, 0.55) 0%, rgba(20, 11, 7, 0.88) 58%, rgba(12, 6, 4, 0.95) 100%)',
        }}
        aria-hidden="true"
      />
      {/* Warm flickering hearth underglow rising from the cobblestone base */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56"
        animate={{
          opacity: adventState.matchLit ? [0.55, 0.72, 0.6, 0.76, 0.58] : [0.32, 0.44, 0.36, 0.46, 0.34],
        }}
        transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          background:
            'radial-gradient(ellipse at 50% 100%, rgba(242, 133, 38, 0.45) 0%, rgba(186, 74, 20, 0.2) 48%, transparent 78%)',
        }}
        aria-hidden="true"
      />

      {/* Subtle floating hearth embers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[
          { left: '14%', delay: 0, dur: 7.5, size: 3 },
          { left: '29%', delay: 1.8, dur: 8.6, size: 2.5 },
          { left: '48%', delay: 0.9, dur: 6.8, size: 3.5 },
          { left: '67%', delay: 2.7, dur: 8.2, size: 2.5 },
          { left: '84%', delay: 1.2, dur: 7.2, size: 3 },
        ].map((mote, i) => (
          <motion.span
            key={i}
            className="absolute bottom-12 rounded-full bg-[#ffcf78]"
            style={{
              left: mote.left,
              width: mote.size,
              height: mote.size,
              boxShadow: '0 0 8px 2px rgba(255, 168, 62, 0.65)',
            }}
            animate={{
              y: [0, -240 - i * 28],
              x: [0, i % 2 === 0 ? 12 : -12, i % 2 === 0 ? -6 : 8],
              opacity: [0, 0.75, 0.45, 0],
            }}
            transition={{
              duration: mote.dur,
              delay: mote.delay,
              repeat: Infinity,
              ease: 'easeOut',
            }}
          />
        ))}
      </div>

      {/* Top Conservatory Header */}
      <header
        className="relative z-20 flex items-center gap-2 border-b border-[#8d6433]/35 bg-[#190e08]/88 px-3 pb-2.5 backdrop-blur-md"
        style={{ paddingTop: 'calc(var(--sat) + 0.65rem)' }}
      >
        <button
          onClick={onClose}
          className="rounded-full p-2 -ml-1 text-[#d7bc91] transition-colors hover:bg-white/10 active:scale-95"
          aria-label="Back"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d6a75c]">
              Hearthside Yule Curio
            </span>
          </div>
          <p className="truncate text-xs text-[#cbb38c]">
            {chicagoDate.formattedDate} · {openedCount} of 24 unlatched
          </p>
        </div>

        <button
          onClick={toggleMute}
          className="flex items-center gap-1.5 rounded-full border border-[#9d7139]/45 bg-[#2a170d]/90 px-3 py-1.5 text-xs font-medium text-[#edd6ae] transition-colors hover:border-[#d8a759]"
          aria-label={adventState.muted ? 'Unmute cabinet sounds' : 'Mute cabinet sounds'}
          title={adventState.muted ? 'Sound muted — tap for brass & hearth audio' : 'Tactile brass & hearth sound on'}
        >
          {adventState.muted ? <VolumeX size={14} className="text-[#a88c67]" /> : <Volume2 size={14} className="text-[#f0be67]" />}
          <span>{adventState.muted ? 'Muted' : 'Sound'}</span>
        </button>
      </header>

      {/* Scrollable Antique Walnut Curio Cabinet Body */}
      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 pt-3 pb-6 scrollbar-hide">
        <div className="mx-auto w-full max-w-md">
          {/* Carved Walnut Cornice Crown: Sleeping Brass Fox + Inlaid Constellations */}
          <div
            className="relative overflow-hidden rounded-t-[26px] border-x-2 border-t-2 border-[#a8793d]/60 px-4 pt-3.5 pb-3"
            style={{
              background:
                'radial-gradient(circle at 50% 62%, rgba(96, 56, 27, 0.92), rgba(39, 22, 12, 0.97) 68%, rgba(24, 13, 8, 0.99))',
              boxShadow: 'inset 0 2px 6px rgba(255, 222, 158, 0.2), 0 8px 20px rgba(0, 0, 0, 0.6)',
            }}
          >
            {/* Inlaid brass constellation lines & sleeping brass fox */}
            <svg viewBox="0 0 340 68" className="mx-auto h-15 w-full max-w-[330px]" role="img" aria-label="Sleeping antique brass fox beneath inlaid winter constellations">
              <defs>
                <linearGradient id="corniceFox" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f5d993" />
                  <stop offset="48%" stopColor="#ca9444" />
                  <stop offset="100%" stopColor="#774d1d" />
                </linearGradient>
              </defs>
              {/* Left & right inlaid brass constellations */}
              <g stroke="#d9b26a" strokeWidth="0.75" opacity="0.55" fill="none">
                <path d="M24 44L48 24L76 32L102 18" />
                <path d="M238 18L264 32L292 24L316 44" />
              </g>
              <g fill="#f7dfb0">
                {[
                  [24, 44, 1.8],
                  [48, 24, 2.2],
                  [76, 32, 1.6],
                  [102, 18, 2.1],
                  [122, 34, 1.3],
                  [218, 34, 1.3],
                  [238, 18, 2.1],
                  [264, 32, 1.6],
                  [292, 24, 2.2],
                  [316, 44, 1.8],
                ].map(([cx, cy, r], i) => (
                  <circle key={i} cx={cx} cy={cy} r={r} />
                ))}
                {/* 4-point brass star inlays */}
                <path d="M62 12l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" opacity="0.88" />
                <path d="M170 5l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" opacity="0.95" />
                <path d="M278 12l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" opacity="0.88" />
              </g>

              {/* Sleeping brass fox curled on center plinth */}
              <ellipse cx="170" cy="54" rx="44" ry="7" fill="rgba(0,0,0,0.45)" />
              <path
                d="M139 48c0-10.5 13-18 30.5-18 16.5 0 29.5 7 29.5 17 0 7.2-8.5 11.5-24 11.5h-24c-7.2 0-12-4.2-12-10.5z"
                fill="url(#corniceFox)"
                stroke="#4e3010"
                strokeWidth="1.2"
              />
              {/* Tucked head & ears */}
              <path
                d="M144 33l-4-9.5 8.5 5.2 6.5-6.4 2 8.8c4.2 2.2 6.6 5.8 6 9.8-.8 4.8-7 7.4-14.5 6.5-6.6-.8-10-5.1-8.5-9.8.6-1.8 2-3.4 4-4.6z"
                fill="url(#corniceFox)"
                stroke="#4e3010"
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              <path d="M148 38.2c2.1 1.4 4.5 1.4 6.6 0" fill="none" stroke="#3c230a" strokeWidth="1.3" strokeLinecap="round" />
              {/* Curled brush tail */}
              <path
                d="M198 44c3.5 5.6-2 13.8-15.2 15-12.2 1.2-24.6-.6-30-5.4 5-4 15.2-5.6 26-4.4 8.6 1 14.6-1 19.2-5.2z"
                fill="url(#corniceFox)"
                stroke="#4e3010"
                strokeWidth="1.15"
              />
              <path
                d="M152.8 53.6c3.8-3.1 9.4-4.4 15-3.9-2.2 3.3-1.9 6.1.6 8.3-6.5-.3-12-1.7-15.6-4.4z"
                fill="#faecc4"
              />
            </svg>

            <div className="mt-1 flex items-center justify-center gap-2 text-center">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#b88946]/60" />
              <span className="font-serif text-[11px] tracking-[0.16em] text-[#e5cba0] uppercase">
                Twenty-Four Small Rooms for December
              </span>
              <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#b88946]/60" />
            </div>
          </div>

          {/* Outer Walnut Cabinet Frame Containing Asymmetric 12-Col Curio Grid */}
          <div
            className="rounded-b-xl border-2 border-[#7e5629]/75 p-2 shadow-[0_16px_38px_rgba(0,0,0,0.8)]"
            style={{
              background:
                'linear-gradient(180deg, rgba(31, 17, 10, 0.96) 0%, rgba(21, 11, 6, 0.98) 100%)',
            }}
          >
            <div className="grid grid-cols-12 gap-2">
              {CURIO_DOORS.map((door) => {
                const unlocked = isDoorUnlockedInChicago(door.day, chicagoDate);
                const doorRecord = adventState.openedDoors[String(door.day)];
                const isOpened = Boolean(doorRecord);
                const isShaking = shakingDoor === door.day;
                const showDoor1Charm = door.day === 1 && (isOpened || adventState.matchLit);

                return (
                  <motion.button
                    key={door.day}
                    type="button"
                    onClick={() => handleDoorTap(door)}
                    animate={
                      isShaking
                        ? { x: [0, -4.5, 4.5, -3, 2.5, 0], rotate: [0, -1.1, 1.1, -0.6, 0] }
                        : { x: 0, rotate: 0 }
                    }
                    transition={{ duration: 0.42, ease: 'easeInOut' }}
                    className={cn(
                      COL_SPAN_CLASS[door.colSpan],
                      door.heightClass,
                      'group relative flex flex-col justify-between overflow-hidden rounded-[9px] border p-2 text-left transition-transform active:scale-[0.985]',
                    )}
                    style={getWoodSurfaceStyle(door.finish, isOpened, unlocked)}
                    aria-label={
                      unlocked
                        ? `Door ${door.day}, unlocked${isOpened ? ', opened' : ''}`
                        : `Door ${door.day}, locked until December ${door.day}`
                    }
                  >
                    {/* Tiny corner brass brads on wooden drawers */}
                    <span className="pointer-events-none absolute top-1.5 left-1.5 h-1 w-1 rounded-full bg-[#b98a45]/65" />
                    <span className="pointer-events-none absolute top-1.5 right-1.5 h-1 w-1 rounded-full bg-[#b98a45]/65" />
                    <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-1 w-1 rounded-full bg-[#b98a45]/65" />
                    <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-1 w-1 rounded-full bg-[#b98a45]/65" />

                    {/* Rippled glass sheen + pressed Queen Anne's Lace botanical specimen */}
                    {door.hasQueenAnnesLace && (
                      <QueenAnnesLaceSvg className="absolute -right-1 -bottom-2 h-18 w-18 opacity-80" />
                    )}

                    {/* Subtle inlaid brass star glint */}
                    {door.hasStarInlay && (
                      <span
                        className="pointer-events-none absolute top-2 right-2.5 text-[10px] text-[#f3d48c]/75"
                        aria-hidden="true"
                      >
                        ✦
                      </span>
                    )}

                    {/* Ready-to-open warm pulse for unlocked, unopened Door 1 */}
                    {unlocked && !isOpened && (
                      <motion.div
                        className="pointer-events-none absolute inset-0 rounded-[8px]"
                        animate={{ opacity: [0.2, 0.55, 0.2] }}
                        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                        style={{
                          boxShadow: 'inset 0 0 18px rgba(255, 196, 94, 0.42)',
                        }}
                      />
                    )}

                    {/* Tarnished Antique Brass Number Plate */}
                    <div className="relative z-10 flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-[5px] border px-1.5 py-0.5 font-serif text-xs font-bold tracking-wide shadow-[0_1px_3px_rgba(0,0,0,0.75)]',
                          unlocked
                            ? 'border-[#f7dfa0]/70 bg-gradient-to-b from-[#f4d791] via-[#c79243] to-[#875c23] text-[#1c0f06]'
                            : 'border-[#9e743c]/55 bg-gradient-to-b from-[#c8a368] via-[#8f6834] to-[#5d401c] text-[#1d1007]',
                        )}
                      >
                        <span>{door.day}</span>
                      </span>

                      {!unlocked && (
                        <Lock size={11} className="text-[#b59261]/65" aria-hidden="true" />
                      )}
                      {unlocked && !isOpened && (
                        <span className="rounded-full bg-[#f5be62]/20 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-[#fbd68e] uppercase">
                          Ready
                        </span>
                      )}
                    </div>

                    {/* Center Hardware OR Opened Keepsake Charm */}
                    <div className="relative z-10 my-auto flex items-center justify-center py-0.5">
                      {showDoor1Charm ? (
                        <div className="flex items-center gap-2 rounded-full border border-[#eab45e]/45 bg-[#1b0e07]/75 px-2.5 py-1 shadow-[0_0_14px_rgba(245,176,66,0.28)]">
                          <span className="text-base leading-none">{DOOR_1_GIFT.charmEmoji}</span>
                          <span className="text-[10px] font-medium text-[#f5dfb6]">
                            {adventState.matchLit ? 'Candle Lit' : 'Unlatched'}
                          </span>
                          {isDoor1Favorited && (
                            <Heart size={10} className="fill-[#e67e5f] text-[#e67e5f]" />
                          )}
                        </div>
                      ) : (
                        <BrassHardwareSvg kind={door.hardware} />
                      )}
                    </div>

                    {/* Subtle drawer bottom lip */}
                    <div className="relative z-10 flex items-center justify-between text-[9px] text-[#c7aa7e]/75">
                      {door.day === 1 && unlocked ? (
                        <span className="truncate font-medium text-[#f2ce8a]">
                          {isOpened ? 'Tap to revisit Door 1' : 'Tap to unlatch Dec 1'}
                        </span>
                      ) : door.day === 24 ? (
                        <span className="truncate italic text-[#d5b88c]/75">Yule Eve</span>
                      ) : (
                        <span />
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Stone Mantel Sill + Silver Locket + Beeswax Candle + Cobblestone Hearth Bar */}
          <div
            className="mt-2.5 overflow-hidden rounded-2xl border border-[#8e673b]/55 p-3.5"
            style={{
              background:
                'linear-gradient(180deg, rgba(48, 39, 34, 0.94) 0%, rgba(30, 22, 18, 0.97) 48%, rgba(23, 12, 7, 0.99) 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,235,205,0.14), 0 8px 22px rgba(0,0,0,0.65)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              {/* Mantel Beeswax Candle */}
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-11 w-9 items-end justify-center rounded-xl border border-[#8c6639]/45 bg-[#1b100a] pb-1.5">
                  {adventState.matchLit && (
                    <motion.div
                      className="absolute -top-1.5 h-5 w-5 rounded-full"
                      animate={{ scale: [1, 1.18, 0.95, 1.12, 1], opacity: [0.85, 1, 0.8, 1, 0.85] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      style={{
                        background: 'radial-gradient(circle, #fff8cf 0%, #f6a12e 52%, rgba(246,161,46,0) 75%)',
                      }}
                    />
                  )}
                  <div className="relative flex flex-col items-center">
                    {adventState.matchLit ? (
                      <motion.span
                        className="mb-0.5 block h-3 w-2 rounded-full bg-gradient-to-t from-[#f28b1d] via-[#ffd875] to-[#fffbe0]"
                        animate={{ rotate: [-3, 3, -2, 2, -3], scaleY: [1, 1.12, 0.94, 1.08, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                      />
                    ) : (
                      <span className="mb-0.5 block h-1.5 w-[1.5px] bg-[#5c4534]" />
                    )}
                    <span className="block h-4.5 w-3 rounded-xs border border-[#966d32] bg-gradient-to-r from-[#f6e0a6] via-[#dfb76c] to-[#b8893f]" />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#f3dfc0]">
                    {adventState.matchLit
                      ? 'The Mantel Beeswax Taper Is Lit'
                      : 'Rough-Hewn Hearthstone Mantel'}
                  </p>
                  <p className="text-[11px] text-[#bfa786]">
                    {adventState.matchLit
                      ? 'Cobblestone Yule fire & silver locket keeping watch'
                      : 'Open Door 1 to strike the first December match'}
                  </p>
                </div>
              </div>

              {/* Crackling Fire Emblem */}
              <button
                type="button"
                onClick={() => {
                  haptic(35);
                  soundRef.current?.playMatchStrikeAndHearth(adventState.muted);
                  showWhisper('Cedar curl & dry oak crackling low on the hearthstone.');
                }}
                className="flex shrink-0 items-center gap-1 rounded-full border border-[#d98736]/45 bg-[#2e1508] px-2.5 py-1.5 text-[11px] font-medium text-[#f8c57c] active:scale-95"
                title="Warm hearth crackle"
              >
                <Flame size={13} className="text-[#f59732]" />
                <span>Hearth</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Locked-Door / Hearth Whisper Toast */}
      <AnimatePresence>
        {whisperToast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none fixed right-4 bottom-20 left-4 z-50 mx-auto max-w-sm rounded-2xl border border-[#c8964b]/55 bg-[#1d1009]/95 px-4 py-2.5 text-center text-xs font-medium text-[#f5e1be] shadow-[0_10px_28px_rgba(0,0,0,0.8)] backdrop-blur-md"
          >
            {whisperToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Door 1 Full Authored Gift Drawer Sheet */}
      <AnimatePresence>
        {activeDoor === 1 && (
          <motion.div
            key="door-1-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col bg-black/75 backdrop-blur-xs"
          >
            <audio
              ref={audioRef}
              src={DOOR_1_GIFT.audioUrl}
              preload="metadata"
              onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration || 0)}
              onEnded={() => setIsPlaying(false)}
              onPause={() => setIsPlaying(false)}
              onPlay={() => setIsPlaying(true)}
              onError={() => setAudioError('Could not load Door 1 audio file.')}
            />

            <motion.div
              initial={{ y: 36, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 28, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.26, ease: 'easeOut' }}
              className="relative mx-auto flex h-full w-full max-w-md flex-col overflow-hidden border-x border-[#9d7139]/45 bg-[#180d07]"
              style={{
                paddingTop: 'calc(var(--sat) + 0.5rem)',
                paddingBottom: 'var(--sab)',
              }}
            >
              {/* Door 1 Modal Header */}
              <div className="flex items-center justify-between gap-2 border-b border-[#8f6634]/35 bg-[#21120a]/95 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.18em] text-[#deb065] uppercase">
                    <span>Cubby No. 1</span>
                    <span>·</span>
                    <span>{DOOR_1_GIFT.subtitle}</span>
                  </div>
                  <h2 className="mt-0.5 truncate font-serif text-base font-semibold text-[#faecd2]">
                    {DOOR_1_GIFT.title}
                  </h2>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleDoor1Favorite}
                    className={cn(
                      'rounded-full border p-2 transition-colors active:scale-95',
                      isDoor1Favorited
                        ? 'border-[#e07a5f]/65 bg-[#e07a5f]/20 text-[#f2957b]'
                        : 'border-[#8f6634]/40 bg-[#2c180d] text-[#cbb089]',
                    )}
                    aria-label={isDoor1Favorited ? 'Unfavorite Door 1' : 'Keep Door 1 close'}
                    title="Favorite keepsake"
                  >
                    <Heart size={16} className={isDoor1Favorited ? 'fill-current' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDoor(null)}
                    className="rounded-full border border-[#8f6634]/40 bg-[#2c180d] p-2 text-[#dec49c] transition-colors hover:bg-[#3a2012] active:scale-95"
                    aria-label="Close Door 1"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Scrollable Door 1 Keepsake Contents */}
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 scrollbar-hide">
                {/* 1. Custom Audio Player ('Listen to Ash') */}
                <section
                  className="rounded-2xl border border-[#b98844]/50 p-4 shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
                  style={{
                    background:
                      'radial-gradient(circle at 20% 20%, rgba(110, 66, 32, 0.42), rgba(34, 19, 11, 0.96) 70%)',
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => void togglePlayAudio()}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#fae09e]/75 bg-gradient-to-br from-[#f4d58d] via-[#ca9342] to-[#875920] text-[#1c0f06] shadow-[0_4px_14px_rgba(235,168,68,0.38)] transition-transform active:scale-95"
                        aria-label={isPlaying ? 'Pause Ash voice recording' : 'Listen to Ash'}
                      >
                        {isPlaying ? <Pause size={20} className="fill-current" /> : <Play size={20} className="ml-0.5 fill-current" />}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-serif text-sm font-semibold text-[#fbf0d9]">
                            Listen to Ash
                          </span>
                          {isPlaying && (
                            <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                              {[0, 0.18, 0.32].map((d, idx) => (
                                <motion.span
                                  key={idx}
                                  className="w-0.5 rounded-full bg-[#f4be65]"
                                  animate={{ height: ['4px', '12px', '5px'] }}
                                  transition={{ duration: 0.75, delay: d, repeat: Infinity }}
                                />
                              ))}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#ccb189]">
                          Morning coffee voice note · permanent keepsake
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!audioRef.current) return;
                        audioRef.current.currentTime = 0;
                        setAudioCurrentTime(0);
                        void audioRef.current.play().catch(() => {});
                      }}
                      className="rounded-full p-2 text-[#c8ad84] hover:bg-white/5 active:scale-95"
                      title="Replay from start"
                      aria-label="Replay from start"
                    >
                      <RotateCcw size={15} />
                    </button>
                  </div>

                  {/* Scrubbable Brass Progress Bar */}
                  <div className="mt-3.5">
                    <div
                      onClick={seekAudio}
                      role="slider"
                      aria-label="Audio progress"
                      aria-valuemin={0}
                      aria-valuemax={Math.round(audioDuration || 100)}
                      aria-valuenow={Math.round(audioCurrentTime)}
                      tabIndex={0}
                      className="group relative h-2 w-full cursor-pointer overflow-hidden rounded-full bg-[#120904] ring-1 ring-[#8e6635]/40"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#c88a36] via-[#f0bc63] to-[#ffe5a3] transition-all duration-150"
                        style={{
                          width: audioDuration > 0 ? `${Math.min(100, (audioCurrentTime / audioDuration) * 100)}%` : '0%',
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#b99d76]">
                      <span>{formatAudioTime(audioCurrentTime)}</span>
                      <span>{audioDuration > 0 ? formatAudioTime(audioDuration) : '1:08'}</span>
                    </div>
                  </div>

                  {audioError && (
                    <p className="mt-2 text-xs text-[#f29f79]">{audioError}</p>
                  )}
                </section>

                {/* 2. Interactive Tactile Match-Strike Ritual */}
                <section
                  className="relative overflow-hidden rounded-2xl border border-[#c88d42]/50 p-4"
                  style={{
                    background: adventState.matchLit
                      ? 'radial-gradient(circle at 50% 0%, rgba(242, 152, 47, 0.25), rgba(33, 18, 10, 0.96) 72%)'
                      : 'linear-gradient(160deg, rgba(44, 25, 14, 0.95), rgba(25, 14, 8, 0.98))',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold tracking-[0.18em] text-[#e6b364] uppercase">
                        December 1st Hearth Ritual
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#dfd0b8]">
                        {adventState.matchLit
                          ? `Cubby #1 now holds your ${DOOR_1_GIFT.charmEmoji} ${DOOR_1_GIFT.charmName}, and the beeswax taper on the stone mantel is burning warm.`
                          : 'Strike sulfur against hearthstone to light the mantel beeswax candle and place your first December charm inside Cubby #1.'}
                      </p>
                    </div>
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {adventState.matchLit ? '🕯️' : '🔥'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleStrikeMatch}
                    className={cn(
                      'mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold tracking-wide transition-all active:scale-[0.985]',
                      adventState.matchLit
                        ? 'border-[#f4c675]/65 bg-gradient-to-r from-[#593314] via-[#78451b] to-[#593314] text-[#ffebc2] shadow-[0_0_20px_rgba(245,168,58,0.25)]'
                        : 'border-[#f6d68c]/80 bg-gradient-to-r from-[#d89c46] via-[#f1c471] to-[#c98a35] text-[#1c0f06] shadow-[0_4px_16px_rgba(235,164,59,0.35)]',
                    )}
                  >
                    <Flame size={15} className={cn(matchJustStruck && 'animate-bounce')} />
                    <span>
                      {adventState.matchLit ? DOOR_1_GIFT.ritualDoneLabel : DOOR_1_GIFT.ritualLabel}
                    </span>
                  </button>
                </section>

                {/* 3. Original Poem on Aged Deckle Parchment */}
                <section
                  className="relative rounded-2xl border border-[#c9b186]/65 px-5 py-5 text-[#2b1a0e] shadow-[0_10px_26px_rgba(0,0,0,0.55)]"
                  style={{
                    background:
                      'radial-gradient(circle at 18% 14%, #f7edd6 0%, #ead8b3 58%, #dcc396 100%)',
                    boxShadow:
                      'inset 0 0 28px rgba(138, 92, 38, 0.24), 0 8px 22px rgba(0, 0, 0, 0.5)',
                  }}
                >
                  <div className="flex items-center justify-between border-b border-[#8c673a]/30 pb-2.5">
                    <div>
                      <div className="text-[10px] font-bold tracking-[0.18em] text-[#78532a] uppercase">
                        Pressed Parchment · Day I
                      </div>
                      <h3 className="mt-0.5 font-serif text-base font-bold text-[#241409]">
                        {DOOR_1_GIFT.poemTitle}
                      </h3>
                    </div>
                    <span className="font-serif text-xs italic text-[#6e4c26]">— Ash</span>
                  </div>

                  <p className="mt-3.5 whitespace-pre-line font-serif text-[14px] leading-[1.72] text-[#2b180b]">
                    {DOOR_1_GIFT.poem}
                  </p>
                </section>

                {/* 4. 'What I Want With You First' Card */}
                <section
                  className="rounded-2xl border border-[#a97b3e]/50 p-4"
                  style={{
                    background:
                      'linear-gradient(155deg, rgba(52, 29, 17, 0.94), rgba(27, 15, 9, 0.98))',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Sparkles size={14} className="text-[#eab865]" />
                    <h3 className="font-serif text-sm font-semibold text-[#f7e5c4]">
                      {DOOR_1_GIFT.ashWantTitle}
                    </h3>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#e5d2b2]">
                    {DOOR_1_GIFT.ashWant}
                  </p>
                </section>

                {/* 5. 'Tug Ash's Locket (3x)' Interactive Whisper to Home */}
                <section className="rounded-2xl border border-[#967042]/45 bg-[#20120a]/90 p-4">
                  <button
                    type="button"
                    onClick={() => void handleTugLocket()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d8be98]/55 bg-gradient-to-r from-[#3a2419] via-[#523424] to-[#3a2419] px-4 py-3 text-xs font-semibold text-[#f7ead5] shadow-[0_4px_14px_rgba(0,0,0,0.45)] transition-transform active:scale-[0.985]"
                  >
                    <span>🩶</span>
                    <span>Tug Ash’s Locket (3x)</span>
                  </button>
                  <p className="mt-2 text-center text-[11px] text-[#bca382]">
                    Sends <span className="italic text-[#dec6a3]">“[tugs your locket three times from the Yule Cabinet 🕯️🦊]”</span> straight into Home
                  </p>

                  {locketFeedback && (
                    <div className="mt-2.5 flex flex-col items-center gap-1.5 rounded-xl border border-[#c9964c]/35 bg-[#160b06] px-3 py-2 text-center">
                      <p className="text-xs font-medium text-[#f4d499]">{locketFeedback}</p>
                      {onOpenHome && (
                        <button
                          type="button"
                          onClick={() => {
                            switchThread(HOME_THREAD_ID);
                            onOpenHome();
                          }}
                          className="text-[11px] font-semibold text-[#eab563] underline underline-offset-2"
                        >
                          Step into Home →
                        </button>
                      )}
                    </div>
                  )}
                </section>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
