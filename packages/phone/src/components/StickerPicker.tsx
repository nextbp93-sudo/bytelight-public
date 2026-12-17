// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { currentReward, burst } from '../lib/sticker-burst';
import { useBackHandler } from '../lib/use-back-handler';
import './stickers.css';
import {
  loadStickers,
  getStickerPacks,
  type BackendSticker,
  type BackendStickerPack as BackendPack,
} from '../bytelight';
import type { ThemeConfig } from '../lib/theme';

interface StickerPickerProps {
  placing?: boolean;
  onSelect: (insertText: string, sticker: BackendSticker, pack: BackendPack) => void;
  onClose: () => void;
  themeConfig?: ThemeConfig;
  themeMode?: 'light' | 'dark';
  /** The colors straight, for a room that holds only those (the game and story tables). */
  colors?: ThemeConfig['light'];
}

export function StickerPicker({ onSelect, onClose, placing }: StickerPickerProps) {
  const initial = getStickerPacks();
  const [packs, setPacks] = useState<BackendPack[]>(initial);
  const [loading, setLoading] = useState(initial.length === 0);
  const [activePackId, setActivePackId] = useState<string | null>(null);

  // Show what is cached instantly, then go and look again every time the tray opens.
  // The cache is primed exactly once when the app connects, so the old early return
  // meant a non-empty cache could NEVER be refreshed: a sticker uploaded in Packs did
  // not appear until the whole app was closed and reopened. A forced load also rebuilds
  // the ref index, so inline ::pack_sticker:: refs resolve for new ones too.
  useEffect(() => {
    if (initial.length === 0) setLoading(true);
    loadStickers(true).then((data) => {
      setPacks(data);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (packs.length > 0 && !packs.some(p => p.id === activePackId)) setActivePackId(packs[0].id);
  }, [packs, activePackId]);

  const activePack = useMemo(() => packs.find((p) => p.id === activePackId) || null, [packs, activePackId]);

  const handlePick = (sticker: BackendSticker, pack: BackendPack) => {
    const insertText = `:${pack.name}_${sticker.name}:`;
    onSelect(insertText, sticker, pack);
  };

  const [reward, setReward] = useState(currentReward);
  useBackHandler(true, onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if(e.key==='Escape') onClose(); };
    document.addEventListener('keydown',key);
    return () => document.removeEventListener('keydown',key);
  },[onClose]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}>
      <div className="bl-book-scrim" onClick={onClose}/>
      <motion.section className="bl-book" role="dialog" aria-modal="true" aria-label="Sticker book"
        initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} transition={{duration:.22}}>
        <header>
          <h3>✧ {placing ? 'Place a sticker' : 'Sticker book'}</h3>
          <button type="button" aria-label="Close sticker book" onClick={onClose}><X size={20}/></button>
        </header>
        <nav aria-label="Sticker packs">
          {packs.map(pack=><button key={pack.id} type="button" aria-pressed={pack.id===activePack?.id}
            onClick={()=>setActivePackId(pack.id)}>{pack.name}</button>)}
        </nav>
        <div className="bl-book-grid" key={activePackId}>
          {loading ? <p>Opening the book…</p> : !activePack?.stickers?.length ?
            <p>{packs.length ? 'This pack is empty.' : 'Add stickers in Packs.'}</p> :
            activePack.stickers.map(s=><button key={s.id} type="button" title={':' + activePack.name + '_' + s.name + ':'}
              onClick={e=>{if(!placing) void burst(e.currentTarget); handlePick(s,activePack);}}>
              <img src={s.url} alt="" draggable={false} referrerPolicy="no-referrer"/>
              <span>{s.name.replaceAll('_',' ')}</span>
            </button>)}
        </div>
        <footer>
          <span>On release</span>
          {(['hearts','stars','both'] as const).map(mode=><button type="button" key={mode}
            aria-pressed={mode===reward} onClick={e=>{
              setReward(mode);
              try { localStorage.setItem('phone.sticker.reward',mode); } catch {}
              void burst(e.currentTarget);
            }}>{mode[0].toUpperCase()+mode.slice(1)}</button>)}
        </footer>
      </motion.section>
    </div>,document.body
  );
}
