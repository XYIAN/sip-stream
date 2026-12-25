import { describe, expect, it } from 'vitest';
import { promptDue } from './care';
import { newGame, owed, player, run, withOpenCard } from './test-support';
import type { Game } from './types';

const takenSoFar = (game: Game, name: string, taken: number, due = 1): Game => ({
  ...game,
  players: game.players.map(p => (p.name === name ? { ...p, taken, owed: due } : p)),
});

describe('when a prompt is due', () => {
  it.each([
    [3, 4, null],
    [4, 5, 'water'],
    [5, 6, null],
    [4, 7, 'water'],
    [9, 10, 'stop'],
    [8, 12, 'stop'],
    [14, 15, 'water'],
    [19, 20, 'stop'],
  ])('from %i to %i sips: %s', (before, after, expected) => {
    expect(promptDue(before, after)).toBe(expected);
  });
});

describe('prompts in a game', () => {
  it('asks the player to have water, and notes the break', () => {
    const asked = run(takenSoFar(newGame(), 'Ana', 4), { type: 'take', playerId: 'p1', count: 1 });
    expect(asked.prompts).toEqual([{ playerId: 'p1', kind: 'water' }]);
    const answered = run(asked, { type: 'answer-prompt', stopSips: false });
    expect(answered.prompts).toEqual([]);
    expect(answered.log.at(-1)).toMatchObject({ kind: 'water', names: ['Ana'] });
  });

  it('lets a player stop: they stay in the game and get no more sips', () => {
    const asked = run(takenSoFar(newGame(), 'Ana', 9, 3), {
      type: 'take',
      playerId: 'p1',
      count: 1,
    });
    expect(asked.prompts[0].kind).toBe('stop');
    const stopped = run(asked, { type: 'answer-prompt', stopSips: true });
    expect(player(stopped, 'Ana')).toMatchObject({ playing: true, sipping: false, owed: 0 });
  });

  it('queues one prompt each when the whole table drinks', () => {
    const ready = takenSoFar(takenSoFar(newGame(), 'Ana', 4), 'Ben', 9);
    expect(run(ready, { type: 'take-all' }).prompts).toEqual([
      { playerId: 'p1', kind: 'water' },
      { playerId: 'p2', kind: 'stop' },
    ]);
  });

  it('never interrupts an alcohol-free game', () => {
    const game = takenSoFar(newGame({ alcoholFree: true }), 'Ana', 9);
    expect(run(game, { type: 'take', playerId: 'p1', count: 1 }).prompts).toEqual([]);
  });

  it('can go alcohol-free part way, which clears waiting prompts', () => {
    const asked = run(
      takenSoFar(newGame(), 'Ana', 4),
      { type: 'take', playerId: 'p1', count: 1 },
      { type: 'go-alcohol-free' }
    );
    expect(asked).toMatchObject({ alcoholFree: true, prompts: [] });
  });
});

describe('limits', () => {
  it('drops anything past 5 owed', () => {
    let game = newGame();
    for (let i = 0; i < 9; i++) game = run(game, { type: 'give', playerId: 'p1' });
    expect(player(game, 'Ana').owed).toBe(5);
  });

  it('gives no sips to someone playing without them', () => {
    const game = run(newGame(), { type: 'set-sipping', playerId: 'p2', sipping: false });
    const everyone = withOpenCard(game, { target: 'everyone', sips: 1 });
    expect(owed(run(everyone, { type: 'resolve', picks: [] }))).toEqual({
      Ana: 1,
      Ben: 0,
      Cal: 1,
      Dee: 1,
    });
  });

  it('lets anyone pass, without counting it as taken', () => {
    const game = run(newGame(), { type: 'give', playerId: 'p1' }, { type: 'pass', playerId: 'p1' });
    expect(player(game, 'Ana')).toMatchObject({ owed: 0, taken: 0 });
  });
});
