// Vehicle-to-vehicle contact: compound boxes on the ground plane, mass and traction based.
import { parked, specs } from "./fleet";
import { tip } from "./excavator";
import { support } from "./dynamics";
const { sin, cos, abs, min, max, hypot } = Math;

// [half width, half length, centre distance ahead of the origin]
const hulls = [
  [[1.35, 2.2, -0.4], [1.45, 0.65, 2.55]], // loader, bucket
  [[1.45, 2.1, -0.2], [1.9, 0.3, 2.45]], // bulldozer, blade
  [[1.45, 2.1, 0]], // excavator, bucket added from the linkage
  [[1.4, 3.3, -0.6]],
  [[1.25, 2.3, 0]],
  [[1.25, 3.4, 0], [1.8, 0.25, 0.4]], // grader, blade
  [[1, 2.4, 0]],
  [[0.9, 1.25, -0.1], [0.95, 0.35, 1.5]],
];
const box = (x, z, a, w, l, low) => ({ x, z, a, w, l, low });
export function boxes(v) {
  const i = v.i || 0;
  const out = hulls[i].map(([w, l, d]) =>
    box(v.x - sin(v.a) * d, v.z - cos(v.a) * d, v.a, w, l),
  );
  if (i === 2) {
    const t = tip(v, 0);
    out.push(box(t.x, t.z, v.a + (v.slew || 0), 0.6, 0.5, t.y - v.y));
  }
  return out;
}
const axes = (b) => [[cos(b.a), -sin(b.a)], [-sin(b.a), -cos(b.a)]];
const extent = (b, [x, z]) => {
  const [r, f] = axes(b);
  return b.w * abs(r[0] * x + r[1] * z) + b.l * abs(f[0] * x + f[1] * z);
};
// Separating-axis test: smallest push that moves b away from a.
function hit(a, b) {
  let best = null;
  for (const n of [...axes(a), ...axes(b)]) {
    const d = (b.x - a.x) * n[0] + (b.z - a.z) * n[1];
    const depth = extent(a, n) + extent(b, n) - abs(d);
    if (depth <= 0) return null;
    if (!best || depth < best.depth) {
      const s = d < 0 ? -1 : 1;
      best = { depth, nx: n[0] * s, nz: n[1] * s, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    }
  }
  return best;
}
export function contact(p, q) {
  if (hypot(p.x - q.x, p.z - q.z) > 14) return null;
  let best = null;
  for (const a of boxes(p))
    for (const b of boxes(q)) {
      if ((a.low ?? 0) > 2.6 || (b.low ?? 0) > 2.6) continue; // raised bucket clears
      const h = hit(a, b);
      if (h && (!best || h.depth > best.depth)) best = h;
    }
  return best;
}
const mass = (v) => specs[v.i || 0][3] + (v.cargo || 0) + (v.solidT || 0);
const tracked = (v) => v.i === 1 || v.i === 2;
function move(v, dx, dz) {
  v.x += dx;
  v.z += dz;
}
export function collide(p, before, dt) {
  for (const q of parked) {
    if (q === p) continue;
    const c = contact(p, q);
    if (!c) continue;
    const drive = mass(p) * (tracked(p) ? 0.9 : 0.72) + mass(p) * abs(p.v || 0) * 0.3;
    const resist = mass(q) * (tracked(q) ? 0.95 : 0.6); // parked with brake set
    if (drive > resist) {
      const share = max(0.25, 1 - resist / drive);
      move(q, c.nx * c.depth * share, c.nz * c.depth * share);
      move(p, -c.nx * c.depth * (1 - share), -c.nz * c.depth * (1 - share));
      const lever = (c.x - q.x) * c.nz - (c.z - q.z) * c.nx;
      q.a -= max(-0.012, min(0.012, (lever * c.depth * share) / 6));
      p.v *= 1 - min(0.5, (resist / drive) * dt * 6);
      support(q, dt);
    } else {
      Object.assign(p, before);
      p.v = 0;
      const left = contact(p, q); // already overlapping, e.g. after a load
      if (left) move(p, -left.nx * left.depth, -left.nz * left.depth);
    }
  }
}
