// Showcase towns for Global Village: sculpture in marble (see server/showcase.ts). Owner: Forum.

import { C, dice, dist, each, HI, island, LO, type Made, type Recipe } from './showcase-kit';

/** A solid described by a test: is the point (u east, v up, w south) of the figure inside it? Cells, from the middle of its base. */
type Solid = (u: number, v: number, w: number) => boolean;

const ellipsoid = (cu: number, cv: number, cw: number, ru: number, rv: number, rw: number): Solid => (u, v, w) =>
  ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2 + ((w - cw) / rw) ** 2 <= 1;
const any = (...parts: Solid[]): Solid => (u, v, w) => parts.some((p) => p(u, v, w));

/** A cat sitting upright, facing south: a broad body, the head, two ears, forelegs, a tail curled round its right side. */
function catSolid(): Solid {
  const parts: Solid[] = [
    ellipsoid(0, 1, -1.5, 8.6, 11.2, 7.6), // the body, broad at the haunches
    ellipsoid(0, 17.2, 1.4, 5.1, 4.9, 4.4), // the head
  ];
  for (const s of [-1, 1]) {
    // An ear: a thin triangle.
    parts.push((u, v, w) => v >= 21 && v <= 25.6 && Math.abs(w - 1.4) <= 1 && Math.abs(u - s * 3.0) <= 2.4 * (1 - (v - 21) / 5) + 0.3);
    // A foreleg and its paw.
    parts.push((u, v, w) => v <= 8.5 && Math.hypot(u - s * 2.8, w - 6.2) <= 1.7);
    parts.push(ellipsoid(s * 2.8, 0.6, 8.0, 1.9, 1.6, 2.2));
  }
  // The tail: a tube along an arc round the right flank.
  parts.push((u, v, w) => {
    for (let a = -100; a <= 62; a += 4) {
      const r = (a * Math.PI) / 180;
      if (Math.hypot(u - Math.cos(r) * 9.3, v - 1.2, w + 1.5 - Math.sin(r) * 8.6) <= 1.5) return true;
    }
    return false;
  });
  return any(...parts);
}

/** A cat four storeys of houses tall, carved from marble, on a round plinth in a garden. */
function cat(): Made {
  const b = island('cat', 4501, (x, z) => (dist(x, z) <= 18.6 ? 1 : 0));
  const roll = dice(4501);
  // The plinth, two blocks high, in a darker stone so the figure stands apart from it.
  each(LO, LO, HI, HI, (x, z) => {
    if (dist(x, z, C, C + 1) <= 12.2) b.stack('marble', x, z, { floors: 2, color: 7 });
  });
  const inside = catSolid();
  const base = 3; // the first level above the plinth
  // No overhangs: a column is stone from the plinth up to the figure's highest point over it (the game
  // props an overhang up on pillars, which reads as a building and not as a figure).
  const top = new Map<number, number>();
  each(LO, LO, HI, HI, (x, z) => {
    for (let y = 31; y >= base; y--) {
      if (inside(x - C, y - base + 0.5, z - C)) {
        top.set(x + z * 64, y);
        break;
      }
    }
  });
  const whole = (x: number, y: number, z: number): boolean => y >= base && y <= (top.get(x + z * 64) ?? -1);
  // The face, on the front of the head: two eyes cut one block deep, their backs in the darkest stone, and a nose.
  const frontOf = (x: number, y: number): number => {
    for (let z = HI; z >= LO; z--) if (whole(x, y, z)) return z;
    return -1;
  };
  const eyeAt = (x: number, y: number): boolean => (x === 21 || x === 22 || x === 25 || x === 26) && (y === base + 18 || y === base + 19);
  const noseAt = (x: number, y: number): boolean => (x === 23 || x === 24) && y === base + 16;
  const solid = (x: number, y: number, z: number): boolean => whole(x, y, z) && !(eyeAt(x, y) && z === frontOf(x, y));
  for (let y = base; y <= 31; y++) {
    each(LO, LO, HI, HI, (x, z) => {
      if (!solid(x, y, z)) return;
      // Only the skin: a cell with every neighbour inside the figure is left out.
      const buried = solid(x + 1, y, z) && solid(x - 1, y, z) && solid(x, y, z + 1) && solid(x, y, z - 1) && solid(x, y + 1, z) && (y === base || solid(x, y - 1, z));
      if (buried) return;
      const dark = (eyeAt(x, y) && z === frontOf(x, y) - 1) || (noseAt(x, y) && z === frontOf(x, y));
      // Two near-whites turn about, column by column, so the stone stays plain blocks (one colour would
      // merge into a keep, with battlements and arrow slits).
      b.block('marble', x, y, z, { color: dark ? 7 : (x + z) % 2 === 0 ? 0 : 5 });
    });
  }
  // Green eyes: a bush growing in each socket.
  for (const x of [21, 22, 25, 26]) b.block('tree', x, base + 18, frontOf(x, base + 18));
  // The garden round it: a walk, lawns, cypresses, four ways in.
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0 || b.onTerrain(x, z) !== 1) return;
    const d = dist(x, z, C, C + 1);
    const way = Math.abs(x - C) < 1 || Math.abs(z - C - 1) < 1;
    if (d <= 14.2 || (way && dist(x, z) < 17.5)) b.plaza(x, z);
    else if (dist(x, z) < 17.2) {
      b.garden(x, z);
      if (roll() < 0.22) b.put('tree', x, z);
    }
  });
  return { b, camera: { yaw: 6, pitch: 20, zoom: 1.3, target: [C, 12, C] } };
}

/** A sculpture garden: the game's own statues on plinths in rows, an avenue of obelisks and columns, a temple at its head. */
function statues(): Made {
  const b = island('statues', 4502, (x, z) => (dist(x, z) <= 18.8 ? 1 : 0));
  const roll = dice(4502);
  each(LO, LO, HI, HI, (x, z) => {
    if (b.ground(x, z) === 0) return;
    const d = dist(x, z);
    if (d <= 15.6) b.plaza(x, z);
    else if (d <= 17.6) {
      b.garden(x, z);
      if (roll() < 0.4) b.put('tree', x, z);
    }
  });
  // The temple at the head of the avenue: a marble roof on a ring of pillars.
  each(21, 10, 26, 13, (x, z) => {
    if (x === 21 || x === 26 || z === 10 || z === 13) b.stack('pillar', x, z, { floors: 3 });
    b.block('marble', x, 4, z);
  });
  // The avenue: obelisks and columns, taller toward the temple.
  for (let z = 17; z <= 37; z += 4) {
    const tall = z <= 21 ? 6 : z <= 29 ? 5 : 4;
    b.stack('marble', 21, z, { floors: tall }).stack('marble', 26, z, { floors: tall });
  }
  // The plinths: one block each, three squares apart, each carrying its own statue, sundial or urn.
  each(LO, LO, HI, HI, (x, z) => {
    if (dist(x, z) > 14.6 || (x >= 19 && x <= 28) || z < 12) return;
    if ((x - 9) % 3 === 0 && (z - 12) % 3 === 0) b.put('marble', x, z);
  });
  return { b, camera: { yaw: 40, pitch: 34, zoom: 1.45, target: [C, 2, C] } };
}

export const MARBLE: readonly Recipe[] = [
  { id: 'cat', title: 'Cat', make: cat },
  { id: 'statues', title: 'Statues', make: statues },
];
