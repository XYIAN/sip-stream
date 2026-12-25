export const LOOK_KEY = 'sipstream:look';
export const THEMES = ['auto', 'light', 'dark'] as const;
export const MOTIONS = ['auto', 'off'] as const;

export interface Look {
  theme: (typeof THEMES)[number];
  motion: (typeof MOTIONS)[number];
}

export const DEFAULT_LOOK: Look = { theme: 'auto', motion: 'auto' };
export const LIGHT = '(prefers-color-scheme: light)';

/**
 * Runs in the page's head, before anything is painted, so the right theme shows from the first
 * frame. It is turned into a string, so it can use nothing from outside itself.
 */
export function paint(key: string, light: string) {
  let look: Partial<Look> = {};
  try {
    look = JSON.parse(localStorage.getItem(key) ?? '{}') ?? {};
  } catch {}
  const isLight =
    look.theme === 'light' || (look.theme !== 'dark' && window.matchMedia(light).matches);
  document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
  document.documentElement.dataset.motion = look.motion === 'off' ? 'off' : 'auto';
}

export const paintScript = `(${paint.toString()})(${JSON.stringify(LOOK_KEY)},${JSON.stringify(LIGHT)})`;
