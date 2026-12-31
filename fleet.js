import { compactRollerContact, pressBucket, underside } from "./contacts";
import { joints, edge, tip } from "./excavator";
import { gripFor } from "./systems";
import { tools, width } from "./attachments";
import { origin } from "./landscape";
import { world, follow } from "./streaming";
import { advance, support } from "./dynamics";
import {
  clamp,
  h,
  ground,
  grade,
  sweep,
  settle,
  release,
  rut,
  pour,
  comp,
  id,
  surface,
  filled,
} from "./soil";
const { abs, sin, cos, hypot, min, max, PI } = Math;
// Name, home, weight tonnes, kW, road speed m/s, capacity, wheelbase, clearance, tank.
export const specs = [
  ["Wheel loader", 0, 14, 12.6, 168, 6, 3.6, 3, 0.43, 235],
  ["Bulldozer", -6, 13, 19.5, 192, 3.6, 0, 3.1, 0.42, 350],
  ["Excavator", 5, 9, 23.2, 151, 2.2, 1.2, 3.4, 0.49, 410],
  ["Dump truck", 10.25, 7.7, 22, 276, 10, 10, 4.35, 0.52, 360],
  ["Road roller", -5, 21, 12, 108, 3.8, 0, 3, 0.37, 195],
  ["Motor grader", -11, 21, 16.7, 164, 7, 0, 5, 0.47, 295],
  ["Pickup", 6, 19, 2.35, 176, 15, 0, 2.9, 0.31, 84],
  ["Skid steer", 11, 16, 3.4, 74, 5, 1.1, 1.6, 0.23, 89],
];
export const parked = [],
  falling = [];
export const stats = { delivered: 0, won: false, weather: 0, rain: 0 };
export function fresh(i) {
  let [name, x, z, weight, kw, speed, cap, base] = specs[i];
  return {
    kit: 0,
    extraMass: 0,
    hydLock: false,
    flow: 1,
    cutPhase: 0,
    float: false,
    stability: 1,
    contactArea: 0,
    force: 1,
    packed: 0,
    highDump: false,
    anchor: undefined,
    i,
    x,
    z,
    a: 0,
    weight,
    speed,
    cap,
    base,
    y: ground(x, z),
    v: 0,
    contacts: [],
    yaw: 0,
    vy: 0,
    lateral: 0,
    steer: 0,
    rpm: 750,
    engine: true,
    park: false,
    precise: false,
    load: 0,
    cargo: 0,
    solidT: 0,
    solidV: 0,
    head: null,
    firing: false,
    pulse: 0,
    closed: false,
    chain: null,
    stone: 0,
    appraisal: 0,
    source: 0,
    lights: false,
    beacon: true,
    workLight: false,
    blade: i === 1 || i === 5,
    flat: false,
    lift: i === 3 ? 0 : i === 2 ? 0.52 : 0.24,
    tilt: i === 2 ? 0.22 : 0,
    slip: 0,
    work: 0,
    angle: 0,
    bank: 0,
    shift: 0,
    rip: 0,
    arm: 0.6,
    slew: 0,
    travel: false,
    pressure: 0,
    relief: 0,
    bounce: 0,
    grime: 0,
    track: 0,
    mode: "",
    distance: 0,
    hyd: 0,
    throttle: 0,
    transfer: 0,
    roll: 0,
    pitch: 0,
    impact: 0,
    vibrate: false,
    strength: 1,
    low: false,
    lock: false,
    winch: false,
    color: 0,
    gear: 1,
    free: false,
    trackL: 0,
    trackR: 0,
    manual: 0,
    cruise: false,
    heights: [0, 0, 0, 0],
    stop: false,
  };
}
export function initFleet(p) {
  parked.length = 0;
  falling.length = 0;
  stats.pin = null;
  stats.won = false;
  stats.delivered = 0;
  for (let i = 0; i < specs.length; i++) parked.push(i ? fresh(i) : p);
  Object.assign(p, fresh(0), { lift: 0.18, delivered: 0, won: false });
}
export function select(p, i) {
  if (i === p.i || !parked[i]) return;
  let prev = p.i;
  parked[prev] = { ...p, v: 0, hyd: 0, throttle: 0, mode: "", cruise: false };
  let job = { won: p.won, delivered: p.delivered, free: p.free };
  Object.assign(p, parked[i], job, { v: 0, stop: false, mode: "" });
  parked[i] = p;
}
export function offset(p, d, side = 0, a = p.a) {
  return {
    x: p.x - sin(a) * d + cos(a) * side,
    z: p.z - cos(a) * d - sin(a) * side,
    a,
  };
}
export const excavator = joints;
export function attachment(p) {
  let a = p.a;
  if (p.i === 2) return edge(p);
  if (p.i === 3)
    return {
      ...offset(p, -3.47),
      y: p.y + 1.47,
      w: 1.32,
    };
  if (p.i === 5)
    return {
      ...offset(p, 0.2, p.shift),
      a: p.a + p.angle,
      y: p.y - 0.07 + p.lift * 1.15,
      w: 1.86,
      bank: p.bank,
    };
  if (p.i === 1)
    return {
      ...offset(p, 2.86),
      a: p.a + p.angle,
      y: p.y - 0.09 + p.lift * 1.31,
      w: 1.8,
      bank: p.bank,
    };
  if (p.i === 4)
    return {
      ...offset(p, 1.5),
      a: p.a + 0.46 * p.steer,
      y: p.y - 0.065,
      w: 1.21,
    };
  if (p.i === 7)
    return {
      ...offset(p, 2.04 - 0.45 * p.lift),
      y: p.y - 0.062 + 2.94 * p.lift + 0.4 * sin(p.tilt),
      w: 0.87,
    };
  return { ...offset(p, 2.4), y: p.y + 1, w: 1 };
}
export function blocked(p, x, z, a) {
  for (let q of parked) {
    if (q === p || hypot(x - q.x, z - q.z) > 10) continue;
    let d = (p.base || 3) * 0.48,
      e = q.base * 0.48;
    for (let u of [-d, 0, d])
      for (let v of [-e, 0, e]) {
        let r = (p.i === 7 ? 0.91 : 1.29) + (q.i === 7 ? 0.91 : 1.29);
        let nx = x - u * sin(a) - q.x + v * sin(q.a),
          nz = z - u * cos(a) - q.z + v * cos(q.a);
        if (
          hypot(nx, nz) < r &&
          hypot(x - q.x, z - q.z) <= hypot(p.x - q.x, p.z - q.z)
        )
          return true;
      }
  }
  return false;
}
export function overBed(b) {
  const t = parked[3];
  if (!t || t.lift > 0.12) return false;
  let a = t.a,
    dx = b.x - t.x,
    dz = b.z - t.z;
  return (
    abs(dx * cos(a) - dz * sin(a)) < 1.31 &&
    abs(dx * sin(a) + dz * cos(a) - 1.27) < 1.94 &&
    b.y > t.y + 2.57
  );
}
export function discharge(p, b, amount) {
  let q = min(amount, p.load);
  if (q <= 0) return;
  let f = q / p.load,
    m = p.cargo * f,
    source = p.source * f;
  const value = (p.appraisal ?? p.cargo * 10) * f;
  p.appraisal = (p.appraisal ?? p.cargo * 10) * (1 - f);
  const stone = (p.stone || 0) * f;
  p.stone = (p.stone || 0) - stone;
  p.load -= q;
  if (p.i === 2) p.cap = Math.max(p.load, tools[2][p.kit || 0][2]);
  p.cargo -= m;
  p.source -= source;
  if (!p.load) p.source = p.cargo = 0;
  let bed = p.i !== 3 && overBed(b);
  let dur = Math.sqrt(
    (max(0.01, b.y - (bed ? parked[3].y + 1.66 : ground(b.x, b.z))) * 2) / 9.81,
  );
  falling.push({
    ...b,
    bed,
    q,
    m,
    stone,
    value,
    source,
    age: 0,
    dur,
    from: p.i,
  });
}
export function gravity(dt, p) {
  for (let k = falling.length - 1; k >= 0; k--) {
    let f = falling[k];
    f.age += dt;
    if (f.age < f.dur) continue;
    falling.splice(k, 1);
    let t = parked[3];
    if (f.bed && overBed(f) && t.load + (t.solidV || 0) < t.cap) {
      let q = min(f.q, t.cap - t.load - (t.solidV || 0)),
        part = q / f.q;
      t.clatter = t.load < 0.06 ? 2 : 1;
      t.load += q;
      t.stone = (t.stone || 0) + part * (f.stone || 0);
      f.stone = (f.stone || 0) * (1 - part);
      t.appraisal =
        (t.appraisal ?? t.cargo * 10) + part * (f.value ?? f.m * 10);
      t.cargo += part * f.m;
      t.source += part * f.source;
      f.q -= q;
      f.m *= 1 - part;
      f.source *= 1 - part;
    }
    if (f.q > 0) {
      if (f.from === 3) f.a += PI;
      pour(f, f.q, f.m);
      if (abs(f.x + origin.x) < 1.8 && abs(f.z + origin.z + 9.35) < 1.25)
        p.delivered += f.source;
    }
  }
  if (!p.won && p.delivered >= 2.65 && filled() >= 2.65) p.won = true;
}
const approach = (x, y, s) => x + clamp(y - x, -s, s);
export function fleetStep(p, input, keys, dt, obstacles) {
  let old = attachment(p),
    i = p.i,
    was = p.lift,
    prev = p.tilt,
    ex = i === 2,
    tracked = i === 1 || ex || i === 7,
    dug = false;
  let l = input.lift || +keys.has("r") - keys.has("f"),
    t = input.curl || +keys.has("t") - keys.has("g");
  let steer = input.turn || +keys.has("a") - keys.has("d"),
    drive =
      input.drive ||
      +keys.has("w") - keys.has("s") ||
      (+keys.has("gas") * (input.gas || 1) + +p.cruise * 0.56) * input.gear;
  if (i === 4 && l) p.strength = clamp(p.strength + l * dt, 0.5, 2);
  if (i === 6 && p.winch && p.engine) {
    let anchor = parked
      .filter((q) => q !== p)
      .sort(
        (a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z),
      )[0];
    let d = hypot(anchor.x - p.x, anchor.z - p.z);
    if (d > 17 || d < 4.1) p.winch = false;
    else {
      p.anchor = anchor.i;
      let f = (dt * (0.38 + max(0, l) * 0.58)) / d,
        nx = anchor.x + (p.x - anchor.x) * f,
        nz = anchor.z + (p.z - anchor.z) * f;
      if (
        !blocked(anchor, nx, nz, anchor.a) &&
        !obstacles.some(([x, z, r]) => hypot(nx - x, nz - z) < r + 1.35)
      ) {
        anchor.x = nx;
        anchor.z = nz;
        support(anchor, dt);
      }
    }
  }
  if (!p.engine) {
    p.v = p.rpm = 0;
    settle(old, stats.rain);
    return;
  }
  let rate =
    (dt * (p.stability || 1) * (p.precise ? 0.4 : 1)) /
    (1 + 0.04 * ((p.solidT || 0) + p.cargo + (p.extraMass || 0)));
  if (ex && p.travel && input.crawlers) {
    let L = input.leftTrack || 0,
      R = input.rightTrack || 0;
    drive = (L + R) * 0.5;
    steer = (R - L) * 0.5;
    l = t = 0;
  }
  if (ex && (p.hydLock || p.travel)) {
    l = t = 0;
    p.mode = "";
    if (!p.travel) drive = steer = 0;
  }
  if (ex && !p.travel && (drive || steer || l || t)) p.mode = "";
  if (ex && p.mode === "cut") {
    if (!p.cutPhase) p.cutPhase = 1;
    if (p.cutPhase === 1) {
      drive = p.arm < 0.79 ? 1 : 0;
      if (!drive) p.cutPhase = 2;
    }
    if (p.cutPhase === 2 && old.y <= ground(old.x, old.z) - 0.12)
      p.cutPhase = 3;
    if (p.cutPhase === 3) drive = -0.83;
  } else p.cutPhase = 0;
  if (ex) rate *= Math.min(1.2, p.flow || 1) / (1 + 0.024 * p.work);
  const driveBefore = drive;
  let armMoving = ex && !p.travel && (drive || steer);
  if (ex && !p.travel) {
    p.slew += steer * rate * 1.66;
    p.arm = clamp(p.arm + drive * 0.62 * rate, 0, 1);
    steer = drive = 0;
  }
  if (l || t) p.mode = "";
  if (p.mode === "dump" && i === 7) p.flat = false;
  if (p.mode === "raise") l = 1;
  if (p.mode === "cut" || p.mode === "press") {
    l = -1;
    p.flat = p.mode === "press";
    if (ex) {
      if (p.cutPhase === 1) l = 0;
      if (p.cutPhase === 3) {
        l = 0;
        t = 0.69;
        if (p.arm < 0.38 || p.tilt > 0.51) p.mode = "carry";
      } else t = Math.max(-1, Math.min(1, (-0.15 - p.tilt) * 6));
    }
  }
  if (p.mode === "dump") {
    if (ex && p.lift < 0.78) l = 1;
    else if (i === 3) l = 1;
    else t = -1;
  }
  if (p.mode === "carry") {
    l = p.lift < (ex ? 0.73 : 0.8) ? 1 : 0;
    t = p.tilt < 0.48 ? 1 : 0;
  }
  if (ex && p.mode === "level") {
    t = clamp(-p.tilt * 8, -1, 1);
    if (abs(p.tilt) < 0.01) p.mode = "";
  }
  if (p.mode === "lowerBed") l = -1;
  const liftBefore = p.lift;
  p.lift = clamp(p.lift + l * rate * (i === 3 ? 0.4 : 0.52), 0, 1);
  if (ex && p.head) p.tilt = 0;
  else if (ex || i === 7) p.tilt = clamp(p.tilt + t * rate * 1.27, -1.06, 0.68);
  if (i === 1 || i === 5) {
    p.angle = clamp(p.angle + t * rate, -0.74, 0.74);
    if (p.float) p.lift = 0.065;
  }
  if (
    (p.mode === "raise" && p.lift >= 0.85) ||
    (p.mode === "carry" && p.lift >= (ex ? 0.73 : 0.8) && p.tilt >= 0.48) ||
    (p.mode === "cut" && !p.lift) ||
    (p.mode === "lowerBed" && !p.lift)
  )
    p.mode = "";
  if (ex) {
    let tooth = edge(p),
      floor = ground(tooth.x, tooth.z) - 0.36;
    if (tooth.y < floor && p.lift < 0.8)
      p.lift = Math.min(
        0.8,
        p.lift + Math.min(dt * 0.72, (floor - tooth.y) / 4),
      );
  }
  if (p.i === 2)
    p.stability = clamp(
      1 -
        Math.abs(p.roll) * 1.8 -
        (p.cargo + (p.solidT || 0)) * excavator(p).wrist.d * 0.023,
      0.32,
      1,
    );
  p.hyd = clamp(
    (abs(was - p.lift) + abs(prev - p.tilt)) / dt + (armMoving ? 0.77 : 0),
    0,
    1,
  );
  if (tracked && p.park) {
    steer = 0;
    p.steer = 0;
    p.yaw = 0;
  }
  p.steer = approach(
    p.steer,
    steer / (1 + (tracked ? 0 : i === 3 ? 0.03 : 0.006) * p.v * p.v),
    (dt * (tracked ? 2.7 : 1.75)) /
      (1 + (p.cargo + (p.solidT || 0)) / p.weight),
  );
  drive = clamp(drive, -1, 1);
  if (!input.gear || p.park) drive = 0;
  let mat = surface(p.x, p.z),
    grip = clamp(
      gripFor(p, mat, comp[id(p.x, p.z)], stats.rain) + (p.lock ? 0.15 : 0),
      0.34,
      1,
    ),
    force =
      grip /
      (1 +
        (p.cargo + (p.solidT || 0)) / p.weight +
        p.work * 0.28 +
        (p.rip ? 0.46 : 0));
  let braking = p.park || keys.has(" ") || drive * p.v < 0;
  if (braking) p.cruise = false;
  let limit =
    (p.manual ? [0, 0.32, 0.62, 1][p.manual] : 1) *
    (p.low || p.precise ? 0.42 : 1) *
    (drive < 0 ? 0.65 : 1);
  p.v = approach(
    p.v,
    braking ? 0 : drive * limit * p.speed * force,
    dt *
      (braking
        ? ((input.brake || 1) * 5.2) / (1 + p.cargo * 0.03)
        : drive
          ? force * (1.3 + 9 / p.weight)
          : 2.7),
  );
  if (Math.abs(p.v) > 0.08 && !braking) p.v -= Math.sin(p.pitch) * dt * 4.1;
  let { a, x, z } = advance(p, dt, grip);
  if (
    max(abs(x + origin.x), abs(z + origin.z)) >
      (world.enabled ? world.limit : ex ? 38 : 40) ||
    obstacles.some(
      ([u, v, r]) =>
        hypot(x - u, z - v) < r + 1.43 &&
        hypot(x - u, z - v) < hypot(p.x - u, p.z - v),
    )
  )
    p.v = 0;
  else {
    p.a = a;
    p.x = x;
    p.z = z;
  }
  p.trackL += dt * (p.v - p.yaw * 1.17);
  p.trackR += dt * (p.v + p.yaw * 1.17);
  p.distance += dt * abs(p.v);
  p.track += dt * (abs(p.v) + (tracked ? abs(p.steer) : 0));
  let heights = [];
  for (let side of [-1, 1])
    for (let end of [1, -1]) {
      let b = offset(p, (end * p.base) / 2, side * (i === 7 ? 0.69 : 1));
      heights.push(ground(b.x, b.z));
      if (p.track > 0.11 && i !== 4) {
        for (let k of tracked ? [-0.26, -0.1, 0.1, 0.26] : [-0.12, 0.12])
          rut(
            b.x + k * cos(a),
            b.z - k * sin(a),
            a,
            p.weight * 2.6 + p.cargo,
            abs(p.v),
          );
      }
    }
  if (p.track > 0.11) p.track = 0;
  support(p, dt);
  let b = attachment(p),
    work = 0;
  p.pressure = 0;
  p.relief = 0;
  if (i === 1 || i === 5 || (i === 7 && p.blade)) {
    if (p.v < 0 || p.float) work = grade(b, p, dt, true);
    else if (p.v > 0.001 || b.y < old.y || t) work = sweep(old, b, p, false);
    if (p.rip && abs(p.v) > 0.02)
      for (let side of [-0.67, 0, 0.67]) {
        let point = offset(p, -2.33, side);
        sweep(
          { ...point, w: 0.14, y: p.y - 0.21 },
          { ...point, w: 0.14, y: p.y - 0.21 },
          p,
          false,
        );
      }
  } else if (ex && p.head) {
    if (t > 0.2) p.closed = true;
    if (t < -0.2) p.closed = false;
  } else if (ex || i === 7) {
    const heel =
      ex &&
      p.tilt + p.pitch > -0.095 &&
      (t <= 0 || p.tilt >= 0.56) &&
      p.mode !== "cut" &&
      p.mode !== "dump";
    if (heel)
      work = pressBucket(
        p,
        b.w,
        Math.max(0, -l),
        armMoving && driveBefore < 0,
        dt,
      );
    else if (i === 7 && p.flat) work = grade(b, p, dt);
    else if (
      (p.tilt > -0.38 || (ex && l < 0 && !p.load)) &&
      p.tilt < (ex ? 0.56 : 0.23) &&
      (b.y < old.y ||
        p.v > 0 ||
        hypot(b.x - old.x, b.z - old.z) > 0.0002 ||
        t > 0)
    ) {
      work = sweep(
        old,
        b,
        p,
        !ex || p.mode === "cut" || (driveBefore < 0 && armMoving) || t > 0,
      );
      dug = true;
    }
    // Outside flat pressing, stop a manual boom-down once the bucket is buried.
    if (ex && !heel && l < 0 && p.lift < liftBefore && buried(p, b.w) > 0.15)
      p.lift = liftBefore;
    if (p.load >= p.cap - 0.00001 && dug && work > 0 && p.mode !== "dump")
      p.mode = "carry";
    if (p.tilt < -0.39) discharge(p, b, dt * (-p.tilt - 0.39) * 4.6);
    if (!p.load && !p.solidV && p.mode === "dump") p.mode = "";
  } else if (i === 3) {
    if (p.lift > 0.4) discharge(p, b, dt * (p.lift - 0.4) * 7);
    if (!p.load && !p.solidV && p.mode === "dump") p.mode = "lowerBed";
  } else if (i === 4) {
    p.force = p.vibrate ? 1.4 * p.strength : 0.69;
    work = compactRollerContact(b, p, dt);
    p.packed = 0;
    for (let u = -5; u <= 5; u++)
      p.packed +=
        comp[id(b.x + u * 0.19 * cos(a), b.z - u * 0.19 * sin(a))] / 11;
  }
  p.work += (min(12, work / dt) - p.work) * 0.14;
  p.slip = drive * clamp(1 - force, 0, 1);
  p.rpm =
    720 +
    abs(drive) * 725 +
    abs(p.v) * 62 +
    min(480, p.work * 71) +
    p.hyd * 350;
  p.throttle = abs(drive);
  p.grime = min(1, p.grime + work * 0.018 + abs(p.v) * dt * 0.001);
  if (hypot(old.x - b.x, old.z - b.z) > 0.02) release(old);
  settle(b, stats.rain);
}
// Deepest point of the bucket floor or teeth below the soil surface.
function buried(p, w) {
  let depth = underside(p, w).depth;
  for (let x = -w; x <= w; x += 0.14) {
    const q = tip(p, x);
    depth = Math.max(depth, h[id(q.x, q.z)] - q.y);
  }
  return depth;
}
