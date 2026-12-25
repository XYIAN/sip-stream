'use client';

import { useSyncExternalStore } from 'react';
import { DEFAULT_LOOK, LIGHT, LOOK_KEY, MOTIONS, paint, THEMES, type Look } from './look-paint';

const listeners = new Set<() => void>();
let remembered: { raw: string | null; look: Look } = { raw: null, look: DEFAULT_LOOK };

function readRaw(): string | null {
  try {
    return localStorage.getItem(LOOK_KEY);
  } catch {
    return null;
  }
}

export function parseLook(raw: string | null): Look {
  try {
    const saved: Partial<Look> = JSON.parse(raw ?? '{}') ?? {};
    return {
      theme: THEMES.find(theme => theme === saved.theme) ?? DEFAULT_LOOK.theme,
      motion: MOTIONS.find(motion => motion === saved.motion) ?? DEFAULT_LOOK.motion,
    };
  } catch {
    return DEFAULT_LOOK;
  }
}

function snapshot(): Look {
  const raw = readRaw();
  if (raw !== remembered.raw) remembered = { raw, look: parseLook(raw) };
  return remembered.look;
}

function subscribe(listener: () => void): () => void {
  const refresh = () => {
    paint(LOOK_KEY, LIGHT);
    listener();
  };
  const system = window.matchMedia(LIGHT);
  listeners.add(refresh);
  window.addEventListener('storage', refresh);
  system.addEventListener('change', refresh);
  return () => {
    listeners.delete(refresh);
    window.removeEventListener('storage', refresh);
    system.removeEventListener('change', refresh);
  };
}

export function changeLook(change: Partial<Look>): void {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify({ ...snapshot(), ...change }));
  } catch {
    return;
  }
  listeners.forEach(listener => listener());
}

export function useLook(): Look {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_LOOK);
}
