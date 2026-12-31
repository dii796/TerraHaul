import { snapshot, restoreObjects } from "./environment";
import { cover, surfaceType } from "./soil";
import { origin } from "./landscape";
import { archive, flush, relocate, changed, init } from "./soil";
import { support } from "./dynamics";
import { parked, falling, stats, select } from "./fleet";
import { p, clear, contacts, tool } from "./sim";
import {
  h,
  original,
  comp,
  dirty,
  release,
  active,
  mass,
  density,
  bed,
  area,
} from "./soil";
const name = "TerraHaul.PineCut.6";
let db,
  stamp = 0;
export async function openStore() {
  if (typeof indexedDB === "undefined") return;
  try {
    db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("TerraHaul.Survey", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("saves");
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = reject;
    });
    let snapshots = await new Promise((resolve, reject) => {
      let req = db.transaction("saves").objectStore("saves").getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = reject;
    });
    for (let v of snapshots.sort((a, b) => b.stamp - a.stamp))
      if (v.stamp > stamp && restore(v)) break;
  } catch (e) {
    console.warn("Persistent world archive unavailable", String(e));
  }
}
export function save() {
  try {
    flush();
    stamp = Math.max(Date.now(), stamp + 1);
    let edits = new Float64Array(archive.size * 6),
      i = 0;
    for (let [key, values] of archive) {
      edits[i++] = key;
      edits.set(values, i);
      if (values.length < 5) edits[i + 4] = -1;
      i += 5;
    }
    const v = {
      stamp,
      version: 8,
      environment: snapshot(),
      fleet: parked,
      falling,
      stats,
      state: p,
      changes: [],
      edits,
      origin: [origin.x, origin.z],
      loose: [...active],
    };
    if (db) {
      let tx = db.transaction("saves", "readwrite");
      tx.objectStore("saves").put(v, Math.floor(Date.now() / 12000) % 2);
      tx.onabort = () => console.warn("World save aborted");
    }
    if (!db || edits.length < 65000) {
      let data = JSON.stringify({ ...v, edits: [...edits] });
      localStorage.setItem(name, data);
    }
    return true;
  } catch {
    return false;
  }
}
export function restore(snapshot) {
  try {
    let v = snapshot;
    if (!v)
      for (let key of [name, "TerraHaul.PineCut.4", "TerraHaul.PineCut.3"]) {
        try {
          v = JSON.parse(localStorage.getItem(key));
          if (v) break;
        } catch {}
      }
    if (!v) {
      const old = JSON.parse(localStorage.getItem("TerraHaul.PineCut.2"));
      if (old && Array.isArray(old.changes) && old.state) {
        const data = [];
        for (let i = 0; i < old.changes.length; i += 3) {
          const j = old.changes[i],
            height = Math.max(old.changes[i + 1], bed[j] + 0.002);
          data.push(
            j,
            height,
            old.changes[i + 2] / 10,
            (height - bed[j]) * density[j] * area,
            density[j],
          );
        }
        v = {
          changes: data,
          loose: old.loose || [],
          state: { ...old.state, cargo: old.state.load * 1.55 },
        };
      }
    }
    if (!v || !Array.isArray(v.changes) || !v.state) return false;
    if (v.version === 8 || v.version === 6) {
      const stride = v.version === 8 ? 6 : 5;
      if (
        !v.edits ||
        v.edits.length % stride ||
        !v.origin.every(
          (x) => Number.isFinite(x) && x % 12 === 0 && Math.abs(x) <= 500010,
        )
      )
        return false;
      init();
      for (let j = 0; j < v.edits.length; j += stride) {
        let k = v.edits[j],
          data = Array.from(v.edits.slice(j + 1, j + stride));
        if (data[4] === -1) data.pop();
        archive.set(k, data);
        let z = Math.round(k / 8000000),
          x = k - z * 8000000;
        if (Math.abs(x) <= 256 && Math.abs(z) <= 256) {
          let i = x + 256 + 513 * (z + 256);
          [h[i], comp[i], mass[i], density[i], cover[i] = cover[i]] = data;
          bed[i] = h[i] - mass[i] / density[i] / area;
          if (cover[i] > 0.003 * area) surfaceType(i, 2);
        }
      }
      relocate(...v.origin);
      stamp = v.stamp;
    }
    for (let k = 0; k < 64; k++) dirty.add(k);
    for (let i = 0; i < v.changes.length; i += 5) {
      let j = v.changes[i];
      changed.add(j);
      h[j] = v.changes[i + 1];
      comp[j] = v.changes[i + 2];
      mass[j] = v.changes[i + 3];
      density[j] = v.changes[i + 4];
    }
    restoreObjects(v.environment);
    if (v.fleet) {
      for (let j = 0; j < v.fleet.length; j++)
        parked[j] = {
          solidT: 0,
          solidV: 0,
          chain: null,
          head: null,
          ...v.fleet[j],
        };
      parked[v.state.i] = p;
      falling.splice(0, falling.length, ...v.falling);
      Object.assign(stats, v.stats);
    }
    Object.assign(
      p,
      { solidV: 0, solidT: 0, head: null, chain: null },
      v.state,
      { v: 0, stop: false, slip: 0 },
    );
    for (const unit of parked) if (unit) unit.appraisal ??= unit.cargo * 10;
    p.stone = v.state.stone || 0;
    p.appraisal = v.state.appraisal ?? p.cargo * 10;
    const digger = parked[2];
    if (digger)
      digger.cap = Math.max(digger.load, [1.2, 1.42, 1.05][digger.kit || 0]);
    for (let i of v.loose) active.add(i);
    clear();
    for (let q of parked)
      if (Math.max(Math.abs(q.x), Math.abs(q.z)) < 41) support(q, 1 / 60, true);
    release(tool());
    return true;
  } catch {
    return false;
  }
}
