// Showcase towns for Global Village: great works in stone (see server/showcase.ts). Owner: Forum.

import { columnIndex, SIZE_X } from '@/core/grid';
import { hash, rand } from '@/core/rand';
import type { TownBuilder } from '@/scenario/builder';
import { C, dice, dist, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

const RED = 0, ORANGE = 2, GREEN = 3;
/**
 * Waits for the roof wanted. The tiles of a temple, a pavilion or a stoa (red, blue, orange, green or violet)
 * are drawn by lot from the number of the first block of its marble (see the marble generator), so a player
 * who wants another colour pulls the roof down and builds it again: here, a block set and taken away until
 * the next one placed begins a roof of one of the colours in `want`.
 */
function tiles(b: TownBuilder, ...want: number[]): void {
  const next = (): number => Math.floor(rand(hash(b.world.seed, 'structure', b.world.nextSeq), 'roof') * 5);
  while (!want.includes(next())) b.block('marble', 24, 31, 24).erase(24, 31, 24);
}

/** A wall along the mountain ridges from one shore to the other, a watchtower on every height, a gate in the valley. */
function greatWall(): Made {
  // The wall's corners, west shore to east, and the height of the ridge at each.
  const corners = [[6, 30, 3], [10, 25, 6], [9, 18, 8], [14, 12, 9], [19, 15, 7], [23, 10, 9], [27, 16, 7], [25, 24, 6], [27, 33, 2], [36, 33, 2], [38, 26, 6], [35, 19, 9], [40, 15, 4]] as const;
  // The ridge under the wall: column → height. The wall is one column thick, each column a side-step from the last.
  const crest = new Map<number, number>();
  const raise = (x: number, z: number, h: number): void => void crest.set(columnIndex(x, z), Math.max(crest.get(columnIndex(x, z)) ?? 0, Math.round(h)));
  for (let k = 1; k < corners.length; k++) {
    const [x0, z0, h0] = corners[k - 1]!, [x1, z1, h1] = corners[k]!;
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    let px: number = x0, pz: number = z0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = Math.round(x0 + (x1 - x0) * t), z = Math.round(z0 + (z1 - z0) * t), h = h0 + (h1 - h0) * t;
      raise(x, z, h);
      // A slanting step takes a column between, so the wall has no gap.
      if (px !== x && pz !== z) raise(alongX ? x : px, alongX ? pz : z, h);
      px = x;
      pz = z;
    }
  }
  // A watchtower at each end, on every height and either side of the valley, two columns square; the gate tower, four by two.
  const gx = 31, gz = 33;
  const towers = corners.filter(([, , h], k) => k === 0 || k === corners.length - 1 || h >= 8 || h === 2);
  for (const [cx, cz, h] of towers) each(cx, cz, cx + 1, cz + 1, (x, z) => raise(x, z, h));
  each(gx - 1, gz, gx + 2, gz + 1, (x, z) => raise(x, z, 2));
  const ridge = [...crest].map(([col, h]) => [col % SIZE_X, (col / SIZE_X) | 0, h] as const);
  const heightOf = (x: number, z: number): number => {
    const own = crest.get(columnIndex(x, z));
    if (own !== undefined) return own;
    // The valley: level ground from the gate to the south shore, and a little way in.
    if (x >= gx - 4 && x <= gx + 5 && z > gz + 1) return dist(x, z) < 18.6 ? (dist(x, z) < 17 ? 2 : 1) : 0;
    if (x >= gx - 1 && x <= gx + 2 && z < gz && z >= gz - 3) return 2;
    let h = 0;
    for (const [lx, lz, lh] of ridge) h = Math.max(h, lh - 0.95 * Math.hypot(x - lx, z - lz));
    const rough = 0.7 * Math.sin(x * 1.3 + z * 0.4) * Math.cos(z * 1.1 - x * 0.3);
    // The shore: the mountains run down into the sea inside the round of the map.
    return Math.max(0, Math.min(h + rough - 0.6, 9, (19.4 - dist(x, z)) * 1.6));
  };
  const b = island('great-wall', 4301, heightOf);
  const roll = dice(4301);
  // The way through the gate, laid first so the arches stand over it.
  b.path(gx, gz - 3, gx + 1, gz + 7);
  // The square before the gate, open to the south-east so the gate is seen from the sea.
  each(gx - 1, gz + 2, gx + 5, gz + 5, (x, z) => void (b.ground(x, z) === 2 && !b.world.floors.has(b.cell(x, 2, z)) && b.plaza(x, z)));
  // The wall: two blocks of stone on the ridge, the gate's arches under it.
  const STONE_COLOR = 6;
  for (const [x, z] of ridge) {
    // The gate: an arch at the wall's second storey, the way open under it.
    if ((x === gx || x === gx + 1) && (z === gz || z === gz + 1)) b.block('arch', x, b.ground(x, z) + 1, z);
    else b.stack('marble', x, z, { floors: 2, color: STONE_COLOR });
  }
  // The towers, two storeys above the wall walk; the gate tower is four columns wide.
  const towerOn = (x0: number, z0: number, x1: number, z1: number): void => each(x0, z0, x1, z1, (x, z) => void b.stack('marble', x, z, { floors: 2, color: STONE_COLOR }));
  for (const [cx, cz] of towers) towerOn(cx, cz, cx + 1, cz + 1);
  towerOn(gx - 1, gz, gx + 2, gz + 1);
  // The hall on the gate tower: a tiled roof on pillars.
  each(gx - 1, gz, gx + 2, gz + 1, (x, z) => void b.stack('pillar', x, z, { floors: 2 }));
  tiles(b, RED);
  each(gx - 1, gz, gx + 2, gz + 1, (x, z) => void b.put('marble', x, z, { color: 0 }));
  // A pavilion in the village.
  each(gx - 3, gz + 4, gx - 2, gz + 5, (x, z) => void b.stack('pillar', x, z, { floors: 3 }));
  tiles(b, ORANGE, GREEN);
  each(gx - 3, gz + 4, gx - 2, gz + 5, (x, z) => void b.put('marble', x, z, { color: 0 }));
  // The village in the valley: a row of houses either side of the road, a market in the square.
  each(gx - 4, gz + 2, gx + 5, gz + 9, (x, z) => {
    const h = b.ground(x, z);
    if (h === 0 || h > 2 || b.onTerrain(x, z) !== h || b.world.floors.has(b.cell(x, h, z)) || (x >= gx - 1 && x <= gx + 2)) return;
    if (x < gx ? z !== gz + 6 : z > gz + 5) b.house(x, z, { floors: x < gx && roll() < 0.4 ? 2 : 1, color: [0, 2, 5, 6][(x + z * 3) % 4]! });
  });
  b.put('stall', gx + 4, gz + 2).put('stall', gx + 5, gz + 3).put('fountain', gx + 3, gz + 4);
  // Pines on the slopes, none close enough to hide the wall.
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h === 0 || b.onTerrain(x, z) !== h || b.world.floors.has(b.cell(x, h, z))) return;
    if ([-1, 0, 1].some((dx) => [-1, 0, 1].some((dz) => crest.has(columnIndex(x + dx, z + dz))))) return;
    if (roll() < (h >= 3 ? 0.45 : 0.16)) b.put('tree', x, z);
  });
  for (let z = gz + 8; z <= gz + 12; z++) if (b.ground(gx, z) === 0) b.block('dock', gx, 0, z);
  return { b, camera: { yaw: 55, pitch: 34, zoom: 1.4, target: [C + 0.5, 3, C + 1] } };
}

/** How far a point is from the outline of a shape given by its corners: negative inside it. */
function fromOutline(x: number, z: number, corners: readonly (readonly [number, number])[]): number {
  let d = Infinity, inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [ax, az] = corners[j]!, [bx, bz] = corners[i]!;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -d : d;
}

/** A star fort: five pointed bastions of stone in a star-shaped moat, a town on a grid inside, one gate and one bridge. */
function starFort(): Made {
  // The star: five points, the first due north, the south side's inward corner taking the gate.
  const mid = C + 0.5;
  const star = Array.from({ length: 10 }, (_v, k): [number, number] => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 === 0 ? 14.6 : 7.4;
    return [C + r * Math.cos(a), mid + r * Math.sin(a)];
  });
  const sd = (x: number, z: number): number => fromOutline(x, z, star);
  const wall = (x: number, z: number): boolean => sd(x, z) <= 0 && sd(x, z) > -1.15;
  const b = island('star-fort', 4302, (x, z) => {
    const d = sd(x, z);
    return (d > 0 && d <= 2.5) || d > 4.5 ? 0 : 1;
  });
  const roll = dice(4302);
  const lane = (v: number): boolean => (v <= 23 ? (23 - v) % 3 === 0 : (v - 24) % 3 === 0);
  // The way in from the south shore: the road, the bridge over the moat, the gate in the wall.
  for (let z = 24; z <= HI; z++) {
    for (const x of [23, 24]) {
      if (b.ground(x, z) > 0) b.path(x, z);
      else if (sd(x, z) > 0 && sd(x, z) <= 2.5) b.block('arch', x, 0, z);
    }
  }
  // The points of the star, each with a sentry tower.
  const tips = star.filter((_p, k) => k % 2 === 0).map(([px, pz]) => {
    let best: [number, number] = [0, 0], d = Infinity;
    each(LO, LO, HI, HI, (x, z) => {
      if (!wall(x, z) || Math.hypot(x - px, z - pz) >= d) return;
      best = [x, z];
      d = Math.hypot(x - px, z - pz);
    });
    return best;
  });
  for (const [x, z] of tips) b.tower(x, z, { floors: 5, color: 0 });
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0 || b.onTerrain(x, z) !== 1 || b.world.floors.has(b.cell(x, 1, z))) return;
    const d = sd(x, z);
    if (d > 0) {
      // Outside the moat: the open glacis.
      if (roll() < 0.1) b.put('tree', x, z);
    } else if (wall(x, z)) {
      b.stack('marble', x, z, { floors: 3, color: 0 });
    } else if (x >= 22 && x <= 25 && z >= 22 && z <= 25) {
      b.plaza(x, z);
    } else if (lane(x) || lane(z)) {
      b.path(x, z);
    } else if (d <= -2.2) {
      // A block of two by two between the lanes: one house under one warm roof.
      const block = (v: number): number => Math.floor((v <= 23 ? 23 - v : v - 24) / 3) + (v <= 23 ? 10 : 0);
      const color = [0, 5, 6, 2][(block(x) * 3 + block(z) * 5) % 4]!;
      b.edit({ type: 'placeBlock', cell: b.cell(x, 1, z), kind: 'house', color, from: null, style: 6 });
      b.block('house', x, 2, z, { color });
    }
  });
  // The gate: arches across the gap in the wall, at the wall walk.
  each(23, 24, 24, HI, (x, z) => {
    if (wall(x, z)) b.block('arch', x, 3, z);
  });
  b.put('fountain', 23, 23).put('stall', 22, 25).put('stall', 25, 22).put('tree', 22, 22).put('tree', 25, 25);
  // A landing stage where the road meets the sea.
  let shore = HI;
  while (b.ground(23, shore) === 0) shore--;
  for (let z = shore + 1; z <= shore + 4; z++) b.block('dock', 23, 0, z).block('dock', 24, 0, z);
  return { b, camera: { yaw: 0, pitch: 62, zoom: 1.2, target: [C, 1, mid + 0.5] } };
}

/** Two high headlands and open sea between, joined by one great bridge with a street of houses along its deck. */
function bridgeTown(): Made {
  const DECK = 10;
  // The headlands: two long narrow ridges, one each side of the strait.
  const off = (x: number, z: number): number => Math.min(Math.hypot(x - 8.5, (z - C) / 2.6), Math.hypot(x - 38.5, (z - C) / 2.6));
  const b = island('bridge-town', 4303, (x, z) => {
    const d = off(x, z);
    return d < 3.4 ? DECK : d < 4.2 ? 7 : d < 5 ? 4 : 0;
  });
  const roll = dice(4303);
  // The bridge: four columns wide, every cell from the water to the deck an arch.
  const z0 = 22, z1 = 25;
  each(12, z0, 35, z1, (x, z) => {
    for (let y = b.ground(x, z); y < DECK; y++) b.block('arch', x, y, z);
  });
  // The street down the middle, from one headland's far side to the other's.
  each(6, z0 + 1, 41, z1 - 1, (x, z) => b.path(x, z));
  // Houses along both sides of the deck, each a colour of its own so each is its own shop; a gate tower at each end and in the middle.
  const colors = [0, 2, 4, 6, 1, 3, 5, 7];
  for (const z of [z0, z1]) {
    for (let x = 12; x <= 35; x++) {
      if (x === 12 || x === 35 || x === 23 || x === 24) b.tower(x, z, { floors: x === 23 || x === 24 ? 6 : 4, color: 4 });
      else if (x % 6 !== 0) b.house(x, z, { floors: 1 + Math.floor(roll() * 3), color: colors[(x + (z === z0 ? 0 : 3)) % 8]! });
    }
  }
  // The headlands: a village on each, a lane along the ridge, a light at one end and a mill at another.
  b.stack('lighthouse', 39, 32, { floors: 4 }).stack('windmill', 8, 15, { floors: 2 });
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) !== DECK || b.onTerrain(x, z) !== DECK || b.world.floors.has(b.cell(x, DECK, z))) return;
    if (x === 8 || x === 39) b.path(x, z);
    else if (z >= z0 && z <= z1) return;
    else if (roll() < 0.42) b.house(x, z, { floors: roll() < 0.3 ? 2 : 1, color: Math.floor(roll() * 8) });
    else if (roll() < 0.3) b.put('tree', x, z);
  });
  // A pier at the foot of each headland, for the ships.
  for (const [from, step] of [[8, 1], [39, -1]] as const) {
    let x = from;
    while (b.ground(x, 31) > 0) x += step;
    for (let k = 0; k < 4; k++) b.block('dock', x + k * step, 0, 31);
  }
  return { b, camera: { yaw: 12, pitch: 24, zoom: 1.4, target: [C, 5, C + 1] } };
}

/** A sacred mountain: three flights of marble steps up three terraces to the temples on the summit. */
function acropolis(): Made {
  // A rectangle with its corners cut off.
  const within = (x: number, z: number, x0: number, z0: number, x1: number, z1: number, cut: number): boolean =>
    x >= x0 && x <= x1 && z >= z0 && z <= z1 && Math.min(x - x0, x1 - x) + Math.min(z - z0, z1 - z) >= cut;
  const stair = (x: number): boolean => x >= 21 && x <= 26;
  // The flights: the row and the ground under its marble tread.
  const flights = new Map<number, number>([[37, 1], [36, 2], [35, 3], [30, 4], [29, 5], [28, 6], [23, 7], [22, 8], [21, 9]]);
  const b = island('acropolis', 4304, (x, z) => {
    if (stair(x) && flights.has(z)) return flights.get(z)!;
    if (within(x, z, 15, 8, 32, 20, 3)) return 10;
    if (within(x, z, 12, 7, 35, 27, 4)) return 7;
    if (within(x, z, 9, 6, 38, 34, 5)) return 4;
    return within(x, z, 6, 5, 41, 41, 8) ? 1 : 0;
  });
  const roll = dice(4304);
  const WHITE = 0, ROOF = 2;
  // The steps, and the sacred way from the shore to their foot.
  for (const z of flights.keys()) for (let x = 21; x <= 26; x++) b.put('marble', x, z, { color: WHITE });
  b.plaza(20, 38, 27, 41).plaza(21, 31, 26, 34).plaza(21, 24, 26, 27);
  /** A temple: a tiled marble roof on pillars round the edge of a rectangle, on a marble floor. */
  const temple = (x0: number, z0: number, x1: number, z1: number, tall: number, ...roof: number[]): void => {
    const base = b.ground(x0, z0);
    each(x0 - 1, z0 - 1, x1 + 1, z1 + 1, (x, z) => b.put('marble', x, z, { color: WHITE }));
    each(x0, z0, x1, z1, (x, z) => {
      if (x === x0 || x === x1 || z === z0 || z === z1) b.stack('pillar', x, z, { floors: tall });
    });
    tiles(b, ...roof);
    each(x0, z0, x1, z1, (x, z) => b.block('marble', x, base + 1 + tall, z, { color: ROOF }));
  };
  // The summit: the great temple, the square before it, two round shrines, an obelisk either side of the steps.
  temple(19, 10, 28, 13, 3, RED);
  each(16, 15, 31, 20, (x, z) => void (b.ground(x, z) === 10 && b.plaza(x, z)));
  for (const x0 of [17, 29]) {
    each(x0, 17, x0 + 1, 18, (x, z) => void b.stack('pillar', x, z, { floors: 2 }));
    tiles(b, ORANGE);
    each(x0, 17, x0 + 1, 18, (x, z) => void b.block('marble', x, 12, z, { color: ROOF }));
  }
  for (const [x, z] of [[20, 19], [27, 19], [20, 39], [27, 39]] as const) b.stack('marble', x, z, { floors: 4, color: WHITE });
  // The upper terrace: a shrine either side of the steps.
  temple(15, 24, 17, 25, 2, RED, ORANGE);
  temple(30, 24, 32, 25, 2, RED, ORANGE);
  // The lower terrace: a stoa either side, each open to a strip of square.
  for (const x0 of [12, 30]) {
    b.plaza(x0, 31, x0 + 5, 31);
    for (let x = x0; x <= x0 + 5; x++) b.stack('pillar', x, 33, { floors: 2 });
    tiles(b, ORANGE);
    for (let x = x0; x <= x0 + 5; x++) b.block('marble', x, 6, 33, { color: ROOF }).block('marble', x, 6, 32, { color: ROOF });
  }
  // Trees on every terrace; a few houses and a pier at the foot.
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h === 0 || b.onTerrain(x, z) !== h || b.world.floors.has(b.cell(x, h, z)) || (stair(x) && z > 20)) return;
    if (h === 1 && z > 36 && roll() < 0.3) b.house(x, z, { color: [5, 0, 6][Math.floor(roll() * 3)]! });
    else if (roll() < (h === 10 ? 0.1 : 0.3)) b.put('tree', x, z);
  });
  for (let z = 42; z <= 45; z++) for (const x of [23, 24]) b.block('dock', x, 0, z);
  return { b, camera: { yaw: 15, pitch: 30, zoom: 1.36, target: [C, 4, C + 1.5] } };
}

export const STONE: readonly Recipe[] = [
  { id: 'great-wall', title: 'Great Wall', make: greatWall },
  { id: 'star-fort', title: 'Star Fort', make: starFort },
  { id: 'bridge-town', title: 'Bridge', make: bridgeTown },
  { id: 'acropolis', title: 'Acropolis', make: acropolis },
];
