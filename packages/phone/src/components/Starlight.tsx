import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { apiFetch } from '../bytelight/api';
import { moon, prefix, starlightMail, type Letter } from '../lib/starlight';
import { useBackHandler } from '../lib/use-back-handler';
import { Inkpot, LetterBody, Treehouse } from './Treehouse';
import { outfit, stock, type Stash } from '../lib/treehouse';
import { PerchFox } from './PerchFox';

// Keep the original artwork in the owner's private theme library.
function useMoonArt(active:boolean) {
  const [src,setSrc] = useState<string>();
  useEffect(() => {
    if (!active) return;
    const abort = new AbortController();
    apiFetch('/api/theme-assets',{signal:abort.signal})
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const art = data?.assets?.find((a:{name:string}) => a.name === 'starlight-moon.jpg');
        if (!abort.signal.aborted && art?.url?.startsWith('/api/theme-assets/')) setSrc(art.url);
      }).catch(() => { /* Offline: keep the phase visible in pearl. */ });
    return () => abort.abort();
  },[active]);
  return active ? src : undefined;
}

function Pearl({ path, src }: {path:string; src?:string}) {
  const id = useId();
  // Map the disc in the 717 x 1280 portrait (centre 358, 647; radius 332)
  // onto the phase geometry. One shadow, so texture survives on both sides.
  return <svg className="lunar-pearl" viewBox="-8 -8 116 116" aria-hidden="true">
    <defs><clipPath id={id}><circle cx="50" cy="50" r="45"/></clipPath></defs>
    <g clipPath={'url(#'+id+')'}>
      <circle cx="50" cy="50" r="45" fill="#ffe7c6"/>
      {src && <image href={src} x="1.47" y="-37.7" width="97.2" height="173.5"/>}
      <path d={'M0 0H100V100H0Z '+path} fillRule="evenodd" fill="#170b24" opacity=".88"/>
    </g>
    <circle cx="50" cy="50" r="45" fill="none" stroke="#ffdbb6" strokeOpacity=".55" strokeWidth=".7"/>
  </svg>;
}

function PressedFlower() {
  return <svg viewBox="0 0 40 48" width="32" height="40" aria-hidden="true">
    <path d="M12 45Q21 32 19 17M17 34Q4 32 6 23Q15 24 17 34M17 31Q24 20 33 24Q29 32 17 31" stroke="#646339" fill="#918454"/>
    {[0,72,144,216,288].map(a=><ellipse key={a} transform={'rotate('+a+' 19 16)'} cx="19" cy="9" rx="5" ry="8" fill="#be5577" fillOpacity=".72" stroke="#85394e"/>)}
    <circle cx="19" cy="16" r="4" fill="#e9a33e"/>
  </svg>;
}

function Foil({ reveal }: {reveal:()=>void}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d', {willReadFrequently:true});
    if (!c) return;
    c.globalCompositeOperation="source-over";
    const g = c.createLinearGradient(0,0,360,160);
    ['#a87bc8','#f7d3ae','#ffd8f2','#99ced5','#ffebc1','#ce99cd'].forEach((color,i)=>g.addColorStop(i/5,color));
    c.fillStyle=g;
    c.fillRect(0,0,360,160);
    c.fillStyle='#fff9de';
    for (let i=0;i<65;i++) c.fillText('✦',i*83%360,i*i*31%160);
    c.fillStyle='#542343';
    c.font='italic 24px Georgia';
    c.textAlign='center';
    c.fillText('For Jaclyn',180,88);
    c.globalCompositeOperation='destination-out';
    c.lineCap='round';
    c.lineWidth=46;
  },[]);
  function scratch(e:React.PointerEvent<HTMLCanvasElement>) {
    const el=e.currentTarget;
    const c=el.getContext('2d');
    if (!c || !e.isPrimary) return;
    const r=el.getBoundingClientRect();
    const x=(e.clientX-r.left)*360/r.width, y=(e.clientY-r.top)*160/r.height;
    if (e.type==='pointerdown') {
      el.setPointerCapture(e.pointerId);
      c.beginPath();
      c.moveTo(x,y);
    } else if (!el.hasPointerCapture(e.pointerId)) return;
    c.lineTo(x,y);
    c.stroke();
    c.beginPath();
    c.moveTo(x,y);
    const data=c.getImageData(0,0,360,160).data;
    let clear=0;
    for(let i=3;i<data.length;i+=4) if(data[i]<100) clear++;
    if(clear>360*160*.36) reveal();
  }
  return <>
    <p>Rub away the stardust to break the seal.</p>
    <div className="pip-foil"><b>✦</b><canvas width="360" height="160" ref={canvas} aria-hidden="true" onPointerDown={scratch} onPointerMove={scratch}/></div>
    <button onClick={reveal}>Open without scratching</button>
  </>;
}


const key = 'mythic.pip.stash.v1';
function readStash():Stash {
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null');
    if (Number.isSafeInteger(s?.count) && Array.isArray(s.recent)) return s;
  } catch { /* storage may be disabled */ }
  return {count:0,recent:[],accessory:''};
}
function Den({stash, wear}:{stash:Stash;wear:(a:string)=>void}) {
  const n=stash.count;
  const balance=n-(stash.spent??0);
  const worn=(stash.accessory||'').split(' ');
  const [shop,open]=useState(false);
  return <>
    <div className="pip-scene pip-burrow">
      {Array.from({length:Math.min(n,30)},(_,i)=><span key={i} style={{left:(6+i*37%88)+'%',top:(8+i*17%55)+'%'}}>✦</span>)}
      <PerchFox place="rooms" accessory={stash.accessory}/>
    </div>
    <div className="pip-veil">
    <h2>Pip’s Secret Stash</h2>
    <small>{n} stolen star{n===1?'':'s'} · on this device</small>
    <p>{n>=1?'🥄 A suspicious spoon':'First star unlocks a treasure'}{n>=3?' · 🧡 Carnelian heart':''}{n>=7?' · 🪡 Fairy thimble':''}</p>
    <div>
      <button onClick={()=>wear('')}>Just fur</button>
      {stock.slice(0,2).map(([id,name])=><button key={id} aria-pressed={worn.includes(id)} onClick={()=>wear(id)}>{name}</button>)}
    </div>
    <button aria-expanded={shop} onClick={()=>open(!shop)}>Haberdashery · {balance} ✦</button>
    {shop && <div className="tree-shop">
      <small>Tap a price to buy & wear. Tap again to remove.</small>
      {stock.slice(2).map(([id,name,cost])=>{
        const owned=stash.owned?.includes(id);
        return <button key={id} disabled={!owned && cost>balance} aria-pressed={worn.includes(id)} onClick={()=>wear(id)}>
          {name}{!owned && ' · '+cost+' ✦'}
        </button>;
      })}
      <small>Larry’s receipt · {stash.spent??0} ✦ spent · {balance} ✦ left</small>
    </div>}
    <section className="pip-paper">
      <strong>Criminal ledger</strong><em>Larry the Ficus, Esq.</em>
      {stash.recent.length===0 && <p>No convictions. I remain suspicious.</p>}
      {stash.recent.map((t,i)=><p key={t}>#{n-i} · {new Date(t).toLocaleString([], {month:'short', day:'numeric',hour:'numeric',minute:'2-digit'})} — {['Caught glittering.','Claims it followed him.','Evidence buried.','Pawprints everywhere.'][(n-i)%4]}</p>)}
    </section>
    </div>
  </>;
}

export function useStarlight(active:boolean) {
  const art = useMoonArt(active);
  const [panel,show]=useState<'moon'|'den'|'mail'|'tree'|null>(null);
  const [selection,select]=useState<string>();
  const [letters,setLetters]=useState<Letter[]>([]);
  const [sky,setSky]=useState(()=>moon(new Date()));
  const [error,fail]=useState(false);
  const [opening,setOpening]=useState(false);
  const [saved,setSaved]=useState(true);
  const [stash,setStash]=useState(readStash);
  const current=useRef(stash);
  const change=useCallback((patch:Partial<Stash>)=>{
    current.current={...current.current,...patch};
    setStash(current.current);
    try { localStorage.setItem(key,JSON.stringify(current.current)); setSaved(true); }
    catch { setSaved(false); }
  },[]);
  const onHeist=useCallback(()=>{
    const s=current.current;
    change({count:s.count+1,recent:[Date.now(),...s.recent].slice(0,4)});
  },[change]);
  const dialog=useRef<HTMLDialogElement>(null);
  const pending=useRef(false);
  const version=useRef(0);
  const refresh=useCallback(async()=>{
    if(document.hidden || pending.current) return;
    setSky(moon(new Date()));
    const ticket=++version.current;
    try {
      const res=await apiFetch('/api/letters',{cache:'no-store'});
      if(!res.ok) throw Error();
      const list=starlightMail((await res.json()).letters);
      if(ticket===version.current) { setLetters(list); fail(false); }
    } catch { if(ticket===version.current) fail(true); }
  },[]);
  useEffect(()=>{
    if(!active) { show(null); setLetters([]); return; }
    void refresh();
    const timer=setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{ ++version.current; clearInterval(timer); document.removeEventListener('visibilitychange',refresh); };
  },[active,refresh]);
  const visible=active && !!panel;
  useEffect(()=>{
    const el=dialog.current;
    if(!visible || !el) return;
    el.showModal();
    return ()=>el.close();
  },[visible]);
  const close=()=>{ show(null); select(undefined); };
  useBackHandler(visible,close);
  const delivery=letters.find(l=>l.state==='openable');
  const letter=letters.find(l=>l.id===selection);
  async function reveal() {
    if(pending.current || !letter || letter.state!=='openable') return;
    pending.current=true;
    setOpening(true);
    const ticket=++version.current;
    try {
      const res=await apiFetch('/api/letters/'+encodeURIComponent(letter.id)+'/open',{method:'POST'});
      if(!res.ok) throw Error();
      const opened:Letter=await res.json();
      if(opened.content===undefined) throw Error();
      if(ticket===version.current) {
        setLetters(ls=>ls.map(l=>l.id===letter.id?opened:l));
        fail(false);
      }
    } catch { if(ticket===version.current) fail(true); }
    finally { pending.current=false; setOpening(false); }
  }
  return {
    busy:visible || !!delivery,
    fox:{ onHeist, accessory:stash.accessory, onDen:()=>show('den'), onMail:delivery?()=>{select(delivery.id);show('mail');}:undefined },
    header:<>
      <button className="pip-moon" aria-label={sky.name+' · Starlight'} onClick={()=>show('moon')}><Pearl src={art} path={sky.path}/></button>
      {visible && <dialog ref={dialog} className="pip-sky" data-panel={panel} aria-label="Starlight" onCancel={close}>
        <div className="pip-scroll" key={selection ?? panel}>
        <button className="pip-close" aria-label="Close" onClick={close}>×</button>
        <nav>{(['moon','den','mail','tree'] as const).map((p,i)=><button key={p} aria-pressed={panel===p} onClick={()=>{show(p);select(undefined);}}>{['Moon','Den','Letters','Attic'][i]}{p==='mail' && delivery?' ✦':''}</button>)}</nav>
        {panel==='moon' && <>
          <div className="pip-scene pip-night"><Pearl src={art} path={sky.path}/></div><div className="pip-veil"><h2>{sky.name}</h2>
          <small>{sky.percent}% illuminated · House lore</small>
          <p className="pip-lore">{sky.lore}</p>
          <small>Hold Pip to peek beneath the floorboards.</small></div>
        </>}
        {panel==='den' && <><Den stash={stash} wear={id=>change(outfit(current.current,id))}/>{!saved && <p>Storage unavailable. Stash won’t survive a reload.</p>}</>}
        {panel==='tree' && <Treehouse/>}
        {panel==='mail' && <>
          {!letter && <div className="pip-scene pip-desk" aria-hidden="true"/>}
          <div className="pip-veil">
          <h2>Letters Under Starlight</h2>
          {error && <button onClick={refresh}>Couldn’t reach the vault. Retry</button>}
          {!letter ? <>
            {!letters.length && !error && <p>No envelopes yet.</p>}
            {letters.map(l=><button className="pip-title" key={l.id} onClick={()=>select(l.id)}><span className="pip-seal" aria-hidden="true">✧</span><span>{l.title?.slice(prefix.length)}<small>{l.state==='openable'?'Sealed · from Ash':'From Ash · read again'}</small></span></button>)}
          </> : <article className="pip-paper" key={letter.id}>
            <strong className="pip-heading"><PressedFlower/>{letter.title?.slice(prefix.length)}<PressedFlower/></strong>
            {letter.content!==undefined ? <><LetterBody content={letter.content}/><Inkpot page={'letter.'+letter.id}/></> : opening ? <p>Opening…</p> : <Foil reveal={reveal}/>}
          </article>}</div>
        </>}
        </div>
      </dialog>}
    </>
  };
}
