// Walkable ground made of circles and corridors. Used by the cave and the snow pass.
import { clamp } from './art.js';
/** shapes: [x, z, r] circles or [x0, z0, x1, z1, r] corridors. */
export function shape(list) {
  const S = list.map(l => l.length === 3 ? { x: l[0], z: l[1], X: l[0], Z: l[1], r: l[2] } : { x: l[0], z: l[1], X: l[2], Z: l[3], r: l[4] }), at = (s, x, z, o) => { const dx = s.X - s.x, dz = s.Z - s.z, l = dx * dx + dz * dz, t = l ? clamp(((x - s.x) * dx + (z - s.z) * dz) / l, 0, 1) : 0; o.cx = s.x + dx * t; o.cz = s.z + dz * t; return Math.hypot(x - o.cx, z - o.cz) - s.r; }, o = {};
  return {
    /** Distance to the wall: below zero is inside. */
    d(x, z) { let m = 1e9; for (const s of S) m = Math.min(m, at(s, x, z, o)); return m; },
    /** Bring a body back inside, r from the wall. */
    keep(p, r) { let m = 1e9, b = null; for (const s of S) { const d = at(s, p.x, p.z, o); if (d < m) { m = d; b = s; } } if (m <= -r) return; at(b, p.x, p.z, o); const dx = p.x - o.cx, dz = p.z - o.cz, l = Math.hypot(dx, dz) || 1, R = Math.max(0.1, b.r - r); p.x = o.cx + dx / l * R; p.z = o.cz + dz / l * R; },
  };
}
/** Push a body out of round things. */
export const round = (solids, p, r) => { for (const s of solids) { if (s.off) continue; const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), R = s.r + r; if (d < R && d > 1e-4) { p.x = s.x + dx / d * R; p.z = s.z + dz / d * R; } } };
export const inside = (solids, x, y, z) => { for (const s of solids) if (!s.off && y < (s.h || 2) && Math.hypot(x - s.x, z - s.z) < s.r + 0.1) return true; return false; };
