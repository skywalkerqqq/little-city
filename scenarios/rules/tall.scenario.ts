// The world is 64 storeys tall (was 32 until 2026-11-30): towers, houses, a
// lighthouse and a marble column reaching the top level (y = 63), a roof
// garden and fences up there, and a small town at their feet for scale.
// For looking at the top of the world: the view, the shading under the
// towers, fly mode's ceiling and picking at the top.
//
//   npm run shots -- tall --time dusk

import { key, SIZE_Y } from '@/core/grid';
import { scenario } from '@/scenario';

const TOP = SIZE_Y - 1;

export default scenario({
  name: 'tall',
  seed: 6402,
  about: 'Towers, houses, a lighthouse and a marble column up to the top level (63), a roof garden and fences up there, a small town at their feet.',
  build(b) {
    // To the very top: a slim tower, a 2 × 2 house, a marble column with a pillar on it.
    b.tower(24, 22, { floors: TOP, color: 2 });
    b.house(20, 22, { floors: TOP, w: 2, d: 2, color: 4 });
    b.stack('marble', 28, 22, { floors: TOP - 1, color: 1 });
    b.block('pillar', 28, TOP, 22, { color: 1 });
    // A 3 × 3 block of flats 48 storeys tall, with a roof garden fenced round on top.
    b.house(14, 28, { floors: 47, w: 3, d: 3, color: 6 });
    b.garden(14, 28, 16, 30);
    for (let x = 14; x <= 16; x++) b.fenceEdge(x, 28, 'N', 'fence', 48).fenceEdge(x, 30, 'S', 'fence', 48);
    for (let z = 28; z <= 30; z++) b.fenceEdge(14, z, 'W', 'fence', 48).fenceEdge(16, z, 'E', 'fence', 48);
    // A lighthouse on a stepped base, its lantern at the top.
    b.fill('marble', 32, 30, 34, 32, { floors: 20, color: 0 });
    b.stack('lighthouse', 33, 31, { floors: TOP - 20 });
    // And the town at their feet: a street of ordinary houses and trees.
    b.path(10, 26, 38, 26);
    for (let x = 10; x <= 36; x += 3) b.house(x, 24, { floors: 2 + (x % 3) });
    for (let x = 11; x <= 37; x += 4) b.put('tree', x, 34);
  },
  cameras: [
    // The game's opening view, and what Escape (reset view) goes back to.
    { name: 'home', yaw: 45, pitch: 35, zoom: 1.6, target: [24, 1, 24] },
    // What Escape (reset view) goes to for this town on a 1280 × 800 screen: drawn back and lifted to fit the tops.
    { name: 'reset', yaw: 45, pitch: 35, zoom: 0.79, target: [24, 24.2, 24] },
    { name: 'tops', yaw: 30, pitch: 30, zoom: 4, target: [24, 58, 24] },
    { name: 'low', yaw: 200, pitch: 10, zoom: 0.85, target: [24, 30, 24] },
    { name: 'above', yaw: 60, pitch: 80, zoom: 1.6, target: [24, 0, 24] },
    { name: 'dusk', yaw: 135, pitch: 28, zoom: 1.3, target: [24, 24, 26], time: 'dusk' },
    { name: 'night', yaw: 315, pitch: 40, zoom: 1.3, target: [24, 24, 26], time: 'night' },
  ],
  expect(plan, _dressing, check) {
    for (const [x, z] of [[24, 22], [20, 22], [21, 23], [28, 22], [33, 31]] as const) check.ok(plan.kinds.has(key(x, TOP, z)), `something stands at the top level over (${x}, ${z})`);
    check.ok(plan.world.floors.get(key(15, 48, 29)) === 'garden', 'the roof garden on the flats');
    check.ok(plan.world.edges.size >= 12, 'the fences round the roof garden');
  },
});
