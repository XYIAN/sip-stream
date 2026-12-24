import type { Card, Suit } from '@/domain/types';

const SUIT_MARKS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export function CardView({ card }: { card: Card }) {
  return (
    <article className="card" data-suit={card.face?.suit}>
      {card.face && (
        <p className="card-rank">
          {card.face.rank}
          <span aria-hidden="true">{SUIT_MARKS[card.face.suit]}</span>
          <span className="sr-only"> of {card.face.suit}</span>
        </p>
      )}
      <h2 className="card-title">{card.title}</h2>
      <p className="card-text">{card.text}</p>
    </article>
  );
}

export function CardBack({ left }: { left: number }) {
  return (
    <div className="card card-back">
      <p>{left === 1 ? '1 card left' : `${left} cards left`}</p>
    </div>
  );
}
