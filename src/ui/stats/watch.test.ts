import { describe, expect, test } from 'vitest';
import { createStatsWatch } from './watch';

const house = (cells: number) => ({ kind: 'house', cells: Array.from({ length: cells }, (_, i) => i) });

describe('the stats watch', () => {
  test('returns null more often than every 250 ms', () => {
    const w = createStatsWatch();
    expect(w.update(0)).not.toBeNull();
    expect(w.update(100)).toBeNull();
    expect(w.update(260)).not.toBeNull();
  });

  test('shows no number while there is no town yet', () => {
    expect(createStatsWatch().update(0)).toEqual({ population: null });
  });

  test('counts the residents every house holds, and only houses', () => {
    const shape = {
      structures: new Map([
        [1, house(3)],
        [2, house(1)],
        [3, { kind: 'tower', cells: [1, 2, 3, 4] }],
        [4, house(0)],
      ]),
    } as never;
    expect(createStatsWatch({ shape: () => shape }).update(0)?.population).toBe(3);
  });

  test('counts again after an edit', () => {
    let shape = { structures: new Map([[1, house(3)]]) } as never;
    const w = createStatsWatch({ shape: () => shape });
    expect(w.update(0)?.population).toBe(2);
    shape = { structures: new Map([[1, house(3)], [2, house(3)]]) } as never;
    expect(w.update(300)?.population).toBe(4);
  });
});
