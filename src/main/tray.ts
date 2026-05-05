import { Menu, Tray, app, nativeImage } from 'electron';
import { resolve } from 'node:path';

export interface TrayDeps {
  /** Toggle the sprite window's visibility. */
  onToggleSprite: () => void;
  /** True if the sprite window is currently shown. Drives the menu label. */
  isSpriteVisible: () => boolean;
  /** Quit the app (will fire `before-quit`, which stops the subprocess). */
  onQuit: () => void;
}

/**
 * System tray icon with right-click context menu.
 *
 * Single left-click toggles sprite visibility (Windows convention).
 * Right-click shows the context menu (Show/Hide Rocky · Quit).
 *
 * The tray icon is `stand.png` resized to 16 px. It lives in the source tree
 * at src/renderer/sprite/assets/sprites/stand.png, which works in dev. Phase
 * 8 (packaging) must include that file in the electron-builder bundle.
 */
export function createTray(deps: TrayDeps): Tray {
  const iconPath = resolve(
    __dirname,
    '..',
    '..',
    'src',
    'renderer',
    'sprite',
    'assets',
    'sprites',
    'stand.png',
  );
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  const tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
  tray.setToolTip('Rocky — Claude Code companion');

  const rebuildMenu = (): void => {
    const menu = Menu.buildFromTemplate([
      {
        label: deps.isSpriteVisible() ? 'Hide Rocky' : 'Show Rocky',
        click: () => {
          deps.onToggleSprite();
          rebuildMenu();
        },
      },
      { type: 'separator' },
      {
        label: `agentrocky-win v${app.getVersion()}`,
        enabled: false,
      },
      { type: 'separator' },
      {
        label: 'Quit Rocky',
        click: () => deps.onQuit(),
      },
    ]);
    tray.setContextMenu(menu);
  };

  rebuildMenu();

  tray.on('click', () => {
    deps.onToggleSprite();
    rebuildMenu();
  });

  return tray;
}
