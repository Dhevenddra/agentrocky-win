import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChatLine } from '../../shared/ipc-channels';

export function Chat() {
  const [workingDirLabel, setWorkingDirLabel] = useState<string>('');
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [input, setInput] = useState<string>('');
  const [isReady, setIsReady] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  // Subscribe FIRST so we don't miss any line that arrives between mount
  // and the init promise resolving. Dedupe by id against the snapshot.
  useEffect(() => {
    const offMessage = window.rocky.onChatMessage((line) => {
      if (seenIdsRef.current.has(line.id)) return;
      seenIdsRef.current.add(line.id);
      setLines((prev) => [...prev, line]);
    });
    const offState = window.rocky.onChatState((state) => {
      setIsReady(state.isReady);
      setIsRunning(state.isRunning);
    });
    void window.rocky.getChatInit().then((init) => {
      setWorkingDirLabel(init.workingDirLabel);
      setIsReady(init.state.isReady);
      setIsRunning(init.state.isRunning);
      const snapshot = init.history.filter((l) => !seenIdsRef.current.has(l.id));
      for (const l of snapshot) seenIdsRef.current.add(l.id);
      setLines((prev) => [...snapshot, ...prev]);
    });
    return () => {
      offMessage();
      offState();
    };
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length, isRunning]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isRunning) return;
    window.rocky.sendChat(trimmed);
    setInput('');
    inputRef.current?.focus();
  };

  return (
    <div className="chat">
      <div className="log" ref={logRef}>
        {lines.map((line) => (
          <div key={line.id} className={`line ${line.kind}`}>
            {line.text}
          </div>
        ))}
        {isRunning && <div className="cursor-block">▋</div>}
      </div>
      <div className="divider" />
      <form className="input-row" onSubmit={handleSubmit}>
        <span className="prompt-label" title={workingDirLabel}>{workingDirLabel}</span>
        <span className={`prompt-glyph${isReady ? '' : ' pending'}`}>❯</span>
        <input
          ref={inputRef}
          className="input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
        />
      </form>
    </div>
  );
}
