import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../bytelight/api';
import { guideTitle, pages, parseTune } from '../lib/treehouse';

function useKeepsake<T>(key:string, initial:T) {
  const [value,set]=useState<T>(()=>{
    try { return JSON.parse(localStorage.getItem(key)??'null')??initial; }
    catch { return initial; }
  });
  const [failed,fail]=useState(false);
  function save(next:T) {
    set(next);
    try { localStorage.setItem(key,JSON.stringify(next)); fail(false); }
    catch { fail(true); }
  }
  return [value,save,failed] as const;
}

const pitches='CDEFGABc';
const hz=[523,587,659,698,784,880,988,1047];
const blank='----------------';
function useClockwork() {
  const audio=useRef<AudioContext|null>(null);
  const frame=useRef(0);
  const [beat,tick]=useState(-1);
  const [error,fail]=useState(false);
  function stop(){
    cancelAnimationFrame(frame.current);
    if(audio.current) void audio.current.close();
    audio.current=null;
  }
  useEffect(()=>stop,[]);
  async function wind(score:string) {
    stop();
    tick(-1);
    if(beat>=0) return;
    try {
      fail(false);
      const ctx=audio.current=new AudioContext();
      await ctx.resume();
      if(ctx!==audio.current) return;
      const start=ctx.currentTime+.04;
      Array.from(score).forEach((note,i)=>{
        const pitch=hz[pitches.indexOf(note)];
        if(!pitch) return;
        const at=start+i*.32;
        for(const ratio of [1,2.01,4.16]) {
          const tine=ctx.createOscillator(), gain=ctx.createGain();
          tine.frequency.value=pitch*ratio;
          gain.gain.setValueAtTime(0,at);
          gain.gain.linearRampToValueAtTime(.16/(ratio*ratio),at+.008);
          gain.gain.exponentialRampToValueAtTime(.0001,at+1.35/ratio);
          tine.connect(gain).connect(ctx.destination);
          tine.start(at); tine.stop(at+1.4);
        }
      });
      function step(){
        if(ctx!==audio.current) return;
        const t=ctx.currentTime-start;
        if(t>6.25){ stop(); tick(-1); return; }
        tick(Math.min(15,Math.max(0,Math.floor(t/.32))));
        frame.current=requestAnimationFrame(step);
      }
      step();
    } catch { if(audio.current) {stop();fail(true);} }
  }
  return {beat,wind,error};
}

export function LetterBody({content}:{content:string}) {
  const tune=parseTune(content);
  const {wind,beat,error}=useClockwork();
  return <>
    {tune && <button onClick={()=>wind(tune.score)}>{beat<0?'♫ Wind the music box':'Stop melody'}</button>}
    {error && <p>Couldn’t play. Tap to try again.</p>}
    <p>{tune?.body??content}</p>
  </>;
}

function MusicBox(){
  const [score,save,failed]=useKeepsake('treehouse.roll','CEG-cAGEFAD-GEC-');
  const [shelf,store,full]=useKeepsake<{title:string;score:string}[]>('treehouse.tunes',[]);
  const [name,title]=useState('');
  const [message,say]=useState('');
  const {wind,beat,error}=useClockwork();
  const playing=beat>=0;
  const roll=useRef<HTMLDivElement>(null);
  const [previous,remember]=useState<string>();
  function replace(next:string) {
    remember(score);
    save(next);
    say('');
  }
  useEffect(()=>{
    const paper=roll.current;
    if(paper && beat>=0) paper.scrollLeft=Math.max(0,beat*28-paper.clientWidth/2+34);
  },[beat]);
  return <>
    <div className="tree-plate" role="img" aria-label="An open walnut music box with a brass key"/>
    <h2>The Music Box</h2>
    <button onClick={()=>wind(score)} disabled={score===blank}>{playing?'Stop':'♫ Wind the key'}</button>
    <button disabled={playing} onClick={()=>replace(blank)}>New strip</button>
    <small>Tap to punch · tap again to erase · slide for 16 beats</small>
    <div className="tree-roll" ref={roll}>
      {Array.from(pitches).reverse().map(note=><div key={note}>
        <span>{note==='c'?'C′':note}</span>
        {Array.from(score).map((n,i)=><button key={i} aria-label={note+' beat '+(i+1)} disabled={playing}
          data-now={beat===i} aria-pressed={note===n} onClick={()=>{
            save(score.slice(0,i)+(note===n?'-':note)+score.slice(i+1)); say('');
          }}/>)}
      </div>)}
    </div>
    {previous && <button disabled={playing} onClick={()=>{save(previous);remember(undefined);}}>Restore last strip</button>}
    <div><input placeholder="Name a tune" aria-label="Name a tune" maxLength={42} value={name} onChange={e=>title(e.target.value)}/>
      <button disabled={!name.trim()||score===blank} onClick={()=>{store([{title:name.trim(),score},...shelf]);title('');say('');}}>Keep</button>
    </div>
    <button onClick={async()=>{
      const code='[music:'+score+']';
      try { await navigator.clipboard.writeText(code);say('Copied! Paste it into chat.'); }
      catch { say(code); }
    }}>Copy for Ash</button>
    <details><summary>Play a shared strip</summary>
      <input aria-label="Paste strip" placeholder="Paste [music:…]" disabled={playing} onChange={e=>{
        const tune=parseTune(e.target.value);
        if(tune){replace(tune.score);e.target.value='';say('Strip loaded.');}
      }}/>
    </details>
    {message && <p>{message}</p>}
    {error && <p>Couldn’t start audio. Try again.</p>}
    <small>{failed||full?'Storage full · not saved':'Draft & tunes kept on this device'}</small>
    {shelf.map((song,i)=><button key={i} disabled={playing} onClick={()=>replace(song.score)}>♬ {song.title}</button>)}
  </>;
}

type Line={ink:string;points:string};
export function Inkpot({page}:{page:string}){
  const [lines,save,failed]=useKeepsake<Line[]>('treehouse.ink.'+page,[]);
  const [ink,choose]=useState('gold');
  const [trace,draw]=useState('');
  const trail=useRef('');
  const paper=useRef<SVGSVGElement>(null);
  function pen(e:React.PointerEvent<SVGSVGElement>){
    if(!e.isPrimary) return;
    const el=e.currentTarget;
    if(e.type==='pointerdown'){el.setPointerCapture(e.pointerId);trail.current='';}
    else if(!el.hasPointerCapture(e.pointerId)) return;
    const r=el.getBoundingClientRect();
    const x=Math.round(600*(e.clientX-r.left)/r.width),y=Math.round(300*(e.clientY-r.top)/r.height);
    trail.current+=(trail.current?' ':'')+x+','+y;
    if(e.type==='pointerdown') trail.current+=' '+(x+.1)+','+y;
    if(e.type==='pointerup'){
      save([...lines,{ink,points:trail.current}]); draw('');
    } else draw(trail.current);
  }
  return <details className="tree-ink">
    <summary>✒ Inkpot · {lines.length?'View drawing':'Draw here'}</summary>
    <svg ref={paper} viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg"
      onPointerDown={pen} onPointerMove={pen} onPointerUp={pen} onPointerCancel={()=>draw('')}>
      <defs>{['gold','amethyst'].map((c,i)=><linearGradient key={c} id={c} gradientUnits="userSpaceOnUse" x2="95" y2="55" spreadMethod="reflect">
        <stop stopColor={i?'#b986ff':'#eba751'}/><stop offset=".65" stopColor={i?'#f1acff':'#ffe289'}/><stop offset="1" stopColor="#fff6da"/>
      </linearGradient>)}</defs>
      <rect width="600" height="300" fill="#30152f"/>
      {[...lines,{ink,points:trace}].map((line,i)=>line.points && <polyline key={i} points={line.points} fill="none"
        stroke={'url(#'+line.ink+')'} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>
    {['gold','amethyst'].map(c=><button key={c} aria-pressed={ink===c} onClick={()=>choose(c)}>{c==='gold'?'Gold':'Amethyst'}</button>)}
    <button disabled={!lines.length} onClick={()=>save(lines.slice(0,-1))}>Undo</button>
    <button disabled={!lines.length} onClick={()=>{
      if(!paper.current) return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(paper.current)],{type:'image/svg+xml'}));
      a.download='Inkpot.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }}>Export</button>
    <small>{failed?'Couldn’t save this drawing':'Ink stays on this device'}</small>
  </details>;
}

function Guide(){
  const [book,set]=useState<ReturnType<typeof pages>>([]);
  const [error,fail]=useState(false);
  const [index,turn]=useState(-1);
  const start=useRef(0);
  const top=useRef<HTMLDivElement>(null);
  useEffect(()=>{top.current?.closest('.pip-scroll')?.scrollTo(0,0);},[index]);
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){
      const r=await apiFetch('/api/canvases?search='+encodeURIComponent(guideTitle),{signal:controller.signal});
      if(!r.ok) throw Error();
      const canvas=(await r.json()).canvases.find((c:{title:string})=>c.title===guideTitle);
      const leaves=pages(canvas.content);
      if(!leaves.length) throw Error();
      set(leaves);
    }
    read().catch(()=>{if(!controller.signal.aborted) fail(true);});
    return ()=>controller.abort();
  },[]);
  if(!book.length) return <p>{error?'Couldn’t reach the shared book. Reopen the Guide to retry.':'Finding our place…'}</p>;
  const leaf=book[index];
  const plate=['Lesser Stairwell Echo','Greater Unnecessary Apology','Domestic Moon-Thief'].findIndex(n=>leaf?.title.includes(n));
  return <>
    <div ref={top}/>
    <button disabled={index<0} onClick={()=>turn(index-1)}>‹ Back</button>
    <span> {index<0?'Cover':(index+1)+' / '+book.length} </span>
    <button disabled={index===book.length-1} onClick={()=>turn(index+1)}>{index<0?'Open book':'Next ›'}</button>
    <article key={index} className={'tree-page '+(leaf?'':'tree-cover')}
      onTouchStart={e=>{start.current=e.touches[0].clientX;}}
      onTouchEnd={e=>{
        if((e.target as Element).closest('details'))return;
        const dx=e.changedTouches[0].clientX-start.current;
        if(Math.abs(dx)>65) turn(Math.max(-1,Math.min(book.length-1,index-Math.sign(dx))));
      }}>
      {!leaf ? <><div>✧</div><h2>{guideTitle}</h2><em>From the Treehouse bookshop</em><p>Jaclyn & Ash</p></> :
        <><h3>{leaf.title}</h3>
        {plate>=0 && <div className="tree-plate" style={{backgroundPositionY:[33.33,66.66,100][plate]+'%'}}/>}
        {leaf.body.split(/\n\s*\n/).map((p,i)=><p key={i}>{p.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((s,j)=>s.startsWith('**')?<strong key={j}>{s.slice(2,-2)}</strong>:s.startsWith('*')?<em key={j}>{s.slice(1,-1)}</em>:s)}</p>)}
        <Inkpot page={'bird.'+leaf.title}/></>}
    </article>
  </>;
}

export function Treehouse(){
  const [book,show]=useState(false);
  return <div className="treehouse pip-veil">
    <button aria-pressed={!book} onClick={()=>show(false)}>Music Box</button>
    <button aria-pressed={book} onClick={()=>show(true)}>Field Guide</button>
    <div>{book?<Guide/>:<MusicBox/>}</div>
  </div>;
}
