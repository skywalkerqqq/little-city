// The Spring Festival's firecrackers (src/style/festival-style.ts). Every door has a string of them
// hanging beside it (src/parts/props/spring-festival.ts); while the festival is up one goes off somewhere
// in the town every second or two after dark (half as often by day): a crackle of flashes running up the string from the
// bottom, red paper flying out and fluttering down, a puff of smoke drifting off.
//
// Drawn with the fx pool (src/life/fx): nothing is meshed after the first burst.

import { multiply, transformPoint, type Mat4Like } from '@/core/mat4';
import { rand } from '@/core/rand';
import { wallInSocket } from '@/parts/openings/door-leaf';
import type { LifeStage, SpawnSpec } from '../api';
import { fxOf } from '../fx/fx';
import { place } from '../motion/pose';

const FLASH: SpawnSpec[] = [{ actor: 'sparkle', params: { look: 0 } }];
const PAPER: SpawnSpec[] = [0, 1, 2, 3].map((look) => ({ actor: 'puff', variant: 'paper', params: { look } }));
const SMOKE: SpawnSpec = { actor: 'puff', variant: 'smoke' };

/** Where the string hangs in the door's wall frame (as the part draws it), its bottom and top. */
const STRING = { x: 0.29, z: 0.1, bottom: 0.17, top: 0.53 } as const;
/** Bangs a string makes, and seconds between them. */
const BANGS = 12;
const GAP = 0.085;
/** Seconds between one door's burst and the next one's somewhere in the town. */
const EVERY = { least: 0.7, most: 2.6 } as const;

/** Seconds until the next burst, the n-th in this town: by day half as often as after dark. Pure. */
export function nextBurst(seed: number, n: number, dark: boolean): number {
  return (EVERY.least + (EVERY.most - EVERY.least) * rand(seed, 'firecrackers', n)) * (dark ? 1 : 2);
}

/** One string of firecrackers going off beside the door whose socket frame is `door` (`steps` up its stoop). */
export function burst(stage: LifeStage, door: Mat4Like, steps: number, seed: number): void {
  const fx = fxOf(stage);
  const wall = multiply(door, wallInSocket('plain', steps));
  for (let i = 0; i < BANGS; i++) {
    const k = i / (BANGS - 1);
    const jitter = (s: string): number => (rand(seed, 'bang', i, s) - 0.5) * 0.05;
    const [x, y, z] = transformPoint(wall, [STRING.x + jitter('x'), STRING.bottom + (STRING.top - STRING.bottom) * k, STRING.z + 0.02 + jitter('z')]);
    const delay = i * GAP + rand(seed, 'bang', i, 't') * 0.03;
    const spin = rand(seed, 'bang', i, 'spin') * Math.PI;
    fx.play(FLASH[0]!, 0.14, (t, m) => {
      const s = 0.34 * (1 - t) + 0.08;
      place(x, y, z, spin, s, s, s, m);
    }, { delay, smooth: true, glow: (t) => 1 - t * 0.6 });
    // The paper flies out, then flutters down to the step.
    const dx = rand(seed, 'bang', i, 'dx') - 0.5, dz = rand(seed, 'bang', i, 'dz') - 0.5;
    const fall = y - (transformPoint(wall, [0, 0, 0])[1] - 0.02);
    fx.play(PAPER[i % PAPER.length]!, 1.3, (t, m) => {
      const out = 1 - (1 - Math.min(1, t * 3)) ** 2;
      const s = 0.06 + 0.3 * out;
      place(x + dx * 0.3 * out, y + 0.05 * out - fall * t * t, z + dz * 0.3 * out, spin + t * 2, s, s, s, m);
    }, { delay, glow: (t) => 0.75 * (1 - t) + 0.1 });
    if (i % 3 === 1) {
      fx.play(SMOKE, 1.4, (t, m) => {
        const s = 0.05 + 0.16 * t;
        place(x + t * 0.12, y + 0.04 + t * 0.35, z, 0, s, s, s, m);
      }, { delay: delay + 0.05 });
    }
  }
}
