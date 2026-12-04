// The Spring Festival's look (src/style/festival-style.ts): the same festival props drawn the Chinese
// New Year way for Chinese speakers, sound, glowing where the bulbs glowed, and not much heavier than
// the midwinter ones they stand in for.

import { afterEach, describe, expect, test } from 'vitest';
import { key } from '@/core/grid';
import { findDuplicateFaces, inkGroups, validateMesh } from '@/gen/checks';
import { allParts } from '@/gen/discover';
import { PATTERN, triangleCount } from '@/gen/mesh';
import { resolveTown } from '@/resolve/index';
import type { Prop } from '@/resolve/plan';
import { flatTerrain, TownBuilder } from '@/scenario';
import { festivalStyle, festivalStyleFor, setFestivalStyle } from '@/style/festival-style';
import { emptyWorld } from '@/world/world';

const terrain = flatTerrain(5);
const plan = resolveTown(new TownBuilder(emptyWorld(5), terrain).world, terrain, { rules: [] }).shape;

let serial = 0;
function draw(type: string, variant?: string, params?: object, span = 0) {
  const item = { id: `spring-${type}-${variant ?? ''}-${serial++}`, type, variant, params, at: { cell: key(10, 1, 10), pos: 'c' }, rule: 'test', hash: 0 } as unknown as Prop;
  return allParts().prop(item, { plan, span });
}

/** [type, variant, params, span, triangle budget, most ink groups] */
const CASES: [string, string | undefined, object, number, number, number][] = [
  ['festival-lights', 'eave', { faces: 15, look: 1 }, 0, 850, 9],
  ['festival-lights', 'eave', { faces: 4, look: 2 }, 0, 220, 9],
  ['festival-lights', 'street', { drop: -0.22, look: 3 }, 2, 700, 9],
  ['festival-lights', 'square', { drop: 0.06, look: 4 }, 5, 1600, 9],
  ['wreath', undefined, { steps: 1, look: 5 }, 0, 360, 9],
  ['festival-tree', undefined, { look: 6 }, 0, 5600, 20],
];

afterEach(() => setFestivalStyle('midwinter'));

describe('the Spring Festival', () => {
  test('Chinese speakers get it, everyone else midwinter', () => {
    expect(festivalStyleFor('zh')).toBe('spring');
    for (const l of ['en', 'ja', 'ko', 'es', 'fr', 'pt', 'de', 'tr']) expect(festivalStyleFor(l)).toBe('midwinter');
    expect(festivalStyle()).toBe('midwinter');
  });

  test.each(CASES)('%s/%s %j is sound, lit, in budget', (type, variant, params, span, budget, inks) => {
    setFestivalStyle('spring');
    const out = draw(type, variant, params, span);
    expect(validateMesh(out.mesh)).toEqual([]);
    expect(findDuplicateFaces(out.mesh)).toBe(0);
    if (type !== 'wreath') expect(out.mesh.pattern.includes(PATTERN.glow), 'the lanterns glow').toBe(true);
    expect(triangleCount(out.mesh)).toBeLessThanOrEqual(budget);
    expect(inkGroups(out.mesh).size).toBeLessThanOrEqual(inks);
  });

  test('the same prop is drawn differently in each style, and the snowman stays a snowman', () => {
    for (const [type, variant, params, span] of CASES) {
      setFestivalStyle('midwinter');
      const winter = triangleCount(draw(type, variant, params, span).mesh);
      setFestivalStyle('spring');
      const spring = triangleCount(draw(type, variant, params, span).mesh);
      expect(spring, `${type}/${variant}`).not.toBe(winter);
      if (process.env.LC_COUNTS) console.log(type, variant, 'midwinter', winter, 'spring', spring);
    }
    setFestivalStyle('midwinter');
    const a = triangleCount(draw('snowman', undefined, { look: 1 }).mesh);
    setFestivalStyle('spring');
    expect(triangleCount(draw('snowman', undefined, { look: 1 }).mesh)).toBe(a);
  });
});
