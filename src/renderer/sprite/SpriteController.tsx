import { useCallback, useEffect, useRef, useState } from 'react';
import { Rocky } from './Rocky';
import { SpeechBubble } from './SpeechBubble';
import type { SpriteState, Direction } from '../../shared/state';

// Constants ported from agentrockyApp.swift.
// Mac panel was 180×140 around an 80px sprite, giving the visual sprite a 50px
// buffer at each edge. We replicate that buffer so the bounce point matches.
const SPRITE_W = 80;
const WALK_SPEED_PX_PER_SEC = 100;
const FRAME_INTERVAL_MS = 125; // 8 fps
const EDGE_PADDING = 50;

// Idle jazz scheduling — match scheduleRandomJazz() in agentrockyApp.swift
const IDLE_JAZZ_MIN_MS = 15_000;
const IDLE_JAZZ_MAX_MS = 45_000;
const IDLE_JAZZ_DURATION_MS = 2_000;

// Task-complete jazz (Phase 6, matches startJazz(duration: 3.0) in setupJazzTriggers)
const COMPLETION_JAZZ_MS = 3_000;

// Speech bubble copy (verbatim from agentrockyApp.swift — see ORIGINAL_REFERENCE)
const WORKING_BUBBLES = ['rocky building', 'rocky do big science', 'rocky save erid'];
const JAZZ_BUBBLES = ['fist my bump', 'amaze amaze amaze', 'rocky hate mark'];
const DONE_BUBBLE = 'rocky done!';

// Bubble lifetimes (Mac uses 2.5s for done, 2.0s for idle-jazz)
const DONE_BUBBLE_MS = 2_500;
const IDLE_JAZZ_BUBBLE_MS = 2_000;

const pickRandom = <T,>(arr: readonly T[]): T =>
  arr[Math.floor(Math.random() * arr.length)] as T;

interface SpeechBubbleState {
  /** Monotonic id so React remounts the bubble on each new message (re-triggers the pop animation). */
  id: number;
  text: string;
}

export function SpriteController() {
  const [state, setState] = useState<SpriteState>('walk');
  const [direction, setDirection] = useState<Direction>('right');
  const [walkFrame, setWalkFrame] = useState<0 | 1>(0);
  const [jazzFrame, setJazzFrame] = useState<0 | 1 | 2>(0);
  const [positionX, setPositionX] = useState<number>(() =>
    Math.max(EDGE_PADDING, (window.innerWidth - SPRITE_W) / 2),
  );
  const [bubble, setBubble] = useState<SpeechBubbleState | null>(null);

  // Refs for animation-loop state (avoid re-rendering on every frame).
  const directionRef = useRef<Direction>(direction);
  directionRef.current = direction;
  const positionRef = useRef<number>(positionX);
  positionRef.current = positionX;
  const stateRef = useRef<SpriteState>(state);
  stateRef.current = state;

  // Bubble auto-clear timer + monotonic id counter
  const bubbleTimerRef = useRef<number | null>(null);
  const bubbleIdRef = useRef<number>(0);

  const showBubble = useCallback((text: string, autoClearMs?: number) => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
    bubbleIdRef.current += 1;
    setBubble({ id: bubbleIdRef.current, text });
    if (autoClearMs !== undefined) {
      bubbleTimerRef.current = window.setTimeout(() => {
        bubbleTimerRef.current = null;
        setBubble(null);
      }, autoClearMs);
    }
  }, []);

  const clearBubble = useCallback(() => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
    setBubble(null);
  }, []);

  // 60fps position updates. Position freezes outside 'walk' — matches
  // updatePosition's `guard !rockyState.isJazzing && !isChatOpen`.
  useEffect(() => {
    let rafId = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      if (stateRef.current === 'walk') {
        const dir = directionRef.current === 'right' ? 1 : -1;
        let next = positionRef.current + dt * WALK_SPEED_PX_PER_SEC * dir;

        const minX = EDGE_PADDING;
        const maxX = window.innerWidth - SPRITE_W - EDGE_PADDING;

        if (next >= maxX) {
          next = maxX;
          setDirection('left');
        } else if (next <= minX) {
          next = minX;
          setDirection('right');
        }

        positionRef.current = next;
        setPositionX(next);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // 8fps sprite frame swap — walk alternates 0/1, jazz cycles 0/1/2
  useEffect(() => {
    const id = window.setInterval(() => {
      if (stateRef.current === 'jazz') {
        setJazzFrame((f) => ((f + 1) % 3) as 0 | 1 | 2);
      } else if (stateRef.current === 'walk') {
        setWalkFrame((f) => (f === 0 ? 1 : 0));
      }
    }, FRAME_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  // Random idle-jazz scheduler. Mac re-schedules unconditionally and gates
  // the trigger on `!isChatOpen`; `state === 'walk'` is the equivalent here.
  // Phase 5: also pop a JAZZ_BUBBLES line for ~2 s.
  useEffect(() => {
    let nextTimerId: number | undefined;
    let endTimerId: number | undefined;

    const schedule = () => {
      const delay =
        IDLE_JAZZ_MIN_MS + Math.random() * (IDLE_JAZZ_MAX_MS - IDLE_JAZZ_MIN_MS);
      nextTimerId = window.setTimeout(() => {
        if (stateRef.current === 'walk') {
          setJazzFrame(0);
          setState('jazz');
          showBubble(pickRandom(JAZZ_BUBBLES), IDLE_JAZZ_BUBBLE_MS);
          endTimerId = window.setTimeout(() => {
            if (stateRef.current === 'jazz') setState('walk');
          }, IDLE_JAZZ_DURATION_MS);
        }
        schedule();
      }, delay);
    };

    schedule();
    return () => {
      if (nextTimerId !== undefined) window.clearTimeout(nextTimerId);
      if (endTimerId !== undefined) window.clearTimeout(endTimerId);
    };
  }, [showBubble]);

  // Re-clamp position on resize.
  useEffect(() => {
    const onResize = () => {
      const maxX = window.innerWidth - SPRITE_W - EDGE_PADDING;
      if (positionRef.current > maxX) {
        positionRef.current = Math.max(EDGE_PADDING, maxX);
        setPositionX(positionRef.current);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Chat lifecycle from main: stand while open, return to walk when closed.
  useEffect(() => {
    const offOpen = window.rocky.onChatOpened(() => setState('stand'));
    const offClose = window.rocky.onChatClosed(() => setState('walk'));
    return () => {
      offOpen();
      offClose();
    };
  }, []);

  // Subprocess state → speech bubbles + completion jazz (Phases 5 + 6).
  // Edge-trigger on isRunning false→true and true→false.
  useEffect(() => {
    let prevRunning = false;
    let completionTimerId: number | null = null;

    const off = window.rocky.onChatState((sessionState) => {
      const wasRunning = prevRunning;
      prevRunning = sessionState.isRunning;

      if (!wasRunning && sessionState.isRunning) {
        // Subprocess just started a task — show working bubble for the duration.
        showBubble(pickRandom(WORKING_BUBBLES));
        return;
      }

      if (wasRunning && !sessionState.isRunning) {
        // Task complete — show "rocky done!" briefly + jazz for 3 s (Phase 6).
        showBubble(DONE_BUBBLE, DONE_BUBBLE_MS);

        // Mac code guards startJazz with `!isJazzing`. Same guard here.
        if (stateRef.current !== 'jazz') {
          setJazzFrame(0);
          setState('jazz');
          if (completionTimerId !== null) window.clearTimeout(completionTimerId);
          completionTimerId = window.setTimeout(() => {
            completionTimerId = null;
            if (stateRef.current === 'jazz') setState('walk');
          }, COMPLETION_JAZZ_MS);
        }
      }
    });

    return () => {
      off();
      if (completionTimerId !== null) window.clearTimeout(completionTimerId);
    };
  }, [showBubble]);

  // Cleanup bubble timer on unmount.
  useEffect(() => () => clearBubble(), [clearBubble]);

  // Hover toggles window-level click-through in main; click opens the chat.
  const hoverRef = useRef(false);
  const onPointerEnter = useCallback(() => {
    if (hoverRef.current) return;
    hoverRef.current = true;
    window.rocky.hoverEnter();
  }, []);
  const onPointerLeave = useCallback(() => {
    if (!hoverRef.current) return;
    hoverRef.current = false;
    window.rocky.hoverLeave();
  }, []);
  const onClick = useCallback(() => {
    const centerX = positionRef.current + SPRITE_W / 2;
    window.rocky.click(centerX);
  }, []);

  return (
    <div className="sprite-stage">
      {bubble && (
        <SpeechBubble
          key={bubble.id}
          text={bubble.text}
          centerX={positionX + SPRITE_W / 2}
        />
      )}
      <Rocky
        state={state}
        direction={direction}
        walkFrame={walkFrame}
        jazzFrame={jazzFrame}
        positionX={positionX}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        onClick={onClick}
      />
    </div>
  );
}
