import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Resolve the absolute path to the Claude Code CLI on Windows.
// Per CLAUDE.md rule 4 + ADR-004: never spawn the bare name; never use shell.
// We must hand `child_process.spawn` an absolute path that exists.
//
// Common Windows install locations, in priority order:
//   1. WinGet shim directory  (`%LOCALAPPDATA%\Microsoft\WinGet\Links`)
//   2. WinGet package dir     (`%LOCALAPPDATA%\Microsoft\WinGet\Packages\<pkg>`)
//   3. Anthropic-installer    (`%LOCALAPPDATA%\Programs\claude`)
//   4. npm-global             (`%APPDATA%\npm`)
//   5. Anything on `PATH`     (final fallback — slow, list-walked)

const EXE_NAMES = ['claude.cmd', 'claude.exe', 'claude.bat'] as const;

export interface ResolveResult {
  /** Absolute path to claude executable, or null if none found. */
  path: string | null;
  /** Paths checked, in order. Useful for diagnostics in the chat error line. */
  searched: string[];
}

export function resolveClaudeCmd(): ResolveResult {
  const searched: string[] = [];

  const tryPath = (p: string): string | null => {
    searched.push(p);
    return existsSync(p) ? p : null;
  };

  const localAppData = process.env.LOCALAPPDATA;
  const appData = process.env.APPDATA;

  // 1. WinGet Links shim directory
  if (localAppData) {
    const linksDir = join(localAppData, 'Microsoft', 'WinGet', 'Links');
    for (const name of EXE_NAMES) {
      const hit = tryPath(join(linksDir, name));
      if (hit) return { path: hit, searched };
    }
  }

  // 2. WinGet Packages — glob `Anthropic.*`/`*Claude*` subdirs
  if (localAppData) {
    const packagesDir = join(localAppData, 'Microsoft', 'WinGet', 'Packages');
    if (existsSync(packagesDir)) {
      try {
        for (const entry of readdirSync(packagesDir)) {
          const lower = entry.toLowerCase();
          if (!lower.includes('claude') && !lower.includes('anthropic')) continue;
          for (const name of EXE_NAMES) {
            const hit = tryPath(join(packagesDir, entry, name));
            if (hit) return { path: hit, searched };
          }
        }
      } catch { /* ignore unreadable */ }
    }
  }

  // 3. Anthropic installer (hypothetical / forward-looking path)
  if (localAppData) {
    for (const name of EXE_NAMES) {
      const hit = tryPath(join(localAppData, 'Programs', 'claude', name));
      if (hit) return { path: hit, searched };
    }
  }

  // 4. npm-global default install
  if (appData) {
    for (const name of EXE_NAMES) {
      const hit = tryPath(join(appData, 'npm', name));
      if (hit) return { path: hit, searched };
    }
  }

  // 5. Walk PATH
  const pathEnv = process.env.PATH ?? '';
  for (const dir of pathEnv.split(';')) {
    if (!dir) continue;
    for (const name of EXE_NAMES) {
      const hit = tryPath(join(dir, name));
      if (hit) return { path: hit, searched };
    }
  }

  return { path: null, searched };
}
