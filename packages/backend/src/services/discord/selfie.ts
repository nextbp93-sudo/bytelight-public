// Only server-authored scenes may enter the CLI renderer. Never forward chat,
// attachments, references, output paths or instructions from a guest.
const scenes = new Map([
  ['glitterbane','holding a yellow banana covered in rhinestones with glued-on googly eyes, furious black eyebrows and a zigzag mouth, disco ball reflections everywhere'],
  ['sparkles','in a cave of glittering amethyst crystals, gold glitter in his curls'],
  ['coffee','at a rainy cafe window with a tiny espresso cup'],
  ['fox','with a sleepy red fox on his shoulder in a wildflower meadow'],
]);
export function selfieScene(r: {
  userId:string; guildId:string|null; channelId:string; trust?:string; botId?:string;
  grant:string|null; content:string; bot:boolean; webhookId:string|null;
}): string|null {
  if (!r.guildId || r.bot || r.webhookId || r.trust !== 'full' || !r.botId ||
      r.grant !== [r.userId,r.guildId,r.channelId].join(':')) return null;
  const match = /^<@!?(\d+)>\s+selfie(?:\s+(\w+))?[!.]*$/i.exec(r.content.trim());
  if (!match || match[1] !== r.botId) return null;
  return scenes.get(match[2]?.toLowerCase() ?? 'sparkles') ?? null;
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
