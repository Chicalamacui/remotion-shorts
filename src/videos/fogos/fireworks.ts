// Fireworks as HDR additive points (bloom threshold 1.0 picks them up). Pure function of the frame: every burst is a
// fixed set of stars whose direction comes from a hash, so any frame renders the same on any machine / chunk.
import * as THREE from "three";
import { NOINK } from "./ink";
import { lam, boxGeo, V } from "./build";

import { C3, Burst, COLORS } from "./fwtypes";
export type { C3, Burst, Shape } from "./fwtypes";
export { COLORS } from "./fwtypes";
const hash = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const MAX = 14000;

/** unit direction of star k in a burst of n */
const dirOf = (b: Burst, k: number, n: number, out: THREE.Vector3) => {
  const shape = b.shape ?? "peony";
  if (shape === "heart" || shape === "ring") {
    const a = (k / n) * Math.PI * 2;
    let x: number, y: number;
    if (shape === "heart") { x = 16 * Math.sin(a) ** 3 / 17; y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + 0.12; }
    else { x = Math.cos(a); y = Math.sin(a); }
    const nrm = new THREE.Vector3(...(b.normal ?? [0, 0, 1])).normalize();
    const u = new THREE.Vector3(0, 1, 0).cross(nrm); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize();
    const v = nrm.clone().cross(u).normalize();
    return out.copy(u).multiplyScalar(-x).addScaledVector(v, y);
  }
  // fibonacci sphere + jitter: even coverage, no clumps
  const yv = 1 - (2 * (k + 0.5)) / n, rr = Math.sqrt(1 - yv * yv), ph = k * 2.39996 + hash(k, 3) * 0.3;
  const j = 0.92 + 0.16 * hash(k, 7);
  return out.set(Math.cos(ph) * rr * j, yv * j, Math.sin(ph) * rr * j);
};

export class Fireworks {
  points: THREE.Points;
  private pos = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private siz = new Float32Array(MAX);
  private geo = new THREE.BufferGeometry();
  private mat: THREE.ShaderMaterial;
  private d = new THREE.Vector3();
  constructor(parent: THREE.Object3D) {
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    this.geo.setAttribute("size", new THREE.BufferAttribute(this.siz, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 1000 } },
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uScale;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.5, size * uScale / max(0.5, -mv.z)); }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0;
          float a = exp(-r * r * 4.0) * (1.0 - smoothstep(0.85, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(vC * a, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false; this.points.layers.set(NOINK); this.points.renderOrder = 6;
    parent.add(this.points);
  }

  /** fill the buffers for frame f; returns the summed light (for flashing the scene) */
  update(bursts: Burst[], f: number, cam: THREE.PerspectiveCamera, heightPx: number) {
    this.mat.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    let i = 0, light = 0;
    const lightCol: C3 = [0, 0, 0];
    const put = (x: number, y: number, z: number, c: C3, k: number, s: number) => {
      if (i >= MAX || k <= 0.002) return;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.col[i * 3] = c[0] * k; this.col[i * 3 + 1] = c[1] * k; this.col[i * 3 + 2] = c[2] * k;
      this.siz[i] = s; i++;
    };
    for (const b of bursts) {
      const slow = b.slow ?? 1;
      const fe = b.freeze !== undefined && f > b.freeze ? b.freeze : f;
      const a = (fe - b.t0) / slow;               // age in (slowed) frames
      const life = b.life ?? 60, n = b.n ?? 160, R = b.r;
      // comet climbing
      if (b.rise && a < 0 && a > -b.rise.dur / slow) {
        const u = 1 + a / (b.rise.dur / slow), e = b.rise.linear ? u : 1 - (1 - u) ** 2;
        const [fx, fy, fz] = b.rise.from, [tx, ty, tz] = b.at;
        const px = fx + (tx - fx) * e, py = fy + (ty - fy) * e, pz = fz + (tz - fz) * e;
        put(px, py, pz, COLORS.gold, 9, 1.2);
        for (let k = 1; k < 14; k++) {
          const ue = Math.max(0, u - k * 0.012), ee = b.rise.linear ? ue : 1 - (1 - ue) ** 2;
          put(fx + (tx - fx) * ee + (hash(k, f) - 0.5) * 0.4, fy + (ty - fy) * ee, fz + (tz - fz) * ee, COLORS.gold, 4 * (1 - k / 14), 0.7);
        }
        continue;
      }
      if (a < 0 || a > life + 12) continue;
      // core flash
      if (a < 5) { put(b.at[0], b.at[1], b.at[2], COLORS.white, 40 * (1 - a / 5), R * 0.5); light += 3 * (1 - a / 5); }
      const fade = a < life * 0.55 ? 1 : Math.max(0, 1 - (a - life * 0.55) / (life * 0.45 + 12));
      light += fade * 0.8; for (let c = 0; c < 3; c++) lightCol[c] += b.col[c] * fade;
      const willow = b.shape === "willow";
      for (let k = 0; k < n; k++) {
        dirOf(b, k, n, this.d);
        const tw = a > life * 0.7 ? (hash(k, Math.floor(f / 2)) > 0.35 ? 1 : 0.25) : 1;
        for (let tr = 0; tr < 5; tr++) {
          const at = Math.max(0, a - tr * 2.2);
          const out = 1 - Math.exp(-at / 7);
          const g = (willow ? 0.9 : 0.35) * (at / 30) ** 2;
          const x = b.at[0] + this.d.x * R * out, y = b.at[1] + this.d.y * R * out - g * R * 0.25, z = b.at[2] + this.d.z * R * out;
          const hot = a < 6 ? 1 - a / 6 : 0, bc = b.cols ? b.cols[k % b.cols.length] : b.col;
          const c: C3 = [bc[0] + (1 - bc[0]) * hot * 0.7, bc[1] + (1 - bc[1]) * hot * 0.7, bc[2] + (1 - bc[2]) * hot * 0.7];
          const k2 = (tr === 0 ? 7 : 3.2 * (1 - tr / 5)) * fade * tw;
          put(x, y, z, c, k2, (tr === 0 ? 0.55 : 0.38) * (R / 30));
        }
      }
    }
    for (let k = i; k < Math.min(MAX, i + 64); k++) this.siz[k] = 0;
    this.geo.setDrawRange(0, i);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.size as THREE.BufferAttribute).needsUpdate = true;
    const s = lightCol[0] + lightCol[1] + lightCol[2] || 1;
    return { light, col: [lightCol[0] / s * 3, lightCol[1] / s * 3, lightCol[2] / s * 3] as C3 };
  }
}

/** a launch rack: wooden crate with mortar tubes, base at (x, y, z) */
export const buildRack = (parent: THREE.Object3D, x: number, y: number, z: number, cols = 4, rows = 2) => {
  const g = new THREE.Group();
  const wood = lam("rackWood", () => ({ color: "#9a6a42" }));
  const tube = lam("mortar", () => ({ color: "#3f5a4a" }));
  const dark = lam("mortarIn", () => ({ color: "#1a1418" }));
  const W = cols * 0.32 + 0.12, D = rows * 0.32 + 0.12;
  const box = new THREE.Mesh(boxGeo(V(-W / 2, 0, -D / 2), V(W / 2, 0.35, D / 2)), wood);
  g.add(box);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 18, 1, true), tube);
    m.position.set(-W / 2 + 0.22 + c * 0.32, 0.45, -D / 2 + 0.22 + r * 0.32); g.add(m);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.12, 18), dark); cap.rotation.x = -Math.PI / 2;
    cap.position.set(m.position.x, 0.88, m.position.z); g.add(cap);
  }
  g.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
