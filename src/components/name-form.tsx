'use client';

import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { useRef, useState, type FormEvent } from 'react';
import { MAX_NAME, nameProblem } from '@/domain/players';

interface NameFormProps {
  taken: string[];
  onAdd: (name: string) => void;
}

export function NameForm({ taken, onAdd }: NameFormProps) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = nameProblem(name, taken);
    setProblem(found);
    if (!found) {
      onAdd(name.trim());
      setName('');
    }
    input.current?.focus();
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="player-name" className="label">
        Player name
      </label>
      <div className="field-row">
        <InputText
          ref={input}
          id="player-name"
          className="input"
          value={name}
          maxLength={MAX_NAME}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          aria-invalid={problem !== null}
          aria-describedby={problem ? 'player-name-problem' : undefined}
          onChange={event => {
            setName(event.target.value);
            setProblem(null);
          }}
        />
        <Button type="submit" className="button" label="Add" />
      </div>
      <p id="player-name-problem" className="problem" role="alert">
        {problem}
      </p>
    </form>
  );
}
