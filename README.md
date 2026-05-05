# agentrocky-win

A Windows port of [itmesneha/agentrocky](https://github.com/itmesneha/agentrocky) — a desktop companion that puts an animated pixel-art character (Rocky) on your taskbar, powered by [Claude Code](https://claude.ai/code).

Rocky walks back and forth along your taskbar. Click him to open a retro terminal-style chat window and talk to Claude directly. When a task finishes, he celebrates with a jazz dance.

> **Status:** v1 shipped — installer + portable `.exe` available.

---

## Requirements

- Windows 10 or 11
- [Claude Code CLI](https://claude.ai/code) installed and **logged in** (`claude /login` once from any terminal). agentrocky uses your existing Pro/Max subscription's OAuth credentials at `~/.claude/.credentials.json` — no separate API key.

## Install (end users)

1. Download `agentrocky Setup 0.1.0.exe` (NSIS installer) **or** `agentrocky-0.1.0-portable.exe` (single self-contained executable, no install needed) from the latest release.
2. Run it. **Windows SmartScreen** will warn you because the binary is unsigned (see ADR-005). Click **More info → Run anyway**.
3. Rocky appears walking along the bottom of your screen. Click him to chat.

## Run from source (developers)

```powershell
git clone <this repo>
cd agentrocky-win
npm install
npm start
```

## Build a packaged release

```powershell
npm run package
```

Produces in `release/`:
- `agentrocky Setup 0.1.0.exe` — NSIS installer (~84 MB)
- `agentrocky-0.1.0-portable.exe` — single self-contained executable

## Quitting

A **system tray icon** (a tiny Rocky near your clock) controls the app:

- **Single left-click** the tray icon → toggle Rocky's visibility.
- **Right-click** the tray icon → context menu with **Show / Hide Rocky** and **Quit Rocky**.

Quitting via the tray cleanly stops the persistent Claude Code subprocess.

## Sprite states

| State | Frames | Trigger |
|---|---|---|
| Standing | `stand.png` | Chat window is open |
| Walking | `walkleft1.png`, `walkleft2.png` | Default; bounces at screen edges |
| Jazz | `jazz1.png`, `jazz2.png`, `jazz3.png` | Task complete (3 s) or random idle (every 15–45 s, 2 s) |

## v1 scope

- **Single primary display only** (multi-monitor is v2 — see `docs/DECISIONS.md` ADR-002)
- **No telemetry, ever** (ADR-003)
- **Tech stack:** Electron + TypeScript + React + Vite (ADR-001)
- **Unsigned binaries** — SmartScreen warning expected on first run (ADR-005)

For full behavior catalog see `docs/ORIGINAL_REFERENCE.md`. For Mac→Windows translation notes see `docs/PORT_MAP.md`.

## License

Same as the upstream `itmesneha/agentrocky` project. Sprite art © Sneha.
