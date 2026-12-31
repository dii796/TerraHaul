import * as T from "three";
import assets from "./assets.json";
const images = new T.TextureLoader(),
  cache = {};
export function mapOf(key, srgb = false, repeat = 1) {
  if (cache[key]) return cache[key];
  let t = images.load("data:image/webp;base64," + assets[key + ".webp"]);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.setScalar(repeat);
  t.anisotropy = 8;
  return (cache[key] = t);
}
