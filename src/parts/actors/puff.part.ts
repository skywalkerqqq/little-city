// A puff: the one soft round thing that smoke (L02), landing dust (F01) and
// the pop of a removed piece (F04) are all made of. A fat ball with two
// smaller lobes, one ink group, so it is outlined once like a drawn cloud.
//
// Frame: centred on the origin, about 1 across (radius 0.5); whoever spawns
// it scales it. `look` picks one of a few shapes so a plume is not one stamp.

import { airborne } from '@/gen/airborne';
import { definePart } from '@/gen/api';
import { PATTERN, type MeshBuilder } from '@/gen/mesh';
import { rand } from '@/core/rand';
import { SPRING } from '@/parts/props/spring-festival';
import { PALETTE } from '@/style/palette';
import { ball, mistPuff, twoSided } from './kit';

/** Firecrackers' red paper (and a few gold flecks), the bits thrown in a ball about 1 across. */
function paperPuff(b: MeshBuilder, look: number): void {
  // Self-lit (the flash lights it; the firecrackers fade it as it falls), so at night it is red, not soot.
  b.setPattern(airborne(PATTERN.glow)).setInk('paper');
  for (let i = 0; i < 18; i++) {
    const r = (k: string): number => rand(look, 'paper', i, k);
    const a = r('a') * Math.PI * 2, u = r('u') * 2 - 1, d = 0.15 + 0.35 * Math.sqrt(r('d'));
    const x = Math.cos(a) * Math.sqrt(1 - u * u) * d, y = u * d * 0.7, z = Math.sin(a) * Math.sqrt(1 - u * u) * d;
    const t = r('t') * Math.PI, w = 0.06, h = 0.04;
    const cx = Math.cos(t), sx = Math.sin(t);
    b.setColor(i % 6 === 5 ? SPRING.gold : i % 2 ? SPRING.red : SPRING.redDark);
    twoSided(b, [
      [x - w * cx, y - h, z - w * sx],
      [x + w * cx, y - h * 0.6, z + w * sx],
      [x + w * cx, y + h, z + w * sx],
      [x - w * cx, y + h * 0.6, z - w * sx],
    ]);
  }
}

/** Lobe layouts: [x, y, z, radius] beside the main ball of radius 0.4. */
const LOBES: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[0.26, -0.06, 0.05, 0.27], [-0.22, 0.1, -0.08, 0.24]],
  [[-0.27, -0.08, 0.02, 0.26], [0.2, 0.14, 0.1, 0.22]],
  [[0.05, 0.2, 0.2, 0.25], [-0.1, -0.12, -0.24, 0.26]],
  [[0.24, 0.12, -0.1, 0.24]],
];

export default definePart({
  actor: 'puff',
  build(item, ctx) {
    const b = ctx.mesh();
    const variant = item.variant ?? 'smoke';
    const look = Math.abs(Math.round(item.params?.look ?? 0)) % LOBES.length;
    if (variant === 'paper') {
      paperPuff(b, look);
      return { mesh: b.build(), animated: true };
    }
    if (variant === 'mist') {
      mistPuff(b, look);
      return { mesh: b.build(), animated: true };
    }
    b.setColor(variant === 'dust' ? PALETTE.path : PALETTE.white).setInk('puff');
    // Coarse on purpose: a big town has several hundred puffs in the air, and the pen line does the drawing.
    ball(b, 0, 0, 0, 0.4, 0.37, 0.4, 8, 4);
    for (const [x, y, z, r] of LOBES[look]!) ball(b, x, y, z, r, r * 0.92, r, 6, 3);
    return { mesh: b.build(), animated: true };
  },
});
