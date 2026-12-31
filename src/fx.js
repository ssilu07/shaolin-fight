// Dust, sparks, splinters, water, shock rings and the staff's trail.
import * as THREE from 'three';
import { puffTexture } from './art.js';

const MAX = 420, c = new THREE.Color();
export class FX {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.attributes.position = new THREE.PlaneGeometry(1, 1).attributes.position; g.attributes.uv = new THREE.PlaneGeometry(1, 1).attributes.uv;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.k = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.setAttribute('k', this.k);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: puffTexture() } },
      vertexShader: 'attribute vec4 a, b; attribute vec2 k; varying vec2 vU; varying vec4 vC; varying float vK; void main(){ vU=uv; vC=b; vK=k.y; vec4 p=viewMatrix*vec4(a.xyz,1.); float s=sin(k.x), c=cos(k.x); vec2 q=position.xy; if(k.y>.5) q.x*=.32; p.xy+=mat2(c,s,-s,c)*q*a.w; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vU; varying vec4 vC; varying float vK; void main(){ float m = vK>1.5 ? 1. : vK>.5 ? smoothstep(.5,.2,length(vU-.5)) : pow(texture2D(map,vU).a, 1.6) * smoothstep(.5,.15,length(vU-.5)); gl_FragColor=vec4(vC.rgb,vC.a*m); if(gl_FragColor.a<.01) discard;\n#include <colorspace_fragment>\n }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh); this.list = Array.from({ length: MAX }, () => ({ life: 0 })); this.i = 0;
    // staff trail: a fading ribbon between the staff's middle and its tip
    this.TN = 18; const tg = new THREE.BufferGeometry(); this.tp = new THREE.BufferAttribute(new Float32Array(this.TN * 6), 3); this.ta = new THREE.BufferAttribute(new Float32Array(this.TN * 2), 1); tg.setAttribute('position', this.tp); tg.setAttribute('al', this.ta);
    const ix = []; for (let i = 0; i < this.TN - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } tg.setIndex(ix); this.uT = { value: new THREE.Color('#fff3d8') };
    this.trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { col: this.uT }, vertexShader: 'attribute float al; varying float v; void main(){ v=al; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 col; void main(){ gl_FragColor=vec4(col, v*v*.26);\n#include <colorspace_fragment>\n }' })); this.trail.frustumCulled = false; scene.add(this.trail); this.pts = [];
    this.rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2cf', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); return m; });
  }
  one(x, y, z, vx, vy, vz, size, life, color, o = {}) { const p = this.list[this.i = (this.i + 1) % MAX]; c.set(color); Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, r: c.r, g: c.g, b: c.b, al: 0.85, grav: 0, drag: 2, grow: 1, kind: 0, rot: Math.random() * 6.3, spin: (Math.random() - 0.5) * 3 }, o); }
  dust(x, y, z, n = 8, s = 1, color = this.white ? '#eef3f9' : '#b3a992') { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (1 + Math.random() * 2.2) * s; this.one(x + Math.cos(a) * 0.2, y + 0.12, z + Math.sin(a) * 0.2, Math.cos(a) * v, 0.4 + Math.random(), Math.sin(a) * v, (0.4 + Math.random() * 0.5) * s, 0.5 + Math.random() * 0.5, Math.random() < 0.4 ? (this.white ? '#cfdae6' : '#8d8573') : color, { grow: 1.8, drag: 3.5, al: 0.34 }); } }
  hit(x, y, z, big = 1) { for (let i = 0; i < 7 * big; i++) { const a = Math.random() * 6.283, b = Math.random() * 3.14 - 0.6, v = 3 + Math.random() * 5; this.one(x, y, z, Math.cos(a) * v, Math.sin(b) * v, Math.sin(a) * v, 0.3 + Math.random() * 0.25, 0.14 + Math.random() * 0.14, i % 3 ? '#fff4d2' : '#ffb347', { kind: 1, drag: 5, al: 1, grow: 0.4 }); } this.one(x, y, z, 0, 0, 0, 0.5 * big, 0.08, '#ffe9bd', { grow: 1.6, al: 0.7 }); for (let i = 0; i < 12; i++) this.one(x, y, z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.035 + Math.random() * 0.05, 0.6, '#2a0d0a', { kind: 2, grav: 13, drag: 0.6, al: 1 }); }
  wood(x, y, z) { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 5; this.one(x, y + Math.random() * 1.6, z, Math.cos(a) * v, 1 + Math.random() * 5, Math.sin(a) * v, 0.16 + Math.random() * 0.32, 0.8 + Math.random() * 0.4, ['#c98a50', '#8a4a2c', '#e2b27a'][i % 3], { kind: 2, grav: 16, drag: 0.6, grow: 1, spin: (Math.random() - 0.5) * 24, al: 1 }); } this.dust(x, y, z, 8, 1, '#cbb08c'); }
  splash(x, y, z) { for (let i = 0; i < 44; i++) { const a = Math.random() * 6.283, v = Math.random() * 3.4; this.one(x, y, z, Math.cos(a) * v, 3 + Math.random() * 6, Math.sin(a) * v, 0.18 + Math.random() * 0.4, 0.8 + Math.random() * 0.35, i % 3 ? '#c8fff4' : '#4fc3bb', { grav: 15, drag: 0.5, grow: 0.6, al: 0.95 }); } this.ring(x, y + 0.05, z, 3, 0.7, '#c8fff4'); }
  leaves(x, y, z) { for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 3; this.one(x, y + 0.6, z, Math.cos(a) * v, 2 + Math.random() * 3, Math.sin(a) * v, 0.16 + Math.random() * 0.15, 1.1, i % 2 ? '#86a83f' : '#4f7a34', { kind: 1, grav: 5, drag: 2, grow: 1, spin: 9 }); } }
  ring(x, y, z, size, life = 0.5, color = '#fff2cf') { const m = this.rings.find(r => !r.visible) || this.rings[0]; m.visible = true; m.position.set(x, y + 0.06, z); m.material.color.set(color); m.userData = { t: 0, life, size }; }
  staff(on, mid, tip, dt) {
    if (on) this.pts.unshift({ m: mid.clone(), t: tip.clone(), a: 1 }); for (const p of this.pts) p.a -= dt * 5.5; while (this.pts.length > this.TN || (this.pts.length && this.pts.at(-1).a <= 0)) this.pts.pop();
    for (let i = 0; i < this.TN; i++) { const p = this.pts[Math.min(i, this.pts.length - 1)]; if (p) { this.tp.setXYZ(i * 2, p.m.x, p.m.y, p.m.z); this.tp.setXYZ(i * 2 + 1, p.t.x, p.t.y, p.t.z); } this.ta.setX(i * 2, 0); this.ta.setX(i * 2 + 1, p && i < this.pts.length ? Math.max(0, p.a) : 0); }
    this.tp.needsUpdate = this.ta.needsUpdate = true; this.trail.visible = this.pts.length > 1;
  }
  update(dt) {
    let n = 0; for (const p of this.list) { if (p.life <= 0) continue; p.life -= dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt; const t = 1 - Math.max(0, p.life) / p.max; this.a.setXYZW(n, p.x, p.y, p.z, p.size * (1 + (p.grow - 1) * t)); this.b.setXYZW(n, p.r, p.g, p.b, p.al * Math.min(1, (1 - t) * 2.2)); this.k.setXY(n, p.rot, p.kind); n++; }
    this.mesh.geometry.instanceCount = n; this.a.needsUpdate = this.b.needsUpdate = this.k.needsUpdate = true;
    for (const m of this.rings) if (m.visible) { const u = m.userData; u.t += dt; const t = u.t / u.life; if (t >= 1) { m.visible = false; continue; } const s = u.size * (1 - (1 - t) ** 3); m.scale.set(s, 1, s); m.material.opacity = (1 - t) * 0.4; }
  }
}
