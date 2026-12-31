import { width } from "./attachments";
const { sin, cos } = Math;
// Local X across the pin, +Z toward the cab. The teeth curl back under the stick.
export const lip = [1.02, -1.12];
export function joints(p) {
  let a = p.a + p.slew,
    b = 0.24 + 0.75 * p.lift,
    c = -2.02 + p.arm * 1.45 + 0.825 * p.lift;
  let elbow = { d: 3.85 * cos(b), h: 1.55 + 3.85 * sin(b) };
  let wrist = { d: elbow.d + 3.1 * cos(c), h: elbow.h + 3.1 * sin(c) };
  return { a, b, c, elbow, wrist };
}
export function tip(p, x = 0, section = lip) {
  const { wrist } = joints(p),
    r = p.slew;
  const d = wrist.d - (section[0] * cos(p.tilt) + section[1] * sin(p.tilt));
  const y = wrist.h + section[1] * cos(p.tilt) + section[0] * sin(p.tilt);
  const xx = x * cos(r) - sin(r) * d,
    z = -x * sin(r) - cos(r) * d;
  const u = xx * cos(p.roll) - y * sin(p.roll),
    v = xx * sin(p.roll) + y * cos(p.roll);
  const w = z * cos(p.pitch) + v * sin(p.pitch);
  return {
    x: p.x + u * cos(p.a) + w * sin(p.a),
    z: p.z - u * sin(p.a) + w * cos(p.a),
    y: p.y + v * cos(p.pitch) - z * sin(p.pitch),
  };
}
export function edge(p) {
  if (p.head) {
    let q = tip({ ...p, tilt: 0 }, 0, [
      0,
      p.head === "Breaker" ? -1.93 : -1.32,
    ]);
    return {
      ...q,
      w: p.head === "Breaker" ? 0.11 : 0.58,
      a: p.a + p.slew,
      bank: 0,
    };
  }
  const b = tip(p),
    side = tip(p, 1);
  return {
    ...b,
    a: Math.atan2(b.z - side.z, side.x - b.x),
    bank: side.y - b.y,
    w: width(p),
  };
}
