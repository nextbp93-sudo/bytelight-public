// Our Look, phase 3 (2026-12-14): each space's buttons and highlights take
// their accent from the wallpaper behind them, unless she chose her own
// color. A picture is read once in a tiny canvas; the most vivid hue wins,
// lifted so it always reads as a glow against dark glass.
import { useEffect, useState } from 'react';
import type { AppTheme } from '../types';

export const CLASSIC_GOLD = '#e6c15a';
const seen = new Map<string, string | null>();

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

/** The most vivid hue in a pixel buffer, as a glow-ready hex. Null for a grey picture. */
export function accentFromPixels(data: ArrayLike<number>): string | null {
  const buckets = new Array(24).fill(0).map(() => ({ weight: 0, h: 0, s: 0 }));
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.2 || l < 0.12 || l > 0.92) continue;
    const w = s * (1 - Math.abs(l - 0.55));
    const b = buckets[Math.floor(h / 15) % 24];
    b.weight += w; b.h += h * w; b.s += s * w;
  }
  const best = buckets.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (best.weight < 0.5) return null;
  const hue = best.h / best.weight;
  const sat = Math.min(0.85, Math.max(0.5, best.s / best.weight));
  return hslToHex(hue, sat, 0.68);
}

export function readWallpaperAccent(url: string): Promise<string | null> {
  if (seen.has(url)) return Promise.resolve(seen.get(url) ?? null);
  if (typeof Image === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const picture = new Image();
    picture.decoding = 'async';
    picture.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 32; canvas.height = 32;
        const pen = canvas.getContext('2d', { willReadFrequently: true });
        if (!pen) return resolve(null);
        pen.drawImage(picture, 0, 0, 32, 32);
        const accent = accentFromPixels(pen.getImageData(0, 0, 32, 32).data);
        seen.set(url, accent);
        resolve(accent);
      } catch { resolve(null); }
    };
    picture.onerror = () => { seen.set(url, null); resolve(null); };
    picture.src = url;
  });
}

export type LookSpace = 'messages' | 'rooms' | 'lock';

/** The still picture each space is showing (a moving wallpaper reads its first frame). */
export function spaceWallpaper(theme: AppTheme, space: LookSpace): string | undefined {
  const messages = (theme.movingWallpaper && theme.movingPoster)
    || (theme.slideshowEnabled && theme.wallpapers?.[0]) || theme.wallpaper || undefined;
  if (space === 'rooms') return (theme.roomsMovingWallpaper && theme.roomsMovingPoster) || theme.roomsWallpaper || messages;
  if (space === 'lock') return (theme.lockMovingWallpaper && theme.lockMovingPoster) || theme.lockScreenWallpaper || messages;
  return messages;
}

/** Her theme with the accent the house should wear right now. "mine" leaves her own pick alone. */
export function withLookAccent<T extends Pick<AppTheme, 'lookAccent' | 'accentOverride' | 'accentPalette'>>(theme: T, auto: string | null): T {
  if (theme.lookAccent === 'mine') return theme;
  return { ...theme, accentOverride: auto ?? CLASSIC_GOLD, accentPalette: null };
}

export function useWallpaperAccent(url: string | undefined): string | null {
  const [accent, setAccent] = useState<string | null>(() => (url && seen.get(url)) || null);
  useEffect(() => {
    if (!url) { setAccent(null); return; }
    let gone = false;
    void readWallpaperAccent(url).then((a) => { if (!gone) setAccent(a); });
    return () => { gone = true; };
  }, [url]);
  return accent;
}
