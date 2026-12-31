import * as T from "three";
// One shared micro-surface atlas. R = occlusion, G = roughness, B = metal.
function tile(size) {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  return el.getContext("2d", { willReadFrequently: true });
}
let seed = 611;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function texture(ctx, color = false) {
  const tex = new T.CanvasTexture(ctx.canvas);
  if (color) tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 2;
  return tex;
}
let sky = tile(256),
  gradient = sky.createLinearGradient(0, 0, 0, 256);
for (const [y, c] of [
  [0, "#7999bc"],
  [0.44, "#f1f7ff"],
  [0.51, "#afb5ac"],
  [0.55, "#504e3b"],
  [1, "#887463"],
])
  gradient.addColorStop(y, c);
sky.fillStyle = gradient;
sky.fillRect(0, 0, 256, 256);
for (let j = 0; j < 90; j++) {
  let h = 4 + random() * 19;
  sky.fillStyle = "#344538";
  sky.fillRect(random() * 256, 138 - h, random() * 7, h);
}
sky.fillStyle = "#ffffff";
sky.fillRect(35, 65, 50, 32);
export const reflection = texture(sky, true);
reflection.mapping = T.EquirectangularReflectionMapping;
const n = 512,
  mask = tile(n),
  rgb = tile(n),
  orm = tile(n),
  normal = tile(n);
mask.fillStyle = "#000";
mask.fillRect(0, 0, n, n);
for (let i = 0; i < 680; i++) {
  let x = random() * n,
    y = random() * n;
  if (i < 270) {
    x = random() * 7;
    if (i % 2) x = n - x;
  }
  mask.strokeStyle = "rgba(255,255,255," + random() + ")";
  mask.lineWidth = 0.4 + random() ** 4 * 2.2;
  mask.beginPath();
  mask.moveTo(x, y);
  mask.lineTo(x + random() ** 5 * 46, y + random() ** 4 * 17 - 7);
  mask.stroke();
}
let wear = mask.getImageData(0, 0, n, n).data,
  a = rgb.createImageData(n, n),
  b = orm.createImageData(n, n),
  c = normal.createImageData(n, n);
for (let i = 0; i < n * n; i++) {
  let x = i % n,
    y = i >> 9,
    k = i * 4,
    edge = Math.min(x, y, n - 1 - x, n - 1 - y);
  let scratch = Math.max(wear[k] / 255, edge < random() * 2 ? 0.96 : 0);
  let dust =
    random() * 0.105 +
    0.014 * Math.sin(x * 0.041 + Math.sin(y * 0.067)) +
    0.012 * Math.cos(y * 0.23 + x * 0.03) +
    (y > 454 ? (y - 454) * 0.002 : 0);
  for (let j = 0; j < 3; j++)
    a.data[k + j] =
      (1 - dust) *
      ([230, 151, 27][j] * (1 - scratch) + [139, 136, 125][j] * scratch);
  b.data[k] = 245 - 36 * scratch;
  b.data[k + 1] = 99 + 160 * dust - 25 * scratch;
  b.data[k + 2] = 38 + 205 * scratch;
  c.data[k] = 128 + random() * 5 - 2.5 + scratch * 42;
  c.data[k + 1] = 128 + random() * 5 - 2.5 - scratch * 29;
  c.data[k + 2] = 255;
  a.data[k + 3] = b.data[k + 3] = c.data[k + 3] = 255;
}
rgb.putImageData(a, 0, 0);
orm.putImageData(b, 0, 0);
normal.putImageData(c, 0, 0);
let packed = texture(orm),
  norm = texture(normal);
export const paint = new T.MeshStandardMaterial({
  map: texture(rgb, true),
  normalMap: norm,
  roughnessMap: packed,
  metalness: 1,
  metalnessMap: packed,
  aoMap: packed,
  envMap: reflection,
  envMapIntensity: 0.87,
});
export const steel = new T.MeshStandardMaterial({
  color: 0x706e66,
  metalness: 0.79,
  roughness: 0.33,
  normalMap: norm,
  envMap: reflection,
  envMapIntensity: 0.71,
});
export const chrome = new T.MeshStandardMaterial({
  color: 0xe8ebee,
  metalness: 0.94,
  roughness: 0.16,
  envMap: reflection,
  envMapIntensity: 1.45,
});
export const tyre = new T.MeshStandardMaterial({
  color: 0x181a19,
  roughness: 0.87,
  normalMap: norm,
});
