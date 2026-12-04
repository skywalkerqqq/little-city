// Showcase towns for Global Village: towns of water and air, and living landscapes (see server/showcase.ts). Owner: Forum.

import type { TownBuilder } from '@/scenario/builder';
import { C, attempt, dice, dist, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** A house of a chosen style (1 to 6: 2 is thatch, 3 red tiles, 4 slate; 0 leaves it to the game), `floors` storeys on one column. */
function styled(b: TownBuilder, x: number, z: number, style: number, color: number, floors = 1): void {
  for (let f = 0; f < floors; f++) {
    const y = b.onTerrain(x, z);
    b.edit({ type: 'placeBlock', cell: b.cell(x, y, z), kind: 'house', color, from: f > 0 ? b.cell(x, y - 1, z) : null, style });
  }
}

const DIRS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** A mountainside cut into contour terraces of rice, a village in one fold, a river at the foot. */
function riceTerraces(): Made {
  const VX = 29; // the fold the village lies in, and the way up
  const riverAt = (x: number): number => 38 + Math.round(Math.sin(x / 6 + 0.5) * 1.2);
  const heightOf = (x: number, z: number): number => {
    const d = Math.cbrt(Math.abs(x - C) ** 3 + Math.abs(z - C) ** 3) + Math.sin(Math.atan2(z - C, x - C) * 3 + 1) * 0.7;
    if (d > 18.9) return 0;
    const t = riverAt(x) - z; // how far up the slope from the river
    if (t <= 0 && t >= -2) return 0; // the river, three columns wide
    if (t < 0) return 1;
    // Folds: the contours swing uphill in the valleys and out round the spurs, more the higher they are.
    const fold = Math.min(1, t / 6) * (3.4 * Math.cos((x - VX) / 3.1) + 1 + 1.0 * Math.sin(x / 2.1 + 1));
    const e = 0.7 + (t - fold) * 0.38 + 0.35 * Math.sin(x / 1.7 + z / 2.9);
    const rim = (18.9 - d) * 2.6 + 1;
    return Math.max(1, Math.min(10, Math.round(Math.min(e, rim))));
  };
  const b = island('rice-terraces', 4401, heightOf);
  const roll = dice(4401);
  const used = new Set<string>();
  const k = (x: number, z: number): string => `${x},${z}`;
  // The way up: from the bridge, north through the village, a stair wherever the ground steps up.
  let x = VX, z = riverAt(VX) - 1;
  for (let guard = 0; guard < 80; guard++) {
    const h = b.ground(x, z);
    if (h >= 9) break;
    used.add(k(x, z));
    const n = b.ground(x, z - 1);
    if (n === h) {
      b.path(x, z);
      z--;
    } else if (n === h + 1) {
      b.put('stairs', x, z);
      z--;
    } else {
      // Too steep (or a dip) ahead: step aside along the terrace.
      b.path(x, z);
      const side = b.ground(x + 1, z) === h && !used.has(k(x + 1, z)) ? 1 : -1;
      if (b.ground(x + side, z) !== h || used.has(k(x + side, z))) throw new Error('rice-terraces: the way up is stuck');
      x += side;
    }
  }
  for (let bz = riverAt(VX); bz <= riverAt(VX) + 2; bz++) b.block('arch', VX, 0, bz);
  for (let bz = riverAt(VX) + 3; b.ground(VX, bz) > 0; bz++) {
    b.path(VX, bz);
    used.add(k(VX, bz));
  }
  // The village, in the fold: slate roofs stepping up the terraces either side of the stair.
  each(LO, LO, HI, HI, (hx, hz) => {
    const h = b.ground(hx, hz);
    if (h < 1 || used.has(k(hx, hz))) return;
    const far = dist(hx, hz, VX, 24);
    if (far < 5) {
      // Paved between the houses, and the column beside the stair kept open as the street.
      if (hx !== VX + 1 && roll() < 0.62) styled(b, hx, hz, 4, roll() < 0.7 ? 5 : 6, roll() < 0.25 ? 2 : 1);
      else b.path(hx, hz);
      used.add(k(hx, hz));
    } else if (far > 8 && h >= 2 && h <= 8 && hz < riverAt(hx) && roll() < 0.012) {
      // A farmhouse here and there out among the terraces: two storeys, for a lone low house shut in
      // by garden turns into a greenhouse.
      styled(b, hx, hz, 4, 5, 2);
      used.add(k(hx, hz));
    }
  });
  // A pavilion on the crest above the head of the stair. Behind it, out of sight on the back slope, the one
  // windmill: garden within two squares of a mill is ripe grain, and every terrace joined to the strip of
  // garden beside it is one garden (garden away from a mill and beside water is a flooded paddy).
  each(VX, 8, VX + 1, 9, (px, pz) => {
    b.stack('pillar', px, pz, { floors: 2 }).put('marble', px, pz, { color: 0 });
    used.add(k(px, pz));
  });
  b.stack('windmill', 28, 7, { floors: 2 });
  b.garden(27, 8, 27, 9);
  for (const [tx, tz] of [[28, 8], [28, 9], [27, 7], [29, 7]] as const) b.put('tree', tx, tz);
  for (const [ux, uz] of [[28, 7], [27, 8], [27, 9], [28, 8], [28, 9], [27, 7], [29, 7]] as const) used.add(k(ux, uz));
  // A lane along the foot of the fourth terrace parts the flooded paddies below from the ripe ones above.
  each(LO, LO, HI, HI, (lx, lz) => {
    if (b.ground(lx, lz) !== 4 || used.has(k(lx, lz)) || lz > riverAt(lx)) return;
    if (DIRS.some(([dx, dz]) => b.ground(lx + dx, lz + dz) === 3)) {
      b.path(lx, lz);
      used.add(k(lx, lz));
    }
  });
  // Rice on every terrace; woods on the crest and the steep back.
  each(LO, LO, HI, HI, (gx, gz) => {
    const h = b.ground(gx, gz);
    if (h < 1 || used.has(k(gx, gz))) return;
    const south = gz > riverAt(gx) + 2;
    const steep = DIRS.some(([dx, dz]) => Math.abs(b.ground(gx + dx, gz + dz) - h) >= 2);
    if (south) {
      // The far bank: more paddies, down to the sea.
      b.garden(gx, gz);
    } else if (h >= 10 || steep) {
      if (roll() < 0.75) b.put('tree', gx, gz);
    } else {
      b.garden(gx, gz);
    }
  });
  return { b, camera: { yaw: 20, pitch: 34, zoom: 1.36, target: [C, 4, C + 0.5] } };
}

/** A village in the air: houses on slabs on single tall pillars, galleries from house to house, a spiral stair down to an island. */
function skyVillage(): Made {
  const b = island('sky-village', 4402, (x, z) => {
    const d = dist(x, z, 23, 23);
    return d < 3.6 ? 2 : d < 7.2 ? 1 : 0;
  });
  const roll = dice(4402);
  const L = 11; // the level the stair lands on
  // The stair tower: a tower, and round it a spiral of steps hanging in the air.
  const round: [number, number][] = [[22, 22], [23, 22], [24, 22], [24, 23], [24, 24], [23, 24], [22, 24], [22, 23]];
  b.tower(23, 23, { floors: L + 4, color: 5 });
  for (let i = 1; i <= L - 2; i++) {
    const [sx, sz] = round[i % 8]!;
    b.block('marble', sx, 1 + i, sz, { color: 0 });
  }
  for (let i = 0; i < L - 2; i++) {
    const [sx, sz] = round[i % 8]!;
    b.block('stairs', sx, 2 + i, sz);
  }
  // The platforms, on a grid six apart (a slab of three and a gap of three): [i, j, the level of its deck].
  const at = (i: number): number => 23 + 6 * i;
  const plats: [number, number, number][] = [
    [0, -1, L], [-1, -1, 12], [1, -1, 10], [0, -2, 12], [-2, -1, 13], [-1, 0, 11], [-1, 1, 10], [0, 1, 9], [1, 0, 9], [2, 0, 8], [-1, 2, 9], [2, -1, 9], [1, -2, 11], [-2, 0, 12],
  ];
  const find = (i: number, j: number): number => plats.findIndex(([pi, pj]) => pi === i && pj === j);
  for (const [i, j, top] of plats) {
    const px = at(i), pz = at(j);
    for (let y = b.ground(px, pz); y < top - 2; y++) b.block('pillar', px, y, pz);
    // A cross of marble under the slab: every square of it then hangs from the one pillar by brackets
    // (a slab laid straight on the pillar grows a leg of its own under each corner).
    b.block('marble', px, top - 2, pz, { color: 0 });
    for (const [dx, dz] of DIRS) b.block('marble', px + dx, top - 2, pz + dz, { color: 0 });
    each(px - 1, pz - 1, px + 1, pz + 1, (mx, mz) => b.block('marble', mx, top - 1, mz, { color: 0 }));
  }
  // A gallery joins each pair of neighbours, at the first floor of the higher one: the house at each end rises a storey above it.
  const arms = plats.map(() => new Map<string, number>());
  const links: [number, number, number, number, number][] = [];
  plats.forEach(([i, j, top], n) => {
    for (const [di, dj] of [[1, 0], [0, 1]] as const) {
      const m = find(i + di, j + dj);
      if (m < 0) continue;
      const y = Math.max(top, plats[m]![2]);
      arms[n]!.set(`${di},${dj}`, y + 2 - top);
      arms[m]!.set(`${-di},${-dj}`, y + 2 - plats[m]![2]);
      links.push([at(i) + di * 2, at(j) + dj * 2, di, dj, y]);
    }
  });
  plats.forEach(([i, j], n) => {
    const px = at(i), pz = at(j);
    const color = [2, 4, 0, 3, 6, 1, 5, 7][n % 8]!;
    let tallest = 1;
    for (const [dir, floors] of arms[n]!) {
      const [di, dj] = dir.split(',').map(Number) as [number, number];
      styled(b, px + di, pz + dj, 0, color, floors);
      tallest = Math.max(tallest, floors);
    }
    styled(b, px, pz, 0, color, tallest + (roll() < 0.5 ? 1 : 0));
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) if (roll() < 0.45) b.put('tree', px + cx, pz + cz);
  });
  for (const [x0, z0, di, dj, y] of links) for (let s = 0; s < 3; s++) b.block('arch', x0 + di * s, y, z0 + dj * s);
  // The bridge from the head of the stair.
  for (let z = 19; z <= 21; z++) b.block('arch', 23, L - 1, z);
  // Below: a landing stage, a path to the foot of the stair, a few trees.
  for (let z = 31; z <= 34; z++) b.block('dock', 23, 0, z);
  b.path(23, 28, 23, 30).put('stairs', 23, 27).path([23, 26], [23, 25], [21, 25], [21, 22]);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) > 0 && b.onTerrain(x, z) === b.ground(x, z) && roll() < 0.14) attempt(() => b.put('tree', x, z));
  });
  return { b, camera: { yaw: 45, pitch: 24, zoom: 1.42, target: [C - 1, 8, C - 1] } };
}

/** A ring of sand round a lagoon: palms, bungalows on stilts over the water, a lighthouse at the channel. */
function atoll(): Made {
  const off = (a: number, at: number): number => Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at)));
  const PASS = 0.95; // the way in, toward the camera's right
  // An oval lying across the picture: u runs along the screen, v toward the camera.
  const polar = (x: number, z: number): [number, number] => {
    const u = (x - C - (z - C)) * Math.SQRT1_2, v = (x - C + (z - C)) * Math.SQRT1_2;
    const a = Math.atan2(v, u);
    return [a, Math.hypot(u / 17.2, v / 14.6) * (1 + 0.035 * Math.sin(a * 3 + 0.8) + 0.03 * Math.sin(a * 5 + 2))];
  };
  const b = island('atoll', 4403, (x, z) => {
    if (dist(x, z, 27, 27) < 1.3) return 1; // a sandbank in the lagoon
    const [a, r] = polar(x, z);
    const half = 0.078 + 0.022 * Math.sin(a * 2 + 2.4);
    if (Math.abs(r - 1) > half) return 0;
    if (off(a, PASS) < 0.13 || off(a, -1.2) < 0.07) return 0;
    return 1;
  });
  const roll = dice(4403);
  const hut = (x: number, z: number): void => {
    if (b.ground(x, z) !== 0 || b.onTerrain(x, z) !== 0) return;
    b.block('dock', x, 0, z);
    styled(b, x, z, 2, Math.floor(roll() * 8));
  };
  // The bungalows: a boardwalk out from the west shore to a long bar, a hut on stilts at every other step.
  let x0 = LO;
  while (b.ground(x0, 22) === 0) x0++;
  while (b.ground(x0, 22) !== 0) x0++;
  for (let x = x0; x <= 20; x++) b.block('dock', x, 0, 22);
  for (let z = 16; z <= 28; z++) if (z !== 22) b.block('dock', 20, 0, z);
  for (let x = x0 + 2; x <= 18; x += 2) {
    hut(x, 21);
    hut(x, 23);
  }
  for (let z = 16; z <= 28; z += 2) hut(21, z);
  for (const z of [17, 19, 25, 27]) hut(19, z);
  // A fishing stage inside the south shore.
  let z0 = HI;
  while (b.ground(26, z0) === 0) z0--;
  while (b.ground(26, z0) !== 0) z0--;
  for (let z = z0 - 3; z <= z0; z++) b.block('dock', 26, 0, z);
  hut(25, z0 - 2);
  hut(27, z0 - 3);
  // The lighthouse on the far lip of the channel, and the keeper's hut beside it.
  let light: [number, number] | null = null;
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) !== 1) return;
    const [a] = polar(x, z);
    if (a < PASS && off(a, PASS) < 0.24 && (!light || off(a, PASS) < off(polar(light[0], light[1])[0], PASS))) light = [x, z];
  });
  if (!light) throw new Error('atoll: no lip for the lighthouse');
  const [lx, lz] = light as [number, number];
  b.stack('lighthouse', lx, lz, { floors: 5 });
  for (const [dx, dz] of DIRS) if (b.ground(lx + dx, lz + dz) === 1 && attempt(() => styled(b, lx + dx, lz + dz, 2, 5))) break;
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) !== 1 || b.onTerrain(x, z) !== 1) return;
    if (roll() < 0.42) b.put('tree', x, z);
  });
  return { b, camera: { yaw: 45, pitch: 44, zoom: 1.28, target: [C, 0, C] } };
}

/** One islet, one cottage, and a zigzag boardwalk across the whole empty sea to a lighthouse. */
function longPier(): Made {
  const b = island('long-pier', 4404, (x, z) => (dist(x, z, 6, 39) < 1.9 ? 1 : 0));
  styled(b, 5, 39, 3, 5);
  styled(b, 6, 39, 3, 5);
  b.put('tree', 5, 38).put('tree', 7, 40);
  // Corner to corner, four columns to a leg and less at the far end: a ship needs a longer straight quay
  // than that to come alongside, so none ever does and the sea stays empty.
  let x = 7, z = 39;
  const to = (tx: number, tz: number): void => {
    while (x !== tx || z !== tz) {
      if (x !== tx) x += Math.sign(tx - x);
      else z += Math.sign(tz - z);
      b.block('dock', x, 0, z);
    }
  };
  for (let n = 1; n <= 9; n++) {
    to(7 + 4 * n, z);
    to(x, n < 9 ? 39 - 4 * n : z - 2);
  }
  b.stack('lighthouse', x, z, { floors: 6 });
  return { b, camera: { yaw: 45, pitch: 40, zoom: 1.06, target: [C + 0.5, 0, C - 0.5] } };
}

export const WATER: readonly Recipe[] = [
  { id: 'rice-terraces', title: 'Rice terraces', make: riceTerraces },
  { id: 'sky-village', title: 'Sky village', make: skyVillage },
  { id: 'atoll', title: 'Atoll', make: atoll },
  { id: 'long-pier', title: 'Long pier', make: longPier },
];
