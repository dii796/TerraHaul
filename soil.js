import { quote, toothPower } from "./systems";
import { origin, regionHeight, cell, road } from "./landscape";
export const N = 513,
  step = 0.1875,
  area = step * step,
  capacity = 3.6;
export const h = new Float64Array(N * N),
  original = h.slice(),
  dest = [],
  active = new Set();
const { sin, cos, hypot, max, min, abs, floor } = Math;
export const clamp = (v, a, b) => min(b, max(a, v));
export function base(x, z) {
  const border = max(abs(x), abs(z));
  if (border >= 48) return regionHeight(x, z);
  if (border > 38) {
    let a = (border - 38) / 10;
    return localBase(x, z) * (1 - a) + regionHeight(x, z) * a;
  }
  return localBase(x, z);
}
function localBase(x, z) {
  const d = hypot(x, z);
  if (abs(z + 26) < 7 && abs(x) < 29) {
    const bank = clamp((abs(z + 26) - 2.1) / 4.9, 0, 1);
    const crossing = abs(x) < 2.55 ? 0.06 : -0.43;
    return crossing * (1 - bank) + bank * (1.2 + 0.5 * cos(x * 0.33));
  }
  return (
    clamp((d - 17) / 20, 0, 1) *
      (2 +
        1.3 * sin(x * 0.24 + cos(z * 0.23)) +
        cos(z * 0.33) +
        0.35 * sin(x * 0.8 + z * 0.42)) +
    0.025 * sin(x * 2) * cos(z)
  );
}
export function reset() {
  active.clear();
  dest.length = 0;
  for (let i = 0; i < h.length; i++) {
    let x = ((i % N) - 256) * step,
      z = (floor(i / N) - 256) * step;
    let cut =
      0.53 *
      clamp((1.87 - abs(x)) / 0.6, 0, 1) *
      clamp((1.35 - abs(z + 10)) / 0.55, 0, 1);
    if (cut > 0) dest.push(i);
    original[i] = h[i] =
      base(x, z) + max(0, 1.16 - hypot(x * 0.57, (z - 5) * 0.59)) - cut;
  }
}

export function ground(x, z) {
  let u = clamp(x / step + 256, 0, 511.999),
    v = clamp(z / step + 256, 0, 511.999),
    i = floor(v) * N + floor(u);
  u %= 1;
  v %= 1;
  return u + v < 1
    ? h[i] + u * (h[i + 1] - h[i]) + v * (h[i + N] - h[i])
    : h[i + N + 1] +
        (1 - u) * (h[i + N] - h[i + N + 1]) +
        (1 - v) * (h[i + 1] - h[i + N + 1]);
}
export function filled() {
  return dest.reduce(
    (s, i) => s + max(0, min(h[i], 0) - original[i]) * area,
    0,
  );
}
export const dirty = new Set(),
  comp = new Float32Array(h.length),
  mass = h.slice(),
  density = h.slice(),
  bed = h.slice(),
  moisture = comp.slice(),
  hardness = comp.slice(),
  cover = h.slice(),
  type = new Uint8Array(h.length);
export const materials = [
  { name: "Earth", grip: 0.93, density: 1.55, repose: 36 },
  { name: "Mud", grip: 0.59, density: 1.32, repose: 29 },
  { name: "Gravel", grip: 0.82, density: 1.7, repose: 40 },
  { name: "Sand", grip: 0.71, density: 1.42, repose: 27 },
  { name: "Clay", grip: 0.74, density: 1.61, repose: 45 },
  { name: "Packed", grip: 0.98, density: 1.91, repose: 46 },
];
export const id = (x, z) =>
  Math.round(x / step) + 256 + (Math.round(z / step) + 256) * N;
export const surface = (x, z) =>
  materials[comp[id(x, z)] > 0.88 ? 5 : type[id(x, z)] || 0];
export function init() {
  origin.x = origin.z = 0;
  origin.revision++;
  archive.clear();
  changed.clear();
  reset();
  comp.fill(0);
  cover.fill(0);
  for (let i = 0; i < h.length; i++) {
    let x = ((i % N) - 256) * step,
      z = (floor(i / N) - 256) * step;
    type[i] =
      hypot(x - 4, z - 4) < 3.5 + 0.6 * sin(z * 2) ||
      hypot(x + 5, z + 5) < 3 + 0.4 * cos(z)
        ? 1
        : abs(x) > 7 && abs(x) < 11
          ? 2
          : x > 11 && z < 0
            ? 3
            : x < -11 && z > 0
              ? 4
              : 0;
    const t = type[i];
    cover[i] = t === 2 ? 0.86 * area : 0;
    moisture[i] = [0.16, 0.94, 0.09, 0.05, 0.58][t];
    hardness[i] = [0.47, 0.18, 0.74, 0.24, 0.78][t];
    density[i] = materials[t].density;
    bed[i] = base(x, z) - 0.86;
    mass[i] = (h[i] - bed[i]) * density[i] * area;
  }
  for (let j = 0; j < 64; j++) dirty.add(j);
}
export const archive = new Map(),
  changed = new Set();
init();
export function mark(i) {
  changed.add(i);
  active.add(i);
  let x = i % N,
    z = floor(i / N);
  for (let u of [x - 1, x + 1])
    for (let v of [z - 1, z + 1])
      if (u > 0 && v > 0 && u < 512 && v < 512)
        dirty.add((u >> 6) + (v >> 6) * 8);
}

// Mass in tonnes. Height is derived from bulk volume and immutable bedrock.
// Incoming soil contributes its own volume before density is mixed.
export function surfaceType(i, t) {
  type[i] = t;
  moisture[i] = [0.16, 0.94, 0.09, 0.05, 0.58][t];
  hardness[i] = [0.47, 0.18, 0.74, 0.24, 0.78][t];
}
function remove(i, depth) {
  const q = min(mass[i], max(0, depth * area * density[i]));
  cover[i] = max(0, cover[i] - q / density[i]);
  if (type[i] === 2 && cover[i] < 0.00001) surfaceType(i, 0);
  mass[i] -= q;
  h[i] = bed[i] + mass[i] / density[i] / area;
  mark(i);
  return q;
}
function deposit(i, q, vol, stone = 0) {
  if (q > 0 && stone > 0) {
    cover[i] += stone;
    if (cover[i] > 0.003 * area) surfaceType(i, 2);
  }
  if (q <= 0) return;
  let v = mass[i] / density[i];
  comp[i] *= v / (v + vol);
  mass[i] += q;
  density[i] = mass[i] / (v + vol);
  h[i] = bed[i] + (v + vol) / area;
  mark(i);
}
export function move(i, j, depth) {
  if (depth < 0) return move(j, i, -depth);
  let rock = cover[i],
    rho = density[i],
    q = remove(i, depth);
  deposit(j, q, q / rho, min(rock, q / rho));
}
// Pressure in kPa. Irreversible pore collapse at constant mass.
// Hardening raises the yield stress and limits subsequent passes.
export function pack(i, pressure, dt, limit) {
  let c = comp[i],
    hard = hardness[i],
    stress = max(0, pressure - 6 - 34 * hard - 22 * c);
  if (!stress || c >= 0.999 || limit <= 0) return 0;
  let delta = min(
    1 - c,
    (1 - c) *
      (1 -
        Math.exp(
          -stress * dt * (0.016 + 0.028 * moisture[i]) * (1 - hard * 0.69),
        )),
  );
  let strain = 0.2 + 0.14 * moisture[i] - 0.13 * hard;
  let column = h[i] - bed[i],
    cap = max(
      0,
      column - mass[i] / ([2.06, 1.94, 2.22, 1.88, 2.12, 2.22][type[i]] * area),
    );
  let drop = min(limit, cap, min(column, 0.48) * strain * delta);
  if (drop < 1e-7) return 0;
  comp[i] = min(1, c + drop / (min(column, 0.48) * strain));
  h[i] -= drop;
  density[i] = mass[i] / ((h[i] - bed[i]) * area);
  mark(i);
  return drop;
}
export function grade(b, p, dt, drag = false) {
  const s = sin(b.a),
    c = cos(b.a),
    w = b.w,
    rows = drag ? 4 : 7,
    seen = new Set(),
    cells = [];
  let high = -Infinity,
    low = Infinity,
    sum = 0;
  for (let q = -Math.floor(w / step); q <= Math.floor(w / step); q++)
    for (let r = 0; r < rows; r++) {
      const u = q * step,
        v = r * step,
        i = id(b.x + c * u + s * v, b.z - s * u + c * v);
      if (seen.has(i)) continue;
      seen.add(i);
      cells.push(i);
      sum += h[i];
      high = max(high, h[i]);
      low = min(low, h[i]);
    }
  if (high < b.y - 0.005) return 0;
  const avg = sum / cells.length,
    plane = max(b.y, avg - 0.035),
    areaContact = area * cells.filter((i) => h[i] >= plane - 0.02).length;
  const pressure = clamp(
    ((p.force || 1) * (drag ? 94 : 205 + p.cargo * 3)) / max(areaContact, 0.3),
    0,
    395,
  );
  p.pressure = pressure;
  p.contactArea = areaContact;
  let work = 0;
  for (let i of cells) {
    let over = h[i] - b.y;
    if (over <= 0) continue;
    let drop = pack(i, pressure, dt, over);
    work += drop * area;
    if (drop > 0 && moisture[i] > 0.7) {
      let x = ((i % N) - 256) * step,
        z = (floor(i / N) - 256) * step,
        side = (x - b.x) * c - (z - b.z) * s;
      let out = (side < 0 ? -1 : 1) * (w + 0.16) - side;
      move(i, id(x + c * out, z - s * out), drop * 0.16);
    }
  }
  // Exchange material from ridges to hollows under the contact plate.
  let target = cells.reduce((a, i) => a + h[i], 0) / cells.length;
  let holes = cells.filter((i) => h[i] < target - 0.001),
    k = 0;
  for (let i of cells) {
    let excess = min(
      h[i] - max(b.y, target),
      dt * (drag ? 1.5 : 0.95) * (1 - hardness[i] * 0.58),
    );
    while (excess > 0.00001 && k < holes.length) {
      let j = holes[k],
        q = min(excess, target - h[j], h[i] - bed[i]);
      if (q <= 1e-7) {
        k++;
        continue;
      }
      move(i, j, q);
      work += q * area;
      excess -= q;
      if (h[j] >= target - 0.0001) k++;
    }
  }
  // Force remaining excess out of the plate footprint. A back-drag
  // sends the windrow along the pull direction instead of collecting it.
  let peak = 0;
  for (let i of cells) {
    let dx = ((i % N) - 256) * step - b.x,
      dz = (floor(i / N) - 256) * step - b.z,
      side = dx * c - dz * s;
    let height = max(0, h[i] - b.y - 0.012);
    if (height > 0.0005) {
      let rate = dt * (1.35 + abs(p.v) * 0.48) * (1 - 0.44 * hardness[i]);
      let edge = (side < 0 ? -1 : 1) * (w + 0.32 + 0.31 * abs(side)),
        back = dx * s + dz * c;
      let j = drag
        ? id(b.x + side * c + s * 0.95, b.z - side * s + c * 0.95)
        : id(b.x + edge * c + s * back, b.z - edge * s + c * back);
      let depth = min(rate, height);
      move(i, j, depth);
      work += depth * area;
    }
    peak = max(peak, h[i] - b.y);
  }
  p.relief = peak;
  return work;
}
// Rasterize the cutting edge at subcell intervals, then move the surplus in
// the tool's forward direction. End strips discharge outboard.
export function sweep(prev, next, p, driving) {
  const n = max(
    1,
    Math.ceil(
      (hypot(next.x - prev.x, next.z - prev.z) + 1.6 * abs(next.a - prev.a)) /
        (step * 0.4),
    ),
  );
  let work = 0;
  for (let k = 1; k <= n; k++) {
    const f = k / n,
      x = prev.x + (next.x - prev.x) * f,
      z = prev.z + (next.z - prev.z) * f,
      a = prev.a + (next.a - prev.a) * f,
      y = prev.y + (next.y - prev.y) * f;
    let s = sin(a),
      c = cos(a),
      w = next.w || 1.35;
    let cx = Math.round(x / step),
      cz = Math.round(z / step);
    for (let u = -11; u <= 11; u++)
      for (let v = -11; v <= 11; v++) {
        let dx = (cx + u) * step - x,
          dz = (cz + v) * step - z,
          side = dx * c - dz * s,
          d = -dx * s - dz * c;
        if (abs(side) > w || abs(d) > step * 0.73) continue;
        let i = cx + 256 + u + (cz + 256 + v) * N,
          depth = h[i] - max(y + side * (next.bank || 0), bed[i]);
        if (depth < 0.000001) continue;
        if (p.i === 2)
          depth = Math.min(
            depth,
            (0.045 + 0.13 * (1 - hardness[i])) * toothPower(p) * (p.flow || 1),
          );
        let q = depth * area;
        let rho = density[i];
        work += q * rho * (0.72 + hardness[i] * 0.6 + comp[i] * 0.42);
        const gravelFraction = min(1, cover[i] / q);
        const kind = type[i];
        remove(i, depth);
        if (
          !p.blade &&
          driving &&
          rho > materials[kind].density &&
          comp[i] > 0.01
        ) {
          const detachedMass = q * rho;
          rho += (materials[kind].density - rho) * Math.min(0.92, comp[i]);
          q = detachedMass / rho;
        }
        if (
          !p.blade &&
          driving &&
          p.tilt < (p.i === 2 ? 0.56 : 0.17) &&
          p.tilt > -0.38 &&
          p.load < (p.cap || capacity) - (p.solidV || 0)
        ) {
          let take = min(q, (p.cap || capacity) - (p.solidV || 0) - p.load);
          p.stone = (p.stone || 0) + take * gravelFraction;
          p.load += take;
          p.appraisal =
            (p.appraisal ?? quote("dirt", p.cargo)) +
            quote(
              kind === 2 ? "gravel" : type[i] === 3 ? "sand" : "dirt",
              take * rho,
            );
          p.cargo += take * rho;
          if (hypot(x + origin.x, z + origin.z - 5) < 3.15) p.source += take;
          q -= take;
        }

        mark(i);
        if (q > 0) {
          let edge = abs(side) > w - 0.2 ? Math.sign(side) * 0.32 : 0;
          let j = id(
            x + c * (side + edge) - s * 0.34,
            z - s * (side + edge) - c * 0.34,
          );
          deposit(j, q * rho, q, q * gravelFraction);
          mark(j);
        }
      }
  }
  return work;
}
export function settle(tool, rain = 0) {
  let s = sin(tool.a),
    c = cos(tool.a);
  for (let i of [...active]) {
    active.delete(i);
    let u = i % N,
      v = floor(i / N);
    if (u < 2 || v < 2 || u > N - 3 || v > N - 3) continue;
    let dx = (u - 256) * step - tool.x,
      dz = (v - 256) * step - tool.z;
    let near =
      abs(dx) < 2.2 && abs(dz) < 2.2 && abs(dx * c - dz * s) < tool.w + 0.07;
    let d = -dx * s - dz * c;
    for (let offset of [1, -1, N, -N]) {
      let j = i + offset,
        diff = h[i] - h[j],
        high = diff > 0 ? i : j,
        // Local active-cell version of the sandbox wetness and hardening rule.
        wetness = Math.min(1, rain * 0.5 + (type[high] === 1 ? 0.35 : 0)),
        limit =
          step *
          Math.tan((materials[type[high]].repose * Math.PI) / 180) *
          (1 + 0.65 * comp[high]) *
          (1 - 0.55 * wetness);
      if (abs(diff) < limit + 0.003) continue;
      if (near && max(h[i], h[j]) > tool.y) {
        let e = d - (abs(offset) === 1 ? s : c) * Math.sign(offset) * step;
        if (d * e <= 0 || min(abs(d), abs(e)) < 0.73 * step) continue;
      }
      let slide = Math.min(
        Math.max(0, h[high] - bed[high]) * 0.25,
        (abs(diff) - limit) * 0.25,
      );
      move(i, j, Math.sign(diff) * slide);
    }
  }
}
export function release(tool) {
  for (let x = -10; x <= 10; x++)
    for (let z = -10; z <= 10; z++) active.add(id(tool.x, tool.z) + x + z * N);
}
export function pour(tool, volume, tonnes) {
  let s = sin(tool.a),
    c = cos(tool.a),
    cells = new Set();
  for (let j = -6; j <= 6; j++)
    for (let k = 0; k < 6; k++) {
      let u = j * step,
        v = 0.38 + k * step;
      cells.add(id(tool.x + c * u - s * v, tool.z - s * u - c * v));
    }
  let low = Infinity,
    total = 0;
  for (let i of cells) low = min(low, h[i]);
  for (let i of cells) total += max(0, low + 0.15 - h[i]);
  for (let i of cells) {
    let fraction = max(0, low + 0.15 - h[i]) / total;
    deposit(
      i,
      tonnes * fraction,
      volume * fraction,
      (tool.stone || 0) * fraction,
    );
    mark(i);
  }
}

export function rut(x, z, a, force, speed) {
  let i = id(x, z),
    drop = pack(i, force / 0.28, 0.055 / max(1, speed * 0.45), 0.016);
  if (drop < 0.000001) return;
  let side = 0.35;
  for (let sign of [-1, 1])
    move(
      i,
      id(x + sign * side * cos(a), z - sign * side * sin(a)),
      drop * (0.05 + 0.22 * moisture[i]),
    );
}
// Only edited cells leave the moving simulation window. Keys fit exactly in 53 bits.
const keyAt = (u, v) => u + v * 8000000;
export function flush() {
  for (let i of changed) {
    let key = keyAt(
      origin.x / step + (i % N) - 256,
      origin.z / step + floor(i / N) - 256,
    );
    archive.set(key, [h[i], comp[i], mass[i], density[i], cover[i]]);
  }
  changed.clear();
}
const grids = [
  h,
  original,
  mass,
  density,
  bed,
  type,
  moisture,
  hardness,
  comp,
  cover,
];
function setCell(i, u, v, buffers = grids) {
  const [
    h,
    original,
    mass,
    density,
    bed,
    type,
    moisture,
    hardness,
    comp,
    cover,
  ] = buffers;
  let x = u * step,
    z = v * step,
    out = max(abs(x), abs(z)) > 48;
  let t = out
    ? road(x, z) < 3
      ? 2
      : [0, 1, 3, 2, 1, 3, 4, 0, 2, 2, 3, 4, 2, 2, 1, 0, 2, 2, 0, 4][cell(x, z)]
    : hypot(x - 4, z - 4) < 3.5 + 0.6 * sin(z * 2) ||
        hypot(x + 5, z + 5) < 3 + 0.4 * cos(z)
      ? 1
      : abs(x) > 7 && abs(x) < 11
        ? 2
        : x > 11 && z < 0
          ? 3
          : x < -11 && z > 0
            ? 4
            : 0;
  type[i] = t;
  cover[i] = t === 2 ? 0.86 * area : 0;
  moisture[i] = [0.16, 0.94, 0.09, 0.05, 0.58][t];
  hardness[i] = [0.47, 0.18, 0.74, 0.24, 0.78][t];
  let y = base(x, z),
    cut =
      0.53 *
      clamp((1.87 - abs(x)) / 0.6, 0, 1) *
      clamp((1.35 - abs(z + 10)) / 0.55, 0, 1);
  bed[i] = y - 0.86;
  original[i] = h[i] = out
    ? y
    : y + max(0, 1.16 - hypot(x * 0.57, (z - 5) * 0.59)) - cut;
  density[i] = materials[t].density;
  comp[i] = 0;
  mass[i] = (h[i] - bed[i]) * density[i] * area;
  let edit = archive.get(keyAt(u, v));
  if (edit) {
    [h[i], comp[i], mass[i], density[i], cover[i] = cover[i]] = edit;
    bed[i] = h[i] - mass[i] / density[i] / area;
    if (cover[i] > 0.003 * area) {
      type[i] = 2;
      moisture[i] = 0.09;
      hardness[i] = 0.74;
    } else if (t === 2) {
      type[i] = 0;
      moisture[i] = 0.16;
      hardness[i] = 0.47;
    }
  }
}
// Two reusable incoming strips. Generate a small batch per physics tick.
// The old surface remains authoritative until every incoming sample is ready.
const incoming = [0, 1].map(() => ({
  buffers: grids.map((a) => new a.constructor(64 * N)),
  completed: 0,
  revision: -1,
  sign: 0,
}));
export function predict(axis, sign) {
  let q = incoming[axis];
  if (q.sign !== sign || q.revision !== origin.revision) {
    q.completed = 0;
    q.sign = sign;
    q.revision = origin.revision;
  }
  let end = min(q.completed + 1536, 64 * N);
  while (q.completed < end) {
    let k = q.completed++,
      a = axis ? k % N : floor(k / 64),
      b = axis ? floor(k / N) : k % 64;
    let ext = sign === 1 ? b + 257 : b - 320;
    setCell(
      k,
      origin.x / step + (axis ? a - 256 : ext),
      origin.z / step + (axis ? ext : a - 256),
      q.buffers,
    );
  }
}
export function relocate(x, z) {
  if (x === origin.x && z === origin.z) return;
  flush();
  let dx = (x - origin.x) / step,
    dz = (z - origin.z) / step;
  let loose = [...active];
  active.clear();
  for (let i of loose) {
    let u = (i % N) - dx,
      v = floor(i / N) - dz;
    if (u >= 0 && u < N && v >= 0 && v < N) active.add(u + v * N);
  }
  const u0 = max(0, -dx),
    u1 = min(N, N - dx),
    v0 = max(0, -dz),
    v1 = min(N, N - dz);
  if (u0 < u1 && v0 < v1)
    for (let g of grids) {
      for (let j = v0; j < v1; j++) {
        let v = dz < 0 ? v1 - 1 - j + v0 : j;
        g.copyWithin(
          v * N + u0,
          (v + dz) * N + u0 + dx,
          (v + dz) * N + u1 + dx,
        );
      }
    }
  const axis = dx === 0 ? 1 : 0,
    cache = incoming[axis];
  if (
    abs(dx) + abs(dz) === 64 &&
    cache.revision === origin.revision &&
    cache.sign === Math.sign(dx + dz) &&
    cache.completed === 64 * N
  ) {
    for (let j = 0; j < grids.length; j++) {
      let g = grids[j],
        b = cache.buffers[j];
      if (axis) g.set(b, dz > 0 ? N * (N - 64) : 0);
      else
        for (let r = 0; r < N; r++)
          g.set(b.subarray(64 * r, 64 * r + 64), N * r + (dx > 0 ? N - 64 : 0));
    }
  } else
    for (let j = 0; j < N; j++) {
      let v = j - 256 + z / step;
      if (j < v0 || j >= v1 || u0 >= u1) {
        for (let a = 0; a < N; a++) setCell(j * N + a, a - 256 + x / step, v);
      } else {
        for (let a = 0; a < u0; a++) setCell(j * N + a, a - 256 + x / step, v);
        for (let a = u1; a < N; a++) setCell(j * N + a, a - 256 + x / step, v);
      }
    }
  origin.x = x;
  origin.z = z;
  origin.revision++;
  dest.length = 0;
  for (let v = -61; v <= -45; v++)
    for (let u = -10; u <= 10; u++) {
      let a = u + 256 - x / step,
        b = v + 256 - z / step;
      if (a >= 0 && a < N && b >= 0 && b < N && abs(v * step + 10) < 1.35)
        dest.push(b * N + a);
    }
  dirty.clear();
  for (let k = 0; k < 64; k++) dirty.add(k);
}
