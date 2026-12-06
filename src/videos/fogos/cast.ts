// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, townsfolk, PARENT, SKINS, fxBurst, fxStars, fxShadow, fxContact, INK, mix,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, D0, V3, clamp01, smooth, easeOut, SHOTS, EV, BENCH, CARVER, CANDLE_W, KIDP, PARENTP, PYRO, RACK, CROWD_AT, COMET_X, COMET_Z, BURST0, ELEMS } from "./story";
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


// ---------------- cast of "Como funciona um fogo de artifício?" ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };
const PYRO_O: Outfit = { jacket: "#f08a2c", pants: "#2f3a4f", boots: "#3a2a22", skin: SKINS[2], hat: "cap", cap: "#2f5f9a", belt: "#e8e0c8", moustache: "#3a2a20" };
const ARTISAN_O: Outfit = { jacket: "#c9a46a", pants: "#3b3f52", boots: "#4a3426", skin: SKINS[3], hat: "hair", hair: "#2a201a", buttons: "#8c5a3a" };
const KID_O: Outfit = { jacket: "#f2d23a", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid", skin: SKINS[1] };
const PARENT_O: Outfit = { ...PARENT, jacket: "#f4f1ea", pants: "#3b3f52" };
const CROWD: Outfit[] = [townsfolk(0), townsfolk(1), townsfolk(2), townsfolk(3), townsfolk(4), townsfolk(5)].map((o) => ({ ...o, jacket: o.hat === "tophat" ? "#f4f1ea" : o.jacket }));
const FRONT = { side: false, mirror: false };

// ---------------- effect drawings (Pen, ink outlines) ----------------
const CBRN = "#c89a62", CARD_D = "#9c7244", CARD_L = "#e0bb86", POW = "#2a2430";
const STAR_COLS = ["#ff4a3a", "#4ade5a", "#4a6cff", "#ffd23a"];
type ShellS = { cut: number; fuse: number; lit: number; heart: number; half: number; stars: number };
const SHELL0: ShellS = { cut: 0, fuse: 0, lit: 0, heart: 0, half: 0, stars: 1 };
/** cardboard shell, 400 x 400: brown paper sphere with pasted strips and a fuse on top. cut = 0..1 opens a cross-section
 *  (stars around a black burst charge, the time fuse down the middle); fuse = 0..1 burnt length; lit = spark on the fuse;
 *  half = draw only the open hemisphere seen from above (workshop); heart = stars laid out as a heart */
const fxShell = (p: Pen, s: ShellS) => {
  const cx = 200, cy = 220, R = 150;
  if (s.half > 0) {
    p.ell(cx, cy, R, R, CARD_D, 12);
    p.ell(cx, cy, R - 22, R - 22, "#6b4a2e", 8);
    const n = Math.round(46 * s.stars);
    for (let i = 0; i < n; i++) {
      let x: number, y: number;
      if (s.heart > 0.5) {
        const a = (i / 46) * Math.PI * 2;
        x = cx - 6.2 * 16 * Math.sin(a) ** 3; y = cy - 6.2 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 10;
      } else { const a = i * 2.39996, r = 108 * Math.sqrt((i + 0.5) / 46); x = cx + r * Math.cos(a); y = cy + r * Math.sin(a); }
      p.ell(x, y, 11, 11, s.heart > 0.5 ? "#ff4a6a" : STAR_COLS[i % 4], 4);
    }
    if (s.heart <= 0.5) p.ell(cx, cy, 26, 26, POW, 6);
    return;
  }
  p.ell(cx, cy, R, R, CBRN, 12);
  for (let i = 0; i < 5; i++) p.arc(cx, cy, R * (0.95 - i * 0.02), R * (0.35 + i * 0.13), 200, 340, 5, CARD_D);
  p.arc(cx, cy, R * 0.8, R * 0.8, 205, 250, 10, CARD_L);
  // fuse on top
  const burnt = Math.min(1, s.fuse);
  p.band([[cx, cy - R + 4], [cx + 6, cy - R - 50 + 40 * burnt]], "#4a3a2a", 12, 5);
  if (s.lit > 0) for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + s.lit * 9, tx = cx + 6, ty = cy - R - 54 + 40 * burnt;
    p.stroke([[tx, ty], [tx + 30 * Math.cos(a), ty + 30 * Math.sin(a)]], 6, i % 2 ? "#ffe27a" : "#ff9a3a");
  }
  if (s.cut > 0) {
    const r = R * Math.min(1, s.cut) * 0.86;
    p.ell(cx, cy, r, r, "#3a2a36", 8);
    p.clip(ellPtsLocal(cx, cy, r), () => {
      for (let i = 0; i < 34; i++) { const a = i * 2.39996, rr = r * (0.45 + 0.45 * ((i * 37) % 10) / 10); p.ell(cx + rr * Math.cos(a), cy + rr * Math.sin(a), 13, 13, STAR_COLS[i % 4], 4); }
      p.ell(cx, cy, r * 0.32, r * 0.32, POW, 6);
      for (let i = 0; i < 12; i++) p.dot(cx - 20 + ((i * 17) % 40), cy - 20 + ((i * 29) % 40), 4, "#5a5060");
      // time fuse down the middle, burning toward the core
      const top = cy - r, core = cy - r * 0.3, yb = top + (core - top) * burnt;
      p.band([[cx, top], [cx, core]], "#7a5a3a", 14, 4);
      if (burnt > 0 && burnt < 1) { p.ell(cx, yb, 16, 16, "#ffe27a", 4); p.ell(cx, yb, 8, 8, "#fff6d0", 0); }
    });
  }
};
const ellPtsLocal = (cx: number, cy: number, r: number): [number, number][] => {
  const o: [number, number][] = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o;
};
/** melon for scale, 400 x 320 */
const fxMelon = (p: Pen) => {
  p.ell(200, 170, 170, 130, "#6fae3a", 12);
  for (let i = -3; i <= 3; i++) p.arc(200 + i * 4, 170, 150 - Math.abs(i) * 38, 122, 270 - 60, 270 + 60, 9, "#3f7a22");
  for (let i = -3; i <= 3; i++) p.arc(200, 170, Math.max(10, 160 - Math.abs(i) * 45), 124, 60, 120, 9, "#3f7a22");
  p.arc(140, 120, 70, 40, 200, 250, 10, "#b8e07a");
  p.band([[200, 44], [214, 22]], "#7a5a2a", 10, 4);
};
/** mortar cross-section, 500 x 900: tube walls in the ground, black powder at the bottom, shell sitting on it, quick
 *  match fuse running out. st: 0 idle, lit 0..1 (spark runs down), boom 0..1 (flash + shell gone up) */
const fxMortarCut = (p: Pen, lit: number, boom: number) => {
  const x0 = 140, x1 = 360, y0 = 120, y1 = 820;
  p.poly([[0, 560], [500, 560], [500, 900], [0, 900]], "#6b5440", 10);                 // ground in section
  for (let i = 0; i < 18; i++) p.dot(20 + ((i * 97) % 460), 600 + ((i * 53) % 280), 7, "#57432f");
  p.poly([[x0 - 26, y0], [x0, y0], [x0, y1], [x0 - 26, y1 + 20]], "#3f5a4a", 10);
  p.poly([[x1, y0], [x1 + 26, y0], [x1 + 26, y1 + 20], [x1, y1]], "#3f5a4a", 10);
  p.poly([[x0 - 26, y1], [x1 + 26, y1], [x1 + 26, y1 + 30], [x0 - 26, y1 + 30]], "#2f4a3a", 10);
  p.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], "#1c1a22", 0);
  // lift charge
  const pw: [number, number][] = [[x0, y1], [x1, y1], [x1, y1 - 70], [x0, y1 - 70]];
  p.poly(pw, POW, 6);
  for (let i = 0; i < 30; i++) p.dot(x0 + 10 + ((i * 41) % (x1 - x0 - 20)), y1 - 10 - ((i * 23) % 56), 5, "#4a4452");
  if (boom > 0) {
    const k = Math.min(1, boom * 3);
    p.poly([[x0, y1], [x1, y1], [x1 - 10, y1 - 300 * k], [250, y1 - 520 * k], [x0 + 10, y1 - 300 * k]], "#ffb43a", 8);
    p.poly([[x0 + 30, y1 - 20], [x1 - 30, y1 - 20], [270, y1 - 360 * k], [230, y1 - 360 * k]], "#fff2a8", 0);
  }
  // shell
  const sy = y1 - 70 - 105 - (boom > 0 ? 1400 * boom * boom : 0);
  if (sy > -120) {
    p.ell(250, sy, 100, 100, CBRN, 10);
    for (let i = 0; i < 3; i++) p.arc(250, sy, 94, 30 + i * 26, 200, 340, 5, CARD_D);
    p.band([[250, sy - 100], [250, sy - 140]], "#4a3a2a", 10, 4);
  }
  // quick match: from the powder up the tube and out over the rim
  const fp: [number, number][] = [[x0 + 18, y1 - 40], [x0 + 18, y0 + 20], [x0 - 10, y0 - 30], [60, y0 - 40], [30, y0 + 40]];
  p.band(fp, "#c8323a", 10, 4);
  if (lit > 0 && boom <= 0) {
    const segs = fp.length - 1, u = Math.min(0.999, lit) * segs, i = Math.floor(u), t = u - i;
    const a = fp[segs - i], b = fp[segs - i - 1];
    const sx = a[0] + (b[0] - a[0]) * t, s2 = a[1] + (b[1] - a[1]) * t;
    for (let k = 0; k < 8; k++) { const ang = (k / 8) * Math.PI * 2 + lit * 30; p.stroke([[sx, s2], [sx + 34 * Math.cos(ang), s2 + 34 * Math.sin(ang)]], 7, k % 2 ? "#ffe27a" : "#ff8a2a"); }
    p.ell(sx, s2, 12, 12, "#fff6d0", 0);
  }
};
/** stopwatch, 300 x 340; k = 0..1 hand sweep */
const fxWatch = (p: Pen, k: number) => {
  p.poly([[130, 20], [170, 20], [170, 52], [130, 52]], "#c9ccd6", 8);
  p.ell(150, 190, 128, 128, "#e9ecf4", 12);
  p.ell(150, 190, 104, 104, "#ffffff", 6);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.stroke([[150 + 88 * Math.sin(a), 190 - 88 * Math.cos(a)], [150 + 100 * Math.sin(a), 190 - 100 * Math.cos(a)]], 6); }
  p.g.save(); p.g.globalAlpha = 0.85;
  const pts: [number, number][] = [[150, 190]]; for (let i = 0; i <= 24; i++) { const a = (i / 24) * k * Math.PI * 2; pts.push([150 + 96 * Math.sin(a), 190 - 96 * Math.cos(a)]); }
  if (k > 0.01) p.poly(pts, "#ffb4a8", 0);
  p.g.restore();
  const a = k * Math.PI * 2; p.stroke([[150, 190], [150 + 92 * Math.sin(a), 190 - 92 * Math.cos(a)]], 10, "#c8323a");
  p.ell(150, 190, 12, 12, INK, 0);
};
/** element tile (periodic table style), 300 x 340 */
const fxElem = (p: Pen, sym: string, num: number, name: string, col: string) => {
  const g = p.g;
  p.poly([[20, 20], [280, 20], [280, 320], [20, 320]], "#f7f3ea", 12);
  p.poly([[20, 270], [280, 270], [280, 320], [20, 320]], col, 0);
  p.stroke([[20, 270], [280, 270]], 8);
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "900 44px Arial"; g.textAlign = "left"; g.fillText(String(num), 40, 62);
  g.textAlign = "center"; g.font = "900 150px Arial"; g.fillText(sym, 150, 168);
  g.font = "800 36px Arial"; g.fillText(name, 150, 244);
};
const fxSpark = (p: Pen, k: number) => {
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + k * 12, r = 40 + 50 * ((i * 7) % 3) / 3; p.stroke([[100, 100], [100 + r * Math.cos(a), 100 + r * Math.sin(a)]], 7, i % 2 ? "#ffe27a" : "#ff8a2a"); }
  p.ell(100, 100, 16, 16, "#fff6d0", 0);
};
const fxTweezer = (p: Pen) => { p.band([[40, 20], [96, 230]], "#b8bcc8", 12, 4); p.band([[80, 20], [104, 230]], "#9aa0ac", 12, 4); };

const q2 = (v: number, n = 30) => Math.round(v * n) / n;
const SHOT_OF = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
const shellKey = (s: ShellS) => `shell|${q2(s.cut, 20)}|${q2(s.fuse, 30)}|${q2(s.lit, 8)}|${s.heart}|${s.half}|${q2(s.stars, 46)}`;

const exprOf = (who: string, f: number): Expr => {
  switch (who) {
    case "kid": return f < EV.papelao - 10 ? "laugh" : f < EV.morteiro ? "dazed" : f < EV.end - 40 ? "smile" : "laugh";
    case "kidSky": return f < EV.red ? "smile_closed" : "laugh";
    case "pyro": return f < EV.melao ? "smile_closed" : f < EV.polvora ? "grin" : f < EV.explode ? "nervous" : "laugh";
    case "artisan": return f < EV.coracao ? "smile_closed" : "grin";
    case "parent": return f < EV.sai ? "smile" : "laugh";
    default: return "smile";
  }
};

/** everything with a face, a shell or a card in shot `id` at frame f */
export const stage = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOT_OF(f), t = f / FPS;
  LNAME = s.light; findSun(cam, SUN);
  const add = (i: number, o: Outfit, okey: string, x: number, z: number, expr: Expr, extra: Partial<FrontOpts> = {}, scale = 1, y = D0) => {
    const who: Who = { i, o, okey };
    const fo: FrontOpts = { mode: "stand", expr, blink: lidAt(t, i), look: 0, ...extra };
    out.places.push(person(cam, who, x, y, z, FRONT, fo, {}, scale));
    blob(out, x, y, z, scale);
  };
  const fx = (key: string, cw: number, ch: number, draw: (p: Pen) => void, x: number, yy: number, z: number, w: number, h = w, rot = 0, soft = false) =>
    out.fx.push({ key, cw, ch, draw, x, y: yy, z, w, h, rot, soft });
  const shell = (st: ShellS, pos: V3, size: number) => { const k = shellKey(st); fx(k, 400, 400, (p) => fxShell(p, st), pos[0], pos[1], pos[2], size, size); };

  // --- crowd in the square at night (hook, finale) ---
  if (id === 1 || id >= 11) {
    add(1, KID_O, "kid", KIDP[0], KIDP[2], exprOf("kidSky", f), { headTilt: 0.06 });
    add(2, PARENT_O, "parent", PARENTP[0], PARENTP[2], exprOf("parent", f), id === 11 && f > EV.sai ? { wave: q2(Math.sin(t * 5), 10) } : {});
    CROWD_AT.forEach(([x, z], n) => add(20 + n, CROWD[n % CROWD.length], `crowd${n}`, x, z, n % 3 ? "smile" : "laugh", n % 4 === 1 ? { wave: q2(Math.sin(t * 4 + n), 10) } : {}));
  }
  // --- kid with the cardboard ball ---
  if (id === 2) {
    add(1, KID_O, "kid", KIDP[0], KIDP[2], exprOf("kid", f), { headTilt: -0.05 });
    shell({ ...SHELL0 }, [KIDP[0] + 0.24, D0 + 0.74 + 0.02 * Math.sin(t * 3), KIDP[2] + 0.25], 0.34);
    if (f > EV.papelao) for (let n = 0; n < 3; n++) { const u = ((t * 0.8 + n / 3) % 1); fx("q" + n, 200, 200, (p) => fxQ(p), KIDP[0] + 0.3 + 0.1 * n, D0 + 1.6 + 0.5 * u, KIDP[2], 0.22 * (1 - u * 0.3), 0.22 * (1 - u * 0.3), 0.2 * Math.sin(n + t)); }
  }
  // --- launch site: technician, rack, shell, melon ---
  if (id >= 3 && id <= 5) {
    add(3, PYRO_O, "pyro", PYRO[0], PYRO[2], exprOf("pyro", f), id === 3 ? { wave: q2(Math.sin(t * 3), 10) } : {});
    if (id === 4) {
      const lower = clamp01((f - EV.bomba) / 30);
      shell({ ...SHELL0 }, [PYRO[0] + 0.55 + 0.6 * lower, D0 + 1.35 - 0.2 * lower, PYRO[2] - 0.3 - 0.4 * lower], 0.32);
      if (f >= EV.melao - 6) { const u = easeOut((f - EV.melao + 6) / 10); fx("melon", 400, 320, fxMelon, PYRO[0] - 0.55, D0 + 1.3, PYRO[2] + 0.1, 0.45 * u, 0.36 * u); }
    }
    if (id === 5) {
      const lit = clamp01((f - EV.acende) / (EV.explode - EV.acende)), boom = clamp01((f - EV.explode) / 30);
      fx(`mortar|${q2(lit, 30)}|${q2(boom, 30)}`, 500, 900, (p) => fxMortarCut(p, lit, boom), RACK[0] + 1.5, D0 + 1.5, RACK[2] + 1.4, 1.1, 1.98);
      if (f >= EV.explode && f < EV.explode + 8) { const u = (f - EV.explode) / 8; fx(`boom${q2(u, 8)}`, 500, 500, (p) => fxBurst(p, u, "#fff3b0", 12, 40, 230), RACK[0], D0 + 1.4, RACK[2], 2.4, 2.4); }
    }
  }
  // --- the climb: x-ray shell with the time fuse + stopwatch ---
  if (id === 6) {
    const u = clamp01((f - s.a) / (s.b - s.a));
    const pos: V3 = [COMET_X, D0 + 8 + 50 * u, COMET_Z + 2];
    shell({ ...SHELL0, cut: easeOut((f - EV.pavio + 6) / 14), fuse: clamp01((f - EV.pavio) / (s.b - EV.pavio)) }, pos, 3.2);
    if (f > EV.segundos - 8) { const k = clamp01((f - EV.segundos) / (s.b - EV.segundos)), sc = easeOut((f - EV.segundos + 8) / 10); fx(`watch${q2(k, 40)}`, 300, 340, (p) => fxWatch(p, k), pos[0] + 2.8, pos[1] + 0.8, pos[2], 1.8 * sc, 2.04 * sc); }
  }
  if (id === 7 && f < EV.bum) {
    shell({ ...SHELL0, cut: 1, fuse: 0.7 + 0.3 * clamp01((f - s.a) / (EV.bum - s.a)) }, [BURST0[0], BURST0[1], BURST0[2] + 6], 3.6);
  }
  // --- chemistry: element tiles beside each burst ---
  if (id === 8) {
    ELEMS.forEach((e, n) => {
      const f0 = EV[e.ev];
      if (f < f0 - 4) return;
      const u = easeOut((f - f0 + 4) / 8);
      fx(`elem${n}`, 300, 340, (p) => fxElem(p, e.sym, e.num, e.name, e.col), e.at[0] + e.dx, e.at[1] - 1, e.at[2] + 10, 6 * u, 6.8 * u);
    });
  }
  // --- workshop: the artisan builds a shell by hand ---
  if (id === 9 || id === 10) { // workshop
    add(4, ARTISAN_O, "artisan", CARVER[0], CARVER[2], exprOf("artisan", f), {});
    const heart = id === 10 ? 1 : 0;
    const stars = id === 9 ? clamp01(0.35 + (f - s.a) / (s.b - s.a)) : 1;
    shell({ ...SHELL0, half: 1, heart, stars }, [BENCH[0], BENCH[1] + 0.27, BENCH[2] + 0.1], 0.5);
    const k = q2((t * 2) % 1, 10);
    fx("tweezer", 140, 260, fxTweezer, BENCH[0] + 0.12 + 0.08 * Math.sin(t * 4), BENCH[1] + 0.47 + 0.04 * k, BENCH[2] + 0.22, 0.08, 0.15, -0.4);
    fx(`flame${q2(t, 6)}`, 100, 200, (p) => fxFlame(p, q2(t, 6)), CANDLE_W[0], CANDLE_W[1] + 0.36, CANDLE_W[2], 0.07, 0.14, 0, true);
    if (id === 10 && f >= EV.coracao - 6) { const u = easeOut((f - EV.coracao + 6) / 10); fx("heartPop", 300, 300, (p) => fxHeart(p), BENCH[0], BENCH[1] + 0.55, BENCH[2] + 0.1, 0.3 * u); }
  }
  if (id === 5 && f >= EV.acende - 6 && f < EV.explode) { const k = q2(t * 3 % 1, 8); fx(`spark${k}`, 200, 200, (p) => fxSpark(p, k), RACK[0] - 0.2, D0 + 0.5, RACK[2] + 0.5, 0.35); }
  void smooth; void LIGHTS; void bodySide; void fxShadow; void fxContact; void THREE; void mix; void fxStars;
  return out;
};
const fxQ = (p: Pen) => { const g = p.g; g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 14; g.font = "900 170px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.strokeText("?", 100, 104); g.fillText("?", 100, 104); };
const fxHeart = (p: Pen) => { const pts: [number, number][] = []; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; pts.push([150 + 7.5 * 16 * Math.sin(a) ** 3, 140 - 7.5 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]); } p.poly(pts, "#ff4a6a", 12); };
const fxFlame = (p: Pen, k: number) => {
  const j = 4 * Math.sin(k * 17);
  p.ell(50, 120, 34, 60, "rgba(255,200,90,0.35)", 0);
  p.poly([[50 + j, 40], [70, 110], [62, 150], [38, 150], [30, 110]], "#ffd36a", 6);
  p.poly([[50 + j * 0.6, 80], [60, 120], [50, 146], [40, 120]], "#fff6d0", 0);
};
export { FPS };
