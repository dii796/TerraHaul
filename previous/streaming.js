import { origin } from "./landscape";
import { relocate, ground, predict } from "./soil";
import { support } from "./dynamics";
export const world = { enabled: false, limit: 500000, shifts: 0 };
export function moveOrigin(x, z, fleet, air, obstacles = []) {
  const dx = x - origin.x,
    dz = z - origin.z;
  if (!dx && !dz) return;
  relocate(x, z);
  for (let v of [...fleet, ...air]) {
    v.x -= dx;
    v.z -= dz;
    for (const t of v.contacts || []) {
      t.X -= dx;
      t.Z -= dz;
    }
  }
  for (let o of obstacles) {
    o[0] -= dx;
    o[1] -= dz;
  }
  world.shifts++;
}
export function follow(p, fleet, air, obstacles) {
  const X = p.x - Math.sin(p.a) * p.v * 0.45,
    Z = p.z - Math.cos(p.a) * p.v * 0.45;
  const next = (a) =>
    Math.abs(a) > 19
      ? Math.abs(a) > 32
        ? Math.round(a / 12) * 12
        : Math.sign(a) * 12
      : 0;
  if (Math.abs(X) > 7) predict(0, Math.sign(X));
  if (Math.abs(Z) > 7) predict(1, Math.sign(Z));
  let dx = next(X),
    dz = next(Z);
  if (dx || dz) moveOrigin(origin.x + dx, origin.z + dz, fleet, air, obstacles);
}
export function travel(p, fleet, air, x, z, obstacles = []) {
  if (air.length || Math.max(Math.abs(x), Math.abs(z)) > world.limit)
    return false;
  for (let q of fleet)
    if (q !== p && Math.hypot(q.x + origin.x - x, q.z + origin.z - z) < 6)
      return false;
  moveOrigin(
    Math.round(x / 12) * 12,
    Math.round(z / 12) * 12,
    fleet,
    air,
    obstacles,
  );
  Object.assign(p, {
    x: x - origin.x,
    z: z - origin.z,
    v: 0,
    yaw: 0,
    vy: 0,
    steer: 0,
    a: 0,
    mode: "",
    cruise: false,
    lateral: 0,
    stop: false,
  });
  support(p, 1 / 60, true);
  return true;
}
