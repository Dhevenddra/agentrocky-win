# Contributing to agentrocky-win

This is an unofficial Windows port of [itmesneha/agentrocky](https://github.com/itmesneha/agentrocky), Sneha Sarkar's macOS desktop companion. Contributions are welcome — please read this before opening a PR.

## Port philosophy

**Faithful behavior, Windows-native primitives.** The macOS original sets the bar for character, animation cadence, speech-bubble copy, chat visuals, and overall vibe. The job here is to match those *as a user perceives them*, while implementing the underlying mechanics with Windows-appropriate APIs (Electron `BrowserWindow` instead of `NSPanel`, `child_process.spawn` instead of Swift `Process`, `requestAnimationFrame` instead of `Timer.publish`, etc.).

If you have a "better idea" for how Rocky should behave, please open an issue first. Behavior changes that diverge from the original need explicit discussion. Bug fixes and Windows-platform polish don't.

## Read these before changing anything substantive

- **`docs/PORT_MAP.md`** — the Mac primitive → Windows primitive translation table. Consult this before touching anything that interacts with the OS (windowing, subprocess, taskbar, multi-monitor, DPI).
- **`docs/ORIGINAL_REFERENCE.md`** — exact filenames, behaviors, and constants from the macOS original. Treat this as ground truth for behavioral parity.
- **`docs/DECISIONS.md`** — architectural decisions (ADRs). Don't re-litigate decisions that already have an ADR; if you need to override one, write a new ADR that supersedes it.

## Tech stack (locked)

**Electron + TypeScript + React (renderer only) + Vite + electron-builder.**

Don't propose Tauri, native Win32, WPF, or another stack without an ADR in `docs/DECISIONS.md` explaining why the current stack can't do the job.

New npm dependencies need a one-line note in `docs/DECISIONS.md` explaining why the standard library or existing deps don't suffice.

## The #1 footgun: `claude.cmd` resolution

The persistent Claude Code subprocess is the heart of this app. **You must `child_process.spawn` with `shell: false` and the full absolute resolved path to `claude.cmd` / `claude.exe`.** Spawning the bare name `'claude'` on Windows fails silently or hits `ENOENT`. Resolution logic lives in [`src/main/claude-resolver.ts`](src/main/claude-resolver.ts) — extend that probe list rather than working around it.

Stream-JSON parsing must also handle CRLF line endings — Windows pipes can deliver `\r\n` even though the protocol nominally uses `\n`. See [`src/main/stream-json-parser.ts`](src/main/stream-json-parser.ts).

## Sprite art

Sprite PNGs in `src/renderer/sprite/assets/sprites/` are © Sneha Sarkar, redistributed here under the same terms as the upstream project. Don't edit, recolor, or replace them in a PR; if you want a sprite variant, fork and ship it separately.

## Out of scope (v1)

- Multi-monitor support — sprite lives on the primary display only.
- Custom characters / sprite skins.
- Settings UI, auto-update, telemetry, MCP integrations beyond what `claude` CLI ships with.

If a PR adds any of the above, expect a request to split it out and discuss in an issue first.

## Pull request checklist

1. `npm run build` succeeds.
2. Manual smoke test: `npm start`, see Rocky, open chat, send a prompt, see a response, quit via tray.
3. Behavior changes that diverge from the macOS original cite an issue and explain the rationale.
4. New ADRs (if any) follow the format in `docs/DECISIONS.md`.
