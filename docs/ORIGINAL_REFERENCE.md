# ORIGINAL_REFERENCE.md

> Ground truth: how Sneha's macOS `agentrocky` behaves. Sourced from the original README at https://github.com/itmesneha/agentrocky. **The Windows port must match this exactly unless an ADR overrides a specific item.**

## Original architecture

| File (macOS) | Purpose | Windows port equivalent |
|---|---|---|
| `agentrockyApp.swift` | App entry; 60fps walk loop, 8fps sprite anim, jazz trigger logic | `src/main/index.ts` (lifecycle) + `src/renderer/sprite/SpriteController.tsx` (animation) |
| `RockyState.swift` | Shared `@Observable` state — position, direction, chat visibility, speech bubble | `src/shared/state.ts` (types) + `src/renderer/state/rockyStore.ts` (Zustand or simple useReducer) |
| `ClaudeSession.swift` | Spawns and manages `claude` subprocess; parses stream-JSON | `src/main/claude-session.ts` |
| `RockyView.swift` | Sprite rendering, popover attachment, speech bubble overlay | `src/renderer/Rocky.tsx` |
| `ChatView.swift` | Terminal-style chat UI, scrollable, color-coded message history | `src/renderer/Chat.tsx` (in second BrowserWindow) |

## Sprite states

| State | Frames | Trigger |
|---|---|---|
| Standing | `stand.png` | Chat window is open |
| Walking | `walkleft1.png`, `walkleft2.png` (alternates at 8fps; flipped via `scaleX(-1)` for right-walk) | Default movement; bounces at screen edges |
| Jazz | `jazz1.png`, `jazz2.png`, `jazz3.png` (cycles at 8fps) | Task complete OR random idle celebration |

## Animation timing

- **Render loop:** 60 fps (`requestAnimationFrame`)
- **Sprite frame swap:** 8 fps (every 125ms)
- **Walk speed:** matches the original visual cadence — currently 100 px/sec (see `src/renderer/sprite/SpriteController.tsx`)
- **Idle jazz cadence:** random interval between **15s and 45s** when idle
- **Jazz duration:** TBD from original; document on first implementation

## Speech bubble copy (verbatim)

Working bubbles (rotate while subprocess is processing):
- "rocky building"
- "rocky do big science"

Done bubbles (on task complete):
- "rocky done!"
- "fist my bump"

> **Do not change this copy.** It's part of the character. New bubbles should be raised as an issue or PR for discussion before merging.

## Chat window

- **Size:** 420×520
- **Theme:** dark
- **Color coding:**
  - Green — assistant responses
  - Cyan — tool calls
  - Red — errors
- **Persistence:** subprocess survives chat window open/close — chat is just a view

## Subprocess invocation

Original command (verbatim):
```
claude -p --output-format stream-json --input-format stream-json --verbose --dangerously-skip-permissions
```

**Working directory:** user's home (`~` on Mac → `os.homedir()` on Windows).

**Stream protocol:** newline-delimited JSON over stdin/stdout.

## Window behavior

- Floating, transparent, borderless, always on top
- Visible on every Space (Mac) → every virtual desktop (Windows)
- No Dock icon (Mac) → no taskbar icon (Windows); tray icon for control
- Hit-testing: only the sprite itself receives clicks; rest of window is click-through

## What we know we don't know yet

These come from the README only; we'll fill them in by reading the Swift source after Phase 1 lands a working sprite:

- [ ] Exact walk speed (px/sec)
- [ ] Exact jazz cycle timing
- [ ] How long a speech bubble stays up
- [ ] Whether speech bubble has a fade animation
- [ ] Sprite pixel dimensions (assume ~64×64 until measured)
- [ ] Z-order behavior when chat window is also open

When in doubt, **ask the user to clone the original side-by-side and compare visually.**
