'use client';

import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { useState, type FormEvent } from 'react';
import {
  customCardProblem,
  MAX_CARD_SIPS,
  MAX_CARD_TEXT,
  TARGET_LABELS,
} from '@/domain/custom-deck';
import type { CustomCard, Target } from '@/domain/types';
import { sips } from '@/domain/wording';

interface CardFormProps {
  card: CustomCard | null;
  onSave: (card: Omit<CustomCard, 'id'>) => void;
  onDelete?: () => void;
}

const SIP_CHOICES = Array.from({ length: MAX_CARD_SIPS }, (_, index) => index + 1);

export function CardForm({ card, onSave, onDelete }: CardFormProps) {
  const [text, setText] = useState(card?.text ?? '');
  const [target, setTarget] = useState<Target>(card?.target ?? 'drawer');
  const [count, setCount] = useState(card?.sips || 1);
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = { text: text.trim(), target, sips: target === 'nobody' ? 0 : count };
    const found = customCardProblem(next);
    setProblem(found);
    if (!found) onSave(next);
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div>
        <label htmlFor="card-text" className="label">
          What the card says
        </label>
        <InputText
          id="card-text"
          className="input"
          value={text}
          maxLength={MAX_CARD_TEXT}
          autoComplete="off"
          aria-invalid={problem !== null}
          aria-describedby={problem ? 'card-text-problem' : undefined}
          onChange={event => setText(event.target.value)}
        />
        <p id="card-text-problem" className="problem" role="alert">
          {problem}
        </p>
      </div>
      <div>
        <label htmlFor="card-target" className="label">
          Who takes the sips
        </label>
        <select
          id="card-target"
          className="input"
          value={target}
          onChange={event => setTarget(event.target.value as Target)}
        >
          {Object.entries(TARGET_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {target !== 'nobody' && (
        <div>
          <label htmlFor="card-sips" className="label">
            How many
          </label>
          <select
            id="card-sips"
            className="input"
            value={count}
            onChange={event => setCount(Number(event.target.value))}
          >
            {SIP_CHOICES.map(choice => (
              <option key={choice} value={choice}>
                {sips(choice)}
              </option>
            ))}
          </select>
        </div>
      )}
      <Button type="submit" className="button button-primary" label="Save card" />
      {onDelete && (
        <Button
          type="button"
          className="button button-quiet"
          label="Delete card"
          onClick={onDelete}
        />
      )}
    </form>
  );
}
