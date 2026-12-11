import { useState } from 'react';
import type { CellsTarget } from './use-cells.types';

/**
 * Returns `previous` when `next` represents the same target (including
 * shallow-equal readonly id arrays), otherwise `next`.
 *
 * Uses `Object.is` per element so `[1]` and `['1']` stay distinct, and scalar
 * strings can never alias array targets. O(1) with zero allocations for
 * scalars, collections, nullish values, and memoized arrays.
 * @param previous - Previously retained target.
 * @param next - Incoming target for the current render.
 * @returns Stable target reference.
 * @internal
 */
function stabilizeTarget(previous: CellsTarget, next: CellsTarget): CellsTarget {
  if (Object.is(previous, next)) return previous;
  if (Array.isArray(previous) && Array.isArray(next) && previous.length === next.length) {
    // @perf indexed loop avoids entries() iterator + tuple allocations
    for (let index = 0; index < next.length; index += 1) {
      const previousItem = previous[index];
      const nextItem = next[index];
      if (previousItem !== nextItem && !Object.is(previousItem, nextItem)) return next;
    }
    return previous;
  }
  return next;
}

/**
 * Keeps a cells hook's target reference-stable across renders when an inline
 * ids array has the same elements, without serializing or allocating strings.
 * @param target - The target of a cells hook.
 * @returns A reference-stable target usable directly in hook dependency lists.
 * @internal
 */
export function useStableTarget(target: CellsTarget): CellsTarget {
  const [previous, setPrevious] = useState<CellsTarget>(() => target);
  const stable = stabilizeTarget(previous, target);
  if (!Object.is(stable, previous)) {
    setPrevious(() => stable);
  }
  return stable;
}
