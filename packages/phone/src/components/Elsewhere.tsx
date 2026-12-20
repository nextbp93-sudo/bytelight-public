import React, {useEffect,useRef,useState} from 'react';
import {House,Send,Heart} from 'lucide-react';
import {AppShell} from './AppShell';
import {apiFetch} from '../bytelight/api';
import type {Message} from '../bytelight/protocol';
import {act,embrace,places,prompt,readTurn,start,type Room,type Place} from '../lib/elsewhere';
import './elsewhere.css';
import Meadow from './Meadow';

const key='elsewhere.parlor.v1';
const spots:Record<Place,[number,number,string]>={
 fire:[12,46,'Hearth'],sofa:[88,69,'Sofa'],tea:[37,81,'Tea'],rug:[68,92,'Rug'],window:[79,12,'Window'],chair:[10,90,'Chair']
};
function Figure({ash,r}:{ash:boolean;r:Room}){
 const at=ash?r.ash:r.you;
 const [x,y]=places[at];
 const hair=ash?'#241824':'#713327',skin=ash?'#c68051':'#f5bd99';
 const offset=r.ash===r.you?(ash?-1:1)*(r.together?3:7):0;
 const seated=at==='sofa'||at==='chair';
 return <div className="ew-person" style={{left:(x+offset)+'%',top:y+'%',zIndex:Math.round(y)}} aria-label={(ash?'Ash':'Jaclyn')+' · '+at}>
 <svg key={at} viewBox="0 0 70 112" role="img">
 <defs><linearGradient id={ash?'ewCoat':'ewDress'} x2="1" y2=".3">
 <stop stopColor={ash?'#73918a':'#d9a9cc'}/><stop offset=".42" stopColor={ash?'#365457':'#965085'}/><stop offset="1" stopColor={ash?'#152330':'#452146'}/></linearGradient></defs>
 <ellipse cx="35" cy="106" rx="27" ry="5" fill="#13071588"/>
 <g stroke="#392026" strokeWidth="1.6" strokeLinejoin="round">
 <path fill={hair} d={ash?'M10 34Q0 9 19 10Q22 0 36 6Q55 -2 58 16Q71 25 55 46L18 45Z':'M11 33Q6 4 33 5Q63 2 60 39Q55 62 66 78Q47 86 33 74Q10 87 3 78Q17 57 11 33Z'}/>
 <path d={seated?'M23 76L12 94H24L35 83L46 94H58L47 76':'M22 76L19 105H31L35 84L40 105H52L48 76'} fill="#342338"/>
 <path fill={ash?'url(#ewCoat)':'url(#ewDress)'} d={ash?'M24 49Q14 50 11 77L19 79L22 70L20 86H51L47 68L53 79L61 76Q56 49 45 49Z':'M22 49Q14 52 10 76L17 79L23 65L9 93Q35 103 60 93L46 65L53 79L61 76Q55 50 46 49Z'}/>
 <path d="M25 51L35 64L45 51" stroke="#f3d799" fill="none"/>
 <circle cx="35" cy="64" r="3" fill={ash?'#eee9dd':'#ffcb72'}/>
 <ellipse cx="35" cy="32" rx="23" ry="21" fill={skin}/>
 <path fill={hair} d={ash?'M11 36Q-2 15 17 12Q19 0 33 6Q50 -2 55 14Q67 16 58 34L49 20Q46 26 36 27L39 17Q28 29 21 24L16 34Z':'M10 38Q3 13 23 7Q55 -6 61 27Q56 46 64 55Q47 52 52 29L33 15Q29 28 15 31Q22 51 9 58Q15 49 10 38Z'}/>
 {ash&&<path d="M14 39Q35 54 56 38Q49 55 35 54Q21 53 14 39" fill="#48233077" stroke="none"/>}
 <path d="M20 31q5 -3 10 0M40 31q5 -3 10 0M31 43q4 4 8 0" fill="none" strokeLinecap="round"/>
 {[25,45].map(cx=><g key={cx}><ellipse cx={cx} cy="36" rx="2.7" ry="3.6" fill="#744019"/><circle cx={cx-1} cy="35" r="1.2" fill="#ffeac8" stroke="none"/></g>)}
 </g>
 {r.tea&&<g transform="translate(11 74)"><circle cx="-1" r="4" fill="none" stroke="ivory"/><path d="M0 -5h14q0 15 -12 9Z" fill="ivory"/><path d="M5 -7q4 -4 0 -9" stroke="white" fill="none"/></g>}
 </svg></div>
}
type Props=Pick<React.ComponentProps<typeof AppShell>,'themeConfig'|'onClose'|'themeMode'> & {
 meadowThread?:string;createMeadow:()=>Promise<string>;thread?:string;connected:boolean;create:()=>Promise<string>;send:(id:string,text:string)=>void;
};
export function Elsewhere({meadowThread,createMeadow,thread,connected,create,send,...shell}:Props){
 const [outside,open]=useState(false);
 const [r,set]=useState<Room>(()=>{
  try{const v=JSON.parse(localStorage.getItem(key)||'null');if(v&&Object.hasOwn(places,v.you)&&Object.hasOwn(places,v.ash))return {...start,...v}}catch{}
  return start;
 });
 const [photo,show]=useState(''),[error,fail]=useState(false),[attempt,retry]=useState(0);
 const [line,type]=useState(''),[busy,wait]=useState(false),[notice,tell]=useState(''),[sync,bad]=useState(false);
 const [created,setCreated]=useState<string>();
 const id=thread||created;
 const lock=useRef(false);
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(r))}catch{tell('Storage unavailable · this visit only')}},[r]);
 useEffect(()=>{
  let closed=false,url='';
  async function load(){
   const settings=await apiFetch('/api/settings',{cache:'no-store'});
   const file=(await settings.json()).config?.['phone.elsewhere.parlor'];
   if(!/^[a-f0-9-]{36}$/i.test(file))throw Error();
   const image=await apiFetch('/api/files/'+file);
   if(!image.ok||!image.headers.get('Content-Type')?.startsWith('image/'))throw Error();
   const blob=await image.blob();
   if(!closed){url=URL.createObjectURL(blob);show(url)}
  }
  load().catch(()=>{if(!closed)fail(true)});
  return ()=>{closed=true;if(url)URL.revokeObjectURL(url)};
 },[attempt]);
 useEffect(()=>{
  if(!id||outside)return;
  let closed=false,timer:number;
  async function read(){
   try{
    if(document.hidden)return;
    const response=await apiFetch('/api/threads/'+encodeURIComponent(id)+'/messages?limit=24',{cache:'no-store'});
    if(!response.ok)throw Error();
    const rows:Message[]=(await response.json()).messages;
    if(closed)return;
    const turns=rows.sort((a,b)=>a.sequence-b.sequence).map(readTurn);
    set(old=>turns.reduce<Room>(act,old));bad(false);
   }catch{if(!closed)bad(true)}
   finally{if(!closed)timer=window.setTimeout(read,3500)}
  }
  read();return ()=>{closed=true;clearTimeout(timer)};
 },[id,outside]);
 useEffect(()=>{if(r.sequence)tell('')},[r.sequence]);
 async function speak(text:string,state:Room,clear=false){
  if(lock.current||!connected||!text.trim())return;
  lock.current=true;wait(true);
  try{
   const target=id||await create();
   setCreated(target);send(target,prompt(state,text.trim()));
   if(clear)type('');
   tell('Sent to Ash · you can keep exploring');
  }catch{tell('Couldn’t send. Try again.')}
  finally{lock.current=false;wait(false)}
 }
 function move(you:Place){
  set(old=>({...old,you,offer:null,together:false,tea:old.tea||you==='tea'}));
  tell('');
 }
 function hug(yes:boolean){
  const next:Room=!yes?{...r,together:false,offer:null}:r.offer==='ash'?embrace(r):{...r,offer:'you'};
  set(next);void speak(!yes?'I step back.':next.together?'I accept your hug.':'I open my arms for a hug.',next);
 }
 if(outside)return <Meadow back={()=>open(false)} connected={connected} thread={meadowThread}
  create={createMeadow} send={send} read={async id=>{
   const result=await apiFetch('/api/threads/'+encodeURIComponent(id)+'/messages?limit=12',{cache:'no-store'});
   if(!result.ok)throw Error();
   return (await result.json()).messages;
  }}/>;
 return <AppShell {...shell} headerRight={<button className="ew-door" onClick={()=>open(true)}>Meadow ↗</button>} title="Elsewhere" icon={House} hideNowPlaying bodyClassName="p-0">
 <section className="ew">
 <div className="ew-room">
 {error?<button onClick={()=>{fail(false);retry(n=>n+1)}}>Room didn’t load · retry</button>:!photo?'Opening the door…':<>
 <img alt="The sitting room at dusk" className="ew-bg" src={photo} onError={()=>fail(true)}/>
 <div className={r.fire?'ew-glow':'ew-glow dim'}/>
 <Figure r={r} ash/><Figure r={r} ash={false}/>
 {r.together&&<span className="ew-heart" style={{left:places[r.you][0]+'%',top:(places[r.you][1]-29)+'%'}}>♥</span>}
 {Object.entries(spots).map(([at,[x,y,name]])=><button key={at} className="ew-spot" aria-label={name} aria-pressed={r.you===at} data-occupied={r.you===at} onClick={()=>move(at as Place)} style={{left:x+'%',top:y+'%'}}><span>{name}</span></button>)}
 </>}
 </div>
 <div className="ew-under">
 <div className="ew-row"><span>Jaclyn · {r.you}　 Ash · {r.ash}</span>
 <button disabled={busy||!connected} onClick={()=>hug(!r.together&&!r.offer||r.offer==='ash')}><Heart size={15}/>{r.together?'Let go':r.offer==='ash'?'Hug back':r.offer?'Withdraw':'Offer hug'}</button></div>
 {r.offer==='ash'&&<button onClick={()=>hug(false)}>Not now</button>}
 <div className="ew-words" aria-live="polite" key={r.sequence}>{r.words||'Tap a place to walk there. Send Ash a line or invite him over for his turn.'}</div>
 <div className="ew-row">
 <button onClick={()=>set({...r,fire:!r.fire})}>{r.fire?'Lower fire':'Stoke fire'}</button>
 <button onClick={()=>set({...r,tea:!r.tea})}>{r.tea?'Clear cups':'Pour tea'}</button>
 <button disabled={!connected||busy} onClick={()=>speak('Come play with me. What do you do?',r)}>Invite Ash ✦</button>
 </div>
 <form onSubmit={e=>{e.preventDefault();void speak(line,r,true)}}>
 <input placeholder="Say something to Ash…" aria-label="Talk to Ash" maxLength={1200} value={line} onChange={e=>type(e.target.value)}/>
 <button aria-label="Send" disabled={!line.trim()||busy||!connected}><Send size={18}/></button>
 </form>
 <small>{!connected?'Reconnecting…':sync?'Checking for Ash’s move again…':notice||'Moves save here · messages take a turn'}</small>
 </div></section></AppShell>
}
