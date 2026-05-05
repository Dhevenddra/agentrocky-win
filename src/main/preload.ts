import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/ipc-channels';
import type { ChatInit, ChatLine, ChatSessionState } from '../shared/ipc-channels';

// Sandboxed preload (contextIsolation + sandbox enabled in webPreferences).
// Bundled by esbuild via `npm run build:preload` so this file ends up
// self-contained with only `require('electron')` surviving — sandboxed
// preloads can only require a small built-in allowlist, so any other
// imports must be inlined at build time.

const bridge = {
  // Sprite-only
  hoverEnter(): void {
    ipcRenderer.send(IPC.spriteHoverEnter);
  },
  hoverLeave(): void {
    ipcRenderer.send(IPC.spriteHoverLeave);
  },
  click(spriteCenterX: number): void {
    ipcRenderer.send(IPC.spriteClick, spriteCenterX);
  },
  onChatOpened(handler: () => void): () => void {
    const wrapped = (): void => handler();
    ipcRenderer.on(IPC.chatOpened, wrapped);
    return () => ipcRenderer.removeListener(IPC.chatOpened, wrapped);
  },
  onChatClosed(handler: () => void): () => void {
    const wrapped = (): void => handler();
    ipcRenderer.on(IPC.chatClosed, wrapped);
    return () => ipcRenderer.removeListener(IPC.chatClosed, wrapped);
  },

  // Chat
  getChatInit(): Promise<ChatInit> {
    return ipcRenderer.invoke(IPC.chatGetInit) as Promise<ChatInit>;
  },
  sendChat(text: string): void {
    ipcRenderer.send(IPC.chatSend, text);
  },
  onChatMessage(handler: (line: ChatLine) => void): () => void {
    const wrapped = (_event: unknown, line: ChatLine): void => handler(line);
    ipcRenderer.on(IPC.chatMessage, wrapped);
    return () => ipcRenderer.removeListener(IPC.chatMessage, wrapped);
  },
  onChatState(handler: (state: ChatSessionState) => void): () => void {
    const wrapped = (_event: unknown, state: ChatSessionState): void => handler(state);
    ipcRenderer.on(IPC.chatState, wrapped);
    return () => ipcRenderer.removeListener(IPC.chatState, wrapped);
  },
};

contextBridge.exposeInMainWorld('rocky', bridge);
