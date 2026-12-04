// Showcase towns for Global Village: impossible places (see server/showcase.ts). Owner: Forum.

import type { TownBuilder } from '@/scenario/builder';
import { C, attempt, dice, dist, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** A house of a chosen style (1 to 6: 2 is thatch, 3 half-timbered; 0 leaves it to the game) at an exact cell. */
function styledAt(b: TownBuilder, x: number, y: number, z: number, style: number, color: number): void {
  const under = y > 0 && b.world.blocks.get(b.cell(x, y - 1, z))?.kind === 'house' ? b.cell(x, y - 1, z) : null;
  b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: under, style });
}

/** Nothing stands on the ground of this column, and no floor is laid on it. */
const bare = (b: TownBuilder, x: number, z: number): boolean => !b.world.blocks.has(b.cell(x, b.ground(x, z), z)) && !b.world.floors.has(b.cell(x, b.ground(x, z), z));

const STEP: Record<string, readonly [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const DIRS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * A tree as tall as the world: a trunk of rock and timber with a stair winding round it, boughs that climb
 * outward, and on every bough a hanging garden.
 *
 * Nothing here has a leg to the ground. A block may hang one square out from a block that is itself
 * carried from below (the game draws a bracket), so a bough climbs one level for every square it goes
 * out; an arch may hang two squares out from anything solid, so a deck of arches is two squares wider
 * all round than whatever carries it, and decks stacked in tiers spread like a crown.
 */
function worldTree(): Made {
  const T0 = 22, T1 = 25; // the trunk's columns
  const inTrunk = (x: number, z: number): boolean => x >= T0 && x <= T1 && z >= T0 && z <= T1;
  const k = (x: number, z: number): string => `${x},${z}`;
  // The stair: one turn round the foot of the trunk in the rock itself, a step and a landing by turns.
  const turn: [number, number][] = [];
  for (let x = T1; x >= T0 - 1; x--) turn.push([x, T1 + 1]);
  for (let z = T1; z >= T0 - 1; z--) turn.push([T0 - 1, z]);
  for (let x = T0; x <= T1 + 1; x++) turn.push([x, T0 - 1]);
  for (let z = T0; z <= T1 + 1; z++) turn.push([T1 + 1, z]);
  const turnAt = new Map(turn.map(([x, z], i) => [k(x, z), i]));
  const turnHeight = (i: number): number => Math.min(10, Math.floor(i / 2) + 1 + (i % 2));
  // The roots: [bearing in degrees (0 east, 90 south), length, height at the trunk, curl].
  const roots = [[45, 16, 9, 0.03], [-8, 15, 8, -0.04], [98, 14, 4, 0.05], [142, 15, 5, -0.04], [186, 14, 7, 0.04], [230, 15, 8, -0.03], [275, 14, 7, 0.04], [318, 15, 8, -0.04]] as const;
  const rootHeight = (x: number, z: number): number => {
    let h = 0;
    for (const [deg, len, h0, curl] of roots) {
      for (let t = 3; t <= len; t += 0.25) {
        const s = (t - 3) / (len - 3);
        const a = (deg * Math.PI) / 180 + curl * (t - 3) * 3 * Math.sin(s * 4);
        const off = Math.hypot(x - (C + t * Math.cos(a)), z - (C + t * Math.sin(a)));
        if (off < 0.9) h = Math.max(h, 1.6 + (h0 - 1.6) * (1 - s) ** 1.7 + 0.5 - off * 1.5);
      }
    }
    return Math.round(h);
  };
  const b = island('world-tree', 4801, (x, z) => {
    if (inTrunk(x, z)) return 10;
    const i = turnAt.get(k(x, z));
    if (i !== undefined) return turnHeight(i);
    const a = Math.atan2(z - C, x - C), d = dist(x, z);
    // Wider toward the south-east, where the village is.
    const edge = 10 + 1.0 * Math.sin(a * 3 + 0.6) + 0.6 * Math.sin(a * 5 + 2) + 2.2 * Math.max(0, Math.cos(a - Math.PI / 4)) ** 2;
    const base = d < edge - 1.7 ? 2 : d < edge ? 1 : 0;
    if (x === 25 && z >= 27) return z <= 30 ? Math.max(1, base) : base; // the way to the foot of the stair stays open
    return Math.max(base, rootHeight(x, z));
  });
  const roll = dice(4801);
  const BARK = 6, TIMBER = 3;
  const free = (x: number, y: number, z: number): boolean => y <= 31 && y >= b.ground(x, z) && !b.world.blocks.has(b.cell(x, y, z));
  const wood = (x: number, y: number, z: number): void => {
    if (!free(x, y, z)) throw new Error(`world-tree: no room for timber at (${x}, ${y}, ${z})`);
    styledAt(b, x, y, z, TIMBER, BARK);
  };
  // Two decks that touched at one level would join into one bridge and grow legs, so each arch remembers
  // the bough it belongs to and a meeting is a mistake in the plan.
  const owner = new Map<number, number>();
  let limb = 0;
  const arch = (x: number, y: number, z: number): void => {
    if (!free(x, y, z)) throw new Error(`world-tree: no room for an arch at (${x}, ${y}, ${z})`);
    for (const [dx, dz] of DIRS) {
      const other = owner.get(b.cell(x + dx, y, z + dz));
      if (other !== undefined && other !== limb) throw new Error(`world-tree: boughs ${other} and ${limb} meet at (${x}, ${y}, ${z})`);
    }
    owner.set(b.cell(x, y, z), limb);
    b.block('arch', x, y, z);
  };

  // The stair in the rock.
  turn.forEach(([x, z], i) => {
    if (i % 2 === 0 && i < 18) b.put('stairs', x, z);
    else b.path(x, z);
  });
  // The trunk above the rock: timber, four square to level 19, then two square to the head.
  const SPLIT = 19, HEAD = 25;
  for (let y = 10; y <= SPLIT; y++) each(T0, T0, T1, T1, (x, z) => void ((y === SPLIT || x === T0 || x === T1 || z === T0 || z === T1) && wood(x, y, z)));
  for (let y = SPLIT + 1; y <= HEAD; y++) each(23, 23, 24, 24, (x, z) => wood(x, y, z));
  // The stair goes on up the south face on timber steps, to a landing at level 14.
  for (let s = 0; s < 4; s++) {
    wood(25 - s, 9 + s, 26);
    wood(25 - s, 10 + s, 26);
    b.block('stairs', 26 - s, 10 + s, 26);
  }

  type At = readonly [x: number, y: number, z: number];
  /** Places a bush may grow on a bough; the decks that carry the gardens; the gardens themselves. */
  const perches: At[] = [];
  const decks: At[] = [];
  const gardens: { at: At; r: number }[] = [];
  /**
   * A bough from `from`: a capital letter climbs one square out and one up, a small one bridges two squares out
   * and one up. `from` is the bough's first block when `bud` is set (it must touch the trunk), else the top
   * of a bough already there. Returns the top block after each step.
   */
  const bough = ([x, y, z]: At, steps: string, bud = true): At[] => {
    limb++;
    // Timber, while it is one piece with the trunk or has land under it. Past a bridge and out over the sea it
    // is stone: a lone timber block there would be a house on stilts, and let a ladder down to the water.
    let apart = !bud;
    const block = (bx: number, by: number, bz: number): void => (apart && b.ground(bx, bz) === 0 ? arch(bx, by, bz) : wood(bx, by, bz));
    if (bud) {
      wood(x, y, z);
      wood(x, ++y, z);
    }
    const nodes: At[] = [[x, y, z]];
    for (const s of steps) {
      const [dx, dz] = STEP[s.toUpperCase()]!;
      perches.push([x, y + 1, z]);
      if (s === s.toUpperCase()) {
        x += dx;
        z += dz;
        block(x, y, z);
      } else {
        arch(x + dx, y, z + dz);
        arch(x + 2 * dx, y, z + 2 * dz);
        x += 2 * dx;
        z += 2 * dz;
        apart = true;
      }
      block(x, ++y, z);
      nodes.push([x, y, z]);
    }
    return nodes;
  };
  /** A hanging garden over the top block of a bough: decks of arches in tiers, each two squares wider all round, out to `r`. */
  const garden = (nodes: readonly At[], r: number): readonly At[] => {
    const [cx, top, cz] = nodes[nodes.length - 1]!;
    let y = top;
    for (let rr = r % 2 === 0 ? 2 : 1; rr <= r; rr += 2) {
      y++;
      each(cx - rr, cz - rr, cx + rr, cz + rr, (x, z) => {
        if (Math.abs(x - cx) + Math.abs(z - cz) > rr) return;
        arch(x, y, z);
        if (rr === r) decks.push([x, y, z]);
      });
    }
    gardens.push({ at: [cx, y, cz], r });
    return nodes;
  };

  // The low boughs, one to each quarter, and the twigs off them.
  const west = garden(bough([21, 7, 23], 'WwwWww'), 4);
  const north = garden(bough([24, 9, 21], 'nnNnn'), 4);
  const east = garden(bough([26, 10, 24], 'eeEee'), 4);
  const south = garden(bough([24, 6, 26], 'SSsssS'), 4);
  garden(bough(west[2]!, 'Nn', false), 2);
  garden(bough(west[2]!, 'S', false), 2);
  garden(bough(north[2]!, 'Ww', false), 2);
  garden(bough(east[1]!, 'N', false), 2);
  garden(bough(south[2]!, 'Ww', false), 2);
  garden(bough(west[4]!, 'nN', false), 2);
  garden(bough(west[4]!, 'Ss', false), 2);
  garden(bough(south[4]!, 'Ee', false), 2);
  garden(bough(south[4]!, 'Ww', false), 2);
  garden(bough(east[3]!, 'Ss', false), 2);
  garden(bough(east[3]!, 'Nn', false), 2);
  garden(bough(north[3]!, 'Ee', false), 2);
  // The middle boughs, between them.
  garden(bough([26, 14, 25], 'EsEs'), 4);
  garden(bough([21, 11, 25], 'WsWs'), 4);
  garden(bough([21, 13, 22], 'NwnW'), 4);
  garden(bough([26, 14, 22], 'NenE'), 4);
  // The upper boughs.
  garden(bough([21, 17, 24], 'WwW'), 3);
  garden(bough([26, 17, 23], 'EeE'), 3);
  garden(bough([24, 17, 21], 'NnN'), 3);
  garden(bough([23, 17, 26], 'SsS'), 3);
  // The top boughs, from the narrow trunk.
  garden(bough([25, 20, 24], 'es'), 2);
  garden(bough([22, 20, 23], 'wn'), 2);
  garden(bough([24, 20, 22], 'ne'), 2);
  garden(bough([23, 20, 25], 'sw'), 2);
  // The crown: three tiers over the head of the trunk, and a tuft above them.
  limb++;
  const around = (x: number, z: number): number => Math.max(0, 23 - x, x - 24) + Math.max(0, 23 - z, z - 24);
  for (let tier = 1; tier <= 3; tier++) {
    each(LO, LO, HI, HI, (x, z) => {
      if (around(x, z) > tier * 2 || dist(x, z) > 7.3) return;
      arch(x, HEAD + tier, z);
      if (tier === 3 && around(x, z) > 0) decks.push([x, HEAD + tier, z]);
    });
  }
  each(23, 23, 24, 24, (x, z) => wood(x, HEAD + 4, z));
  each(LO, LO, HI, HI, (x, z) => {
    if (around(x, z) > 2) return;
    arch(x, HEAD + 5, z);
    decks.push([x, HEAD + 5, z]);
  });

  // A tree house in the bigger gardens, and in half the small ones.
  gardens.forEach(({ at: [x, y, z], r }, n) => {
    if (r < 3 && n % 2 === 0) return;
    const color = [0, 2, 4, 5, 1, 7][n % 6]!;
    for (let f = 1; f <= (r === 4 ? 2 : 1); f++) styledAt(b, x, y + f, z, 2, color);
  });
  // Bridges from garden to garden: wherever two decks at one level face each other across a gap of three
  // squares or less, an arch walk a step above them, standing on the edge of each, and a step up to it.
  const deckAt = new Map(decks.map(([x, y, z]) => [b.cell(x, y, z), owner.get(b.cell(x, y, z))!]));
  const clear = (x: number, y: number, z: number): boolean => free(x, y, z) && DIRS.every(([dx, dz]) => !owner.has(b.cell(x + dx, y, z + dz)));
  for (const [x, y, z] of decks) {
    for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
      for (let gap = 1; gap <= 3; gap++) {
        const fx = x + dx * (gap + 1), fz = z + dz * (gap + 1);
        const far = deckAt.get(b.cell(fx, y, fz));
        if (far === undefined || far === deckAt.get(b.cell(x, y, z))) continue;
        const span = Array.from({ length: gap + 2 }, (_v, n): [number, number] => [x + dx * n, z + dz * n]);
        // Open air under the walk, and nothing beside it to join it to.
        if (!span.every(([sx, sz]) => clear(sx, y + 1, sz)) || !span.slice(1, -1).every(([sx, sz]) => free(sx, y, sz))) continue;
        limb++;
        for (const [sx, sz] of span) arch(sx, y + 1, sz);
        for (const [sx, sz] of [[x - dx, z - dz], [fx + dx, fz + dz]] as const) {
          if (deckAt.has(b.cell(sx, y, sz)) && free(sx, y + 1, sz)) b.block('stairs', sx, y + 1, sz);
        }
        break;
      }
    }
  }
  // And one flight of steps wherever a garden's edge lies beside another's a level higher: the one nearest the camera.
  const flights = new Map<string, At>();
  for (const [x, y, z] of decks) {
    if (!free(x, y + 1, z)) continue;
    const up = DIRS.find(([dx, dz]) => deckAt.has(b.cell(x + dx, y + 1, z + dz)) && free(x + dx, y + 2, z + dz));
    if (!up) continue;
    const pair = `${deckAt.get(b.cell(x, y, z))} ${deckAt.get(b.cell(x + up[0], y + 1, z + up[1]))}`;
    const best = flights.get(pair);
    if (!best || x + z > best[0] + best[2]) flights.set(pair, [x, y + 1, z]);
  }
  for (const [x, y, z] of flights.values()) b.block('stairs', x, y, z);
  // Gardens on every deck, and trees; a bush on the boughs here and there.
  for (const [x, y, z] of decks) {
    if (!free(x, y + 1, z)) continue;
    b.edit({ type: 'placeFloor', cell: b.cell(x, y + 1, z), floor: 'garden' });
    if (roll() < 0.72) b.block('tree', x, y + 1, z);
  }
  for (const [x, y, z] of perches) if (free(x, y, z) && roll() < 0.6) attempt(() => b.block('tree', x, y, z));
  each(T0, T0, T1, T1, (x, z) => void (free(x, SPLIT + 1, z) && b.block('tree', x, SPLIT + 1, z)));

  // The village at the foot, laid on the ground itself (the crown is overhead): a path from the landing stage
  // to the stair, a little square beside it, cottages between the roots.
  const lay = (floor: 'path' | 'plaza', x: number, z: number): void => void b.edit({ type: 'placeFloor', cell: b.cell(x, b.ground(x, z), z), floor });
  let shore = 27;
  while (b.ground(25, shore) > 0) shore++;
  for (let z = 27; z < shore; z++) lay('path', 25, z);
  for (let z = shore; z < shore + 4; z++) b.block('dock', 25, 0, z);
  each(22, 29, 24, 31, (x, z) => lay('plaza', x, z));
  for (const [kind, x, z] of [['fountain', 23, 30], ['stall', 22, 29], ['stall', 24, 31], ['stall', 22, 31]] as const) b.block(kind, x, b.ground(x, z), z);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) !== 2 || !free(x, 2, z) || b.world.floors.has(b.cell(x, 2, z)) || x === 26 || x === 24) return;
    if (dist(x, z) > 5.5 && x + z > 42 && roll() < 0.42) styledAt(b, x, 2, z, 2, [0, 2, 5, 7, 4][Math.floor(roll() * 5)]!);
    else if (roll() < 0.1) b.block('tree', x, 2, z);
  });
  return { b, camera: { yaw: 45, pitch: 24, zoom: 1.15, target: [C, 13, C] } };
}

/**
 * The tower of Babel: one round tower filling the island, its street winding up the outside from the shore,
 * five turns of arcades, houses crowded against every wall, and the top not finished.
 */
function babel(): Made {
  const R0 = 17, WIDE = 3, RISE = 5, CORE = 3.7, TAU = Math.PI * 2;
  const START = (20 * Math.PI) / 180; // where the street leaves the shore: east, a little toward the camera
  /** How far out a column is, and how far round the turn from the foot of the street (0 to 1). */
  const polar = (x: number, z: number): [number, number] => [dist(x, z), (((Math.atan2(z - C, x - C) - START) % TAU) + TAU) % TAU / TAU];
  /** Which turn of the street a column is on (−1: outside the tower), and how far across it (0 at the outer edge). */
  const turnOf = (x: number, z: number): [number, number] => {
    const [r, t] = polar(x, z);
    const s = (R0 - r) / WIDE - t;
    return [Math.floor(s), s - Math.floor(s)];
  };
  // The summit: a ring of wall left at uneven heights round an open floor.
  const coreLevel = (x: number, z: number): number => {
    const r = dist(x, z);
    if (r < CORE - 1.3) return 22;
    return 25 + Math.round(1.6 * Math.cos(Math.atan2(z - C, x - C) - 3.6) + 0.8 * Math.sin(x * 2.3 + z * 1.7));
  };
  /** The level of the top of every column: sea 0, shore 1, the street climbing five levels a turn. */
  const level = (x: number, z: number): number => {
    const [r, t] = polar(x, z);
    if (r < CORE) return coreLevel(x, z);
    const [k] = turnOf(x, z);
    if (k < 0) return r < 19.2 ? 1 : 0;
    return 1 + Math.floor(RISE * (k + t));
  };
  const lowest = (x: number, z: number): number => Math.min(level(x, z), ...DIRS.map(([dx, dz]) => level(x + dx, z + dz)));
  /** A column with a drop of two or more beside it is wall: built of blocks from the foot of the drop. */
  const isWall = (x: number, z: number): boolean => level(x, z) - lowest(x, z) >= 2;
  /** The crag the tower is built round: on the south side the lower turns are the bare rock, not yet faced. */
  const crag = (x: number, z: number): boolean => {
    const a = (Math.atan2(z - C, x - C) * 180) / Math.PI;
    return a > 64 && a < 103 && dist(x, z) > 8.5;
  };
  const b = island('babel', 4802, (x, z) => Math.min(10, isWall(x, z) && !crag(x, z) ? lowest(x, z) : level(x, z)));
  const roll = dice(4802);
  const STONE = 6;
  const inCore = (x: number, z: number): boolean => dist(x, z) < CORE;
  each(LO, LO, HI, HI, (x, z) => {
    const top = level(x, z);
    if (top <= b.ground(x, z)) return;
    // Arcades, tier on tier, under a coping; inside the shell only the floor is built. The summit's wall
    // has no coping yet on half its columns.
    if (isWall(x, z)) for (let y = b.ground(x, z); y < top - 1; y++) b.block('arch', x, y, z, { color: STONE });
    if (inCore(x, z) && isWall(x, z) && roll() < 0.5) b.block('arch', x, top - 1, z, { color: STONE });
    else b.block('marble', x, top - 1, z, { color: (x + z) % 2 === 0 ? STONE : 3 });
  });
  // The street on the outer two thirds of every turn, a flight wherever it steps up; houses against the wall behind.
  const onStreet = (x: number, z: number): boolean => {
    const [k, f] = turnOf(x, z);
    return k >= 0 && !inCore(x, z) && f < 0.64;
  };
  const lay = (floor: 'path', x: number, z: number): void => void b.edit({ type: 'placeFloor', cell: b.cell(x, level(x, z), z), floor });
  each(LO, LO, HI, HI, (x, z) => {
    const [k, f] = turnOf(x, z);
    if (k < 0 || inCore(x, z)) return;
    const top = level(x, z);
    if (f < 0.64) {
      if (DIRS.some(([dx, dz]) => onStreet(x + dx, z + dz) && level(x + dx, z + dz) === top + 1)) b.block('stairs', x, top, z);
      // Scaffold poles along the parapet of the top turns, where the work still is.
      else if (k >= 3 && isWall(x, z) && roll() < 0.16) for (let n = 0; n < 2 + Math.floor(roll() * 2); n++) b.block('pillar', x, top + n, z);
      else lay('path', x, z);
      return;
    }
    if (isWall(x, z)) return;
    if (crag(x, z)) return void (roll() < 0.55 && b.block('tree', x, top, z));
    // Houses in runs of one colour, a gap now and then.
    const [, t] = polar(x, z);
    const plot = Math.floor(t * (22 - 3.5 * k));
    const pick = (plot * 7 + k * 3) % 9;
    if (pick === 4) return void (roll() < 0.6 && b.block('tree', x, top, z));
    const color = [0, 6, 5, 2, 0, 5, 6, 0, 2][pick]!;
    const floors = 1 + ((plot * 5 + k) % 3 === 0 ? 1 : 0) + (roll() < 0.25 ? 1 : 0);
    for (let n = 0; n < floors; n++) styledAt(b, x, top + n, z, 6, color);
  });

  // The works at the summit: scaffold poles on the open floor, and a crane on the highest of the wall.
  for (const [x, z, tall] of [[23, 23, 5], [24, 24, 3], [23, 25, 6], [25, 23, 4]] as const) b.stack('pillar', x, z, { floors: tall });
  /** A crane: a mast of pillars and a jib of arches hanging out from its head. */
  const crane = (x: number, z: number, tall: number, [dx, dz]: readonly [number, number]): void => {
    const head = level(x, z) + tall;
    for (let y = level(x, z); y < head; y++) b.block('pillar', x, y, z);
    for (let n = -2; n <= 2; n++) b.block('arch', x + dx * n, head, z + dz * n, { color: STONE });
  };
  let mast: [number, number] = [0, 0];
  each(20, 20, 27, 27, (x, z) => void (inCore(x, z) && isWall(x, z) && level(x, z) > level(...mast) && (mast = [x, z])));
  crane(mast[0], mast[1], 30 - level(...mast), [1, 0]);
  crane(30, 26, 3, [0, 1]);

  // The shore: a landing stage where the street begins, a way up from it, market stalls, palms.
  for (let x = 42; x <= 46; x++) b.block('dock', x, 0, 30);
  for (let x = 41; !onStreet(x, 30); x--) lay('path', x, 30);
  for (const [kind, x, z] of [['stall', 40, 31], ['stall', 41, 29], ['stall', 39, 32]] as const) attempt(() => b.block(kind, x, 1, z));
  each(LO, LO, HI, HI, (x, z) => {
    if (level(x, z) === 1 && turnOf(x, z)[0] < 0 && bare(b, x, z) && roll() < 0.22) b.block('tree', x, 1, z);
  });
  return { b, camera: { yaw: 45, pitch: 28, zoom: 1.22, target: [C + 0.5, 10.5, C + 0.5] } };
}

/**
 * A town the wrong way up: a pyramid of arcades standing on its point on a needle of rock, eight tiers
 * spreading over the sea to carry a whole town. The only way up is one long ladder.
 *
 * Every tier is two courses of arches. The lower is a whole floor: its middle stands on the tier below and
 * its edge hangs two squares farther out, which is as far as an arch will hang. The upper is a ring standing
 * on that edge, to carry the next tier; on the last tier it is a whole floor again, the town's.
 */
function upsideDown(): Made {
  const NEEDLE = 6, TIERS = 8, TOP = NEEDLE + TIERS * 2; // the level the town stands on
  const MID = 23; // the needle's column
  /** How many squares a column is from the needle, counted along the grid: the tiers are squares set cornerwise. */
  const around = (x: number, z: number): number => Math.abs(x - MID) + Math.abs(z - MID);
  const b = island('upside-down', 4803, (x, z) => {
    if (around(x, z) === 0) return NEEDLE;
    const d = dist(x, z, MID, MID) + 0.6 * Math.sin(Math.atan2(z - MID, x - MID) * 3 + 1);
    return d < 2.4 ? 3 : d < 3.8 ? 2 : d < 5.4 ? 1 : 0;
  });
  const roll = dice(4803);
  const OUT = TIERS * 2;
  // The town's plan, decided before its floor is laid: a square in the middle, avenues toward the four corners,
  // a road round, houses in the blocks between and the fields along the edge.
  const use = (x: number, z: number): 'plaza' | 'path' | 'house' | 'garden' => {
    const a = around(x, z);
    if (Math.abs(x - MID) <= 2 && Math.abs(z - MID) <= 2) return 'plaza';
    if (a >= OUT - 2) return 'garden';
    const far = Math.max(Math.abs(x - MID), Math.abs(z - MID));
    if (x === MID || z === MID || far === 6) return 'path';
    return 'house';
  };
  const at = (x: number, z: number): number => x + z * 64;
  // What is not an ordinary house: the church and the clock tower by the square, a mill and a light near two
  // corners, and on the edge nearest the camera the house the ladder hut hangs from.
  const CHURCH = [[19, 26], [18, 26], [19, 27], [18, 27]] as const;
  const SPIRE = [20, 26] as const, CLOCK = [20, 20] as const, MILL = [36, 22] as const, LIGHT = [22, 38] as const, LADDER = [31, 31] as const;
  const kept = new Set([...CHURCH, SPIRE, CLOCK, MILL, LIGHT, LADDER].map(([x, z]) => at(x, z)));
  const homes = new Map<number, number>(); // column → storeys
  each(LO, LO, HI, HI, (x, z) => {
    if (around(x, z) > OUT || use(x, z) !== 'house' || kept.has(at(x, z))) return;
    const inner = Math.max(Math.abs(x - MID), Math.abs(z - MID)) < 6;
    if (roll() < (inner ? 0.8 : 0.6)) homes.set(at(x, z), 1 + (roll() < (inner ? 0.7 : 0.3) ? 1 : 0) + (inner && roll() < 0.3 ? 1 : 0));
  });
  for (const [x, z] of CHURCH) homes.set(at(x, z), 2);
  // The pyramid. Under a house the floor is a block of house, not arch: a house standing straight on arches
  // is taken for a shop on a bridge, and every house in town would be one.
  for (let k = 1; k <= TIERS; k++) {
    const y = NEEDLE + 2 * (k - 1);
    each(LO, LO, HI, HI, (x, z) => {
      const a = around(x, z);
      if (a > 2 * k) return;
      if (y >= b.ground(x, z)) b.block('arch', x, y, z, { color: 5 });
      if (k < TIERS && a < 2 * k - 1) return;
      if (k === TIERS && homes.has(at(x, z))) styledAt(b, x, y + 1, z, 0, 7);
      else b.block('arch', x, y + 1, z, { color: 5 });
    });
  }
  const lay = (floor: 'plaza' | 'path' | 'garden', x: number, z: number): void => void b.edit({ type: 'placeFloor', cell: b.cell(x, TOP, z), floor });
  const church = new Set(CHURCH.map(([x, z]) => at(x, z)));
  each(LO, LO, HI, HI, (x, z) => {
    if (around(x, z) > OUT || (kept.has(at(x, z)) && !church.has(at(x, z)))) return;
    const what = use(x, z);
    const floors = homes.get(at(x, z));
    if (floors !== undefined) {
      // White and pale walls under blue roofs; one colour to a little block of the plan, so neighbours join.
      const color = church.has(at(x, z)) ? 5 : [5, 0, 5, 2, 5, 3, 1][(Math.floor(x / 2) * 3 + Math.floor(z / 2) * 5) % 7]!;
      for (let n = 0; n < floors; n++) styledAt(b, x, TOP + n, z, 1, color);
    } else if (what === 'garden') {
      // The fields along the edge: one garden all the way round, and with a mill standing in it, all of it wheat.
      lay('garden', x, z);
      if (dist(x, z, MILL[0], MILL[1]) > 2.9 && roll() < 0.5) b.block('tree', x, TOP, z);
    } else if (what === 'house') {
      // Yards and lanes between the houses, paved.
      lay('path', x, z);
      if (roll() < 0.3) b.block('tree', x, TOP, z);
    } else {
      lay(what, x, z);
    }
  });
  b.block('fountain', MID, TOP, MID).block('stall', 21, TOP, 25).block('stall', 25, TOP, 21).block('stall', 25, TOP, 25);
  for (let n = 0; n < 7; n++) b.block('tower', CLOCK[0], TOP + n, CLOCK[1], { color: 0 });
  for (let n = 0; n < 5; n++) b.block('tower', SPIRE[0], TOP + n, SPIRE[1], { color: 5 });
  for (let n = 0; n < 2; n++) b.block('windmill', MILL[0], TOP + n, MILL[1]);
  for (let n = 0; n < 5; n++) b.block('lighthouse', LIGHT[0], TOP + n, LIGHT[1]);
  // The way up: a hut bracketed out from the edge with nothing under it but the sea is a fisher's hut on
  // stilts, and lets its ladder down all the way to the water.
  for (let n = 0; n < 2; n++) styledAt(b, LADDER[0], TOP + n, LADDER[1], 1, 5);
  styledAt(b, LADDER[0] + 1, TOP, LADDER[1], 2, 2);

  // The islet: palms and a landing stage.
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h >= 1 && h <= 3 && roll() < 0.3) b.block('tree', x, h, z);
  });
  let shore = MID + 1;
  while (b.ground(MID + 2, shore) > 0) shore++;
  for (let z = shore; z < shore + 4; z++) b.block('dock', MID + 2, 0, z);
  // A raft at the foot of the ladder (the squares the ladder may come down in are left as open water).
  for (const [dx, dz] of [[2, 1], [3, 1], [2, 2]] as const) b.block('dock', LADDER[0] + dx, 0, LADDER[1] + dz);
  return { b, camera: { yaw: 30, pitch: 25, zoom: 1.33, target: [MID, 12.4, MID] } };
}

export const FANTASY: readonly Recipe[] = [
  { id: 'world-tree', title: 'World tree', make: worldTree },
  { id: 'babel', title: 'Babel', make: babel },
  { id: 'upside-down', title: 'Upside-down town', make: upsideDown },
];
