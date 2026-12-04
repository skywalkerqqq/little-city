// A burnt-out tower's embers lie in its rubble, not in the air where each storey was.

import { describe, expect, test } from 'vitest';
import { key, keyY } from '@/core/grid';
import { resolveShape } from '@/resolve/index';
import { flatTerrain, TownBuilder } from '@/scenario';
import { packRuin } from '@/world/damage';
import { emptyWorld } from '@/world/world';
import { footOfFall } from './mischief.system';

describe('where a fallen block lies', () => {
  const tower = (stages: number[]) => {
    const terrain = flatTerrain(3);
    const b = new TownBuilder(emptyWorld(3), terrain);
    b.house(20, 20, { floors: stages.length });
    const ground = [...b.world.blocks.keys()].reduce((lo, c) => Math.min(lo, keyY(c)), 99);
    stages.forEach((stage, i) => {
      if (stage > 0) b.edit({ type: 'setRuin', cell: key(20, ground + i, 20), ruin: packRuin({ stage: stage as 1 | 2 | 3, cause: 'fire' }) });
    });
    return { shape: resolveShape(b.world, terrain), ground };
  };

  test('a destroyed storey lies at the foot of the destroyed run it is in', () => {
    const { shape, ground } = tower([1, 3, 3, 3]);
    for (let i = 1; i < 4; i++) expect(keyY(footOfFall(shape, key(20, ground + i, 20)))).toBe(ground + 1);
  });

  test('a tower burnt to the ground lies at its foot', () => {
    const { shape, ground } = tower([3, 3, 3]);
    expect(keyY(footOfFall(shape, key(20, ground + 2, 20)))).toBe(ground);
  });
});
