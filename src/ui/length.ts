// Held length (design section 7, "Held length"). Owner: Interface. Pure.
//
// Pieces that usually come in numbers can be stretched before they are placed:
// pillars, towers and lighthouses grow straight up; fences, walls, paths,
// docks and arches grow in a line along the ground; houses, marble and the
// floors that fill a space (plaza, garden, field) grow as a square, the same
// square as the land brush. All of them follow terrain steps
// of one level. planRun() works it out: the first cell is whatever a plain
// click would place (planUse), and each next cell is tried against the world
// as it would be after the earlier ones. A line ends at the first cell
// canApply refuses; a square leaves that cell out and goes on. Nothing here
// decides what is legal.

import { DIR4, E, edgeOf, inBounds, inColumnBounds, key, keyX, keyY, keyZ, N, NO_CELL, S, W, above, below, type CellKey, type Dir4 } from '@/core/grid';
import { placedInfo } from '@/core/kinds';
import type { Edit, World } from '@/core/world';
import { applyEdit, canApply, isSolid } from '@/world/world';
import { INPUT } from '@/style/input';
import { BRUSH_MAX, planUse, treeSwap, type ActionContext, type ToolState } from './actions';
import { faceZone, type Pick } from './pick';
import { isLandTool, type ItemId } from './pieces';

/** Length runs from 1 to this (design section 7). */
export const MAX_LENGTH = 12;

/**
 * 'brush': the land tools' held length is the brush, 1 to BRUSH_MAX columns across (design section 6).
 * 'area': the held length is the side of a square of the piece, the brush's square (Derek, 2026-11-30:
 * "usually when you extend you dont want a line you want a large region"; arches stay a line and
 * lighthouses go up).
 */
export type Growth = 'up' | 'ground' | 'area' | 'brush';
export { BRUSH_MAX };

const UPWARD = new Set<ItemId>(['pillar', 'tower', 'lighthouse']);
const ALONG = new Set<ItemId>(['fence', 'wall', 'dock', 'arch', 'path']);
// Not Auto: it is the piece in hand when the game opens, and a piece with a size takes the mouse wheel
// over the land for its size, so the wheel would stop zooming for everyone who has just arrived.
const AREA = new Set<ItemId>(['house', 'marble', 'plaza', 'garden', 'field']);

/** How the piece grows when it has a length, or null for pieces that have none. */
export function growthOf(item: ItemId): Growth | null {
  if (isLandTool(item)) return 'brush';
  if (UPWARD.has(item)) return 'up';
  if (AREA.has(item)) return 'area';
  if (ALONG.has(item)) return 'ground';
  return null;
}

export const clampLength = (n: number, max: number = MAX_LENGTH): number => Math.max(1, Math.min(max, Math.round(n)));
/** The longest the held item may be: the brush's width for the land tools and for a square of pieces, else MAX_LENGTH. */
export const maxLengthOf = (item: ItemId): number => (isLandTool(item) || AREA.has(item) ? BRUSH_MAX : MAX_LENGTH);

/**
 * Which way the longer side of an even square lies from the pointed column: toward the corner of the
 * column the pointer is nearest (the land brush's rule, brushAt). An odd square is centred, whatever this says.
 */
export function areaCorner(pick: Pick): readonly [sx: 1 | -1, sz: 1 | -1] {
  const fx = pick.point[0] - Math.floor(pick.point[0]), fz = pick.point[2] - Math.floor(pick.point[2]);
  return [fx >= 0.5 ? 1 : -1, fz >= 0.5 ? 1 : -1];
}

export interface Run {
  /** The edits to apply, in order; empty when the first cell is refused. */
  edits: Edit[];
  /** The world after all of them (the input world when there are none). */
  world: World;
  /** Which way the run grows (null for a run of one, a square, or when nothing fits). */
  dir: Dir4 | 'up' | null;
  /** How many pieces it places (a tree it clears on the way is an edit, not a piece) of how many were asked for. */
  placed: number;
  wanted: number;
  /** The cell the run starts from (where a refusal shows), or NO_CELL. */
  at: CellKey;
  /** Why the first cell is refused, when it is. */
  refusal: string | null;
}

/**
 * The side of the pointed-at face nearest the pointer, as a direction on
 * the ground. On a top (or bottom, or water) face that is one of its four
 * edges; on a side face, the nearer of its two upright edges.
 */
export function groundDirection(pick: Pick): Dir4 {
  const fx = pick.point[0] - keyX(pick.cell);
  const fz = pick.point[2] - keyZ(pick.cell);
  if (pick.normal[0] !== 0) return fz < 0.5 ? N : S;
  if (pick.normal[2] !== 0) return fx < 0.5 ? W : E;
  const sides: readonly (readonly [Dir4, number])[] = [
    [N, fz],
    [E, 1 - fx],
    [S, 1 - fz],
    [W, fx],
  ];
  let best: Dir4 = N;
  let bestDist = Infinity;
  for (const [d, dist] of sides) {
    if (dist < bestDist) {
      best = d;
      bestDist = dist;
    }
  }
  return best;
}

/** An edge piece on side `side` of its cell grows along the boundary line, toward the nearer end. */
export function edgeDirection(pick: Pick, side: Dir4): Dir4 {
  const fx = pick.point[0] - keyX(pick.cell);
  const fz = pick.point[2] - keyZ(pick.cell);
  return side === N || side === S ? (fx < 0.5 ? W : E) : fz < 0.5 ? N : S;
}

/**
 * Where a ground piece would sit in the column next to `cell` in direction
 * `d`: the first free cell above that column's walkable top, at most one
 * level up or down from `cell`. NO_CELL when the step is bigger or the
 * column is off the map. Docks stay on the sea surface; a piece that is not
 * resting on anything (an arch or marble placed off a wall) goes straight on.
 */
export function nextGroundCell(w: World, ctx: ActionContext, cell: CellKey, d: Dir4, waterOnly: boolean): CellKey {
  const [dx, dz] = DIR4[d]!;
  const x = keyX(cell) + dx, z = keyZ(cell) + dz, y = keyY(cell);
  if (!inColumnBounds(x, z)) return NO_CELL;
  if (waterOnly) return key(x, 0, z);
  const solid = (l: number): boolean => inBounds(x, l, z) && isSolid(w, ctx.terrain, key(x, l, z));
  if (!isSolid(w, ctx.terrain, below(cell))) return inBounds(x, y, z) ? key(x, y, z) : NO_CELL;
  if (solid(y)) return !inBounds(x, y + 1, z) || solid(y + 1) ? NO_CELL : key(x, y + 1, z);
  if (solid(y - 1)) return key(x, y, z);
  if (solid(y - 2)) return key(x, y - 1, z);
  return NO_CELL;
}

/** The run a click would place with this piece held at this length. A length of 1 is exactly a plain click. */
export function planRun(tool: ToolState, pick: Pick, ctx: ActionContext, length: number): Run {
  const plan = planUse(tool, pick, ctx);
  const nothing = (refusal: string | null): Run => ({ edits: [], world: ctx.world, dir: null, placed: 0, wanted: 0, at: plan.at, refusal });
  if (plan.tries.length === 0) return nothing(plan.refusal ?? null);

  let w = ctx.world;
  let first: Edit | null = null;
  let reason = '';
  for (const e of plan.tries) {
    const verdict = canApply(w, ctx.terrain, e);
    if (verdict.ok) {
      first = e;
      break;
    }
    reason ||= verdict.reason;
  }
  if (!first) return nothing(reason);
  w = applyEdit(w, ctx.terrain, first);
  const edits: Edit[] = [first];

  const growth = growthOf(tool.item);
  const n = clampLength(length, maxLengthOf(tool.item));
  if (growth === null || growth === 'brush' || n === 1) return { edits, world: w, dir: null, placed: 1, wanted: 1, at: plan.at, refusal: null };

  // Where the run is now, which way it goes, and how to make the next edit.
  let cell: CellKey;
  let dir: Dir4 | 'up';
  let make: (c: CellKey) => Edit | null;
  if (first.type === 'placeEdge') {
    const side = faceZone(pick)!;
    const kind = first.kind;
    cell = pick.target;
    dir = edgeDirection(pick, side);
    make = (c) => {
      const edge = edgeOf(c, side);
      return edge === NO_CELL ? null : { type: 'placeEdge', edge, kind };
    };
  } else if (first.type === 'placeFloor') {
    const floor = first.floor;
    cell = first.cell;
    dir = groundDirection(pick);
    make = (c) => ({ type: 'placeFloor', cell: c, floor });
  } else if (first.type === 'placeBlock') {
    const kind = first.kind;
    // The first cell's colour throughout.
    const color = w.blocks.get(first.cell)!.color;
    cell = first.cell;
    dir = growth === 'up' ? 'up' : groundDirection(pick);
    make = (c) => ({ type: 'placeBlock', cell: c, kind, color, from: null });
  } else {
    return { edits, world: w, dir: null, placed: 1, wanted: 1, at: plan.at, refusal: null };
  }

  const waterOnly = first.type === 'placeBlock' && placedInfo(first.kind).waterOnly;
  if (growth === 'area') {
    // A square n across round the first cell, spreading out from it column by column so each piece sits
    // where the ground (or what is built) puts it, a level up or down at most from its neighbour. A cell
    // that will not take the piece is left out, and the square goes on round it; a tree gives way, as it
    // does to a single piece. A first piece that rests on nothing (marble put off the side of a wall)
    // makes a flat slab at its own level instead.
    const less = Math.floor((n - 1) / 2), more = Math.floor(n / 2);
    const [sx, sz] = areaCorner(pick);
    const x0 = keyX(cell), z0 = keyZ(cell), y0 = keyY(cell);
    const slab = !waterOnly && !isSolid(w, ctx.terrain, below(cell));
    const reached = new Set<number>([x0 + z0 * 64]);
    const frontier: CellKey[] = [cell];
    let placed = 1;
    for (let i = 0; i < frontier.length; i++) {
      const from = frontier[i]!;
      for (const d of [N, E, S, W] as const) {
        const [dx, dz] = DIR4[d]!;
        const x = keyX(from) + dx, z = keyZ(from) + dz;
        const u = (x - x0) * sx, v = (z - z0) * sz;
        if (u < -less || u > more || v < -less || v > more || reached.has(x + z * 64)) continue;
        const next = slab ? (inBounds(x, y0, z) ? key(x, y0, z) : NO_CELL) : nextGroundCell(w, ctx, from, d, waterOnly);
        if (next === NO_CELL) continue; // too big a step from here: another neighbour may still reach it
        reached.add(x + z * 64);
        frontier.push(next);
        const edit = make(next);
        if (!edit) continue;
        const steps = canApply(w, ctx.terrain, edit).ok ? [edit] : edit.type === 'placeBlock' ? treeSwap(w, ctx.terrain, edit) : null;
        if (!steps) continue;
        for (const s of steps) w = applyEdit(w, ctx.terrain, s);
        edits.push(...steps);
        placed++;
      }
    }
    return { edits, world: w, dir: null, placed, wanted: n * n, at: plan.at, refusal: null };
  }
  while (edits.length < n) {
    const next = dir === 'up' ? above(cell) : nextGroundCell(w, ctx, cell, dir, waterOnly);
    if (next === NO_CELL) break;
    const edit = make(next);
    if (!edit || !canApply(w, ctx.terrain, edit).ok) break;
    w = applyEdit(w, ctx.terrain, edit);
    edits.push(edit);
    cell = next;
  }
  return { edits, world: w, dir, placed: edits.length, wanted: n, at: plan.at, refusal: null };
}

/**
 * Turns wheel deltas into length steps (design section 7): one step per
 * mouse-wheel notch, one per `INPUT.lengthScroll` pixels of trackpad scroll.
 * Scrolling up (a negative delta) adds.
 */
export function createScrollSteps(): { feed(pixels: number, notch: boolean): number; reset(): void } {
  let acc = 0;
  return {
    feed(pixels, notch) {
      if (pixels === 0) return 0;
      if (notch || Math.abs(pixels) >= INPUT.wheelNotch) {
        acc = 0;
        return pixels < 0 ? 1 : -1;
      }
      if (Math.sign(acc) !== Math.sign(pixels)) acc = 0;
      acc += pixels;
      const steps = Math.trunc(acc / INPUT.lengthScroll);
      acc -= steps * INPUT.lengthScroll;
      return steps === 0 ? 0 : -steps;
    },
    reset() {
      acc = 0;
    },
  };
}
