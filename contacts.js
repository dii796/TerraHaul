import {
  area,
  step,
  id,
  h,
  pack,
  move,
  hardness,
  moisture,
  comp,
  clamp,
} from "./soil";
import { tip } from "./excavator";
import { floor } from "./pit";
// Only redistribute soil between high and low points inside the contact polygon.
function smooth(cells, dt, rate) {
  let hi = -Infinity,
    lo = Infinity,
    a,
    b;
  for (let i of cells) {
    if (h[i] > hi) {
      hi = h[i];
      a = i;
    }
    if (h[i] < lo) {
      lo = h[i];
      b = i;
    }
  }
  if (hi - lo > 0.002)
    move(a, b, Math.min((hi - lo) * 0.23, rate * dt * (1 - hardness[a] * 0.5)));
}
export function compactRollerContact(b, p, dt) {
  const c = Math.cos(b.a),
    s = Math.sin(b.a),
    cells = new Map();
  let crown = -Infinity;
  for (let u = -1.13; u <= 1.15; u += step * 0.5)
    for (let d = -0.19; d <= 0.2; d += step * 0.5) {
      const i = id(b.x + c * u + s * d, b.z - s * u + c * d),
        y = h[i] - u * Math.sin(p.roll) - (d * d) / (2 * 0.8);
      crown = Math.max(crown, y);
      cells.set(i, Math.max(cells.get(i) ?? -Infinity, y));
    }
  const patch = [...cells.keys()].filter((i) => crown - cells.get(i) < 0.044);
  p.contactArea = patch.length * area;
  p.pressure = Math.min(
    420,
    (p.weight * 9.81 * 0.58 * (p.vibrate ? 1 + 1.45 * p.strength : 1)) /
      p.contactArea,
  );
  p.drumY = crown;
  let work = 0;
  for (const i of patch) {
    const overlap = Math.max(0, 1 - (crown - cells.get(i)) / 0.05);
    work +=
      area * pack(i, p.pressure * overlap, dt, dt * (p.vibrate ? 0.32 : 0.14));
  }
  // Local pore collapse only. Loose peaks receive more stress than valleys.
  return work;
}
export function underside(p, w) {
  let cells = new Map(),
    depth = -Infinity;
  for (let z = 0.02; z < 0.81; z += 0.105) {
    let section = [z - 0.04, floor(z) - 0.078];
    for (let x = -w + 0.04; x < w; x += step * 0.75) {
      let q = tip(p, x, section),
        i = id(q.x, q.z),
        penetration = h[i] - q.y;
      depth = Math.max(depth, penetration);
      cells.set(i, Math.max(cells.get(i) ?? -Infinity, penetration));
    }
  }
  return { depth, cells };
}
export function pressBucket(p, w, down, drag, dt) {
  const { depth, cells } = underside(p, w);
  if (depth < -0.004) return 0;
  const patch = [...cells.keys()].filter((i) => cells.get(i) > -0.004);
  p.contactArea = patch.length * area;
  p.pressure = clamp(
    (down * 115 * (p.flow || 1) + (drag ? 22 : 0)) /
      Math.max(0.18, p.contactArea),
    0,
    340,
  );
  let work = 0;
  for (let i of patch) {
    const penetration = cells.get(i);
    work +=
      pack(
        i,
        p.pressure * (1 + 0.15 * moisture[i]),
        dt,
        Math.max(0, penetration),
      ) * area;
  }
  if (drag || down) smooth(patch, dt, drag ? 0.32 : 0.052);
  // Project the linkage out along its vertical Jacobian. Avoid snapping through a bank.
  for (let n = 0, res = depth; n < 3 && res > 0.002; n++) {
    const prev = p.lift;
    p.lift += 0.001;
    const jac = (res - underside(p, w).depth) * 1000;
    p.lift = Math.min(1, prev + Math.min(0.055, res / Math.max(2.4, jac)));
    res = underside(p, w).depth;
  }
  p.hyd = Math.max(p.hyd, Math.min(1, p.pressure / 200));
  p.relief = Math.max(0, depth);
  return work;
}
