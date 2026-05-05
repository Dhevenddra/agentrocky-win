// Line-buffered stream-JSON parser. Splits on `\n` and trims any trailing
// `\r` so it tolerates CRLF on Windows pipes (CLAUDE.md rule 5). Each
// non-blank line is JSON.parse'd; unparseable lines surface as an `ok:false`
// raw entry so the caller can show them for debugging instead of dropping
// silently (Mac code does the same).

export type ParsedLine =
  | { ok: true; value: unknown }
  | { ok: false; raw: string };

export class StreamJsonParser {
  private buffer = '';

  push(chunk: string): ParsedLine[] {
    this.buffer += chunk;
    const out: ParsedLine[] = [];
    let nl: number;
    while ((nl = this.buffer.indexOf('\n')) >= 0) {
      const raw = this.buffer.slice(0, nl);
      this.buffer = this.buffer.slice(nl + 1);
      const trimmed = raw.replace(/\r$/, '').trim();
      if (!trimmed) continue;
      try {
        out.push({ ok: true, value: JSON.parse(trimmed) });
      } catch {
        out.push({ ok: false, raw: trimmed });
      }
    }
    return out;
  }
}
