// Reads the town a few times a second and turns it into the strip's one number: how many live here.
// Copes with there being no town yet (a town still loading).

import type { ShapePlan } from '@/resolve/plan';
import { PEOPLE } from '@/style/people';

export interface StatsView {
  population: number | null;
}

/** How often a new view is made (ms). */
const EVERY = 250;

export interface StatsWatchOptions {
  /** The town's shape, read at call time (it changes with every edit). */
  shape?: () => Pick<ShapePlan, 'structures'> | null;
}

export function createStatsWatch(opts: StatsWatchOptions = {}) {
  let last = -Infinity;
  // Everyone the town houses, by the same rule as the plan's residents (L21) but without its cap; counted
  // again only when the shape's structures change (they change only on edits).
  let censusOf: object | null = null;
  let total = 0;

  function population(): number | null {
    const shape = opts.shape?.();
    if (!shape) return null;
    if (shape.structures !== censusOf) {
      censusOf = shape.structures;
      total = 0;
      for (const st of shape.structures.values()) {
        if (st.kind !== 'house' || st.cells.length === 0) continue;
        total += Math.ceil(st.cells.length / Math.max(1, PEOPLE.cellsPerResident));
      }
    }
    return total;
  }

  return {
    update(now: number): StatsView | null {
      if (now - last < EVERY) return null;
      last = now;
      return { population: population() };
    },
  };
}
