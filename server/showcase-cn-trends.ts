// Showcase towns for Global Village: Chinese internet trends (see server/showcase.ts). Owner: Forum.

import { columnIndex } from '@/core/grid';
import { hash, rand } from '@/core/rand';
import type { TownBuilder } from '@/scenario/builder';
import { C, attempt, dice, dist, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** House styles (src/style/houses.ts): Harbour boarded, Thatch, Tudor red tiles, Manor slate, Villa warm tiles. */
const HARBOUR = 1, THATCH = 2, TUDOR = 3, MANOR = 4, VILLA = 6;
/** Roof tiles of a pavilion, a temple or a tower (0 red, 1 blue, 2 orange, 3 green, 4 violet). */
const GREEN = 3, VIOLET = 4;

/**
 * Waits for the roof wanted (as in showcase-stone.ts): a pavilion's tiles are drawn by lot from the number of
 * the first block of its marble, so a block is set and taken away until the next one begins a roof in `want`.
 */
function tiles(b: TownBuilder, ...want: number[]): void {
  const next = (): number => Math.floor(rand(hash(b.world.seed, 'structure', b.world.nextSeq), 'roof') * 5);
  while (!want.includes(next())) b.block('marble', 0, 63, 0).erase(0, 63, 0);
}

/** A house of a chosen style, `floors` storeys on one column, its foot at level `y` (the top of the column when not given). */
function styled(b: TownBuilder, x: number, z: number, style: number, color: number, floors = 1, y = b.onTerrain(x, z)): void {
  for (let f = 0; f < floors; f++) {
    const below = b.world.blocks.has(b.cell(x, y + f - 1, z)) ? b.cell(x, y + f - 1, z) : null;
    b.edit({ type: 'placeBlock', cell: b.cell(x, y + f, z), kind: 'house', color, from: below, style });
  }
}

const DIRS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * 村超, Guizhou's village super league: a football pitch on the floor of a mountain valley, stands packed with
 * a crowd under bright umbrellas stepping up the hillsides round it, wooden houses above them, rice terraces and
 * pines on the mountains, a Dong drum tower, and a roofed wind-and-rain bridge over the river in front.
 */
function cunchao(): Made {
  // The pitch: fourteen long, eight wide, on the valley floor.
  const P = { x0: 17, z0: 21, x1: 30, z1: 28 };
  const riverAt = (x: number): number => 33 + Math.round(Math.sin(x / 5 + 0.7) * 0.6);
  /** How many squares out from the pitch (0 on it). */
  const out = (x: number, z: number): number => Math.max(P.x0 - x, x - P.x1, P.z0 - z, z - P.z1, 0);
  const STANDS = 3; // rows of stand on the three far sides
  const DX = 20, DZ = 11; // the drum tower
  const RIVER = 4; // columns wide
  const heightOf = (x: number, z: number): number => {
    const d = Math.cbrt(Math.abs(x - C) ** 3 + Math.abs(z - C) ** 3) + Math.sin(Math.atan2(z - C, x - C) * 3 + 1) * 0.6;
    if (d > 19) return 0;
    const r = riverAt(x);
    if (z >= r && z < r + RIVER) return 0;
    if (z >= r + RIVER) return z > r + RIVER + 2 ? 1 : 2;
    const o = out(x, z);
    if (o <= 1) return 2;
    // The near side, toward the river: one low row only, so the pitch is seen, and the food stalls' lane.
    if (z > P.z1 && x >= P.x0 - 2 && x <= P.x1 + 2) return o === 2 ? 3 : 2;
    if (o <= STANDS + 1) return Math.min(o + 1, Math.round((r - z) * 0.9 + 1.5));
    // Above the stands, a level concourse and the first row of houses; then the mountains, ledge on ledge.
    // The drum tower's square opens off the concourse behind the north stand.
    if (x >= DX - 4 && x <= DX + 4 && z >= DZ - 4 && z < P.z0 - STANDS - 1) return STANDS + 3;
    if (o <= STANDS + 4) return Math.max(2, Math.min(STANDS + 3, Math.round((r - z) * 0.9 + 1.5)));
    const e = 7 + (o - STANDS - 5) * 0.95 + 1.1 * Math.sin(x * 0.55 + z * 0.3 + 1) * Math.cos(z * 0.5 - x * 0.2);
    return Math.max(2, Math.min(10, Math.round(Math.min(e, (19 - d) * 2.6 + 2, (r - z) * 0.9 + 1.5))));
  };
  const b = island('cunchao', 5301, heightOf);
  const roll = dice(5301);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const free = (x: number, z: number): boolean => b.ground(x, z) > 0 && !used.has(columnIndex(x, z)) && b.onTerrain(x, z) === b.ground(x, z);

  // The pitch (a field this big is a football pitch, and the residents come down and play), the running path
  // round it, and the stands: every row paved and packed with the crowd under their umbrellas (a canopy to
  // every seat), aisles of steps up the middle of each side and at the quarters, from the running path to the
  // concourse at the top.
  b.floor('field', P.x0, P.z0, P.x1, P.z1);
  each(P.x0, P.z0, P.x1, P.z1, take);
  const aisleX = (x: number): boolean => x === 23 || x === 24 || x === P.x0 + 3 || x === P.x1 - 3;
  const aisleZ = (z: number): boolean => z === 24 || z === 25;
  each(P.x0 - 1, P.z0 - 1, P.x1 + 1, P.z1 + 1, (x, z) => {
    if (!free(x, z)) return;
    if (z === P.z0 - 1 && x >= P.x0 && x <= P.x1 && aisleX(x)) b.put('stairs', x, z, { rot: 0 });
    else if (x === P.x0 - 1 && aisleZ(z)) b.put('stairs', x, z, { rot: 3 });
    else if (x === P.x1 + 1 && aisleZ(z)) b.put('stairs', x, z, { rot: 1 });
    else b.path(x, z);
    take(x, z);
  });
  each(LO, LO, HI, HI, (x, z) => {
    const o = out(x, z);
    if (o < 2 || !free(x, z)) return;
    const south = z > P.z1;
    if (south ? o !== 2 || x < P.x0 - 1 || x > P.x1 + 1 : o > STANDS + 1) return;
    // Which way the row climbs: away from the pitch across the side it is on.
    const side = x < P.x0 && x - P.x0 <= z - P.z0 && P.x0 - x >= z - P.z1 ? 'W' : x > P.x1 && x - P.x1 >= P.z0 - z && x - P.x1 >= z - P.z1 ? 'E' : south ? 'S' : 'N';
    const steps = side === 'N' || side === 'S' ? aisleX(x) : aisleZ(z);
    if (steps && side !== 'S') {
      b.put('stairs', x, z, { rot: side === 'N' ? 0 : side === 'E' ? 1 : 3 });
    } else {
      b.plaza(x, z);
      if (!steps && roll() < 0.9) b.put('stall', x, z);
    }
    take(x, z);
  });
  // The wind-and-rain bridge: from the food lane across the river, a deck of arches under three roofs on
  // pillars, the middle one raised a storey like the pavilion on a Dong bridge.
  const BX = 23;
  const r0 = riverAt(BX);
  const zA = r0 - 2, zB = r0 + RIVER + 1;
  for (let z = zA; z <= zB; z++) {
    for (const x of [BX, BX + 1]) {
      if (b.ground(x, z) === 0) b.block('arch', x, 1, z);
      else b.path(x, z);
      take(x, z);
    }
  }
  const mid = Math.round((zA + zB) / 2);
  const roof = (z0: number, z1: number, y0: number): void => {
    for (const z of [z0, z1]) for (const x of [BX, BX + 1]) for (let py = 2; py < y0; py++) b.block('pillar', x, py, z);
    tiles(b, VIOLET);
    for (let z = z0; z <= z1; z++) for (const x of [BX, BX + 1]) b.block('marble', x, y0, z, { color: 0 });
  };
  roof(zA, mid - 2, 4);
  roof(mid - 1, mid, 5);
  roof(mid + 1, zB, 4);
  // Food stalls along the lane between the near stand and the river.
  for (let x = P.x0 - 2; x <= P.x1 + 2; x++) {
    const z = P.z1 + 3;
    if (!free(x, z) || z >= riverAt(x)) continue;
    b.path(x, z);
    take(x, z);
    if (x % 3 === 0) b.put('stall', x, z);
  }
  // The drum tower behind the north stand, on its own square: a Dong tower of eaves on eaves, each a wide
  // room and a neck. (Its square joins the concourse, so its people can get out: a tall house with no way to
  // its door shut every resident in the town indoors.)
  let y = STANDS + 3;
  for (const wide of [2, 2, 2, 1, 1, 1, 1]) {
    each(DX - wide, DZ - wide, DX + wide, DZ + wide, (x, z) => {
      styled(b, x, z, MANOR, 6, 1, y);
      take(x, z);
    });
    each(DX - wide + 1, DZ - wide + 1, DX + wide - 1, DZ + wide - 1, (x, z) => styled(b, x, z, MANOR, 6, 1, y + 1));
    y += 2;
  }
  styled(b, DX, DZ, MANOR, 6, 2, y);
  each(DX - 4, DZ - 4, DX + 4, P.z0 - STANDS - 2, (x, z) => {
    if (!free(x, z)) return;
    b.plaza(x, z);
    take(x, z);
  });
  // The village packed on the ledges above the stands, rice terraces out on the flanks, pines on the heights.
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z) || z >= riverAt(x)) return;
    const h = b.ground(x, z);
    const o = out(x, z);
    if (o <= STANDS + 1 || h >= 9) return;
    const flank = x < P.x0 - 5 || x > P.x1 + 5;
    if (o === STANDS + 2) {
      // The concourse along the top of the stands, where the houses open.
      if (h === STANDS + 3) b.path(x, z);
      take(x, z);
    } else if (flank && z > P.z0 - 2) {
      if (h >= 3) b.garden(x, z);
      take(x, z);
    } else if (o <= STANDS + 4 ? roll() < 0.9 : o <= STANDS + 7 && roll() < 0.45) {
      styled(b, x, z, MANOR, roll() < 0.7 ? 6 : 5, o <= STANDS + 4 ? 2 + Math.floor(roll() * 2) : 1 + Math.floor(roll() * 2));
      take(x, z);
    }
  });
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z)) return;
    const h = b.ground(x, z);
    if (z >= riverAt(x) + RIVER) {
      b.garden(x, z);
      return;
    }
    if (h >= 4 && roll() < 0.8) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 30, pitch: 34, zoom: 1.3, target: [C, 9, C] } };
}

/**
 * 尔滨, Harbin's Ice and Snow World: a city of ice palaces and spires on the bank of the frozen Songhua, the
 * great palace in the middle rising step on step to a spire forty-odd storeys up, ice slides running down from
 * a tower, St Sophia's green domes across the square, crowds of visitors between the stalls.
 */
function erbin(): Made {
  const riverAt = (x: number): number => 35 + Math.round(Math.sin(x / 6) * 0.8);
  const b = island('erbin', 5302, (x, z) => {
    const d = Math.cbrt(Math.abs(x - C) ** 3 + Math.abs(z - C) ** 3) + Math.sin(Math.atan2(z - C, x - C) * 3) * 0.5;
    if (d > 18.8) return 0;
    // The Songhua: a long still water across the front, shut in by land at both ends (still water can ice over).
    const r = riverAt(x);
    if (z >= r && z <= r + 2 && x >= 9 && x <= 38) return 0;
    return 1;
  });
  const roll = dice(5302);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const free = (x: number, z: number): boolean => b.ground(x, z) > 0 && !used.has(columnIndex(x, z)) && b.onTerrain(x, z) === b.ground(x, z);
  const ICE = 4, SNOW = 5; // pale blue and white walls
  /** A block of ice: a house of the given colour, from level y0 to y1, over a rectangle. */
  const ice = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, color = ICE): void =>
    each(x0, z0, x1, z1, (x, z) => {
      for (let y = y0; y <= y1; y++) b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: y > y0 ? b.cell(x, y - 1, z) : null, style: HARBOUR });
      take(x, z);
    });
  /** Snow walls: white marble from level y0 to y1, a castle keep with battlements. */
  const wall = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): void =>
    each(x0, z0, x1, z1, (x, z) => {
      for (let y = y0; y <= y1; y++) b.block('marble', x, y, z, { color: 0 });
      take(x, z);
    });
  /** A spire: a white tower of `floors`, standing on whatever is in the column. */
  const spire = (x: number, z: number, floors: number): void => {
    b.stack('tower', x, z, { floors, color: 0 });
    take(x, z);
  };
  /** A palace of `tiers` steps, each a band of ice `rise` storeys tall and one in from the last, a spire on every corner. */
  const palace = (x0: number, z0: number, size: number, tiers: number, rise: number, top: number): void => {
    let y = 1;
    for (let t = 0; t < tiers && size - 2 * t >= 2; t++) {
      const a = x0 + t, c = z0 + t, e = x0 + size - 1 - t, f = z0 + size - 1 - t;
      ice(a, c, e, f, y, y + rise - 1, t % 2 === 0 ? ICE : SNOW);
      y += rise;
      if (e - a >= 2) for (const [x, z] of [[a, c], [e, c], [a, f], [e, f]] as const) spire(x, z, 3);
    }
    const m = x0 + Math.floor((size - 1) / 2), n = z0 + Math.floor((size - 1) / 2);
    spire(m, n, top);
  };
  // The great palace: a wall of snow round it, then ice step on step.
  const PX = 18, PZ = 13, PS = 12;
  wall(PX - 1, PZ - 1, PX + PS, PZ + PS, 1, 3);
  each(PX, PZ, PX + PS - 1, PZ + PS - 1, (x, z) => b.block('marble', x, 4, z, { color: 5 }));
  let y = 5;
  for (const [inset, rise, color] of [[1, 7, ICE], [2, 6, SNOW], [3, 7, ICE], [4, 6, SNOW], [5, 8, ICE]] as const) {
    const a = PX + inset, e = PX + PS - 1 - inset, c = PZ + inset, f = PZ + PS - 1 - inset;
    ice(a, c, e, f, y, y + rise - 1, color);
    y += rise;
    if (e - a >= 2) for (const [x, z] of [[a, c], [e, c], [a, f], [e, f]] as const) spire(x, z, 4);
  }
  spire(PX + 5, PZ + 5, 8);
  spire(PX + 6, PZ + 6, 6);
  // Lesser palaces round about.
  palace(7, 15, 6, 3, 4, 6);
  palace(35, 13, 6, 3, 5, 6);
  palace(10, 8, 4, 2, 4, 4);
  palace(33, 7, 4, 2, 3, 4);
  palace(36, 22, 5, 3, 3, 5);
  palace(25, 6, 4, 2, 3, 4);
  // St Sophia's, across the square: a brick church in a cross, a big green dome on a drum over the crossing,
  // smaller green tents on the arms.
  const KX = 29, KZ = 30;
  each(KX - 3, KZ - 3, KX + 3, KZ + 3, (x, z) => {
    const ax = Math.abs(x - KX), az = Math.abs(z - KZ);
    if (ax > 1 && az > 1) return;
    styled(b, x, z, VILLA, 6, ax <= 1 && az <= 1 ? 4 : 3);
    take(x, z);
  });
  tiles(b, GREEN);
  b.stack('tower', KX, KZ, { floors: 6, color: 0 });
  for (const [x, z] of [[KX - 3, KZ], [KX + 3, KZ], [KX, KZ - 3], [KX, KZ + 3]] as const) {
    tiles(b, GREEN);
    b.stack('tower', x, z, { floors: 1, color: 0 });
  }
  // The square in front of the great palace, down to the river.
  each(PX - 2, PZ + PS + 1, PX + PS + 1, riverAt(PX) - 1, (x, z) => {
    if (!free(x, z)) return;
    b.plaza(x, z);
    take(x, z);
  });
  for (let x = PX - 2; x <= PX + PS + 1; x += 2) attempt(() => b.put('stall', x, riverAt(x) - 1));
  // The ice slides: three white ribbons side by side from a tower on the west bank, down toward the river,
  // each step a slab of ice hung in the air (the game props it on posts) with a stair on it.
  const SX = 6, SZ = 27, SH = 11;
  wall(SX, SZ, SX + 1, SZ + 4, 1, SH);
  for (let k = 0; k < SH - 1; k++) {
    for (const dz of [0, 2, 4]) {
      const x = SX + 2 + k, z = SZ + dz, top = SH - k;
      if (top >= 2) b.block('marble', x, top - 1, z, { color: k % 2 === 0 ? 5 : 1 });
      b.block('stairs', x, top, z);
      take(x, z);
    }
    for (const dz of [1, 3]) take(SX + 2 + k, SZ + dz);
  }
  spire(SX, SZ, 4);
  spire(SX + 1, SZ + 4, 4);
  // Streets: a cross of lanes through the city, lined with stalls.
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z) || z >= riverAt(x)) return;
    if (x === 15 || x === 32 || z === 28 || z === 11) {
      b.path(x, z);
      take(x, z);
    }
  });
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z)) return;
    if (z >= riverAt(x) + 3) return; // the far bank: snow, nothing else
    const lane = DIRS.some(([dx, dz]) => b.world.floors.has(b.cell(x + dx, 1, z + dz)));
    if (lane && roll() < 0.3) b.put('stall', x, z);
    else if (!lane && roll() < 0.25 && !DIRS.some(([dx, dz]) => b.ground(x + 2 * dx, z + 2 * dz) === 0)) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 30, pitch: 30, zoom: 0.98, target: [C, 17, C + 1] }, season: 'winter', weather: 'snow' };
}

/**
 * 淄博烧烤, the Zibo barbecue craze: a whole town turned out to eat. A huge square in the middle packed with long
 * rows of eating houses (tables and parasols out front) and stalls, every street lined with stalls and smoking
 * grill shacks, houses crowded round for the eaters, and a long quay along the front where the boatloads of
 * visitors land. At dusk, under the lamps.
 */
function zibo(): Made {
  const SHORE = 36; // the last row of land along the front
  const b = island('zibo', 5303, (x, z) => {
    const d = Math.cbrt(Math.abs(x - C) ** 3 + Math.abs(z - C) ** 3) + Math.sin(Math.atan2(z - C, x - C) * 4 + 0.5) * 0.4;
    if (z > SHORE) return 0;
    return d > 18.6 ? 0 : 1;
  });
  const roll = dice(5303);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const free = (x: number, z: number): boolean => b.ground(x, z) > 0 && !used.has(columnIndex(x, z)) && b.onTerrain(x, z) === b.ground(x, z);
  const grills: [number, number][] = [];
  /** Two shacks whose doors open onto one square would fight over it, so none stands within two of another. */
  const roomForGrill = (x: number, z: number): boolean => grills.every(([gx, gz]) => Math.max(Math.abs(gx - x), Math.abs(gz - z)) > 2);
  /** A grill: a one-storey shack against a stub of tower, its chimney smoking (the game's smithy). */
  const grill = (x: number, z: number, w: number, tx: number, tz: number, color: number): void => {
    b.house(x, z, { w, color });
    for (let k = 0; k < w; k++) grills.push([x + k, z]);
    b.tower(tx, tz, { floors: 1 });
    each(x, z, x + w - 1, z, take);
    take(tx, tz);
  };
  const COLORS = [0, 2, 6, 3, 7, 1, 4];
  // The square in the middle.
  const Q = { x0: 13, z0: 13, x1: 34, z1: 30 };
  each(Q.x0, Q.z0, Q.x1, Q.z1, (x, z) => {
    b.plaza(x, z);
    take(x, z);
  });
  // Eating houses in long rows (each opens on the square, so it is a café or a shop, with tables out front)
  // and long rows of stalls between them.
  for (let z = Q.z0 + 2; z <= Q.z1 - 2; z += 2) {
    const shops = ((z - Q.z0) / 2) % 2 === 1;
    for (let x = Q.x0 + 2; x + 2 <= Q.x1 - 1; x += 4) {
      if (shops) {
        styled(b, x, z, VILLA, COLORS[(x + z) % COLORS.length]!);
        styled(b, x + 1, z, TUDOR, COLORS[(x + z + 3) % COLORS.length]!);
        styled(b, x + 2, z, VILLA, COLORS[(x + z + 5) % COLORS.length]!);
      } else for (let k = 0; k < 3; k++) b.put('stall', x + k, z);
    }
  }
  // The quay along the whole front: a straight run of docks, for the big boats of eaters; the harbour street behind it.
  for (let x = 9; x <= 38; x++) attempt(() => b.block('dock', x, 0, SHORE + 1));
  // The streets: a grid every four, out from the square to the shore.
  const street = (x: number, z: number): boolean => (x - Q.x0) % 4 === 0 || (z - Q.z0) % 4 === 0 || z === SHORE;
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z) || !street(x, z)) return;
    b.path(x, z);
    take(x, z);
  });
  // The blocks between the streets: stalls and grill shacks facing the street, houses behind them.
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z)) return;
    const onStreet = DIRS.find(([dx, dz]) => b.world.floors.has(b.cell(x + dx, 1, z + dz)));
    if (onStreet && roll() < 0.4 && roomForGrill(x, z) && (x < Q.x0 - 2 || x > Q.x1 + 2 || z < Q.z0 - 2 || z > Q.z1 + 2)) {
      const [dx, dz] = onStreet;
      if (free(x - dx, z - dz) && !b.world.floors.has(b.cell(x - dx, 1, z - dz))) {
        grill(x, z, 1, x - dx, z - dz, COLORS[(x * 3 + z) % COLORS.length]!);
        return;
      }
    }
    if (onStreet && roll() < 0.45) {
      b.put('stall', x, z);
      take(x, z);
      return;
    }
    if (roll() < 0.85) {
      styled(b, x, z, roll() < 0.5 ? VILLA : TUDOR, COLORS[(x + z * 5) % COLORS.length]!, 2 + Math.floor(roll() * 2));
      take(x, z);
    }
  });
  return { b, camera: { yaw: 30, pitch: 40, zoom: 1.95, target: [C - 2, 1, C + 4] }, time: 'dusk' };
}

/**
 * 内卷 vs 躺平, the rat race and lying flat: on one side a block of identical towers packed to the sky, every one
 * forty storeys or so; across the water a little sandbank with three palms and one hut, and nobody hurrying.
 */
function neijuan(): Made {
  const X0 = 8, Z0 = 24, NX = 5, NZ = 5; // the towers' grid: two by two, a lane between
  const X1 = X0 + NX * 3 - 2, Z1 = Z0 + NZ * 3 - 2;
  const b = island('neijuan', 5304, (x, z) => (x >= X0 - 1 && x <= X1 + 1 && z >= Z0 - 1 && z <= Z1 + 1 ? 1 : dist(x, z, 36, 13) < 3.8 ? 1 : 0));
  const roll = dice(5304);
  // The towers: all alike, white under slate, thirty-six to fifty storeys, rising toward the back corner.
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NZ; j++) {
      const x = X0 + 3 * i, z = Z0 + 3 * j;
      const floors = 36 + Math.floor(roll() * 5) + 2 * (NX - 1 - i) + (NZ - 1 - j);
      each(x, z, x + 1, z + 1, (tx, tz) => {
        for (let f = 0; f < floors; f++) b.edit({ type: 'placeBlock', cell: b.cell(tx, 1 + f, tz), kind: 'house', color: 5, from: f > 0 ? b.cell(tx, f, tz) : null, style: MANOR });
      });
    }
  }
  each(X0 - 1, Z0 - 1, X1 + 1, Z1 + 1, (x, z) => {
    if (b.onTerrain(x, z) === 1) b.path(x, z);
  });
  // Lying flat: one hut, three palms, a jetty for a rowing boat.
  styled(b, 36, 13, THATCH, 0);
  b.put('tree', 34, 11).put('tree', 38, 15).put('tree', 33, 14);
  for (let z = 17; z <= 18; z++) attempt(() => b.block('dock', 36, 0, z));
  return { b, camera: { yaw: 45, pitch: 30, zoom: 0.8, target: [C - 1, 21, C + 1] } };
}

export const CN_TRENDS: readonly Recipe[] = [
  { id: 'cunchao', title: 'Village super league', make: cunchao },
  { id: 'erbin', title: 'Ice city', make: erbin },
  { id: 'zibo', title: 'Barbecue town', make: zibo },
  { id: 'neijuan', title: 'Rat race', make: neijuan },
];
