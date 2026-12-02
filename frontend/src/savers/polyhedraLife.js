// Platonic Life 3D — 3D Conway's Game of Life with Rotating Platonic Polyhedra
// Rules per Platonic solid of n faces (n in {4, 6, 8, 12, 20}):
//   - Like-kind neighbors counted in the 26-cell 3D toroidal Moore neighborhood.
//   - Exactly n - 2 like-kind neighbors: reproduces into empty cells & survives.
//   - Exactly n - 1 like-kind neighbors: survives in stasis (does NOT reproduce).
//   - n or more like-kind neighbors: dies of overcrowding (fewer than n - 2 dies of isolation).
// Colors vary across species and 3D lattice coordinates in a smooth ordered progression.

import * as THREE from 'three';

export const PLATONIC_SOLIDS = [
  { id: 1, key: 'tetrahedron', name: 'Tetrahedron', faces: 4, baseHue: 0 / 360, radius: 0.44 },
  { id: 2, key: 'cube', name: 'Cube', faces: 6, baseHue: 52 / 360, radius: 0.38 },
  { id: 3, key: 'octahedron', name: 'Octahedron', faces: 8, baseHue: 142 / 360, radius: 0.43 },
  { id: 4, key: 'dodecahedron', name: 'Dodecahedron', faces: 12, baseHue: 206 / 360, radius: 0.40 },
  { id: 5, key: 'icosahedron', name: 'Icosahedron', faces: 20, baseHue: 276 / 360, radius: 0.41 }
];

export const SOLID_BY_ID = new Map(PLATONIC_SOLIDS.map(s => [s.id, s]));
export const SOLID_BY_KEY = new Map(PLATONIC_SOLIDS.map(s => [s.key, s]));

export function cellIndex(x, y, z, size) {
  return (z * size + y) * size + x;
}

export function createEmptyGrid(size) {
  return new Uint8Array(size * size * size);
}

export function pickRandomSolid(excludeId = 0, rng = Math.random) {
  const candidates = PLATONIC_SOLIDS.filter(s => s.id !== excludeId);
  return candidates[Math.floor(rng() * candidates.length)] || PLATONIC_SOLIDS[0];
}

// Compute an ordered HSL color { h, s, l } that progresses smoothly across species
// and along the 3D spatial diagonal (x + y + z).
export function orderedCellColor(kindId, x, y, z, size, palette = 'spectral', generationShift = 0) {
  const solid = SOLID_BY_ID.get(kindId) || PLATONIC_SOLIDS[0];
  const maxDiag = Math.max(1, 3 * (size - 1));
  const diagT = (x + y + z) / maxDiag; // 0.0 -> 1.0 ordered along the 3D diagonal
  const layerT = size > 1 ? y / (size - 1) : 0.5;
  const shift = (generationShift % 1 + 1) % 1;

  if (palette === 'thermal') {
    // Ordered infrared -> crimson -> amber -> gold -> cyan -> indigo
    const h = (0.0 + diagT * 0.72 + (solid.id - 1) * 0.04 + shift * 0.08) % 1;
    const s = 0.86;
    const l = 0.44 + layerT * 0.16;
    return { h, s, l };
  }
  if (palette === 'aurora') {
    // Ordered emerald -> teal -> azure -> violet -> rose
    const h = (0.38 + diagT * 0.46 + (solid.id - 1) * 0.045 + shift * 0.08) % 1;
    const s = 0.84;
    const l = 0.45 + layerT * 0.17;
    return { h, s, l };
  }
  if (palette === 'prism') {
    // Full ordered 360-degree rainbow sweep strictly along the 3D diagonal
    const h = (diagT * 0.88 + (solid.id - 1) * 0.03 + shift * 0.12) % 1;
    const s = 0.90;
    const l = 0.48 + layerT * 0.12;
    return { h, s, l };
  }

  // Default 'spectral': each Platonic solid anchors its ordered spectral band,
  // and cells within the lattice progress smoothly in hue & lightness along (x + y + z).
  const h = (solid.baseHue + diagT * 0.16 + shift * 0.06) % 1;
  const s = 0.84 + diagT * 0.10;
  const l = 0.43 + diagT * 0.18;
  return { h, s, l };
}

// Seed a 3D lattice with density calibrated to the solid's reproduction threshold (n - 2) / 26
// so even high-face solids (dodecahedron n=12, icosahedron n=20) immediately burst with life.
export function seedGrid(size, mode = 'random', prevSolidId = 0, rng = Math.random) {
  const grid = createEmptyGrid(size);
  const total = size * size * size;

  if (mode === 'mixed') {
    // Divide the 3D space into coherent regions so like-kind clusters can reach n - 2
    // and interact along their boundaries.
    const chosen = [
      PLATONIC_SOLIDS[0], // 4
      PLATONIC_SOLIDS[1], // 6
      PLATONIC_SOLIDS[2], // 8
      PLATONIC_SOLIDS[3], // 12
      PLATONIC_SOLIDS[4]  // 20
    ];
    for (let z = 0; z < size; z++) {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const regionIdx = Math.min(
            chosen.length - 1,
            Math.floor(((x + y + z) / Math.max(1, 3 * size)) * chosen.length)
          );
          const solid = chosen[regionIdx];
          const targetDensity = Math.min(0.82, Math.max(0.16, (solid.faces - 1.6) / 26));
          if (rng() < targetDensity) {
            grid[cellIndex(x, y, z, size)] = solid.id;
          }
        }
      }
    }
    return { grid, activeSolid: null };
  }

  const solid = SOLID_BY_KEY.get(mode) || pickRandomSolid(prevSolidId, rng);
  // Calibrate initial fill around (n - 1.7) / 26 so a rich wave of cells hit n-2 (birth)
  // and n-1 (stasis) while dense pockets hit n (overcrowding death).
  const density = Math.min(0.80, Math.max(0.14, (solid.faces - 1.7) / 26));
  const half = (size - 1) * 0.5;
  const maxR = Math.sqrt(3) * half;

  let alive = 0;
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Gentle radial falloff for smaller-n solids so they form floating 3D islands
        const dx = x - half;
        const dy = y - half;
        const dz = z - half;
        const distNorm = maxR > 0 ? Math.sqrt(dx * dx + dy * dy + dz * dz) / maxR : 0;
        const localP = solid.faces <= 8 ? density * (1.28 - 0.52 * distNorm) : density;
        if (rng() < localP) {
          grid[cellIndex(x, y, z, size)] = solid.id;
          alive++;
        }
      }
    }
  }

  // Guarantee a viable seed even for tiny grids
  if (alive < solid.faces) {
    for (let i = 0; i < total && alive < solid.faces + 2; i++) {
      if (grid[i] === 0) {
        grid[i] = solid.id;
        alive++;
      }
    }
  }

  return { grid, activeSolid: solid };
}

// Advance one generation under the Platonic Life 3D rules:
//   - Like-kind neighbors count c_k in the 26-cell toroidal Moore neighborhood.
//   - Live cell of kind k (n faces):
//       c_k >= n     -> dies (overcrowding)
//       c_k === n-1  -> survives (stasis, does not reproduce)
//       c_k === n-2  -> survives (fertile)
//       c_k < n-2    -> dies (isolation)
//   - Empty cell:
//       reproduces kind k iff c_k === n - 2 (at least n-2 to reproduce; n-1 does not reproduce; >=n dies).
export function stepPlatonicLife(grid, size) {
  const next = createEmptyGrid(size);
  const counts = new Uint8Array(6); // indexed by species id 1..5
  let aliveCount = 0;
  let births = 0;
  let deaths = 0;
  let changed = 0;

  for (let z = 0; z < size; z++) {
    const zm = (z + size - 1) % size;
    const zp = (z + 1) % size;
    for (let y = 0; y < size; y++) {
      const ym = (y + size - 1) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x + size - 1) % size;
        const xp = (x + 1) % size;
        const idx = cellIndex(x, y, z, size);
        const cur = grid[idx];

        counts[1] = 0;
        counts[2] = 0;
        counts[3] = 0;
        counts[4] = 0;
        counts[5] = 0;

        // 26-cell Moore neighborhood
        const zs = [zm, z, zp];
        const ys = [ym, y, yp];
        const xs = [xm, x, xp];
        for (let iz = 0; iz < 3; iz++) {
          const nz = zs[iz];
          for (let iy = 0; iy < 3; iy++) {
            const ny = ys[iy];
            for (let ix = 0; ix < 3; ix++) {
              if (ix === 1 && iy === 1 && iz === 1) continue;
              const v = grid[(nz * size + ny) * size + xs[ix]];
              if (v > 0) counts[v]++;
            }
          }
        }

        if (cur > 0) {
          const solid = SOLID_BY_ID.get(cur);
          const n = solid ? solid.faces : 6;
          const like = counts[cur];
          // Survives at n - 2 (fertile) or n - 1 (stasis); dies at >= n or < n - 2.
          if (like === n - 2 || like === n - 1) {
            next[idx] = cur;
            aliveCount++;
          } else {
            deaths++;
            changed++;
          }
        } else {
          // Empty cell: reproduces species k iff like-kind neighbors === n - 2
          // (n - 1 will NOT reproduce, >= n dies).
          let born = 0;
          for (let k = PLATONIC_SOLIDS.length - 1; k >= 0; k--) {
            const solid = PLATONIC_SOLIDS[k];
            if (counts[solid.id] === solid.faces - 2) {
              born = solid.id;
              break;
            }
          }
          if (born > 0) {
            next[idx] = born;
            aliveCount++;
            births++;
            changed++;
          }
        }
      }
    }
  }

  return { next, aliveCount, births, deaths, changed };
}

function buildGeometryForSolid(solid) {
  switch (solid.key) {
    case 'tetrahedron':
      return new THREE.TetrahedronGeometry(solid.radius, 0);
    case 'cube': {
      const s = solid.radius * 1.48;
      return new THREE.BoxGeometry(s, s, s);
    }
    case 'octahedron':
      return new THREE.OctahedronGeometry(solid.radius, 0);
    case 'dodecahedron':
      return new THREE.DodecahedronGeometry(solid.radius, 0);
    case 'icosahedron':
    default:
      return new THREE.IcosahedronGeometry(solid.radius, 0);
  }
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function createPolyhedraLife(canvas, getParams) {
  let curW = canvas.width;
  let curH = canvas.height;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070f);
  scene.fog = new THREE.FogExp2(0x05070f, 0.022);

  const camera = new THREE.PerspectiveCamera(46, curW / Math.max(1, curH), 0.1, 160);
  camera.position.set(12, 10, 16);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(curW, curH, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // 2D HUD Overlay
  let hudCanvas = null;
  let hudCtx = null;
  const parent = canvas.parentElement;
  if (parent) {
    hudCanvas = document.createElement('canvas');
    hudCanvas.className = 'polyhedra-hud-overlay';
    hudCanvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:5;';
    hudCanvas.width = curW;
    hudCanvas.height = curH;
    parent.appendChild(hudCanvas);
    hudCtx = hudCanvas.getContext('2d');
  }

  // Lighting for crisp crystal facets
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.55));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
  keyLight.position.set(14, 22, 16);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
  rimLight.position.set(-16, -8, -14);
  scene.add(rimLight);

  const accentLight = new THREE.PointLight(0xf472b6, 1.1, 40);
  accentLight.position.set(0, 12, -10);
  scene.add(accentLight);

  // Subtle starfield dust in the background
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 24 + Math.random() * 40;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.14, transparent: true, opacity: 0.48 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Lattice container & wireframe bounding box
  const latticeGroup = new THREE.Group();
  scene.add(latticeGroup);

  let cageLine = null;
  const instancedMeshes = new Map();
  const solidGeos = new Map();
  const sharedMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.28,
    flatShading: true
  });

  // Simulation & animation state
  let gridSize = 10;
  let activeMode = 'random';
  let activeSolid = PLATONIC_SOLIDS[0];
  let grid = createEmptyGrid(gridSize);
  let displayKind = createEmptyGrid(gridSize);
  let scales = new Float32Array(gridSize * gridSize * gridSize);
  let rotPhases = new Float32Array(gridSize * gridSize * gridSize * 3);
  let generation = 0;
  let aliveCount = 0;
  let lastBirths = 0;
  let lastDeaths = 0;
  let stagnantTicks = 0;
  let stepAccum = 0;
  let elapsed = 0;
  let orbitAngle = 0.45;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  function rebuildLatticeResources(newSize) {
    // Clean old instanced meshes & cage
    for (const mesh of instancedMeshes.values()) {
      latticeGroup.remove(mesh);
      mesh.dispose();
    }
    instancedMeshes.clear();
    for (const geo of solidGeos.values()) {
      geo.dispose();
    }
    solidGeos.clear();
    if (cageLine) {
      latticeGroup.remove(cageLine);
      cageLine.geometry.dispose();
      cageLine.material.dispose();
      cageLine = null;
    }

    gridSize = newSize;
    const total = gridSize * gridSize * gridSize;

    for (const solid of PLATONIC_SOLIDS) {
      const geo = buildGeometryForSolid(solid);
      solidGeos.set(solid.id, geo);
      const im = new THREE.InstancedMesh(geo, sharedMaterial, total);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
      latticeGroup.add(im);
      instancedMeshes.set(solid.id, im);
    }

    const spacing = 1.18;
    const span = gridSize * spacing;
    const boxGeo = new THREE.BoxGeometry(span, span, span);
    const edges = new THREE.EdgesGeometry(boxGeo);
    boxGeo.dispose();
    cageLine = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35 })
    );
    latticeGroup.add(cageLine);

    scales = new Float32Array(total);
    rotPhases = new Float32Array(total * 3);
    for (let i = 0; i < total; i++) {
      rotPhases[i * 3] = Math.random() * Math.PI * 2;
      rotPhases[i * 3 + 1] = Math.random() * Math.PI * 2;
      rotPhases[i * 3 + 2] = (0.45 + Math.random() * 0.7) * (Math.random() < 0.5 ? 1 : -1);
    }
    displayKind = createEmptyGrid(gridSize);
  }

  function resetColony(mode) {
    activeMode = mode;
    const prevId = activeSolid ? activeSolid.id : 0;
    const seeded = seedGrid(gridSize, mode, prevId);
    grid = seeded.grid;
    activeSolid = seeded.activeSolid;
    displayKind.set(grid);
    generation = 0;
    stagnantTicks = 0;
    lastBirths = 0;
    lastDeaths = 0;
    aliveCount = 0;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] > 0) {
        scales[i] = 0.05;
        aliveCount++;
      } else {
        scales[i] = 0;
      }
    }
  }

  rebuildLatticeResources(gridSize);
  resetColony('random');

  return {
    resize(newW, newH) {
      curW = Math.max(1, newW);
      curH = Math.max(1, newH);
      camera.aspect = curW / curH;
      camera.updateProjectionMatrix();
      renderer.setSize(curW, curH, false);
      if (hudCanvas) {
        hudCanvas.width = curW;
        hudCanvas.height = curH;
      }
    },

    destroy() {
      if (hudCanvas && hudCanvas.parentElement) {
        hudCanvas.parentElement.removeChild(hudCanvas);
        hudCanvas = null;
        hudCtx = null;
      }
      for (const mesh of instancedMeshes.values()) {
        mesh.dispose();
      }
      for (const geo of solidGeos.values()) {
        geo.dispose();
      }
      sharedMaterial.dispose();
      starGeo.dispose();
      starMat.dispose();
      if (cageLine) {
        cageLine.geometry.dispose();
        cageLine.material.dispose();
      }
      renderer.dispose();
    },

    render(dt) {
      const clampedDt = Math.min(0.1, Math.max(0.001, dt || 0.016));
      elapsed += clampedDt;

      const p = getParams ? getParams() : {};
      const speed = Number(p.speed ?? 1.0);
      const rotSpeed = Number(p.rotationSpeed ?? 1.0);
      const reqSize = Math.max(6, Math.min(12, Math.round(Number(p.gridSize ?? 10))));
      const reqMode = p.polyhedron || 'random';
      const colorOrder = p.colorOrder || 'spectral';
      const showHud = p.showHud !== false;

      if (reqSize !== gridSize) {
        rebuildLatticeResources(reqSize);
        resetColony(reqMode);
      } else if (reqMode !== activeMode) {
        resetColony(reqMode);
      }

      // Advance cellular automaton generation
      const stepInterval = Math.max(0.18, 0.85 / Math.max(0.2, speed));
      stepAccum += clampedDt;
      if (stepAccum >= stepInterval) {
        stepAccum -= stepInterval;
        const res = stepPlatonicLife(grid, gridSize);
        grid = res.next;
        aliveCount = res.aliveCount;
        lastBirths = res.births;
        lastDeaths = res.deaths;
        generation++;

        for (let i = 0; i < grid.length; i++) {
          if (grid[i] > 0) {
            displayKind[i] = grid[i];
          }
        }

        if (res.changed === 0 || aliveCount === 0) {
          stagnantTicks++;
        } else {
          stagnantTicks = 0;
        }

        // Auto-cycle to a fresh random Platonic solid when colony dies out, freezes, or matures
        const maxGens = reqMode === 'random' ? 28 : 60;
        if (aliveCount === 0 || stagnantTicks >= 3 || generation >= maxGens) {
          resetColony(reqMode);
        }
      }

      // Smoothly animate scale & 3D rotation of every active/fading polyhedron
      const spacing = 1.18;
      const offset = (gridSize - 1) * 0.5;
      const scaleRate = Math.min(1, clampedDt * 6.5 * Math.max(0.5, speed));
      const writeCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      const genShift = elapsed * 0.015;

      for (let z = 0; z < gridSize; z++) {
        for (let y = 0; y < gridSize; y++) {
          for (let x = 0; x < gridSize; x++) {
            const idx = cellIndex(x, y, z, gridSize);
            const target = grid[idx] > 0 ? 1.0 : 0.0;
            scales[idx] += (target - scales[idx]) * scaleRate;

            if (scales[idx] < 0.02) {
              scales[idx] = 0;
              if (target === 0) displayKind[idx] = 0;
              continue;
            }

            const kindId = displayKind[idx];
            if (!kindId) continue;
            const im = instancedMeshes.get(kindId);
            if (!im) continue;

            const px = (x - offset) * spacing;
            const py = (y - offset) * spacing;
            const pz = (z - offset) * spacing;

            const spin = elapsed * 0.9 * rotSpeed * rotPhases[idx * 3 + 2];
            dummy.position.set(px, py, pz);
            dummy.rotation.set(
              rotPhases[idx * 3] + spin,
              rotPhases[idx * 3 + 1] + spin * 0.73,
              spin * 0.35
            );
            const s = scales[idx];
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();

            const slot = writeCounts[kindId]++;
            im.setMatrixAt(slot, dummy.matrix);

            const hsl = orderedCellColor(kindId, x, y, z, gridSize, colorOrder, genShift);
            tmpColor.setHSL(hsl.h, hsl.s, hsl.l);
            im.setColorAt(slot, tmpColor);
          }
        }
      }

      for (const solid of PLATONIC_SOLIDS) {
        const im = instancedMeshes.get(solid.id);
        if (!im) continue;
        im.count = writeCounts[solid.id];
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }

      // Orbital camera around the 3D lattice
      orbitAngle += clampedDt * 0.16 * Math.max(0.2, rotSpeed);
      const camRadius = gridSize * 1.68;
      camera.position.set(
        Math.cos(orbitAngle) * camRadius,
        Math.sin(orbitAngle * 0.45) * (gridSize * 0.72) + 2.2,
        Math.sin(orbitAngle) * camRadius
      );
      camera.lookAt(0, 0, 0);
      stars.rotation.y += clampedDt * 0.012;

      renderer.render(scene, camera);

      // Minimal HUD overlay
      if (hudCtx) {
        hudCtx.clearRect(0, 0, curW, curH);
        if (showHud) {
          hudCtx.save();
          const pad = 28;
          const solidLabel = activeSolid
            ? `${activeSolid.name.toUpperCase()} · ${activeSolid.faces} FACES`
            : 'ALL 5 PLATONIC SOLIDS (4–20 FACES)';
          const ruleLabel = activeSolid
            ? `Reproduce: ${activeSolid.faces - 2}  ·  Stasis: ${activeSolid.faces - 1}  ·  Die: ${activeSolid.faces}+`
            : 'Per-Solid Rule: Reproduce n−2  ·  Stasis n−1  ·  Die n+';
          const statsLabel = `GEN ${generation}  ·  ALIVE ${aliveCount}  ·  +${lastBirths} / −${lastDeaths}`;

          hudCtx.font = '800 13px "JetBrains Mono", monospace';
          const w1 = hudCtx.measureText(solidLabel).width;
          hudCtx.font = '600 11px "JetBrains Mono", monospace';
          const w2 = hudCtx.measureText(ruleLabel).width;
          const w3 = hudCtx.measureText(statsLabel).width;
          const boxW = Math.max(w1, w2, w3) + 28;
          const boxH = 72;

          hudCtx.fillStyle = 'rgba(9, 13, 26, 0.78)';
          hudCtx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
          hudCtx.lineWidth = 1.2;
          roundRect(hudCtx, pad, pad, boxW, boxH, 8);
          hudCtx.fill();
          hudCtx.stroke();

          hudCtx.textAlign = 'left';
          hudCtx.font = '800 13px "JetBrains Mono", monospace';
          hudCtx.fillStyle = '#f8fafc';
          hudCtx.fillText(solidLabel, pad + 14, pad + 22);

          hudCtx.font = '600 11px "JetBrains Mono", monospace';
          hudCtx.fillStyle = '#38bdf8';
          hudCtx.fillText(ruleLabel, pad + 14, pad + 42);

          hudCtx.fillStyle = '#94a3b8';
          hudCtx.fillText(statsLabel, pad + 14, pad + 60);
          hudCtx.restore();
        }
      }
    }
  };
}
