import { describe, expect, it } from 'vitest';
import { starterCards } from './custom-deck';
import { candidates, createGame, isLastTurn, receivers } from './game';
import { KINGS_CUP_RULES, LAST_KING } from './kings-cup';
import { AT, newGame, owed, player, run, seeded, withOpenCard } from './test-support';
import type { Game, GameType, Rank } from './types';

const next = { type: 'resolve', picks: [] } as const;
const openRank = (rank: Rank, game = newGame()) => withOpenCard(game, KINGS_CUP_RULES[rank]);

describe('starting', () => {
  it('seats everyone with nothing owed, first player first', () => {
    const game = newGame();
    expect(game).toMatchObject({ turnId: 'p1', current: null, kings: 0, finishedAt: null });
    expect(game.deck).toHaveLength(52);
    expect(owed(game)).toEqual({ Ana: 0, Ben: 0, Cal: 0, Dee: 0 });
  });

  it('needs two players', () => expect(() => newGame({ names: ['Ana'] })).toThrow(/2 players/));

  it('needs five custom cards', () => {
    expect(() => newGame({ type: 'custom-deck', customCards: starterCards().slice(0, 4) })).toThrow(
      /5 cards/
    );
  });
});

describe('a turn', () => {
  it('draws the top card, once', () => {
    const game = newGame();
    const drawn = run(game, { type: 'draw' });
    expect(drawn.current).toEqual(game.deck[0]);
    expect(drawn.deck).toHaveLength(51);
    expect(run(drawn, { type: 'draw' })).toBe(drawn);
  });

  it('cannot be resolved before drawing', () => {
    const game = newGame();
    expect(run(game, next)).toBe(game);
  });

  it('passes to the next player', () => {
    const game = run(newGame(), { type: 'draw' }, next);
    expect(game).toMatchObject({ turnId: 'p2', current: null });
  });
});

describe('who gets the sips', () => {
  it('ace: everyone takes 1', () => {
    expect(owed(run(openRank('A'), next))).toEqual({ Ana: 1, Ben: 1, Cal: 1, Dee: 1 });
  });

  it('2: the person picked takes 2, never the drawer', () => {
    expect(owed(run(openRank('2'), { type: 'resolve', picks: ['p3'] })).Cal).toBe(2);
    expect(owed(run(openRank('2'), { type: 'resolve', picks: ['p1'] })).Ana).toBe(0);
  });

  it('3: the drawer takes 2', () => {
    expect(owed(run(openRank('3'), next))).toEqual({ Ana: 2, Ben: 0, Cal: 0, Dee: 0 });
  });

  it('4: one loser at most, who may be the drawer', () => {
    const game = run(openRank('4'), { type: 'resolve', picks: ['p1', 'p2'] });
    expect(owed(game)).toEqual({ Ana: 1, Ben: 0, Cal: 0, Dee: 0 });
  });

  it('6: both neighbours take 1', () => {
    expect(owed(run(openRank('6'), next))).toEqual({ Ana: 0, Ben: 1, Cal: 0, Dee: 1 });
  });

  it('jack: everyone picked takes 1, however often they were tapped', () => {
    const game = run(openRank('J'), { type: 'resolve', picks: ['p1', 'p3', 'p3', 'nobody'] });
    expect(owed(game)).toEqual({ Ana: 1, Ben: 0, Cal: 1, Dee: 0 });
  });

  it('offers only the people who can be picked', () => {
    expect(candidates(openRank('2')).map(p => p.name)).toEqual(['Ben', 'Cal', 'Dee']);
    expect(candidates(openRank('4'))).toHaveLength(4);
    expect(candidates(openRank('A'))).toEqual([]);
  });
});

describe('mates', () => {
  const mated = run(openRank('8'), { type: 'resolve', picks: ['p3'] });

  it('share sips both ways', () => {
    expect(owed(run(mated, { type: 'give', playerId: 'p1' }))).toMatchObject({ Ana: 1, Cal: 1 });
    expect(owed(run(mated, { type: 'give', playerId: 'p3' }))).toMatchObject({ Ana: 1, Cal: 1 });
  });

  it('do not double up when both are hit', () => {
    expect(owed(run(openRank('A', mated), next))).toEqual({ Ana: 1, Ben: 1, Cal: 1, Dee: 1 });
  });

  it('do not pass sips on to a mate of a mate', () => {
    const chained = run(openRank('8', { ...mated, turnId: 'p3' }), {
      type: 'resolve',
      picks: ['p4'],
    });
    expect(owed(run(chained, { type: 'give', playerId: 'p1' }))).toEqual({
      Ana: 1,
      Ben: 0,
      Cal: 1,
      Dee: 0,
    });
  });

  it('are not paired twice', () => {
    const again = run(openRank('8', { ...mated, turnId: 'p3' }), {
      type: 'resolve',
      picks: ['p1'],
    });
    expect(again.mates).toHaveLength(1);
  });
});

describe('question master and house rules', () => {
  it('queen: the title moves to the latest drawer', () => {
    const first = run(openRank('Q'), next);
    expect(first.questionMasterId).toBe('p1');
    expect(run(openRank('Q', first), next).questionMasterId).toBe('p2');
  });

  it('king: keeps the rule, or none if it is left blank', () => {
    const ruled = run(openRank('K'), { type: 'resolve', picks: [], rule: ' No first names ' });
    expect(ruled.houseRules).toEqual(['No first names']);
    expect(run(openRank('K'), { type: 'resolve', picks: [], rule: '  ' }).houseRules).toEqual([]);
  });

  it('the fourth king ends the game and clears what is owed', () => {
    const last: Game = { ...withOpenCard(newGame(), LAST_KING), kings: 4 };
    const over = run(run(last, { type: 'give', playerId: 'p1' }), next);
    expect(over.finishedAt).toBe(AT);
    expect(over.deck).toEqual([]);
    expect(player(over, 'Ana').owed).toBe(0);
  });
});

describe('taking sips', () => {
  const owing = run(openRank('3'), next);

  it('moves them from owed to taken', () => {
    const game = run(owing, { type: 'take', playerId: 'p1', count: 1 });
    expect(player(game, 'Ana')).toMatchObject({ owed: 1, taken: 1 });
  });

  it('never goes below zero', () => {
    const game = run(owing, { type: 'take', playerId: 'p1', count: 9 });
    expect(player(game, 'Ana')).toMatchObject({ owed: 0, taken: 2 });
    expect(run(game, { type: 'take', playerId: 'p1', count: 1 })).toBe(game);
  });

  it('ignores a negative or empty amount', () => {
    expect(run(owing, { type: 'take', playerId: 'p1', count: -3 })).toBe(owing);
    expect(run(owing, { type: 'take', playerId: 'p1', count: 0 })).toBe(owing);
  });
});

describe('people coming and going', () => {
  it('seats a late arrival at the end', () => {
    const game = run(newGame(), { type: 'join', name: ' Eve ', sipping: false });
    expect(player(game, 'Eve')).toMatchObject({ id: 'p5', sipping: false, taken: 0 });
  });

  it('refuses a name already at the table', () => {
    const game = newGame();
    expect(run(game, { type: 'join', name: 'ana', sipping: true })).toBe(game);
  });

  it('moves the turn on, and closes the card, when the drawer leaves', () => {
    const game = run(openRank('4'), { type: 'leave', playerId: 'p1' });
    expect(game).toMatchObject({ turnId: 'p2', current: null });
  });

  it('keeps the card open when someone else leaves', () => {
    const game = run(openRank('4'), { type: 'leave', playerId: 'p2' });
    expect(game.turnId).toBe('p1');
    expect(game.current).not.toBeNull();
  });

  it('drops the leaver from mates, question master and what is owed', () => {
    const tied: Game = { ...newGame(), mates: [['p1', 'p2']], questionMasterId: 'p2' };
    const game = run(tied, { type: 'give', playerId: 'p2' }, { type: 'leave', playerId: 'p2' });
    expect(game).toMatchObject({ mates: [], questionMasterId: null });
    expect(player(game, 'Ben')).toMatchObject({ playing: false, owed: 0 });
  });

  it('keeps at least two at the table', () => {
    const game = newGame({ names: ['Ana', 'Ben'] });
    expect(run(game, { type: 'leave', playerId: 'p1' })).toBe(game);
  });
});

describe('a whole game', () => {
  const types: GameType[] = ['kings-cup', 'never-have-i-ever', 'custom-deck'];

  it.each(types)('%s reaches an end, with counts that always add up', type => {
    for (let seed = 1; seed <= 25; seed++) {
      let game = createGame({
        type,
        players: ['Ana', 'Ben', 'Cal'].map(name => ({ name, sipping: name !== 'Cal' })),
        alcoholFree: false,
        customCards: starterCards(),
        at: AT,
        random: seeded(seed),
      });
      const seen: string[] = [];
      for (let turn = 0; turn < 60 && game.finishedAt === null; turn++) {
        game = run(game, { type: 'draw' });
        seen.push(game.current!.id);
        game = run(game, { type: 'resolve', picks: ['p2', 'p1'], rule: 'Hats on' });
        for (const { owed: due, sipping } of game.players) {
          expect(due).toBeGreaterThanOrEqual(0);
          expect(due).toBeLessThanOrEqual(5);
          if (!sipping) expect(due).toBe(0);
        }
        game = run(game, { type: 'take-all' });
      }
      expect(game.finishedAt).toBe(AT);
      expect(new Set(seen).size).toBe(seen.length);
      expect(player(game, 'Cal').taken).toBe(0);
      if (type === 'kings-cup') expect(game.kings).toBe(4);
      expect(run(game, { type: 'draw' })).toBe(game);
    }
  });
});

describe('who the table is told will get the sips', () => {
  const names = (game: Game, picks: string[] = []) =>
    receivers(game, picks).map(({ name }) => name);

  it('includes mates', () => {
    const mates = run(openRank('8'), { type: 'resolve', picks: ['p3'] });
    expect(names(openRank('3', { ...mates, turnId: 'p1' }))).toEqual(['Ana', 'Cal']);
  });

  it('leaves out anyone playing without sips or already owing the most', () => {
    const game = newGame();
    const [ana, ben, cal, dee] = game.players;
    const players = [ana, { ...ben, sipping: false }, { ...cal, owed: 5 }, dee];
    expect(names(openRank('A', { ...game, players }))).toEqual(['Ana', 'Dee']);
  });

  it('matches what then happens', () => {
    const open = openRank('J');
    const told = names(open, ['p2', 'p4']);
    const after = run(open, { type: 'resolve', picks: ['p2', 'p4'] });
    expect(after.players.filter(({ owed }) => owed > 0).map(({ name }) => name)).toEqual(told);
  });

  it('is nobody when no card is open', () => expect(names(newGame())).toEqual([]));
});

describe('coming back', () => {
  const left = run(
    newGame(),
    { type: 'give', playerId: 'p2' },
    { type: 'take', playerId: 'p2', count: 1 },
    { type: 'leave', playerId: 'p2' }
  );

  it('gives a returning player their own seat and count back', () => {
    const back = run(left, { type: 'join', name: 'ben', sipping: true });
    expect(back.players).toHaveLength(4);
    expect(player(back, 'Ben')).toMatchObject({ id: 'p2', playing: true, taken: 1, owed: 0 });
  });

  it('does not put sips back on for someone who had stopped', () => {
    const stopped = run(
      newGame(),
      { type: 'set-sipping', playerId: 'p2', sipping: false },
      { type: 'leave', playerId: 'p2' },
      { type: 'join', name: 'Ben', sipping: true }
    );
    expect(player(stopped, 'Ben').sipping).toBe(false);
  });
});

describe('the last card', () => {
  it('is the fourth king, which asks for no rule', () => {
    const [king] = newGame().deck.filter(({ face }) => face?.rank === 'K');
    const drawn = run({ ...newGame(), kings: 3, deck: [king, king] }, { type: 'draw' });
    expect(drawn.current).toMatchObject({ face: { rank: 'K' }, target: 'nobody' });
    expect(drawn.current?.special).toBeUndefined();
    expect(drawn.current?.text).toMatch(/fourth king/);
    expect(isLastTurn(drawn)).toBe(true);
  });

  it('is otherwise the one that empties the deck', () => {
    const game = newGame({ type: 'never-have-i-ever' });
    expect(isLastTurn(run(game, { type: 'draw' }))).toBe(false);
    expect(isLastTurn(run({ ...game, deck: game.deck.slice(0, 1) }, { type: 'draw' }))).toBe(true);
  });
});
