import { collide } from "./collision";
import { resetObjects, environmentStep } from "./environment";
import { width } from "./attachments";
import { origin } from "./landscape";
import { world, follow } from "./streaming";
import { advance, support } from "./dynamics";
import {
  falling,
  parked,
  initFleet,
  select,
  blocked,
  attachment,
  fleetStep,
  gravity,
  discharge,
  overBed,
  stats,
} from "./fleet";
export function switchTo(i) {
  clear();
  p.gear = input.gear;
  if (world.enabled && falling.length) gravity(5, p);
  select(p, i);
  if (world.enabled) follow(p, parked, falling, world.obstacles);
  support(p, 1 / 60, true);
  input.gear = p.gear ?? 1;
}
import {
  init,
  grade,
  clamp,
  ground,
  sweep,
  settle,
  release,
  rut,
  surface,
  pour,
  capacity,
  filled,
} from "./soil";
const { sin, cos, abs, max, min, hypot } = Math;
export const p = {},
  goal = 2.65,
  keys = new Set(),
  input = { turn: 0, drive: 0, lift: 0, curl: 0, gear: 1 };
export function clear() {
  keys.clear();
  Object.assign(input, {
    crawlers: false,
    leftTrack: 0,
    rightTrack: 0,
    turn: 0,
    drive: 0,
    lift: 0,
    curl: 0,
  });
}
export function restart() {
  resetObjects();
  init();
  Object.assign(p, {
    engine: true,
    park: false,
    precise: false,
    free: false,
    blade: false,
    cargo: 0,
    stone: 0,
    appraisal: 0,
    lights: false,
    load: 0,
    source: 0,
    delivered: 0,
    won: false,
    grime: 0,
    distance: 0,
  });
  initFleet(p);
  for (let q of parked) support(q, 1 / 60, true);
  recover();
}
export function recover() {
  clear();
  input.gear = 1;
  if (p.i) {
    p.v = 0;
    p.park = false;
    p.mode = "";
    p.cruise = false;
    for (let z = 25; z < 38; z += 3)
      if (!blocked(p, 0, z, 0)) {
        p.x = 0;
        p.z = z;
        p.a = 0;
        p.y = ground(0, z);
        break;
      }
    return;
  }

  Object.assign(p, {
    x: 0,
    z: p.load ? -2 : 14,
    a: 0,
    v: 0,
    y: 0,
    steer: 0,
    lift: p.load ? 0.38 : 0.18,
    tilt: p.load ? 0.43 : 0,
    work: 0,
    slip: 0,
    pitch: 0,
    roll: 0,
    mode: "",
    stop: false,
    track: 0,
    flat: false,
    relief: 0,
    pressure: 0,
    contactArea: 0,
    rpm: 760,
    throttle: 0,
    transfer: 0,
    bounce: 0,
    hyd: 0,
    impact: 0,
  });
  p.yaw = p.vy = 0;
  support(p, 1 / 60, true);
}
export function contacts() {
  let heights = [];
  for (let side of [-1, 1])
    for (let f of [true, false]) {
      let a = p.a + (f ? p.steer * 0.5 : 0),
        z = f ? -1.48 : 1.55;
      let x = p.x + cos(a) * side * 1.13 + sin(a) * z,
        b = p.z - sin(a) * side * 1.13 + cos(a) * z;
      heights.push(ground(x, b));
      if (p.track > 0.09)
        for (let k of [-0.18, 0, 0.18])
          rut(
            x + cos(a) * k,
            b - sin(a) * k,
            a,
            31 +
              (f ? p.cargo * 6.1 : -p.cargo * 1.2) +
              (f ? -1 : 1) * p.transfer * 80,
            abs(p.v),
          );
    }
  if (p.track > 0.09) p.track = 0;
  support(p);
}
export function tool() {
  if (p.i) return attachment(p);
  let a = p.a + p.steer * 0.5,
    t = p.blade ? 0 : p.tilt,
    b = -0.505 + p.lift * 1.17;
  let reach = p.blade ? 0.45 : 0.94;
  let d =
    0.48 +
    (2.51 + max(0, p.lift - 0.6) * 3.6) * cos(b) +
    reach * cos(t) +
    0.29 * sin(t);
  let y =
    p.y +
    1.46 +
    (2.51 + max(0, p.lift - 0.6) * 3.6) * sin(b) +
    reach * sin(t) -
    0.29 * cos(t);
  return {
    x: p.x - sin(a) * d,
    z: p.z - cos(a) * d,
    y,
    a,
    w: p.blade ? 1.58 : width(p),
  };
}
restart();
export function swap() {
  if (p.load + (p.solidV || 0) > 1e-8 || abs(p.v) > 0.05) return false;
  release(tool());
  p.blade = !p.blade;
  p.flat = false;
  p.mode = "";
  p.tilt = 0;
  p.lift = 0.18;
  p.stop = false;
  return true;
}
const approach = (v, t, s) => v + clamp(t - v, -s, s);
const key = (k) => +keys.has(k);
export function stepSim(dt, obstacles = []) {
  if (world.enabled) follow(p, parked, falling, obstacles);
  const old = { x: p.x, z: p.z, a: p.a };
  const pose = { x: p.x, z: p.z, a: p.a, slew: p.slew, lift: p.lift, arm: p.arm, tilt: p.tilt };
  core(dt, obstacles);
  collide(p, pose, dt);
  environmentStep(p, tool(), old, input, dt, parked, overBed);
}
function core(dt, obstacles) {
  gravity(dt, p);
  if (p.i) {
    fleetStep(p, input, keys, dt, obstacles);
    return;
  }
  let old = tool(),
    gas = clamp(
      input.drive ||
        key("w") - key("s") ||
        key("gas") * input.gear * (input.gas || 1),
      -1,
      1,
    );
  let l = input.lift || key("r") - key("f"),
    t = input.curl || key("t") - key("g");
  if (p.park || !p.engine || !input.gear) gas = 0;
  if (p.precise) {
    gas *= 0.38;
    l *= 0.42;
    t *= 0.42;
  }
  if (!p.engine) {
    p.v = approach(p.v, 0, dt * 4);
    p.rpm = 0;
    p.hyd = 0;
    return;
  }
  let lastLift = p.lift,
    lastTilt = p.tilt,
    lastV = p.v,
    lastY = p.y;
  p.relief = 0;
  p.impact = 0;
  p.contactArea = 0;
  p.pressure = 0;
  p.throttle = approach(p.throttle, abs(gas), dt * (gas ? 2.2 : 3.8));
  let hydraulic =
    dt /
    (1 +
      0.055 * ((p.solidT || 0) + p.cargo + (p.extraMass || 0)) +
      0.018 * p.work);
  if (l || t) {
    p.mode = "";
    p.flat = !p.blade && !t && l < 0 && abs(p.tilt) < 0.07;
  }
  if (p.mode === "cut" || p.mode === "carry" || p.mode === "dump")
    p.flat = false;
  if (p.mode === "press") {
    p.flat = true;
    p.tilt = approach(p.tilt, 0, hydraulic * 1.2);
    p.lift = approach(p.lift, 0, hydraulic * 0.5);
    if (!p.lift && !p.tilt) p.mode = "";
  } else if (p.mode === "raise") {
    p.lift = approach(p.lift, 0.52, hydraulic * 0.54);
    if (p.lift === 0.52) p.mode = "";
  } else if (p.mode === "cut") {
    p.tilt = approach(p.tilt, p.blade ? 0 : -0.036, hydraulic * 1.2);
    p.lift = approach(p.lift, 0, hydraulic * 0.52);
    if (!p.lift && (p.blade || p.tilt === -0.036)) p.mode = "";
  } else if (p.mode === "carry") {
    p.tilt = approach(p.tilt, 0.46, hydraulic * 1.15);
    p.lift = approach(p.lift, 0.4, hydraulic * 0.48);
    if (p.lift === 0.4 && p.tilt === 0.46) p.mode = "";
  } else if (p.mode === "dump") {
    p.lift = approach(p.lift, p.highDump ? 0.98 : 0.48, hydraulic * 0.54);
    if (p.lift === (p.highDump ? 0.98 : 0.48))
      p.tilt = approach(p.tilt, -1.02, hydraulic * 1.2);
    if (!p.load && !p.solidV) p.mode = "carry";
  } else {
    p.lift = clamp(p.lift + l * hydraulic * 0.46, 0, 1);
    if (!p.blade) p.tilt = clamp(p.tilt + t * hydraulic * 1.02, -1.1, 0.64);
  }
  if (!p.blade) p.tilt = max(p.tilt, -0.09 - 3.6 * p.lift);
  p.steer = approach(
    p.steer,
    clamp(input.turn || key("a") - key("d"), -1, 1),
    dt * 1.8,
  );
  let mat = surface(p.x, p.z);
  let braking = p.park || key(" ") || gas * p.v < 0;
  if (gas <= 0) p.stop = false;
  let dock =
    !p.won &&
    p.source > 1 &&
    p.lift > 0.19 &&
    abs(old.x + origin.x) < 0.9 &&
    abs(old.z + origin.z + 9.97) < 0.1 &&
    gas > 0;
  if (dock) p.stop = true;
  let power =
    (mat.grip * (1 - stats.rain * 0.22)) /
    (1 + (p.cargo + (p.solidT || 0)) * 0.083 + p.work * 0.27);
  p.rpm = approach(
    p.rpm,
    760 +
      min(
        1480,
        p.throttle * 830 + abs(p.v) * 99 + p.work * 57 + (p.mode ? 183 : 0),
      ),
    dt * 1190,
  );
  p.hyd = min(1, (abs(lastLift - p.lift) * 1.8 + abs(lastTilt - p.tilt)) / dt);
  let target =
    gas *
    p.throttle *
    (p.manual ? [0, 0.32, 0.62, 1][p.manual] : 1) *
    (gas > 0 ? 6 : 3.2) *
    power;
  if (
    gas > 0 &&
    p.source > 1 &&
    p.lift > 0.19 &&
    abs(old.x + origin.x) < 0.9 &&
    old.z + origin.z > -9.97
  )
    target = min(target, Math.sqrt(3.7 * (old.z + origin.z + 9.97)));
  if (!p.blade && p.load > 2 && p.tilt < 0 && gas > 0)
    target = min(target, 0.38 + (p.cap - p.load) * 0.68);
  p.v = approach(
    p.v,
    braking ? 0 : target,
    dt *
      (braking
        ? (4.95 * (input.brake || 1)) / (1 + p.cargo * 0.04)
        : gas
          ? abs(p.v) > abs(target)
            ? 2.35 + p.work * 0.19
            : 2.26 * power * (0.28 + 0.72 * p.throttle)
          : 2.48),
  );
  if (abs(p.v) > 0.12 && !braking) p.v -= p.pitch * dt * 4;
  if (p.stop) p.v = 0;
  p.slip = gas * clamp((p.work - 1.2) * 0.24 + (0.83 - mat.grip), 0, 1);
  let { a, x, z } = advance(p, dt, mat.grip);
  if (
    max(abs(x + origin.x), abs(z + origin.z)) >
      (world.enabled ? world.limit : 40) ||
    obstacles.some(([u, v, r]) =>
      [-2.1, 0, 1.65].some(
        (d) => hypot(x + d * sin(a) - u, z + d * cos(a) - v) < r + 1.38,
      ),
    )
  )
    p.v = 0;
  else {
    p.a = a;
    p.x = x;
    p.z = z;
  }
  p.track += abs(p.v) * dt;
  p.distance += abs(p.v) * dt;
  contacts();
  p.transfer = approach(
    p.transfer,
    clamp(((p.v - lastV) / dt) * 0.008, -0.052, 0.04),
    dt * 0.19,
  );
  p.bounce += (lastY - p.y - p.bounce) * 0.31;
  p.impact = abs(lastY - p.y) > 0.044 || abs(lastV - p.v) > 1 ? 1 : 0;
  let b = tool(),
    work = 0,
    load = p.load + (p.solidV || 0);
  if (b.y > old.y + 0.001 || hypot(b.x - old.x, b.z - old.z) > 0.001)
    release(old);
  if ((p.flat && abs(p.tilt) < 0.07) || (p.blade && p.v < -0.001)) {
    work = grade(b, p, dt, p.blade);
  } else if (
    p.v >= 0 &&
    b.y < old.y + 0.05 &&
    p.tilt > -0.39 &&
    (p.v > 0.001 || b.y < old.y || abs(b.a - old.a) > 0.00001)
  ) {
    work = sweep(old, b, p, p.v > 0.001);
  }
  if (p.load + (p.solidV || 0) >= p.cap - 1e-8 && load < p.cap - 1e-8) {
    p.mode = "carry";
    p.stop = true;
    p.v = 0;
  }
  p.work +=
    (min(12, work / dt) - p.work) * (1 - Math.exp(-dt * (work ? 7 : 4)));
  p.grime = min(
    1,
    p.grime +
      work * 0.012 +
      abs(p.v) * dt * (mat.name === "Mud" ? 0.045 : 0.001),
  );
  if (p.tilt < -0.39 && p.load > 0) {
    discharge(p, b, dt * (-p.tilt - 0.39) * 6.7);
  }
  settle(b, stats.rain);
  if (!p.won && p.delivered >= goal && filled() >= goal) p.won = true;
}
