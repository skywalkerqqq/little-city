// Showcase towns for Global Village (npm run forum:showcase): towns built in code that push what the
// game can do, each with a short title, for the forum's first feed. Owner: Forum.
//
// Every town is made the way a player makes one (server/showcase-kit.ts). More towns live in the files
// beside this one (showcase-art.ts, showcase-stone.ts, showcase-water.ts, showcase-marble.ts).

import { columnIndex, SIZE_X } from '@/core/grid';
import { decodeTown, encodeTown } from '@/world/save';
import { ART } from './showcase-art';
import { CHINA } from './showcase-china';
import { CN_CLASSIC } from './showcase-cn-classic';
import { CN_TALL } from './showcase-cn-tall';
import { CN_TRENDS } from './showcase-cn-trends';
import { FANTASY } from './showcase-fantasy';
import { C, attempt, dice, dist, each, HI, island, LO, ring, TOP, type Made, type Recipe, type ShowcaseTown } from './showcase-kit';
import { MARBLE } from './showcase-marble';
import { SEASONS } from './showcase-seasons';
import { STONE } from './showcase-stone';
import { WATER } from './showcase-water';
import { WONDERS } from './showcase-wonders';

export type { ShowcaseTown } from './showcase-kit';

/** The house style every house of the face is built in (6 = Villa: one warm roof). */
const SMILE_STYLE = 6;

// ───────────────────────────────────────────────────────────── towns ──

/** A blank page: the whole map, level, nothing on it. */
function flat(): Made {
  const b = island('flat', 4101, () => 1);
  return { b, camera: { yaw: 45, pitch: 38, zoom: 1.2, target: [C, 1, C] } };
}

/** A smiling face drawn in little houses, to be seen from above. */
function smile(): Made {
  const b = island('smile', 4102, (x, z) => (dist(x, z) <= 18.6 ? 1 : 0));
  const face = (x: number, z: number): boolean => {
    const d = dist(x, z);
    if (d >= 14 && d < 15.6) return true; // the outline
    const ex = Math.abs(x - C), ez = z - C;
    if (ex >= 4.5 && ex <= 6.5 && ez >= -7.5 && ez <= -3.5) return true; // the eyes
    const m = dist(x, z, C, C - 1);
    return m >= 8.6 && m < 10.4 && ez >= 3.5; // the mouth
  };
  each(LO, LO, HI, HI, (x, z) => {
    if (!face(x, z)) return;
    // Two yellows turn about, so each square is a house of its own; one style, so every roof is the same.
    b.edit({ type: 'placeBlock', cell: b.cell(x, 1, z), kind: 'house', color: (x + z) % 2 === 0 ? 0 : 6, from: null, style: SMILE_STYLE });
  });
  return { b, camera: { ...TOP, zoom: 1.12, target: [C + 0.5, 1, C + 0.5] } };
}

/** The island dug away to a comb of narrow moles, every one lined with container ports on both sides. */
function port(): Made {
  // Three moles one column wide, east to west; three rows of dock on each side; water between for the ships.
  const moles = [8, 21, 34];
  const b = island('port', 4103, (_x, z) => (moles.includes(z) ? 1 : 0));
  for (const mz of moles) {
    for (const side of [-1, 1]) {
      // Two ports to a side, a gap of two between them so they are two docks.
      for (const [x0, x1] of [[LO, 22], [25, HI]] as const) {
        each(x0, Math.min(mz + side, mz + side * 3), x1, Math.max(mz + side, mz + side * 3), (x, z) => b.block('dock', x, 0, z));
      }
    }
  }
  return { b, camera: { yaw: 40, pitch: 40, zoom: 1.22, target: [C, 0, C] } };
}

/** A round hill cut into five terraces, houses with their backs to each cliff, a bell tower on top. */
function terraces(): Made {
  const tier = (x: number, z: number): number => Math.min(5, Math.floor((19.2 - dist(x, z)) / 3.6) + 1);
  const heightOf = (x: number, z: number): number => {
    const d = dist(x, z);
    if (d > 19.2) return 0;
    return Math.max(1, tier(x, z) * 2);
  };
  // The way up: on each of the four sides in turn, a notch half-way up the cliff takes two flights of stairs.
  const notches = new Map<number, number>();
  const stairs: [number, number][] = [];
  const dirs: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (let k = 1; k <= 4; k++) {
    const [dx, dz] = dirs[k % 4]!;
    // Walk in from the rim along the axis until the ground steps up from tier k to tier k + 1.
    for (let s = 19; s > 0; s--) {
      const x = Math.round(C - 0.5 + dx * s), z = Math.round(C - 0.5 + dz * s);
      const nx = x - dx, nz = z - dz;
      if (tier(x, z) === k && tier(nx, nz) === k + 1 && dist(x, z) <= 19.2) {
        notches.set(columnIndex(nx, nz), k * 2 + 1);
        stairs.push([x, z], [nx, nz]);
        break;
      }
    }
  }
  const b = island('terraces', 4104, (x, z) => notches.get(columnIndex(x, z)) ?? heightOf(x, z));
  for (const [x, z] of stairs) b.put('stairs', x, z);
  const roll = dice(4104);
  const taken = new Set(stairs.map(([x, z]) => columnIndex(x, z)));
  const near = (x: number, z: number): boolean => stairs.some(([sx, sz]) => Math.abs(sx - x) <= 1 && Math.abs(sz - z) <= 1);
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h < 2 || taken.has(columnIndex(x, z)) || near(x, z)) return;
    const k = tier(x, z);
    // Its back to the cliff: a higher terrace on one of its four sides.
    const cliff = dirs.some(([dx, dz]) => b.ground(x + dx, z + dz) >= h + 2);
    const edge = dirs.some(([dx, dz]) => b.ground(x + dx, z + dz) < h);
    if (cliff && k < 5) {
      if (roll() < 0.78) b.house(x, z, { floors: roll() < 0.25 ? 2 : 1, color: Math.floor(roll() * 8) });
    } else if (!edge && k < 5) {
      b.path(x, z);
    } else if (edge && roll() < 0.16) {
      b.put('tree', x, z);
    }
  });
  // The top: a little square and the tallest tower in town.
  each(LO, LO, HI, HI, (x, z) => {
    if (tier(x, z) === 5 && !b.world.floors.has(b.cell(x, b.ground(x, z), z))) attempt(() => b.plaza(x, z));
  });
  b.tower(23, 23, { floors: 7, color: 0 });
  b.house(24, 23, { w: 1, d: 2, color: 5 });
  // The beach: a few trees and a pier.
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 1 && roll() < 0.1) attempt(() => b.put('tree', x, z));
  });
  for (let z = 43; z <= 46; z++) attempt(() => b.block('dock', 23, 0, z));
  return { b, camera: { yaw: 40, pitch: 30, zoom: 1.42, target: [C, 5, C] } };
}

/** A high plateau split by a river gorge, crossed by a viaduct of arches seven tiers tall. */
function gorge(): Made {
  const heightOf = (x: number, z: number): number => {
    if (dist(x, z) > 19) return 0;
    const fromRiver = Math.abs(x - 23.5 - Math.round(Math.sin(z / 5) * 1.6));
    if (fromRiver <= 1.5) return 0;
    if (fromRiver <= 2.5) return 2;
    if (fromRiver <= 4.5) return 4;
    const rim = 19 - dist(x, z);
    return rim < 1 ? 3 : rim < 2.2 ? 5 : 7;
  };
  const b = island('gorge', 4105, heightOf);
  // The viaduct: every free cell of one row filled with arches, river to plateau.
  for (const vz of [18, 29]) {
    for (let x = LO; x <= HI; x++) {
      const g = b.ground(x, vz);
      if (dist(x, vz) > 15 && g >= 7) continue;
      for (let y = g; y <= 6; y++) b.block('arch', x, y, vz);
    }
  }
  const roll = dice(4105);
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h === 0 || b.onTerrain(x, z) !== h) return;
    if (z === 17 || z === 19 || z === 28 || z === 30) return;
    if ((h === 2 || h === 4) && roll() < 0.45) {
      // Ledge houses, their backs to the rock.
      b.house(x, z, { floors: h === 4 && roll() < 0.3 ? 2 : 1, color: Math.floor(roll() * 8) });
    } else if (h === 7) {
      const r = roll();
      if (x % 4 === 1 || z % 5 === 2) b.path(x, z);
      else if (r < 0.34) b.house(x, z, { floors: 1 + Math.floor(roll() * 2), color: Math.floor(roll() * 8) });
      else if (r < 0.46) b.put('tree', x, z);
    } else if ((h === 3 || h === 5) && roll() < 0.2) {
      b.put('tree', x, z);
    }
  });
  return { b, camera: { yaw: 8, pitch: 30, zoom: 1.42, target: [C, 4, C] } };
}

/** A town on a grid of canals: every block a ring of tall houses round a garden, a bridge on every side. */
function canals(): Made {
  // Along each axis: five blocks of six columns, four canals of two between them.
  const slot = (v: number): number => (v - LO) % 8; // 0 to 5 land, 6 and 7 canal
  const canal = (v: number): boolean => slot(v) >= 6;
  const b = island('canals', 4106, (x, z) => (canal(x) || canal(z) ? 0 : 1));
  const roll = dice(4106);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0) return;
    const sx = slot(x), sz = slot(z);
    const outer = sx === 0 || sx === 5 || sz === 0 || sz === 5;
    const court = sx >= 2 && sx <= 3 && sz >= 2 && sz <= 3;
    const middle = x >= 21 && x <= 26 && z >= 21 && z <= 26;
    if (middle) b.plaza(x, z);
    else if (outer) b.path(x, z);
    else if (court) {
      b.garden(x, z);
      if ((sx === 2 && sz === 2) || (sx === 3 && sz === 3)) b.put('tree', x, z);
    } else b.house(x, z, { floors: 2 + Math.floor(roll() * 3), color: Math.floor(roll() * 8) });
  });
  // The square in the middle: fountains, stalls, the bell tower.
  b.put('fountain', 23, 23).put('fountain', 24, 24);
  b.put('stall', 22, 25).put('stall', 25, 22).put('stall', 22, 22);
  b.tower(25, 25, { floors: 9, color: 3 });
  // A bridge over every canal at the middle of every block side; a landing stage beside some.
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) !== 0 || (canal(x) && canal(z))) return;
    const along = canal(x) ? slot(z) : slot(x);
    if (along === 2 || along === 3) b.block('arch', x, 0, z);
    else if (along === 5 && (canal(x) ? slot(x) === 6 : slot(z) === 6) && roll() < 0.45) b.block('dock', x, 0, z);
  });
  // Quays on the open sea for the ships.
  for (let x = 13; x <= 18; x++) b.block('dock', x, 0, HI + 1);
  for (let z = 29; z <= 34; z++) b.block('dock', HI + 1, 0, z);
  return { b, camera: { yaw: 45, pitch: 42, zoom: 1.22, target: [C, 1, C] } };
}

/** A castle in its moat: curtain wall, eight turrets, a gatehouse and a bridge, a keep on its mound. */
function moat(): Made {
  const heightOf = (x: number, z: number): number => {
    if (dist(x, z) > 19) return 0;
    const r = ring(x, z);
    if (r > 10.5 && r <= 12.5) return 0;
    if (r <= 3.5) return 3;
    if (r <= 4.5) return 2;
    return 1;
  };
  const b = island('moat', 4107, heightOf);
  const roll = dice(4107);
  const lo = 13, hi = 34;
  // The way in from the south, and the bridge over the moat.
  for (let z = 35; z <= 36; z++) for (const x of [23, 24]) b.block('arch', x, 0, z);
  b.path(23, 28, 24, 41);
  // The curtain wall, with the gate left open.
  each(lo, lo, hi, hi, (x, z) => {
    if (x !== lo && x !== hi && z !== lo && z !== hi) return;
    const corner = (x === lo || x === hi) && (z === lo || z === hi);
    const mid = x === 23 || x === 24 || z === 23 || z === 24;
    if (z === hi && mid) return;
    if (corner) b.tower(x, z, { floors: 6, color: 4 });
    else b.stack('marble', x, z, { floors: 3, color: 0 });
  });
  // Turrets at the middle of the other three walls, standing just inside.
  for (const [x, z] of [[23, lo + 1], [lo + 1, 23], [hi - 1, 24]] as const) b.tower(x, z, { floors: 5, color: 4 });
  // The gatehouse: arches over the path between the wall's ends.
  b.block('arch', 23, 3, hi).block('arch', 24, 3, hi);
  b.tower(22, hi - 1, { floors: 5, color: 4 }).tower(25, hi - 1, { floors: 5, color: 4 });
  // The keep on its mound.
  each(21, 21, 26, 26, (x, z) => {
    const edge = x === 21 || x === 26 || z === 21 || z === 26;
    b.stack('marble', x, z, { floors: edge ? 4 : 5, color: 0 });
  });
  b.tower(22, 22, { floors: 4, color: 4 });
  // The bailey: a square, a well, houses under the walls.
  b.plaza(21, 28, 26, 32);
  b.put('fountain', 22, 30).put('stall', 25, 29).put('stall', 25, 31);
  each(lo + 1, lo + 1, hi - 1, hi - 1, (x, z) => {
    const underWall = x === lo + 1 || x === hi - 1 || z === lo + 1;
    if (!underWall || b.onTerrain(x, z) !== b.ground(x, z) || b.world.floors.has(b.cell(x, b.ground(x, z), z))) return;
    if (roll() < 0.7) b.house(x, z, { floors: roll() < 0.4 ? 2 : 1, color: Math.floor(roll() * 8) });
  });
  each(lo + 2, lo + 2, hi - 2, hi - 2, (x, z) => {
    if (b.ground(x, z) !== 1 || b.onTerrain(x, z) !== 1 || b.world.floors.has(b.cell(x, 1, z))) return;
    const lane = x === lo + 2 || x === hi - 2 || z === lo + 2 || z === hi - 2 || z === 30;
    if (lane) b.path(x, z);
    else if (roll() < 0.12) b.put('tree', x, z);
  });
  // Outside the moat: fields, a mill, farmhouses.
  b.stack('windmill', 9, 23, { floors: 2 });
  each(LO, LO, HI, HI, (x, z) => {
    if (ring(x, z) <= 12.5 || b.ground(x, z) !== 1 || b.onTerrain(x, z) !== 1 || b.world.floors.has(b.cell(x, 1, z))) return;
    const d = dist(x, z);
    if (d > 17.6) return;
    if (x < 23 && z > 16 && z < 31) b.garden(x, z);
    else if (roll() < 0.16) b.put('tree', x, z);
    else if (roll() < 0.05) b.house(x, z, { color: Math.floor(roll() * 8) });
  });
  return { b, camera: { yaw: 35, pitch: 34, zoom: 1.42, target: [C, 2, C] } };
}

/** No land at all: a village on boardwalks over open sea, round a lighthouse. */
function stilts(): Made {
  const b = island('stilts', 4108, () => 0);
  const roll = dice(4108);
  const walk = (x: number, z: number): boolean => {
    const d = dist(x, z);
    const onCross = (Math.abs(x - C) < 1 || Math.abs(z - C) < 1) && d < 19;
    const onRing = (d >= 14.4 && d < 15.8) || (d >= 7.4 && d < 8.7);
    return onCross || onRing || d < 3.2;
  };
  const deck = new Set<number>();
  each(LO, LO, HI, HI, (x, z) => {
    if (walk(x, z)) deck.add(columnIndex(x, z));
  });
  // A house on stilts beside the walk, on a dock of its own.
  const homes: [number, number][] = [];
  each(LO, LO, HI, HI, (x, z) => {
    if (deck.has(columnIndex(x, z))) return;
    const d = dist(x, z);
    const beside = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dz]) => deck.has(columnIndex(x + dx!, z + dz!)));
    if (beside && d > 4.5 && d < 17.5 && roll() < 0.55) homes.push([x, z]);
  });
  for (const i of deck) b.block('dock', i % SIZE_X, 0, (i / SIZE_X) | 0);
  for (const [x, z] of homes) {
    b.block('dock', x, 0, z);
    b.house(x, z, { floors: roll() < 0.3 ? 2 : 1, color: Math.floor(roll() * 8) });
  }
  b.stack('lighthouse', 23, 23, { floors: 7 });
  b.put('stall', 25, 24).put('stall', 22, 25).put('tree', 21, 23).put('tree', 25, 22).put('tree', 23, 25);
  return { b, camera: { yaw: 45, pitch: 40, zoom: 1.3, target: [C, 1, C] } };
}

/** As tall as the sky allows: a city of towers thirty storeys high. */
function skyline(): Made {
  const b = island('skyline', 4109, (x, z) => (ring(x, z) <= 16.5 ? 1 : 0));
  const roll = dice(4109);
  each(8, 8, 39, 39, (x, z) => {
    const street = (x - 8) % 4 === 3 || (z - 8) % 4 === 3;
    if (street) {
      b.path(x, z);
      return;
    }
    const d = dist(x, z);
    // One lot in each block of three by three stays a pocket garden.
    if ((x - 8) % 4 === 1 && (z - 8) % 4 === 1) {
      b.garden(x, z);
      if (roll() < 0.6) b.put('tree', x, z);
      return;
    }
    const tall = Math.max(3, Math.round((1 - d / 23) ** 1.6 * 30 * (0.55 + roll() * 0.45)));
    b.house(x, z, { floors: Math.min(30, tall), color: Math.floor(roll() * 8) });
  });
  return { b, camera: { yaw: 45, pitch: 24, zoom: 1.12, target: [C, 10, C] } };
}

/** A maze of stone walls with a fountain at the heart: one way in, one way through. */
function maze(): Made {
  const b = island('maze', 4110, (x, z) => (ring(x, z) <= 18.5 ? 1 : 0));
  const roll = dice(4110);
  // Rooms two columns wide on a grid of 18 by 18, columns 6 to 41; walls stand on the lines between rooms.
  const n = 18, at = 6;
  const seen = new Uint8Array(n * n);
  const open = new Set<string>();
  const stack: number[] = [0];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1]!;
    const cx = cur % n, cz = (cur / n) | 0;
    const ways = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dx, dz]) => {
      const x = cx + dx, z = cz + dz;
      return x >= 0 && z >= 0 && x < n && z < n && !seen[x + z * n];
    });
    if (!ways.length) {
      stack.pop();
      continue;
    }
    const [dx, dz] = ways[Math.floor(roll() * ways.length)]!;
    const nx = cx + dx, nz = cz + dz;
    open.add(`${Math.min(cx, nx)},${Math.min(cz, nz)},${dx !== 0 ? 'E' : 'S'}`);
    seen[nx + nz * n] = 1;
    stack.push(nx + nz * n);
  }
  // The heart: four rooms thrown into one.
  for (const k of ['8,8,E', '8,9,E', '8,8,S', '9,8,S']) open.add(k);
  for (let cz = 0; cz < n; cz++) {
    for (let cx = 0; cx < n; cx++) {
      const x = at + cx * 2, z = at + cz * 2;
      if (cx < n - 1 && !open.has(`${cx},${cz},E`)) b.wallEdge(x + 1, z, 'E').wallEdge(x + 1, z + 1, 'E');
      if (cz < n - 1 && !open.has(`${cx},${cz},S`)) b.wallEdge(x, z + 1, 'S').wallEdge(x + 1, z + 1, 'S');
    }
  }
  // The outer wall, open at the two far corners.
  for (let i = 0; i < n * 2; i++) {
    const v = at + i;
    if (i > 1) b.wallEdge(v, at, 'N');
    if (i < n * 2 - 2) b.wallEdge(v, at + n * 2 - 1, 'S');
    b.wallEdge(at, v, 'W').wallEdge(at + n * 2 - 1, v, 'E');
  }
  b.plaza(22, 22, 25, 25);
  b.put('fountain', 23, 23).put('tree', 24, 24).put('tree', 22, 25);
  b.house(24, 22, { w: 2, color: 2 });
  return { b, camera: { ...TOP, zoom: 1.0, target: [C + 0.5, 1, C + 0.5] } };
}

/** A ring of mountain round a lake, the village on the lake's shore, one river out to the sea. */
function crater(): Made {
  const heightOf = (x: number, z: number): number => {
    const d = dist(x, z);
    if (d > 19.3) return 0;
    if (d < 5.5) return 0; // the lake
    // The river out, to the south.
    if (Math.abs(x - C) < 1 && z > C) return 0;
    if (d < 9.5) return 1 + (d > 8.2 ? 1 : 0); // the shore
    const rim = 13.2;
    const up = 10 - Math.abs(d - rim) * 2.1;
    return Math.max(1, Math.min(10, Math.round(up + (d < rim ? 1 : 0))));
  };
  const b = island('crater', 4111, heightOf);
  const roll = dice(4111);
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h === 0) return;
    const d = dist(x, z);
    if (d < 9.5) {
      if (d < 6.7) b.path(x, z);
      else if (roll() < 0.6) b.house(x, z, { floors: h === 2 && roll() < 0.4 ? 2 : 1, color: Math.floor(roll() * 8) });
    } else if (h <= 8 && roll() < (d > 13.2 ? 0.3 : 0.12)) {
      b.put('tree', x, z);
    }
  });
  // Jetties on the lake, a bridge over the river mouth, a lookout on the rim.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, -1]] as const) {
    for (let s = 4; s <= 5; s++) attempt(() => b.block('dock', Math.round(C - 0.5 + dx * s), 0, Math.round(C - 0.5 + dz * s)));
  }
  for (const x of [23, 24]) attempt(() => b.block('arch', x, 0, 30));
  return { b, camera: { yaw: 0, pitch: 40, zoom: 1.38, target: [C, 3, C] } };
}

/** The land itself a stepped pyramid: ten terraces of hanging gardens, four great stairs, a temple on top. */
function ziggurat(): Made {
  const b = island('ziggurat', 4112, (x, z) => 10 - Math.floor(ring(x, z) / 2));
  const roll = dice(4112);
  const onStair = (x: number, z: number): boolean => x === 23 || x === 24 || z === 23 || z === 24;
  each(LO, LO, HI, HI, (x, z) => {
    const r = ring(x, z);
    if (r < 2) return;
    if (onStair(x, z)) {
      // The inner square of each terrace carries the flight up to the next.
      if (Math.floor(r) % 2 === 0) b.put('stairs', x, z);
      else b.path(x, z);
      return;
    }
    const level = b.ground(x, z);
    if (level % 2 === 0) {
      b.garden(x, z);
      if (roll() < 0.3) b.put('tree', x, z);
    } else if (Math.floor(r) % 2 === 1) {
      b.path(x, z);
    } else if (roll() < 0.1) {
      b.put('tree', x, z);
    }
  });
  // The temple: a marble roof on pillars.
  b.plaza(22, 22, 25, 25);
  for (const [x, z] of [[22, 22], [25, 22], [22, 25], [25, 25]] as const) b.stack('pillar', x, z, { floors: 3 });
  each(22, 22, 25, 25, (x, z) => b.block('marble', x, 13, z));
  return { b, camera: { yaw: 45, pitch: 32, zoom: 1.3, target: [C, 5, C] } };
}

/** A whole island of forest, and one cottage in a clearing. */
function hermit(): Made {
  const b = island('hermit', 4113, (x, z) => {
    const d = dist(x, z) + Math.sin(Math.atan2(z - C, x - C) * 5) * 1.2;
    return d > 18 ? 0 : d > 16.5 ? 1 : d > 9 ? 2 : 3;
  });
  const roll = dice(4113);
  const hx = 23, hz = 23;
  each(LO, LO, HI, HI, (x, z) => {
    const h = b.ground(x, z);
    if (h < 2) return;
    const clear = dist(x, z, hx + 0.5, hz + 0.5) < 3.2;
    if (!clear && roll() < 0.82) b.put('tree', x, z);
  });
  b.house(hx, hz, { w: 2, color: 5 });
  b.garden(hx, hz + 1, hx + 1, hz + 2);
  b.put('fence', hx - 1, hz + 1);
  return { b, camera: { yaw: 45, pitch: 40, zoom: 1.45, target: [C, 2, C] }, season: 'autumn' };
}

/** Wheat to the shore: a windmill at every crossing of the lanes, a miller's house beside each. */
function wheat(): Made {
  const b = island('wheat', 4114, (x, z) => (dist(x, z) <= 18.8 ? 1 : 0));
  const roll = dice(4114);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0 || dist(x, z) > 17.6) return;
    const lx = (x - 5) % 6, lz = (z - 5) % 6;
    if (lx === 0 && lz === 0) b.stack('windmill', x, z, { floors: 2 });
    else if (lx === 0 || lz === 0) b.path(x, z);
    else if (lx === 1 && lz === 1 && dist(x, z) < 15) b.house(x, z, { color: Math.floor(roll() * 8) });
    else b.garden(x, z);
  });
  return { b, camera: { yaw: 45, pitch: 36, zoom: 1.42, target: [C, 1, C] } };
}

/** Twenty-five islets, a house on each, and a bridge to every neighbour. */
function islets(): Made {
  // Islets three columns across with gaps of four: 3 + 4 repeating over 31 columns, 9 to 39.
  const land = (v: number): boolean => v >= 9 && v <= 39 && (v - 9) % 7 < 3;
  const b = island('islets', 4115, (x, z) => (land(x) && land(z) ? 2 : 0));
  const roll = dice(4115);
  each(LO, LO, HI, HI, (x, z) => {
    const mx = land(x) && (x - 9) % 7 === 1, mz = land(z) && (z - 9) % 7 === 1;
    if (land(x) && land(z)) {
      if (mx && mz) {
        const middle = x === 24 && z === 24;
        if (middle) b.stack('lighthouse', x, z, { floors: 5 });
        else b.house(x, z, { floors: 1 + Math.floor(roll() * 3), color: Math.floor(roll() * 8) });
      } else if (mx || mz) b.path(x, z);
      else if (roll() < 0.5) b.put('tree', x, z);
    } else if ((mx && !land(z) && z > 9 && z < 39) || (mz && !land(x) && x > 9 && x < 39)) {
      b.block('arch', x, 1, z);
    }
  });
  return { b, camera: { yaw: 45, pitch: 40, zoom: 1.4, target: [C, 1, C] } };
}

/** A stadium of marble: seven rings of seats round a field. */
function arena(): Made {
  const b = island('arena', 4116, (x, z) => (dist(x, z) <= 19 ? 1 : 0));
  const roll = dice(4116);
  // An ellipse, longer east to west.
  const e = (x: number, z: number): number => Math.hypot((x - C) / 1.25, z - C);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0) return;
    const d = e(x, z);
    const gate = Math.abs(z - C) < 1 || Math.abs(x - C) < 1;
    if (d < 6.5) {
      b.garden(x, z);
    } else if (d < 13.5) {
      if (gate) b.path(x, z);
      else b.stack('marble', x, z, { floors: Math.floor(d - 6.5) + 1, color: 0 });
    } else if (gate || d < 14.6) {
      b.path(x, z);
    } else if (roll() < 0.2) {
      b.put('tree', x, z);
    }
  });
  // The gates: an arch over each way in, at the top of the stands.
  for (const [x, z] of [[23, 11], [24, 11], [23, 36], [24, 36], [8, 23], [8, 24], [39, 23], [39, 24]] as const) attempt(() => b.block('arch', x, 4, z));
  return { b, camera: { yaw: 45, pitch: 38, zoom: 1.45, target: [C, 2, C] } };
}

/** Only land: rings of hill and water spreading from the middle, like a stone dropped in a pond. */
function ripples(): Made {
  const b = island('ripples', 4117, (x, z) => {
    const d = dist(x, z);
    if (d > 19) return 0;
    const wave = Math.cos(d * 1.15) * (5 - d * 0.14);
    return Math.max(0, Math.round(1.2 + wave));
  });
  const roll = dice(4117);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) >= 4 && roll() < 0.3) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 45, pitch: 36, zoom: 1.42, target: [C, 2, C] } };
}

// The first seventeen (their place in the feed and their titles as posted are in FEED, below).
const RECIPES: readonly Recipe[] = [
  { id: 'ripples', title: 'Ripples', make: ripples },
  { id: 'hermit', title: 'Hermit', make: hermit },
  { id: 'wheat', title: 'Wheat', make: wheat },
  { id: 'maze', title: 'Maze', make: maze },
  { id: 'crater', title: 'Crater', make: crater },
  { id: 'islets', title: 'Islets', make: islets },
  { id: 'arena', title: 'Arena', make: arena },
  { id: 'stilts', title: 'Stilts', make: stilts },
  { id: 'ziggurat', title: 'Ziggurat', make: ziggurat },
  { id: 'gorge', title: 'Gorge', make: gorge },
  { id: 'flat', title: 'Flat', make: flat },
  { id: 'moat', title: 'Moat', make: moat },
  { id: 'port', title: 'Port', make: port },
  { id: 'skyline', title: 'Skyline', make: skyline },
  { id: 'canals', title: 'Canals', make: canals },
  { id: 'smile', title: 'Smile', make: smile },
  { id: 'terraces', title: 'Terraces', make: terraces },
];

/**
 * The feed, first card to last: each town's title as posted, and who posts it. The titles are written the way
 * the game's players write: mostly Chinese, some Korean, English and Japanese, a line of Spanish and of French, some only a
 * sign; short and long, with the marks people really type (they also try the forum's handling of < and &).
 * The authors: Derek (yaoderek), david and nano-AI, who made the game; players' names in the language of their
 * titles; and several left without a name, which the game posts as Anonymous in the poster's own language.
 */
const FEED: readonly (readonly [id: string, title: string, author: string])[] = [
  ['lujiazui', '魔都天际线 🌃 东方明珠＋陆家嘴三件套，开瓶器那个洞我抠了好久', '上海小囡'],
  ['erbin', '尔滨你让我感到陌生 ❄️ 南方小土豆请上滑梯', '南方小土豆'],
  ['canton-tower', '小蛮腰 💃', '广州靓仔'],
  ['hongyadong', '8D魔幻山城！轻轨真的从楼里穿过去了 🚇', '重庆崽儿'],
  ['cctv', '大裤衩 👖 复刻成功', '北漂十年'],
  ['forbidden-city', '故宫的秋天 🍂', '朕知道了'],
  ['neijuan', '内卷 vs 躺平', '打工人'],
  ['cunchao', '村超yyds ⚽ 全村都来看球了', '贵州老表'],
  ['potala', '布达拉宫，日落时分', '格桑花'],
  ['zibo', '进淄赶烤 🍢 小饼卷一切', '匿名'],
  ['upside-down', '거꾸로 뒤집힌 마을 🙃 이게 왜 됨?', '도윤'],
  ['tulou', '福建土楼，四菜一汤 🍲', '老王'],
  ['sky-village', '하늘 위의 마을 ☁️ 어떻게 서 있는 거지??', '민지'],
  ['santorini', '圣托里尼💙 蓝顶白房子', '西瓜味的夏天'],
  ['great-wall', '不到长城非好汉！', '老王'],
  ['world-tree', '世界树🌳 树上还住着人', '大橘'],
  ['smile', ':)', 'yaoderek'],
  ['hanging-temple', '悬空寺！！柱子真的撑得住吗😂', '北北'],
  ['rainbow', '🌈 用屋顶拼出来的彩虹（黄色那条是麦田）', '橘子汽水'],
  ['tidal-abbey', 'Le Mont-Saint-Michel à marée basse', 'Élodie'],
  ['canals', '水城～每条运河都有桥，一共25个街区', '小鱼'],
  ['cat', 'ฅ^•ﻌ•^ฅ 大理石猫，眼睛是树', '一只豆包'],
  ['autumn-temple', '紅葉の寺 🍁', 'sakura_22'],
  ['rice-terraces', '梯田～有点像云南元阳', '小鱼'],
  ['terraces', '山城 ⛰️ 一圈一圈往上盖', '阿杰'],
  ['flat', '空白平地，拿去随便盖！/ flat island, free to copy', 'yaoderek'],
  ['babel', 'Tower of Babel. Still not finished.', 'oskar'],
  ['skyline', '하늘 끝까지 쌓아봤어요 ㅋㅋㅋ', '도윤'],
  ['karst', '桂林山水甲天下', '林深见鹿'],
  ['bridge-town', 'a whole town living on ONE bridge', 'david'],
  ['port', 'dug out the whole island for container ports ⚓', 'yaoderek'],
  ['snow-village', '下雪了 ❄️', '匿名'],
  ['star-fort', '★ 五稜郭みたいな星の砦 ★', 'はると'],
  ['angkor', '吴哥窟（肝了三个晚上…）', '夜猫子'],
  ['moat', '护城河＋城堡 🏰', '阿杰'],
  ['yin-yang', '☯', '匿名'],
  ['machu-picchu', 'Machu Picchu 🦙', 'lucía'],
  ['statues', '조각 공원', '익명'],
  ['acropolis', 'La Acrópolis ✦', 'lucía'],
  ['gorge', '谷にかかる七段アーチの橋', 'sakura_22'],
  ['ziggurat', '空中花园', '匿名'],
  ['chess', 'Chess? ♔♕♖♗♘♙', 'david'],
  ['stilts', '땅이 없는 마을 🌊', '민지'],
  ['arena', 'Colosseum <3 all marble & my hand hurts', 'nano-AI'],
  ['spiral', '螺旋岛🌀 走到灯塔要绕好久', 'momo'],
  ['islets', '25 islands · 40 bridges', 'nano-AI'],
  ['atoll', '环礁🏝️', '匿名'],
  ['crater', '火山口里的小村庄🌋', '山山'],
  ['maze', '迷宫 → 你能走到中间吗？？', 'momo'],
  ['wheat', '麦田 🌾🌾🌾', '山山'],
  ['hermit', '一个人的森林。', '匿名'],
  ['long-pier', 'a very long walk home', 'Anonymous'],
  ['ripples', '涟漪 ～～～', '匿名'],
];

/**
 * Builds the showcase towns (all, or the ones named), in posting order: the feed shows the newest first, so
 * the feed's first card comes last. Throws if a town does not survive its own code, or has no place in the feed.
 */
export function showcase(only?: readonly string[]): ShowcaseTown[] {
  const recipes = new Map([...RECIPES, ...ART, ...STONE, ...WATER, ...MARBLE, ...CHINA, ...WONDERS, ...FANTASY, ...SEASONS, ...CN_TALL, ...CN_CLASSIC, ...CN_TRENDS].map((r) => [r.id, r]));
  // A town not yet given its place and title in the feed goes first, under its working title.
  const feed = [...[...recipes.values()].filter((r) => !FEED.some(([f]) => f === r.id)).map((r) => [r.id, r.title, 'Little City'] as const), ...FEED];
  const out: ShowcaseTown[] = [];
  for (const [id, title, author] of feed.reverse()) {
    if (only && only.length > 0 && !only.includes(id)) continue;
    const r = recipes.get(id);
    if (!r) throw new Error(`${id}: in the feed list, but no such town`);
    const { b, camera, season, weather, time } = r.make();
    const code = encodeTown(b.world);
    const back = decodeTown(code);
    if (!back.ok) throw new Error(`${id}: its code does not open: ${back.reason}`);
    if (back.world.blocks.size !== b.world.blocks.size || back.world.floors.size !== b.world.floors.size || back.world.edges.size !== b.world.edges.size) {
      throw new Error(`${id}: its code opens to a different town`);
    }
    out.push({ id, title, author, code, camera, ...(season ? { season } : {}), ...(weather ? { weather } : {}), ...(time ? { time } : {}), blocks: b.world.blocks.size });
  }
  return out;
}
