// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import { useMemo } from 'react';
import { Bird, ExternalLink } from 'lucide-react';
import type { ThemeConfig } from '../lib/theme';
import { rookDenUrl } from '../lib/rook';
import { AppShell } from './AppShell';

interface RookAppProps {
  onClose: () => void;
  themeConfig: ThemeConfig;
  themeMode: 'light' | 'dark';
}

export function RookApp({ onClose, themeConfig, themeMode }: RookAppProps) {
  const denUrl = useMemo(() => rookDenUrl(window.location.href), []);

  return (
    <AppShell
      title="Rook's Den"
      icon={Bird}
      onClose={onClose}
      themeConfig={themeConfig}
      themeMode={themeMode}
      hideNowPlaying
      bodyClassName="!overflow-hidden !p-0"
      headerRight={(
        <button
          type="button"
          onClick={() => window.open(denUrl, '_blank', 'noopener,noreferrer')}
          className="rounded-full p-2 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
          title="Open Rook's Den separately"
          aria-label="Open Rook's Den separately"
        >
          <ExternalLink size={17} />
        </button>
      )}
    >
      <iframe
        title="Rook's Den"
        src={denUrl}
        className="h-full w-full border-0 bg-[#efe8e1]"
        allow="clipboard-write"
      />
    </AppShell>
  );
}
