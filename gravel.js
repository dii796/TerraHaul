import * as T from "three";
import { ground, surface } from "./soil";
// Visual fragments represent the cutting stream, never additional terrain mass.
export function grains(scene) {
  const count = 288,
    mesh = new T.InstancedMesh(
      new T.IcosahedronGeometry(1),
      new T.MeshStandardMaterial({ roughness: 0.95 }),
      count,
    );
  const rock = new T.Object3D(),
    color = new T.Color(),
    pool = Array.from({ length: count }, () => ({ life: 0 }));
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  let cursor = 0,
    credit = 0;
  return (p, tool, dt, quality) => {
    let h = ground(tool.x, tool.z),
      wet = surface(tool.x, tool.z).name === "Mud";
    let rate =
      p.i === 4 || p.pressure > 0
        ? 0
        : Math.min(440, p.work * 145 + Math.abs(p.slip) * 110);
    credit += rate * (0.46 + quality * 0.2) * dt;
    while (credit >= 1) {
      credit--;
      let q = pool[cursor++ % count],
        a = tool.a,
        u = (Math.random() - 0.5) * 2 * (tool.w || 1.23),
        c = Math.cos(a),
        s = Math.sin(a);
      let x = tool.x + c * u - s * 0.13,
        z = tool.z - s * u - c * 0.13;
      if (p.work < 0.1 && p.contacts?.length) {
        let w = p.contacts[Math.floor(Math.random() * p.contacts.length)];
        x = w.X;
        z = w.Z;
      }
      Object.assign(q, {
        x,
        z,
        y:
          Math.max(
            ground(x, z),
            p.work > 0.1 ? Math.min(tool.y, h + 0.35) : h,
          ) + 0.055,
        vx: u * c - s * p.v * 0.77,
        vz: -u * s - c * p.v * 0.77,
        vy: 0.52 + Math.random() * (wet ? 1.4 : 2.5),
        r: 0.012 + Math.random() ** 2 * (wet ? 0.083 : 0.051),
        life: 1.35,
        spin: 5 + Math.random() * 18,
        shade: Math.random(),
        gravel: surface(x, z).name === "Gravel",
        wet,
      });
    }
    let k = 0;
    for (let q of pool) {
      if (q.life <= 0) continue;
      q.life -= dt;
      q.vx *= Math.exp(-dt * (q.wet ? 2 : 0.45));
      q.vz *= Math.exp(-dt * (q.wet ? 2 : 0.45));
      q.vy -= 9.81 * dt;
      q.y += q.vy * dt;
      q.x += q.vx * dt;
      q.z += q.vz * dt;
      let floor = ground(q.x, q.z) + q.r;
      if (q.y < floor) {
        if (q.wet || q.vy > -0.96) {
          q.life = 0;
          continue;
        }
        q.y = floor;
        q.vy *= -0.26;
        q.vx *= 0.59;
        q.vz *= 0.59;
      }
      rock.position.set(q.x, q.y, q.z);
      rock.scale.set(q.r, q.r * 0.71, q.r * 1.23);
      rock.rotation.set(q.life * q.spin, q.z, q.x);
      rock.updateMatrix();
      mesh.setMatrixAt(k, rock.matrix);
      mesh.setColorAt(
        k++,
        color
          .setHex(
            q.gravel
              ? 0x999da4
              : q.wet
                ? q.shade > 0.5
                  ? 0x493428
                  : 0x67432b
                : q.shade > 0.5
                  ? 0xb08559
                  : 0x916446,
          )
          .multiplyScalar(0.55 + q.r * 12),
      );
    }
    mesh.count = k;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return k;
  };
}
