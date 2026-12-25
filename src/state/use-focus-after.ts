'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Focuses `target` once `active` turns false. For when whatever had the focus is gone from the
 * page, which would otherwise send a keyboard or screen reader back to the top.
 */
export function useFocusAfter(active: boolean, target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return;
    const { current } = target;
    return () => current?.focus();
  }, [active, target]);
}
