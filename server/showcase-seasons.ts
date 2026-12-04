// Showcase towns for Global Village: places that belong to a season or a coast (see server/showcase.ts). Owner: Forum.

import { columnIndex } from '@/core/grid';
import { hash, rand } from '@/core/rand';
import type { Rot } from '@/core/world';
import type { TownBuilder } from '@/scenario/builder';
import { C, attempt, dice, dist, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** A house of a chosen style (1 Harbour: blue roof, 2 Thatch, 3 Tudor, 4 Manor: slate, 5 Farm, 6 Villa), `floors` storeys on one column. */
function styled(b: TownBuilder, x: number, z: number, style: number, color: number, floors = 1): void {
  for (let f = 0; f < floors; f++) {
    const y = b.onTerrain(x, z);
    b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: f > 0 ? b.cell(x, y - 1, z) : null, style });
  }
}

const RED = 0, BLUE = 1;
/** Waits for the roof wanted, of a pavilion or a tower (0 red, 1 blue, 2 orange, 3 green, 4 violet): see `tiles` in server/showcase-stone.ts. */
function tiles(b: TownBuilder, ...want: number[]): void {
  const next = (): number => Math.floor(rand(hash(b.world.seed, 'structure', b.world.nextSeq), 'roof') * 5);
  while (!want.includes(next())) b.block('marble', 24, 31, 24).erase(24, 31, 24);
}

const DIRS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** A crescent of caldera cliff round a bay: white houses and blue domes down its ledges, a zigzag stair to the port, a burnt islet in the middle. */
function santorini(): Made {
  const BX = 24, BZ = 31; // the middle of the bay
  const angle = (x: number, z: number): number => Math.atan2(z - BZ, x - BX);
  /** How far a column is outside the bay (negative in it), and how far inside the island's outer shore. */
  const fromBay = (x: number, z: number): number => dist(x, z, BX, BZ) - 12.6 - 0.7 * Math.sin(3 * angle(x, z) + 1.2) - 0.4 * Math.sin(5 * angle(x, z));
  const fromSea = (x: number, z: number): number => Math.max((1 - Math.hypot((x - 23.5) / 18.4, (z - 20.5) / 14.6)) * 15, 3.4 - dist(x, z, 9.5, 29.5));
  // The way up, cut by hand: [column, its height, the way a stair on it climbs (-1: a landing)]. Three flights
  // zigzag from the quay (1) to the lowest ledge (6), then one flight straight up through the town to the crest.
  const way: readonly (readonly [number, number, number, number])[] = [
    [27, 21, 1, 1], [28, 21, 2, -1], [28, 20, 2, -1], [27, 20, 2, -1], [26, 20, 2, 3], [25, 20, 3, -1], [24, 20, 3, 3], [23, 20, 4, -1],
    [23, 19, 4, -1], [24, 19, 4, -1], [25, 19, 4, 1], [26, 19, 5, -1], [27, 19, 5, 1], [28, 19, 6, -1],
    [28, 18, 6, 0], [28, 17, 7, 0], [28, 16, 8, 0], [28, 15, 9, 0], [28, 14, 10, -1],
  ];
  const cut = new Map<number, number>();
  const set = (x: number, z: number, h: number): void => void cut.set(columnIndex(x, z), h);
  // The quay at the foot, and a yard behind it for the boathouses.
  each(23, 21, 31, 21, (x, z) => set(x, z, 1));
  each(22, 22, 30, 22, (x, z) => set(x, z, 1));
  each(29, 20, 31, 20, (x, z) => set(x, z, 1));
  each(29, 19, 30, 19, (x, z) => set(x, z, 6));
  for (const [x, z, h] of way) set(x, z, h);
  // Level ground for two of the three domed churches (the third's ledge is level as it is).
  each(29, 13, 32, 14, (x, z) => set(x, z, 10));
  each(19, 16, 20, 17, (x, z) => set(x, z, 8));
  const b = island('santorini', 4902, (x, z) => {
    const own = cut.get(columnIndex(x, z));
    if (own !== undefined) return own;
    // The burnt islets: bare crags, no two columns alike.
    const di = dist(x, z, 24.5, 30.5) + 0.5 * Math.sin(x * 1.7 + z);
    if (di < 2.8) return di < 1 ? 6 : di < 1.9 ? 4 + ((x * 7 + z * 3) % 2) : 1 + ((x + z) % 2) * 2;
    if (dist(x, z, 18.5, 33) < 1.5) return 2 + ((x + z) % 2);
    const s = fromBay(x, z), o = fromSea(x, z);
    if (s < 0 || o <= 0) return 0;
    return Math.max(1, Math.min(10, 6 + Math.floor(s), Math.round(0.6 + o * 1.3)));
  });
  const roll = dice(4902);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const free = (x: number, z: number): boolean => b.ground(x, z) > 0 && !used.has(columnIndex(x, z));
  const lane = (x: number, z: number): void => {
    b.path(x, z);
    take(x, z);
  };
  for (const [x, z, h, rot] of way) {
    if (rot < 0) b.path(x, z);
    else b.block('stairs', x, h, z, { rot: rot as Rot });
    take(x, z);
  }
  // The port: a quay, three boathouses, a pier.
  each(22, 21, 31, 22, (x, z) => void (free(x, z) && b.ground(x, z) === 1 && lane(x, z)));
  for (const x of [29, 30, 31]) {
    styled(b, x, 20, 1, x === 30 ? 6 : 5);
    take(x, 20);
  }
  for (let z = 23; z <= 27; z++) b.block('dock', 25, 0, z);
  // The churches: a blue dome on four pillars, a white nave and a bell tower beside it.
  const dome = (x: number, z: number): void => {
    each(x, z, x + 1, z + 1, (px, pz) => {
      b.stack('pillar', px, pz, { floors: 2 });
      take(px, pz);
    });
    tiles(b, BLUE);
    each(x, z, x + 1, z + 1, (px, pz) => b.put('marble', px, pz, { color: 0 }));
  };
  dome(29, 13);
  styled(b, 31, 13, 1, 5);
  styled(b, 31, 14, 1, 5);
  tiles(b, BLUE);
  b.tower(32, 14, { floors: 3, color: 5 });
  for (const [x, z] of [[31, 13], [31, 14], [32, 14], [32, 13]] as const) take(x, z);
  dome(19, 16);
  dome(12, 19);
  tiles(b, BLUE);
  b.tower(14, 19, { floors: 3, color: 5 });
  take(14, 19);
  // Windmills on the western point, a light on the eastern one.
  const west: [number, number][] = [];
  each(LO, 24, 12, HI, (x, z) => void (b.ground(x, z) >= 3 && west.push([x, z])));
  west.sort((p, q) => b.ground(q[0], q[1]) - b.ground(p[0], p[1]) || p[0] - q[0]);
  const mills: [number, number][] = [];
  for (const [x, z] of west) {
    if (mills.length < 3 && mills.every(([mx, mz]) => Math.abs(mx - x) + Math.abs(mz - z) >= 3)) {
      b.stack('windmill', x, z, { floors: 2 });
      mills.push([x, z]);
      take(x, z);
    }
  }
  let tip: [number, number] | null = null;
  each(30, 24, HI, HI, (x, z) => {
    if (b.ground(x, z) >= 2 && (!tip || z > tip[1])) tip = [x, z];
  });
  if (!tip) throw new Error('santorini: no eastern point');
  const [lx, lz] = tip as [number, number];
  b.stack('lighthouse', lx, lz, { floors: 4 });
  take(lx, lz);
  // The town: white cubes on every ledge, thickest above the port and thinning toward the horns.
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    const s = fromBay(x, z);
    if (h < 3 || !free(x, z) || s < 0 || s >= 5.6 || dist(x, z, BX, BZ) < 9) return;
    const off = Math.abs(angle(x, z) + Math.PI / 2);
    const share = off < 0.95 ? 0.72 : x < 15 ? 0.6 : 0.4;
    const r = roll();
    if (r < share) {
      const c = roll();
      styled(b, x, z, 1, c < 0.88 ? 5 : c < 0.95 ? 6 : 0, roll() < 0.16 ? 2 : 1);
    } else if (r < share + 0.1) {
      // A flat white roof among the blue ones.
      b.put('marble', x, z, { color: (x + z) % 2 === 0 ? 0 : 5 });
    } else if (off < 0.95 || s < 3) {
      b.path(x, z);
    }
    take(x, z);
  });
  // A few low trees on the back slope.
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h < 1 || h > 3 || !free(x, z) || fromBay(x, z) < 3) return;
    if (DIRS.every(([dx, dz]) => b.ground(x + dx, z + dz) > 0) && roll() < 0.12) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 20, pitch: 30, zoom: 1.5, target: [C, 4, 21.5] } };
}

/** A mountain village deep in winter: a church and steep roofs by a frozen lake, pine woods, a stair up the peak to a lookout cottage. */
function snowVillage(): Made {
  const PX = 11, PZ = 13; // the lookout peak
  // The stair down the peak's south-east spur: [column, its height, the way it climbs].
  const flight: readonly (readonly [number, number, number, Rot])[] = [[15, 13, 9, 3], [15, 14, 8, 0], [16, 14, 7, 3], [16, 15, 6, 0], [17, 15, 5, 3], [17, 16, 4, 0], [18, 16, 3, 3], [18, 17, 2, 0]];
  const cut = new Map<number, number>();
  for (const [x, z, h] of flight) cut.set(columnIndex(x, z), h);
  for (let x = PX - 1; x <= 14; x++) cut.set(columnIndex(x, PZ), 10);
  // The lake fills the front of the valley, shut in by a strip of shore; an islet in the middle carries the road across.
  const islet = (x: number, z: number): boolean => Math.hypot(x - 24.5, z - 31.5) < 2.1;
  const lake = (x: number, z: number): boolean => !islet(x, z) && Math.hypot((x - 24.5) / 11.6, (z - 32) / 5.4) < 1 + 0.06 * Math.sin(x * 0.9);
  const b = island('snow-village', 4903, (x, z) => {
    const own = cut.get(columnIndex(x, z));
    if (own !== undefined) return own;
    const d = dist(x, z);
    if (d > 19.3) return 0;
    if (lake(x, z)) return 0;
    const rough = 0.6 * Math.sin(x * 1.3 + z * 0.4) * Math.cos(z * 1.1 - x * 0.3);
    const peaks = Math.max(10.9 - 0.95 * dist(x, z, PX, PZ), 10.6 - 1.0 * dist(x, z, 36, 12), 10 - 1.05 * dist(x, z, 24, 6), 8 - 1.1 * dist(x, z, 40, 24), 7 - 1.1 * dist(x, z, 7, 27), 8 - 1.2 * dist(x, z, 30, 8), 8.4 - 1.2 * dist(x, z, 17, 7), 5.6 - 1.3 * dist(x, z, 14, 38), 5.6 - 1.3 * dist(x, z, 35, 38));
    const floor = z < 22 ? 2 : 1;
    return Math.max(1, Math.min(10, Math.round(Math.max(floor, peaks + rough)), Math.round((19.3 - d) * 3.5 + 1)));
  });
  const roll = dice(4903);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const free = (x: number, z: number): boolean => b.ground(x, z) > 0 && !used.has(columnIndex(x, z)) && b.onTerrain(x, z) === b.ground(x, z);
  const lanes = new Set<number>();
  const lane = (x: number, z: number): void => {
    if (!free(x, z)) return;
    b.path(x, z);
    take(x, z);
    lanes.add(columnIndex(x, z));
  };
  // The lookout: a lone cottage on the summit, the path along the crest, the stair down the spur.
  styled(b, PX, PZ, 3, 0);
  take(PX, PZ);
  for (let x = PX + 1; x <= 14; x++) lane(x, PZ);
  for (const [x, z, , rot] of flight) {
    b.block('stairs', x, b.ground(x, z), z, { rot });
    take(x, z);
  }
  // The church on the square: a white nave, a steeple at its west end.
  tiles(b, RED);
  b.tower(23, 21, { floors: 5, color: 5 });
  for (const x of [24, 25, 26]) styled(b, x, 21, 4, 5, 2);
  for (let x = 23; x <= 26; x++) take(x, 21);
  each(22, 22, 27, 24, (x, z) => {
    b.plaza(x, z);
    take(x, z);
  });
  // The road from the square to the south shore: a bridge to the islet, another on from it, a pier at the end.
  for (const x of [24, 25]) {
    for (let z = 25; z <= HI + 3; z++) {
      if (b.ground(x, z) > 0) lane(x, z);
      else if (lake(x, z)) b.block('arch', x, 0, z);
      else if (x === 24) b.block('dock', x, 0, z);
    }
  }
  styled(b, 26, 31, 3, 2);
  take(26, 31);
  // The streets: the high street through the square, a back lane behind the church, and the way to the foot of the stair.
  for (let x = 15; x <= 35; x++) lane(x, 23);
  for (let x = 18; x <= 31; x++) lane(x, 19);
  for (let z = 19; z <= 26; z++) {
    lane(18, z);
    lane(31, z);
  }
  lane(18, 18);
  for (let x = 20; x <= 29; x++) lane(x, 26);
  for (let x = 20; x <= 28; x++) lane(x, 16);
  for (let z = 16; z <= 18; z++) lane(24, z);
  for (let x = 18; x <= 31; x++) lane(x, 39);
  // The houses: two storeys under steep roofs along every street, warm walls, no two neighbours alike.
  const WARM = [0, 2, 6, 4];
  each(LO, 14, HI, HI, (x, z) => {
    if (!free(x, z) || b.ground(x, z) > 3 || !DIRS.some(([dx, dz]) => lanes.has(columnIndex(x + dx, z + dz)))) return;
    if (DIRS.some(([dx, dz]) => b.ground(x + dx, z + dz) === 0) || roll() > 0.8) return;
    styled(b, x, z, roll() < 0.5 ? 3 : 4, WARM[(x + 2 * z) % 4]!, roll() < 0.75 ? 2 : 1);
    take(x, z);
  });
  // Pines on the heights (none within three squares of the cottage, which wants to stand alone), bare woods lower down.
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (!free(x, z) || Math.abs(x - PX) + Math.abs(z - PZ) <= 3) return;
    if (flight.some(([sx, sz]) => Math.abs(sx - x) <= 1 && Math.abs(sz - z) <= 1)) return;
    // No tree on the beach: by the sea it would be a palm.
    if (h === 1 && DIRS.some(([dx, dz]) => b.ground(x + dx, z + dz) === 0 && !lake(x + dx, z + dz))) return;
    if (roll() < (h >= 4 ? 0.66 : 0.1)) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 20, pitch: 33, zoom: 1.46, target: [C, 4, C + 1] }, season: 'winter', weather: 'snow' };
}

/** A temple up a mountain in autumn: halls and a pagoda on three terraces joined by one long stair, maples on every ledge. */
function autumnTemple(): Made {
  const AX = 23; // the stair's middle column
  const riverAt = (x: number): number => 36 + Math.round(Math.sin(x / 5 + 1) * 1.1);
  /** The temple's own ground: the three courts and the two flights between them. */
  const court = (x: number, z: number): number | null => {
    const ax = Math.abs(x - AX);
    if (ax <= 1 && z >= 17 && z <= 20) return 25 - z;
    if (ax <= 1 && z >= 27 && z <= 29) return 31 - z;
    if (ax <= 5 && z >= 8 && z <= 16) return 9;
    if (ax <= 7 && z >= 21 && z <= 26) return 5;
    if (ax <= 8 && z >= 30 && z <= 33) return 2;
    if (x >= 33 && x <= 35 && z >= 12 && z <= 14) return 6; // the east shrine
    if (x >= 9 && x <= 12 && z >= 12 && z <= 15) return 5; // the west pavilion
    return null;
  };
  /** The level one stands on. */
  const surface = (x: number, z: number): number => {
    const d = Math.cbrt(Math.abs(x - C) ** 3 + Math.abs(z - C) ** 3) + Math.sin(Math.atan2(z - C, x - C) * 3 + 2) * 0.6;
    if (d > 18.9) return 0;
    const r = riverAt(x);
    if (z === r || z === r + 1) return 0;
    const low = d > 17.6 ? 1 : 2; // a beach all round, the banks above it
    if (z > r + 1) return low;
    const own = court(x, z);
    if (own !== null) return own;
    const e = 10.4 - Math.hypot((x - AX) * 0.42, (z - 12) * (z > 12 ? 0.5 : 1.25)) + 0.5 * Math.sin(x * 0.9 + z * 0.5) * Math.cos(z * 0.8 - x * 0.3);
    return Math.max(low, Math.min(10, Math.round(Math.min(e, (18.9 - d) * 2.4 + 1))));
  };
  const pinewood = (x: number, z: number): boolean => Math.sin(x * 0.55 + 1) * Math.cos(z * 0.6 + x * 0.2) > 0.45;
  // Maples will not root above the third level (a tree there is a pine), so the high ledges are paved: the
  // ground a block lower and a slab of stone on it, level with the rest, and the maples planted on the stone.
  const slab = (x: number, z: number): boolean => surface(x, z) >= 4 && court(x, z) === null && !pinewood(x, z);
  const b = island('autumn-temple', 4905, (x, z) => surface(x, z) - (slab(x, z) ? 1 : 0));
  const roll = dice(4905);
  const used = new Set<number>();
  const take = (x: number, z: number): void => void used.add(columnIndex(x, z));
  const free = (x: number, z: number): boolean => b.ground(x, z) > 0 && !used.has(columnIndex(x, z));
  const WHITE = 5, SLATE = 4;
  /** One storey of a hall, at level `y`: white walls, and slate wherever it is wider than the storey above. */
  const storey = (x0: number, z0: number, x1: number, z1: number, y: number, color = WHITE): void =>
    each(x0, z0, x1, z1, (x, z) => {
      b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: null, style: SLATE });
      take(x, z);
    });
  /** A lantern: a stone post on the paving. */
  const lantern = (x: number, z: number): void => {
    b.stack('marble', x, z, { floors: 3, color: 0 });
    take(x, z);
  };
  // The stair, top to bottom, and the road on from its foot: over the river and down to the pier.
  for (const [z0, z1] of [[17, 20], [27, 29]] as const) {
    each(AX - 1, z0, AX + 1, z1, (x, z) => {
      b.block('stairs', x, b.ground(x, z), z, { rot: 0 });
      take(x, z);
    });
  }
  for (let x = AX - 1; x <= AX + 1; x++) {
    for (let z = 30; z <= HI + 4; z++) {
      const h = surface(x, z);
      if (h === 2) b.path(x, z);
      else if (h === 1) b.block('stairs', x, 1, z, { rot: 0 });
      else if (z <= riverAt(x) + 1) b.block('arch', x, 1, z);
      else if (x === AX) attempt(() => b.block('dock', x, 0, z));
      take(x, z);
    }
  }
  // The summit: a pagoda of five roofs, each storey a wide room and a narrow neck above it, so every room has eaves.
  let y = 9;
  for (const [wide, neck] of [[2, 1], [2, 1], [1, 0], [1, 0]] as const) {
    storey(AX - wide, 12 - wide, AX + wide, 12 + wide, y);
    storey(AX - neck, 12 - neck, AX + neck, 12 + neck, y + 1);
    y += 2;
  }
  storey(AX - 1, 11, AX + 1, 13, y);
  lantern(AX - 2, 16);
  lantern(AX + 2, 16);
  each(AX - 5, 8, AX + 5, 16, (x, z) => {
    if (!free(x, z)) return;
    b.plaza(x, z);
    take(x, z);
  });
  // The middle court: a hall of two roofs either side of the stair's line, a pavilion in each front corner.
  for (const x0 of [AX - 7, AX + 3]) {
    storey(x0, 21, x0 + 4, 23, 5);
    storey(x0 + 1, 22, x0 + 3, 22, 6);
    storey(x0, 21, x0 + 4, 23, 7);
  }
  for (const x0 of [AX - 7, AX + 6]) {
    each(x0, 25, x0 + 1, 26, (x, z) => {
      b.stack('pillar', x, z, { floors: 2 });
      take(x, z);
    });
    tiles(b, BLUE, 3);
    each(x0, 25, x0 + 1, 26, (x, z) => b.put('marble', x, z, { color: 0 }));
  }
  lantern(AX - 2, 26);
  lantern(AX + 2, 26);
  each(AX - 7, 21, AX + 7, 26, (x, z) => {
    if (!free(x, z)) return;
    b.plaza(x, z);
    take(x, z);
  });
  // Out on the mountain's shoulders: a small pagoda to the east, a pavilion to the west.
  storey(33, 12, 35, 14, 6);
  storey(34, 13, 34, 13, 7);
  storey(33, 12, 35, 14, 8);
  storey(34, 13, 34, 13, 9);
  storey(33, 12, 35, 14, 10);
  each(10, 13, 11, 14, (x, z) => {
    b.stack('pillar', x, z, { floors: 2 });
    take(x, z);
  });
  tiles(b, BLUE, 3);
  each(10, 13, 11, 14, (x, z) => b.put('marble', x, z, { color: 0 }));
  each(9, 12, 12, 15, (x, z) => {
    if (!free(x, z)) return;
    b.plaza(x, z);
    take(x, z);
  });
  // The mill on the river.
  storey(30, 36, 31, 36, 2, 6);
  // The lower court: the gate on the stair's line (stone piers, an arch, a roofed room over it), a tea house either side.
  for (const x of [AX - 2, AX + 2]) {
    b.stack('marble', x, 33, { floors: 3, color: 0 });
    take(x, 33);
  }
  for (let x = AX - 1; x <= AX + 1; x++) b.block('arch', x, 4, 33);
  storey(AX - 2, 33, AX + 2, 33, 5);
  for (const x0 of [AX - 7, AX + 5]) storey(x0, 31, x0 + 2, 32, 2);
  // The village on the far bank: a lane along the river, a row of houses behind it.
  each(LO, 36, HI, HI, (x, z) => {
    if (!free(x, z) || surface(x, z) !== 2) return;
    const row = z - riverAt(x);
    if (row === 2) {
      b.path(x, z);
      take(x, z);
    } else if (row === 3 && x % 4 !== 0) {
      storey(x, z, x, z, 2, x % 2 === 0 ? WHITE : 6);
      if (roll() < 0.3) storey(x, z, x, z, 3, x % 2 === 0 ? WHITE : 6);
    }
  });
  // Maples on every ledge (on the stone above the third level), pines in their own woods, willows by the river.
  each(LO, LO, HI, HI, (x, z) => {
    if (!free(x, z) || surface(x, z) === 1) return;
    if (slab(x, z)) {
      b.put('marble', x, z, { color: 0 });
      if (roll() < 0.8) b.put('tree', x, z);
    } else if (roll() < (surface(x, z) >= 4 ? 0.7 : 0.6)) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 20, pitch: 30, zoom: 1.34, target: [C, 6.5, C - 1] }, season: 'autumn' };
}

export const SEASONS: readonly Recipe[] = [
  { id: 'santorini', title: 'Santorini', make: santorini },
  { id: 'snow-village', title: 'Snow village', make: snowVillage },
  { id: 'autumn-temple', title: 'Autumn temple', make: autumnTemple },
];
