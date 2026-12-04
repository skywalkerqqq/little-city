// Showcase towns for Global Village: tall Chinese landmarks (the 64-storey world) (see server/showcase.ts). Owner: Forum.

import type { TownBuilder } from '@/scenario/builder';
import { C, dice, dist, each, HI, island, LO, ring, type Made, type Recipe } from './showcase-kit';

/** One block at an exact cell; a house may be given a style (1 Harbour … 4 Manor, 5 Farm, 6 Villa). */
function cellAt(b: TownBuilder, kind: 'house' | 'marble' | 'pillar' | 'arch' | 'tower', x: number, y: number, z: number, color: number, style?: number): void {
  const below = y > 0 && b.world.blocks.has(b.cell(x, y - 1, z)) ? b.cell(x, y - 1, z) : null;
  b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind, color, from: below, ...(style ? { style } : {}) }, `${kind} at (${x}, ${y}, ${z})`);
}
/** Plain stone or glass: two shades in a checkerboard, so marble stays plain blocks and never merges into a keep. */
const glass = (x: number, y: number, z: number): number => ((x + y + z) % 2 === 0 ? 0 : 5);
/** A ball of houses round (cx, cy, cz), `r` columns out from the middle (squashed a little: a storey is 0.8 of a column). */
function ball(b: TownBuilder, cx: number, cy: number, cz: number, r: number, color: number, style?: number): void {
  for (let y = cy - r; y <= cy + r; y++) {
    each(cx - r, cz - r, cx + r, cz + r, (x, z) => {
      if (Math.hypot(x - cx, (y - cy) * 0.9, z - cz) <= r + 0.3 && !b.world.blocks.has(b.cell(x, y, z))) cellAt(b, 'house', x, y, z, color, style);
    });
  }
}

/** Shanghai from the Bund: the Oriental Pearl Tower and the three supertall towers of Lujiazui across the Huangpu's bend. */
function lujiazui(): Made {
  // The Huangpu: across the front of the map, then bending away north up the left side round the point of Pudong.
  const BX = 19, BZ = 25; // the middle of the bend
  const river = (x: number, z: number): boolean => {
    if (x >= BX) return z >= BZ + 4 && z <= BZ + 12;
    if (z <= BZ) return x >= BX - 10 && x <= BX - 4;
    const r = dist(x, z, BX, BZ);
    return r >= 3.6 && r <= (x >= BX - 10 ? 12.4 : 10.4);
  };
  const pudong = (x: number, z: number): boolean => !river(x, z) && x >= BX - 4 && z <= BZ + 4;
  const bund = (x: number, z: number): boolean => !river(x, z) && !pudong(x, z) && x >= BX - 4;
  const puxi = (x: number, z: number): boolean => !river(x, z) && !pudong(x, z) && !bund(x, z);
  const G = 2; // Pudong's ground: the first storey of every tower stands on it
  // Puxi's bank stands as high as Pudong (trees by the sea at height 1 grow as palms); the Bund lies low by the water.
  const b = island('lujiazui', 5101, (x, z) => (river(x, z) ? 0 : pudong(x, z) || puxi(x, z) ? G : 1));
  const roll = dice(5101);
  const taken = new Set<number>();
  const mark = (x: number, z: number): void => void taken.add(x + z * 64);
  const free = (x: number, z: number): boolean => !taken.has(x + z * 64) && b.ground(x, z) > 0 && b.onTerrain(x, z) === b.ground(x, z);
  /** A tower in layers: `put(x, y, z, s)` is called for every column of the box at every storey s (1 up), at level y. */
  const rise = (x0: number, z0: number, x1: number, z1: number, storeys: number, put: (x: number, y: number, z: number, s: number) => void): void => {
    for (let s = 1; s <= storeys; s++) each(x0, z0, x1, z1, (x, z) => put(x, G + s - 1, z, s));
    each(x0 - 1, z0 - 1, x1 + 1, z1 + 1, mark);
  };

  // ── the Oriental Pearl Tower, on the point: three shafts to the upper ball, legs to the lower, a spire ──
  const PX = 18, PZ = 23;
  for (const [x, z] of [[PX - 1, PZ], [PX + 1, PZ], [PX, PZ + 1]] as const) b.stack('pillar', x, z, { floors: 30 });
  b.stack('pillar', PX, PZ, { floors: 46 });
  ball(b, PX, G + 9, PZ, 3, 2, 3);
  ball(b, PX, G + 29, PZ, 2, 2, 3);
  ball(b, PX, G + 36, PZ, 1, 2, 3);
  each(PX - 4, PZ - 4, PX + 4, PZ + 4, mark);

  // ── Jin Mao: a pagoda of glass, tier on tier under slate eaves, a spire on top ──
  const JX = 25, JZ = 14;
  const tiers = [[2.9, 14], [2.5, 22], [2.1, 28], [1.6, 33], [1.2, 37], [0.6, 40]] as const;
  rise(JX - 3, JZ - 3, JX + 3, JZ + 3, 40, (x, y, z, s) => {
    if (tiers.some(([r, top]) => s <= top && dist(x, z, JX, JZ) <= r + 0.2)) cellAt(b, 'house', x, y, z, 5, 4);
  });
  for (let y = G + 40; y < G + 45; y++) cellAt(b, 'pillar', JX, y, JZ, 0);

  // ── the World Financial Center: a slab narrowing to a blade, the hole through its top ──
  const SX0 = 29, SZ = 9;
  rise(SX0, SZ, SX0 + 5, SZ + 2, 48, (x, y, z, s) => {
    const depth = s < 16 ? 3 : s < 32 ? 2 : 1;
    // The hole: two columns wide, so each side of the lintel over it rests on its own side of the slab.
    const hole = s >= 40 && s <= 45 && (x === SX0 + 2 || x === SX0 + 3);
    if (z - SZ < depth && !hole) cellAt(b, 'marble', x, y, z, glass(x, y, z));
  });

  // ── the Shanghai Tower: the tallest, round, narrowing and turning as it rises, a slanting crown ──
  const TX = 38, TZ = 16;
  rise(TX - 4, TZ - 4, TX + 4, TZ + 4, 60, (x, y, z, s) => {
    const r = 3.3 - (s / 60) * 1.9;
    const a = Math.atan2(z - TZ, x - TX) - (s / 60) * Math.PI * 1.3;
    const notch = Math.cos(a) > 0.75 && dist(x, z, TX, TZ) > r - 1.3;
    const crown = s > 54 && Math.cos(a + 1) * 2 > 58 - s;
    if (dist(x, z, TX, TZ) <= r && !notch && !crown) cellAt(b, 'house', x, y, z, 4, 1);
  });

  // ── Lujiazui's green, between the Pearl and the towers ──
  each(20, 17, 27, 22, (x, z) => {
    if (!free(x, z)) return;
    b.garden(x, z);
    mark(x, z);
    if (roll() < 0.3) b.put('tree', x, z);
  });

  // ── the rest of Pudong: glass towers and flats on a grid of streets, lower toward the river ──
  each(LO, LO, HI, HI, (x, z) => {
    if (!pudong(x, z) || !free(x, z)) return;
    const shore = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]].some(([dx, dz]) => river(x + dx!, z + dz!));
    if (shore) {
      // The riverside: a green walk with trees.
      b.garden(x, z);
      if (roll() < 0.35) b.put('tree', x, z);
      return;
    }
    if (x % 4 === 0 || z % 4 === 2) {
      b.path(x, z);
      return;
    }
    if (roll() < 0.12) {
      b.garden(x, z);
      if (roll() < 0.6) b.put('tree', x, z);
      return;
    }
    const back = BZ + 4 - z; // how far back from the river
    const tall = Math.max(2, Math.round(Math.min(18, 3 + back * 0.7) * (0.45 + roll() * 0.6)));
    if (roll() < 0.6) for (let y = G; y < G + tall; y++) cellAt(b, 'marble', x, y, z, glass(x, y, z));
    else {
      const color = roll() < 0.6 ? 4 : 7;
      for (let y = G; y < G + tall; y++) cellAt(b, 'house', x, y, z, color, 1);
    }
  });

  // ── the Bund: the promenade along the water, the road, a row of old stone banks and hotels ──
  each(LO, LO, HI, HI, (x, z) => {
    if (!bund(x, z) || !free(x, z)) return;
    const water = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => river(x + dx!, z + dz!));
    if (water) b.plaza(x, z);
    else if (z === BZ + 14 || (z > BZ + 14 && x === BX - 4)) b.path(x, z);
  });
  // The fronts, west to east along the road, wall to wall: [width, kind, storeys].
  type Front = 'bank' | 'hotel' | 'customs' | 'house' | 'portico';
  const fronts: readonly (readonly [number, Front, number])[] = [
    [2, 'house', 4], [3, 'bank', 4], [2, 'house', 3], [3, 'portico', 3], [2, 'hotel', 6], [3, 'bank', 4], [3, 'customs', 4], [2, 'house', 4], [3, 'bank', 3], [2, 'house', 5], [3, 'bank', 4], [3, 'portico', 3], [2, 'house', 4],
  ];
  let fx = BX - 3;
  for (const [w, kind, storeys] of fronts) {
    const x1 = Math.min(HI, fx + w - 1);
    each(fx, BZ + 15, x1, BZ + 17, (x, z) => {
      if (!free(x, z)) return;
      if (kind === 'portico' && z === BZ + 15) {
        // A colonnade along the road under the bank's upper storey.
        b.stack('pillar', x, z, { floors: 2 });
        cellAt(b, 'marble', x, 3, z, glass(x, 3, z));
        return;
      }
      const tall = kind === 'portico' ? storeys : storeys - (z === BZ + 17 ? 1 : 0);
      if (kind === 'bank' || kind === 'customs' || kind === 'portico') for (let y = 1; y <= tall; y++) cellAt(b, 'marble', x, y, z, glass(x, y, z));
      else for (let y = 1; y <= tall; y++) cellAt(b, 'house', x, y, z, kind === 'hotel' ? 7 : (x + z) % 2 ? 5 : 0, kind === 'hotel' ? 5 : 4);
    });
    // The Customs House's clock tower, over the middle of its front.
    if (kind === 'customs') b.tower(fx + 1, BZ + 15, { floors: 5, color: 5 });
    fx += w;
    if (fx > HI) break;
  }
  // Puxi up the far bank: old lanes of low houses among plane trees.
  each(LO, LO, HI, HI, (x, z) => {
    if (!puxi(x, z) || !free(x, z)) return;
    if (river(x + 1, z) || river(x, z + 1)) b.plaza(x, z);
    else if (x === LO + 1) b.path(x, z);
    else if (roll() < 0.7) b.house(x, z, { floors: 1 + Math.floor(roll() * 3), color: [5, 0, 6, 2][Math.floor(roll() * 4)]! });
    else b.put('tree', x, z);
  });
  // Ferries and river boats along the Bund.
  for (let x = 24; x <= 27; x++) b.block('dock', x, 0, BZ + 12);
  for (let x = 35; x <= 38; x++) b.block('dock', x, 0, BZ + 12);

  // From the Bund side: the Pearl on the left, then Jin Mao, the World Financial Center and the Shanghai Tower.
  return { b, camera: { yaw: 25, pitch: 20, zoom: 0.7, target: [C, 21, C] } };
}

/** Guangzhou's Canton Tower, the "slim waist", on the south bank of the Pearl River, Zhujiang New Town across the water. */
function cantonTower(): Made {
  // The Pearl River: west to east across the map, with Haixinsha island in it on the city's axis.
  const riverN = (x: number): number => 16 + Math.round(Math.sin(x / 7) * 0.8);
  const riverS = (x: number): number => riverN(x) + 7;
  const AX = 24; // the axis: the tower, the island, the green of the new town
  const haixinsha = (x: number, z: number): boolean => x >= AX - 3 && x <= AX + 2 && z >= riverN(x) + 2 && z <= riverS(x) - 2;
  const water = (x: number, z: number): boolean => z >= riverN(x) && z <= riverS(x) && !haixinsha(x, z);
  const b = island('canton-tower', 5111, (x, z) => (water(x, z) ? 0 : haixinsha(x, z) ? 1 : 2));
  const roll = dice(5111);
  const G = 2;
  const taken = new Set<number>();
  const mark = (x: number, z: number): void => void taken.add(x + z * 64);
  const free = (x: number, z: number): boolean => !taken.has(x + z * 64) && b.ground(x, z) > 0 && b.onTerrain(x, z) === b.ground(x, z);

  // ── the tower: an hourglass of rings, wide at the foot, pinched at the waist, flaring at the top, a mast above ──
  const TX = AX, TZ = 32, TOP = 48, WAIST = 32;
  const radius = (s: number): number => (s < WAIST ? 1.2 + 5.6 * ((WAIST - s) / (WAIST - 1)) ** 1.4 : 1.2 + 3.2 * ((s - WAIST) / (TOP - WAIST)) ** 1.5);
  for (let s = 1; s <= TOP; s++) {
    const r = radius(s), y = G + s - 1;
    each(TX - 7, TZ - 7, TX + 7, TZ + 7, (x, z) => {
      const d = dist(x, (z - TZ) / 0.8 + TZ, TX, TZ);
      // Rings 1.2 thick, so each storey's ring has stone under it or beside it (a thinner one gets propped from the ground).
      if (d > r + 0.25 || d < r - 1.2) return;
      // A ring of arches every third storey, slim columns between (the lattice), the decks at the top in stone.
      if (s >= TOP - 1) cellAt(b, 'marble', x, y, z, glass(x, y, z));
      else if (s % 3 === 0) cellAt(b, 'arch', x, y, z, 0);
      else cellAt(b, 'pillar', x, y, z, 0);
    });
  }
  for (let y = G + TOP; y < G + 61; y++) cellAt(b, 'pillar', TX, y, TZ, 0);
  each(TX - 7, TZ - 6, TX + 7, TZ + 6, mark);
  // The square round its foot.
  each(TX - 7, TZ - 6, TX + 7, TZ + 6, (x, z) => void (b.onTerrain(x, z) === G && b.plaza(x, z)));

  // ── Zhujiang New Town across the river: two supertall towers either side of the green axis, a CBD round them ──
  // Coloured glass, so the white tower is the one that stands out.
  const tower = (x0: number, z0: number, w: number, d: number, storeys: number, color: number, step: (s: number) => number): void => {
    for (let s = 1; s <= storeys; s++) {
      const inset = step(s);
      each(x0 + inset, z0 + inset, x0 + w - 1 - inset, z0 + d - 1 - inset, (x, z) => cellAt(b, 'house', x, G + s - 1, z, color, 1));
    }
    each(x0 - 1, z0 - 1, x0 + w, z0 + d, mark);
  };
  // The IFC (west), slim and plain to the top; the CTF (east), stepping in toward its crown. They flank the axis,
  // so the tower is seen between them across the river.
  tower(AX - 16, 8, 3, 3, 36, 7, () => 0);
  tower(AX + 10, 8, 4, 4, 38, 4, (s) => (s > 33 ? 1 : 0));
  for (let y = G + 38; y < G + 42; y++) cellAt(b, 'pillar', AX + 11, y, 9, 0);
  // The axis: a long green from the towers to the river, open so the view goes through.
  const axis = (x: number): boolean => x >= AX - 8 && x <= AX + 7;
  each(LO, LO, HI, HI, (x, z) => {
    if (z >= riverN(x) || !free(x, z)) return;
    if (z === riverN(x) - 1) {
      b.plaza(x, z);
      if (x % 3 === 0) b.put('tree', x, z);
      return;
    }
    if (axis(x)) {
      if (x === AX - 1 || x === AX) return void b.plaza(x, z);
      b.garden(x, z);
      if ((x === AX - 8 || x === AX + 7 || x === AX - 3 || x === AX + 2) && z % 2 === 0) b.put('tree', x, z);
      return;
    }
    if (x % 4 === 0 || z % 4 === 3) return void b.path(x, z);
    // Glass towers either side, highest by the two great ones and away from the river.
    const near = Math.min(dist(x, z, AX - 15, 9), dist(x, z, AX + 12, 9));
    const tall = Math.max(3, Math.round((22 - near * 1.2) * (0.55 + roll() * 0.5)));
    if (roll() < 0.35) for (let y = G; y < G + tall; y++) cellAt(b, 'marble', x, y, z, glass(x, y, z));
    else {
      const color = roll() < 0.5 ? 4 : 7;
      for (let y = G; y < G + tall; y++) cellAt(b, 'house', x, y, z, color, 1);
    }
  });

  // ── Haixinsha: the island in the river, a lawn and trees on the axis ──
  each(LO, LO, HI, HI, (x, z) => {
    if (!haixinsha(x, z) || !free(x, z)) return;
    b.garden(x, z);
    if (roll() < 0.3) b.put('tree', x, z);
  });

  // ── Haizhu on the south bank: lanes of low houses and banyans round the tower's park ──
  each(LO, LO, HI, HI, (x, z) => {
    if (z <= riverS(x) || !free(x, z)) return;
    if (z === riverS(x) + 1) {
      b.plaza(x, z);
      if (x % 3 === 1) b.put('tree', x, z);
      return;
    }
    if (dist(x, (z - TZ) / 0.8 + TZ, TX, TZ) < 9) {
      b.garden(x, z);
      if (roll() < 0.35) b.put('tree', x, z);
      return;
    }
    if (x % 5 === 0 || z % 4 === 0) return void b.path(x, z);
    if (roll() < 0.2) return void b.put('tree', x, z);
    b.house(x, z, { floors: 1 + Math.floor(roll() * 3), color: [5, 0, 6, 2, 3][Math.floor(roll() * 5)]! });
  });

  // River boats: a quay on each bank.
  for (let x = AX + 6; x <= AX + 10; x++) b.block('dock', x, 0, riverS(x));
  for (let x = AX - 12; x <= AX - 8; x++) b.block('dock', x, 0, riverN(x));

  // From across the river, between the two towers of the new town.
  return { b, camera: { yaw: 195, pitch: 25, zoom: 0.72, target: [C, 25, C] } };
}

/** Beijing's CCTV headquarters, the "big underpants": two leaning towers joined at the foot and, overhanging, at the top. */
function cctv(): Made {
  const b = island('cctv', 5121, (x, z) => (ring(x, z) <= 17.5 ? 2 : 0));
  const roll = dice(5121);
  const G = 2;
  const taken = new Set<number>();
  const mark = (x: number, z: number): void => void taken.add(x + z * 64);
  const free = (x: number, z: number): boolean => !taken.has(x + z * 64) && b.ground(x, z) > 0 && b.onTerrain(x, z) === b.ground(x, z);
  const solidAt = (x: number, y: number, z: number): boolean => y < b.ground(x, z) || b.world.blocks.has(b.cell(x, y, z));

  // The loop, storey by storey: the foot of an L (the podium), two towers leaning toward the far corner, and
  // the head of the L (the bridge) across their tops. Every storey of the bridge may only reach one column
  // past the storey below it (the game carries a block on a bracket from a neighbour that stands on something),
  // so the bridge's underside steps out from both towers toward the corner, and the corner hangs in the air.
  const AX = 15, AZ = 28, BX = 28, BZ = 15, W = 4; // tower A's and B's feet (north-west column of each)
  const H = 46, PODIUM = 7, BRIDGE = 11, LEAN = 6; // one column of lean every LEAN storeys
  const aAt = (s: number): [number, number] => [AX, AZ - Math.floor((s - 1) / LEAN)];
  const bAt = (s: number): [number, number] => [BX - Math.floor((s - 1) / LEAN), BZ];
  const inA = (x: number, z: number, s: number): boolean => { const [x0, z0] = aAt(s); return x >= x0 && x < x0 + W && z >= z0 && z < z0 + W; };
  const inB = (x: number, z: number, s: number): boolean => { const [x0, z0] = bAt(s); return x >= x0 && x < x0 + W && z >= z0 && z < z0 + W; };
  // The podium: from A east to the corner under B's x, then north to B.
  const podium = (x: number, z: number): boolean => (z >= AZ && z < AZ + W && x >= AX && x < BX + W) || (x >= BX && x < BX + W && z >= BZ && z < AZ + W);
  // The bridge: from A's top north to the corner over A's x, then east to B's top.
  const [ax, az] = aAt(H), [bx, bz] = bAt(H);
  const bridge = (x: number, z: number): boolean => (x >= ax && x < ax + W && z >= bz && z < az + W) || (z >= bz && z < bz + W && x >= ax && x < bx + W);
  const glassAt = (x: number, y: number, z: number): void => cellAt(b, 'marble', x, y, z, glass(x, y, z));
  const want = (x: number, z: number, s: number): boolean =>
    s >= 1 && s <= H && (inA(x, z, s) || inB(x, z, s) || (s <= PODIUM && podium(x, z)) || (s > H - BRIDGE && bridge(x, z)));
  // The podium is hollow: a cell of it walled in on all sides, with more podium above and below, is left out.
  const inner = (x: number, z: number, s: number): boolean =>
    s < PODIUM && !inA(x, z, s) && !inB(x, z, s) && !inA(x, z, s + 1) && !inB(x, z, s + 1) &&
    want(x, z, s - 1) && [-1, 0, 1].every((dx) => [-1, 0, 1].every((dz) => want(x + dx, z + dz, s)));
  for (let s = 1; s <= H; s++) {
    const y = G + s - 1;
    const cells: [number, number][] = [];
    each(LO, LO, HI, HI, (x, z) => void (want(x, z, s) && !inner(x, z, s) && cells.push([x, z])));
    // First what stands on something, then what a standing neighbour can bracket.
    const standing = new Set<number>();
    for (const [x, z] of cells) if (solidAt(x, y - 1, z)) standing.add(x + z * 64);
    for (const [x, z] of cells) {
      const ok = standing.has(x + z * 64) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => standing.has(x + dx! + (z + dz!) * 64));
      if (ok) glassAt(x, y, z);
    }
  }
  each(LO, LO, HI, HI, (x, z) => void ([...Array(H).keys()].some((k) => want(x, z, k + 1)) && mark(x, z)));

  // ── two more towers of the CBD, one either side of the view: China World's stepped tower and a slim one ──
  const rise = (x0: number, z0: number, w: number, storeys: number, color: number, inset: (s: number) => number): void => {
    for (let s = 1; s <= storeys; s++) {
      const i = inset(s);
      each(x0 + i, z0 + i, x0 + w - 1 - i, z0 + w - 1 - i, (x, z) => cellAt(b, 'house', x, G + s - 1, z, color, 1));
    }
    each(x0 - 1, z0 - 1, x0 + w, z0 + w, mark);
  };
  rise(37, 6, 4, 36, 4, (s) => (s > 32 ? 1 : 0));
  rise(7, 37, 3, 28, 7, () => 0);

  // ── the business district round it: a park under the overhang, glass towers on a grid beyond ──
  const park = (x: number, z: number): boolean => x < BX && z < AZ;
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z)) return;
    if (park(x, z)) {
      if (x % 6 === 2 || z % 6 === 2) return void b.path(x, z);
      b.garden(x, z);
      if (roll() < 0.35) b.put('tree', x, z);
      return;
    }
    if (x % 5 === 0 || z % 5 === 0) return void b.path(x, z);
    if (roll() < 0.4) return void b.put('tree', x, z);
    const tall = 3 + Math.floor(roll() * 9);
    if (roll() < 0.35) for (let y = G; y < G + tall; y++) glassAt(x, y, z);
    else {
      const color = [4, 7, 1][Math.floor(roll() * 3)]!;
      for (let y = G; y < G + tall; y++) cellAt(b, 'house', x, y, z, color, 1);
    }
  });

  // From the north-west, under the overhanging corner: the two legs and the bridge across their tops.
  return { b, camera: { yaw: 205, pitch: 18, zoom: 0.9, target: [C, 22, C] } };
}

export const CN_TALL: readonly Recipe[] = [
  { id: 'lujiazui', title: 'Lujiazui', make: lujiazui },
  { id: 'canton-tower', title: 'Canton Tower', make: cantonTower },
  { id: 'cctv', title: 'CCTV', make: cctv },
];
