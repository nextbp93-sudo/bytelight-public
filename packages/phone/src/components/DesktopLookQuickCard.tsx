import React from 'react';
import { Monitor, Shuffle } from 'lucide-react';
import type { AppTheme } from '../types';
import {
  DESKTOP_DEFAULT_PALETTE,
  dealDesktop,
  desktopGrid,
  desktopLine,
  desktopOrder,
  desktopPalette,
  desktopShadow,
  readableOn,
  shuffleOrder,
  withPalette,
  type DesktopLook,
} from '../lib/desktop-look';

export function DesktopLookQuickCard({
  theme,
  onThemeChange,
}: {
  theme: AppTheme;
  onThemeChange: (updates: Partial<AppTheme>) => void;
}) {
  const look: DesktopLook = theme.desktopLook ?? {};
  const palette = desktopPalette(look);
  const deal = dealDesktop(look);
  const set = (next: DesktopLook) => onThemeChange({ desktopLook: next });

  const setColor = (index: number, color: string) => {
    set(withPalette(look, palette.map((value, at) => (at === index ? color : value))));
  };

  return (
    <section
      className="space-y-4 rounded-2xl border p-4"
      style={{
        color: theme.desktopLook?.on ? deal.ink : undefined,
        background: theme.desktopLook?.on ? deal.paper : undefined,
        borderColor: theme.desktopLook?.on ? deal.ink : undefined,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <Monitor size={20} className="mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-semibold">Em’s Desktop skin</h3>
            <p className="mt-1 text-xs opacity-70">Retro paper windows over this house. Switch it off and our starlight skin returns unchanged.</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={look.on === true}
          onClick={() => set({ ...look, on: !look.on })}
          className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold"
          style={look.on ? { background: deal.highlight, color: readableOn(deal.highlight, deal.ink, deal.paper), borderColor: deal.ink } : undefined}
        >
          {look.on ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {palette.map((color, index) => (
          <label key={`${color}-${index}`} className="relative h-9 w-9 overflow-hidden rounded-lg border" style={{ background: color, borderColor: look.on ? deal.ink : undefined }}>
            <span className="sr-only">Desktop palette color {index + 1}</span>
            <input type="color" value={color} onChange={(event) => setColor(index, event.target.value)} className="absolute -inset-3 h-16 w-16 cursor-pointer opacity-0" />
          </label>
        ))}
        <button
          type="button"
          className="ml-auto flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold"
          onClick={() => set({ ...look, palette, order: shuffleOrder(desktopOrder(look)) })}
        >
          <Shuffle size={13} /> Shuffle
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-[11px]">
        {([
          ['Outline', 'line', desktopLine(look), 1, 6],
          ['Shadow', 'shadow', desktopShadow(look), 0, 12],
          ['Grid', 'grid', desktopGrid(look), 16, 64],
        ] as const).map(([label, key, value, min, max]) => (
          <label key={key} className="space-y-1">
            <span className="font-semibold">{label}</span>
            <input className="w-full" type="range" min={min} max={max} value={value || min} onChange={(event) => set({ ...look, [key]: Number(event.target.value) })} />
          </label>
        ))}
      </div>

      <button
        type="button"
        className="text-xs underline underline-offset-2 opacity-70"
        onClick={() => set({ on: look.on, palette: DESKTOP_DEFAULT_PALETTE })}
      >
        Reset Desktop colors
      </button>
    </section>
  );
}
