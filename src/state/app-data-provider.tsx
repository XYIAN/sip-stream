'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { play } from '@/domain/game';
import type { Game, GameAction } from '@/domain/types';
import { emptyData, withGame, type AppData } from '@/storage/app-data';
import { localAppStorage } from '@/storage/local-storage';

const MAX_UNDO = 30;

interface State {
  data: AppData;
  /** False while the data is only what storage gave us, so it is not written straight back. */
  changed: boolean;
  undo: Game[];
}

interface AppDataContextValue {
  /** Null until the saved data has been read. */
  data: AppData | null;
  saveFailed: boolean;
  canUndo: boolean;
  update: (change: (data: AppData) => AppData) => void;
  act: (action: GameAction) => void;
  undo: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    const storage = localAppStorage(window);
    const show = (data: AppData) => setState({ data, changed: false, undo: [] });
    storage.load().then(
      data => show(data ?? emptyData()),
      () => show(emptyData())
    );
    return storage.subscribe(show);
  }, []);

  const data = state?.data ?? null;
  const changed = state?.changed ?? false;
  useEffect(() => {
    if (!data || !changed) return;
    localAppStorage(window)
      .save(data)
      .then(
        () => setSaveFailed(false),
        () => setSaveFailed(true)
      );
  }, [data, changed]);

  const update = useCallback((change: (data: AppData) => AppData) => {
    setState(current => current && { data: change(current.data), changed: true, undo: [] });
  }, []);

  const act = useCallback((action: GameAction) => {
    const at = Date.now();
    setState(current => {
      if (!current?.data.game) return current;
      const before = current.data.game;
      const game = play(before, action, at);
      if (game === before) return current;
      return {
        data: withGame(current.data, game),
        changed: true,
        undo: [...current.undo, before].slice(-MAX_UNDO),
      };
    });
  }, []);

  const undo = useCallback(() => {
    setState(current => {
      const game = current?.undo.at(-1);
      if (!current || !game) return current;
      return {
        data: withGame(current.data, game),
        changed: true,
        undo: current.undo.slice(0, -1),
      };
    });
  }, []);

  const canUndo = (state?.undo.length ?? 0) > 0;
  const value = useMemo(
    () => ({ data, saveFailed, canUndo, update, act, undo }),
    [data, saveFailed, canUndo, update, act, undo]
  );
  return <AppDataContext value={value}>{children}</AppDataContext>;
}

export function useAppData(): AppDataContextValue {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData needs an AppDataProvider above it');
  return value;
}
