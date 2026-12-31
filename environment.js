// Positions are absolute world metres. Only terrain queries and the view use floating-origin coordinates.
import { origin } from "./landscape";
import {
  h,
  id,
  ground,
  move,
  area,
  step,
  bed,
  mass,
  density,
  comp,
  cover,
  mark,
  clamp,
} from "./soil";
const { sin, cos, hypot, max, min, abs, PI } = Math;
const originals = new Map(),
  changes = new Map(),
  bins = new Map(),
  grass = new Map(),
  carried = new Set();
let serial = 0,
  clock = 0,
  bank = 0;
export const events = [],
  worldObjects = { rev: 0, nearby: 0 };
const grid = (x, z) => Math.floor(x / 12) + "," + Math.floor(z / 12);
const groundAt = (x, z) => ground(x - origin.x, z - origin.z);
const cell = (x, z) => id(x - origin.x, z - origin.z);
function index(o) {
  const k = grid(o.x, o.z);
  if (k === o.bin) return;
  bins.get(o.bin)?.delete(o);
  if (!bins.has(k)) bins.set(k, new Set());
  bins.get(k).add(o);
  o.bin = k;
}
function dirty(o) {
  changes.set(o.key, o);
  index(o);
  worldObjects.rev++;
}
function sound(name, o, count = 5) {
  if (events.length < 36) events.push({ name, x: o.x, y: o.y, z: o.z, count });
}
export function object(key) {
  return changes.get(key) || originals.get(key);
}
export function seedObject(key, kind, x, y, z, r, length = 0, dynamic = false) {
  if (object(key)) return object(key);
  const stone = kind === "rock",
    volume = stone ? (4 * PI * r ** 3) / 3 : PI * r * r * length;
  let o = {
    key,
    kind,
    x,
    y,
    z,
    r,
    length,
    volume,
    mass: volume * (stone ? 2.58 : 0.69),
    density: stone ? 2.58 : 0.69,
    friction: stone ? 0.49 : 0.72,
    hardness: stone ? 0.74 : 0.48,
    shape: length ? "capsule" : "sphere",
    vx: 0,
    vz: 0,
    vy: 0,
    spin: 0,
    angle: 0,
    roll: 0,
    damage: 0,
    lean: 0,
    burial: 0,
    root: y,
    carrier: -1,
    asleep: true,
  };
  if (dynamic) dirty(o);
  else {
    originals.set(key, o);
    index(o);
  }
  return o;
}
function spawn(...a) {
  return seedObject("part" + ++serial, ...a, true);
}
function remove(o) {
  o.gone = true;
  dirty(o);
  bins.get(o.bin)?.delete(o);
}
export function visible(x, z, range) {
  let out = [];
  for (
    let i = Math.floor((x - range) / 12);
    i <= Math.floor((x + range) / 12);
    i++
  )
    for (
      let j = Math.floor((z - range) / 12);
      j <= Math.floor((z + range) / 12);
      j++
    ) {
      const list = bins.get(i + "," + j);
      if (list)
        for (const o of list)
          if (!o.gone && abs(o.x - x) <= range && abs(o.z - z) <= range)
            out.push(o);
    }
  return out;
}
export function unloadFar(x, z) {
  for (const [key, o] of originals)
    if (key.startsWith("tile") && max(abs(x - o.x), abs(z - o.z)) > 110) {
      originals.delete(key);
      if (!changes.has(key)) bins.get(o.bin)?.delete(o);
    }
}
export function snapshot() {
  return {
    serial,
    clock,
    bank,
    objects: Array.from(changes.values()),
    grass: [...grass],
  };
}
export function restoreObjects(s = {}) {
  bins.clear();
  carried.clear();
  changes.clear();
  grass.clear();
  events.length = 0;
  clock = s.clock || 0;
  bank = s.bank || 0;
  serial = s.serial || 0;
  for (const o of s.objects || []) changes.set(o.key, { ...o, bin: null });
  for (const [k, v] of s.grass || []) grass.set(k, v);
  for (const [k, o] of originals) {
    o.bin = null;
    if (!changes.has(k)) index(o);
  }
  for (const o of changes.values())
    if (!o.gone) {
      index(o);
      if (o.carrier >= 0) carried.add(o);
    }
  worldObjects.rev++;
}
export function resetObjects() {
  restoreObjects();
}
export function credits() {
  return bank;
}
const tuft = (x, z) => Math.floor(x * 2) + "," + Math.floor(z * 2);
export function growth(x, z) {
  const k = tuft(x, z),
    until = grass.get(k);
  if (until === -1) return 0;
  if (until > clock) return 0.08 + 0.92 * (1 - (until - clock) / 90);
  if (until) grass.delete(k);
  return 1;
}
function flatten(x, z, permanent = false) {
  let k = tuft(x, z);
  if (grass.get(k) !== -1) grass.set(k, permanent ? -1 : clock + 90);
}
function wake(o) {
  o.asleep = false;
  o.rest = 0;
  dirty(o);
}
function wakeCopy(o) {
  if (changes.has(o.key)) return o;
  bins.get(o.bin).delete(o);
  let a = { ...o, bin: null };
  dirty(a);
  return a;
}
function holeRim(o) {
  for (let i = -1; i <= 1; i++) {
    move(cell(o.x + i * step, o.z), cell(o.x + i * step, o.z + 0.43), 0.055);
    flatten(o.x + i * step, o.z, true);
  }
}
function hole(o) {
  for (let u = -2; u <= 2; u++)
    for (let v = -2; v <= 2; v++) {
      let d = hypot(u, v);
      if (d > 2.4) continue;
      const x = o.x + u * step,
        z = o.z + v * step;
      move(
        cell(x, z),
        cell(o.x + (u || 1) * 0.47, o.z + v * 0.47),
        0.31 * (1 - d * 0.31),
      );
      flatten(x, z, true);
    }
}
function splitRock(o) {
  remove(o);
  sound("break", o, 22);
  const count = 8,
    r = o.r / 2;
  for (let i = 0; i < count; i++) {
    let a = i * 2.4,
      d = o.r * (0.45 + 0.13 * i);
    const q = spawn(
      "rock",
      o.x + sin(a) * d,
      o.y + r * (i % 3),
      o.z + cos(a) * d,
      r,
      0,
    );
    q.vx = sin(a) * 1.1;
    q.vz = cos(a) * 1.1;
    q.vy = 0.7;
    q.asleep = false;
  }
}
function splitLog(o) {
  remove(o);
  sound("wood", o);
  for (const sign of [-1, 1]) {
    const d = sign * o.length * 0.25;
    let q = spawn(
      "log",
      o.x + d * sin(o.angle),
      o.y,
      o.z + d * cos(o.angle),
      o.r,
      o.length * 0.5,
    );
    q.angle = o.angle;
    q.asleep = false;
  }
}
function growFall(o, dt, force, dir) {
  const radius = 0.22 + o.r;
  const loss =
      o.root -
      (2 * groundAt(o.x, o.z) +
        groundAt(o.x + radius, o.z) +
        groundAt(o.x - radius, o.z) +
        groundAt(o.x, o.z + radius) +
        groundAt(o.x, o.z - radius)) /
        6,
    weak = clamp(loss / (o.r * 2 + 0.16), 0, 1);
  if (!o.falling) {
    const limit = 12 + o.r * o.r * 1800;
    if (force > limit * 0.34 || weak > 0.78) {
      o = wakeCopy(o);
      o.angle = dir;
      o.damage += dt * (force / limit + weak * 3);
      dirty(o);
      if (o.damage >= 1 || weak > 0.87) {
        o.falling = true;
        o.spin = 0.29;
        sound("crack", o, 13);
      }
    }
    if (!o.falling) {
      if (force || o.lean > 0.0001) {
        o = wakeCopy(o);
        o.lean +=
          ((force ? min(0.19, (force / limit) * 0.065) : 0) - o.lean) * dt * 6;
        o.angle = dir;
        dirty(o);
      }
      return;
    }
  }
  o.spin += (dt * 14.715 * sin(o.lean + 0.04)) / o.length;
  o.lean += dt * o.spin;
  dirty(o);
  const dx = sin(o.angle),
    dz = cos(o.angle);
  let end = groundAt(o.x + dx * o.length, o.z + dz * o.length);
  if (o.lean > 1.72 || o.root + cos(o.lean) * o.length <= end + o.r) {
    const len = o.length - 0.36;
    let log = spawn(
      "log",
      o.x + dx * len * 0.5,
      o.root + 0.34 + cos(o.lean) * len * 0.5,
      o.z + dz * len * 0.5,
      o.r,
      len,
    );
    log.angle = o.angle;
    log.asleep = false;
    log.leafy = true;
    for (let j = 0; j < len; j += 0.25) flatten(o.x + dx * j, o.z + dz * j);
    holeRim(o);
    o.kind = "stump";
    o.volume = PI * o.r * o.r * 0.36;
    o.mass = o.volume * o.density;
    o.waitClear = true;
    o.length = 0.36;
    o.y = o.root + 0.18;
    o.damage = 0;
    o.lean = 0;
    o.falling = false;
    sound("wood", log, 24);
    dirty(o);
  }
}
function segment(o, x, z) {
  const d =
    o.kind === "log"
      ? clamp(
          (x - o.x) * sin(o.angle) + (z - o.z) * cos(o.angle),
          -o.length / 2,
          o.length / 2,
        )
      : 0;
  return [o.x + sin(o.angle) * d, o.z + cos(o.angle) * d];
}
function body(o, dt) {
  let floor = groundAt(o.x, o.z);
  if (o.kind === "log") {
    const d = o.length * 0.44,
      dx = sin(o.angle) * d,
      dz = cos(o.angle) * d;
    const a = groundAt(o.x + dx, o.z + dz),
      b = groundAt(o.x - dx, o.z - dz);
    o.pitch = Math.atan2(a - b, d * 2);
    floor = max(floor, (a + b) * 0.5);
  }
  const gap = o.y - o.r - floor;
  if (o.asleep && o.support === floor && gap < 0.006) return;
  if (
    o.asleep &&
    o.support === undefined &&
    gap <= 0.001 &&
    gap >= -0.005 &&
    o.kind === "rock"
  ) {
    const slope =
      hypot(
        groundAt(o.x + 0.2, o.z) - groundAt(o.x - 0.2, o.z),
        groundAt(o.x, o.z + 0.2) - groundAt(o.x, o.z - 0.2),
      ) / 0.4;
    if (slope < 0.12) return;
  }
  o = wakeCopy(o);
  if (gap < -0.01 && o.vy >= -0.15 && hypot(o.vx, o.vz) < 0.03) {
    o.burial = -gap;
    o.support = floor;
    o.vy = 0;
    o.asleep = true;
    dirty(o);
    return;
  }
  o.burial = 0;
  if (gap > 0) o.vy -= 9.81 * dt;
  o.y += o.vy * dt;
  if (o.y <= floor + o.r + 0.004) {
    if (o.vy < -2.5) sound(o.kind === "rock" ? "stone" : "wood", o);
    o.y = floor + o.r;
    o.vy = 0;
    const d = max(0.16, min(o.r, 0.48));
    let x = (groundAt(o.x - d, o.z) - groundAt(o.x + d, o.z)) / (2 * d),
      z = (groundAt(o.x, o.z - d) - groundAt(o.x, o.z + d)) / (2 * d);
    const slope = hypot(x, z),
      a =
        (6.8 * max(0, slope - o.friction * (o.kind === "rock" ? 0.25 : 0.66))) /
        max(0.01, slope);
    o.vx += a * x * dt;
    o.vz += a * z * dt;
    let speed = hypot(o.vx, o.vz),
      drag = max(
        0,
        1 -
          (dt * o.friction * (o.kind === "rock" ? 2.3 : 6)) / max(0.001, speed),
      );
    o.vx *= drag;
    o.vz *= drag;
  }
  o.x += o.vx * dt;
  o.z += o.vz * dt;
  o.support = floor;
  if (o.kind === "rock") o.spin = hypot(o.vx, o.vz) / o.r;
  else {
    o.angle += o.spin * dt;
    o.spin *= 0.95;
  }
  o.roll += dt * o.spin;
  o.rest = hypot(o.vx, o.vz, o.vy) < 0.01 ? (o.rest || 0) + 1 : 0;
  o.asleep = o.rest > 14;
  dirty(o);
}
function pick(o, p) {
  o = wakeCopy(o);
  o.carrier = p.i;
  carried.add(o);
  o.vx = o.vy = o.vz = o.spin = 0;
  o.burial = 0;
  p.solidT = (p.solidT || 0) + o.mass;
  p.solidV = (p.solidV || 0) + o.volume;
  dirty(o);
  sound(o.kind === "log" ? "wood" : "metal", o);
  return o;
}
function drop(o, p) {
  p.solidV = max(0, (p.solidV || 0) - o.volume);
  p.solidT = max(0, (p.solidT || 0) - o.mass);
  o.carrier = -1;
  carried.delete(o);
  if (p.solidV < 1e-8) p.solidV = p.solidT = 0;
  wake(o);
}
function fits(p, o) {
  return (
    (p.solidV || 0) + p.load + o.volume <= p.cap + 0.00001 &&
    p.cargo + (p.solidT || 0) + o.mass <= [6, 0, 4.8, 18, 0, 0, 0, 1.7][p.i]
  );
}
export function sell(p) {
  if (
    p.i !== 3 ||
    abs(p.v) > 0.1 ||
    hypot(p.x + origin.x + 14, p.z + origin.z - 4) > 10
  )
    return "Park hauler within 10 m of depot (−14, 4)";
  let payment = 0;
  for (let o of carried)
    if (o.carrier === 3 && o.kind === "log") {
      payment += Math.round(o.mass * 130);
      drop(o, p);
      remove(o);
    }
  bank += payment;
  return payment
    ? "Timber sold +$" + payment + " · $" + bank
    : "No timber loaded";
}
export function tow(p) {
  if (p.chain) {
    p.chain = null;
    return "Chain released";
  }
  const x = p.x + origin.x,
    z = p.z + origin.z;
  let nearest = visible(x, z, 7)
    .filter(
      (o) =>
        ["log", "rock"].includes(o.kind) &&
        o.carrier === -1 &&
        o.burial < o.r &&
        (o.r > 0.17 || o.kind === "log"),
    )
    .sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z))[0];
  if (!nearest) return "Move within 7 m of a log or rock";
  p.chain = nearest.key;
  p.chainLength = clamp(hypot(x - nearest.x, z - nearest.z), 3.6, 6);
  return "Chain attached · drive away";
}
function carry(o, p, b, truck, over) {
  const x = p.x + origin.x,
    z = p.z + origin.z;
  let a = p.a,
    slot = 0;
  for (const other of carried) {
    if (other === o) break;
    if (other.carrier === p.i) slot++;
  }
  const across = slot ? (slot % 2 ? 1 : -1) * min(0.78, o.r * 2.05) : 0;
  if (p.i === 3) {
    o.x = x + sin(a) * 1.29;
    o.z = z + cos(a) * 1.29;
    o.y = p.y + 1.68 + o.r + p.lift * 0.9;
    o.angle = a;
  } else {
    o.x = b.x + origin.x;
    o.z = b.z + origin.z;
    o.y = b.y + o.r * 0.7;
    o.angle = b.a + PI / 2;
  }
  const lane = p.i === 3 ? a : b.a;
  o.x += across * cos(lane);
  o.z -= across * sin(lane);
  o.y += Math.floor(slot / 3) * 1.8 * o.r;
  o.pitch = 0;
  index(o);
  const release =
    p.i === 3
      ? p.lift > 0.47
      : p.head === "Grapple"
        ? !p.closed
        : p.tilt < -0.39;
  if (!release) return;
  drop(o, p);
  if (p.i !== 3 && over(b) && fits(truck, o) && o.length <= 5.5) {
    o = pick(o, truck);
    o.x = truck.x + origin.x + sin(truck.a) * 1.29;
    o.z = truck.z + origin.z + cos(truck.a) * 1.29;
    o.y = truck.y + 1.68 + o.r;
    o.angle = truck.a;
    index(o);
  } else {
    if (p.i === 3) {
      o.x = x + sin(a) * 4.8;
      o.z = z + cos(a) * 4.8;
    }
    o.vy = -0.35;
    o.vx = -sin(a) * 0.5;
    o.vz = -cos(a) * 0.5;
  }
}
export function environmentStep(p, b, old, input, dt, parked, over) {
  clock += dt;
  if (clock % 20 < dt)
    for (let [k, v] of grass) if (v !== -1 && v < clock) grass.delete(k);
  const x = p.x + origin.x,
    z = p.z + origin.z,
    tx = b.x + origin.x,
    tz = b.z + origin.z;
  const ex = p.i === 2,
    head = ex ? p.head : null,
    blade = p.blade || p.i === 1 || p.i === 5;
  const active = visible(x, z, 19),
    c = cos(b.a),
    s = sin(b.a),
    drive = p.engine ? max(abs(p.throttle || 0), abs(input.drive || 0)) : 0;
  worldObjects.nearby = active.length;
  p.pulse = max(0, (p.pulse || 0) - dt);
  for (let o of carried)
    if (o.carrier === p.i && !o.gone) carry(o, p, b, parked[3], over);
  if (
    p.chain &&
    (!object(p.chain) ||
      object(p.chain).gone ||
      object(p.chain).carrier >= 0 ||
      hypot(x - object(p.chain).x, z - object(p.chain).z) > 14)
  )
    p.chain = null;
  for (let q of p.contacts || [])
    if (abs(p.v) > 0.02) flatten(q.X + origin.x, q.Z + origin.z);
  if (b.y < ground(b.x, b.z) + 0.04 && p.work > 0.005)
    for (let u = -b.w; u <= b.w; u += 0.28)
      flatten(tx + c * u, tz - s * u, true);
  let blocked = false,
    hit = false;
  const bodies = [];
  for (let original of active) {
    let o = object(original.key);
    if (o.gone || o.carrier >= 0) continue;
    const [ox, oz] = segment(o, tx, tz),
      dx = ox - tx,
      dz = oz - tz;
    const side = dx * c - dz * s,
      long = dx * s + dz * c;
    const f = groundAt(o.x, o.z);
    const buried = o.kind !== "tree" && f > o.y + o.r + 0.04;
    const distance = hypot(dx, dz);
    const contact =
      abs(side) < b.w + o.r &&
      abs(long) < o.r + 0.23 &&
      b.y < o.y + o.r + 0.09 &&
      b.y > o.y - o.r - 0.24 &&
      !buried;
    const [cx, cz] = segment(o, x, z),
      u = (cx - x) * cos(p.a) - (cz - z) * sin(p.a),
      v = (cx - x) * sin(p.a) + (cz - z) * cos(p.a);
    const hull =
      abs(u) < 1.17 + o.r &&
      abs(v) < p.base * 0.52 + 0.45 + o.r &&
      !buried &&
      o.y + o.r >= p.y - 0.12 &&
      o.y - o.r < p.y + 2.55;
    const force =
      (p.weight * 5.3 + (p.kw || 0) * 0.08) * min(1, drive + abs(p.v) * 0.32);
    if (o.kind === "bush") {
      if (
        hull ||
        contact ||
        abs(f - o.root) > 0.13 ||
        growth(o.x, o.z) < 0.21
      ) {
        remove(wakeCopy(o));
        flatten(o.x, o.z, true);
      }
      continue;
    }
    if (o.kind === "tree") {
      let pushing =
        (hull ||
          (abs(side) < b.w + o.r &&
            abs(long) < o.r + 0.21 &&
            b.y < o.root + 1.15 &&
            b.y > o.root - 0.55)) &&
        !o.falling;
      if (pushing && (v * p.v <= 0 || !v)) blocked = true;
      growFall(o, dt, pushing ? force : 0, Math.atan2(o.x - x, o.z - z));
      continue;
    }
    if (o.kind === "stump") {
      if (!contact) o.waitClear = false;
      if (
        contact &&
        !o.waitClear &&
        (drive > 0.04 || (ex && input.lift < -0.05)) &&
        (blade || (ex && !head) || p.i === 0) &&
        p.engine
      ) {
        o = wakeCopy(o);
        o.damage += dt * (1 + max(0, o.root - f) * 8) * (p.weight / 12);
        dirty(o);
        if (o.damage > 1.3 || f < o.root - 0.25) {
          hole(o);
          o.kind = "log";
          o.length = 0.36;
          o.damage = 0;
          o.y = f + o.r;
          wake(o);
          sound("wood", o);
          continue;
        }
      }
      if (f < o.root - 0.28) {
        o = wakeCopy(o);
        o.kind = "log";
        o.length = 0.36;
        wake(o);
      }
      if (hull) blocked = true;
      continue;
    }
    if (
      head === "Breaker" &&
      o.kind === "rock" &&
      o.r >= 0.2 &&
      hypot(distance, max(0, b.y - o.y)) < o.r + 0.085 &&
      !buried &&
      b.y < o.y + o.r + 0.07 &&
      b.y > o.y - 0.2 &&
      p.engine &&
      p.firing &&
      !p.travel &&
      !p.hydLock
    ) {
      hit = true;
      p.pressure = 275;
      p.hyd = 1;
      if (!p.pulse) {
        p.pulse = 0.115 / clamp(p.flow || 1, 0.45, 1.2);
        o = wakeCopy(o);
        o.damage += 0.26 / max(0.45, o.r * o.hardness);
        dirty(o);
        sound("strike", o, 9);
        if (o.damage >= 1) splitRock(o);
      }
      continue;
    }
    if (
      head === "Saw" &&
      contact &&
      o.kind === "log" &&
      p.firing &&
      p.engine &&
      !p.travel &&
      !p.hydLock &&
      o.length > 0.85
    ) {
      o = wakeCopy(o);
      o.damage += dt;
      dirty(o);
      if (o.damage > 0.7) splitLog(o);
      continue;
    }
    if (contact && p.engine && !p.travel && !p.hydLock && !p.chain) {
      if (
        head === "Grapple" &&
        p.closed &&
        !p.solidV &&
        o.mass < 7.5 &&
        o.r < 0.89 &&
        o.length < 10
      ) {
        pick(o, p);
        continue;
      }
      if (
        !head &&
        !blade &&
        [0, 2, 7].includes(p.i) &&
        o.kind === "rock" &&
        o.r < 0.54 &&
        p.tilt > -0.38 &&
        p.tilt < 0.55 &&
        fits(p, o) &&
        (p.v > 0.025 || input.curl > 0.05 || p.mode === "cut")
      ) {
        pick(o, p);
        continue;
      }
    }
    let resist = o.mass * 9.81 * (o.friction + 3 * min(2, o.burial / o.r));
    o.resistance = resist;
    if (o.key === p.chain) {
      let d = hypot(cx - x, cz - z);
      if (d > p.chainLength) {
        const pull = min(force, (d - p.chainLength) * 58);
        if (pull > resist) {
          o = wakeCopy(o);
          wake(o);
          o.vx += ((x - cx) / d) * dt * min(10, (pull - resist) / o.mass);
          o.vz += ((z - cz) / d) * dt * min(10, (pull - resist) / o.mass);
        } else if (d > p.chainLength + 0.55) blocked = true;
      }
    }
    if (
      !buried &&
      (hull || (contact && (blade || !head))) &&
      (o.key !== p.chain || hull)
    ) {
      let push = contact ? force + (ex && p.hyd > 0 ? 31 : 0) : force;
      if (push <= resist || (o.r > 0.75 && p.weight < 8)) {
        if (hull || (contact && p.v > 0)) blocked = true;
      } else {
        o = wakeCopy(o);
        wake(o);
        const dir = contact && blade ? (p.v < 0 ? 1 : -1) : Math.sign(v || -1);
        let a = contact ? b.a : p.a,
          velocity = dir * max(0.42, abs(p.v) * 1.1);
        if (o.r < 0.17) velocity *= 1.65;
        const lateral = o.r < 0.17 && hull ? Math.sign(u) * 1.65 : 0;
        o.vx = sin(a) * velocity + cos(a) * lateral;
        o.vz = cos(a) * velocity - sin(a) * lateral;
        o.vy = o.r < 0.14 && contact ? 0.79 : 0;
        if (o.kind === "log")
          o.spin = clamp((side || u) * velocity * 0.25, -1, 1);
      }
    }
    body(o, dt);
    o = object(o.key);
    if (!o.asleep)
      for (const v of parked) {
        if (!v || v.i === p.i || o.y - o.r > v.y + 2.4 || o.y + o.r < v.y)
          continue;
        const dx = o.x - origin.x - v.x,
          dz = o.z - origin.z - v.z;
        const cs = cos(v.a),
          sn = sin(v.a),
          u = dx * cs - dz * sn,
          w = dx * sn + dz * cs;
        const U = 1.14 + o.r - abs(u),
          W = v.base * 0.55 + 0.4 + o.r - abs(w);
        if (U > 0 && W > 0) {
          const nx = U < W ? cs * Math.sign(u || 1) : sn * Math.sign(w || 1),
            nz = U < W ? -sn * Math.sign(u || 1) : cs * Math.sign(w || 1);
          const speed = min(0, o.vx * nx + o.vz * nz);
          o.x += nx * min(U, W);
          o.z += nz * min(U, W);
          o.vx -= 1.18 * speed * nx;
          o.vz -= 1.18 * speed * nz;
          index(o);
        }
      }
    bodies.push(o);
  }
  if (
    head === "Breaker" &&
    !hit &&
    p.firing &&
    !p.pulse &&
    p.engine &&
    !p.hydLock &&
    !p.travel
  ) {
    const k = cell(tx, tz);
    if (h[k] - bed[k] < 0.035 && abs(b.y - bed[k]) < 0.11) {
      p.pulse = 0.115;
      p.pressure = 275;
      p.hyd = 1;
      let depth = 0.026;
      bed[k] -= depth;
      h[k] -= depth;
      mark(k);
      let r = Math.cbrt((depth * area * 3) / (4 * PI)),
        frag = spawn("rock", tx, h[k] + r, tz, r, 0);
      sound("strike", frag);
    }
  }
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      let a = bodies[i],
        b = bodies[j];
      if ((a.asleep && b.asleep) || a.burial > a.r || b.burial > b.r) continue;
      const [x, z] = segment(a, b.x, b.z),
        [X, Z] = segment(b, x, z);
      let dx = X - x,
        dz = Z - z;
      if (!dx && !dz) dx = 0.001;
      let d = hypot(dx, dz),
        overlap = Math.sqrt(max(0, (a.r + b.r) ** 2 - (a.y - b.y) ** 2)) - d;
      if (overlap < 0.001 || abs(a.y - b.y) > a.r + b.r) continue;
      a = wakeCopy(a);
      b = wakeCopy(b);
      bodies[i] = a;
      bodies[j] = b;
      let nx = dx / d,
        nz = dz / d,
        w = b.mass / (a.mass + b.mass),
        speed = min(0, (b.vx - a.vx) * nx + (b.vz - a.vz) * nz);
      for (let [o, f] of [
        [a, -w],
        [b, 1 - w],
      ]) {
        wake(o);
        o.x += nx * overlap * f;
        o.z += nz * overlap * f;
        o.vx -= 1.2 * speed * f * nx;
        o.vz -= 1.2 * speed * f * nz;
        index(o);
      }
    }
  if (blocked) {
    const retreats = active
      .filter(
        (o) =>
          o.carrier < 0 &&
          !o.gone &&
          o.kind !== "bush" &&
          hypot(o.x - x, o.z - z) < 4.8,
      )
      .every(
        (o) =>
          hypot(o.x - x, o.z - z) >=
          hypot(o.x - old.x - origin.x, o.z - old.z - origin.z),
      );
    if (retreats && (p.x !== old.x || p.z !== old.z) && !p.chain) return;
    p.x = old.x;
    p.z = old.z;
    p.a = old.a;
    p.v = 0;
    p.slip = drive * 0.85;
  }
}
