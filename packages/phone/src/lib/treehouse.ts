export type Stash = {count:number;recent:number[];accessory:string;spent?:number;owned?:string[]};
export const stock = [
  ['crown','Crown',0,'hat'],['bow','Lilac bow',0,'neck'],['specs','Spectacles',1,'face'],
  ['cap','Mushroom',2,'hat'],['berry','Strawberry',2,'hat'],['wizard','Wizard',3,'hat'],
  ['wings','Bat wings',3,'back'],['pjs','Yule PJs',2,'coat'],['cape','Velvet cape',2,'back'],
] as const;
export function outfit(s:Stash,id:string):Stash {
  if (!id) return {...s,accessory:''};
  const item=stock.find(row=>row[0]===id);
  if (!item) return s;
  const owned=s.owned??[];
  const cost=owned.includes(id)?0:item[2];
  const spent=(s.spent??0)+cost;
  if (spent>s.count) return s;
  const worn=(s.accessory||'').split(' ').filter(Boolean);
  const next=worn.filter(name=>stock.find(row=>row[0]===name)?.[3]!==item[3]);
  if(!worn.includes(id)) next.push(id);
  return {...s,accessory:next.join(' '),spent,owned:cost?[...owned,id]:owned};
}
export const guideTitle='The Field Guide to Undiscovered Birds';
export function pages(text:string) {
  return text.split(/^##\s+/m).slice(1).map(section=>{
    const [heading,...rest]=section.split('\n');
    return {title:heading.replace(/^\d+\s*·\s*/, '').trim(),body:rest.join('\n').trim()};
  });
}
export function parseTune(text:string) {
  const match=/\[music:([CDEFGABc-]{16})\]/.exec(text);
  return match ? {score:match[1],body:text.replace(match[0],'').trim()} : null;
}
