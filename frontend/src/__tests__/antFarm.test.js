import { describe, it, expect, vi } from 'vitest';
import {
  CELL_AIR,
  CELL_SAND,
  CELL_TUNNEL,
  CELL_MOUND,
  CELL_FOOD,
  CELL_BROOD,
  HABITAT_THEMES,
  createAntFarmState,
  depositSurfaceMound,
  spawnSurfaceFood,
  stepAntFarm,
  createAntFarm
} from '../savers/antFarm.js';
import { hasNativeSaver, createSaverInstance } from '../savers/index.js';

function createMock2DContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 120 })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic'
  };
}

describe('Classic Ant Farm Screensaver', () => {
  it('is registered in SAVER_FACTORIES as antfarm', () => {
    expect(hasNativeSaver('antfarm')).toBe(true);
    expect(hasNativeSaver('xss_antfarm')).toBe(true);
  });

  it('exposes all 4 classic habitat themes', () => {
    expect(Object.keys(HABITAT_THEMES)).toEqual(
      expect.arrayContaining(['classic_green', 'amber_sand', 'midnight_gel', 'woodland_oak'])
    );
  });

  it('initializes stratified sand, starter tunnels, queen, brood, and surface mounds', () => {
    const state = createAntFarmState({ colonySize: 36 });
    expect(state.ants.length).toBe(36);
    expect(state.ants[0].role).toBe('queen');
    expect(state.excavated).toBeGreaterThan(0);
    expect(state.broodCount).toBeGreaterThan(0);
    expect(state.foodStored).toBeGreaterThan(0);
    expect(state.grainsHauled).toBeGreaterThan(0);

    let hasSand = false;
    let hasTunnel = false;
    let hasMound = false;
    let hasBrood = false;
    let hasFood = false;
    for (let i = 0; i < state.grid.length; i++) {
      const c = state.grid[i];
      if (c === CELL_SAND) hasSand = true;
      if (c === CELL_TUNNEL) hasTunnel = true;
      if (c === CELL_MOUND) hasMound = true;
      if (c === CELL_BROOD) hasBrood = true;
      if (c === CELL_FOOD) hasFood = true;
    }
    expect(hasSand).toBe(true);
    expect(hasTunnel).toBe(true);
    expect(hasMound).toBe(true);
    expect(hasBrood).toBe(true);
    expect(hasFood).toBe(true);
    expect(state.grid[0]).toBe(CELL_AIR);
  });

  it('deposits surface mounds and spawns surface food crumbs', () => {
    const state = createAntFarmState({ colonySize: 24 });
    const prevGrains = state.grainsHauled;
    expect(depositSurfaceMound(state, state.entrances[0])).toBe(true);
    expect(state.grainsHauled).toBe(prevGrains + 1);

    const prevFoodCount = state.surfaceFood.length;
    expect(spawnSurfaceFood(state, Math.floor(state.cols * 0.6))).toBe(true);
    expect(state.surfaceFood.length).toBe(prevFoodCount + 1);
  });

  it('excavates additional tunnels as workers step over time', () => {
    const state = createAntFarmState({ colonySize: 48 });
    const initialExcavated = state.excavated;
    for (let i = 0; i < 180; i++) {
      stepAntFarm(state, 0.05, { colonySize: 48, digSpeed: 1.8 });
    }
    expect(state.excavated).toBeGreaterThan(initialExcavated);
  });

  it('renders cleanly across all habitat themes and handles resize/destroy', () => {
    const ctx = createMock2DContext();
    const canvas = {
      width: 1280,
      height: 720,
      getContext: vi.fn(() => ctx)
    };

    const themes = Object.keys(HABITAT_THEMES);
    let currentTheme = themes[0];
    const instance = createSaverInstance('antfarm', canvas, () => ({
      habitatTheme: currentTheme,
      colonySize: 30,
      digSpeed: 1.2,
      showFarmhouse: true,
      showHud: true
    }));

    expect(typeof instance.render).toBe('function');
    expect(typeof instance.resize).toBe('function');
    expect(typeof instance.destroy).toBe('function');

    for (const t of themes) {
      currentTheme = t;
      instance.render(0.033);
    }

    instance.resize(1920, 1080);
    instance.render(0.033);
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(ctx.fillText).toHaveBeenCalled();

    instance.destroy();

    // Direct factory check with default params
    const direct = createAntFarm(canvas);
    direct.render(0.016);
    direct.destroy();
  });
});
