// Showcase towns for Global Village: classic Chinese landmarks (see server/showcase.ts). Owner: Forum.

import { columnIndex } from '@/core/grid';
import { hash, rand } from '@/core/rand';
import type { Rot } from '@/core/world';
import type { TownBuilder } from '@/scenario/builder';
import { attempt, C, dice, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** Roof tiles of a pavilion or a temple: red, blue, orange, green, violet. */
const RED = 0, ORANGE = 2;
/** Wall colours: pink is the reddest wall there is (red palaces and walls), cream-white the White Palace, yellow Hongyadong. */
const YELLOW = 0, PINK = 2, WHITE = 5;
/** House styles: Manor (tall windows, bands between the storeys, slate roofs), Villa (warm tiles: gold over pink walls). */
const MANOR = 4, VILLA = 6;

/**
 * Waits for the roof wanted (as in showcase-stone.ts): a pavilion's tiles are drawn by lot from the number of
 * the first block of its marble, so a block is set and taken away until the next one begins a roof in `want`.
 */
function tiles(b: TownBuilder, ...want: number[]): void {
  const next = (): number => Math.floor(rand(hash(b.world.seed, 'structure', b.world.nextSeq), 'roof') * 5);
  while (!want.includes(next())) b.block('marble', 24, 63, 24).erase(24, 63, 24);
}

/** House blocks of a chosen style and colour in one column, from level `y0` up to (not including) `y1`. */
function walls(b: TownBuilder, x: number, z: number, y0: number, y1: number, style: number, color: number): void {
  for (let y = y0; y < y1; y++) {
    const below = b.world.blocks.has(b.cell(x, y - 1, z)) ? b.cell(x, y - 1, z) : null;
    b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: below, style });
  }
}

/** An eight-sided pavilion: a roof of four on four pillars `tall` high, its north-west corner at (x, z). */
function pavilion(b: TownBuilder, x0: number, z0: number, tall: number, ...roof: number[]): void {
  each(x0, z0, x0 + 1, z0 + 1, (x, z) => void b.stack('pillar', x, z, { floors: tall }));
  tiles(b, ...roof);
  each(x0, z0, x0 + 1, z0 + 1, (x, z) => void b.put('marble', x, z, { color: 0 }));
}

/** Two shades of marble by turns, so touching blocks stay plain blocks and never merge into a keep. */
const shade = (x: number, y: number, z: number): number => ((x + y + z) % 2 === 0 ? 0 : 5);

/**
 * The Potala Palace: the White Palace climbing the whole face of the Red Hill in flat-roofed tiers of windows,
 * the dark-red Red Palace rising out of its middle under golden roofs, zig-zag stairways up the great white
 * wall at its foot, the old town and the lake with its island shrine below.
 */
function potala(): Made {
  const MID = 23.5;
  const WALL = 11; // the top of the great wall at the front, where the stairways arrive
  // The palace's top (the level its flat marble roof lies in) for every column it covers; 0 where it is not.
  const top = (x: number, z: number): number => {
    const ax = Math.abs(x - MID);
    if (ax > 15.5 || z < 11 || z > 25) return 0;
    // The Red Palace: the middle, high at the back.
    if (ax <= 5 && z >= 12 && z <= 18) return 25;
    // The White Palace proper, east of the Red, and its lower twin to the west.
    if (x >= 30 && x <= 37 && z >= 13 && z <= 19) return 21;
    if (x >= 10 && x <= 16 && z >= 13 && z <= 19) return 19;
    // The tiers: the great wall at the front, two set-backs behind it, lower toward the ends.
    const tier = z >= 24 ? WALL : z >= 22 ? 14 : 17;
    const drop = Math.max(0, Math.round((ax - 10.5) * 1.6));
    return tier - drop;
  };
  const mountain = (x: number, z: number): number => {
    // The Red Hill: a long ridge behind, its face falling to the plain at row 26.
    const ax = Math.abs(x - MID);
    const ridge = 10 - Math.max(0, ax - 15) * 1.3 - Math.max(0, 11 - z) * 0.9;
    const face = (26 - z) * 1.2 + 1;
    return Math.max(0, Math.min(ridge, face, 10));
  };
  const LAKE = (x: number, z: number): boolean => ((x - 14.5) / 6.5) ** 2 + ((z - 38.5) / 3) ** 2 <= 1;
  const ISLE = (x: number, z: number): boolean => x >= 14 && x <= 15 && z >= 38 && z <= 39;
  const b = island('potala', 5201, (x, z) => {
    const shore = Math.abs((x - C) / 18.6) ** 4 + Math.abs((z - C) / 18.6) ** 4;
    if (shore > 1) return 0;
    if (LAKE(x, z) && !ISLE(x, z)) return 0;
    if (z >= 26) return 1;
    return Math.max(1, Math.round(mountain(x, z) + 0.4 * Math.sin(x * 1.3) * Math.cos(z * 0.9)));
  });
  const roll = dice(5201);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const solidTop = (x: number, z: number): number => Math.max(top(x, z), b.ground(x, z));

  // The palace: house walls up to the roof, built only as deep as can be seen (the hill fills the rest).
  each(LO, LO, HI, HI, (x, z) => {
    const t = top(x, z);
    const g = b.ground(x, z);
    if (t <= g) return;
    take(x, z);
    const hidden = Math.min(...[[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dz]) => solidTop(x + dx!, z + dz!)));
    const y0 = Math.max(g, hidden - 1);
    // Every roof is flat, under marble.
    walls(b, x, z, y0, t, MANOR, Math.abs(x - MID) <= 5 && z <= 18 ? PINK : WHITE);
    b.block('marble', x, t, z, { color: shade(x, t, z) });
  });

  // The stairways: two zig-zags up the face of the great wall, from the square to its top. Each leg is a
  // flight of steps on white walls, the lower leg in front of the upper.
  const RISE = (WALL - 1) / 2;
  const legs: [x0: number, x1: number, z: number, y0: number][] = [
    [22, 22 - RISE, 27, 1], [22 - RISE, 22, 26, 1 + RISE],
    [25, 25 + RISE, 27, 1], [25 + RISE, 25, 26, 1 + RISE],
  ];
  for (const [x0, x1, z, y0] of legs) {
    const dir = Math.sign(x1 - x0);
    for (let k = 0; k <= Math.abs(x1 - x0); k++) {
      const x = x0 + k * dir, y = y0 + k;
      for (let s = b.onTerrain(x, z); s < y; s++) b.block('marble', x, s, z, { color: shade(x, s, z) });
      take(x, z);
      if (k < Math.abs(x1 - x0)) b.block('stairs', x, y, z, { rot: (dir > 0 ? 1 : 3) as Rot });
      else b.block('marble', x, y, z, { color: shade(x, y, z) });
    }
  }
  // The gate between the two stairways' heads.
  each(23, 26, 24, 26, (x, z) => {
    for (let s = 1; s <= WALL; s++) b.block('marble', x, s, z, { color: shade(x, s, z) });
    take(x, z);
  });

  // The golden roofs on the Red Palace (halls in a Villa's warm tiles, gold over red), and one on each White.
  each(19, 13, 21, 15, (x, z) => walls(b, x, z, 26, 27, VILLA, PINK));
  each(26, 13, 28, 15, (x, z) => walls(b, x, z, 26, 27, VILLA, PINK));
  pavilion(b, 23, 13, 2, ORANGE);

  // The square at the foot, and the way across it to the stairs.
  b.plaza(19, 29, 28, 32);
  each(19, 29, 28, 32, take);
  b.path(23, 28, 24, 28).path(23, 33, 24, 41);
  // White stupas with gilt tips either side of the square, and a market under the walls.
  for (const x of [20, 27]) b.stack('marble', x, 30, { floors: 4, color: 0 });
  for (const x of [19, 21, 26, 28]) b.put('stall', x, 32);
  each(23, 33, 24, 41, take);
  // The shrine on the island in the lake, and willows round the water.
  pavilion(b, 14, 38, 2, RED, ORANGE);
  each(14, 38, 15, 39, take);
  // The old town: little white houses with flat roofs, along lanes either side of the way.
  each(LO, 29, HI, HI, (x, z) => {
    if (used.has(columnIndex(x, z)) || b.ground(x, z) !== 1 || b.onTerrain(x, z) !== 1) return;
    const nearLake = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dz]) => LAKE(x + dx!, z + dz!));
    if (nearLake) {
      if (roll() < 0.5) b.put('tree', x, z);
      return;
    }
    if (x >= 27 && z >= 34) {
      // Blocks of two houses between lanes: whitewashed, flat-roofed, a roof terrace on each.
      if (x % 3 === 0 || z % 3 === 0) b.path(x, z);
      else if (roll() < 0.85) {
        walls(b, x, z, 1, roll() < 0.4 ? 3 : 2, MANOR, (x + z) % 2 === 0 ? WHITE : roll() < 0.5 ? 0 : 6);
        b.path(x, z);
      }
    }
    else if (roll() < 0.15) b.put('tree', x, z);
  });
  // The hill's flanks and back: pines.
  each(LO, LO, HI, 27, (x, z) => {
    const h = b.ground(x, z);
    if (h < 2 || used.has(columnIndex(x, z)) || b.onTerrain(x, z) !== h) return;
    if (roll() < 0.35) attempt(() => b.put('tree', x, z));
  });
  return { b, camera: { yaw: 0, pitch: 16, zoom: 1.3, target: [C, 11, 24] }, time: 'dusk' };
}

/** A hall: one storey of red walls under a golden hip roof, a second, smaller storey for a double eave. */
function hall(b: TownBuilder, x0: number, z0: number, x1: number, z1: number, y: number, upper = false): void {
  each(x0, z0, x1, z1, (x, z) => walls(b, x, z, y, y + 1, VILLA, PINK));
  if (upper) each(x0 + 1, z0 + 1, x1 - 1, z1 - 1, (x, z) => walls(b, x, z, y + 1, y + 2, VILLA, PINK));
}

/**
 * The Forbidden City: the walled palace in its moat, corner towers, the three great halls on their white
 * marble terrace on the long north-south axis, the inner court behind, rows of courtyards either side, the
 * Golden Water River with its five bridges inside the Meridian Gate, and Jingshan with its five pavilions to
 * the north. Touching red buildings of different heights would join into one house and flatten some of its
 * roofs, so every gate hall stands apart, between white stone piers.
 */
function forbiddenCity(): Made {
  const X0 = 11, X1 = 36, Z0 = 11, Z1 = 40; // the palace wall
  const inPalace = (x: number, z: number): boolean => x >= X0 && x <= X1 && z >= Z0 && z <= Z1;
  const moat = (x: number, z: number): boolean => !inPalace(x, z) && x >= X0 - 1 && x <= X1 + 1 && z >= Z0 - 1 && z <= Z1 + 1;
  // The Golden Water River: a bow of water across the first court.
  const river = (x: number, z: number): boolean => x >= 17 && x <= 30 && z === (x <= 18 || x >= 29 ? 38 : 39);
  // Jingshan: five peaks along a ridge north of the moat, each levelled for its pavilion.
  const peaks: readonly (readonly [x: number, h: number, tall: number])[] = [[13, 3, 2], [18, 4, 2], [23, 6, 3], [28, 4, 2], [33, 3, 2]];
  const PZ = 6;
  const b = island('forbidden-city', 5202, (x, z) => {
    if (moat(x, z) || river(x, z)) return 0;
    if (z < Z0 - 1) {
      for (const [px, h] of peaks) if (x >= px && x <= px + 1 && z >= PZ && z <= PZ + 1) return h;
      const ridge = Math.max(...peaks.map(([px, h]) => h - Math.abs(x - px - 0.5) * 0.55));
      return Math.max(1, Math.min(6, Math.round(ridge - Math.abs(z - PZ - 0.5) * 0.9)));
    }
    return 1;
  });
  const roll = dice(5202);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const free = (x: number, z: number): boolean => !used.has(columnIndex(x, z)) && b.onTerrain(x, z) === b.ground(x, z) && b.ground(x, z) > 0;
  const axis = (x: number): boolean => x === 23 || x === 24;
  // Trees by the open sea would be palms: none there.
  const inland = (x: number, z: number): boolean => [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].every(([dx, dz]) => b.ground(x + dx!, z + dz!) > 0 || moat(x + dx!, z + dz!));
  const pier = (x: number, z: number, high: number): void => {
    for (let y = b.onTerrain(x, z); y < 1 + high; y++) b.block('marble', x, y, z, { color: shade(x, y, z) });
    take(x, z);
  };
  /** A gate: a red hall `storeys` high on a white stone gateway `under` high, white piers at its ends. */
  const gate = (x0: number, x1: number, z: number, storeys: number, under: number): void => {
    pier(x0 - 1, z, under + storeys - 1);
    pier(x1 + 1, z, under + storeys - 1);
    each(x0, z, x1, z, (x) => {
      take(x, z);
      if (axis(x)) for (let y = 1; y <= under; y++) b.block('arch', x, y, z);
      else for (let y = 1; y <= under; y++) b.block('marble', x, y, z, { color: shade(x, y, z) });
    });
    hall(b, x0, z, x1, z, 1 + under, storeys > 1);
    if (storeys > 1) each(x0 + 1, z, x1 - 1, z, (x) => walls(b, x, z, 2 + under, 3 + under, VILLA, PINK));
  };

  // The palace wall: red under golden tiles all the way round, on a white stone footing (which also keeps it
  // from being taken for a mill on the moat).
  each(X0, Z0, X1, Z1, (x, z) => {
    if (x !== X0 && x !== X1 && z !== Z0 && z !== Z1) return;
    take(x, z);
    const corner = (x <= X0 + 1 || x >= X1 - 1) && (z <= Z0 + 1 || z >= Z1 - 1);
    if (corner || (x >= 19 && x <= 28 && (z === Z0 || z === Z1))) return;
    b.block('marble', x, 1, z, { color: shade(x, 1, z) });
    walls(b, x, z, 2, 4, VILLA, PINK);
  });
  // The Meridian Gate (south) and the Gate of Divine Prowess (north): halls on the wall over the way through.
  gate(20, 27, Z1, 2, 3);
  gate(20, 27, Z0, 1, 3);
  // The corner towers: a pavilion on a white bastion at each corner of the wall.
  for (const [x, z] of [[X0, Z0], [X1 - 1, Z0], [X0, Z1 - 1], [X1 - 1, Z1 - 1]] as const) {
    each(x, z, x + 1, z + 1, (px, pz) => pier(px, pz, 3));
    pavilion(b, x, z, 2, ORANGE);
  }
  // The bridges over the moat, and the five over the Golden Water River.
  for (const x of [23, 24]) b.block('arch', x, 0, Z0 - 1).block('arch', x, 0, Z1 + 1);
  for (const x of [19, 21, 23, 24, 26, 28]) b.block('arch', x, 0, 39);

  // The courts: the outer one (the three great halls) and the inner one, closed by one-storey red galleries.
  const gallery = (x0: number, z0: number, x1: number, z1: number): void => {
    each(x0, z0, x1, z1, (x, z) => {
      if (x !== x0 && x !== x1 && z !== z0 && z !== z1) return;
      if (used.has(columnIndex(x, z))) return;
      take(x, z);
      if (!b.world.blocks.has(b.cell(x, 1, z))) walls(b, x, z, 1, 2, VILLA, PINK);
    });
  };
  // The Gate of Supreme Harmony and the Gate of Heavenly Purity first, so the galleries leave them be.
  gate(20, 27, 37, 2, 1);
  gate(20, 27, 18, 1, 1);
  gallery(17, 18, 30, 37);
  // The inner court's sides (its north side is the palace wall, behind a lane).
  gallery(17, 13, 17, 18);
  gallery(30, 13, 30, 18);

  // The three-tiered marble terrace, shaped like the character for "work" (工), and its three halls.
  const terrace = (x: number, z: number, inset: number): boolean => {
    if (z < 21 + inset || z > 34 - inset) return false;
    const neck = z === 26 || z === 27;
    return x >= (neck ? 21 : 18) + inset && x <= (neck ? 26 : 29) - inset;
  };
  for (let tier = 0; tier < 3; tier++) {
    each(18, 21, 29, 34, (x, z) => {
      if (!terrace(x, z, tier)) return;
      take(x, z);
      b.block('marble', x, 1 + tier, z, { color: shade(x, tier, z) });
    });
  }
  // The flights of steps up the middle, south and north.
  for (let tier = 0; tier < 3; tier++) {
    for (const x of [23, 24]) {
      b.block('stairs', x, 1 + tier, 35 - tier, { rot: 0 });
      b.block('stairs', x, 1 + tier, 20 + tier, { rot: 2 });
      take(x, 35 - tier);
      take(x, 20 + tier);
    }
  }
  hall(b, 20, 28, 27, 32, 4, true); // the Hall of Supreme Harmony, the greatest
  pavilion(b, 23, 26, 2, ORANGE); // the Hall of Central Harmony, small and square
  hall(b, 20, 23, 27, 25, 4, true); // the Hall of Preserving Harmony

  // The inner court: the Palace of Heavenly Purity on its own marble terrace.
  each(19, 14, 28, 17, (x, z) => {
    take(x, z);
    b.block('marble', x, 1, z, { color: shade(x, 1, z) });
  });
  hall(b, 19, 14, 28, 16, 2, true);

  // The side palaces: rows of little courtyards, each a ring of red rooms round a paved yard with a tree.
  const yards = (x0: number, x1: number): void => {
    for (let z0 = Z0 + 2; z0 + 3 <= Z1 - 1; z0 += 5) {
      each(x0, z0, x1, z0 + 3, (x, z) => {
        if (!free(x, z)) return;
        take(x, z);
        const rim = x === x0 || x === x1 || z === z0 || z === z0 + 3;
        if (rim && !(z === z0 + 3 && (x === x0 + 1 || x === x0 + 2))) walls(b, x, z, 1, 2, VILLA, PINK);
        else if (!rim && roll() < 0.35) b.put('tree', x, z);
        else b.plaza(x, z);
      });
    }
  };
  yards(X0 + 2, X0 + 5);
  yards(X1 - 5, X1 - 2);

  // Every open square inside the wall paved, the axis a path.
  for (let z = Z0 + 1; z < Z1; z++) for (const x of [23, 24]) if (free(x, z)) b.path(x, z);
  each(X0 + 1, Z0 + 1, X1 - 1, Z1 - 1, (x, z) => void (free(x, z) && b.plaza(x, z)));

  // Jingshan: a pavilion on every peak, pines all over.
  for (const [x, , tall] of peaks) {
    pavilion(b, x, PZ, tall, ORANGE);
    each(x, PZ, x + 1, PZ + 1, take);
  }
  each(LO, LO, HI, Z0 - 2, (x, z) => {
    if (free(x, z) && inland(x, z) && roll() < 0.6) b.put('tree', x, z);
  });
  // The city round about: grey-roofed courtyard houses along lanes, trees along the moat.
  each(LO, Z0 - 1, HI, HI, (x, z) => {
    if (inPalace(x, z) || moat(x, z) || !free(x, z)) return;
    if (!inland(x, z)) b.path(x, z);
    else if (x === X0 - 2 || x === X1 + 2) {
      if (roll() < 0.5) b.put('tree', x, z);
    } else if ((x + 1) % 4 === 0 || (z + 1) % 4 === 0) {
      if (roll() < 0.3) b.put('tree', x, z);
      else b.path(x, z);
    } else walls(b, x, z, 1, 2, MANOR, roll() < 0.7 ? WHITE : 0);
  });
  return { b, camera: { yaw: 0, pitch: 50, zoom: 1.25, target: [C, 1, C - 0.5] }, season: 'autumn' };
}

/**
 * Chongqing, the "8D" mountain city at night: Hongyadong's stilted halls stacked eleven storeys up the cliff
 * over the river, towers lit on the heights above, a bridge flying across the river at the clifftop, streets
 * and stairs at every level, and the light railway running straight through the middle of a tall block.
 */
function hongyadong(): Made {
  const TOP = 10; // the clifftop
  const FACE = 20; // the last row of the clifftop; the cliff falls in front of it
  const RIVER0 = 30, RIVER1 = 37; // the river's rows
  const STAIR = 13; // the column of the long stair up the cliff
  const b = island('hongyadong', 5203, (x, z) => {
    const shore = Math.abs((x - C) / 18.8) ** 6 + Math.abs((z - C) / 18.8) ** 6;
    if (shore > 1) return 0;
    if (z >= RIVER0 && z <= RIVER1) return 0;
    // The far bank: a low strip of quays.
    if (z > RIVER1) return 1;
    // The long stair: a cut straight up the cliff, one level a row.
    if (x === STAIR && z > FACE && z <= 28) return 29 - z;
    // The riverside road at the foot, the cliff, and the heights rolling a little behind it.
    if (z > FACE) return 1;
    return TOP - (z < 11 ? Math.round((11 - z) * 0.5) : 0);
  });
  const roll = dice(5203);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));

  // Hongyadong: eight rows of halls against the cliff, each row set back and taller than the one before, so
  // the eaves stack up from the river to above the clifftop; the front row stands on stilts over the road.
  const H0 = 15, H1 = 33;
  const ROWS = 28 - FACE;
  for (let row = 0; row < ROWS; row++) {
    const z = 28 - row;
    for (let x = H0; x <= H1; x++) {
      take(x, z);
      const wave = [0, 1, 1, 2, 1, 0, 1, 2, 3, 2, 1][(x - H0) % 11]!;
      const top = 4 + Math.round(row * 1.45) + (row >= 3 ? wave : 0);
      const foot = row === 0 ? 3 : 1;
      if (row === 0 && (x - H0) % 3 === 0) for (let y = 1; y < foot; y++) b.block('pillar', x, y, z);
      walls(b, x, z, foot, top, MANOR, YELLOW);
    }
  }
  // The street on the clifftop.
  b.path(H0 - 1, FACE - 2, H1 + 1, FACE - 2);
  for (let x = H0 - 1; x <= H1 + 1; x++) take(x, FACE - 2);
  // The riverside road and the long stair.
  for (let x = LO; x <= HI; x++) if (b.ground(x, 29) === 1 && !used.has(columnIndex(x, 29))) b.path(x, 29);
  // Hotpot and skewer stalls along the riverside under the halls.
  for (let x = H0 + 1; x <= H1; x += 3) b.put('stall', x, 29);
  for (let z = FACE; z <= 28; z++) {
    take(STAIR, z);
    if (b.ground(STAIR, z - 1) === b.ground(STAIR, z) + 1) b.put('stairs', STAIR, z, { rot: 0 });
    else b.path(STAIR, z);
  }

  // The bridge: a road at the clifftop flying across the river on tall piers.
  for (let z = FACE + 1; z <= RIVER1 + 1; z++) {
    for (const x of [36, 37]) {
      b.block('arch', x, TOP, z);
      take(x, z);
    }
  }
  b.path(36, FACE - 3, 37, RIVER1 + 1);
  each(36, FACE - 3, 37, FACE, take);

  // The light railway: on a viaduct from the far bank, across the river and straight through the middle of a
  // tall block of flats on the near bank (along its west side, so the cut shows), then into the cliff.
  const RAIL = 10, RX0 = 7, RX1 = 7;
  each(RX0, 24, RX1 + 4, 27, (x, z) => {
    take(x, z);
    const through = x >= RX0 && x <= RX1;
    walls(b, x, z, 1, through ? RAIL : 24, MANOR, 4);
    if (through) {
      b.block('arch', x, RAIL, z);
      walls(b, x, z, RAIL + 1, 24, MANOR, 4);
    }
  });
  for (let z = FACE + 1; z <= HI; z++) {
    if (z >= 24 && z <= 27) continue;
    for (let x = RX0; x <= RX1; x++) {
      b.block('arch', x, RAIL, z);
      take(x, z);
    }
  }

  // Towers on the heights, lit floor over floor.
  const towers: [x: number, z: number, floors: number][] = [[9, 8, 18], [16, 7, 24], [22, 9, 28], [28, 7, 22], [33, 10, 26], [39, 8, 16], [12, 13, 12]];
  for (const [x, z, floors] of towers) {
    each(x, z, x + 1, z + 1, (px, pz) => {
      if (used.has(columnIndex(px, pz))) return;
      take(px, pz);
      walls(b, px, pz, b.ground(px, pz), b.ground(px, pz) + floors, MANOR, [4, 1, 3, 5][(x + z) % 4]!);
    });
  }
  // Lanes and little houses between, trees on the slopes.
  each(LO, LO, HI, FACE, (x, z) => {
    if (used.has(columnIndex(x, z)) || b.ground(x, z) === 0 || b.onTerrain(x, z) !== b.ground(x, z)) return;
    if (z === FACE - 4 || x % 6 === 0) b.path(x, z);
    else if (roll() < 0.45) walls(b, x, z, b.ground(x, z), b.ground(x, z) + 1 + Math.floor(roll() * 3), 0, Math.floor(roll() * 8));
    else if (roll() < 0.3) b.put('tree', x, z);
  });
  // The foot of the cliff west of the halls: trees.
  each(LO, FACE + 1, H0 - 1, 28, (x, z) => {
    if (!used.has(columnIndex(x, z)) && b.ground(x, z) === 1 && b.onTerrain(x, z) === 1 && roll() < 0.5) b.put('tree', x, z);
  });
  // The far bank: a promenade under trees, a few houses, a quay for the river boats.
  each(LO, RIVER1 + 1, HI, HI, (x, z) => {
    if (used.has(columnIndex(x, z)) || b.ground(x, z) === 0 || b.onTerrain(x, z) !== b.ground(x, z)) return;
    const bySea = [[0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1]].some(([dx, dz]) => b.ground(x + dx!, z + dz!) === 0 && z + dz! > RIVER1);
    if (z === RIVER1 + 1 || bySea) b.path(x, z);
    else if (roll() < 0.25) walls(b, x, z, 1, 2 + Math.floor(roll() * 2), 0, Math.floor(roll() * 8));
    else if (roll() < 0.4) b.put('tree', x, z);
  });
  for (let x = 16; x <= 21; x++) b.block('dock', x, 0, RIVER0);
  for (let x = 24; x <= 30; x++) b.block('dock', x, 0, RIVER1);
  return { b, camera: { yaw: -35, pitch: 20, zoom: 1.12, target: [C, 13, 24] }, time: 'dusk' };
}

export const CN_CLASSIC: readonly Recipe[] = [
  { id: 'potala', title: 'Potala', make: potala },
  { id: 'forbidden-city', title: 'Forbidden City', make: forbiddenCity },
  { id: 'hongyadong', title: 'Chongqing', make: hongyadong },
];
