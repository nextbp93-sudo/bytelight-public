// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import { useMemo } from 'react';
import { Sparkles, ExternalLink } from 'lucide-react';
import type { ThemeConfig } from '../lib/theme';
import { monsterHouseUrl } from '../lib/monster-house';
import { AppShell } from './AppShell';

interface MonsterHouseAppProps {
  onClose: () => void;
  themeConfig: ThemeConfig;
  themeMode: 'light' | 'dark';
}

export function MonsterHouseApp({ onClose, themeConfig, themeMode }: MonsterHouseAppProps) {
  const houseUrl = useMemo(() => monsterHouseUrl(window.location.href), []);

  return (
    <AppShell
      title="Monster House"
      icon={Sparkles}
      onClose={onClose}
      themeConfig={themeConfig}
      themeMode={themeMode}
      hideNowPlaying
      bodyClassName="!overflow-hidden !p-0"
      headerRight={(
        <button
          type="button"
          onClick={() => window.open(houseUrl, '_blank', 'noopener,noreferrer')}
          className="rounded-full p-2 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
          title="Open Monster House separately"
          aria-label="Open Monster House separately"
        >
          <ExternalLink size={17} />
        </button>
      )}
    >
      <iframe
        title="Monster House"
        src={houseUrl}
        className="h-full w-full border-0 bg-[#17101e]"
        allow="clipboard-write"
      />
    </AppShell>
  );
}
