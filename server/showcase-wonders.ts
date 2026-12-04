// Showcase towns for Global Village: wonders of the world, rebuilt (see server/showcase.ts). Owner: Forum.

import type { TownBuilder } from '@/scenario/builder';
import { attempt, dice, dist, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** A house of a chosen style (1 to 6: 2 is thatch, 3 red tiles, 4 slate), `floors` storeys on one column. */
function styled(b: TownBuilder, x: number, z: number, style: number, color: number, floors = 1): void {
  for (let f = 0; f < floors; f++) {
    const y = b.onTerrain(x, z);
    b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: f > 0 ? b.cell(x, y - 1, z) : null, style });
  }
}

const DIRS: readonly (readonly [number, number, 'N' | 'E' | 'S' | 'W'])[] = [[0, -1, 'N'], [1, 0, 'E'], [0, 1, 'S'], [-1, 0, 'W']];
/** Is the ground bare: nothing built on the column and no floor laid? */
const bare = (b: TownBuilder, x: number, z: number): boolean => b.onTerrain(x, z) === b.ground(x, z) && !b.world.floors.has(b.cell(x, b.ground(x, z), z));
/** Plain stone: two shades turn about column by column, so the blocks stay blocks (one shade would merge into a keep). */
const shade = (x: number, z: number): number => ((x + z) % 2 === 0 ? 6 : 7);

/** Mont-Saint-Michel: a rock in a tidal bay, a walled village wound round its foot, the abbey and its spire on the summit. */
function tidalAbbey(): Made {
  const MX = 23.5, MZ = 20.5;
  // The rock: ten contours, each a circle smaller than the last and a little further north, so the south
  // face is the gentler one (the village) and the north a cliff (the wood).
  const radii = [9.6, 8.6, 7.6, 6.6, 5.7, 5.2, 4.4, 4.0, 3.3, 3.0];
  const rock = (x: number, z: number): number => {
    let h = 0;
    for (let l = 1; l <= 10; l++) if (Math.hypot((x - MX) / 1.1, z - (MZ - (2 * (l - 1)) / 9)) <= radii[l - 1]!) h = l;
    return h;
  };
  // The great stair, straight up the south face from the gate to the abbey's terrace.
  const onStair = (x: number, z: number): boolean => (x === 23 || x === 24) && z >= 21 && z <= 29;
  const mainland = (x: number, z: number): boolean => z >= 38 + Math.round(Math.sin(x / 3.3)) && dist(x, z) <= 19.2;
  const causeway = (x: number, z: number): boolean => (x === 23 || x === 24) && z >= 30 && z <= 38;
  // The sands: long bars two columns wide between tide channels, every column of them beside the water.
  const bar = (x: number, z: number): boolean => {
    if (dist(x, z) > 18.8) return false;
    if (Math.hypot((x - MX) / 1.1, z - MZ) <= 10.7) return true; // the strand round the rock's foot
    const u = z + 2.6 * Math.sin(x / 4.6 + 0.6) + 1.1 * Math.sin(x / 2.1);
    return ((u % 5.4) + 5.4) % 5.4 < 2 && Math.sin(x * 0.5 + z * 0.23) > -0.8;
  };
  const b = island('tidal-abbey', 4706, (x, z) => {
    if (onStair(x, z)) return 30 - z;
    const h = rock(x, z);
    if (h > 0) return h;
    if (causeway(x, z)) return z === 34 || z === 35 ? 0 : 1;
    if ((x === 22 || x === 25) && z >= 33 && z <= 36) return 0; // the channel under the bridge
    return mainland(x, z) || bar(x, z) ? 1 : 0;
  });
  const roll = dice(4706);
  const angle = (x: number, z: number): number => Math.atan2(z - MZ, x - MX); // 0 east, a quarter turn south
  const walled = (x: number, z: number): boolean => angle(x, z) > -0.7 && angle(x, z) < 2.9;
  // The causeway, its bridge over the channel, and the gate.
  for (let z = 30; z <= 38; z++) {
    for (const x of [23, 24]) {
      if (z === 34 || z === 35) b.block('arch', x, 0, z);
      else b.path(x, z);
    }
  }
  // The ramparts round the foot, east and south; a turret every few columns.
  const WALL = 6;
  const ring: [number, number][] = [];
  each(LO, LO, HI, HI, (x, z) => {
    if (rock(x, z) === 1 && !onStair(x, z) && !causeway(x, z) && walled(x, z)) ring.push([x, z]);
  });
  ring.sort((p, q) => angle(p[0], p[1]) - angle(q[0], q[1]));
  ring.forEach(([x, z], n) => {
    if (n % 6 === 2 && Math.abs(x - MX) > 2) b.tower(x, z, { floors: 4, color: 5 });
    else b.stack('marble', x, z, { floors: 2, color: WALL });
  });
  for (const x of [23, 24]) b.block('arch', x, 2, 30);
  for (let z = 29; z >= 21; z--) for (const x of [23, 24]) b.put('stairs', x, z);
  // The abbey's terrace: the summit squared off with great walls of stone, tallest on the north; a second tier on it.
  const PX0 = 19, PX1 = 28, PZ0 = 14, PZ1 = 20;
  each(PX0, PZ0, PX1, PZ1, (x, z) => {
    const h = b.ground(x, z);
    if (h < 10 && h >= 4) b.stack('marble', x, z, { floors: 10 - h, color: WALL });
  });
  each(20, 15, 27, 18, (x, z) => void b.stack('marble', x, z, { floors: 2, color: WALL }));
  // The church: nave, crossing tower with its spire, choir; flying buttresses down both sides.
  const STONE = 5;
  each(20, 16, 27, 17, (x, z) => {
    if (x === 25 && z === 17) return;
    styled(b, x, z, 4, STONE, x >= 26 ? 2 : 3);
  });
  b.tower(25, 17, { floors: 10, color: STONE });
  for (const x of [20, 22, 24, 27]) b.block('arch', x, 13, 18).block('arch', x, 13, 15);
  // Buttresses against the terrace's south wall, either side of the stair.
  for (const x of [19, 21, 26, 28]) if (b.onTerrain(x, 21) <= 8) b.block('arch', x, 9, 21);
  each(PX0, PZ0, PX1, PZ1, (x, z) => void (b.onTerrain(x, z) === 10 && attempt(() => b.plaza(x, z))));
  b.put('fountain', 21, 19).put('stall', 26, 19).put('stall', 27, 20);
  // The village: the street behind the wall, then slate roofs stepping up to the abbey's lodgings.
  each(LO, LO, HI, HI, (x, z) => {
    const h = rock(x, z);
    if (h < 2 || onStair(x, z) || !bare(b, x, z)) return;
    const a = angle(x, z);
    const town = a > -0.45 && a < 2.6;
    if (!town) {
      // The north face: the wood.
      if (roll() < 0.75) b.put('tree', x, z);
    } else if (h === 2) {
      b.path(x, z);
    } else if (h <= 4) {
      if (roll() < 0.92) styled(b, x, z, roll() < 0.8 ? 4 : 3, [5, 6, 0][(x + 2 * z) % 3]!, h === 3 && roll() < 0.5 ? 2 : 1);
    } else if (h <= 8 && roll() < 0.8) {
      styled(b, x, z, 4, [5, 6][(x + z) % 2]!, 2 + (roll() < 0.4 ? 1 : 0));
    } else if (roll() < 0.4) {
      b.put('tree', x, z);
    }
  });
  // The shore: a mill in its wheat, a few farms, trees.
  b.stack('windmill', 14, 40, { floors: 2 });
  each(LO, 36, HI, HI, (x, z) => {
    if (!mainland(x, z) || !bare(b, x, z)) return;
    if (dist(x, z, 14, 40) < 3.2) b.garden(x, z);
    else if (x >= 27 && x <= 33 && roll() < 0.4) styled(b, x, z, 3, [5, 6, 0][(x + 2 * z) % 3]!);
    else if (roll() < 0.3) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 8, pitch: 24, zoom: 1.42, target: [MX, 9, 24.5] } };
}

/** Machu Picchu: stone rooms and terraces on a saddle, sheer drops either side, the sugar-loaf peak behind. */
function machuPicchu(): Made {
  // A sugar loaf: rounded shoulders at the top, sheer below (and sheerest on its south face). `steps` are the
  // distances from the middle at which it has dropped one level, two levels, and so on.
  const loaf = (x: number, z: number, px: number, pz: number, top: number, steps: readonly number[]): number => {
    const d = Math.hypot(x - px, (z - pz) * (z > pz ? 1.25 : 0.9));
    const k = steps.findIndex((s) => d <= s);
    return k < 0 ? 0 : top - k;
  };
  const inCity = (x: number, z: number): boolean => x >= 15 && x <= 29 && z >= 15 && z <= 31;
  const heightOf = (x: number, z: number): number => {
    let h = 0;
    if (inCity(x, z)) {
      // The plaza low in the middle; the temple quarter high on the west, the houses on the east.
      h = x >= 21 && x <= 25 ? (z <= 19 ? 4 : 3) : x <= 19 ? 5 : 4;
      // The hill of the sun stone.
      if (Math.abs(x - 17) <= 1 && Math.abs(z - 17) <= 1) h = x === 17 && z === 17 ? 7 : 6;
    } else if (z >= 15 && z <= 31 && x > 29) {
      // The east side: terraces, then the drop.
      const k = x - 29, w = 1 + (Math.sin(z / 4.4 + 1) > 0 ? 1 : 0);
      h = k <= w ? 3 : k <= w + 2 ? 2 : k <= w + 3 || (k <= w + 4 && Math.sin(z * 1.3) > -0.3) ? 1 : 0;
    } else if (z >= 15 && z <= 31 && x < 15) {
      // The west side: sheer, with a ledge of forest here and there.
      h = x === 14 ? (Math.sin(z / 2.3) > 0.2 ? 2 : 1) : x === 13 && Math.sin(z / 1.7 + 2) > -0.2 ? 1 : 0;
    } else if (z > 31) {
      // The south: an apron of terraces fanning down toward the viewer.
      const rho = Math.hypot((x - 22.5) / 1.15, z - 31);
      h = rho <= 2.4 ? 3 : rho <= 4.6 ? 2 : rho <= 7.2 ? 1 : 0;
    } else if (z >= 13 && x >= 21 && x <= 26) {
      h = 4; // the neck between the town and the peak
    }
    return Math.max(h, loaf(x, z, 23.5, 9.5, 10, [1, 1.9, 2.6, 3.2, 3.5, 3.8, 4.0, 4.2]), loaf(x, z, 16.5, 11, 8, [0.8, 1.5, 2.1, 2.4, 2.7, 3]));
  };
  const b = island('machu-picchu', 4707, heightOf);
  const roll = dice(4707);
  /** A roofless room: stone walls round a rectangle, a doorway left in the middle of its south side. */
  const room = (x0: number, z0: number, x1: number, z1: number): void => {
    const door = Math.floor((x0 + x1) / 2);
    const side = (x: number, z: number, s: 'N' | 'E' | 'S' | 'W'): void => void (!b.world.edges.has(b.edgeAt(x, z, s)) && b.wallEdge(x, z, s));
    for (let x = x0; x <= x1; x++) {
      side(x, z0, 'N');
      if (x !== door) side(x, z1, 'S');
    }
    for (let z = z0; z <= z1; z++) {
      side(x0, z, 'W');
      side(x1, z, 'E');
    }
  };
  // The way up the terraces from the landing, and the steps from the plaza to either quarter.
  b.put('stairs', 23, 36).path(23, 35).put('stairs', 23, 34).path(23, 32, 23, 33).path(23, 37, 23, 38);
  for (let z = 39; z <= 41; z++) b.block('dock', 23, 0, z);
  for (const z of [22, 28]) b.put('stairs', 21, z).put('stairs', 20, z);
  for (const z of [23, 26]) b.put('stairs', 25, z);
  b.put('stairs', 23, 20);
  b.put('stairs', 17, 19).put('stairs', 17, 18).put('marble', 17, 17, { color: 7 });
  // The west quarter (temples) and the east (houses): rows of rooms with lanes between.
  for (const z of [20, 23, 26, 29]) {
    room(15, z, 16, z + 1);
    room(18, z, 19, z + 1);
  }
  for (const z of [15, 18, 21, 24, 27, 30]) {
    if (z === 21) room(26, z, 29, z + 1);
    else {
      room(26, z, 27, z + 1);
      room(28, z, 29, z + 1);
    }
  }
  // A few roofs put back in thatch; the round tower of the sun; the temple of three windows; the lone tree on the plaza.
  for (const [x, z] of [[28, 15], [29, 15], [15, 29], [16, 29], [21, 32], [22, 32], [26, 30], [27, 30], [20, 16], [20, 17]] as const) styled(b, x, z, 2, 5);
  b.tower(19, 26, { floors: 2, color: 5 }).put('tree', 23, 24);
  for (const [x, z] of [[18, 23], [19, 23], [19, 24]] as const) b.put('marble', x, z, { color: shade(x, z) });
  // Stone walls along the lip of every terrace.
  each(LO, 14, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h < 2 || h > 4 || (inCity(x, z) && (x < 20 || x > 25)) || !bare(b, x, z)) return;
    for (const [dx, dz, s] of DIRS) if (b.ground(x + dx, z + dz) < h && !b.world.edges.has(b.edgeAt(x, z, s))) b.wallEdge(x, z, s);
  });
  // Cloud forest on the low ledges and up the flanks of the peaks.
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h === 0 || !bare(b, x, z)) return;
    const wild = z < 13 || h === 1 || (x < 15 && z <= 31);
    if (wild && h < 10 && roll() < (h >= 7 ? 0.3 : 0.7)) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 22, pitch: 22, zoom: 1.9, target: [23, 4.5, 22.5] } };
}

/** Angkor Wat: a square moat, a causeway, three tiers of galleries and five towers in a quincunx; jungle all round. */
function angkor(): Made {
  const X = 24, Z = 21; // the middle of the temple
  const sq = (x: number, z: number, cx = 24, cz = 24): number => Math.max(Math.abs(x - cx), Math.abs(z - cz));
  const EDGE = [9, 7, 5], TOPS = [1, 2, 4, 7];
  const tier = (x: number, z: number): number => EDGE.filter((r) => sq(x, z, X, Z) <= r).length;
  /** The tier a column is on the rim of (0: none). */
  const rim = (x: number, z: number): number => EDGE.indexOf(sq(x, z, X, Z)) + 1;
  const onWay = (x: number): boolean => x >= 23 && x <= 25;
  // The stair: the top of each row of it, by its distance south of the middle.
  const flight = new Map<number, number>([[10, 1], [8, 2], [7, 3], [6, 4], [5, 5], [4, 6]]);
  const pool = (x: number, z: number): boolean => z >= 32 && z <= 34 && ((x >= 16 && x <= 21) || (x >= 27 && x <= 32));
  const b = island('angkor', 4714, (x, z) => {
    const r = sq(x, z);
    if (r > 18) return 0;
    if (r >= 13 && r <= 16) return onWay(x) && z > 24 ? 1 : 0;
    if (pool(x, z)) return 0;
    if (onWay(x) && flight.has(z - Z)) return flight.get(z - Z)!;
    // A rim column is stone from the tier below up, so the tier's face is masonry.
    const k = tier(x, z);
    return TOPS[rim(x, z) === k && k > 0 ? k - 1 : k]!;
  });
  const roll = dice(4714);
  /** Stone on a column up to a level. */
  const upTo = (x: number, z: number, top: number): void => {
    for (let y = b.onTerrain(x, z); y < top; y++) b.block('marble', x, y, z, { color: shade(x, z) });
  };
  const stairway = (x: number, z: number): boolean => onWay(x) && z > Z;
  // The causeway and the stair.
  each(23, 32, 25, 42, (x, z) => b.plaza(x, z));
  for (const dz of flight.keys()) for (let x = 23; x <= 25; x++) b.put('stairs', x, Z + dz);
  // The faces of the three tiers.
  each(LO, LO, HI, HI, (x, z) => {
    const k = rim(x, z);
    if (k > 0 && !stairway(x, z)) upTo(x, z, TOPS[k]!);
  });
  // The towers: each a core with lower shoulders and corners, a finial on top.
  const spire = (x: number, z: number, core: number, finial = 1): void => {
    const base = TOPS[tier(x, z)]!;
    each(x - 1, z - 1, x + 1, z + 1, (tx, tz) => {
      if (tier(tx, tz) < tier(x, z) || stairway(tx, tz)) return;
      const m = Math.abs(tx - x) + Math.abs(tz - z);
      upTo(tx, tz, base + (m === 0 ? core : Math.round(core * (m === 1 ? 0.72 : 0.42))));
    });
    b.stack('pillar', x, z, { floors: finial });
  };
  // The middle one stands on a broader foot, open toward the head of the stair.
  each(X - 2, Z - 2, X + 2, Z + 2, (x, z) => {
    if (sq(x, z, X, Z) === 2 && !(z === Z + 2 && onWay(x))) upTo(x, z, TOPS[3]! + (Math.abs(x - X) === 2 && Math.abs(z - Z) === 2 ? 2 : 3));
  });
  spire(X, Z, 14, 2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      spire(X + sx * 4, Z + sz * 4, 9);
      spire(X + sx * 7, Z + sz * 7, 4);
      spire(X + sx * 9, Z + sz * 9, 4);
    }
  }
  // Posts either side of the stair where it passes each gallery.
  for (const dz of [9, 7, 5]) for (const x of [22, 26]) upTo(x, Z + dz, TOPS[rim(x, Z + dz)]! + 4);
  // The galleries: a stone roof on pillars along every rim.
  each(LO, LO, HI, HI, (x, z) => {
    const k = rim(x, z);
    if (k === 0 || stairway(x, z) || b.onTerrain(x, z) !== TOPS[k]) return;
    b.stack('pillar', x, z, { floors: 2 }).put('marble', x, z, { color: shade(x, z) });
  });
  // Paving on every tier.
  each(LO, LO, HI, HI, (x, z) => {
    if (tier(x, z) > 0 && bare(b, x, z)) b.plaza(x, z);
  });
  // The outer wall along the moat's inner bank, and the gate towers either side of the way.
  for (const x of [21, 22, 26, 27]) upTo(x, 36, x === 22 || x === 26 ? 5 : 3);
  for (const x of [22, 26]) b.put('pillar', x, 36);
  each(12, 12, 36, 36, (x, z) => {
    if (sq(x, z) !== 12 || !bare(b, x, z)) return;
    for (const [dx, dz, s] of DIRS) if (sq(x + dx, z + dz) === 13) b.wallEdge(x, z, s);
  });
  // A village of thatch on the outer bank, either side of the landing.
  for (const [x, z] of [[15, 42], [17, 41], [19, 42], [20, 41], [28, 41], [30, 42], [31, 41], [33, 42]] as const) styled(b, x, z, 2, [0, 6, 5][x % 3]!);
  b.put('stall', 21, 42).put('stall', 27, 42);
  // Jungle: thick outside the moat, thinner in the temple's grounds, none before the front.
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) !== 1 || !bare(b, x, z)) return;
    const r = sq(x, z);
    const front = z > 30 && x >= 15 && x <= 33;
    if (roll() < (r >= 17 ? 0.85 : front ? 0.06 : 0.5)) b.put('tree', x, z);
  });
  for (let z = 43; z <= 45; z++) b.block('dock', 24, 0, z);
  return { b, camera: { yaw: 14, pitch: 32, zoom: 1.3, target: [24, 6, 24] } };
}

export const WONDERS: readonly Recipe[] = [
  { id: 'tidal-abbey', title: 'Mont-Saint-Michel', make: tidalAbbey },
  { id: 'machu-picchu', title: 'Machu Picchu', make: machuPicchu },
  { id: 'angkor', title: 'Angkor Wat', make: angkor },
];
