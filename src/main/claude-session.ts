import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { homedir } from 'node:os';
import { resolveClaudeCmd } from './claude-resolver';
import { StreamJsonParser } from './stream-json-parser';
import type { ChatLine, ChatLineKind } from '../shared/ipc-channels';

// Single persistent Claude Code subprocess. Survives chat window open/close.
// Direct port of agentrocky/ClaudeSession.swift behavior.

const READY_FALLBACK_MS = 4_000;

const ARGS = [
  '-p',
  '--output-format', 'stream-json',
  '--input-format', 'stream-json',
  '--verbose',
  '--dangerously-skip-permissions',
] as const;

export interface ClaudeSessionState {
  isReady: boolean;
  isRunning: boolean;
}

export interface ClaudeSessionEvents {
  line: (line: ChatLine) => void;
  state: (state: ClaudeSessionState) => void;
}

let lineCounter = 0;
const newLineId = (): string => `s${++lineCounter}`;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export class ClaudeSession extends EventEmitter {
  private child: ChildProcess | null = null;
  private parser = new StreamJsonParser();
  private state: ClaudeSessionState = { isReady: false, isRunning: false };
  private readyTimer: NodeJS.Timeout | null = null;
  private readonly history: ChatLine[] = [];
  private readonly workingDirectory: string;

  constructor(workingDirectory: string = homedir()) {
    super();
    this.workingDirectory = workingDirectory;
  }

  /** Returns the buffered history snapshot — used by chat:get-init. */
  getHistory(): ChatLine[] {
    return this.history.slice();
  }

  getState(): ClaudeSessionState {
    return { ...this.state };
  }

  start(): void {
    if (this.child) return;

    const { path: claudePath, searched } = resolveClaudeCmd();
    if (!claudePath) {
      this.appendLine('error',
        'Claude Code not installed. Install with: npm install -g @anthropic-ai/claude-code',
      );
      this.appendLine('system', `Searched:\n  ${searched.join('\n  ')}`);
      return;
    }

    // Strip every env var that scopes auth/identity to a parent Claude Code
    // session. If the user launches agentrocky from inside an existing
    // Claude Code shell, those vars (ANTHROPIC_API_KEY pointing at a
    // session token, ANTHROPIC_BASE_URL pointing at a host proxy,
    // CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST=1, etc.) cause the spawned
    // subprocess to authenticate as the host session — which then 401s,
    // since we're not the host. Stripping forces fallback to the user's
    // persistent OAuth credentials at ~/.claude/.credentials.json. The
    // strip is a no-op outside a parent Claude Code shell, so it's
    // correct in every environment.
    const env: NodeJS.ProcessEnv = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (value === undefined) continue;
      if (key === 'CLAUDECODE') continue;
      if (key.startsWith('CLAUDE_CODE_')) continue;
      if (key.startsWith('CLAUDE_AGENT_SDK_')) continue;
      if (key === 'ANTHROPIC_API_KEY') continue;
      if (key === 'ANTHROPIC_BASE_URL') continue;
      if (key === 'ANTHROPIC_AUTH_TOKEN') continue;
      env[key] = value;
    }

    if (process.env.ROCKY_DEBUG === '1') {
      const authish = Object.keys(env)
        .filter((k) => /CLAUDE|ANTHROPIC|OPENAI/i.test(k));
      console.log('[rocky-session] claude path:', claudePath);
      console.log('[rocky-session] cwd:', this.workingDirectory);
      console.log('[rocky-session] auth-related env after strip:', authish);
    }

    let child: ChildProcess;
    try {
      child = spawn(claudePath, ARGS as readonly string[] as string[], {
        // CRITICAL — see CLAUDE.md rule 4 / ADR-004
        shell: false,
        cwd: this.workingDirectory,
        stdio: ['pipe', 'pipe', 'pipe'],
        env,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.appendLine('error', `Failed to launch claude: ${msg}`);
      return;
    }

    if (!child.stdin || !child.stdout || !child.stderr) {
      this.appendLine('error', 'Failed to attach pipes to claude subprocess');
      child.kill();
      return;
    }

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdin.setDefaultEncoding('utf8');

    child.stdout.on('data', (chunk: string) => this.handleStdout(chunk));
    child.stderr.on('data', (chunk: string) => this.handleStderr(chunk));

    child.on('error', (err) => {
      this.appendLine('error', `Subprocess error: ${err.message}`);
    });
    child.on('exit', (code) => {
      this.appendLine('system', `Process exited (code ${code ?? 'null'})`);
      this.updateState({ isReady: false, isRunning: false });
      this.child = null;
      if (this.readyTimer) {
        clearTimeout(this.readyTimer);
        this.readyTimer = null;
      }
    });

    this.child = child;

    // Mac fallback: if `system.init` never arrives, mark ready after 4s
    this.readyTimer = setTimeout(() => {
      this.readyTimer = null;
      if (!this.state.isReady && this.child) {
        this.updateState({ isReady: true });
      }
    }, READY_FALLBACK_MS);
  }

  stop(): void {
    if (this.readyTimer) {
      clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }
    if (this.child) {
      try { this.child.kill(); } catch { /* already dead */ }
      this.child = null;
    }
  }

  /**
   * Submit a user prompt. Returns false if rejected (subprocess not running,
   * not ready, or already processing). On accept, echoes the prompt as a
   * `system`-tinted history line, marks running, and writes a stream-JSON
   * envelope to stdin.
   */
  send(text: string, promptLabel: string): boolean {
    const trimmed = text.trim();
    if (!trimmed) return false;
    if (!this.child || !this.child.stdin) {
      this.appendLine('error', 'Subprocess not running');
      return false;
    }
    if (this.state.isRunning) return false;
    if (!this.state.isReady) {
      this.appendLine('system', 'Still starting… wait a moment');
      return false;
    }

    // Local echo into history (matches Mac ChatView line 76).
    this.appendLine('system', `${promptLabel} ❯ ${trimmed}`);

    this.updateState({ isRunning: true });

    const payload = {
      type: 'user',
      message: { role: 'user', content: trimmed },
    };
    this.child.stdin.write(`${JSON.stringify(payload)}\n`);
    return true;
  }

  // ---- internals ---------------------------------------------------------

  private handleStdout(chunk: string): void {
    for (const line of this.parser.push(chunk)) {
      if (line.ok) this.dispatchEvent(line.value);
      else this.appendLine('system', `[raw] ${line.raw}`);
    }
  }

  private handleStderr(chunk: string): void {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    this.appendLine('error', trimmed);
  }

  private dispatchEvent(json: unknown): void {
    if (!isObject(json)) return;
    const type = typeof json.type === 'string' ? json.type : '';
    const subtype = typeof json.subtype === 'string' ? json.subtype : '';

    switch (type) {
      case 'system':
        if (subtype === 'init') this.updateState({ isReady: true });
        return;
      case 'assistant': {
        const message = json.message;
        if (!isObject(message)) return;
        const content = message.content;
        if (!Array.isArray(content)) return;
        for (const block of content) this.renderBlock(block);
        return;
      }
      case 'result':
        this.updateState({ isRunning: false });
        return;
    }
  }

  private renderBlock(block: unknown): void {
    if (!isObject(block)) return;
    const type = typeof block.type === 'string' ? block.type : '';

    if (type === 'text') {
      const t = typeof block.text === 'string' ? block.text.trim() : '';
      if (t) this.appendLine('assistant', `rocky: ${t}`);
      return;
    }

    if (type === 'tool_use') {
      const name = typeof block.name === 'string' ? block.name : 'tool';
      const input = isObject(block.input) ? block.input : {};
      const detail =
        typeof input.command === 'string' ? input.command
        : typeof input.path === 'string' ? input.path
        : typeof input.description === 'string' ? input.description
        : Object.keys(input).join(', ');
      this.appendLine('tool', `[${name}] ${detail}`);
    }
  }

  private appendLine(kind: ChatLineKind, text: string): void {
    const line: ChatLine = { id: newLineId(), kind, text };
    this.history.push(line);
    this.emit('line', line);
  }

  private updateState(patch: Partial<ClaudeSessionState>): void {
    const next: ClaudeSessionState = { ...this.state, ...patch };
    if (next.isReady === this.state.isReady && next.isRunning === this.state.isRunning) {
      return;
    }
    this.state = next;
    this.emit('state', { ...next });
  }
}
