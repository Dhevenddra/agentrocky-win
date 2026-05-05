# DECISIONS.md

> Architectural decision records. **Append-only — never delete or rewrite past ADRs.** If a decision is superseded, write a new ADR that references and overrides the old one.
>
> Each ADR has: number, title, date, status, context, decision, consequences.

---

## ADR-001 — Tech stack: Electron + TypeScript + React + Vite

**Date:** Session 0
**Status:** Accepted

**Context:** The macOS original is ~5 Swift files using SwiftUI + NSPanel. We need to port to Windows while preserving behavior 1:1.

**Considered:**
- **Electron + TS + React + Vite** — mature subprocess management, transparent-window support, sprite/animation primitives directly portable from SwiftUI patterns to React. Larger binary (~150MB).
- **Tauri (Rust + webview)** — smaller binary (~10MB), but newer Windows transparent-window story, less mature subprocess streaming, and we'd be learning Rust mid-port.
- **Native Win32 (C++/Rust)** — best performance, deepest customization, longest path to v1.
- **WPF/.NET** — Windows-native windowing, but XAML for sprite/animation is a poor fit for the SwiftUI patterns we're translating.

**Decision:** Electron + TypeScript + React (renderer only) + Vite + electron-builder for packaging.

**Consequences:**
- Larger installer (acceptable for v1; portable `.exe` is also produced).
- Subprocess code translates almost directly from Swift `Process` to Node `child_process.spawn`.
- Sprite/animation translates directly from SwiftUI `Image` + `Timer.publish` to `<img>` + `requestAnimationFrame`.
- Tauri remains the right answer for a v2 rewrite if binary size becomes a real complaint.

---

## ADR-002 — v1 targets single primary display only

**Date:** Session 0
**Status:** Accepted

**Context:** Windows users frequently have multi-monitor setups, with the taskbar on a non-primary display. Per-display Rocky instances would be a meaningful complication.

**Decision:** v1 pins Rocky to the primary display's taskbar. Multi-monitor moves to v2.

**Consequences:**
- Simpler positioning logic in v1.
- Document this prominently in README so users on multi-mon don't file it as a bug.
- v2 design must support N windows sharing one subprocess.

---

## ADR-003 — No telemetry, ever

**Date:** Session 0
**Status:** Accepted

**Context:** Desktop companion that runs persistently and reads/writes to user's home directory.

**Decision:** Zero analytics, zero error reporting, zero phone-home. Logs are local-only.

**Consequences:** No crash insights for the maintainer. Acceptable trade-off — the app is small enough that logs the user shares are sufficient for debugging.

---

## ADR-004 — `claude.cmd` resolution must be explicit, never via shell

**Date:** Session 0 (drafted; ratify on first implementation pass)
**Status:** Accepted

**Context:** On Windows, `child_process.spawn('claude', ...)` either fails with ENOENT or invokes the shell, which is a security and reliability hazard. Claude Code installs as `claude.cmd` (Windows shim) at variable locations depending on whether it was installed via npm-global, Anthropic installer, or scoop/chocolatey.

**Decision:** A dedicated module `src/main/claude-resolver.ts` probes a known list of candidate paths and returns the first existing one. `spawn` is always called with `shell: false` and the absolute path.

**Consequences:** First-run UX must handle "Claude Code not installed" gracefully — show a chat message with install instructions instead of silently failing.

---

## ADR-005 — v1 ships unsigned

**Date:** 2026-05-05 (session 9 — Phase 8)
**Status:** Accepted

**Context:** Phase 8 produces a Windows NSIS installer + portable `.exe` via `electron-builder`. To avoid Windows SmartScreen ("Microsoft Defender SmartScreen prevented an unrecognized app from starting") on first launch, the binaries would need to be code-signed. That requires:
- An OV or EV code-signing certificate (~$200–$600/year for OV; EV is more for instant-reputation)
- A signing pipeline (could be a GitHub Action with a stored cert, or local sign on each release)
- A defined release cadence

v1 is a free hobby release with no revenue model and no wide-distribution roadmap.

**Considered:**
- **Get a code-signing certificate now.** Smoothest user experience but real money + ongoing effort for a side project that may have <10 users.
- **Use Azure Trusted Signing / SignPath / a community signing service.** Cheaper but still adds a release-pipeline dependency and most cheap services don't beat SmartScreen anyway.
- **Ship unsigned, document the SmartScreen workaround in README.** Free, takes zero ongoing effort, costs the user one-time "More info → Run anyway" friction the first time they install.

**Decision:** Ship unsigned for v1. Document the SmartScreen warning + the "More info → Run anyway" workflow prominently in `README.md`. Revisit if the project gains meaningful adoption.

**Consequences:**
- First-run SmartScreen warning every time someone downloads the `.exe` from a fresh location.
- Some corporate AV tools may quarantine unsigned executables. Out of scope to support.
- Build pipeline stays trivial — `npm run package` is the entire release process.
- v2 cost-of-signing decision can be made cleanly without unwinding any v1 commitments.

---

## ADR template (copy below this line for new ADRs)

**Date:**
**Status:** Proposed | Accepted | Superseded by ADR-YYY

**Context:**

**Decision:**

**Consequences:**
