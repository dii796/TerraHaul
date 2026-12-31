/**
 * Dirt Town - HTML5 Vehicle Physics, Fleet Specs & Attachment Controller
 * 
 * Contains complete data specs for all 12 Dirt Town vehicles & attachments,
 * driving/crawler physics, mud traction interaction, hydraulic arm controls,
 * and automatic integration with DirtTownTerrainPhysics and DirtTownAudioEngine.
 */

const DIRT_TOWN_CATALOG = {
  vehicles: {
    dozer: {
      id: 'dozer',
      name: 'Crawler Dozer',
      category: 'Earthmoving',
      price: 45000,
      deliveryFee: 400,
      audioType: 'diesel',
      driveType: 'tracks',
      maxSpeed: 65,
      accel: 110,
      turnRate: 2.1,
      mudResistance: 0.85,
      width: 34,
      length: 48,
      color: '#e08a1e',
      bladeWidth: 4.2,
      capacity: 0
    },
    excavator: {
      id: 'excavator',
      name: 'Excavator',
      category: 'Earthmoving',
      price: 55000,
      deliveryFee: 500,
      audioType: 'diesel',
      driveType: 'tracks',
      maxSpeed: 50,
      accel: 90,
      turnRate: 1.8,
      mudResistance: 0.88,
      width: 32,
      length: 44,
      color: '#e69c24',
      armReach: 56,
      capacity: 12.0,
      attachments: ['standard_bucket', 'planing_bucket', 'rock_bucket', 'hydraulic_breaker', 'rock_claw', 'tiltrotator']
    },
    wheel_loader: {
      id: 'wheel_loader',
      name: 'Large Wheel Loader',
      category: 'Earthmoving',
      price: 48000,
      deliveryFee: 450,
      audioType: 'diesel',
      driveType: 'awd_wheels',
      maxSpeed: 115,
      accel: 160,
      turnRate: 2.4,
      mudResistance: 0.55,
      width: 34,
      length: 52,
      color: '#d97b16',
      capacity: 18.0,
      attachments: ['large_bucket', 'planing_bucket', 'rock_bucket']
    },
    hauler: {
      id: 'hauler',
      name: 'Articulated Hauler',
      category: 'Transport',
      price: 60000,
      deliveryFee: 600,
      audioType: 'diesel',
      driveType: '6x6_articulated',
      maxSpeed: 135,
      accel: 145,
      turnRate: 2.0,
      mudResistance: 0.65,
      width: 36,
      length: 68,
      color: '#cc6e14',
      capacity: 45.0
    },
    roller: {
      id: 'roller',
      name: 'Single Drum Roller',
      category: 'Compaction',
      price: 32000,
      deliveryFee: 300,
      audioType: 'diesel',
      driveType: 'drum_wheels',
      maxSpeed: 75,
      accel: 115,
      turnRate: 2.2,
      mudResistance: 0.60,
      width: 32,
      length: 48,
      color: '#e8a325',
      drumRadius: 3.2,
      capacity: 0
    },
    pickup: {
      id: 'pickup',
      name: 'Pickup Truck',
      category: 'Light Transport',
      price: 18000,
      deliveryFee: 200,
      audioType: 'pickup',
      driveType: '4x4_wheels',
      maxSpeed: 195,
      accel: 240,
      turnRate: 3.1,
      mudResistance: 0.45,
      width: 24,
      length: 42,
      color: '#2b6cb0',
      capacity: 4.0
    },
    dirt_bike: {
      id: 'dirt_bike',
      name: 'Dirt Bike',
      category: 'Scout / Stunt',
      price: 4500,
      deliveryFee: 0, // Free delivery & excluded from 20-vehicle site limit
      audioType: 'dirtbike',
      driveType: '2_wheel',
      maxSpeed: 245,
      accel: 320,
      turnRate: 4.2,
      mudResistance: 0.50,
      width: 12,
      length: 26,
      color: '#d63031',
      capacity: 0
    },
    hooklift: {
      id: 'hooklift',
      name: 'Hooklift Truck',
      category: 'Heavy Transport',
      price: 68000,
      deliveryFee: 700,
      audioType: 'diesel',
      driveType: '6x6_wheels',
      maxSpeed: 130,
      accel: 135,
      turnRate: 1.9,
      mudResistance: 0.50,
      width: 34,
      length: 66,
      color: '#3867d6',
      capacity: 35.0
    },
    crusher: {
      id: 'crusher',
      name: 'Wheeled Crusher',
      category: 'Processing',
      price: 40000,
      deliveryFee: 500,
      audioType: 'diesel',
      driveType: 'towable',
      maxSpeed: 0,
      accel: 0,
      turnRate: 0,
      mudResistance: 0.40,
      width: 32,
      length: 54,
      color: '#4b6584',
      inputMaterial: 'rock',
      outputMaterial: 'gravel',
      processRate: 2.5
    },
    screener: {
      id: 'screener',
      name: 'Screener',
      category: 'Processing',
      price: 38000,
      deliveryFee: 500,
      audioType: 'diesel',
      driveType: 'towable',
      maxSpeed: 0,
      accel: 0,
      turnRate: 0,
      mudResistance: 0.40,
      width: 34,
      length: 56,
      color: '#20bf6b',
      processRate: 3.0
    },
    track_feeder: {
      id: 'track_feeder',
      name: 'Track Feeder',
      category: 'Processing',
      price: 35000,
      deliveryFee: 450,
      audioType: 'diesel',
      driveType: 'tracks',
      maxSpeed: 30,
      accel: 60,
      turnRate: 1.4,
      mudResistance: 0.80,
      width: 30,
      length: 52,
      color: '#fa8231',
      processRate: 4.0
    },
    forward_station: {
      id: 'forward_station',
      name: 'Forward Station',
      category: 'Mobile Base',
      price: 50000,
      deliveryFee: 800,
      audioType: 'diesel',
      driveType: 'towable',
      maxSpeed: 0,
      accel: 0,
      turnRate: 0,
      mudResistance: 0.40,
      width: 38,
      length: 64,
      color: '#778ca3',
      capacity: 0
    }
  },

  attachments: {
    standard_bucket: { name: 'Standard Bucket', digRadius: 2.5, digPower: 1.4, capacityBonus: 0, breakRock: false },
    planing_bucket: { name: 'Planing Bucket', digRadius: 3.4, digPower: 1.1, capacityBonus: 2.0, breakRock: false },
    rock_bucket: { name: 'Rock Bucket', digRadius: 2.6, digPower: 1.6, capacityBonus: 1.0, breakRock: false },
    large_bucket: { name: 'Large Bucket', digRadius: 3.6, digPower: 1.8, capacityBonus: 6.0, breakRock: false },
    hydraulic_breaker: { name: 'Hydraulic Breaker', digRadius: 2.2, digPower: 0.2, capacityBonus: -12.0, breakRock: true },
    rock_claw: { name: 'Rock Claw', digRadius: 2.0, digPower: 0.3, capacityBonus: -10.0, breakRock: false },
    tiltrotator: { name: 'Tiltrotator Coupler', digRadius: 2.8, digPower: 1.5, capacityBonus: 0, breakRock: false }
  },

  materials: {
    azurite: { name: 'Azurite', pricePerTon: 600, color: '#1e90ff' },
    quartz: { name: 'Quartz', pricePerTon: 550, color: '#f5f6fa' },
    ironstone: { name: 'Ironstone', pricePerTon: 200, color: '#b33939' },
    rock: { name: 'Rock', pricePerTon: 50, color: '#7f8fa6' },
    gravel: { name: 'Gravel', pricePerTon: 40, color: '#a4b0be' },
    sand: { name: 'Sand', pricePerTon: 30, color: '#f6e58d' },
    dirt: { name: 'Dirt & Clay', pricePerTon: 10, color: '#8c6239' }
  }
};

class DirtTownVehicle {
  constructor(vehicleType = 'dozer', x = 200, y = 200, angle = 0) {
    const spec = DIRT_TOWN_CATALOG.vehicles[vehicleType] || DIRT_TOWN_CATALOG.vehicles.dozer;
    this.spec = spec;
    this.instanceId = `${spec.id}_${Math.floor(Math.random() * 100000)}`;

    // Transform & Velocity
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;

    // Hydraulic / Tool State
    this.armAngle = 0;         // Relative swing angle for excavator boom
    this.armExtension = 0.65;  // 0.2 to 1.0 reach multiplier
    this.bladeActive = true;   // Dozer blade lowered or raised
    this.attachmentId = spec.attachments ? spec.attachments[0] : null;
    this.cargoLoad = 0;
    this.cargoType = 'dirt';
    this.engineRunning = false;
    this.trackTick = 0;
  }

  get maxCapacity() {
    const att = this.attachmentId ? DIRT_TOWN_CATALOG.attachments[this.attachmentId] : null;
    return Math.max(0, this.spec.capacity + (att ? att.capacityBonus : 0));
  }

  setAttachment(attachmentId) {
    if (this.spec.attachments && this.spec.attachments.includes(attachmentId)) {
      this.attachmentId = attachmentId;
      this.cargoLoad = Math.min(this.cargoLoad, this.maxCapacity);
    }
  }

  getToolWorldPosition() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);

    if (this.spec.id === 'excavator') {
      const worldSwing = this.angle + this.armAngle;
      const reach = (this.spec.armReach || 56) * this.armExtension;
      return {
        x: this.x + Math.cos(worldSwing) * reach,
        y: this.y + Math.sin(worldSwing) * reach
      };
    }

    // Front blade / bucket / drum position
    const frontOffset = this.spec.length * 0.58;
    return {
      x: this.x + cos * frontOffset,
      y: this.y + sin * frontOffset
    };
  }

  /**
   * Main vehicle physics & terrain interaction tick
   * @param {number} dt - Delta time in seconds
   * @param {object} input - { throttle, steer, swing, reach, actionDig, actionDump, toggleBlade }
   * @param {DirtTownTerrainPhysics} terrain - Optional terrain grid instance
   * @param {DirtTownAudioEngine} audio - Optional audio engine instance
   */
  update(dt, input = {}, terrain = null, audio = null) {
    const throttle = Math.max(-1, Math.min(1, input.throttle || 0));
    const steer = Math.max(-1, Math.min(1, input.steer || 0));
    const swing = Math.max(-1, Math.min(1, input.swing || 0));
    const reach = Math.max(-1, Math.min(1, input.reach || 0));

    // 1. Query ground surface traction & mud state
    let surface = { traction: 0.85, isMud: false, waterDepth: 0 };
    if (terrain) {
      surface = terrain.getSurfaceStateAt(this.x, this.y);
    }

    // Tracked vehicles keep high traction in mud; wheeled vehicles bog down
    const effectiveTraction = surface.isMud
      ? Math.max(surface.traction, this.spec.mudResistance * 0.75)
      : Math.max(0.5, surface.traction);

    // 2. Acceleration, Drag & Steering
    if (this.spec.maxSpeed > 0) {
      if (Math.abs(throttle) > 0.05) {
        this.speed += throttle * this.spec.accel * effectiveTraction * dt;
      } else {
        // Rolling resistance & mud drag
        const drag = surface.isMud ? 4.5 : 2.6;
        this.speed -= this.speed * drag * dt;
      }

      const maxAllowed = this.spec.maxSpeed * effectiveTraction;
      this.speed = Math.max(-maxAllowed * 0.55, Math.min(maxAllowed, this.speed));

      // Tracked vehicles can pivot-turn in place; wheeled vehicles turn proportional to speed
      const canPivot = this.spec.driveType === 'tracks';
      const turnFactor = canPivot ? 1.0 : Math.min(1.0, Math.abs(this.speed) / 35);
      const reverseInvert = (!canPivot && this.speed < -2) ? -1 : 1;
      this.angle += steer * this.spec.turnRate * turnFactor * reverseInvert * dt;

      this.x += Math.cos(this.angle) * this.speed * dt;
      this.y += Math.sin(this.angle) * this.speed * dt;
    }

    // 3. Excavator Boom Swing & Extension
    if (this.spec.id === 'excavator') {
      this.armAngle += swing * 1.9 * dt;
      this.armExtension = Math.max(0.25, Math.min(1.0, this.armExtension + reach * 0.8 * dt));
    }

    // 4. Automatic & Manual Terrain Interactions
    const toolPos = this.getToolWorldPosition();
    let hydraulicLoad = 0;

    if (terrain) {
      // Clamp vehicle inside world bounds
      const maxX = terrain.cols * terrain.cellSize - 16;
      const maxY = terrain.rows * terrain.cellSize - 16;
      this.x = Math.max(16, Math.min(maxX, this.x));
      this.y = Math.max(16, Math.min(maxY, this.y));

      // Crawler Dozer automatic blade push when driving forward
      if (this.spec.id === 'dozer' && this.bladeActive && this.speed > 5) {
        const pushed = terrain.dozerPush(
          toolPos.x,
          toolPos.y,
          Math.cos(this.angle),
          Math.sin(this.angle),
          this.spec.bladeWidth,
          null,
          audio
        );
        hydraulicLoad = Math.min(1.0, pushed * 1.5);
      }

      // Single Drum Roller continuous compaction
      if (this.spec.id === 'roller' && Math.abs(this.speed) > 4) {
        terrain.compact(toolPos.x, toolPos.y, this.spec.drumRadius, audio);
        hydraulicLoad = 0.4;
      }

      // Excavator / Wheel Loader digging action
      if (input.actionDig && (this.spec.id === 'excavator' || this.spec.id === 'wheel_loader')) {
        const att = DIRT_TOWN_CATALOG.attachments[this.attachmentId] || { digRadius: 2.5, digPower: 1.2 };
        if (att.breakRock) {
          terrain.blastRock(toolPos.x, toolPos.y, 2.2, null);
          if (audio && Math.random() < 0.35) audio.play('hydraulic_breaker', 0.85);
          hydraulicLoad = 0.9;
        } else if (this.cargoLoad < this.maxCapacity) {
          terrain.bucketLoad = this.cargoLoad;
          terrain.maxBucketLoad = this.maxCapacity;
          const scooped = terrain.dig(toolPos.x, toolPos.y, att.digRadius, att.digPower * dt * 8, audio);
          this.cargoLoad = terrain.bucketLoad;
          hydraulicLoad = scooped > 0 ? 0.85 : 0.3;
        } else if (audio && Math.random() < 0.08) {
          audio.play('hydraulic_hiss', 0.7);
        }
      }

      // Dumping bucket or hauler bed
      if (input.actionDump && this.cargoLoad > 0.05) {
        const dumpAmount = Math.min(this.cargoLoad, 14.0 * dt);
        terrain.dump(toolPos.x, toolPos.y, 2.8, dumpAmount, audio);
        this.cargoLoad = Math.max(0, this.cargoLoad - dumpAmount);
        hydraulicLoad = 0.65;
      }

      // Mud squelch audio when spinning wheels/tracks in swamp
      if (surface.isMud && Math.abs(this.speed) > 8 && audio && Math.random() < 0.06) {
        audio.play('mud_squelch', 0.6);
      }
    }

    // 5. Audio Engine Sync (RPM, Load, Track Clanks, Reverse Beeper)
    if (audio && this.engineRunning) {
      const speedRatio = this.spec.maxSpeed > 0 ? Math.abs(this.speed) / this.spec.maxSpeed : 0;
      const rpm = Math.min(1.0, 0.15 + speedRatio * 0.7 + Math.abs(throttle) * 0.25 + hydraulicLoad * 0.2);
      const reversing = this.speed < -3 && this.spec.id !== 'dirt_bike' && this.spec.id !== 'pickup';

      audio.updateEngine(this.instanceId, {
        rpm,
        load: Math.max(hydraulicLoad, surface.isMud ? 0.7 : 0.2),
        reversing
      });

      // Crawler track clanking sound
      if (this.spec.driveType === 'tracks' && Math.abs(this.speed) > 4) {
        this.trackTick += Math.abs(this.speed) * dt;
        if (this.trackTick > 22) {
          this.trackTick = 0;
          audio.play('track_clank', 0.45);
        }
      }
    }
  }

  /**
   * Renders top-down 2D vehicle + attachments onto an HTML5 Canvas context
   */
  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    const w = this.spec.length;
    const h = this.spec.width;

    // Tracks or Wheels
    ctx.fillStyle = '#1e2024';
    if (this.spec.driveType === 'tracks') {
      ctx.fillRect(-w * 0.52, -h * 0.56, w * 1.04, h * 0.22);
      ctx.fillRect(-w * 0.52, h * 0.34, w * 1.04, h * 0.22);
    } else if (this.spec.driveType !== 'towable') {
      ctx.fillRect(-w * 0.4, -h * 0.55, w * 0.26, h * 1.1);
      ctx.fillRect(w * 0.16, -h * 0.55, w * 0.26, h * 1.1);
    }

    // Chassis body
    ctx.fillStyle = this.spec.color;
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-w * 0.45, -h * 0.38, w * 0.9, h * 0.76);
    ctx.strokeRect(-w * 0.45, -h * 0.38, w * 0.9, h * 0.76);

    // Cab window
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(w * 0.05, -h * 0.26, w * 0.24, h * 0.52);

    // Cargo fill indicator in dump bed / bucket
    if (this.cargoLoad > 0.1 && this.maxCapacity > 0) {
      const fillRatio = Math.min(1, this.cargoLoad / this.maxCapacity);
      ctx.fillStyle = '#7f5539';
      ctx.fillRect(-w * 0.4, -h * 0.3, w * 0.4 * fillRatio, h * 0.6);
    }

    // Front Dozer Blade / Roller Drum / Loader Bucket
    if (this.spec.id === 'dozer') {
      ctx.fillStyle = this.bladeActive ? '#d0d7de' : '#6e7681';
      ctx.fillRect(w * 0.48, -h * 0.64, 6, h * 1.28);
    } else if (this.spec.id === 'roller') {
      ctx.fillStyle = '#b0b8c1';
      ctx.fillRect(w * 0.42, -h * 0.56, 12, h * 1.12);
    } else if (this.spec.id === 'wheel_loader') {
      ctx.fillStyle = '#57606a';
      ctx.fillRect(w * 0.48, -h * 0.54, 9, h * 1.08);
    }

    // Excavator Rotating Boom & Bucket
    if (this.spec.id === 'excavator') {
      ctx.rotate(this.armAngle);
      const reach = (this.spec.armReach || 56) * this.armExtension;
      ctx.fillStyle = '#f39c12';
      ctx.fillRect(0, -4, reach, 8);
      ctx.strokeRect(0, -4, reach, 8);
      // Bucket tip
      ctx.fillStyle = '#333';
      ctx.fillRect(reach - 4, -7, 10, 14);
    }

    ctx.restore();
  }
}

if (typeof window !== 'undefined') {
  window.DIRT_TOWN_CATALOG = DIRT_TOWN_CATALOG;
  window.DirtTownVehicle = DirtTownVehicle;
}
