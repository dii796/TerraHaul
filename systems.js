import { DIRT_TOWN_CATALOG as catalog } from "./catalog";
const ids = [
  "wheel_loader",
  "dozer",
  "excavator",
  "hauler",
  "roller",
  null,
  "pickup",
  null,
];
export const spec = (p) => catalog.vehicles[ids[p.i]];
// Adapted from getSurfaceStateAt and DirtTownVehicle.update. All speeds in m/s.
export function gripFor(p, mat, pack, rain) {
  const muddy = mat.name === "Mud" && pack < 0.5;
  const base = mat.grip * (1 - rain * 0.22);
  return muddy
    ? Math.max(base, (spec(p)?.mudResistance || 0.5) * 0.75)
    : Math.min(1, base + 0.09 * pack);
}
export function toothPower(p) {
  const name = spec(p)?.attachments?.[p.kit || 0];
  return (catalog.attachments[name]?.digPower || 1.4) / 1.4;
}
export const quote = (name, tonnes) =>
  Math.max(0, tonnes) * (catalog.materials[name]?.pricePerTon || 0);
