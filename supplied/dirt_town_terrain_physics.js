/**
 * Dirt Town - HTML5 Deformable Dirt, Hydrology & Compaction Physics Engine
 * 
 * Simulates real-time terrain digging, bulldozer pushing, pile slumping (angle of repose),
 * roller compaction, water flow/pooling, and mud saturation on a 2D heightmap/voxel grid.
 * 
 * Designed to pair directly with DirtTownAudioEngine (dirt_town_audio.js).
 */

class DirtTownTerrainPhysics {
  constructor(cols = 120, rows = 80, cellSize = 8) {
    this.cols = cols;
    this.rows = rows;
    this.cellSize = cellSize;
    this.size = cols * rows;

    // Layer arrays (stored as height/depth in meters/units)
    this.bedrock = new Float32Array(this.size);      // Indestructible base rock
    this.rock = new Float32Array(this.size);         // Blastable/breakable hard rock
    this.dirt = new Float32Array(this.size);         // Diggable soil/sand/gravel
    this.compaction = new Float32Array(this.size);   // 0.0 (loose) -> 1.0 (packed road)
    this.water = new Float32Array(this.size);        // Standing/flowing water depth
    this.culverts = new Uint8Array(this.size);       // 1 = underground creek pipe installed

    this.bucketLoad = 0;       // Material currently held in excavator/loader bucket
    this.maxBucketLoad = 12.0; // Max capacity
  }

  idx(x, y) {
    return y * this.cols + x;
  }

  inBounds(x, y) {
    return x >= 0 && x < this.cols && y >= 0 && y < this.rows;
  }

  // Total solid ground elevation at (x, y)
  getGroundHeight(x, y) {
    const i = this.idx(x, y);
    return this.bedrock[i] + this.rock[i] + this.dirt[i];
  }

  // Total surface elevation including water
  getSurfaceHeight(x, y) {
    const i = this.idx(x, y);
    return this.bedrock[i] + this.rock[i] + this.dirt[i] + this.water[i];
  }

  // =========================================================================
  // 1. WORLD GENERATION (Valley, River, Swamp & Ore Vein Preset)
  // =========================================================================
  generateValleyMap() {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const i = this.idx(x, y);

        // Rolling hills + central valley + swamp basin
        const hill = Math.sin(x * 0.07) * 2.5 + Math.cos(y * 0.09) * 2.0;
        const swampDip = Math.hypot(x - this.cols * 0.28, y - this.rows * 0.65) < 16 ? -3.2 : 0;
        const quarryRidge = x > this.cols * 0.72 ? (x - this.cols * 0.72) * 0.25 : 0;

        this.bedrock[i] = 4.0 + hill * 0.5;
        this.rock[i] = quarryRidge > 0 ? quarryRidge + Math.random() * 1.2 : 0.4;
        this.dirt[i] = Math.max(0.5, 4.5 + hill + swampDip);
        this.compaction[i] = 0.25;
        this.water[i] = 0;
        this.culverts[i] = 0;

        // Carve a winding river channel and fill low swamp areas with water
        const riverCenterY = this.rows * 0.35 + Math.sin(x * 0.08) * 8;
        if (Math.abs(y - riverCenterY) < 3.5) {
          this.dirt[i] = Math.max(0.2, this.dirt[i] - 2.4);
          this.water[i] = 1.6;
        } else if (swampDip < 0) {
          this.water[i] = 1.1;
        }
      }
    }
  }

  // =========================================================================
  // 2. MACHINERY INTERACTIONS (Excavate, Dump, Dozer Push, Roller, Blast)
  // =========================================================================

  /**
   * Excavator / Wheel Loader Digging
   * Returns amount of dirt scooped into bucket.
   */
  dig(worldX, worldY, radius = 2.5, amount = 1.5, audio = null) {
    const cx = Math.floor(worldX / this.cellSize);
    const cy = Math.floor(worldY / this.cellSize);
    const r = Math.ceil(radius);
    let scooped = 0;

    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (!this.inBounds(x, y)) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;

        const i = this.idx(x, y);
        const spaceLeft = this.maxBucketLoad - this.bucketLoad;
        if (spaceLeft <= 0) break;

        // Compacted dirt is harder to dig
        const hardness = 1.0 - this.compaction[i] * 0.55;
        const falloff = 1.0 - dist / (radius + 0.1);
        const take = Math.min(this.dirt[i], amount * hardness * falloff, spaceLeft);

        if (take > 0.01) {
          this.dirt[i] -= take;
          this.compaction[i] = Math.max(0, this.compaction[i] - 0.3);
          this.bucketLoad += take;
          scooped += take;
        }
      }
    }

    if (scooped > 0.05 && audio) {
      audio.play('dirt_scoop', Math.min(1.2, scooped * 0.5));
    }
    return scooped;
  }

  /**
   * Dump material from bucket or articulated hauler bed
   */
  dump(worldX, worldY, radius = 2.5, releaseAmount = null, audio = null) {
    const cx = Math.floor(worldX / this.cellSize);
    const cy = Math.floor(worldY / this.cellSize);
    const r = Math.ceil(radius);
    const toDump = releaseAmount !== null ? releaseAmount : this.bucketLoad;
    if (toDump <= 0.01) return 0;

    let cells = [];
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (this.inBounds(x, y) && Math.hypot(dx, dy) <= radius) {
          cells.push(this.idx(x, y));
        }
      }
    }

    if (cells.length === 0) return 0;
    const perCell = toDump / cells.length;
    for (const i of cells) {
      this.dirt[i] += perCell;
      // Newly dumped dirt starts completely loose
      this.compaction[i] = 0.0;
    }

    if (releaseAmount === null) this.bucketLoad = 0;
    if (audio) audio.play('gravel_dump', 0.9);
    return toDump;
  }

  /**
   * Crawler Dozer Blade Push & Grade Stick Auto-Leveling
   * Pushes dirt from blade position forward in direction (dirX, dirY).
   */
  dozerPush(worldX, worldY, dirX, dirY, bladeWidth = 3.5, targetGradeHeight = null, audio = null) {
    const cx = Math.floor(worldX / this.cellSize);
    const cy = Math.floor(worldY / this.cellSize);
    const len = Math.hypot(dirX, dirY) || 1;
    const nx = dirX / len;
    const ny = dirY / len;
    // Perpendicular vector across blade width
    const px = -ny;
    const py = nx;

    let movedTotal = 0;
    const halfW = Math.floor(bladeWidth / 2);

    for (let w = -halfW; w <= halfW; w++) {
      const sx = Math.round(cx + px * w);
      const sy = Math.round(cy + py * w);
      const tx = Math.round(sx + nx * 1.5);
      const ty = Math.round(sy + ny * 1.5);

      if (!this.inBounds(sx, sy) || !this.inBounds(tx, ty)) continue;

      const si = this.idx(sx, sy);
      const ti = this.idx(tx, ty);
      const currentH = this.getGroundHeight(sx, sy);

      // Cut above target grade (or shave top loose layer if free-blading)
      let cut = 0;
      if (targetGradeHeight !== null) {
        if (currentH > targetGradeHeight) {
          cut = Math.min(this.dirt[si], (currentH - targetGradeHeight) * 0.65);
        }
      } else {
        cut = Math.min(this.dirt[si], 0.35 * (1.0 - this.compaction[si] * 0.5));
      }

      if (cut > 0.01) {
        this.dirt[si] -= cut;
        this.dirt[ti] += cut;
        this.compaction[ti] = 0.05;
        movedTotal += cut;
      }
    }

    if (movedTotal > 0.08 && audio) {
      audio.play('blade_scrape', Math.min(1.0, movedTotal * 0.6));
    }
    return movedTotal;
  }

  /**
   * Single Drum Roller Compaction
   * Increases compaction (0 -> 1) and slightly compresses loose dirt height.
   */
  compact(worldX, worldY, radius = 2.5, audio = null) {
    const cx = Math.floor(worldX / this.cellSize);
    const cy = Math.floor(worldY / this.cellSize);
    const r = Math.ceil(radius);
    let compacted = false;

    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (!this.inBounds(x, y) || Math.hypot(dx, dy) > radius) continue;
        const i = this.idx(x, y);

        if (this.compaction[i] < 0.98 && this.dirt[i] > 0.1) {
          const delta = (1.0 - this.compaction[i]) * 0.25;
          this.compaction[i] = Math.min(1.0, this.compaction[i] + delta);
          // Soil settles slightly as air gaps are crushed out
          this.dirt[i] = Math.max(0.1, this.dirt[i] - delta * 0.12);
          compacted = true;
        }
      }
    }

    if (compacted && audio && Math.random() < 0.25) {
      audio.play('roller_thud', 0.7);
    }
  }

  /**
   * Quarry Explosives: Shatters solid rock layer into loose haulable dirt/rubble
   */
  blastRock(worldX, worldY, radius = 5.0, audio = null) {
    const cx = Math.floor(worldX / this.cellSize);
    const cy = Math.floor(worldY / this.cellSize);
    const r = Math.ceil(radius);

    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (!this.inBounds(x, y)) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;

        const i = this.idx(x, y);
        const factor = 1.0 - dist / radius;
        const shattered = this.rock[i] * factor;
        this.rock[i] -= shattered;
        // Blasted rock expands in volume (swell factor ~1.35x)
        this.dirt[i] += shattered * 1.35;
        this.compaction[i] = 0.0;
      }
    }
    if (audio) audio.play('explosion', 1.0);
  }

  /**
   * Place underground Creek Pipe (Culvert) so water flows through road embankments
   */
  placeCulvert(worldX, worldY) {
    const x = Math.floor(worldX / this.cellSize);
    const y = Math.floor(worldY / this.cellSize);
    if (this.inBounds(x, y)) {
      this.culverts[this.idx(x, y)] = 1;
    }
  }

  // =========================================================================
  // 3. REAL-TIME SIMULATION STEP (Angle of Repose Slumping & Water Flow)
  // =========================================================================
  step(dt = 0.016) {
    this._simulateSoilSlumping();
    this._simulateWaterFlow();
  }

  /**
   * Loose dirt collapses when slope exceeds angle of repose.
   * Compacted dirt holds steeper road banks without sliding.
   */
  _simulateSoilSlumping() {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        const i = this.idx(x, y);
        if (this.dirt[i] <= 0.05) continue;

        // Wet mud slumps easier; compacted road holds steep angles
        const wetness = Math.min(1.0, this.water[i] * 1.5);
        const maxSlope = (0.45 + this.compaction[i] * 1.15) * (1.0 - wetness * 0.55);
        const h1 = this.getGroundHeight(x, y);

        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          const ni = this.idx(nx, ny);
          const h2 = this.getGroundHeight(nx, ny);
          const diff = h1 - h2;

          if (diff > maxSlope) {
            const slide = Math.min(this.dirt[i] * 0.25, (diff - maxSlope) * 0.25);
            this.dirt[i] -= slide;
            this.dirt[ni] += slide;
            this.compaction[ni] *= 0.85;
          }
        }
      }
    }
  }

  /**
   * Shallow-water cellular flow: water flows downhill, pools in swamps,
   * and passes under dirt embankments wherever culverts are installed.
   */
  _simulateWaterFlow() {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        const i = this.idx(x, y);
        if (this.water[i] <= 0.005) continue;

        // If cell has a culvert pipe, water uses bedrock height instead of dirt pile height
        const effectiveH1 = this.culverts[i]
          ? this.bedrock[i] + this.water[i]
          : this.getSurfaceHeight(x, y);

        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          const ni = this.idx(nx, ny);

          const effectiveH2 = this.culverts[ni]
            ? this.bedrock[ni] + this.water[ni]
            : this.getSurfaceHeight(nx, ny);

          const diff = effectiveH1 - effectiveH2;
          if (diff > 0.02) {
            const flow = Math.min(this.water[i] * 0.22, diff * 0.22);
            this.water[i] -= flow;
            this.water[ni] += flow;

            // Flowing water softens uncompacted dirt into mud
            if (flow > 0.03) {
              this.compaction[ni] = Math.max(0, this.compaction[ni] - 0.01);
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // 4. VEHICLE TRACTION & MUD QUERY (Feed back into Vehicle Physics & Audio)
  // =========================================================================
  getSurfaceStateAt(worldX, worldY) {
    const x = Math.max(0, Math.min(this.cols - 1, Math.floor(worldX / this.cellSize)));
    const y = Math.max(0, Math.min(this.rows - 1, Math.floor(worldY / this.cellSize)));
    const i = this.idx(x, y);

    const waterDepth = this.water[i];
    const comp = this.compaction[i];
    const isMud = waterDepth > 0.15 && comp < 0.5;

    // Traction: 1.0 on packed gravel/road, drops to 0.32 in deep swamp mud
    let traction = 0.55 + comp * 0.45;
    if (isMud) traction *= 0.45;

    return {
      groundHeight: this.getGroundHeight(x, y),
      waterDepth,
      compaction: comp,
      isMud,
      traction
    };
  }
}

if (typeof window !== 'undefined') {
  window.DirtTownTerrainPhysics = DirtTownTerrainPhysics;
}
