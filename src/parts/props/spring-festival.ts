// The Spring Festival's look for the festival's props (src/style/festival-style.ts): the same props D35
// places, the same frames, drawn the Chinese New Year way.
//
//   festival-lights  red lanterns: a pair under the eaves on every open side of a house's top storey,
//                    and a string of them across streets and round squares
//   wreath           red couplets either side of the door with a banner over it, 福 on the door turned
//                    upside down (福到了), and a string of firecrackers hanging beside it
//   festival-tree    a lantern tree: a red pole on a stone foot, tiers of arms each hung with a lantern,
//                    a big lantern and a gold finial at the top
//   snowman          as it is (the children build one whatever the festival)
//
// The lanterns' bodies are PATTERN.glow, lit through param a as the bulbs are (the festival system), so
// they glow red at dusk and their halo takes their colour.
//
// Not *.part.ts: the parts registry (src/gen/discover.ts) asks `springPart` for the festival's props
// while the page keeps the Spring Festival, and the midwinter parts otherwise.

import { DIR4 } from '@/core/grid';
import { compose, rotationY, rotationZ, translation, type Vec3 } from '@/core/mat4';
import { hash, rand } from '@/core/rand';
import type { PartContext, PartEnv, PartOutput, PartRegistry } from '@/gen/api';
import { FOLIAGE } from '@/gen/foliage';
import { MeshBuilder, PATTERN } from '@/gen/mesh';
import type { Prop, PropOf } from '@/resolve/plan';
import { wallInSocket } from '@/parts/openings/door-leaf';
import { festivalStyle } from '@/style/festival-style';
import { PALETTE } from '@/style/palette';
import { lump, rngOf, tube } from './kit';

/** Chinese red (a step deeper than the palette's coral, or it reads as salmon) and the gold that goes with it. */
export const SPRING = {
  red: '#e2453a',
  redDark: '#b8322c',
  gold: '#ffcf4d',
} as const;

/** A wall stands this far inside its cell line; eaves reach 0.12 past it. */
const WALL = 0.43;

/**
 * A round red lantern hanging from (x, top, z): a short cord, a gold cap, the glowing body `r` across,
 * a gold foot and a tassel. Returns the y of the tassel's end.
 */
export function redLantern(b: MeshBuilder, x: number, top: number, z: number, r: number, cord = r * 0.5): number {
  const h = r * 0.82;
  const cy = top - cord - r * 0.14 - h;
  // Lean on purpose: a big town hangs a few hundred of these, and the pen line does the drawing.
  b.with({ color: PALETTE.ink, pattern: PATTERN.none, ink: 'cord' }, () => tube(b, [[x, top, z], [x, cy + h, z]], Math.max(0.004, r * 0.06), { seg: 3 }));
  b.with({ color: SPRING.gold, pattern: PATTERN.metal, ink: 'lantern-cap' }, () => {
    // Only the caps' outer ends are closed: the other ends are inside the body.
    b.at(translation(x, cy + h * 0.86, z), () => b.lathe([[r * 0.5, 0], [r * 0.46, r * 0.16]], { segments: 6, capTop: true }));
    b.at(translation(x, cy - h * 0.86 - r * 0.14, z), () => b.lathe([[r * 0.42, 0], [r * 0.46, r * 0.14]], { segments: 6, capBottom: true }));
  });
  b.with({ color: SPRING.red, pattern: PATTERN.glow, edge: FOLIAGE.bulb, ink: 'lantern' }, () => lump(b, x, cy, z, r, h, r, { seg: 7, rings: 4 }));
  const end = cy - h - r * 0.14 - r * 0.75;
  b.with({ color: SPRING.gold, pattern: PATTERN.none, ink: 'tassel' }, () => tube(b, [[x, cy - h - r * 0.12, z], [x, end, z]], [r * 0.1, r * 0.22], { seg: 3, capEnd: true }));
  return end;
}

/** A sagging cord from a to b hung with red lanterns about every `gap`. */
function lanternString(b: MeshBuilder, a: Vec3, c: Vec3, sag: number, gap: number, r: number): void {
  const at = (t: number): Vec3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t];
  b.with({ color: SPRING.redDark, pattern: PATTERN.none, ink: 'wire' }, () => {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 8; i++) pts.push(at(i / 8));
    tube(b, pts, 0.006, { seg: 3 });
  });
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n);
    redLantern(b, x, y, z, r, r * 0.35);
  }
}

/** Lanterns under the eaves (two a side), or a string of them across a street or round a square. */
function springLights(item: PropOf<'festival-lights'>, ctx: PartContext): PartOutput {
  const b = ctx.mesh();
  if (item.variant === 'eave') {
    const faces = item.params?.faces ?? 4;
    const y = 0.66 - 0.8;
    for (let d = 0; d < 4; d++) {
      if (!(faces & (1 << d))) continue;
      const [dx, dz] = DIR4[d]!;
      const ox = -dz, oz = dx;
      const out = WALL + 0.1;
      // A red valance along the eave, the pair of lanterns hanging from it.
      b.with({ color: SPRING.red, pattern: PATTERN.cloth, ink: 'valance' }, () =>
        tube(b, [[dx * out - ox * 0.46, y + 0.005, dz * out - oz * 0.46], [dx * out + ox * 0.46, y + 0.005, dz * out + oz * 0.46]], 0.016, { seg: 4 }),
      );
      for (const s of [-0.25, 0.25]) redLantern(b, dx * out + ox * s, y, dz * out + oz * s, 0.085, 0.025);
    }
    return { mesh: b.build() };
  }
  const span = Math.max(0.4, ctx.span);
  const y0 = -(item.params?.drop ?? 0);
  lanternString(b, [0, y0, 0], [span, y0, 0], 0.04 * span + 0.03, 0.34, 0.068);
  return { mesh: b.build() };
}

/** A flat slab from (x0, y0) to (x1, y1) on the wall frame's face at z, `t` thick. */
function slab(b: MeshBuilder, x0: number, y0: number, x1: number, y1: number, z: number, t = 0.008): void {
  b.box([x0, y0, z], [x1, y1, z + t]);
}

/** A mark painted on a slab: one face, toward +Z (nobody sees the back of a door's paper). */
function mark(b: MeshBuilder, x: number, y: number, z: number, half: number): void {
  b.quad([x - half, y - half, z], [x + half, y - half, z], [x + half, y + half, z], [x - half, y + half, z]);
}

/**
 * The door: couplets either side, the banner over it, 福 upside down on the door, and a string of
 * firecrackers hanging on the right of it (the doorstep's pots and lantern stand on the left). Frame:
 * the door's socket, as the wreath's.
 */
function springDoor(item: PropOf<'wreath'>, ctx: PartContext): PartOutput {
  const b = ctx.mesh();
  const r = rngOf(ctx.seed ^ ((item.params?.look ?? 0) * 17));
  b.at(wallInSocket('plain', item.params?.steps ?? 0), () => {
    const z = 0.05;
    // The couplets and the banner: red paper with gold characters.
    b.with({ color: SPRING.red, pattern: PATTERN.none, ink: 'couplets' }, () => {
      for (const x of [-0.2, 0.2]) slab(b, x - 0.032, 0.08, x + 0.032, 0.47, z);
      slab(b, -0.17, 0.53, 0.17, 0.585, z);
    });
    b.with({ color: SPRING.gold, pattern: PATTERN.none, ink: 'characters' }, () => {
      for (const x of [-0.2, 0.2]) for (let i = 0; i < 5; i++) mark(b, x, 0.12 + i * 0.075, z + 0.0085, 0.013);
      for (let i = 0; i < 4; i++) mark(b, -0.105 + i * 0.07, 0.5575, z + 0.0085, 0.013);
    });
    // 福 on a red diamond, on the door's leaf.
    b.at(compose(translation(0, 0.34, 0.058), rotationZ(Math.PI / 4)), () => {
      b.with({ color: SPRING.red, pattern: PATTERN.none, ink: 'fu' }, () => slab(b, -0.05, -0.05, 0.05, 0.05, 0, 0.006));
      b.with({ color: SPRING.gold, pattern: PATTERN.none, ink: 'fu-mark' }, () => {
        mark(b, 0, 0, 0.0065, 0.026);
      });
    });
    // The firecrackers: a braid of little red tubes down a cord, a gold knot at the top.
    const fx = 0.29, fz = 0.1, top = 0.56, bottom = 0.17;
    b.with({ color: SPRING.redDark, pattern: PATTERN.none, ink: 'fuse' }, () => tube(b, [[fx, top, fz], [fx, bottom, fz]], 0.005, { seg: 3 }));
    b.with({ color: SPRING.gold, pattern: PATTERN.none, ink: 'knot' }, () => lump(b, fx, top + 0.005, fz, 0.022, 0.018, 0.022, { seg: 6, rings: 3 }));
    b.with({ color: SPRING.red, pattern: PATTERN.none, ink: 'crackers' }, () => {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const y = top - 0.03 - ((top - 0.03 - bottom) * i) / (n - 1);
        const turn = (i % 2) * (Math.PI / 2) + r('twist') * 0.4;
        for (const s of [-1, 1]) {
          const ex = Math.cos(turn) * s, ez = Math.sin(turn) * s;
          tube(b, [[fx + ex * 0.008, y, fz + ez * 0.008], [fx + ex * 0.042, y - 0.022, fz + ez * 0.042]], 0.0095, { seg: 3, capEnd: true });
        }
      }
    });
  });
  return { mesh: b.build() };
}

/**
 * The lantern tree: a red pole on a stone foot with five tiers of arms, a lantern hung from each arm's
 * end, a big lantern at the top under a gold finial. Frame: as the festival tree (a square's cell top;
 * it stands at that cell's north-west corner).
 */
function lanternTree(item: PropOf<'festival-tree'>, ctx: PartContext): PartOutput {
  const b = ctx.mesh();
  const r = rngOf(ctx.seed ^ ((item.params?.look ?? 0) * 7));
  b.push(compose(translation(-0.5, -0.8, -0.5), rotationY(r('turn') * Math.PI)));
  b.with({ color: PALETTE.stone, pattern: PATTERN.none, ink: 'foot' }, () =>
    b.lathe([[0.3, 0], [0.3, 0.1], [0.22, 0.14], [0.14, 0.16], [0.1, 0.24]], { segments: 8, smooth: false, capTop: true }),
  );
  const H = 2.4;
  b.with({ color: SPRING.redDark, pattern: PATTERN.planks, ink: 'pole' }, () => tube(b, [[0, 0.2, 0], [0, H, 0]], [0.06, 0.045], { seg: 7 }));
  // Tiers of short red arms, the lanterns big and close so the whole reads as a cone of red.
  const tiers = [
    { y: 0.78, reach: 0.6, n: 10, size: 0.115 },
    { y: 1.12, reach: 0.52, n: 9, size: 0.11 },
    { y: 1.44, reach: 0.43, n: 8, size: 0.1 },
    { y: 1.74, reach: 0.34, n: 7, size: 0.092 },
    { y: 2.02, reach: 0.25, n: 5, size: 0.085 },
  ];
  for (const [k, t] of tiers.entries()) {
    const a0 = k * 0.37;
    for (let i = 0; i < t.n; i++) {
      const a = a0 + (i / t.n) * Math.PI * 2;
      const ex = Math.cos(a) * t.reach, ez = Math.sin(a) * t.reach;
      // The arm curls up at its end, the lantern hangs from the tip.
      b.with({ color: SPRING.redDark, pattern: PATTERN.none, ink: `arm${k}` }, () =>
        tube(b, [[0, t.y - 0.03, 0], [ex * 0.6, t.y, ez * 0.6], [ex, t.y + 0.04, ez]], 0.014, { seg: 4 }),
      );
      b.with({ color: SPRING.gold, pattern: PATTERN.metal, ink: `tip${k}` }, () => lump(b, ex, t.y + 0.05, ez, 0.018, 0.018, 0.018, { seg: 5, rings: 3 }));
      redLantern(b, ex, t.y + 0.04, ez, t.size, 0.02);
    }
  }
  // The crown: a big lantern on top of the pole, a gold finial above it.
  b.with({ color: SPRING.gold, pattern: PATTERN.metal, ink: 'crown' }, () => b.at(translation(0, H - 0.02, 0), () => b.lathe([[0.12, 0], [0.08, 0.05]], { segments: 8, capTop: true, capBottom: true })));
  b.with({ color: SPRING.red, pattern: PATTERN.glow, edge: FOLIAGE.bulb, ink: 'crown-lantern' }, () => lump(b, 0, H + 0.19, 0, 0.17, 0.145, 0.17, { seg: 10, rings: 6 }));
  b.with({ color: SPRING.gold, pattern: PATTERN.glow, ink: 'finial' }, () => {
    b.at(translation(0, H + 0.33, 0), () => b.lathe([[0.09, 0], [0.08, 0.03]], { segments: 8, capTop: true, capBottom: true }));
    lump(b, 0, H + 0.44, 0, 0.05, 0.07, 0.05, { seg: 6, rings: 4 });
  });
  b.pop();
  return { mesh: b.build() };
}

/** The Spring Festival's drawing for a prop, or null where it is drawn as at midwinter. */
export function springPart(item: Prop, ctx: PartContext): PartOutput | null {
  if (item.type === 'festival-lights') return springLights(item as PropOf<'festival-lights'>, ctx);
  if (item.type === 'wreath') return springDoor(item as PropOf<'wreath'>, ctx);
  if (item.type === 'festival-tree') return lanternTree(item as PropOf<'festival-tree'>, ctx);
  return null;
}

/**
 * The registry with the festival's props drawn in the page's festival style (asked at each drawing, so
 * a page that picks its language after the registry is made still gets its own festival).
 */
export function withFestivalStyle(reg: PartRegistry): PartRegistry {
  // The context a part would get from the registry: rebuilt here because the registry's own is private.
  const wrapped: PartRegistry = {
    ...reg,
    prop(item, env) {
      if (festivalStyle() === 'spring' && SPRING_TYPES.has(item.type)) {
        const ctx = contextFor(item, env, wrapped);
        const out = springPart(item, ctx);
        if (out) return out;
      }
      return reg.prop(item, env);
    },
  };
  return wrapped;
}

const SPRING_TYPES: ReadonlySet<string> = new Set(['festival-lights', 'wreath', 'festival-tree']);

/** The same context createPartRegistry (src/gen/api.ts) gives a part: the same seed, so the same draws. */
function contextFor(item: Prop, env: PartEnv, parts: PartRegistry): PartContext {
  const seed = hash(env.structure ? env.structure.seed : env.plan.world.seed, item.id);
  return { plan: env.plan, structure: env.structure, seed, rand: (...p) => rand(seed, ...p), span: env.span ?? 0, mesh: () => new MeshBuilder({ ink: item.id }), parts };
}
