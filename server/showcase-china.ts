// Showcase towns for Global Village: Chinese landscapes and architecture (see server/showcase.ts). Owner: Forum.

import { columnIndex } from '@/core/grid';
import { hash, rand } from '@/core/rand';
import type { TownBuilder } from '@/scenario/builder';
import { C, attempt, dice, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** House styles (src/style/houses.ts): Tudor is timber-framed under red tiles, Manor has the slate roof, Farm the green one, Villa the orange (red on yellow walls). */
const TUDOR = 3, MANOR = 4, FARM = 5, VILLA = 6;
/** Wall colours. */
const YELLOW = 0, PINK = 2, WHITE = 5, PEACH = 6;

/** Roof tiles of a pavilion or a temple: red, blue, orange, green, violet. */
const RED = 0, ORANGE = 2, GREEN = 3;
/**
 * Waits for the roof wanted (as in showcase-stone.ts): a pavilion's tiles are drawn by lot from the number of
 * the first block of its marble, so a block is set and taken away until the next one begins a roof in `want`.
 */
function tiles(b: TownBuilder, ...want: number[]): void {
  const next = (): number => Math.floor(rand(hash(b.world.seed, 'structure', b.world.nextSeq), 'roof') * 5);
  while (!want.includes(next())) b.block('marble', 24, 31, 24).erase(24, 31, 24);
}

/** An eight-sided pavilion: a roof of four on four pillars, its north-west corner at (x, z). */
function pavilion(b: TownBuilder, x0: number, z0: number, ...roof: number[]): void {
  each(x0, z0, x0 + 1, z0 + 1, (x, z) => void b.stack('pillar', x, z, { floors: 2 }));
  tiles(b, ...roof);
  each(x0, z0, x0 + 1, z0 + 1, (x, z) => void b.put('marble', x, z, { color: 0 }));
}

const DIRS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** A house of a chosen style, `floors` storeys on one column, its foot at level `y` (the top of the column when not given). */
function styled(b: TownBuilder, x: number, z: number, style: number, color: number, floors = 1, y = b.onTerrain(x, z)): void {
  for (let f = 0; f < floors; f++) {
    const below = b.world.blocks.has(b.cell(x, y + f - 1, z)) ? b.cell(x, y + f - 1, z) : null;
    b.edit({ type: 'placeBlock', cell: b.cell(x, y + f, z), kind: 'house', color, from: below, style });
  }
}

/** A way laid along a line of columns: a path where the ground is level, a stair wherever it steps up or down by one. */
function way(b: TownBuilder, cells: readonly (readonly [number, number])[]): void {
  const stair = new Set<number>();
  for (let k = 1; k < cells.length; k++) {
    const [ax, az] = cells[k - 1]!, [bx, bz] = cells[k]!;
    const d = b.ground(bx, bz) - b.ground(ax, az);
    if (Math.abs(d) > 1) throw new Error(`way: too steep between (${ax}, ${az}) and (${bx}, ${bz})`);
    // The stair stands on the lower of the two columns.
    if (d === 1) stair.add(k - 1);
    else if (d === -1) stair.add(k);
  }
  cells.forEach(([x, z], k) => {
    if (b.onTerrain(x, z) !== b.ground(x, z) || b.world.floors.has(b.cell(x, b.ground(x, z), z))) return;
    if (stair.has(k)) b.put('stairs', x, z);
    else b.path(x, z);
  });
}

/** Every column from one point to the next, along x first and then z. */
function line(...points: (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = [[points[0]![0], points[0]![1]]];
  for (const [x, z] of points.slice(1)) {
    let [px, pz] = out[out.length - 1]!;
    while (px !== x) out.push([(px += Math.sign(x - px)), pz]);
    while (pz !== z) out.push([px, (pz += Math.sign(z - pz))]);
  }
  return out;
}

/** Fujian tulou: four round earthen houses and a square one on a mountainside, each a ring of rooms round a courtyard. */
function tulou(): Made {
  interface Lou { cx: number; cz: number; rx: number; rz: number; level: number; floors: number; gate: readonly [number, number]; inner?: number }
  // Four dishes and a soup: the square house in the middle (below), a round one on each side of it.
  const rounds: readonly Lou[] = [
    { cx: 27, cz: 12, rx: 6.2, rz: 6.2, level: 6, floors: 3, gate: [27, 18], inner: 3.2 },
    { cx: 11, cz: 21, rx: 5.2, rz: 5.2, level: 7, floors: 4, gate: [16, 21] },
    { cx: 35, cz: 26, rx: 4.2, rz: 4.2, level: 3, floors: 3, gate: [31, 26] },
    { cx: 20, cz: 36, rx: 5.2, rz: 5.2, level: 2, floors: 3, gate: [20, 31] },
  ];
  const within = (l: Lou, x: number, z: number, grow = 0): boolean => ((x - l.cx) / (l.rx + grow)) ** 2 + ((z - l.cz) / (l.rz + grow)) ** 2 <= 1;
  const SQ = 4; // the square house's ground
  const inSquare = (x: number, z: number, grow = 0): boolean => Math.max(Math.abs(x - 23), Math.abs(z - 24)) <= 3 + grow;
  // The ways from the lane round the square house to each gate, and the ground under them.
  const spokes: readonly (readonly [number, number, number])[][] = [
    [[27, 20, 4], [27, 19, 5]],
    [[19, 21, 4], [18, 21, 5], [17, 21, 6]],
    [[27, 26, 4], [28, 26, 3], [29, 26, 3], [30, 26, 3]],
    [[20, 28, 4], [20, 29, 3], [20, 30, 2]],
  ];
  const cut = new Map<number, number>();
  for (const s of spokes) for (const [x, z, h] of s) cut.set(columnIndex(x, z), h);
  const stream = (x: number, z: number): boolean => Math.abs(x - z + 1) <= 1 && x + z >= 59;
  const b = island('tulou', 4601, (x, z) => {
    // The corners of the map are cut off, all but the one at the head of the valley.
    const shore = (x < C && z < C ? 35 : 30) - Math.abs(x - C) - Math.abs(z - C);
    if (shore < 0) return 0;
    const own = cut.get(columnIndex(x, z));
    if (own !== undefined) return own;
    for (const l of rounds) if (within(l, x, z, 1.7)) return l.level;
    if (inSquare(x, z, 1)) return SQ;
    if (stream(x, z)) return 0;
    // A valley running down toward the camera (south-east), a mountain at its head and a hill on either hand.
    const u = (x - z) * Math.SQRT1_2, v = (x + z - 47) * Math.SQRT1_2;
    const e = 4.5 - 0.2 * v + Math.max(0, -v - 9) * 0.3 + Math.max(0, Math.abs(u) - 11) * 0.4 + 0.5 * Math.sin(x * 0.9 + z * 0.3) * Math.cos(z * 0.7);
    return Math.max(1, Math.min(10, e, 1 + shore * 1.5));
  });
  const roll = dice(4601);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  /** The outermost cells of a round shape, and the odd cell they shut in on three sides, so the ring has no notch. */
  const rim = (inside: (x: number, z: number) => boolean): ((x: number, z: number) => boolean) => {
    const outer = (x: number, z: number): boolean => inside(x, z) && [-1, 0, 1].some((dx) => [-1, 0, 1].some((dz) => !inside(x + dx, z + dz)));
    return (x, z) => outer(x, z) || (inside(x, z) && DIRS.filter(([dx, dz]) => outer(x + dx, z + dz)).length >= 3);
  };
  /** One house: the ring `wall` of earth-yellow rooms under dark roofs, a gate through it, the yard paved, a hall and a well in it. */
  const raise = (wall: (x: number, z: number) => boolean, yard: (x: number, z: number) => boolean, level: number, floors: number, gate: readonly [number, number], hall: readonly (readonly [number, number])[], well: readonly [number, number]): void => {
    each(LO, LO, HI, HI, (x, z) => {
      if (!wall(x, z) && !yard(x, z)) return;
      take(x, z);
      if (b.onTerrain(x, z) !== level || b.world.floors.has(b.cell(x, level, z))) return; // the inner ring's
      if (!wall(x, z)) {
        if (hall.some(([hx, hz]) => hx === x && hz === z)) styled(b, x, z, MANOR, WHITE, 1);
        else if (well[0] === x && well[1] === z) b.put('fountain', x, z);
        else b.path(x, z);
      } else if (x === gate[0] && z === gate[1]) {
        b.path(x, z);
        if (floors > 1) {
          b.block('arch', x, level, z);
          styled(b, x, z, MANOR, YELLOW, floors - 1, level + 1);
        }
      } else {
        styled(b, x, z, MANOR, YELLOW, floors);
      }
    });
  };
  for (const l of rounds) {
    const edge = rim((x, z) => within(l, x, z));
    if (l.inner) {
      // A ring within the ring: one storey, its own gate in line with the great one.
      const core = (x: number, z: number): boolean => Math.hypot(x - l.cx, z - l.cz) <= l.inner!;
      const coreEdge = rim(core);
      raise(coreEdge, (x, z) => core(x, z) && !coreEdge(x, z), l.level, 1, [l.cx + Math.sign(l.gate[0] - l.cx) * 3, l.cz + Math.sign(l.gate[1] - l.cz) * 3], [], [l.cx, l.cz]);
    }
    raise(edge, (x, z) => within(l, x, z) && !edge(x, z), l.level, l.floors, l.gate, l.inner ? [] : [[l.cx, l.cz]], l.inner ? [-1, -1] : [l.cx + 1, l.cz + 1]);
  }
  raise((x, z) => inSquare(x, z) && !inSquare(x, z, -1), (x, z) => inSquare(x, z, -1), SQ, 4, [23, 27], [[23, 24], [24, 24]], [22, 25]);
  // The lane round the square house, and the ways out to the four gates.
  each(19, 20, 27, 28, (x, z) => {
    if (!inSquare(x, z) && !cut.has(columnIndex(x, z))) b.path(x, z);
    take(x, z);
  });
  for (const s of spokes) {
    way(b, s.map(([x, z]) => [x, z] as const));
    for (const [x, z] of s) take(x, z);
  }
  // A pavilion on the mountain, looking down on the five houses.
  pavilion(b, 13, 9, ORANGE, RED);
  each(13, 9, 14, 10, take);
  // Rice terraces: every paddy joined to the stream is one flooded field, so they spread from its banks up the
  // lower slopes, round the two near houses, as far as the ground stays low.
  const free = (x: number, z: number): boolean => b.ground(x, z) > 0 && !used.has(columnIndex(x, z)) && b.onTerrain(x, z) === b.ground(x, z);
  const paddy = (x: number, z: number): boolean => free(x, z) && b.ground(x, z) <= 4 && x + z >= 50 && !DIRS.some(([dx, dz]) => b.ground(x + dx, z + dz) === 0 && !stream(x + dx, z + dz));
  const flood: [number, number][] = [];
  each(LO, LO, HI, HI, (x, z) => void (stream(x, z) && b.ground(x, z) === 0 && flood.push([x, z])));
  while (flood.length > 0) {
    const [x, z] = flood.pop()!;
    for (const [dx, dz] of DIRS) {
      if (!paddy(x + dx, z + dz)) continue;
      b.garden(x + dx, z + dz);
      take(x + dx, z + dz);
      flood.push([x + dx, z + dz]);
    }
  }
  // Forest on the mountain and the hills, thinner between the houses.
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z)) return;
    const u = (x - z) * Math.SQRT1_2, v = (x + z - 47) * Math.SQRT1_2;
    if (roll() < (Math.abs(u) > 13 || v < -9 ? 0.6 : 0.2)) b.put('tree', x, z);
  });
  // A plank bridge over the stream.
  for (let z = 31; z <= 33; z++) b.block('dock', 31, 0, z);
  return { b, camera: { yaw: 45, pitch: 46, zoom: 1.19, target: [C + 0.5, 3, C + 0.5] } };
}

/** The Hanging Temple: halls on thin pillars half-way up a sheer cliff, a ledge and galleries between them, a switchback stair up from the bridge. */
function hangingTemple(): Made {
  const LEDGE = 20, HANG = 21; // the row of the rock ledge, and the row in front of it, over the void
  const riverAt = (x: number): number => 26 + Math.round(Math.sin(x / 6));
  const cut = new Map<number, number>();
  const set = (x: number, z: number, h: number): void => void cut.set(columnIndex(x, z), h);
  // The switchback, three legs on a buttress of rock at the cliff's foot.
  for (let x = 10; x <= 13; x++) set(x, 23, 2);
  set(13, 22, 2);
  for (let x = 9; x <= 12; x++) set(x, 22, 3);
  set(9, 21, 3);
  for (let x = 10; x <= 13; x++) set(x, 21, 4);
  // The ledge, climbing eastward: level 4 past the lower halls, 6 at the upper hall, 7 at the last shrine.
  for (let x = 13; x <= 27; x++) set(x, LEDGE, 4);
  set(28, LEDGE, 5);
  for (let x = 29; x <= 33; x++) set(x, LEDGE, 6);
  for (let x = 34; x <= 37; x++) set(x, LEDGE, 7);
  // The last row of the cliff: it swings forward at either end.
  const face = (x: number): number => (x < 9 ? 20 + Math.round((9 - x) * 0.6) : x > 37 ? 20 + Math.round((x - 37) * 0.6) : 19);
  const b = island('hanging-temple', 4602, (x, z) => {
    if (Math.abs((x - C) / 18.9) ** 4 + Math.abs((z - 22.5) / 16) ** 4 > 1) return 0;
    const own = cut.get(columnIndex(x, z));
    if (own !== undefined) return own;
    // The cliff: its brow is notched, the plateau behind it rolls a little.
    if (z === face(x)) return [10, 10, 9, 10, 8, 10, 9][(x * 5 + 2) % 7]!;
    if (z < face(x)) return z === face(x) - 1 && x % 4 === 1 ? 9 : 10;
    if (Math.abs(z - riverAt(x)) <= 1) return 0;
    return 1;
  });
  const roll = dice(4602);
  // The way: the pier, the bridge, the switchback, the ledge.
  const BX = 9;
  for (let z = riverAt(BX) - 1; z <= riverAt(BX) + 1; z++) b.block('arch', BX, 0, z);
  let shore = riverAt(BX) + 2;
  while (b.ground(BX, shore + 1) > 0) shore++;
  way(b, [...line([BX, shore], [BX, riverAt(BX) + 2]), ...line([BX, riverAt(BX) - 2], [BX, 23], [13, 23], [13, 22], [9, 22], [9, 21], [13, 21], [13, LEDGE], [14, LEDGE])]);
  // (Along the ledge the way runs through the halls; only the steps between them are laid.)
  way(b, line([27, LEDGE], [29, LEDGE]));
  way(b, line([33, LEDGE], [34, LEDGE]));
  way(b, line([37, LEDGE], [37, LEDGE]));
  // The stone with the two great characters, on a little square at the foot of the stair.
  b.plaza(14, 23, 16, 24).stack('marble', 15, 24, { floors: 3, color: 0 });
  for (let z = shore + 1; z <= shore + 4; z++) b.block('dock', BX, 0, z);
  /** A hall: on the ledge and out over the void, its outer corners on pillars from the foot of the cliff. */
  const hall = (x0: number, x1: number, floors: number, style: number, color: number, crown = false): void => {
    const y = b.ground(x0, LEDGE);
    for (let x = x0; x <= x1; x++) {
      const tall = floors + (crown && x > x0 && x < x1 ? 1 : 0);
      styled(b, x, LEDGE, style, color, tall, y);
      if (x === x0 || x === x1) for (let p = b.ground(x, HANG); p < y; p++) b.block('pillar', x, p, HANG);
      styled(b, x, HANG, style, color, tall, y);
    }
  };
  hall(15, 16, 2, VILLA, YELLOW);
  hall(19, 21, 3, VILLA, PINK, true);
  hall(24, 26, 3, FARM, PINK);
  hall(30, 32, 2, TUDOR, PEACH);
  hall(35, 36, 1, VILLA, PINK);
  // The galleries from hall to hall, over the void.
  for (const z of [LEDGE, HANG]) {
    for (const x of [17, 18]) styled(b, x, z, TUDOR, WHITE, 1, 4);
    for (const x of [22, 23]) styled(b, x, z, TUDOR, WHITE, 1, 5);
  }
  // A pavilion on the brow of the cliff.
  pavilion(b, 22, 16, ORANGE);
  // The far bank: a hamlet by the bridge, a lane along the river to a pavilion facing the temple.
  const LANE = 31;
  way(b, line([BX + 1, LANE], [27, LANE]));
  b.block('arch', BX, 2, riverAt(BX) + 3);
  pavilion(b, 25, LANE + 1, GREEN, RED);
  for (let x = BX + 2; x <= 19; x++) {
    for (const z of [LANE - 1, LANE + 1]) {
      if (b.ground(x, z) === 1 && roll() < 0.6) styled(b, x, z, MANOR, roll() < 0.6 ? WHITE : PEACH, roll() < 0.3 ? 2 : 1);
    }
  }
  const bySea = (x: number, z: number): boolean => DIRS.some(([dx, dz]) => b.ground(x + dx, z + dz) === 0);
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h === 0 || b.onTerrain(x, z) !== h || b.world.floors.has(b.cell(x, h, z)) || cut.has(columnIndex(x, z))) return;
    if (h >= 8) {
      if (roll() < 0.28) b.put('tree', x, z);
    } else if (z > riverAt(x)) {
      if (z <= riverAt(x) + 3 && x > 20 && roll() < 0.7) b.garden(x, z);
      else if (!bySea(x, z) && roll() < 0.16) b.put('tree', x, z);
    } else if (z >= 23 && roll() < 0.12) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 20, pitch: 18, zoom: 2.05, target: [23.5, 4.4, 22] } };
}

/** Guilin karst: a river winding through a forest of steep limestone peaks, paddies and a village on the flats. */
function karst(): Made {
  const YAW = 14, PITCH = 27;
  const riverAt = (z: number): number => Math.round(23.5 + 5.5 * Math.sin((z - 10) / 5.2));
  const wet = (x: number, z: number): boolean => Math.abs(x - riverAt(z)) <= 1;
  const land = (x: number, z: number): boolean => Math.abs((x - C) / 18.9) ** 3 + Math.abs((z - C) / 18.9) ** 3 <= 1;
  const VX = 30, VZ = 33; // the village, inside the last bend
  const village = (x: number, z: number): boolean => Math.hypot(x - VX, (z - VZ) * 1.2) < 5.2 && x > riverAt(z) + 1;
  const roll = dice(4603);
  // The peaks: column → height. Needles, pairs and small clumps with a shoulder or two, taller and thicker toward the back.
  const peak = new Map<number, number>();
  const tops: [number, number][] = [];
  /** Whether a peak here, `h` high, would stand between the camera and the river or the village. */
  const hides = (x: number, z: number, h: number): boolean => {
    const sx = -Math.sin((YAW * Math.PI) / 180), sz = -Math.cos((YAW * Math.PI) / 180);
    for (let t = -1; t <= Math.min(7, h / Math.tan((PITCH * Math.PI) / 180)); t += 0.5) {
      const px = Math.round(x + sx * t), pz = Math.round(z + sz * t);
      if (Math.abs(px - riverAt(pz)) <= 2 || village(px, pz) || village(px + 1, pz) || village(px - 1, pz)) return true;
    }
    return false;
  };
  const lift = (x: number, z: number, h: number): void => {
    if (!wet(x, z) && x >= LO && x <= HI && z >= LO && z <= HI) peak.set(columnIndex(x, z), Math.max(peak.get(columnIndex(x, z)) ?? 0, h));
  };
  const PX = 12, PZ = 25; // the peak with the pavilion: a flat top of four
  each(PX, PZ, PX + 1, PZ + 1, (x, z) => lift(x, z, 9));
  lift(PX - 1, PZ, 6);
  lift(PX + 2, PZ + 1, 5);
  lift(PX + 1, PZ + 2, 4);
  tops.push([PX, PZ]);
  for (let n = 0; n < 4000 && tops.length < 64; n++) {
    const x = LO + 1 + Math.floor(roll() * 36), z = LO + 1 + Math.floor(roll() * 36);
    const h = (z < 20 ? 8 : z < 30 ? 7 : 6) + Math.floor(roll() * 3);
    const apart = 4;
    if (hides(x, z, h) || tops.some(([tx, tz]) => Math.max(Math.abs(tx - x), Math.abs(tz - z)) < apart)) continue;
    tops.push([x, z]);
    const kind = roll();
    const drop = (): number => h - 1 - Math.floor(roll() * 3);
    lift(x, z, h);
    if (kind < 0.2) continue; // a needle
    if (kind < 0.45) {
      lift(x + (roll() < 0.5 ? 1 : -1), z, drop());
    } else if (kind < 0.7) {
      // A clump of four, one top and three shoulders.
      lift(x + 1, z, drop());
      lift(x, z + 1, drop());
      lift(x + 1, z + 1, drop() - 1);
    } else {
      // A cone: the top, and lower shoulders round it.
      for (const [dx, dz] of DIRS) if (roll() < 0.8) lift(x + dx, z + dz, h - 2 - Math.floor(roll() * 3));
      if (kind > 0.88) for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) if (roll() < 0.6) lift(x + dx, z + dz, h - 4 - Math.floor(roll() * 2));
    }
  }
  const b = island('karst', 4603, (x, z) => {
    if (wet(x, z)) return 0;
    return peak.get(columnIndex(x, z)) ?? (land(x, z) ? 1 : 0);
  });
  // The pavilion.
  pavilion(b, PX, PZ, ORANGE, RED);
  // The bridge, and the lane through the village.
  const BZ = VZ;
  for (let x = riverAt(BZ) - 1; x <= riverAt(BZ) + 1; x++) b.block('arch', x, 0, BZ);
  // Rafts moored along the banks.
  for (const z of [12, 18, 24, 29, 38]) {
    const x = riverAt(z) + (z % 4 === 0 ? 1 : -1);
    attempt(() => b.block('dock', x, 0, z).block('dock', x, 0, z + 1));
  }
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h !== 1 || b.onTerrain(x, z) !== 1) return;
    const off = Math.abs(x - riverAt(z));
    if (village(x, z)) {
      if (z === BZ || x === VX) b.path(x, z);
      else if (roll() < 0.62) styled(b, x, z, MANOR, roll() < 0.8 ? WHITE : PEACH, roll() < 0.3 ? 2 : 1);
    } else if (z === BZ && x < riverAt(BZ) && x > riverAt(BZ) - 6) b.path(x, z);
    else if (Math.abs(z - BZ) === 1 && x < riverAt(BZ) - 1 && x > riverAt(BZ) - 6 && roll() < 0.7) styled(b, x, z, MANOR, WHITE, 1);
    else if (off <= 7 && roll() < 0.85) b.garden(x, z);
    else if (roll() < 0.14) b.put('tree', x, z);
  });
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) >= 3 && b.onTerrain(x, z) === b.ground(x, z) && roll() < 0.8) b.put('tree', x, z);
  });
  return { b, camera: { yaw: YAW, pitch: PITCH, zoom: 1.42, target: [C, 4, C] } };
}

export const CHINA: readonly Recipe[] = [
  { id: 'tulou', title: 'Tulou', make: tulou },
  { id: 'hanging-temple', title: 'Hanging Temple', make: hangingTemple },
  { id: 'karst', title: 'Guilin', make: karst },
];
