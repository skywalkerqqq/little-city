// The Spring Festival's firecrackers go off by the doors while the festival is up (more after dark), and
// never at midwinter or out of season.

import { afterEach, describe, expect, test } from 'vitest';
import { resolveTown } from '@/resolve/index';
import { flatTerrain, TownBuilder } from '@/scenario';
import { setFestivalStyle, type FestivalStyle } from '@/style/festival-style';
import { emptyWorld } from '@/world/world';
import feedback from '../feedback/feedback.system';
import fxSystem from '../fx/fx.system';
import { createLife } from '../runtime';
import type { Season } from '../season';
import { createSignals } from '../signals';
import { recordingStage, step } from '../testing/stage';
import festival from './festival.system';
import { nextBurst } from './firecrackers';

const terrain = flatTerrain(7);
function street() {
  const b = new TownBuilder(emptyWorld(7), terrain);
  b.path(8, 10, 16, 10);
  for (let i = 0; i < 4; i++) b.house(8 + i * 2, 9, { w: 2, floors: 2 }).house(8 + i * 2, 11, { w: 2, floors: 2 });
  return resolveTown(b.world, terrain);
}

/** Bits of red paper thrown in `seconds` of life. */
function paper(style: FestivalStyle, season: Season | 'festival', time: 'day' | 'night', seconds = 20): number {
  setFestivalStyle(style);
  const t = street();
  const rec = recordingStage(t);
  const signals = createSignals(7);
  signals.holdSeason(season);
  signals.hold(time);
  const life = createLife(rec.stage, signals, { behaviours: [], systems: [fxSystem, feedback, festival] });
  life.sync(t);
  step(life, signals, seconds);
  return rec.spawned.filter((r) => r.spec && 'actor' in r.spec && r.spec.actor === 'puff' && r.spec.variant === 'paper').length;
}

afterEach(() => setFestivalStyle('midwinter'));

describe('firecrackers', () => {
  test('go off at the Spring Festival, by day and more after dark', () => {
    expect(paper('spring', 'festival', 'night')).toBeGreaterThan(0);
    expect(paper('spring', 'festival', 'day')).toBeGreaterThan(0);
  });

  test('never at midwinter, never out of season', () => {
    expect(paper('midwinter', 'festival', 'night')).toBe(0);
    for (const s of ['spring', 'summer', 'autumn', 'winter'] as const) expect(paper('spring', s, 'night'), s).toBe(0);
  });

  test('a burst every second or two after dark, half as often by day', () => {
    for (let n = 0; n < 50; n++) {
      const dark = nextBurst(3, n, true);
      expect(dark).toBeGreaterThanOrEqual(0.7);
      expect(dark).toBeLessThanOrEqual(2.6);
      expect(nextBurst(3, n, false)).toBeCloseTo(dark * 2);
    }
  });
});
