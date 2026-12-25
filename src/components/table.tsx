'use client';

import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { useRef, useState } from 'react';
import { MAX_OWED } from '@/domain/care';
import { candidates, isLastTurn, MAX_RULE, picksMany, receivers } from '@/domain/game';
import { MIN_PLAYERS, nextPlayer, playing } from '@/domain/players';
import type { Game } from '@/domain/types';
import { GAME_NAMES, listNames, sips } from '@/domain/wording';
import { useAppData } from '@/state/app-data-provider';
import { useFocusAfter } from '@/state/use-focus-after';
import { CardBack, CardView } from './card-view';
import { CareNotice } from './care-notice';
import { GameMenu } from './game-menu';
import { PlayerSheet } from './player-sheet';
import { PlayerTile } from './player-tile';
import { Screen } from './screen';
import { TableNotes } from './table-notes';

export function Table({ game }: { game: Game }) {
  const { act, undo, canUndo } = useAppData();
  const [picks, setPicks] = useState<string[]>([]);
  const [rule, setRule] = useState('');
  const [openPlayerId, setOpenPlayerId] = useState('');
  const [playerOpen, setPlayerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const mainButton = useRef<HTMLButtonElement>(null);

  const { current } = game;
  const seated = playing(game.players);
  const nameOf = (id: string) => seated.find(player => player.id === id)?.name ?? '';
  const turnName = nameOf(game.turnId);
  const allowed = new Set(candidates(game).map(player => player.id));
  const picking = allowed.size > 0;
  const asksForRule = current?.special === 'house-rule';
  const openedPlayer = seated.find(player => player.id === openPlayerId);
  const anyoneOwes = seated.some(player => player.owed > 0);

  useFocusAfter(openedPlayer !== undefined, mainButton);
  useFocusAfter(game.prompts.length > 0, mainButton);

  function togglePick(id: string) {
    const without = picks.filter(pick => pick !== id);
    if (without.length < picks.length) setPicks(without);
    else setPicks(current && picksMany(current) ? [...picks, id] : [id]);
  }

  function openPlayer(id: string) {
    setOpenPlayerId(id);
    setPlayerOpen(true);
  }

  function clearChoices() {
    setPicks([]);
    setRule('');
  }

  function endTurn() {
    act({ type: 'resolve', picks, rule });
    clearChoices();
  }

  function outcome(): string {
    if (!current) return '';
    if (current.special === 'mate') {
      return picks.length > 0 ? `${turnName} and ${nameOf(picks[0])} are mates.` : 'Pick a mate.';
    }
    if (picking && picks.length === 0) {
      return picksMany(current) ? 'Tap everyone it applies to.' : 'Tap who it is.';
    }
    if (current.sips === 0) return '';
    const getting = receivers(game, picks);
    if (getting.length === 0) return 'No sips to give this time.';
    const told = `${sips(current.sips)} for ${listNames(getting.map(({ name }) => name))}.`;
    const capped = getting.some(({ owed }) => owed + current.sips > MAX_OWED);
    return capped ? `${told} Nobody owes more than ${MAX_OWED}.` : told;
  }

  return (
    <Screen
      layout="table"
      title={GAME_NAMES[game.type]}
      tools={
        <>
          <Button
            className="icon-button"
            icon="pi pi-undo"
            aria-label="Undo"
            disabled={!canUndo}
            onClick={() => {
              undo();
              clearChoices();
            }}
          />
          <Button
            className="icon-button"
            icon="pi pi-ellipsis-v"
            aria-label="Game menu"
            onClick={() => setMenuOpen(true)}
          />
        </>
      }
      actions={
        <>
          {!current && anyoneOwes && (
            <Button
              className="button"
              label="Everyone took theirs"
              onClick={() => {
                act({ type: 'take-all' });
                mainButton.current?.focus();
              }}
            />
          )}
          <button
            ref={mainButton}
            type="button"
            className="button button-primary"
            onClick={current ? endTurn : () => act({ type: 'draw' })}
          >
            {!current
              ? 'Draw a card'
              : isLastTurn(game)
                ? 'Finish the game'
                : `Done. ${nextPlayer(game.players, game.turnId).name} is next`}
          </button>
        </>
      }
    >
      <div className="table-card">
        <div role="status" className="turn">
          <p>
            <span className="turn-name">{turnName}</span>, it is your turn
          </p>
          {current ? (
            <CardView key={current.id} card={current} />
          ) : (
            <CardBack left={game.deck.length} />
          )}
        </div>

        {asksForRule && (
          <div>
            <label htmlFor="house-rule" className="label">
              Your rule
            </label>
            <InputText
              id="house-rule"
              className="input"
              value={rule}
              maxLength={MAX_RULE}
              autoComplete="off"
              onChange={event => setRule(event.target.value)}
            />
          </div>
        )}

        {!current && <p className="muted">Tap a name to give, take or pass on sips.</p>}
        <p className="outcome" aria-live="polite">
          {outcome()}
        </p>
      </div>

      <div className="table-players">
        <div className="tiles" role="group" aria-label={picking ? 'Who is it?' : 'Players'}>
          {seated.map(player => (
            <PlayerTile
              key={player.id}
              player={player}
              isTurn={player.id === game.turnId}
              pick={
                picking
                  ? { chosen: picks.includes(player.id), allowed: allowed.has(player.id) }
                  : undefined
              }
              onPress={() => (picking ? togglePick(player.id) : openPlayer(player.id))}
            />
          ))}
        </div>

        <TableNotes game={game} />
      </div>

      <PlayerSheet
        player={openedPlayer}
        open={playerOpen}
        canLeave={seated.length > MIN_PLAYERS}
        act={act}
        onClose={() => setPlayerOpen(false)}
      />
      <GameMenu game={game} open={menuOpen} act={act} onClose={() => setMenuOpen(false)} />
      <CareNotice game={game} onAnswer={stopSips => act({ type: 'answer-prompt', stopSips })} />
    </Screen>
  );
}
