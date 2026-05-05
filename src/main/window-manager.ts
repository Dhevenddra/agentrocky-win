import { BrowserWindow, screen } from 'electron';
import { resolve } from 'node:path';

const CHAT_W = 420;
const CHAT_H = 520;
const STRIP_HEIGHT = 140;

export interface ChatWindowDeps {
  /** Called once the chat window has emitted its 'closed' event. */
  onClosed(): void;
}

/**
 * Open a popover-style chat window above the sprite, centered on the sprite's
 * screen-space center X (clamped to the work area). Closes on blur and on
 * Escape.
 */
export function createChatWindow(spriteCenterX: number, deps: ChatWindowDeps): BrowserWindow {
  const display = screen.getPrimaryDisplay();
  const work = display.workArea;

  // Anchor: bottom of chat sits at top of the sprite strip, X centered on
  // the sprite, clamped to the display.
  const desiredX = Math.round(work.x + spriteCenterX - CHAT_W / 2);
  const minX = work.x;
  const maxX = work.x + work.width - CHAT_W;
  const x = Math.max(minX, Math.min(maxX, desiredX));
  const y = work.y + work.height - STRIP_HEIGHT - CHAT_H;

  const chat = new BrowserWindow({
    x,
    y,
    width: CHAT_W,
    height: CHAT_H,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#0b0d10',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: resolve(__dirname, 'preload.js'),
    },
  });

  chat.setAlwaysOnTop(true, 'screen-saver');
  chat.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });

  const html = resolve(__dirname, '../../dist/renderer/chat/index.html');
  void chat.loadFile(html);

  // Close on blur (matches NSPopover dismiss-on-outside-click behavior).
  chat.on('blur', () => {
    if (!chat.isDestroyed()) chat.close();
  });

  // Escape closes the chat. Caught at the input layer so an empty renderer
  // (Phase 3 step 1) still responds.
  chat.webContents.on('before-input-event', (_event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape') {
      if (!chat.isDestroyed()) chat.close();
    }
  });

  chat.once('closed', () => {
    deps.onClosed();
  });

  return chat;
}
