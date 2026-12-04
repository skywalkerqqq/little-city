// Showcase towns for Global Village: land art and pictures drawn on the ground (see server/showcase.ts). Owner: Forum.

import type { TownBuilder } from '@/scenario/builder';
import { C, HI, LO, TOP, dice, dist, each, island, ring, type Made, type Recipe } from './showcase-kit';

/** A house of a chosen style (1 to 6: each has its own roof colour), `floors` storeys on one column. */
function styled(b: TownBuilder, x: number, z: number, style: number, color: number, floors = 1): void {
  for (let f = 0; f < floors; f++) {
    const y = b.onTerrain(x, z);
    b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: f > 0 ? b.cell(x, y - 1, z) : null, style });
  }
}

/** The taiji as an atoll: one half land, one half lagoon, a pond in the land and an islet in the water. */
function yinYang(): Made {
  const R = 18.5, half = R / 2, dot = 3.6, rim = 1.6;
  const north = C - half, south = C + half;
  const gap = (x: number, z: number): boolean => x < 8 && Math.abs(z - C) < 1;
  const land = (x: number, z: number): boolean => {
    const d = dist(x, z);
    if (d > R) return false;
    if (d > R - rim) return !gap(x, z); // the rim that draws the circle
    const up = dist(x, z, C, north), down = dist(x, z, C, south);
    if (up < dot) return false; // the pond
    if (down < dot) return true; // the islet
    if (up < half) return true;
    if (down < half) return false;
    return x > C;
  };
  const b = island('yin-yang', 4201, (x, z) => (land(x, z) ? 1 : 0));
  const roll = dice(4201);
  // The way in from the sea: a bridge carries the rim over it.
  each(LO, 23, 7, 24, (x, z) => {
    if (dist(x, z) > R - rim && dist(x, z) <= R) b.block('arch', x, 0, z);
  });
  // A pavilion on the islet, and its landing.
  for (const x of [23, 24]) for (const z of [32, 33]) b.stack('pillar', x, z, { floors: 2 }).put('marble', x, z, { color: 0 });
  for (const x of [18, 19]) b.block('dock', x, 0, 33);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0 || b.onTerrain(x, z) !== 1) return;
    const d = dist(x, z);
    const islet = dist(x, z, C, south) < dot;
    if (d > R - rim) return;
    // A wood to the water's edge makes the land the dark half; the islet keeps a clearing round its pavilion.
    const shore = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dz]) => b.ground(x + dx!, z + dz!) === 0);
    if (roll() < (islet ? 0.5 : shore ? 0.5 : 0.9)) b.put('tree', x, z);
  });
  return { b, camera: { ...TOP, zoom: 1.1, target: [C + 0.5, 1, C + 0.5] } };
}

/** One long arm of land winding out from a lighthouse, the sea between its turns, a lane along all of it. */
function spiral(): Made {
  // Land three columns wide, sea three and a half: wide lanes are what make it read as one line and not as rings.
  const P = 6.5, W = 3, r0 = 1.5, turns = 2.15, swing = 2.5;
  const TAU = Math.PI * 2;
  /** Where a column lies on the arm: how far across it (0 the inner bank, up to P) and the angle walked so far. */
  const arm = (x: number, z: number): { t: number; along: number } => {
    // The angle round the middle, turned by `swing` so the arm runs out to the west.
    const a = Math.atan2(z - C, x - C) - swing;
    const th = a < -Math.PI ? a + TAU : a;
    const u = (dist(x, z) - r0) / P - th / TAU;
    const k = Math.floor(u);
    return { t: (u - k) * P, along: th + TAU * k };
  };
  const onArm = (x: number, z: number): boolean => {
    const { t, along } = arm(x, z);
    return t < W && along >= 0 && along <= turns * TAU;
  };
  const b = island('spiral', 4202, (x, z) => (dist(x, z) < 3.6 || onArm(x, z) ? 1 : 0));
  const roll = dice(4202);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0) return;
    if (dist(x, z) < 3.6) {
      b.plaza(x, z);
      if (dist(x, z) > 2.9 && roll() < 0.6) b.put('tree', x, z);
      return;
    }
    const { t, along } = arm(x, z);
    if (t >= 0.95 && t <= 2.05) b.path(x, z);
    else if (t > 2.05) {
      if (roll() >= 0.6) return;
      const floors = roll() < 0.2 ? 2 : 1;
      // The roofs run through the rainbow along the arm, red by the light to slate at the far end.
      const k = Math.min(5, Math.floor((along / (turns * TAU)) * 6));
      styled(b, x, z, [3, 6, 2, 5, 1, 4][k]!, [[2, 6, 5], [3, 5, 2], [0, 6, 5], [4, 5, 0], [1, 5, 0], [4, 5, 0]][k]![Math.floor(roll() * 3)]!, floors);
    } else if (roll() < 0.5) b.put('tree', x, z);
  });
  b.stack('lighthouse', 23, 23, { floors: 8 });
  b.put('fountain', 24, 24).put('stall', 22, 24).put('stall', 24, 22);
  // A pier where the lane runs out, at the arm's far end.
  each(LO - 2, LO - 2, HI + 2, HI + 2, (x, z) => {
    const { t, along } = arm(x, z);
    if (b.ground(x, z) === 0 && t >= 0.95 && t <= 2.05 && along > turns * TAU && along < turns * TAU + 0.3) b.block('dock', x, 0, z);
  });
  return { b, camera: { yaw: 30, pitch: 58, zoom: 1.22, target: [C, 1, C + 1] } };
}

type Man = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';

/** A chessboard afloat: planks for the dark squares, paving for the light, and two armies of houses. */
function chess(): Made {
  const at = 8; // the board's first column; squares four columns wide
  const light = (x: number, z: number): boolean => x >= at && x < at + 32 && z >= at && z < at + 32 && (((x - at) >> 2) + ((z - at) >> 2)) % 2 === 0;
  const b = island('chess', 4203, (x, z) => (light(x, z) ? 1 : 0));
  each(at - 2, at - 2, at + 33, at + 33, (x, z) => {
    if (light(x, z)) b.plaza(x, z);
    else b.block('dock', x, 0, z, { color: ring(x, z) > 16 ? 5 : 7 });
  });
  const man = (file: number, rank: number, kind: Man, style: number, color: number): void => {
    const x0 = at + file * 4 + 1, z0 = at + rank * 4 + 1;
    const body = (floors: number): void => each(x0, z0, x0 + 1, z0 + 1, (x, z) => styled(b, x, z, style, color, floors));
    if (kind === 'pawn') body(1);
    else if (kind === 'rook') {
      // Marble three high on two by two is a keep: battlements, over one storey in the side's colour.
      body(1);
      b.fill('marble', x0, z0, x0 + 1, z0 + 1, { floors: 3, color: 0 });
    } else if (kind === 'knight') {
      // A storey more on the half nearer its own edge of the board: the horse's neck and head.
      body(2);
      for (const x of [x0, x0 + 1]) styled(b, x, rank < 4 ? z0 : z0 + 1, style, color, 2);
    } else if (kind === 'bishop') {
      body(3);
      b.tower(x0, z0, { floors: 2, color: 0 });
    } else if (kind === 'queen') {
      // Four bare pillars for a coronet; the king's crown is four turrets.
      body(4);
      each(x0, z0, x0 + 1, z0 + 1, (x, z) => b.stack('pillar', x, z, { floors: 2 }));
    } else {
      body(5);
      each(x0, z0, x0 + 1, z0 + 1, (x, z) => b.tower(x, z, { floors: 1, color: 0 }));
    }
  };
  const back: Man[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
  // Blue (Harbour roofs on lilac) at the north, red (Tudor tiles on pink) at the south; three moves in: e4, e5, a knight out.
  for (let file = 0; file < 8; file++) {
    man(file, 0, back[file]!, 1, 1);
    man(file, file === 4 ? 3 : 1, 'pawn', 1, 1);
    man(file, file === 4 ? 4 : 6, 'pawn', 3, 2);
    if (file === 6) man(5, 5, 'knight', 3, 2);
    else man(file, 7, back[file]!, 3, 2);
  }
  return { b, camera: { yaw: 25, pitch: 50, zoom: 1.15, target: [C, 1, C + 1] } };
}

/** A rainbow of roofs, red to violet, rising out of the sea between two clouds of marble. */
function rainbow(): Made {
  const cz = 31.5, outer = 18.5, wide = 2;
  /** Which stripe a column is in: 0 the outermost (red) to 5 (violet), or -1. */
  const band = (x: number, z: number): number => {
    const d = dist(x, z, C, cz);
    return z > cz || d < outer - wide * 6 || d >= outer ? -1 : Math.floor((outer - d) / wide);
  };
  const puff = ['.....####......', '....######.....', '.##.#######.##.', '###############', '###############', '###############', '.#############.'];
  const cloud = (x: number, z: number): boolean => {
    const mx = x > C ? 47 - x : x; // the same cloud at both feet
    return puff[z - 27]?.[mx - LO] === '#';
  };
  const b = island('rainbow', 4204, (x, z) => (cloud(x, z) || band(x, z) >= 0 ? 1 : 0));
  // Red tiles, orange tiles, wheat, green shingles, blue shingles, slate: a style and two wall colours for each.
  const looks: readonly (readonly [number, number, number] | null)[] = [[3, 2, 6], [6, 3, 5], null, [5, 4, 5], [1, 1, 5], [4, 4, 5]];
  each(LO, LO, HI, HI, (x, z) => {
    if (cloud(x, z)) {
      // Taller than the roofs, so the clouds lie over the rainbow's feet.
      b.stack('marble', x, z, { floors: 4, color: 0 });
      return;
    }
    const k = band(x, z);
    if (k < 0) return;
    const look = looks[k];
    if (look) styled(b, x, z, look[0], look[1 + ((x + z) % 2)]!, 3); // three storeys: too tall for a boathouse's jetty
    else b.garden(x, z);
  });
  // The yellow stripe is garden: a mill beside it turns the whole of it to wheat.
  for (const x of [14, 33]) b.stack('windmill', x, 22, { floors: 2 });
  return { b, camera: { ...TOP, zoom: 1.5, target: [C + 0.5, 1, 24] } };
}

export const ART: readonly Recipe[] = [
  { id: 'yin-yang', title: 'Taiji', make: yinYang },
  { id: 'spiral', title: 'Spiral', make: spiral },
  { id: 'chess', title: 'Chess', make: chess },
  { id: 'rainbow', title: 'Rainbow', make: rainbow },
];
