import { ground, clamp } from "./soil";
const { abs, sin, cos, atan, tan, max, min, exp, hypot } = Math;
// Local X points right, -Z forward. Axles are positioned at the rendered hubs.
export const layout = [
  [1.13, 0.79, [-1.48, 1.55]],
  [1.17, 0.46, [-1.5, -0.75, 0, 0.75, 1.5]],
  [1.17, 0.46, [-1.62, -0.81, 0, 0.81, 1.62]],
  [1.19, 0.81, [-2.25, 0.73, 2.38]],
  [1.08, 0.78, [-1.5, 1.45]],
  [1.14, 0.704, [-2.55, 1.59, 2.73]],
  [0.92, 0.515, [-1.45, 1.45]],
  [0.69, 0.41, [-0.8, 0.8]],
];
export function steering(p, x, z) {
  if (z >= 0 || ![3, 4, 5, 6].includes(p.i)) return 0;
  // Truck: 0.522 rad on the centre line gives 35° at the inner front wheel.
  const angle = p.steer * (p.i === 3 ? 0.522 : p.i === 5 ? 0.64 : p.i === 4 ? 0.46 : 0.59);
  const base = p.i === 3 ? 3.805 : p.base; // front axle to mid rear bogie
  if (p.i === 4) return angle;
  return atan(tan(angle) / (1 + (x * tan(angle)) / base));
}
export function advance(p, dt, grip) {
  const i = p.i,
    track = i === 1 || i === 2 || i === 7,
    [width, r, ax] = layout[i];
  const rear = i === 5 ? 2.16 : i === 3 ? 1.555 : ax.at(-1),
    front = -ax[0],
    bend = p.steer * 0.5;
  const curvature = track
    ? 0
    : i === 0
      ? sin(bend) / (front + rear * cos(bend))
        : tan(steering(p, 0, -front)) / (rear + front);
  const request = track
    ? p.steer * (i === 7 ? 1.54 : 0.99) * Math.sqrt(grip)
    : p.v * curvature;
  const cg =
    1 + ((0.4 + p.lift * 1.9) * (p.cargo + (p.solidT || 0))) / p.weight;
  const cap = (6.9 * grip) / (cg * max(0.1, abs(p.v)));
  let rate = clamp(request, -cap, cap);
  p.yaw =
    (p.yaw || 0) +
    (rate - (p.yaw || 0)) * (1 - exp((-dt * 11) / (cg + p.weight * 0.017)));
  if ((!track && abs(p.v) < 0.005) || p.park) p.yaw = 0;
  if (track && !p.steer) p.yaw *= exp(-18 * dt);
  const da = p.yaw * dt,
    a = p.a + da,
    mid = p.a + 0.5 * da,
    arm = track ? 0 : rear;
  // Rotate around the rolling axle, then integrate the longitudinal arc.
  let x = p.x - sin(mid) * p.v * dt - arm * (sin(a) - sin(p.a));
  let z = p.z - cos(mid) * p.v * dt - arm * (cos(a) - cos(p.a));
  p.lateral = p.v * p.yaw;
  return { a, x, z };
}
export function support(p, dt = 1 / 60, reset = false) {
  let [w, r, ax] = layout[p.i],
    tracked = p.i === 1 || p.i === 2,
    points = (p.contacts ??= []),
    k = 0;
  let sx = 0,
    sz = 0,
    sy = 0,
    szz = 0,
    szY = 0,
    sw = 0;
  for (const side of [-1, 1])
    for (const z of ax) {
      let x = side * w,
        angle =
          p.a +
          (p.i === 0 && z < 0 ? 0.5 * p.steer : 0),
        c = cos(angle),
        s = sin(angle);
      let X = p.x + c * x + s * z,
        Z = p.z - s * x + c * z,
        center = ground(X, Z),
        h = center;
      let radius = p.i === 4 && z < 0 ? 0.873 : r;
      const ca = cos(angle + steering(p, x, z)),
        sa = sin(angle + steering(p, x, z));
      for (let u of [-0.17, 0, 0.17])
        for (let v of [-0.52, 0, 0.52]) {
          let d = v * radius;
          h = max(
            h,
            ground(X + ca * u + sa * d, Z - sa * u + ca * d) -
              (tracked ? 0 : radius * (1 - Math.sqrt(1 - v * v))),
          );
        }
      let q = (points[k] ??= {});
      Object.assign(q, { X, Z, x, z, h, center, r: radius });
      sx += h * side;
      sy += h;
      sz += z;
      szz += z * z;
      szY += z * h;
      k++;
    }
  points.length = k;
  const travel = tracked ? 0.065 : p.i === 7 ? 0.14 : 0.255;
  const desiredPitch = clamp(
    atan(((sy * sz) / k - szY) / (szz - (sz * sz) / k)),
    -0.64,
    0.64,
  );
  const desiredRoll = clamp(
    atan(sx / (w * k)) + (p.lateral || 0) * 0.005,
    -0.62,
    0.62,
  );
  const spring = reset ? 1 : 1 - exp(-dt * (tracked ? 17 : 12));
  p.pitch += (desiredPitch - p.pitch) * spring;
  p.roll += (desiredRoll - p.roll) * spring;
  let sp = sin(p.pitch),
    sr = sin(p.roll) * cos(p.pitch),
    target = (sy + sz * sp) / k;
  let floor = -Infinity;
  for (let q of points) floor = max(floor, q.h + q.z * sp - q.x * sr - travel);
  const clearance = [0.43, 0.38, 0.41, 0.5, 0.36, 0.42, 0.4, 0.2][p.i];
  for (let u of [-0.86, -0.45, 0, 0.45, 0.86])
    for (let d of [-1, -0.67, -0.34, 0, 0.34, 0.67, 1]) {
      let x = w * u,
        z = d * p.base * 0.5;
      floor = max(
        floor,
        ground(
          p.x + x * cos(p.a) + z * sin(p.a),
          p.z - x * sin(p.a) + z * cos(p.a),
        ) -
          clearance +
          z * sp -
          x * sr,
      );
    }
  const prev = p.y,
    err = target - prev;
  p.vy = reset
    ? 0
    : clamp((p.vy || 0) + dt * max(-9.81, 150 * err - 22 * (p.vy || 0)), -6, 4);
  p.y = max(floor, reset ? target : prev + p.vy * dt);
  if (p.y <= floor && p.vy < 0) p.vy = 0;
  p.heights = [
    points[0].center,
    points[k / 2 - 1].center,
    points[k / 2].center,
    points[k - 1].center,
  ];
  for (let q of points) {
    q.travel = clamp(q.h - p.y + q.z * sp - q.x * sr, -travel, travel);
    q.force = max(
      0,
      (((p.weight + (p.cargo + (p.solidT || 0))) * 1000) / k) *
        (9.81 + q.travel * 60 - 3 * p.vy),
    );
    q.speed =
      (p.v + (p.yaw || 0) * q.x) / cos(steering(p, q.x, q.z)) + p.slip * 1.33;
    if (p.park && abs(p.v) < 0.002) q.speed = 0;
  }
}
