import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame, run } from '@/domain/test-support';
import {
  clearFinishedGames,
  emptyData,
  finishedGames,
  MAX_PAST_GAMES,
  startGame,
  withGame,
  type AppData,
} from './app-data';
import { DATA_KEY, localAppStorage, UNREADABLE_KEY } from './local-storage';

class FakeBrowser extends EventTarget {
  items = new Map<string, string>();
  localStorage = {
    getItem: (key: string) => this.items.get(key) ?? null,
    setItem: (key: string, value: string) => void this.items.set(key, value),
  } as Storage;
}

let browser: FakeBrowser;
beforeEach(() => {
  browser = new FakeBrowser();
});

const played = () => run(newGame(), { type: 'draw' }, { type: 'resolve', picks: ['p2'] });

describe('local storage', () => {
  it('has nothing on a first visit', async () => {
    expect(await localAppStorage(browser).load()).toBeNull();
  });

  it('gives back exactly what was saved, mid-game', async () => {
    const data: AppData = {
      ...emptyData(),
      audience: 'adults',
      game: run(played(), { type: 'draw' }),
    };
    await localAppStorage(browser).save(data);
    expect(await localAppStorage(browser).load()).toEqual(data);
  });

  const broken: [string, string][] = [
    ['not JSON', '{oops'],
    ['a version that never was', JSON.stringify({ ...emptyData(), version: 0 })],
    ['a missing part', JSON.stringify({ version: 1 })],
    [
      'a turn that belongs to nobody',
      JSON.stringify({ ...emptyData(), game: { ...newGame(), turnId: 'p9' } }),
    ],
  ];
  it.each(broken)('sets aside %s and starts fresh', async (_, raw) => {
    browser.items.set(DATA_KEY, raw);
    expect(await localAppStorage(browser).load()).toBeNull();
    expect(browser.items.get(UNREADABLE_KEY)).toBe(raw);
  });

  it('leaves data from a newer version alone', async () => {
    const newer = JSON.stringify({ version: 2, players: 'in some new shape' });
    browser.items.set(DATA_KEY, newer);
    const storage = localAppStorage(browser);
    expect(await storage.load()).toBeNull();
    await expect(storage.save(emptyData())).rejects.toThrow('newer');
    expect([...browser.items]).toEqual([[DATA_KEY, newer]]);
  });

  it('can save over data it could not read, which is set aside by then', async () => {
    browser.items.set(DATA_KEY, '{oops');
    await localAppStorage(browser).load();
    await localAppStorage(browser).save(emptyData());
    expect(await localAppStorage(browser).load()).toEqual(emptyData());
  });

  it('reports a failed save', async () => {
    browser.localStorage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    await expect(localAppStorage(browser).save(emptyData())).rejects.toThrow('Quota');
  });

  it('hears changes from another tab until told to stop', () => {
    const onChange = vi.fn();
    const stop = localAppStorage(browser).subscribe(onChange);
    const change = (key: string, newValue: string | null) =>
      browser.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }));

    change('something-else', JSON.stringify(emptyData()));
    change(DATA_KEY, 'junk');
    change(DATA_KEY, null);
    expect(onChange).not.toHaveBeenCalled();

    change(DATA_KEY, JSON.stringify(emptyData()));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(emptyData());
    stop();
    change(DATA_KEY, JSON.stringify(emptyData()));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('games on the table and in the past', () => {
  it('ends the old game and keeps it when a new one starts', () => {
    const data = startGame({ ...emptyData(), game: played() }, newGame(), 5_000);
    expect(data.past).toHaveLength(1);
    expect(data.past[0].finishedAt).toBe(5_000);
    expect(data.game?.finishedAt).toBeNull();
    expect(data.roster.map(player => player.name)).toEqual(['Ana', 'Ben', 'Cal', 'Dee']);
  });

  it('does not keep a game nobody played', () => {
    expect(startGame({ ...emptyData(), game: newGame() }, newGame(), 5_000).past).toEqual([]);
  });

  it('keeps the latest twenty', () => {
    let data = emptyData();
    for (let i = 0; i < MAX_PAST_GAMES + 5; i++)
      data = startGame({ ...data, game: played() }, newGame(), i);
    expect(data.past).toHaveLength(MAX_PAST_GAMES);
    expect(data.past[0].finishedAt).toBe(MAX_PAST_GAMES + 4);
  });

  it('never lists more than twenty, even with one still on the table', () => {
    const over = run(played(), { type: 'finish' });
    const past = Array.from({ length: MAX_PAST_GAMES }, () => over);
    expect(finishedGames({ ...emptyData(), past, game: over })).toHaveLength(MAX_PAST_GAMES);
  });

  it('remembers who is playing now, and who has stopped sipping, for the next game', () => {
    const game = run(
      newGame(),
      { type: 'join', name: 'Eli', sipping: true },
      { type: 'leave', playerId: 'p1' },
      { type: 'set-sipping', playerId: 'p2', sipping: false }
    );
    expect(withGame(emptyData(), game).roster).toEqual([
      { name: 'Ben', sipping: false },
      { name: 'Cal', sipping: true },
      { name: 'Dee', sipping: true },
      { name: 'Eli', sipping: true },
    ]);
  });

  it('lists a finished game that is still on the table, and clears it with the rest', () => {
    const over = { ...emptyData(), game: run(played(), { type: 'finish' }) };
    expect(finishedGames(over)).toHaveLength(1);
    expect(clearFinishedGames(over).game).toBeNull();
    const running = { ...emptyData(), game: played() };
    expect(finishedGames(running)).toEqual([]);
    expect(clearFinishedGames(running).game).not.toBeNull();
  });
});
