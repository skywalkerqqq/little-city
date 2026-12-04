// The world grew from 32 storeys to 64 (2026-11-30). Every town made before
// opens exactly as it was; a town no taller than 32 storeys is still written
// byte for byte as before; a taller one carries everything above level 31 in
// section bit 3, so a build from before says it is from another version, not
// that it is damaged. old-short-links.json holds codes the last 32-storey
// build wrote; legacy-codec5.ts is that build's version 5 codec, frozen.

import { describe, expect, test } from 'vitest';
import { edgeKey, key, keyY, SIZE_Y } from '@/core/grid';
import type { Block, World } from '@/core/world';
import { rand } from '@/core/rand';
import { LEGACY_TOWNS } from '../../scenarios/core/grown-town-legacy';
import { LOW, SECTION_TALL } from './codec5';
import { packRuin } from './damage';
import { fromBase64Url } from './deflate';
import { legacyEncodeTown, worldDigest } from './legacy-codec';
import { legacyDecodeRanged, legacyEncodeRanged } from './legacy-codec5';
import fixtures from './old-short-links.json';
import { decodeTown, encodeRanged, encodeTown, isTall } from './save';

const OTHER_VERSION = 'This town was made by a different version of Little City.';
const DAMAGED = 'This town link is damaged or incomplete.';
const opened = (code: string): World => {
  const r = decodeTown(code);
  if (!r.ok) throw new Error(r.reason);
  return r.world;
};

describe('towns made while the world was 32 storeys tall', () => {
  test('every pinned code opens to exactly the town it was made from, block for block', () => {
    expect(fixtures.links.length).toBeGreaterThan(25);
    for (const f of fixtures.links) {
      for (const code of [f.code, f.ranged]) {
        const w = opened(code);
        expect(worldDigest(w), f.name).toBe(f.digest);
        expect(w.blocks.size, f.name).toBe(f.blocks);
      }
    }
  });

  test('the game\'s grown-town codes open to the same towns as before', () => {
    for (const [n, code] of Object.entries(LEGACY_TOWNS)) {
      const f = fixtures.links.find((l) => l.name === `grown-town-${n} (the legacy town)`)!;
      expect(worldDigest(opened(code)), n).toBe(f.digest);
    }
  });

  test('and is written again byte for byte: the same code, in the same form', () => {
    for (const f of fixtures.links) {
      const w = opened(f.code);
      expect(isTall(w), f.name).toBe(false);
      expect(encodeTown(w), f.name).toBe(f.code);
      expect(encodeRanged(w), f.name).toBe(f.ranged);
    }
  });

  test('any town no taller than 32 storeys comes out of the old and new encoders the same', () => {
    for (let k = 0; k < 40; k++) {
      const w = randomTown(k, LOW);
      expect(isTall(w)).toBe(false);
      const code = encodeRanged(w);
      expect(code, `town ${k}`).toBe(legacyEncodeRanged(w));
      expect(legacyDecodeRanged(code), `town ${k}`).toEqual({ ok: true, world: w });
      expect(decodeTown(code), `town ${k}`).toEqual({ ok: true, world: w });
    }
  });
});

describe('a town taller than 32 storeys', () => {
  const base = opened(fixtures.links.find((l) => l.name.startsWith('grown, styled, reshaped and ruined'))!.code);
  const tall = towerTo(base, SIZE_Y - 1);

  test('round-trips exactly, as version 5, through the link and the old-format fallback', () => {
    expect(isTall(tall)).toBe(true);
    const code = encodeTown(tall);
    expect(code.startsWith('TEMF')).toBe(true);
    expect(decodeTown(code)).toEqual({ ok: true, world: tall });
    for (let k = 0; k < 30; k++) {
      const w = randomTown(100 + k, SIZE_Y);
      expect(decodeTown(encodeTown(w)), `town ${k}`).toEqual({ ok: true, world: w });
    }
  });

  test('is told apart from a damaged one by a build from before: "a different version"', () => {
    expect(legacyDecodeRanged(encodeTown(tall))).toEqual({ ok: false, reason: 'other version' });
    // Whatever is up there: one block, one floor, one fence, at level 32 or at the very top.
    for (const y of [LOW, SIZE_Y - 1]) {
      const one: World[] = [
        { ...base, blocks: new Map(base.blocks).set(key(3, y, 3), { kind: 'marble', color: 1, rot: 0, seq: base.nextSeq }), nextSeq: base.nextSeq + 1 },
        { ...base, floors: new Map(base.floors).set(key(3, y, 3), 'plaza') },
        { ...base, edges: new Map(base.edges).set(edgeKey(3, y, 3, 'S'), 'fence') },
      ];
      for (const w of one) {
        const code = encodeTown(w);
        expect(legacyDecodeRanged(code)).toEqual({ ok: false, reason: 'other version' });
        expect(decodeTown(code)).toEqual({ ok: true, world: w });
      }
    }
    for (let k = 0; k < 30; k++) {
      const w = randomTown(200 + k, SIZE_Y);
      expect(legacyDecodeRanged(encodeTown(w)), `town ${k}`).toEqual(isTall(w) ? { ok: false, reason: 'other version' } : { ok: true, world: w });
    }
    // The section flag is there exactly when something is above level 31: the old decoder reads
    // the code with the flag taken off as the town's lower part.
    const lower = (w: World): World => ({
      ...w,
      blocks: new Map([...w.blocks].filter(([c]) => keyY(c) < LOW)),
      floors: new Map([...w.floors].filter(([c]) => keyY(c) < LOW)),
      edges: new Map([...w.edges].filter(([e]) => keyY(e >> 1) < LOW)),
    });
    expect(encodeRanged(lower(tall))).toBe(legacyEncodeRanged(lower(tall)));
  });

  test('the old deflated form is never written for it, and refused if made', () => {
    for (let k = 0; k < 10; k++) {
      const w = randomTown(300 + k, SIZE_Y);
      if (!isTall(w)) continue;
      expect(fromBase64Url(encodeTown(w).slice(0, 4))![2]).toBe(5);
      expect(decodeTown(legacyEncodeTown(w))).toEqual({ ok: false, reason: DAMAGED });
    }
  });

  test('a damaged or cut-off tall code is refused with a sentence, never thrown', () => {
    const good = encodeTown(tall);
    for (let n = 0; n < good.length; n += 3) {
      const r = decodeTown(good.slice(0, n));
      expect(r.ok).toBe(false);
    }
    // A tall section with nothing in it is not a town any encoder writes.
    expect(decodeTown(encodeRanged(base, SECTION_TALL))).toEqual({ ok: false, reason: DAMAGED });
    // And a section after it that this build does not know is still "a different version".
    expect(decodeTown(encodeRanged(tall, 1 << 4))).toEqual({ ok: false, reason: OTHER_VERSION });
  });
});

/** The town with a tower at (40, 40) and a house beside it up to `top`, the higher storeys damaged and styled, and a floor and fences up there. */
function towerTo(w: World, top: number): World {
  const blocks = new Map(w.blocks);
  let seq = w.nextSeq;
  for (let y = 1; y <= top; y++) {
    blocks.set(key(40, y, 40), { kind: 'tower', color: 3, rot: 0, seq: seq++ });
    const house: Block = { kind: 'house', color: 5, rot: 0, seq: seq++ };
    if (y % 5 === 0) house.style = 2;
    if (y > 50) house.ruin = packRuin({ stage: 2, cause: 'fire', mending: y % 2 === 0, progress: y % 32 });
    blocks.set(key(41, y, 40), house);
  }
  const floors = new Map(w.floors).set(key(42, top, 40), 'plaza').set(key(42, 40, 40), 'garden');
  const edges = new Map(w.edges).set(edgeKey(42, top, 40, 'E'), 'fence').set(edgeKey(42, top, 40, 'S'), 'wall');
  return { ...w, blocks, floors, edges, nextSeq: seq };
}

/** Random blocks, floors and edges (and now and then damage, styles, generator 2) on levels below `top`. */
function randomTown(seed: number, top: number): World {
  const r = (tag: string, i = 0): number => rand(seed, tag, i);
  const blocks = new Map<number, Block>();
  const kinds: Block['kind'][] = ['house', 'tower', 'marble', 'pillar', 'stairs', 'tree', 'auto', 'arch'];
  const n = Math.floor(r('n') * 200);
  let seq = 1;
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r('x', i) * 48), z = Math.floor(r('z', i) * 48);
    const h = Math.floor(r('h', i) * Math.min(top, r('tall') < 0.5 ? top : 12));
    for (let y = Math.max(0, h - 1 - Math.floor(r('run', i) * 6)); y < h; y++) {
      const kind = kinds[Math.floor(r('k', i * 64 + y) * kinds.length)]!;
      const b: Block = { kind, color: Math.floor(r('c', i * 64 + y) * 8), rot: kind === 'stairs' ? (Math.floor(r('rot', i) * 4) as Block['rot']) : 0, seq: seq++ };
      if (kind === 'house' && r('st', i * 64 + y) < 0.2) b.style = 1 + Math.floor(r('sv', i) * 6);
      if (r('ru', i * 64 + y) < 0.05) b.ruin = packRuin({ stage: 3, cause: 'blast', fall: 0 });
      blocks.set(key(x, y, z), b);
    }
  }
  const floors = new Map<number, 'path' | 'plaza' | 'garden' | 'field'>();
  const edges = new Map<number, 'fence' | 'wall'>();
  for (let i = 0; i < 60; i++) {
    const x = Math.floor(r('fx', i) * 47), z = Math.floor(r('fz', i) * 47), y = Math.floor(r('fy', i) * top);
    if (r('fk', i) < 0.6) floors.set(key(x, y, z), (['path', 'plaza', 'garden', 'field'] as const)[i % 4]);
    else edges.set(edgeKey(x, y, z, r('side', i) < 0.5 ? 'E' : 'S'), i % 2 ? 'fence' : 'wall');
  }
  const w: World = { version: 1, seed: (seed * 7919) | 0, nextSeq: seq + Math.floor(r('gap') * 5), blocks, floors, edges };
  return r('gen') < 0.3 ? { ...w, terrainGen: 2 } : w;
}
