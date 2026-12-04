// The ground moving under the player's hand: a copy of the moved columns
// that settles and goes. Another town opened must never leave one behind
// (2026-11-30: slabs of the old town's land stood over a visited town's
// stands, because the new town's clock started again from nought).

import { describe, expect, test } from 'vitest';
import { SIZE_X, SIZE_Z } from '@/core/grid';
import type { MeshData } from '@/gen/mesh';
import type { ShapePlan } from '@/resolve/plan';
import { createGroundMotion } from './ground-motion';
import type { VertexPool } from './pool';
import type { SlotTable } from './slots';

function rig() {
  const drawn = new Set<string>();
  const pool = { put: (k: string) => void drawn.add(k), remove: (k: string) => void drawn.delete(k) } as unknown as VertexPool;
  let n = 0;
  const slots = { alloc: () => ++n, release() {}, setMatrix() {} } as unknown as SlotTable;
  const mesh = { position: new Float32Array(9) } as unknown as MeshData;
  return { drawn, motion: createGroundMotion(pool, slots, () => mesh) };
}
const plan = (raise: number[] = []): ShapePlan => {
  const height = new Uint8Array(SIZE_X * SIZE_Z).fill(1);
  for (const i of raise) height[i] = 3;
  return { terrain: { height } } as unknown as ShapePlan;
};
const square = (x0: number, z0: number, w: number): number[] => {
  const out: number[] = [];
  for (let z = z0; z < z0 + w; z++) for (let x = x0; x < x0 + w; x++) out.push(x + z * SIZE_X);
  return out;
};

describe('the ground moving', () => {
  test('a raised square moves, then comes to rest and is gone', () => {
    const { drawn, motion } = rig();
    motion.tick(100);
    motion.changed(plan(), plan(square(10, 10, 4)), 100);
    expect(drawn.size).toBe(1);
    motion.tick(100.2);
    expect(drawn.size).toBe(1);
    motion.tick(101);
    expect(drawn.size).toBe(0);
  });

  test('another town opened mid-motion (its clock starts again from nought): the motion goes at once', () => {
    const { drawn, motion } = rig();
    motion.tick(600);
    motion.changed(plan(), plan(square(10, 10, 4)), 600);
    expect(drawn.size).toBe(1);
    // The new town looks much like the old (fewer columns differ than a different island): that is no edit either.
    motion.changed(plan(square(10, 10, 4)), plan(square(12, 12, 4)), 600);
    motion.tick(0.016);
    expect(drawn.size).toBe(0);
    motion.tick(0.032);
    expect(drawn.size).toBe(0);
  });

  test('a different island ends whatever was still moving', () => {
    const { drawn, motion } = rig();
    motion.tick(50);
    motion.changed(plan(), plan(square(10, 10, 4)), 50);
    expect(drawn.size).toBe(1);
    motion.changed(plan(square(10, 10, 4)), plan(square(0, 0, 20)), 50);
    expect(drawn.size).toBe(0);
  });
});
