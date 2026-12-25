'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from 'primereact/button';
import { useState } from 'react';
import { MIN_CUSTOM_CARDS } from '@/domain/custom-deck';
import { createGame, type NewPlayer } from '@/domain/game';
import { MIN_PLAYERS } from '@/domain/players';
import type { GameType } from '@/domain/types';
import { GAME_NAMES, wording } from '@/domain/wording';
import { startGame, type AppData } from '@/storage/app-data';
import { useAppData } from '@/state/app-data-provider';
import { NameForm } from './name-form';
import { Screen } from './screen';

const BLURBS: Record<GameType, string> = {
  'kings-cup': 'A full deck, a rule for every card. Over at the fourth king.',
  'never-have-i-ever': 'Read it out. Everyone who has done it takes a sip.',
  'custom-deck': 'Your own cards, your own rules.',
};

export function SetupForm({ data }: { data: AppData }) {
  const { update } = useAppData();
  const router = useRouter();
  const alcoholFreeOnly = data.audience !== 'adults';
  const [type, setType] = useState<GameType>(data.game?.type ?? 'kings-cup');
  const [players, setPlayers] = useState<NewPlayer[]>(data.roster);
  const [wantsAlcoholFree, setWantsAlcoholFree] = useState(data.game?.alcoholFree ?? false);
  const alcoholFree = alcoholFreeOnly || wantsAlcoholFree;

  const missingPlayers = MIN_PLAYERS - players.length;
  const missingCards =
    type === 'custom-deck' ? Math.max(0, MIN_CUSTOM_CARDS - data.customCards.length) : 0;
  const blocker =
    missingPlayers > 0
      ? `Add ${missingPlayers === 1 ? '1 more player' : `${missingPlayers} players`} to start.`
      : missingCards > 0
        ? `Your deck needs ${missingCards} more ${missingCards === 1 ? 'card' : 'cards'}.`
        : null;

  function changePlayer(name: string, sipping: boolean) {
    setPlayers(players.map(player => (player.name === name ? { name, sipping } : player)));
  }

  function start() {
    if (blocker) return;
    const at = Date.now();
    const game = createGame({
      type,
      players,
      alcoholFree,
      customCards: data.customCards,
      at,
      random: Math.random,
    });
    update(current => startGame(current, game, at));
    router.push('/play');
  }

  return (
    <Screen
      title="New game"
      actions={
        <>
          {blocker && (
            <p id="blocker" className="action-note">
              {blocker}
            </p>
          )}
          <Button
            className="button button-primary"
            label="Start the game"
            disabled={blocker !== null}
            aria-describedby={blocker ? 'blocker' : undefined}
            onClick={start}
          />
        </>
      }
    >
      <fieldset className="choices">
        <legend className="legend">Game</legend>
        {(Object.keys(GAME_NAMES) as GameType[]).map(option => (
          <label key={option} className="choice">
            <input
              type="radio"
              name="game"
              checked={type === option}
              onChange={() => setType(option)}
            />
            <span>
              <strong>{GAME_NAMES[option]}</strong>
              <small>{BLURBS[option]}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {type === 'custom-deck' && (
        <Link href="/deck" className="text-link">
          Change your cards ({data.customCards.length})
        </Link>
      )}

      <section aria-labelledby="players-heading">
        <h2 id="players-heading" className="legend">
          Players
        </h2>
        <NameForm
          taken={players.map(player => player.name)}
          onAdd={name => setPlayers([...players, { name, sipping: true }])}
        />
        <ul className="rows">
          {players.map(({ name, sipping }) => (
            <li key={name} className="row">
              <span className="row-name">{name}</span>
              <label className="check">
                <input
                  type="checkbox"
                  checked={sipping}
                  aria-label={`${name} takes sips`}
                  onChange={event => changePlayer(name, event.target.checked)}
                />
                <span aria-hidden="true">Sips</span>
              </label>
              <Button
                className="icon-button"
                icon="pi pi-times"
                aria-label={`Remove ${name}`}
                onClick={() => setPlayers(players.filter(player => player.name !== name))}
              />
            </li>
          ))}
        </ul>
        {players.length > 0 && (
          <p className="muted">Turn sips off for anyone who just wants to play.</p>
        )}
      </section>

      <fieldset className="choices">
        <legend className="legend">Drinks</legend>
        {[false, true].map(option => (
          <label key={String(option)} className="choice">
            <input
              type="radio"
              name="drinks"
              checked={alcoholFree === option}
              disabled={alcoholFreeOnly && !option}
              onChange={() => setWantsAlcoholFree(option)}
            />
            <span>
              <strong>{wording(option).mode}</strong>
              <small>{wording(option).sipHint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {alcoholFreeOnly && (
        <Button
          className="button button-quiet"
          label="Change my answer about age"
          onClick={() => update(current => ({ ...current, audience: null }))}
        />
      )}

      {data.game && !data.game.finishedAt && (
        <p className="notice">Starting ends the {GAME_NAMES[data.game.type]} you have going.</p>
      )}
    </Screen>
  );
}
