// Ash's spoken lines inside Elsewhere. The phone names a stored reply and a line
// number, never free text, so this cannot be used to voice anything else.
const plan = /\[plan:([^\]]*)\]/gi;
const gameTags = /\[(?:plan|walk|touch|hide):[^\]]*\]|\[spotted\]/gi;

/** Line 0 is what he said; 1.. are the `say` steps of his plan, in order. */
export function spokenLine(content: string, line: number): string {
  const text =
    line === 0
      ? content.replace(gameTags, '')
      : [...content.matchAll(plan)]
          .flatMap((m) => m[1].split(';'))
          .map((part) => /^\s*say\s+(.+?)\s*$/is.exec(part)?.[1])
          .filter((t): t is string => !!t)[line - 1] ?? '';
  return text.replace(/[*_`~]/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
}

type Row = { role: string; content: string; thread_id: string; deleted_at?: string | null };
/** Renders each line once; repeats and simultaneous asks share the same file. */
export function elsewhereVoice(deps: {
  message: (id: string) => Row | null | undefined;
  room: (threadId: string) => string | undefined;
  speakable: (text: string) => boolean;
  render: (text: string) => Promise<Buffer>;
  save: (audio: Buffer) => { url: string };
}) {
  const made = new Map<string, Promise<string>>();
  return async (id: unknown, line: unknown): Promise<{ status: number; url?: string }> => {
    if (typeof id !== 'string' || !id || id.length > 80 ||
        !Number.isInteger(line) || (line as number) < 0 || (line as number) > 8) return { status: 400 };
    const row = deps.message(id);
    if (!row || row.deleted_at || row.role !== 'companion' || deps.room(row.thread_id) !== 'Elsewhere · Meadow')
      return { status: 404 };
    const text = spokenLine(row.content, line as number);
    if (!deps.speakable(text)) return { status: 204 };
    const key = id + ':' + line;
    let job = made.get(key);
    if (!job) {
      job = deps.render(text).then((audio) => deps.save(audio).url);
      made.set(key, job);
      if (made.size > 200) made.delete(made.keys().next().value!);
      job.catch(() => made.delete(key));
    }
    return { status: 200, url: await job };
  };
}
