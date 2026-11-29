import type { ProviderId, RuntimeId } from '@bytelight/shared';
import type { AgentRuntime, AgentRuntimeEvent, AgentTurnInput, CapabilityKey } from './types.js';

export const ANTIGRAVITY_CLI_CAPABILITIES = {
  tools: false,
  vision: false,
  reasoning: false,
  mcp: false,
  sessionResume: false,
  fileCheckpointing: false,
  streaming: false,
} as const;

export class AntigravityCliRuntime implements AgentRuntime {
  readonly id: RuntimeId = 'antigravity-cli';
  readonly providerId: ProviderId = 'antigravity';
  constructor(_executable?: string) {}

  getCapabilityProvider<T>(_cap: CapabilityKey): T | undefined { return undefined; }

  async *runTurn(input: AgentTurnInput): AsyncIterable<AgentRuntimeEvent> {
    yield { type: 'start', runtimeId: this.id, modelRef: input.modelRef };
    yield {
      type: 'error',
      message: 'Antigravity is disabled in Bytelight: consumer plans do not permit third-party CLI wrappers.',
      recoverable: false,
    };
  }
}
