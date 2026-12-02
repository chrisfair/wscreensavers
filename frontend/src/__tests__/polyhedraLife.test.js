import { describe, it, expect } from 'vitest';
import {
  PLATONIC_SOLIDS,
  cellIndex,
  createEmptyGrid,
  seedGrid,
  stepPlatonicLife,
  orderedCellColor
} from '../savers/polyhedraLife.js';

// Helper: place `count` neighbors of `kindId` around center (2,2,2) in a 5x5x5 grid.
function placeLikeNeighbors(grid, size, kindId, count) {
  let placed = 0;
  for (let dz = -1; dz <= 1 && placed < count; dz++) {
    for (let dy = -1; dy <= 1 && placed < count; dy++) {
      for (let dx = -1; dx <= 1 && placed < count; dx++) {
        if (dx === 0 && dy === 0 && dz === 0) continue;
        grid[cellIndex(2 + dx, 2 + dy, 2 + dz, size)] = kindId;
        placed++;
      }
    }
  }
}

describe('Platonic Life 3D cellular automaton', () => {
  it('defines all 5 Platonic solids ordered from 4 to 20 faces with ordered base hues', () => {
    expect(PLATONIC_SOLIDS.map(s => s.faces)).toEqual([4, 6, 8, 12, 20]);
    for (let i = 1; i < PLATONIC_SOLIDS.length; i++) {
      expect(PLATONIC_SOLIDS[i].baseHue).toBeGreaterThan(PLATONIC_SOLIDS[i - 1].baseHue);
    }
  });

  it('enforces exact n-2 reproduce, n-1 stasis (no reproduce), and n+ death for every Platonic solid', () => {
    const size = 5;
    const center = cellIndex(2, 2, 2, size);

    for (const solid of PLATONIC_SOLIDS) {
      const n = solid.faces;

      // 1. Empty cell with exactly n - 2 like-kind neighbors -> REPRODUCES
      const gBirth = createEmptyGrid(size);
      placeLikeNeighbors(gBirth, size, solid.id, n - 2);
      expect(stepPlatonicLife(gBirth, size).next[center]).toBe(solid.id);

      // 2. Empty cell with n - 1 like-kind neighbors -> DOES NOT REPRODUCE
      const gNoBirth = createEmptyGrid(size);
      placeLikeNeighbors(gNoBirth, size, solid.id, n - 1);
      expect(stepPlatonicLife(gNoBirth, size).next[center]).toBe(0);

      // 3. Live cell with n - 1 like-kind neighbors -> SURVIVES (stasis)
      const gSurvive = createEmptyGrid(size);
      gSurvive[center] = solid.id;
      placeLikeNeighbors(gSurvive, size, solid.id, n - 1);
      expect(stepPlatonicLife(gSurvive, size).next[center]).toBe(solid.id);

      // 4. Live cell with n like-kind neighbors -> DIES
      const gDie = createEmptyGrid(size);
      gDie[center] = solid.id;
      placeLikeNeighbors(gDie, size, solid.id, n);
      expect(stepPlatonicLife(gDie, size).next[center]).toBe(0);
    }
  });

  it('counts only like-kind neighbors when checking reproduction and overcrowding', () => {
    const size = 5;
    const center = cellIndex(2, 2, 2, size);
    const grid = createEmptyGrid(size);
    // Tetrahedron (id=1, n=4) needs 2 tetrahedra to reproduce; place 1 tetrahedron + 3 cubes
    grid[cellIndex(1, 2, 2, size)] = 1;
    grid[cellIndex(3, 2, 2, size)] = 2;
    grid[cellIndex(2, 1, 2, size)] = 2;
    grid[cellIndex(2, 3, 2, size)] = 2;
    expect(stepPlatonicLife(grid, size).next[center]).toBe(0);
  });

  it('varies colors in an ordered monotonic progression across space', () => {
    const size = 10;
    let prevHue = -1;
    for (let i = 0; i < size; i++) {
      const c = orderedCellColor(3, i, i, i, size, 'spectral', 0);
      expect(c.h).toBeGreaterThan(prevHue);
      prevHue = c.h;
    }
  });

  it('seeds viable random and mixed colonies', () => {
    const { grid, activeSolid } = seedGrid(8, 'random');
    expect(activeSolid).toBeTruthy();
    expect(grid.some(v => v === activeSolid.id)).toBe(true);

    const mixed = seedGrid(8, 'mixed');
    expect(mixed.activeSolid).toBeNull();
    const kinds = new Set(Array.from(mixed.grid).filter(v => v > 0));
    expect(kinds.size).toBeGreaterThanOrEqual(3);
  });
});
