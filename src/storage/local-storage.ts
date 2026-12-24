import type { AppData } from './app-data';
import type { AppStorage } from './app-storage';
import { appDataSchema } from './schema';

export const DATA_KEY = 'sipstream:data';
/** Data that could not be read is moved here instead of being overwritten. */
export const UNREADABLE_KEY = 'sipstream:unreadable';

function parse(raw: string): AppData | null {
  try {
    const result = appDataSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function localAppStorage(browser: Pick<Window, 'localStorage'> & EventTarget): AppStorage {
  return {
    async load() {
      const raw = browser.localStorage.getItem(DATA_KEY);
      if (raw === null) return null;
      const data = parse(raw);
      if (!data) browser.localStorage.setItem(UNREADABLE_KEY, raw);
      return data;
    },

    async save(data) {
      browser.localStorage.setItem(DATA_KEY, JSON.stringify(data));
    },

    subscribe(onChange) {
      const listener = (event: Event) => {
        const { key, newValue } = event as StorageEvent;
        const data = key === DATA_KEY && newValue ? parse(newValue) : null;
        if (data) onChange(data);
      };
      browser.addEventListener('storage', listener);
      return () => browser.removeEventListener('storage', listener);
    },
  };
}
