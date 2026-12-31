// Deterministic world coordinates in metres. One tile is 64 intervals of .1875 m.
export const origin = { x: 0, z: 0, revision: 0, seed: 713 };
export const regions = [
  "Pine Cut",
  "Rainforest",
  "Dunes",
  "Snow peaks",
  "Wetlands",
  "Coast",
  "Canyon",
  "Prairie",
  "Highlands",
  "Caldera",
  "Savanna",
  "Tundra",
  "Foundry",
  "Open pit",
  "River valley",
  "Farmland",
  "Islands",
  "Township",
  "Alpine woods",
  "Badlands",
];
const { floor, sin, cos, abs, max, min } = Math;
export const cell = (x, z) =>
  (((floor((x + 100000) / 200000) % 5) + 5) % 5) +
  5 * (((floor((z + 125000) / 250000) % 4) + 4) % 4);
export const destination = (i) => [
  ((((i % 5) + 2) % 5) - 2) * 200000,
  (((floor(i / 5) + 2) % 4) - 2) * 250000,
];
export const colors = [
  0x6e8844, 0x397847, 0xe3b974, 0xe6edf2, 0x65794a, 0xe4cc98, 0xb35c37,
  0x8eaa55, 0x869073, 0x594c48, 0xbba459, 0xb4bbb0, 0x93928d, 0xad7944,
  0x638d45, 0xb4ae4d, 0x889068, 0xa69d8a, 0x416842, 0xbd6b43,
];
const height = [
  8, 9, 7, 41, 2, 3, 27, 3, 32, 19, 5, 3, 3, 18, 12, 3, 10, 2, 24, 11,
];
export function road(x, z) {
  return min(
    abs(x - 288 * Math.round(x / 288)),
    abs(z - 288 * Math.round(z / 288)),
  );
}
export function regionHeight(x, z) {
  let i = cell(x, z),
    d = road(x, z),
    k = origin.seed;
  let r =
    sin(0.031 * x + 0.015 * z + k) * cos(z * 0.033) +
    0.44 * sin(0.052 * z - 0.043 * x) +
    0.18 * cos(0.076 * x + 0.038 * z);
  let f = min(1, max(0, (d - 4) / 32)),
    b = min(1, max(0, (d - 3) / 8));
  let edge = min(
    1,
    (100000 - abs(x - 200000 * Math.round(x / 200000))) / 160,
    (125000 - abs(z - 250000 * Math.round(z / 250000))) / 160,
  );
  let hill = height[i] * r * 0.42;
  if (i === 13) hill = -Math.floor(abs(hill) * 0.65) * 1.4;
  if (i === 14 || i === 4 || i === 5 || i === 16) hill -= 2.2;
  return (
    0.31 * sin(x * 0.034) * cos(z * 0.027) +
    0.022 * sin(x * 2 + z) +
    b * 0.08 * sin(x * 0.56 + z * 0.41) +
    f * f * (3 - 2 * f) * edge * hill
  );
}
