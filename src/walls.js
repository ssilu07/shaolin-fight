// Finds the wall a thrown body meets, so it can come to rest against real stone and timber.
import * as THREE from 'three';

const CELL = 2, key = (i, j) => i * 4096 + j, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), ray = new THREE.Ray(), hit = new THREE.Vector3(), n = new THREE.Vector3();

/** Every upright face of a place, sorted into squares of ground. */
export class Walls {
  constructor(meshes) {
    const at = [], hard = [], cells = this.cells = new Map();
    for (const m of meshes) {
      if (m.isInstancedMesh || !m.geometry?.attributes.position || m.material.alphaTest) continue; m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, tint = m.geometry.attributes.color, ix = m.geometry.index, N = ix ? ix.count : p.count;
      for (let i = 0; i + 2 < N; i += 3) {
        const v = [A, B, C]; for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
        THREE.Triangle.getNormal(A, B, C, n); if (n.lengthSq() < 0.5 || Math.abs(n.y) > 0.5) continue; const id = at.length; let grey = 1; if (tint) { const c = ix ? ix.getX(i) : i, r = tint.getX(c), g = tint.getY(c), b = tint.getZ(c), top = Math.max(r, g, b); grey = (top - Math.min(r, g, b)) / (top || 1) < 0.35 ? 1 : 0; } hard.push(grey); at.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
        const x0 = Math.floor(Math.min(A.x, B.x, C.x) / CELL), x1 = Math.floor(Math.max(A.x, B.x, C.x) / CELL), z0 = Math.floor(Math.min(A.z, B.z, C.z) / CELL), z1 = Math.floor(Math.max(A.z, B.z, C.z) / CELL); if ((x1 - x0) * (z1 - z0) > 400) continue;
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = key(x, z), c = cells.get(k); if (c) c.push(id); else cells.set(k, [id]); }
      }
    }
    this.at = Float32Array.from(at); this.hard = Uint8Array.from(hard); this.n = n; // hard: stone, by its greyness; the rest is timber and painted plaster
  }
  /** Distance along a level line to the first upright face, or null. Leaves the face's normal in n, turned towards the start. */
  cast(x, y, z, dx, dz, far) {
    ray.origin.set(x, y, z); ray.direction.set(dx, 0, dz); let best = far, found = false; const T = this.at, x0 = Math.floor(Math.min(x, x + dx * far) / CELL), x1 = Math.floor(Math.max(x, x + dx * far) / CELL), z0 = Math.floor(Math.min(z, z + dz * far) / CELL), z1 = Math.floor(Math.max(z, z + dz * far) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) for (const t of this.cells.get(key(i, j)) || []) {
      if (!ray.intersectTriangle(A.fromArray(T, t), B.fromArray(T, t + 3), C.fromArray(T, t + 6), false, hit)) continue; const d = hit.distanceTo(ray.origin); if (d >= best) continue;
      best = d; found = true; this.stone = this.hard[t / 9] === 1; THREE.Triangle.getNormal(A, B, C, n); if (n.x * dx + n.z * dz > 0) n.negate();
    }
    return found ? best : null;
  }
  /** A place to lean a back on: broad, upright, and as high as the shoulders. Gives the point and the way out of it. */
  lean(x, y, z, dx, dz, far = 1.7) {
    let mid = this.cast(x, y + 0.85, z, dx, dz, far); if (mid === null) return null; let l = Math.hypot(n.x, n.z), nx = n.x / l, nz = n.z / l; if (nx * dx + nz * dz > -0.25) return null;
    if (nx * dx + nz * dz > -0.98) { dx = -nx; dz = -nz; mid = this.cast(x, y + 0.85, z, dx, dz, far); if (mid === null) return null; l = Math.hypot(n.x, n.z); nx = n.x / l; nz = n.z / l; if (nx * dx + nz * dz > -0.7) return null; } let near = mid; // a slanting blow: square up to the wall
    for (const [s, h] of [[0, 0.3], [0.2, 0.6], [-0.2, 0.6], [0, 1.2]]) { const d = this.cast(x - dz * s, y + h, z + dx * s, dx, dz, far); if (d === null || Math.abs(d - mid) > 0.32) return null; near = Math.min(near, d); }
    const wx = x + dx * near, wz = z + dz * near; for (const [s, h] of [[0, 0.3], [0.3, 0.3], [-0.3, 0.3], [0, 0.8]]) if (this.cast(wx + nx * 1.1 - nz * s, y + h, wz + nz * 1.1 + nx * s, -nx, -nz, 0.95) !== null) return null; // room for him and his legs
    return { x: x + dx * near, z: z + dz * near, nx, nz };
  }
}
