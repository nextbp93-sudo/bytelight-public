export function cameraRequest(r: {
  userId:string; guildId:string|null; channelId:string; trust?:string; botId?:string;
  grant:string|null; content:string; bot:boolean; webhookId:string|null;
}): string|null {
  if (!r.guildId || r.bot || r.webhookId || r.trust !== 'full' || !r.botId ||
      r.grant !== [r.userId,r.guildId,r.channelId].join(':')) return null;
  const text = r.content.trim();
  const mention = /<@!?(\d+)>/.exec(text);
  if ((mention && mention[1] !== r.botId) || text.length > 600) return null;
  const ask = mention ? text.replace(mention[0], '').trim() : text;
  // Untagged room talk needs a directed, affirmative image ask before it
  // can even reach the separate public-scene decision.
  if (!mention && !/^(?:(?:lol|hey|ash|please)[,!]?\s+)*(?:(?:can|could|would|will) you\s+)?(?:please\s+)?(?:(?:make|generate|create|send|show|take)\b[^.!?]*\b(?:picture|pic|image|selfie|photo)\b|(?:draw|paint|illustrate)\s+\S)/i.test(ask)) return null;
  if (!ask || /[<>\/\\$§\x00-\x08]|https?:|file:|data:|RESULT_PATH|session id:|discord-attach:/i.test(ask)) return null;
  return ask;
}

// This is a public visual description, never a tool call, reference selector or file.
export const cameraSignal = '[fresh-picture]';
export function publicScene(answer: string): string | null {
  const line = answer.trim();
  if (!line.startsWith(cameraSignal + ' ')) return null;
  const scene = line.slice(cameraSignal.length).trim();
  if (!scene || scene.length > 600 ||
      /[<>@#`{}\[\]\/\\$§\p{C}]|https?:|file:|data:|RESULT_PATH|session id:|discord-attach:|\d{7}|\byour favou?rite\b/iu.test(scene)) return null;
  return 'request:' + scene;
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
