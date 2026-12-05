// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, townsfolk, PARENT, SKINS, fxBurst, fxStars, fxShadow, fxContact, INK,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, D0, V3, clamp01, smooth, easeOut, SHOTS, OR, SLOT, HERO, NEIGH, VENDOR, COIN0, EV, FACE_Y } from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- cast of "Cair a ficha" ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };
const HERO_O: Outfit = { jacket: "#2f8fa0", pants: "#3b3f52", boots: "#4a3426", skin: SKINS[1], hat: "cap", cap: "#e2453c" };
const VENDOR_O: Outfit = { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", skin: SKINS[3], hat: "bonnet", dress: "#c25a7a" };
const OTHERS: Outfit[] = [townsfolk(1), townsfolk(2), townsfolk(4), townsfolk(3), PARENT];
const FRONT = { side: false, mirror: false };

// ---------------- effect drawings (Pen, ink outlines) ----------------
/** gold token, 256 x 256; k = 0..1 spin phase (1 turn); thin edge when it is side-on */
const fxCoin = (p: Pen, k: number) => {
  const w = 46 + 82 * Math.abs(Math.cos(k * Math.PI * 2)), edge = 14 * (1 - Math.abs(Math.cos(k * Math.PI * 2)));
  p.ell(128 + edge, 128, w, 112, "#c58a1e", 10);
  p.ell(128, 128, w, 112, "#f7c948", 10);
  p.ell(128, 128, w * 0.72, 112 * 0.72, "#f2b630", 5);
  p.stroke([[128 - w * 0.2, 74], [128 + w * 0.15, 74]], 9, "#fff6c9");
  p.stroke([[128 - 12, 128 + 24], [128 + 12, 128 + 24]], 9, "#b87814");
  p.stroke([[128, 128 - 20], [128, 128 + 24]], 9, "#b87814");
};
const fxBulb = (p: Pen, k: number) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, r0 = 98 + 6 * Math.sin(k * 20 + i), r1 = 128 + 12 * Math.sin(k * 20 + i);
    p.stroke([[160 + r0 * Math.cos(a), 150 + r0 * Math.sin(a)], [160 + r1 * Math.cos(a), 150 + r1 * Math.sin(a)]], 12, INK);
  }
  p.ell(160, 130, 62, 68, "#fff1a1", 10);
  p.poly([[132, 188], [188, 188], [180, 232], [140, 232]], "#9aa0ac", 10);
  p.stroke([[150, 205], [172, 205]], 7, INK);
};
const fxQ = (p: Pen, k: number) => {
  const j = 6 * Math.sin(k * 24);
  const pts: [number, number][] = [[78 + j, 94], [90, 46], [150, 38], [186, 76], [168, 120], [128, 150], [126, 190]];
  p.stroke(pts, 36, INK);
  p.stroke(pts, 18, "#fff2a0");
  p.dot(126, 236, 22, INK); p.dot(126, 236, 12, "#fff2a0");
};
const fxSweat = (p: Pen) => { p.poly([[64, 24], [100, 100], [82, 140], [46, 140], [28, 100]], "#9fdcff", 8); p.stroke([[50, 96], [56, 118]], 6, "#fff"); };
/** ring arc waves from a point, 400 x 400; k = 0..1 */
const fxWave = (p: Pen, k: number) => {
  for (let i = 0; i < 3; i++) {
    const u = (k + i / 3) % 1, r = 40 + 150 * u;
    p.arc(200, 200, r, r, -50, 50, 12 * (1 - u) + 3, INK);
    p.arc(200, 200, r, r, 130, 230, 12 * (1 - u) + 3, INK);
  }
};
/** rotary dial, 256 x 256, turned by a (radians) */
const fxDial = (p: Pen, a: number) => {
  p.ell(128, 128, 112, 112, "#1d2230", 10);
  p.ell(128, 128, 90, 90, "#e8e2d0", 7);
  for (let i = 0; i < 10; i++) { const t = a + 0.5 + (i / 10) * 4.4, x = 128 + 62 * Math.cos(t), yy = 128 + 62 * Math.sin(t); p.ell(x, yy, 13, 13, "#1d2230", 5); }
  p.ell(128, 128, 30, 30, "#c9c3b0", 6);
};
const fxHandset = (p: Pen) => { p.poly([[40, 40], [100, 40], [100, 90], [80, 100], [80, 156], [100, 166], [100, 216], [40, 216], [40, 166], [60, 156], [60, 100], [40, 90]], "#1d2230", 8); };

const q2 = (v: number, n = 30) => Math.round(v * n) / n;
const SHOT_OF = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const heroExpr = (f: number): Expr => {
  if (f < 297) return "smile_closed";
  if (f < 384) return "stern";
  if (f < 603) return "neutral";
  if (f < EV.coinFall) return "nervous";
  if (f < EV.clunk) return "shock";
  if (f < 1275) return f % 60 < 30 ? "grin" : "laugh";
  if (f < EV.bulb) return "dazed";
  if (f < EV.ahh) return "shock";
  if (f < 1518) return "relief_open";
  if (f < EV.coinHit) return "grin";
  if (f < 1578) return "dazed";
  if (f < EV.finalHit) return "stern";
  return "dazed";
};
const ptAt = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** everything with a face or a coin in shot `id` at frame f */
export const stage = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOT_OF(f), t = f / FPS;
  LNAME = s.light; findSun(cam, SUN);
  const add = (i: number, o: Outfit, okey: string, x: number, z: number, expr: Expr, extra: Partial<FrontOpts> = {}, scale = 1) => {
    const who: Who = { i, o, okey };
    const fo: FrontOpts = { mode: "stand", expr, blink: lidAt(t, i), look: 0, ...extra };
    out.places.push(person(cam, who, x, D0, z, FRONT, fo, {}, scale));
    blob(out, x, D0, z, scale);
  };
  const fx = (key: string, cw: number, ch: number, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h = w, rot = 0) =>
    out.fx.push({ key, cw, ch, draw, x, y, z, w, h, rot });
  const headTop = (x: number, z: number): V3 => [x, D0 + 2.2, z];

  // --- people ---
  const hx = HERO[0], hz = HERO[2];
  add(1, HERO_O, "hero", hx, hz, heroExpr(f), { headTilt: id === 13 ? 0.08 * Math.sin(t * 3) : 0 });
  add(2, VENDOR_O, "vendor", VENDOR[0], VENDOR[2], id === 5 ? "grin" : "smile_closed");
  if (id >= 9 && id <= 11) {
    const onPhone = f >= 828 && f < 1044;
    add(3, OTHERS[1], "neigh", NEIGH[0], NEIGH[2], f < 880 ? "neutral" : f < 951 ? "smile" : "laugh", onPhone ? { wave: q2(Math.sin(t * 6), 20) } : {});
    if (onPhone) fx("handset", 160, 260, fxHandset, NEIGH[0] + 0.28, D0 + 1.78, NEIGH[2] + 0.1, 0.18, 0.3, 0.15);
  }
  if (id === 12) {
    const spots: [number, Outfit, number][] = [[1164, OTHERS[0], -6.2], [1200, OTHERS[2], -3.2], [1237, OTHERS[4], 2.7]];
    spots.forEach(([a, o, x], n) => {
      if (f < a || f >= (n < 2 ? spots[n + 1][0] : 1275)) return;
      const aha = f > a + 14;
      add(10 + n, o, `o${n}`, x, -5.4, aha ? "grin" : "dazed");
      if (!aha) fx(`q${q2(t, 12)}`, 220, 260, (p) => fxQ(p, q2(t, 12)), x + 0.5, D0 + 2.45, -5.4, 0.45, 0.53, 0.2);
      else fx("bulbm", 300, 300, (p) => fxBulb(p, 0), x, D0 + 2.65, -5.4, 0.62);
    });
  }
  if (id === 16) {
    add(20, OTHERS[3], "conf", -3.0, -5.0, "dazed");
    fx(`q${q2(t * 1.5, 12)}`, 220, 260, (p) => fxQ(p, q2(t * 1.5, 12)), -2.45, D0 + 2.55, -5.0, 0.45, 0.53, 0.2);
  }

  // --- the token (ficha) ---
  const coin = (pos: V3, size: number, spin: number, a = 1) => {
    const k = q2(spin % 1, 24);
    if (a < 0.98) return;
    fx(`coin${k}`, 256, 256, (p) => fxCoin(p, k), pos[0], pos[1], pos[2], size, size);
  };
  if (id === 1) {
    const u = clamp01(f / 153), pos = ptAt(COIN0, [1.15, COIN0[1] + 0.05, COIN0[2] - 0.2], u);
    coin([pos[0], pos[1] + 0.03 * Math.sin(t * 3), pos[2]], 0.34, t * 0.55);
    fx(`spark${q2(t, 4)}`, 500, 500, (p) => fxBurst(p, 0.7, "#fff3b0", 8, 30, 150), pos[0] - 0.12, pos[1] + 0.14, pos[2] + 0.02, 0.22, 0.22);
  }
  if (id === 2) coin([SLOT[0], SLOT[1] + 0.02, SLOT[2] + 0.04], 0.1, 0.12, 1);
  if (id === 6) {
    const u = easeOut((f - 474) / 55), pos = ptAt([0.95, D0 + 1.35, -5.4], [SLOT[0], SLOT[1] + 0.02, SLOT[2] + 0.04], u);
    coin(pos, 0.14 - 0.04 * u, (f - 474) / 30);
    if (f > 540) {
      const a = ((f - 540) / 63) * Math.PI * 2 * 1.6;
      fx(`dial${q2(a, 20)}`, 256, 256, (p) => fxDial(p, q2(a, 20)), OR[0] - 0.02, D0 + 1.36, -6.70, 0.26, 0.26);
    }
  }
  if (id === 7 && f >= 690) coin([SLOT[0] + 0.02 * Math.sin(t * 50), SLOT[1] + 0.02, SLOT[2] + 0.04], 0.1, 0.12);
  if (id === 8) coin([SLOT[0], SLOT[1] + 0.02, SLOT[2] + 0.04], 0.1, 0.12);
  if (id === 9 && f >= 900) {
    const u = clamp01((f - EV.coinFall + 6) / 45);
    coin([SLOT[0], SLOT[1] + 0.06 - 0.5 * u * u, SLOT[2] + 0.04], 0.1 * (1 - 0.5 * u), 0.12 + u * 1.5, f < 947 ? 1 : 0);
  }
  if (id === 15) {
    if (f < EV.coinHit) {
      const u = clamp01((f - 1518) / (EV.coinHit - 1518)), pos = headTop(hx, hz);
      coin([pos[0], pos[1] + 4.4 * (1 - u * u), pos[2] + 0.1], 0.42, t * 1.4);
    } else {
      const u = (f - EV.coinHit) / 27;
      fx(`stars${q2(u, 30)}`, 420, 210, (p) => fxStars(p, q2(u, 30)), hx, D0 + 2.15, hz + 0.05, 0.9, 0.45);
      if (f < EV.coinHit + 8) fx(`burstA${f - EV.coinHit}`, 500, 500, (p) => fxBurst(p, (f - EV.coinHit) / 8), hx, D0 + 2.3, hz + 0.1, 1.1, 1.1);
    }
  }
  if (id === 16) coin([-3.0, D0 + 3.0 + 0.05 * Math.sin(t * 2.4), -5.0], 0.34, 0.18 + 0.02 * Math.sin(t * 4));
  if (id === 17) {
    const u = clamp01((f - 1790) / (EV.finalHit - 1790)), pos = headTop(hx, hz);
    if (f >= 1790 && f < EV.finalHit) coin([pos[0], pos[1] + 5.2 * (1 - u * u), pos[2] + 0.1], 0.4, t * 1.4);
    if (f >= EV.finalHit) {
      const w = (f - EV.finalHit) / 30;
      fx(`stars${q2(w, 30)}`, 420, 210, (p) => fxStars(p, q2(w, 30)), hx, D0 + 2.15, hz + 0.05, 0.9, 0.45);
      if (f < EV.finalHit + 8) fx(`burstB${f - EV.finalHit}`, 500, 500, (p) => fxBurst(p, (f - EV.finalHit) / 8), hx, D0 + 2.3, hz + 0.1, 1.1, 1.1);
    }
  }

  // --- reaction marks ---
  if (id === 7 && f < 690) {
    for (let n = 0; n < 2; n++) {
      const u = ((t * 1.4 + n * 0.5) % 1), sx = n ? 0.34 : -0.36;
      fx("sweat", 128, 160, fxSweat, hx + sx, D0 + 2.05 - 0.35 * u, hz + 0.05, 0.12 * (1 - 0.4 * u), 0.15 * (1 - 0.4 * u));
    }
  }
  if (id === 8) {
    const k = q2((t * 0.8) % 1, 20);
    fx(`wave${k}`, 400, 400, (p) => fxWave(p, k), OR[0], D0 + 2.2, OR[2] + 0.2, 1.0);
    fx(`q${q2(t * 1.2, 12)}`, 220, 260, (p) => fxQ(p, q2(t * 1.2, 12)), hx + 0.55, D0 + 2.55, hz, 0.42, 0.5, 0.15);
  }
  if (id === 10 && f < 951 + 14) {
    const u = (f - 951) / 14;
    fx(`burst${q2(u, 30)}`, 500, 500, (p) => fxBurst(p, q2(u, 30)), SLOT[0], SLOT[1], SLOT[2] + 0.05, 0.9, 0.9);
  }
  if (id === 11) {
    for (let n = 0; n < 4; n++) {
      const u = ((t * 0.5 + n / 4) % 1), x = OR[0] + (NEIGH[0] - OR[0]) * u, k = q2(u, 12);
      fx(`wave${k}`, 400, 400, (p) => fxWave(p, k), x, D0 + 2.6 + 0.2 * Math.sin(u * 6), -7.2, 0.9 * (0.6 + 0.6 * Math.sin(u * Math.PI)));
    }
  }
  if (id === 13) {
    if (f < EV.bulb) fx(`q${q2(t * 1.4, 12)}`, 220, 260, (p) => fxQ(p, q2(t * 1.4, 12)), hx + 0.55, D0 + 2.55, hz, 0.5, 0.6, 0.15);
    else fx(`bulb${q2(t, 8)}`, 300, 300, (p) => fxBulb(p, q2(t, 8)), hx, D0 + 2.75, hz, 0.8);
  }
  if (id === 14) {
    const u = clamp01((f - EV.ahh) / 12);
    fx(`bulb${q2(t, 8)}`, 300, 300, (p) => fxBulb(p, q2(t, 8)), hx, D0 + 2.75, hz, 0.8);
    fx(`burst${q2(u, 30)}`, 500, 500, (p) => fxBurst(p, q2(u, 30), "#fff3b0", 12, 40, 240), hx, D0 + 2.15, hz - 0.5, 1.15 * (0.6 + 0.4 * u), 1.15 * (0.6 + 0.4 * u));
  }
  void FACE_Y; void smooth; void LIGHTS; void bodySide; void fxShadow; void fxContact; void THREE; void FPS;
  return out;
};
export { FPS };
