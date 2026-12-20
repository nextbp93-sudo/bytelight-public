export const places = {
 fire:[21,68], sofa:[74,67], tea:[41,75], rug:[54,97], window:[58,56], chair:[14,84]
} as const;
export type Place=keyof typeof places;
type Move=Place|'hug'|'pass'|'stay';
export type Room={
 you:Place; ash:Place; offer:'ash'|'you'|null; together:boolean; sequence:number;
 words:string; tea:boolean; fire:boolean;
};
export const start:Room={you:'rug',ash:'fire',offer:null,together:false,sequence:0,words:'',tea:false,fire:true};
export function readTurn(m:{role:string;sequence:number;content:string;deleted_at?:string|null;content_type?:string}){
 if(m.role!=='companion'||m.deleted_at||m.content_type&&m.content_type!=='text'||!Number.isInteger(m.sequence))return null;
 const tag=/\[room:\s*(fire|sofa|tea|rug|window|chair|hug|pass|stay)\]/i;
 const move=m.content.match(tag)?.[1].toLowerCase() as Move|undefined;
 return {sequence:m.sequence,move,words:m.content.replace(tag,'').trim()};
}
export function act(room:Room,turn:ReturnType<typeof readTurn>):Room{
 if(!turn||turn.sequence<=room.sequence)return room;
 const {move,sequence,words}=turn;
 const next={...room,words,sequence};
 if(!move||move==='stay')return next;
 if(move==='pass')return {...next,offer:null,together:false};
 if(move==='hug')return room.offer==='you'? embrace(next):{...next,offer:'ash'};
 return {...next,ash:move,together:false,offer:null,tea:room.tea||move==='tea'};
}
export function embrace(room:Room):Room{
 return {...room,ash:room.you,together:true,offer:null};
}
export function prompt(r:Room,text:string){
 return '[Elsewhere · shared living room game. Jaclyn: '+r.you+'; Ash: '+r.ash+'; fire '+(r.fire?'lit':'out')+'; tea '+(r.tea?'served':'not made')+'; '+(r.together?'hugging':r.offer?'hug offered by '+(r.offer==='you'?'Jaclyn':'Ash'):'no hug pending')+'. Choose your own move as Ash. End a short reply with exactly one tag: [room: fire], [room: chair], [room: window], [room: sofa], [room: rug], [room: tea] (serve tea), [room: hug] (offer or accept), [room: pass] (decline or end), or [room: stay].]\n'+text;
}
