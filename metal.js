import { mapOf } from "./maps";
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
const packed = mapOf("orm"),
  norm = mapOf("paintNormal");
export const paint = new T.MeshPhysicalMaterial({
  map: mapOf("paint", true),
  normalMap: norm,
  normalScale: new T.Vector2(0.48, 0.48),
  clearcoat: 0.16,
  clearcoatRoughness: 0.43,
  metalness: 1,
  metalnessMap: packed,
  roughness: 1,
  roughnessMap: packed,
  aoMap: packed,
  envMap: reflection,
  envMapIntensity: 0.87,
});
export const steel = new T.MeshStandardMaterial({
  map: mapOf("steel", true),
  color: 0xded9cc,
  roughness: 0.48,
  metalness: 0.72,
  normalMap: mapOf("steelNormal"),
  roughnessMap: packed,
  envMap: reflection,
  envMapIntensity: 0.82,
});
export const chrome = new T.MeshStandardMaterial({
  map: mapOf("steel", true),
  roughness: 0.19,
  metalness: 0.92,
  envMap: reflection,
  envMapIntensity: 2.35,
});
export const tyre = new T.MeshStandardMaterial({
  map: mapOf("rubber", true),
  normalMap: norm,
  roughness: 0.92,
});
