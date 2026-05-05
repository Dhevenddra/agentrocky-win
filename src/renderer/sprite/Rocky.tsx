import standUrl from './assets/sprites/stand.png';
import walkLeft1Url from './assets/sprites/walkleft1.png';
import walkLeft2Url from './assets/sprites/walkleft2.png';
import jazz1Url from './assets/sprites/jazz1.png';
import jazz2Url from './assets/sprites/jazz2.png';
import jazz3Url from './assets/sprites/jazz3.png';
import type { SpriteState, Direction } from '../../shared/state';

export const FRAMES = {
  stand: standUrl,
  walk: [walkLeft1Url, walkLeft2Url],
  jazz: [jazz1Url, jazz2Url, jazz3Url],
} as const;

interface RockyProps {
  state: SpriteState;
  direction: Direction;
  walkFrame: 0 | 1;
  jazzFrame: 0 | 1 | 2;
  positionX: number;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onClick: () => void;
}

export function Rocky({
  state,
  direction,
  walkFrame,
  jazzFrame,
  positionX,
  onPointerEnter,
  onPointerLeave,
  onClick,
}: RockyProps) {
  const src =
    state === 'stand' ? FRAMES.stand
    : state === 'jazz' ? FRAMES.jazz[jazzFrame]
    : FRAMES.walk[walkFrame];

  // Source frames face left. Mirror when moving right.
  const flipX = direction === 'right' ? -1 : 1;

  return (
    <img
      className="rocky"
      src={src}
      alt="Rocky"
      draggable={false}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
      onClick={onClick}
      style={{
        transform: `translateX(${positionX}px) scaleX(${flipX})`,
      }}
    />
  );
}
