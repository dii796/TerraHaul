// Name, half-width, heaped volume, dry weight in tonnes.
export const tools = {
  0: [
    ["Large bucket", 1.35, 3.6, 0.98],
    ["Planing bucket", 1.65, 2.6, 0.84],
    ["Rock bucket", 1.18, 2.95, 1.32],
  ],
  2: [
    ["Standard bucket", 0.78, 1.2, 0.61],
    ["Planing bucket", 1.14, 1.42, 0.55],
    ["Rock bucket", 0.66, 1.05, 0.86],
  ],
};
export function mount(p, k) {
  let tool = tools[p.i]?.[k];
  if (
    p.solidV ||
    p.head ||
    !tool ||
    p.load > 1e-8 ||
    Math.abs(p.v) > 0.05 ||
    p.blade
  )
    return false;
  p.kit = k;
  p.cap = tool[2];
  p.extraMass = tool[3] - tools[p.i][0][3];
  return true;
}
export function width(p) {
  return tools[p.i][p.kit || 0][1];
}
