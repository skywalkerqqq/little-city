// Held length: the run a click places. The rules come from canApply; what
// is tested here is which cells are tried, in which order, and when the run
// stops.

import { describe, expect, test } from 'vitest';
import { CELL_H, E, edgeKey, key, keyX, keyY, keyZ, N, S, W } from '@/core/grid';
import type { Edit } from '@/core/world';
import { flatTerrain, TerrainBuilder, TownBuilder } from '@/scenario';
import { INPUT } from '@/style/input';
import { applyEdit, canApply, emptyWorld } from '@/world/world';
import { planUse, type ActionContext, type ToolState } from './actions';
import { clampLength, createScrollSteps, growthOf, maxLengthOf, MAX_LENGTH, planRun } from './length';
import { pickCell, type Pick } from './pick';

const flat = flatTerrain(1);
const down = (x: number, z: number) => ({ origin: [x, 50, z] as const, dir: [0, -1, 0] as const });

function setup(build: (b: TownBuilder) => void = () => {}, terrain = flat): ActionContext {
  const b = new TownBuilder(emptyWorld(1), terrain);
  build(b);
  return { world: b.world, terrain, rayDir: [-0.5, -0.6, -0.6] };
}
const pickAt = (ctx: ActionContext, x: number, z: number): Pick => pickCell(down(x, z), ctx.world, ctx.terrain)!;
const tool = (item: ToolState['item'], swatch: ToolState['swatch'] = 'auto'): ToolState => ({ item, swatch });
const cellsOf = (edits: Edit[]): number[] => edits.map((e) => ('cell' in e ? e.cell : 'edge' in e ? e.edge : -1));

describe('which pieces have a length', () => {
  test('upward: pillar, tower, lighthouse; in a line: fences, walls, paths, dock, arch; as a square: house, marble, plaza, garden, field; nothing else (not Auto, the piece in hand at the start)', () => {
    for (const id of ['pillar', 'tower', 'lighthouse'] as const) expect(growthOf(id)).toBe('up');
    for (const id of ['fence', 'wall', 'path', 'dock', 'arch'] as const) expect(growthOf(id)).toBe('ground');
    for (const id of ['house', 'marble', 'plaza', 'garden', 'field'] as const) expect(growthOf(id)).toBe('area');
    for (const id of ['auto', 'stairs', 'windmill', 'tree', 'fountain', 'stall', 'change', 'paint', 'erase'] as const) expect(growthOf(id)).toBeNull();
  });

  test('a line runs from 1 to 12, a square from 1 to 6 across (the land brush\'s width)', () => {
    expect(MAX_LENGTH).toBe(12);
    expect([clampLength(0), clampLength(5), clampLength(40)]).toEqual([1, 5, 12]);
    expect([maxLengthOf('arch'), maxLengthOf('lighthouse'), maxLengthOf('house'), maxLengthOf('marble'), maxLengthOf('plaza'), maxLengthOf('raise')]).toEqual([12, 12, 6, 6, 6, 6]);
  });
});

describe('planRun', () => {
  test('a length of 1 is exactly a plain click', () => {
    const ctx = setup();
    const pick = pickAt(ctx, 20.9, 20.5);
    const run = planRun(tool('marble'), pick, ctx, 1);
    expect(run.edits).toEqual([planUse(tool('marble'), pick, ctx).tries[0]]);
    expect(run.dir).toBeNull();
  });

  test('a ground run grows toward the edge of the face nearest the pointer', () => {
    const ctx = setup();
    const east = planRun(tool('path'), pickAt(ctx, 20.9, 20.5), ctx, 3);
    expect(east.dir).toBe(E);
    expect(cellsOf(east.edits)).toEqual([key(20, 1, 20), key(21, 1, 20), key(22, 1, 20)]);
    // Nudging the pointer within the square swings the run round.
    const north = planRun(tool('path'), pickAt(ctx, 20.5, 20.1), ctx, 3);
    expect(north.dir).toBe(N);
    expect(cellsOf(north.edits)).toEqual([key(20, 1, 20), key(20, 1, 19), key(20, 1, 18)]);
    expect(planRun(tool('path'), pickAt(ctx, 20.2, 20.6), ctx, 2).dir).toBe(W);
    expect(planRun(tool('path'), pickAt(ctx, 20.4, 20.8), ctx, 2).dir).toBe(S);
  });

  test('a side face: the nearer of its upright edges', () => {
    const ctx = setup((b) => b.block('marble', 20, 1, 20));
    // From the east, at z = 20.8: the run goes south along the face.
    const ray = { origin: [40, 1.5 * CELL_H, 20.8] as const, dir: [-1, 0, 0] as const };
    const pick = pickCell(ray, ctx.world, ctx.terrain)!;
    const run = planRun(tool('arch'), pick, ctx, 3);
    expect(run.dir).toBe(S);
    expect(cellsOf(run.edits)).toEqual([key(21, 1, 20), key(21, 1, 21), key(21, 1, 22)]);
  });

  test('follows a terrain step of one level, up and down', () => {
    const hill = new TerrainBuilder(1).flat(1).rect(22, 18, 23, 22, 2).build();
    const ctx = setup(() => {}, hill);
    const run = planRun(tool('fence'), pickAt(ctx, 20.6, 20.5), ctx, 5);
    expect(cellsOf(run.edits)).toEqual([key(20, 1, 20), key(21, 1, 20), key(22, 2, 20), key(23, 2, 20), key(24, 1, 20)]);
  });

  test('stops at a step of two levels', () => {
    const cliff = new TerrainBuilder(1).flat(1).rect(22, 18, 23, 22, 3).build();
    const ctx = setup(() => {}, cliff);
    const run = planRun(tool('path'), pickAt(ctx, 20.9, 20.5), ctx, 6);
    expect(cellsOf(run.edits)).toEqual([key(20, 1, 20), key(21, 1, 20)]);
    // And down a two-level drop, the same.
    const fromTop = planRun(tool('path'), pickAt(ctx, 23.9, 20.5), ctx, 6);
    expect(cellsOf(fromTop.edits)).toEqual([key(23, 3, 20)]);
  });

  test('a line ends at the first cell canApply refuses', () => {
    const ctx = setup((b) => b.block('tree', 23, 1, 20));
    const run = planRun(tool('arch'), pickAt(ctx, 20.9, 20.5), ctx, 8);
    expect(cellsOf(run.edits)).toEqual([key(20, 1, 20), key(21, 1, 20), key(22, 1, 20)]);
    expect(run.refusal).toBeNull();
  });

  test('each cell is tried against the world after the earlier ones', () => {
    // A path along a row that already has path in its third square: the run ends there (already a path).
    const ctx = setup((b) => b.path(22, 20));
    const run = planRun(tool('path'), pickAt(ctx, 20.9, 20.5), ctx, 5);
    expect(cellsOf(run.edits)).toEqual([key(20, 1, 20), key(21, 1, 20)]);
  });

  test('a refused first cell places nothing', () => {
    const shore = new TerrainBuilder(1).flat(1).build();
    const ctx = setup(() => {}, shore);
    const run = planRun(tool('path'), pickAt(ctx, 2.5, 20.5), ctx, 4);
    expect(run.edits).toEqual([]);
    expect(run.refusal).toBe('floors cannot go on water');
    expect(run.at).toBe(key(2, 0, 20));
    expect(run.world).toBe(ctx.world);
  });

  test('never longer than 12', () => {
    const ctx = setup();
    const run = planRun(tool('path'), pickAt(ctx, 6.9, 20.5), ctx, 30);
    expect(run.edits).toHaveLength(12);
    expect(cellsOf(run.edits).at(-1)).toBe(key(17, 1, 20));
  });

  test("the first cell's colour throughout a square, down a step", () => {
    const ctx = setup((b) => b.block('marble', 20, 1, 20, { color: 5 }));
    // On top of the marble block; the square steps down one level all round it.
    const run = planRun(tool('marble'), pickCell({ origin: [20.5, 50, 20.5], dir: [0, -1, 0] }, ctx.world, ctx.terrain)!, ctx, 3);
    expect(run.edits).toHaveLength(9);
    expect(cellsOf(run.edits)[0]).toBe(key(20, 2, 20));
    expect(cellsOf(run.edits).slice(1).map(keyY)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(cellsOf(run.edits).map((c) => run.world.blocks.get(c)?.color)).toEqual([5, 5, 5, 5, 5, 5, 5, 5, 5]);
    // A forced swatch colour likewise.
    const forced = planRun(tool('marble', 2), pickAt(ctx, 30.5, 30.5), ctx, 2);
    expect(cellsOf(forced.edits).map((c) => forced.world.blocks.get(c)?.color)).toEqual([2, 2, 2, 2]);
  });

  test('upward pieces grow straight up from the target cell', () => {
    const ctx = setup();
    const run = planRun(tool('pillar'), pickAt(ctx, 20.9, 20.5), ctx, 4);
    expect(run.dir).toBe('up');
    expect(cellsOf(run.edits)).toEqual([1, 2, 3, 4].map((y) => key(20, y, 20)));
  });

  test('an edge fence grows along its boundary line, toward the nearer end', () => {
    const ctx = setup();
    // The east strip of (20, 20), toward its south end.
    const run = planRun(tool('fence'), pickAt(ctx, 20.9, 20.7), ctx, 3);
    expect(run.dir).toBe(S);
    expect(cellsOf(run.edits)).toEqual([20, 21, 22].map((z) => edgeKey(20, 1, z, 'E')));
    // The north strip, toward its west end.
    const west = planRun(tool('wall'), pickAt(ctx, 20.3, 20.1), ctx, 2);
    expect(west.dir).toBe(W);
    expect(cellsOf(west.edits)).toEqual([edgeKey(20, 1, 19, 'S'), edgeKey(19, 1, 19, 'S')]);
  });

  test('a dock run stays on the water', () => {
    const ctx = setup();
    const run = planRun(tool('dock'), pickAt(ctx, 1.5, 20.9), ctx, 4);
    expect(cellsOf(run.edits)).toEqual([20, 21, 22, 23].map((z) => key(1, 0, z)));
  });
});

describe('a square of pieces (houses, marble, plaza, garden, field)', () => {
  const span = (cells: number[]): { x: [number, number]; z: [number, number] } => {
    const xs = cells.map(keyX), zs = cells.map(keyZ);
    return { x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)] };
  };

  test('n across is n × n, the land brush\'s square: odd ones centred on the cell pointed at, even ones toward the pointer\'s corner of it', () => {
    const ctx = setup();
    for (const id of ['house', 'marble', 'plaza', 'garden', 'field'] as const) {
      const run = planRun(tool(id), pickAt(ctx, 20.5, 20.5), ctx, 3);
      expect(run.edits, id).toHaveLength(9);
      expect(new Set(cellsOf(run.edits)).size).toBe(9);
      expect(span(cellsOf(run.edits))).toEqual({ x: [19, 21], z: [19, 21] });
      expect([run.dir, run.placed, run.wanted, run.refusal]).toEqual([null, 9, 9, null]);
      expect(cellsOf(run.edits)[0], 'the first is the cell a plain click places').toBe(cellsOf(planUse(tool(id), pickAt(ctx, 20.5, 20.5), ctx).tries)[0]);
    }
    expect(span(cellsOf(planRun(tool('house'), pickAt(ctx, 20.8, 20.2), ctx, 4).edits))).toEqual({ x: [19, 22], z: [18, 21] });
    expect(span(cellsOf(planRun(tool('house'), pickAt(ctx, 20.2, 20.8), ctx, 2).edits))).toEqual({ x: [19, 20], z: [20, 21] });
    expect(planRun(tool('house'), pickAt(ctx, 20.5, 20.5), ctx, 5).edits).toHaveLength(25);
  });

  test('never wider than 6', () => {
    const ctx = setup();
    const run = planRun(tool('plaza'), pickAt(ctx, 20.6, 20.6), ctx, 30);
    expect(run.edits).toHaveLength(36);
    expect(span(cellsOf(run.edits))).toEqual({ x: [18, 23], z: [18, 23] });
    expect(run.wanted).toBe(36);
  });

  test('a cell that will not take the piece is left out and the square goes on round it', () => {
    const ctx = setup((b) => b.block('fountain', 21, 1, 20));
    const run = planRun(tool('house'), pickAt(ctx, 20.5, 20.5), ctx, 3);
    expect(cellsOf(run.edits)).toHaveLength(8);
    expect(cellsOf(run.edits)).not.toContain(key(21, 1, 20));
    expect(cellsOf(run.edits)).toContain(key(21, 1, 19));
    expect([run.placed, run.wanted]).toEqual([8, 9]);
    expect(run.world.blocks.get(key(21, 1, 20))?.kind).toBe('fountain');
  });

  test('a tree in the square gives way, as it does to a single piece', () => {
    const ctx = setup((b) => b.block('tree', 21, 1, 20));
    const run = planRun(tool('house'), pickAt(ctx, 20.5, 20.5), ctx, 3);
    expect(run.edits.filter((e) => e.type === 'eraseBlock')).toEqual([{ type: 'eraseBlock', cell: key(21, 1, 20) }]);
    expect([run.placed, run.wanted]).toEqual([9, 9]);
    expect(run.world.blocks.get(key(21, 1, 20))?.kind).toBe('house');
    // The edits apply in order from the world it was planned on (a click replays them one by one).
    let w = ctx.world;
    for (const e of run.edits) {
      expect(canApply(w, ctx.terrain, e).ok).toBe(true);
      w = applyEdit(w, ctx.terrain, e);
    }
  });

  test('follows the ground a level up and down; a two-level cliff across it is where it stops', () => {
    const hill = new TerrainBuilder(1).flat(1).rect(21, 10, 21, 30, 2).build();
    const up = planRun(tool('house'), pickAt(setup(() => {}, hill), 20.5, 20.5), setup(() => {}, hill), 3);
    expect(up.edits).toHaveLength(9);
    for (const c of cellsOf(up.edits)) expect(keyY(c)).toBe(keyX(c) === 21 ? 2 : 1);
    const cliff = new TerrainBuilder(1).flat(1).rect(21, 10, 21, 30, 3).build();
    const ctx = setup(() => {}, cliff);
    const stopped = planRun(tool('house'), pickAt(ctx, 20.5, 20.5), ctx, 3);
    expect(span(cellsOf(stopped.edits))).toEqual({ x: [19, 20], z: [19, 21] });
    expect([stopped.placed, stopped.wanted]).toEqual([6, 9]);
  });

  test('marble put off the side of a wall is a flat slab at that level', () => {
    const ctx = setup((b) => b.block('marble', 20, 1, 20).block('marble', 20, 2, 20));
    const ray = { origin: [40, 2.5 * CELL_H, 20.5] as const, dir: [-1, 0, 0] as const };
    const run = planRun(tool('marble'), pickCell(ray, ctx.world, ctx.terrain)!, ctx, 3);
    expect(cellsOf(run.edits)[0]).toBe(key(21, 2, 20));
    expect(cellsOf(run.edits)).toHaveLength(8); // the wall's own cell is taken
    for (const c of cellsOf(run.edits)) expect(keyY(c)).toBe(2);
    expect(span(cellsOf(run.edits))).toEqual({ x: [20, 22], z: [19, 21] });
  });

  test('a refused first cell places nothing', () => {
    const ctx = setup(() => {}, new TerrainBuilder(1).flat(1).build());
    const run = planRun(tool('plaza'), pickAt(ctx, 2.5, 20.5), ctx, 4);
    expect([run.edits.length, run.placed, run.refusal]).toEqual([0, 0, 'floors cannot go on water']);
  });
});

describe('scroll steps', () => {
  test('one step per wheel notch, whatever its size; scrolling up adds', () => {
    const steps = createScrollSteps();
    expect(steps.feed(-100, false)).toBe(1);
    expect(steps.feed(-3, true)).toBe(1);
    expect(steps.feed(240, false)).toBe(-1);
  });

  test(`a trackpad steps once per ${INPUT.lengthScroll} px, and a change of direction starts over`, () => {
    const steps = createScrollSteps();
    const fed = Array.from({ length: 10 }, () => steps.feed(-10, false));
    expect(fed.reduce((a, b) => a + b, 0)).toBe(Math.floor(100 / INPUT.lengthScroll));
    expect(steps.feed(30, false)).toBe(0);
    expect(steps.feed(15, false)).toBe(-1);
  });
});
