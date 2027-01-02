const scenes = new Map([
  ['glitterbane','holding a yellow banana covered in rhinestones with glued-on googly eyes, furious black eyebrows and a zigzag mouth, disco ball reflections everywhere'],
  ['sparkles','in a cave of glittering amethyst crystals, gold glitter in his curls'],
  ['coffee','at a rainy cafe window with a tiny espresso cup'],
  ['fox','with a sleepy red fox on his shoulder in a wildflower meadow'],
]);
export function selfieScene(r: {
  userId:string; guildId:string|null; channelId:string; trust?:string; botId?:string;
  grant:string|null; content:string; bot:boolean; webhookId:string|null;
}, decision?:string): string|null {
  if (!r.guildId || r.bot || r.webhookId || r.trust !== 'full' || !r.botId ||
      r.grant !== [r.userId,r.guildId,r.channelId].join(':')) return null;
  const text = r.content.trim();
  const mention = /<@!?(\d+)>/.exec(text);
  if (!mention || mention[1] !== r.botId || text.length > 600) return null;
  const ask = text.replace(mention[0], '').trim();
  if (!ask || /[<>\/\\$§\x00-\x08]|https?:|file:|data:|RESULT_PATH|session id:|discord-attach:/i.test(ask)) return null;
  // A contextual yes/no can select the guest's own text, never rewrite it.
  if (decision !== undefined) return decision.trim() === '[fresh-picture]' ? 'request:' + ask : null;
  const simple = /^selfie(?:\s+(\w+))?[!.]*$/i.exec(ask);
  const preset = simple && scenes.get(simple[1]?.toLowerCase() ?? 'sparkles');
  if (preset) return preset;
  if (/\b(?:let['’]?s see|show me|see)\s+your favou?rite sparkly item[!.?]*$/i.test(ask)) return scenes.get('glitterbane')!;
  const request = /^(?:hey[ ,!]+)?(?:please[ ,!]+)?(?:selfie|pic|photo|picture|image|portrait|draw|paint|illustrate|sketch|show me|let['’]?s see)\b|\b(?:draw|sketch|paint|illustrate|photograph)\s+.+|\b(?:make|take|snap|generate|send|give|create|see|get|have|want|love|need|show|render)\b.{0,55}\b(?:pic|picture|photo|image|portrait|selfie|drawing|painting)\b/i;
  if (!request.test(ask) || /\b(?:love|like|saw)\s+(?:your|that|this|the)\b/i.test(ask)) return null;
  return 'request:' + ask;
}

export async function sessionImage(id:string|null, find:(id:string)=>Promise<string|null>) {
  if (!id || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return null;
  return find(id);
}

let busy = false;
let next = 0;
export function reserveSelfie() {
  if (busy || Date.now() < next) return false;
  busy = true;
  next = Date.now() + 120_000;
  return true;
}
export function finishSelfie() { busy = false; }
