'use client';

import { Button } from 'primereact/button';
import { useState } from 'react';
import { CardForm } from '@/components/card-form';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { MAX_CUSTOM_CARDS, starterCards, TARGET_LABELS } from '@/domain/custom-deck';
import type { CustomCard } from '@/domain/types';
import { sips } from '@/domain/wording';
import { useAppData } from '@/state/app-data-provider';

export default function DeckPage() {
  const { data, update } = useAppData();
  const [editing, setEditing] = useState<CustomCard | 'new' | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const cards = data?.customCards ?? [];
  const setCards = (change: (cards: CustomCard[]) => CustomCard[]) =>
    update(current => ({ ...current, customCards: change(current.customCards) }));

  function save(card: Omit<CustomCard, 'id'>) {
    if (editing === 'new') {
      setCards(current => [{ ...card, id: `card-${Date.now()}` }, ...current]);
    } else if (editing) {
      setCards(current => current.map(old => (old.id === editing.id ? { ...old, ...card } : old)));
    }
    setEditing(null);
  }

  function remove(id: string) {
    setCards(current => current.filter(card => card.id !== id));
    setEditing(null);
  }

  return (
    <Screen
      title="Your cards"
      actions={
        <Button
          className="button button-primary"
          label="Add a card"
          disabled={!data || cards.length >= MAX_CUSTOM_CARDS}
          onClick={() => setEditing('new')}
        />
      }
    >
      <p className="muted">These are the cards for Custom Deck. Tap one to change it.</p>
      <ul className="rows">
        {cards.map(card => (
          <li key={card.id}>
            <button type="button" className="card-row" onClick={() => setEditing(card)}>
              <span>{card.text}</span>
              <small className="muted">
                {TARGET_LABELS[card.target]}
                {card.target !== 'nobody' && `, ${sips(card.sips)}`}
              </small>
            </button>
          </li>
        ))}
      </ul>
      {data && (
        <Button
          className="button button-quiet"
          label="Go back to the starter cards"
          onClick={() => setConfirmReset(true)}
        />
      )}

      <Sheet
        title={editing === 'new' ? 'New card' : 'Change card'}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <CardForm
            card={editing === 'new' ? null : editing}
            onSave={save}
            onDelete={editing === 'new' ? undefined : () => remove(editing.id)}
          />
        )}
      </Sheet>
      <Sheet title="Replace your cards?" open={confirmReset} onClose={() => setConfirmReset(false)}>
        <p>Your own cards are deleted and the starter cards come back.</p>
        <div className="stack">
          <Button
            className="button button-primary"
            label="Replace them"
            onClick={() => {
              setCards(starterCards);
              setConfirmReset(false);
            }}
          />
          <Button className="button" label="Keep mine" onClick={() => setConfirmReset(false)} />
        </div>
      </Sheet>
    </Screen>
  );
}
