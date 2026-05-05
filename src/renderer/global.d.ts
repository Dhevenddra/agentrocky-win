// Renderer-side ambient types for the API exposed by src/main/preload.ts.

import type { ChatInit, ChatLine, ChatSessionState } from '../shared/ipc-channels';

export {};

declare global {
  interface RockyBridge {
    // Sprite window
    hoverEnter(): void;
    hoverLeave(): void;
    click(spriteCenterX: number): void;
    onChatOpened(handler: () => void): () => void;
    onChatClosed(handler: () => void): () => void;

    // Chat window
    getChatInit(): Promise<ChatInit>;
    sendChat(text: string): void;
    onChatMessage(handler: (line: ChatLine) => void): () => void;
    onChatState(handler: (state: ChatSessionState) => void): () => void;
  }

  interface Window {
    rocky: RockyBridge;
  }
}
