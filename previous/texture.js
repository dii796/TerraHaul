import * as T from "three";
// Encode the grayscale grit map in ETC2's individual mode. Each block has
// two 2x4 bases and a selector per texel. Keep an uncompressed fallback.
export function grit(renderer, canvas) {
  if (!renderer.extensions.has("WEBGL_compressed_texture_etc"))
    return new T.CanvasTexture(canvas);
  const levels = [],
    out = document.createElement("canvas");
  for (let n = canvas.width; n >= 1; n >>= 1) {
    out.width = out.height = n;
    const ctx = out.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, n, n);
    const pixels = ctx.getImageData(0, 0, n, n).data,
      bytes = new Uint8Array(Math.ceil(n / 4) ** 2 * 8);
    let pos = 0;
    for (let y = 0; y < n; y += 4)
      for (let x = 0; x < n; x += 4) {
        let bases = 0,
          code = 0,
          bits = 0;
        for (let side = 0; side < 2; side++) {
          let sum = 0,
            lo = 255,
            hi = 0;
          for (let j = 0; j < 8; j++) {
            let value =
              pixels[
                (Math.min(n - 1, y + (j % 4)) * n +
                  Math.min(n - 1, x + 2 * side + (j >> 2))) *
                  4
              ];
            sum += value;
            lo = Math.min(lo, value);
            hi = Math.max(hi, value);
          }
          let mean = Math.round(sum / 136),
            table = hi - lo > 75 ? 3 : hi - lo > 40 ? 2 : hi - lo > 21 ? 1 : 0;
          bases = (bases << 4) | mean;
          code |= table << (5 - side * 3);
          for (let j = 0; j < 8; j++) {
            let v =
              pixels[
                (Math.min(n - 1, y + (j % 4)) * n +
                  Math.min(n - 1, x + 2 * side + (j >> 2))) *
                  4
              ] -
              17 * mean;
            let b = j + 8 * side;
            if (v < 0) bits |= 1 << (16 + b);
            if (Math.abs(v) > [5, 11, 19, 27.5][table]) bits |= 1 << b;
          }
        }
        bytes[pos++] = bases;
        bytes[pos++] = bases;
        bytes[pos++] = bases;
        bytes[pos++] = code;
        for (let k = 3; k >= 0; k--) bytes[pos++] = bits >>> (8 * k);
      }
    levels.push({ data: bytes, width: n, height: n });
  }
  let texture = new T.CompressedTexture(
    levels,
    canvas.width,
    canvas.height,
    T.RGB_ETC2_Format,
  );
  texture.needsUpdate = true;
  return texture;
}
