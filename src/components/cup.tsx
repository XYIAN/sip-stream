import { useId } from 'react';
import { MAX_OWED } from '@/domain/care';

const TOP = 13;
const DEPTH = 42;

/** A player's cup. It fills as sips are owed, and is brim-full at the most anyone can owe. */
export function Cup({ owed, empty = false }: { owed: number; empty?: boolean }) {
  const clip = useId();
  const drop = DEPTH * (1 - Math.min(owed, MAX_OWED) / MAX_OWED);
  return (
    <svg className="cup" viewBox="0 0 48 60" aria-hidden="true" data-empty={empty || undefined}>
      <clipPath id={clip}>
        <path d="M5 10 L43 10 L37 55 Q24 60 11 55 Z" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect className="cup-inside" width="48" height="60" />
        <rect
          className="cup-fill"
          y={TOP}
          width="48"
          height={DEPTH + 10}
          style={{ transform: `translateY(${owed > 0 ? drop : DEPTH + 10}px)` }}
        />
      </g>
      <path className="cup-line" d="M5 10 L11 55 Q24 60 37 55 L43 10" />
      <path className="cup-line cup-ridge" d="M7.5 25 Q24 30 40.5 25 M9.5 41 Q24 46 38.5 41" />
      <ellipse className="cup-line cup-rim" cx="24" cy="10" rx="19" ry="6" />
      {empty && <path className="cup-line" d="M4 57 L44 5" />}
    </svg>
  );
}
