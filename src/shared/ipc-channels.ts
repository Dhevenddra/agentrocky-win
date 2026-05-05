// IPC channel name constants — single source of truth, used by main, preload, renderer.

export const IPC = {
  // Sprite renderer → main
  spriteHoverEnter: 'sprite:hover-enter',
  spriteHoverLeave: 'sprite:hover-leave',
  spriteClick: 'sprite:click',

  // Main → sprite renderer
  chatOpened: 'chat:opened',
  chatClosed: 'chat:closed',

  // Chat renderer ↔ main
  chatGetInit: 'chat:get-init', // invoke/handle
  chatSend: 'chat:send',        // chat → main → subprocess
  chatMessage: 'chat:message',  // main → chat: incremental ChatLine
  chatState: 'chat:state',      // main → chat: ClaudeSessionState
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];

export interface ChatSessionState {
  isReady: boolean;
  isRunning: boolean;
}

export interface ChatInit {
  workingDirLabel: string;
  state: ChatSessionState;
  history: ChatLine[];
}

export type ChatLineKind = 'user' | 'assistant' | 'tool' | 'system' | 'error';

export interface ChatLine {
  id: string;
  kind: ChatLineKind;
  text: string;
}
