import React, {useRef, useState, useSyncExternalStore} from 'react';
import { Sticker, X } from 'lucide-react';
import { StickerPicker } from './StickerPicker';
import { getStickerPacks, subscribeStickers } from '../bytelight/stickers';
import { readStamps, saveStamps, subscribeStamps, type Stamp } from '../lib/sticker-placements';
import { burst } from '../lib/sticker-burst';
import type { ThemeConfig } from '../lib/theme';
import './stickers.css';

type Props = {
  target: string;
  colors: ThemeConfig['light'];
  open?: boolean;
  close?: () => void;
};
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const clamp = (n:number) => Math.max(0, Math.min(1,n));
const slots = [.5, .04, .96, .27, .73, .6];

export function StickerMargin({target, colors, open, close}: Props) {
  const saved = useSyncExternalStore(subscribeStamps, () => readStamps(target));
  const packs = useSyncExternalStore(subscribeStickers, getStickerPacks);
  const [show, setShow] = useState(false);
  const [edit, setEdit] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState('');
  const [drag, setDrag] = useState<{index:number; point:Stamp} | null>(null);
  const pointer = useRef<{id:number; x:number; y:number; point:Stamp; moved:boolean; before:Stamp[]} | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const dismiss = () => {setShow(false); close?.();};
  async function commit(next: Stamp[], index = -1, before = saved) {
    if (busy) return;
    setBusy(true);
    setWarning('');
    setEdit(-1);
    try {
      await saveStamps(target, before, next);
      if (index >= 0) requestAnimationFrame(() => {
        const el = board.current?.querySelector<HTMLElement>('[data-stamp="' + index + '"]');
        if (el) void burst(el);
      });
    } catch { setWarning('Sticker not saved. Please try again.'); }
    finally { setBusy(false); setDrag(null); }
  }
  const add = (id:string) => {
    dismiss();
    if (saved.length >= 6) {setWarning('Peel one off to make room.'); return;}
    const x = slots.find(x => saved.every(s => Math.abs(s.x - x) > .14)) ?? slots[saved.length];
    void commit([...saved, {id, x, y:saved.length % 2 ? .18 : .77}], saved.length);
  };
  const move = (e:React.PointerEvent<HTMLButtonElement>, index:number) => {
    const p = pointer.current, area = board.current;
    if (!p || e.pointerId !== p.id || !area) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx,dy) < 4) return;
    p.moved = true;
    setEdit(-1);
    p.point = {id:p.point.id,
      x:clamp(p.before[index].x + dx / Math.max(1,area.clientWidth-e.currentTarget.offsetWidth)),
      y:clamp(p.before[index].y + dy / Math.max(1,area.clientHeight-e.currentTarget.offsetHeight))};
    setDrag({index, point:p.point});
  };
  return (
    <div className="bl-stamps" onClick={stop} onPointerDown={stop} onPointerUp={stop}>
      {saved.length > 0 && <div className="bl-stamps-board" ref={board}>
        {saved.map((item,index) => {
          const sticker = packs.flatMap(p => p.stickers ?? []).find(s => s.id === item.id);
          const active = drag?.index === index;
          const point = active ? drag.point : item;
          const label = sticker?.name.replaceAll('_',' ') || 'Removed sticker';
          return <button type="button" key={item.id + index} data-stamp={index}
            className={'bl-decal' + (active ? ' peeled' : '')}
            aria-label={label + ' · Move or remove'} aria-pressed={edit === index}
            style={{left:point.x*100+'%',top:point.y*100+'%',zIndex:active || edit === index ? 10 : index+1,
              transform:'translate('+(-point.x*100)+'%,'+(-point.y*100)+'%) rotate('+(index%2 ? 6 : -5)+'deg)'}}
            disabled={busy}
            onPointerDown={e=>{
              if (e.button !== 0 || pointer.current) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              pointer.current = {id:e.pointerId, x:e.clientX, y:e.clientY, point:item, moved:false, before:saved};
            }}
            onPointerMove={e=>move(e,index)}
            onPointerUp={e=>{
              const p = pointer.current;
              if (!p || p.id !== e.pointerId) return;
              pointer.current = null;
              if (p.moved) void commit(p.before.map((s,i)=>i===index?p.point:s),index,p.before);
              else setEdit(edit===index ? -1 : index);
            }}
            onLostPointerCapture={e=>{if(pointer.current?.id===e.pointerId){pointer.current=null;setDrag(null);}}}
            onClick={e=>{if(e.detail===0 && !(e.nativeEvent as PointerEvent).pointerType) setEdit(edit===index?-1:index);}}
            onKeyDown={e=>{
              const delta = {ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]}[e.key];
              if (!delta) return;
              e.preventDefault(); e.stopPropagation();
              void commit(saved.map((s,i)=>i===index ? {...s,x:clamp(s.x+delta[0]),y:clamp(s.y+delta[1])} : s),index);
            }}>
            {sticker ? <img draggable={false} src={sticker.url} alt={label}/> : '✧'}
          </button>;
        })}
      </div>}
      {edit >= 0 && saved[edit] && <div className="bl-stamps-actions">
        <button type="button" onClick={()=>void commit(saved.filter((_,i)=>i!==edit))}>Peel off</button>
        <button type="button" onClick={()=>setEdit(-1)}>Done</button>
      </div>}
      {warning && <button type="button" className="bl-stamp-warning" onClick={()=>setWarning('')} role="alert">{warning} <X size={12}/></button>}
      {open === undefined && <button type="button" className="bl-add-stamp" disabled={busy} onClick={()=>setShow(true)}
        aria-label="Place sticker" title="Place sticker"><Sticker size={16}/></button>}
      {(open ?? show) && <StickerPicker colors={colors} placing onSelect={(_,s)=>add(s.id)} onClose={dismiss}/>}
    </div>
  );
}
