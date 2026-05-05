import { app, BrowserWindow, Tray, ipcMain, screen } from 'electron';
import { basename, resolve } from 'node:path';
import { homedir } from 'node:os';
import { IPC } from '../shared/ipc-channels';
import type { ChatInit, ChatLine, ChatSessionState } from '../shared/ipc-channels';
import { createChatWindow } from './window-manager';
import { ClaudeSession } from './claude-session';
import { createTray } from './tray';

// Sprite window: transparent, borderless, always-on-top, click-through-by-default.
// The renderer toggles pass-through off (via IPC) when the cursor enters the
// sprite hit-box, then back on when it leaves.

const STRIP_HEIGHT = 140;
const DEBUG = process.env.ROCKY_DEBUG === '1';

let spriteWindow: BrowserWindow | null = null;
let chatWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

// Single-instance lock — second `npm start` (or double-click of the eventual
// installed shortcut) just brings the existing Rocky to front instead of
// spawning a duplicate window/subprocess pair.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

const WORKING_DIR = homedir();
const WORKING_DIR_LABEL = basename(WORKING_DIR);
const session = new ClaudeSession(WORKING_DIR);

session.on('line', (line: ChatLine) => {
  if (chatWindow && !chatWindow.isDestroyed()) {
    chatWindow.webContents.send(IPC.chatMessage, line);
  }
});
session.on('state', (state: ChatSessionState) => {
  if (chatWindow && !chatWindow.isDestroyed()) {
    chatWindow.webContents.send(IPC.chatState, state);
  }
  // Sprite renderer also listens — drives speech bubbles + completion jazz.
  if (spriteWindow && !spriteWindow.isDestroyed()) {
    spriteWindow.webContents.send(IPC.chatState, state);
  }
});

function createSpriteWindow(): void {
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workArea;

  if (DEBUG) {
    console.log('[rocky] primary display bounds:', display.bounds);
    console.log('[rocky] primary display workArea:', display.workArea);
    console.log('[rocky] sprite window will be at:', {
      x, y: y + height - STRIP_HEIGHT, width, height: STRIP_HEIGHT,
    });
    console.log('[rocky] scaleFactor:', display.scaleFactor);
  }

  // Windows + transparent + focusable:false is a known bad combo: DWM
  // stops compositing the window after first paint and Rocky disappears.
  // Keep `focusable: true` and rely on `setIgnoreMouseEvents` for
  // click-through. Also: don't set a backgroundColor when transparent — an
  // explicit '#00000000' confuses DWM on some Windows configurations.
  const baseOptions = {
    x,
    y: y + height - STRIP_HEIGHT,
    width,
    height: STRIP_HEIGHT,
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: DEBUG,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: !DEBUG,
    focusable: true,
    alwaysOnTop: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: resolve(__dirname, 'preload.js'),
    },
  } as const;

  spriteWindow = new BrowserWindow(
    DEBUG
      ? { ...baseOptions, transparent: false, backgroundColor: '#ff3399' }
      : { ...baseOptions, transparent: true },
  );

  spriteWindow.setAlwaysOnTop(true, 'screen-saver');
  // setVisibleOnAllWorkspaces is a Mac-Spaces concept; on Windows it's a
  // no-op but kept for parity with the original.
  spriteWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  if (!DEBUG) {
    spriteWindow.setIgnoreMouseEvents(true, { forward: true });
  }

  const html = resolve(__dirname, '../../dist/renderer/sprite/index.html');
  void spriteWindow.loadFile(html);

  if (DEBUG) {
    spriteWindow.webContents.openDevTools({ mode: 'detach' });
  }

  spriteWindow.on('closed', () => {
    spriteWindow = null;
  });
}

function setSpriteClickThrough(passThrough: boolean): void {
  if (!spriteWindow || spriteWindow.isDestroyed()) return;
  spriteWindow.setIgnoreMouseEvents(passThrough, { forward: passThrough });
}

function isSpriteVisible(): boolean {
  return !!spriteWindow && !spriteWindow.isDestroyed() && spriteWindow.isVisible();
}

function toggleSpriteVisibility(): void {
  if (!spriteWindow || spriteWindow.isDestroyed()) return;
  if (spriteWindow.isVisible()) {
    spriteWindow.hide();
    if (chatWindow && !chatWindow.isDestroyed()) chatWindow.close();
  } else {
    spriteWindow.show();
  }
}

function openChat(spriteCenterX: number): void {
  if (chatWindow && !chatWindow.isDestroyed()) {
    // Toggle: a second click closes the chat (matches Mac
    // `state.isChatOpen.toggle()` in RockyView).
    chatWindow.close();
    return;
  }

  chatWindow = createChatWindow(spriteCenterX, {
    onClosed() {
      chatWindow = null;
      if (spriteWindow && !spriteWindow.isDestroyed()) {
        spriteWindow.webContents.send(IPC.chatClosed);
      }
    },
  });

  if (spriteWindow && !spriteWindow.isDestroyed()) {
    spriteWindow.webContents.send(IPC.chatOpened);
  }
}

function registerIpc(): void {
  ipcMain.on(IPC.spriteHoverEnter, () => setSpriteClickThrough(false));
  ipcMain.on(IPC.spriteHoverLeave, () => setSpriteClickThrough(true));
  ipcMain.on(IPC.spriteClick, (_event, spriteCenterX: number) => {
    openChat(spriteCenterX);
  });

  // Chat init: snapshot of session state + buffered history.
  ipcMain.handle(IPC.chatGetInit, (): ChatInit => ({
    workingDirLabel: WORKING_DIR_LABEL,
    state: session.getState(),
    history: session.getHistory(),
  }));

  // Chat send: pipe through to the persistent subprocess. Session is
  // responsible for echoing the prompt as a system line, gating on
  // ready/running state, and producing assistant/tool/error lines.
  ipcMain.on(IPC.chatSend, (_event, text: string) => {
    if (typeof text !== 'string') return;
    session.send(text, WORKING_DIR_LABEL);
  });
}

app.on('second-instance', () => {
  // A second invocation just resurfaces the running instance.
  if (spriteWindow && !spriteWindow.isDestroyed()) {
    if (!spriteWindow.isVisible()) spriteWindow.show();
    spriteWindow.focus();
  }
});

app.whenReady().then(() => {
  registerIpc();
  createSpriteWindow();
  session.start();
  tray = createTray({
    onToggleSprite: toggleSpriteVisibility,
    isSpriteVisible,
    onQuit: () => app.quit(),
  });
});

app.on('before-quit', () => {
  session.stop();
  if (tray) {
    tray.destroy();
    tray = null;
  }
});

// Tray-driven app: NEVER auto-quit when windows close. The chat window
// closing must not kill the subprocess (Mac parity), and Rocky being hidden
// shouldn't either. Quit happens only via the tray menu.
app.on('window-all-closed', () => {
  // intentionally empty
});
