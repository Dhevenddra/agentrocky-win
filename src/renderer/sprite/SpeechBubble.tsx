interface SpeechBubbleProps {
  text: string;
  /** Sprite center X in window-client coordinates (px). */
  centerX: number;
}

export function SpeechBubble({ text, centerX }: SpeechBubbleProps) {
  return (
    <div className="speech-bubble" style={{ left: `${centerX}px` }}>
      <span>{text}</span>
    </div>
  );
}
