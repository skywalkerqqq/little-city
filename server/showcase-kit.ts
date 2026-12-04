// The kit the showcase towns are built with (server/showcase.ts and the files beside it). Owner: Forum.
//
// A town is an island of a given shape (island(): the height of every shapeable column, laid over a
// generator-2 seed as World.terrainEdits) and pieces placed through the scenario TownBuilder, which
// only takes what the game's own canApply allows: so every town is one a player could have built.

import { columnIndex, SIZE_X, SIZE_Z } from '@/core/grid';
import type { CameraPose } from '@/render/api';
import { TownBuilder } from '@/scenario/builder';
import { editsWith, islandOf, LAND_BORDER } from '@/terrain/land';
import { generateTerrain } from '@/terrain/terrain';
import { emptyWorld } from '@/world/world';
import type { World } from '@/core/world';

export interface ShowcaseTown {
  id: string;
  /** The post's caption: one word. */
  title: string;
  /** The name it is posted under (a player of their own on the forum). */
  author: string;
  code: string;
  /** Where the post's picture is taken from. */
  camera: CameraPose;
  /** The season and weather the picture is taken in (summer under a clear sky when not given). */
  season?: 'spring' | 'summer' | 'autumn' | 'winter';
  weather?: 'clear' | 'snow';
  /** The time of day the picture is taken at (held there while the town is on screen); day when not given. */
  time?: 'day' | 'dusk' | 'night' | 'dawn';
  blocks: number;
}

/** The first and last column a player may shape (the outer five stay sea). */
export const LO = LAND_BORDER;
export const HI = SIZE_X - LAND_BORDER - 1;
/** The middle of the map, between columns 23 and 24. */
export const C = (SIZE_X - 1) / 2;

export const dist = (x: number, z: number, cx = C, cz = C): number => Math.hypot(x - cx, z - cz);
/** Square distance from the middle: 0.5 for the four middle columns, 18.5 for the outermost shapeable ring. */
export const ring = (x: number, z: number): number => Math.max(Math.abs(x - C), Math.abs(z - C));

/** A small seeded generator, so a town is the same every time. */
export function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** An empty island of the given shape: `height(x, z)` (0 = sea, up to 10) for every shapeable column. */
export function island(name: string, seed: number, height: (x: number, z: number) => number): TownBuilder {
  const base = generateTerrain(seed, 2);
  const heights = new Map<number, number>();
  for (let z = 0; z < SIZE_Z; z++) {
    for (let x = 0; x < SIZE_X; x++) {
      const inside = x >= LO && x <= HI && z >= LO && z <= HI;
      if (!inside) {
        if (base.height[columnIndex(x, z)] !== 0) throw new Error(`${name}: seed ${seed} has land in the sea border`);
        continue;
      }
      heights.set(columnIndex(x, z), Math.max(0, Math.min(10, Math.round(height(x, z)))));
    }
  }
  const edits = editsWith(base, undefined, heights);
  const empty = emptyWorld(seed, 2);
  const world: World = edits ? { ...empty, terrainEdits: edits } : empty;
  return new TownBuilder(world, islandOf(world, base), name);
}

export const each = (x0: number, z0: number, x1: number, z1: number, f: (x: number, z: number) => void): void => {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) f(x, z);
};

/** Tries a step; a refused one is skipped (for scattering, where a spot may be taken). */
export const attempt = (f: () => void): boolean => {
  try {
    f();
    return true;
  } catch {
    return false;
  }
};

export interface Made {
  b: TownBuilder;
  camera: CameraPose;
  season?: ShowcaseTown['season'];
  weather?: ShowcaseTown['weather'];
  time?: ShowcaseTown['time'];
}
export interface Recipe {
  id: string;
  title: string;
  make(): Made;
}

export const TOP: Pick<CameraPose, 'yaw' | 'pitch'> = { yaw: 0, pitch: 85 };
