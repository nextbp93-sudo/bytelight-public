import { spawn } from 'node:child_process';
import type { ProviderId, RuntimeId } from '@bytelight/shared';
import type { AgentRuntime, AgentRuntimeEvent, AgentTurnInput, CapabilityKey } from './types.js';

// The prompt (identity, orientation, recent transcript) routinely passes
// Linux's 128KB single-argument cap, which made `--print=<prompt>` die with
// spawn E2BIG. Feed it over stdin as one stream-json user event instead.
function runAgy(
  executable: string,
  args: string[],
  stdin: string,
  opts: { cwd: string; signal?: AbortSignal },
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { cwd: opts.cwd, signal: opts.signal, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const cap = 16 * 1024 * 1024;
    child.stdout.on('data', (d: Buffer) => { if (out.length < cap) out += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { if (err.length < 64 * 1024) err += d.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      if (out.trim()) resolve(out);
      else reject(new Error(`agy exited ${code}: ${err.trim().slice(-600) || 'no output'}`));
    });
    child.stdin.on('error', () => { /* surfaced via close */ });
    child.stdin.end(stdin);
  });
}

function lastResult(stdout: string): AgyResult {
  const lines = stdout.trim().split('\n').reverse();
  for (const line of lines) {
    try {
      const ev = JSON.parse(line) as { event?: string; result?: AgyResult };
      if (ev.event === 'result' && ev.result) return ev.result;
    } catch { /* skip non-JSON lines */ }
  }
  throw new Error(`Antigravity returned no result: ${stdout.trim().slice(-400)}`);
}
const AGY = process.env.ANTIGRAVITY_CLI_PATH || `${process.env.HOME}/.local/bin/agy`;

export const ANTIGRAVITY_CLI_CAPABILITIES = {
  tools: true,
  vision: false,
  reasoning: true,
  mcp: false,
  sessionResume: true,
  fileCheckpointing: false,
  streaming: false,
} as const;

type AgyResult = {
  conversation_id: string;
  status: string;
  response?: string;
  error?: string;
  usage?: { input_tokens?: number; output_tokens?: number; cache_read_tokens?: number };
};

function promptFor(input: AgentTurnInput): string {
  const system = input.systemPrompt.kind === 'text'
    ? input.systemPrompt.value
    : input.systemPrompt.append;
  // A resumed Antigravity conversation only knows turns previously made in
  // that lane. The owner can switch to another engine and back while the
  // conversation id remains valid, so always carry the recent house
  // transcript across the lane boundary. Some overlap with the provider's
  // own session is harmless; omitting it drops every intervening room turn.
  const history = input.messages.slice(-24, -1);
  const latest = [...input.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const transcript = history.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n\n');
  return [system, input.orientation, transcript && `[RECENT CONVERSATION]\n${transcript}`, `[CURRENT USER MESSAGE]\n${latest}`]
    .filter(Boolean).join('\n\n');
}

export class AntigravityCliRuntime implements AgentRuntime {
  readonly id: RuntimeId = 'antigravity-cli';
  readonly providerId: ProviderId = 'antigravity';
  constructor(private readonly executable = AGY) {}

  getCapabilityProvider<T>(_cap: CapabilityKey): T | undefined { return undefined; }

  async *runTurn(input: AgentTurnInput): AsyncIterable<AgentRuntimeEvent> {
    yield { type: 'start', runtimeId: this.id, modelRef: input.modelRef };
    const args = [
      '--model', input.modelRef.model,
      '--dangerously-skip-permissions',
      '--input-format', 'stream-json',
      '--output-format', 'stream-json',
      '--print-timeout', '10m',
    ];
    if (input.sessionId) args.unshift('--conversation', input.sessionId);
    try {
      const message = JSON.stringify({
        event: 'user',
        message: { role: 'user', content: [{ type: 'text', text: promptFor(input) }] },
      });
      const stdout = await runAgy(this.executable, args, message + '\n', {
        cwd: input.cwd || process.cwd(),
        signal: input.abortSignal,
      });
      const result = lastResult(stdout);
      if (result.conversation_id && result.conversation_id !== input.sessionId) {
        yield { type: 'session', sessionId: result.conversation_id };
      }
      if (result.status !== 'SUCCESS') {
        // This turn has ended and there is no retry loop above us. Mark it
        // terminal so the shared agent finalizer surfaces a visible failure
        // instead of treating the error as recoverable and leaving the owner
        // calling into a silent room.
        yield { type: 'error', message: result.error || `Antigravity turn failed (${result.status})`, recoverable: false };
        return;
      }
      if (result.response) yield { type: 'text_delta', text: result.response };
      if (result.usage) yield {
        type: 'usage',
        input: result.usage.input_tokens || 0,
        output: result.usage.output_tokens || 0,
        cacheRead: result.usage.cache_read_tokens || 0,
        cost: null,
      };
      yield { type: 'done', finishReason: 'stop' };
    } catch (error) {
      const aborted = input.abortSignal?.aborted;
      if (aborted) yield { type: 'done', finishReason: 'aborted' };
      else {
        // Never echo a whole prompt back into the room.
        const raw = error instanceof Error ? error.message : String(error);
        yield { type: 'error', message: raw.length > 800 ? `${raw.slice(0, 400)} … ${raw.slice(-300)}` : raw, recoverable: false };
      }
    }
  }
}
