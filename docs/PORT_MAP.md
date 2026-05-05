# PORT_MAP.md

> Mac primitive → Windows primitive. **Consult before writing any code that touches the OS.**

## Windowing

| Concern | macOS (original) | Windows (this port) |
|---|---|---|
| Floating sprite window | `NSPanel`, transparent, borderless, on every Space | `BrowserWindow({ transparent: true, frame: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, resizable: false })` |
| Always-on-top above everything | `NSPanel` floating level | `win.setAlwaysOnTop(true, 'screen-saver')` |
| Visible on all virtual desktops | `collectionBehavior = .canJoinAllSpaces` | `win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false })` |
| No icon in taskbar | `LSUIElement = true` | `skipTaskbar: true` + tray icon for control |
| Click-through outside sprite | NSPanel hit-testing | `win.setIgnoreMouseEvents(true, { forward: true })` toggled by renderer hover detection |

## Positioning

| Concern | macOS | Windows |
|---|---|---|
| "Top of the Dock" anchor | Read Dock height + position from system | Read taskbar rect via `screen.getPrimaryDisplay().workArea` (gives the area NOT covered by taskbar). Sprite Y = `workArea.y + workArea.height - SPRITE_HEIGHT - PADDING`. |
| Taskbar can be top/left/right | N/A on Mac | Compare `workArea` to `bounds` to detect taskbar edge. v1: handle bottom (most common); top/left/right log a warning and fall back to bottom-of-screen. |
| Display change | `NSScreen.didChangeNotification` | `screen.on('display-metrics-changed', handler)` — recompute Y, clamp X |
| DPI scaling | Automatic | Sprite size is in CSS pixels; `image-rendering: pixelated` keeps sprite crisp. Test at 100/125/150/175/200%. |

## Subprocess (the `claude` CLI)

| Concern | macOS | Windows |
|---|---|---|
| Binary location | `~/.local/bin/claude`, `~/.npm-global/bin/claude`, `/opt/homebrew/bin/claude`, `/usr/local/bin/claude`, `/usr/bin/claude` | `%APPDATA%\npm\claude.cmd`, `%LOCALAPPDATA%\Programs\claude\claude.cmd`, `%LOCALAPPDATA%\Microsoft\WinGet\Packages\...claude.cmd`, anything on `PATH` ending in `claude.cmd` |
| Spawn API | `Process` + `Pipe` | `child_process.spawn(absPath, args, { shell: false, stdio: ['pipe','pipe','pipe'] })` |
| **CRITICAL** | — | Never `spawn('claude', ...)`. Never `shell: true`. Always full absolute path to `claude.cmd`. |
| Args | `-p --output-format stream-json --input-format stream-json --verbose --dangerously-skip-permissions` | Same args, exact. |
| Working directory | `~` (user home) | `os.homedir()` — works the same |
| Line endings on stdout | `\n` | Can be `\r\n`. Split on `\n`, `trim()` each line before JSON.parse. |
| UTF-8 | Default | Set explicitly: `child.stdout.setEncoding('utf8')`, `child.stdin.setDefaultEncoding('utf8')`. On Windows, also set `chcp 65001` is **not** needed when stdio is in pipe mode — but if we ever shell out, beware. |

## Sprite & animation

| Concern | macOS | Windows |
|---|---|---|
| Sprite asset | `.png` in Xcode asset catalog | `.png` in `src/renderer/assets/sprites/` — same files, copied verbatim from original |
| Render | SwiftUI `Image(...)` | `<img src="...">` with `image-rendering: pixelated; image-rendering: crisp-edges;` |
| Direction flip | SwiftUI `.scaleEffect(x: -1)` | CSS `transform: scaleX(-1)` |
| 60fps walk loop | `Timer.publish(every: 1/60)` | `requestAnimationFrame` in renderer |
| 8fps sprite swap | Separate timer at 1/8 | `setInterval(swap, 125)` is fine (it's a UI tick, not a render tick) |
| Speech bubble overlay | SwiftUI `.overlay()` | Absolute-positioned `<div>` in same renderer |

## Chat window

| Concern | macOS | Windows |
|---|---|---|
| Popover anchored to sprite | `NSPopover` attached to sprite view | Second `BrowserWindow`, positioned via `setBounds({x: spriteX, y: spriteY - 520, width: 420, height: 520})`, `alwaysOnTop: true`, `frame: false` |
| Closes on outside click | NSPopover behavior | Listen for `blur` on chat window → hide. Esc key → hide. |
| Subprocess persistence | NSPopover lifecycle decoupled from subprocess | Same — subprocess lives in main process; chat window is just a view onto its event stream |

## Tray & quit

| Concern | macOS | Windows |
|---|---|---|
| Menu bar item | `NSStatusBar` | `Tray` with context menu: Show/Hide Rocky, Open Chat, Quit |
| Quit | Cmd+Q from any window | Tray → Quit (Alt+F4 on chat window only hides it) |

## Packaging

| Concern | macOS | Windows |
|---|---|---|
| Build | Xcode → `.app` | `electron-builder` → NSIS installer + portable `.exe` |
| Signing | Developer ID | v1: unsigned (user will see SmartScreen warning — document in README). v2: code signing certificate. |
| Auto-launch | LaunchAgent | `app.setLoginItemSettings({ openAtLogin: true })` — but **off by default**; user toggles via tray menu (deferred to v2). |
