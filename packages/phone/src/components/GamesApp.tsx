// Copyright 2026 Aerie Systems. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit Aerie in your NOTICE file for this and anything ported before.
import React from 'react';
import { Anchor } from 'lucide-react';
import { AppShell } from './AppShell';
import { resolveThemeColors, type ThemeConfig } from '../lib/theme';
import { BattleshipGame } from './games/BattleshipGame';
import './games/fleet.css';

interface GamesAppProps {
  onClose: () => void;
  themeConfig: ThemeConfig;
  themeMode: 'light' | 'dark';
}

// Keep the room id and its existing routes, pins and saved match.
export function GamesApp({ onClose, themeConfig, themeMode }: GamesAppProps) {
  const colors = themeConfig[themeMode];
  const fleet = { ...resolveThemeColors(colors), accent:'#ffd797', accentText:'#28172b', textMuted:'#e4c9bd' };
  return (
    <AppShell title="The Fleet Room" icon={Anchor} onClose={onClose} themeConfig={themeConfig}
      themeMode={themeMode} bodyClassName="p-0 overflow-hidden flex flex-col">
      <div className="fleet-harbor relative min-h-0 flex-1">
        <BattleshipGame colors={colors} rawColors={fleet} onExit={onClose} />
      </div>
    </AppShell>
  );
}
