import type { Card, Suit } from '@/domain/types';

const SUIT_PATHS: Record<Suit, string> = {
  spades:
    'M50 6 C62 28 92 40 92 64 C92 80 72 88 58 74 C59 84 63 91 69 96 L31 96 C37 91 41 84 42 74 C28 88 8 80 8 64 C8 40 38 28 50 6 Z',
  hearts: 'M50 94 C36 74 6 56 6 32 C6 8 38 2 50 26 C62 2 94 8 94 32 C94 56 64 74 50 94 Z',
  diamonds: 'M50 3 C60 22 74 38 90 50 C74 62 60 78 50 97 C40 78 26 62 10 50 C26 38 40 22 50 3 Z',
  clubs:
    'M50 5 C68 5 76 24 65 38 C82 32 95 44 93 59 C91 76 70 82 57 70 C58 82 62 91 69 96 L31 96 C38 91 42 82 43 70 C30 82 9 76 7 59 C5 44 18 32 35 38 C24 24 32 5 50 5 Z',
};

function SuitMark({ suit }: { suit: Suit }) {
  return (
    <svg className="card-suit" viewBox="0 0 100 100" aria-hidden="true">
      <path d={SUIT_PATHS[suit]} />
    </svg>
  );
}

export function CardView({ card }: { card: Card }) {
  const { face, title, text } = card;
  const statement = !face && title !== text;
  return (
    <article className="card card-front" data-suit={face?.suit}>
      {face && (
        <>
          <p className="card-rank">
            {face.rank}
            <span className="sr-only"> of {face.suit}</span>
          </p>
          <SuitMark suit={face.suit} />
        </>
      )}
      <div className="card-words">
        <h2 className={statement ? 'card-kicker' : 'card-title'}>{title}</h2>
        <p className={statement ? 'card-statement' : 'card-text'}>{text}</p>
      </div>
    </article>
  );
}

export function CardBack({ left }: { left: number }) {
  return (
    <div className="card card-back">
      <p className="card-left">
        <strong>{left}</strong> {left === 1 ? 'card left' : 'cards left'}
      </p>
    </div>
  );
}
