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
import { FPS, D0, V3, clamp01, smooth, easeOut, SHOTS, EV, ALTAR, BENCH, CARVER, CANDLE_W, MINER, OFFICIAL, PILE, FISCAL, GUARD, SAINTLY, SAINT_H, andorX, ROAD_Z } from "./story";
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


// ---------------- cast of "Santo do pau oco" ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };
const MINER_O: Outfit = { jacket: "#c9a46a", pants: "#6b5a44", boots: "#4a3426", skin: SKINS[3], hat: "hair", hair: "#2a201a", moustache: "#2a201a" };
const OFFICIAL_O: Outfit = { jacket: "#2f4f8f", pants: "#e8dcc0", boots: "#2a2230", skin: SKINS[1], hat: "tophat", buttons: "#e8b84a", sash: "#c8323a" };
const CARVER_O: Outfit = { jacket: "#8c5a3a", pants: "#3b3f52", boots: "#4a3426", skin: SKINS[2], hat: "cap", cap: "#5a3b2a", moustache: "#4a3426" };
const FISCAL_O: Outfit = { jacket: "#3a3a5a", pants: "#e8dcc0", boots: "#2a2230", skin: SKINS[0], hat: "tophat", buttons: "#e8b84a", moustache: "#4a3426" };
const GUARD_O: Outfit = { jacket: "#2f4f8f", pants: "#e8dcc0", boots: "#2a2230", skin: SKINS[1], hat: "shako", belt: "#f2ead8", buttons: "#e8b84a" };
const SAINTLY_O: Outfit = { jacket: "#e9e2cf", pants: "#3b3f52", boots: "#4a3426", skin: SKINS[1], hat: "hair", hair: "#3a2a20" };
const BEARERS: Outfit[] = [townsfolk(0), { ...townsfolk(2), hat: "hair", hair: "#2a201a" }, townsfolk(4), { ...townsfolk(5), hat: "cap", cap: "#8c3b4a" }];
const OTHERS: Outfit[] = [townsfolk(1), townsfolk(3), PARENT];
const FRONT = { side: false, mirror: false };

// ---------------- effect drawings (Pen, ink outlines) ----------------
const GOLD = "#f7c948", GOLD_D = "#c58a1e", GOLD_L = "#fff3b0";
/** gold token / coin, 256 x 256; k = 0..1 spin phase */
const fxCoin = (p: Pen, k: number) => {
  const w = 46 + 82 * Math.abs(Math.cos(k * Math.PI * 2)), edge = 14 * (1 - Math.abs(Math.cos(k * Math.PI * 2)));
  p.ell(128 + edge, 128, w, 112, GOLD_D, 10);
  p.ell(128, 128, w, 112, GOLD, 10);
  p.ell(128, 128, w * 0.72, 112 * 0.72, "#f2b630", 5);
  p.stroke([[128 - w * 0.2, 74], [128 + w * 0.15, 74]], 9, "#fff6c9");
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
const fxSweat = (p: Pen) => { p.poly([[64, 24], [100, 100], [82, 140], [46, 140], [28, 100]], "#9fdcff", 8); p.stroke([[50, 96], [56, 118]], 6, "#fff"); };

export type SaintState = { paint: number; crack: number; hollow: number; fill: number; lid: number; glow: number };
const SAINT0: SaintState = { paint: 1, crack: 0, hollow: 0, fill: 0, lid: 0, glow: 0 };
/** the wooden saint, 400 x 800 canvas: halo, bean head with closed eyes, hands joined, red tunic + blue mantle with
 *  gold trim on a pedestal. paint 0..1 wipes the colours in from the top over bare carved wood; crack opens a seam
 *  that leaks gold light; hollow opens the chest (dark cavity) that fills with gold dust (fill), a lid slides over it. */
const fxSaint = (p: Pen, s: SaintState) => {
  const W = "#c99561", WD = "#9b6a3e", WL = "#dcae7c";
  const robe: [number, number][] = [[200, 300], [262, 318], [292, 420], [312, 690], [88, 690], [108, 420], [138, 318]];
  const mantleL: [number, number][] = [[138, 318], [176, 330], [160, 520], [134, 690], [88, 690], [108, 420]];
  const mantleR: [number, number][] = [[262, 318], [224, 330], [240, 520], [266, 690], [312, 690], [292, 420]];
  const pedestal: [number, number][] = [[70, 690], [330, 690], [316, 742], [340, 742], [340, 790], [60, 790], [60, 742], [84, 742]];
  const cav: [number, number][] = [[200, 380], [244, 398], [252, 520], [236, 610], [164, 610], [148, 520], [156, 398]];
  const draw = (painted: boolean) => {
    const c = (col: string) => (painted ? col : W);
    // halo
    p.ell(200, 196, 104, 104, painted ? GOLD : WL, 10);
    p.ell(200, 196, 80, 80, painted ? "#f2d27a" : W, 6);
    p.poly(pedestal, painted ? "#7a4a2a" : WD, 10);
    p.stroke([[84, 742], [316, 742]], 6, INK);
    p.poly(robe, c("#b8323a"), 11);
    p.poly(mantleL, c("#2f5fa8"), 10);
    p.poly(mantleR, c("#2f5fa8"), 10);
    if (painted) {
      p.stroke([[176, 330], [160, 520], [134, 690]], 9, GOLD);
      p.stroke([[224, 330], [240, 520], [266, 690]], 9, GOLD);
      for (let i = 0; i < 5; i++) p.dot(200, 440 + i * 48, 7, GOLD);
    } else {
      for (let i = 0; i < 7; i++) { const yy = 360 + i * 46; p.stroke([[120 + (i % 2) * 14, yy], [175, yy + 10], [230, yy - 4], [282 - (i % 3) * 10, yy + 8]], 4, WD); }
    }
    // hands joined at the chest
    p.ell(200, 372, 30, 38, c("#f1cfa8"), 8);
    p.stroke([[200, 338], [200, 404]], 5, INK);
    // head + hair
    p.ell(200, 228, 62, 70, c("#f1cfa8"), 10);
    p.poly([[140, 214], [150, 170], [200, 152], [250, 170], [260, 214], [240, 196], [200, 188], [160, 196]], c("#5a3b2a"), 9);
    p.arc(178, 236, 12, 8, 20, 160, 6);
    p.arc(222, 236, 12, 8, 20, 160, 6);
    p.arc(200, 262, 14, 7, 20, 160, 6);
  };
  draw(false);
  if (s.paint > 0) {
    const yc = 140 + 660 * clamp01(s.paint);
    p.clip([[0, 0], [400, 0], [400, yc], [0, yc]], () => draw(true));
  }
  if (s.hollow > 0) {
    p.poly(cav, "#3a2416", 9);
    if (s.fill > 0) {
      const top = 610 - 230 * clamp01(s.fill);
      p.clip(cav, () => {
        p.poly([[140, 640], [260, 640], [260, top], [230, top - 14], [200, top - 4], [170, top - 16], [140, top]], GOLD, 0);
        for (let i = 0; i < 16; i++) p.dot(150 + ((i * 37) % 100), top + 20 + ((i * 53) % 200), 6, i % 2 ? GOLD_L : GOLD_D);
      });
    }
    if (s.lid > 0) {
      const k = clamp01(s.lid), dx = 140 * (1 - k);
      p.poly(cav.map(([x, yy]) => [x + dx, yy] as [number, number]), W, 9);
      p.stroke([[160 + dx, 470], [240 + dx, 466]], 4, WD);
    }
  }
  if (s.crack > 0) {
    const k = clamp01(s.crack), pts: [number, number][] = [[206, 410], [192, 446], [210, 484], [190, 524], [208, 566], [196, 604]];
    const n = Math.max(2, Math.ceil(pts.length * k)), seam = pts.slice(0, n);
    p.stroke(seam, 22, GOLD);
    p.stroke(seam, 9, GOLD_L);
    p.stroke(seam, 3, INK);
  }
  if (s.glow > 0) {
    p.g.save(); p.g.globalAlpha = clamp01(s.glow) * 0.55;
    p.poly(cav, GOLD_L, 0);
    p.g.restore();
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + s.glow * 3, x = 200 + 120 * Math.cos(a), yy = 470 + 150 * Math.sin(a); sparkle(p, x, yy, 18 + 8 * (i % 2)); }
  }
};
const sparkle = (p: Pen, x: number, yy: number, r: number) =>
  p.poly([[x, yy - r], [x + r * 0.25, yy - r * 0.25], [x + r, yy], [x + r * 0.25, yy + r * 0.25], [x, yy + r], [x - r * 0.25, yy + r * 0.25], [x - r, yy], [x - r * 0.25, yy - r * 0.25]], GOLD_L, 4);
/** falling gold dust, 200 x 600; k = scroll phase */
const fxDust = (p: Pen, k: number) => {
  for (let i = 0; i < 26; i++) {
    const yy = ((i * 97 + k * 600) % 600), x = 100 + 26 * Math.sin(i * 2.3) * (yy / 600) + 6 * Math.sin(i);
    p.dot(x, yy, 6 + (i % 3) * 2, i % 3 ? GOLD : GOLD_L);
  }
};
/** gold heap, 400 x 240; parts = 1 (one heap) .. 5 (split in five), take = 0..1 the fifth heap lifts away */
const fxPile = (p: Pen, parts: number, take = 0) => {
  if (parts <= 1) {
    p.poly([[20, 220], [70, 150], [140, 90], [200, 60], [260, 90], [330, 150], [380, 220]], GOLD, 10);
    for (let i = 0; i < 18; i++) p.dot(70 + ((i * 61) % 260), 120 + ((i * 37) % 90), 7, i % 2 ? GOLD_L : GOLD_D);
    return;
  }
  for (let i = 0; i < 5; i++) {
    const cx = 44 + i * 78, lift = i === 4 ? 160 * take : 0;
    p.poly([[cx - 36, 222 - lift], [cx - 18, 186 - lift], [cx, 168 - lift], [cx + 18, 186 - lift], [cx + 36, 222 - lift]], i === 4 ? "#ffd75a" : GOLD, 8);
    p.dot(cx - 6, 196 - lift, 5, GOLD_L);
  }
};
/** gold pan (bateia) held in front, 300 x 160 */
const fxPan = (p: Pen, k: number) => {
  p.ell(150, 90, 140, 50, "#6b4a2a", 9);
  p.ell(150, 84, 112, 34, "#4a3020", 6);
  for (let i = 0; i < 9; i++) p.dot(110 + ((i * 29) % 80), 78 + ((i * 13) % 16), 6, i % 2 ? GOLD : GOLD_L);
  sparkle(p, 120 + 60 * Math.sin(k * 6), 64, 14);
};
/** balance scale, 300 x 300; tilt -1..1 */
const fxScale = (p: Pen, tilt: number) => {
  const a = tilt * 0.25, cx = 150, cy = 70, l = 110;
  const L: [number, number] = [cx - l * Math.cos(a), cy - l * Math.sin(a)], R: [number, number] = [cx + l * Math.cos(a), cy + l * Math.sin(a)];
  p.stroke([[cx, 280], [cx, cy]], 14, INK); p.stroke([[cx, 280], [cx, cy]], 7, GOLD_D);
  p.poly([[cx - 50, 290], [cx + 50, 290], [cx + 30, 270], [cx - 30, 270]], GOLD_D, 7);
  p.stroke([L, R], 10, INK); p.stroke([L, R], 5, GOLD);
  for (const [x, yy] of [L, R]) {
    p.stroke([[x, yy], [x - 34, yy + 70]], 4, INK); p.stroke([[x, yy], [x + 34, yy + 70]], 4, INK);
    p.ell(x, yy + 74, 44, 14, GOLD, 6);
  }
  p.dot(L[0], L[1] + 64, 10, GOLD_L);
};
/** royal crown, 200 x 150 */
const fxCrown = (p: Pen) => {
  p.poly([[20, 130], [30, 40], [70, 90], [100, 20], [130, 90], [170, 40], [180, 130]], GOLD, 9);
  p.stroke([[24, 112], [176, 112]], 8, GOLD_D);
  for (const x of [30, 100, 170]) p.dot(x, x === 100 ? 22 : 42, 11, "#c8323a");
};
/** money sack, 200 x 220 */
const fxBag = (p: Pen) => {
  p.poly([[60, 70], [140, 70], [176, 150], [160, 206], [40, 206], [24, 150]], "#b08a5a", 9);
  p.poly([[70, 72], [130, 72], [120, 40], [80, 40]], "#9b7448", 8);
  p.stroke([[66, 76], [134, 76]], 8, "#5a3b2a");
  p.dot(100, 150, 22, GOLD); p.stroke([[100, 132], [100, 168]], 6, GOLD_D);
};
/** halo ring above a head, 300 x 120 */
const fxHalo = (p: Pen) => { p.ell(150, 60, 128, 38, null, 22); p.g.save(); p.ell(150, 60, 128, 38, null, 0); p.g.restore(); p.arc(150, 60, 128, 38, 0, 360, 12, GOLD_L); };
/** "toc toc": knuckle tap lines + hollow echo rings, 300 x 300; k = 0..1 */
const fxKnock = (p: Pen, k: number) => {
  for (let i = 0; i < 3; i++) {
    const u = (k + i / 3) % 1, r = 30 + 110 * u;
    p.arc(150, 150, r, r * 0.8, -40, 40, 10 * (1 - u) + 3, INK);
    p.arc(150, 150, r, r * 0.8, 140, 220, 10 * (1 - u) + 3, INK);
  }
  for (const [a, b] of [[[60, 60], [90, 90]], [[240, 60], [210, 90]], [[150, 30], [150, 70]]] as [[number, number], [number, number]][]) p.stroke([a, b], 9, INK);
};
/** what is inside: a dark oval window packed with coins, 300 x 420 */
const fxXray = (p: Pen, k: number) => {
  const oval: [number, number][] = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; oval.push([150 + 120 * Math.cos(a), 210 + 180 * Math.sin(a)]); }
  p.poly(oval, "#2a1e3a", 10);
  p.clip(oval, () => {
    for (let i = 0; i < 30; i++) {
      const x = 50 + ((i * 47) % 200), yy = 60 + ((i * 71) % 320) - 10 * Math.sin(k * 6 + i);
      p.ell(x, yy, 26, 22, i % 3 ? GOLD : GOLD_L, 5);
      p.stroke([[x - 8, yy], [x + 8, yy]], 4, GOLD_D);
    }
  });
};
/** paint brush, 120 x 400 */
const fxBrush = (p: Pen) => {
  p.poly([[52, 40], [68, 40], [70, 260], [50, 260]], "#a8653a", 7);
  p.poly([[46, 260], [74, 260], [76, 300], [44, 300]], "#b8bcc8", 7);
  p.poly([[44, 300], [76, 300], [70, 370], [60, 390], [50, 370]], "#b8323a", 7);
};
/** candle flame (soft), 100 x 200 */
const fxFlame = (p: Pen, k: number) => {
  const j = 4 * Math.sin(k * 17);
  p.ell(50, 120, 34, 60, "rgba(255,200,90,0.35)", 0);
  p.poly([[50 + j, 40], [70, 110], [62, 150], [38, 150], [30, 110]], "#ffd36a", 6);
  p.poly([[50 + j * 0.6, 80], [60, 120], [50, 146], [40, 120]], "#fff6d0", 0);
};

const q2 = (v: number, n = 30) => Math.round(v * n) / n;
const SHOT_OF = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
const ptAt = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** the statue's state for shot id at frame f */
export const saintAt = (id: number, f: number): SaintState => {
  if (id === 1) return { ...SAINT0, crack: clamp01((f - EV.crack) / 20) * 0.35 };
  if (id === 2) return { ...SAINT0, crack: 0.35 + 0.65 * clamp01((f - 160) / 40), glow: f >= EV.glow ? 0.5 + 0.5 * Math.sin((f - EV.glow) / 6) : 0 };
  if (id === 9) return { ...SAINT0, paint: 0 };
  if (id === 10) return { ...SAINT0, paint: 0, hollow: 1, fill: clamp01((f - EV.scoop + 10) / 30) };
  if (id === 11) return { ...SAINT0, paint: clamp01((f - EV.paint) / 50), hollow: f < EV.paint + 4 ? 1 : 0, fill: 1, lid: clamp01((f - EV.lid) / 18) };
  if (id === 14) return { ...SAINT0, glow: f >= EV.pass ? 0.6 + 0.4 * Math.sin((f - EV.pass) / 5) : 0 };
  return SAINT0;
};
const skey = (s: SaintState) => `saint|${q2(s.paint, 40)}|${q2(s.crack, 40)}|${s.hollow}|${q2(s.fill, 30)}|${q2(s.lid, 30)}|${q2(s.glow, 12)}`;

const exprOf = (who: string, f: number): Expr => {
  switch (who) {
    case "miner": return f < 420 ? "grin" : f < 525 ? "stern" : f < EV.hide ? "nervous" : "lick";
    case "official": return f < EV.vinte ? "smile_closed" : "grin";
    case "carver": return f < EV.bulb ? "dazed" : f < 720 ? "laugh" : "grin";
    case "fiscal": return f < EV.cross ? "nervous" : f < EV.pass ? "relief" : "smile_closed";
    case "guard": return f < EV.reach ? "stern" : f < EV.pull ? "nervous" : "shock";
    case "saintly": return f < EV.knock ? "smile_closed" : f < 1695 ? "nervous" : f < EV.inside ? "relief" : f < 1860 ? "grin" : f < 1920 ? "smile_closed" : "lick";
    default: return "neutral";
  }
};

/** everything with a face, a statue or a coin in shot `id` at frame f */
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
  const walker = (i: number, o: Outfit, okey: string, x: number, z: number, dx: number, expr: Expr, phase: number) => {
    const who: Who = { i, o, okey };
    const view = viewOf(cam, x, z, dx, 0);
    const fo: FrontOpts = { mode: "march", phase, expr, blink: lidAt(t, i), look: 0 };
    const so: SideOpts = { mode: "march", phase, expr, blink: lidAt(t, i), stride: 0.55 * view.fs };
    out.places.push(person(cam, who, x, D0, z, view, fo, so));
    blob(out, x, D0, z);
  };
  const fx = (key: string, cw: number, ch: number, draw: (p: Pen) => void, x: number, yy: number, z: number, w: number, h = w, rot = 0, soft = false) =>
    out.fx.push({ key, cw, ch, draw, x, y: yy, z, w, h, rot, soft });
  const saint = (st: SaintState, base: V3, h = SAINT_H, dz = 0) => {
    const k = skey(st);
    fx(k, 400, 800, (p) => fxSaint(p, st), base[0], base[1] + h / 2, base[2] + dz, h / 2, h);
  };
  const coin = (pos: V3, size: number, spin: number) => {
    const k = q2(spin % 1, 24);
    fx(`coin${k}`, 256, 256, (p) => fxCoin(p, k), pos[0], pos[1], pos[2], size, size);
  };

  // --- altar (shots 1-2) ---
  if (id <= 2) {
    const st = saintAt(id, f);
    saint(st, ALTAR);
    for (const cx of [ALTAR[0] - 0.62, ALTAR[0] + 0.62]) fx(`flame${q2(t, 6)}`, 100, 200, (p) => fxFlame(p, q2(t, 6)), cx, ALTAR[1] + 0.5, ALTAR[2] + 0.1, 0.07, 0.14, 0, true);
    if (id === 2 && f >= EV.dust) {
      const k = q2(((f - EV.dust) / 24) % 1, 24);
      fx(`dust${k}`, 200, 600, (p) => fxDust(p, k), ALTAR[0] + 0.01, ALTAR[1] + 0.12, ALTAR[2] + 0.05, 0.1, 0.3);
      fx("pileS", 400, 240, (p) => fxPile(p, 1), ALTAR[0] + 0.01, ALTAR[1] - 0.02 + 0.04 * clamp01((f - EV.dust) / 40), ALTAR[2] + 0.12, 0.18 * (0.4 + 0.6 * clamp01((f - EV.dust) / 50)), 0.11 * (0.4 + 0.6 * clamp01((f - EV.dust) / 50)));
    }
    if (id === 2 && f >= EV.glow && f < EV.glow + 10) {
      const u = (f - EV.glow) / 10;
      fx(`burst${q2(u, 30)}`, 500, 500, (p) => fxBurst(p, q2(u, 30), GOLD_L, 12, 40, 230), ALTAR[0], ALTAR[1] + 0.45, ALTAR[2] + 0.1, 0.8, 0.8);
    }
  }

  // --- riverside (shots 4-7) ---
  if (id >= 4 && id <= 7) {
    const hiding = id === 7 && f >= EV.hide;
    add(1, MINER_O, "miner", MINER[0], MINER[2], exprOf("miner", f), id === 4 ? { look: q2(0.3 * Math.sin(t * 2), 20) } : hiding ? { headTilt: -0.08 } : {});
    if (id === 4) {
      fx(`pan${q2(t, 6)}`, 300, 160, (p) => fxPan(p, q2(t, 6)), MINER[0], D0 + 1.05 + 0.03 * Math.sin(t * 5), MINER[2] + 0.25, 0.62, 0.33);
      for (let n = 0; n < 5; n++) { const ph = ((t * 0.9 + n * 0.37) % 1), x = MINER[0] - 2.5 + n * 1.3; if (ph < 0.5) fx(`sp${q2(ph, 10)}`, 200, 200, (p) => sparkle(p, 100, 100, 70 * Math.sin(ph * Math.PI * 2)), x, D0 - 0.1, 4 + (n % 3), 0.35); }
    }
    if (id >= 5 && id <= 6) {
      add(2, OFFICIAL_O, "official", OFFICIAL[0], OFFICIAL[2], exprOf("official", f), id === 6 && f > EV.vinte + 10 ? { wave: q2(Math.sin(t * 3), 10) } : {});
      fx("crown", 200, 150, fxCrown, OFFICIAL[0], D0 + 2.62 + 0.03 * Math.sin(t * 4), OFFICIAL[2], 0.36, 0.27);
      fx(`scale${q2(Math.sin(t * 2), 10)}`, 300, 300, (p) => fxScale(p, q2(Math.sin(t * 2), 10)), OFFICIAL[0] + 0.55, D0 + 1.1, OFFICIAL[2] + 0.2, 0.55);
    }
    if (id >= 5 && id <= 6) {
      const parts = id === 6 && f >= EV.vinte ? 5 : 1, take = id === 6 ? clamp01((f - EV.vinte - 12) / 20) : 0;
      fx(`pile${parts}|${q2(take, 20)}`, 400, 240, (p) => fxPile(p, parts, q2(take, 20)), PILE[0], D0 + 0.3, PILE[2], 1.0, 0.6);
    }
    if (id === 7) {
      const u = clamp01((f - EV.hide) / 12);
      fx("bag", 200, 220, fxBag, MINER[0] + 0.18 + 0.2 * u, D0 + 1.0 - 0.1 * u, MINER[2] - 0.06 - 0.1 * u, 0.36, 0.4);
      if (f > EV.hide + 20) for (let n = 0; n < 2; n++) {
        const w = ((t * 1.3 + n * 0.5) % 1);
        fx("sweat", 128, 160, fxSweat, MINER[0] + (n ? 0.34 : -0.36), D0 + 2.05 - 0.3 * w, MINER[2] + 0.05, 0.11, 0.14);
      }
    }
  }
  if (id === 3) { // tiny townsfolk in the square
    [[-4, 2], [3, -4], [6, 4], [-7, -8]].forEach(([x, z], n) => add(40 + n, OTHERS[n % 3], `sq${n}`, x, z, "smile_closed"));
  }

  // --- workshop (shots 8-11) ---
  if (id >= 8 && id <= 11) {
    const hammer = id === 8 ? f >= 720 : id === 9 || (id === 10 && f < EV.scoop);
    add(3, CARVER_O, "carver", CARVER[0], CARVER[2], exprOf("carver", f), hammer ? { prop: ["hammer", q2((t * 3) % 1, 8)] } : id === 11 ? { wave: q2(Math.sin(t * 6), 10) } : {});
    saint(saintAt(id, f), BENCH, SAINT_H * 0.82);
    fx(`flame${q2(t, 6)}`, 100, 200, (p) => fxFlame(p, q2(t, 6)), CANDLE_W[0], CANDLE_W[1] + 0.36, CANDLE_W[2], 0.07, 0.14, 0, true);
    if (id === 8 && f >= EV.bulb - 4) fx(`bulb${q2(t, 8)}`, 300, 300, (p) => fxBulb(p, q2(t, 8)), CARVER[0], D0 + 2.65, CARVER[2], 0.7);
    if (id === 10 && f >= EV.scoop - 12) {
      const k = q2(((f - EV.scoop) / 20) % 1, 20);
      fx(`dust${k}`, 200, 600, (p) => fxDust(p, k), BENCH[0], BENCH[1] + 0.82 * 0.62, BENCH[2] + 0.06, 0.08, 0.26);
      fx("bagW", 200, 220, fxBag, BENCH[0] + 0.02, BENCH[1] + 0.82 * 0.9, BENCH[2] + 0.08, 0.22, 0.24, 2.6);
    }
    if (id === 11 && f >= EV.paint) {
      const u = clamp01((f - EV.paint) / 50), bx = BENCH[0] + 0.12 * Math.sin(t * 9), by = BENCH[1] + 0.82 * (0.85 - 0.75 * u);
      fx("brush", 120, 400, fxBrush, bx + 0.16, by + 0.12, BENCH[2] + 0.1, 0.07, 0.24, -0.6);
    }
  }

  // --- procession + checkpoint (shots 12-15) ---
  const andor = (n: number, x: number, z: number, st: SaintState, walking: boolean) => {
    const ph = walking ? t * 1.6 : 0;
    [[-0.85, -0.65], [0.85, -0.65], [-0.85, 0.65], [0.85, 0.65]].forEach(([dx, dz], k) =>
      walker(60 + n * 4 + k, BEARERS[(k + n) % 4], `bear${(k + n) % 4}`, x + dx, z + dz, walking ? -1 : 0.001, k % 2 ? "stern" : "smile_closed", ph + k * 0.25));
    saint(st, [x, D0 + 1.62, z], 1.0);
  };
  if (id === 12) andor(0, andorX(12, f), ROAD_Z, SAINT0, true);
  if (id === 13 || id === 14) {
    add(4, FISCAL_O, "fiscal", FISCAL[0], FISCAL[2], exprOf("fiscal", f), id === 14 && f >= EV.cross ? { wave: q2(Math.sin((f - EV.cross) / 4), 10) } : {});
    const reach = id === 13 && f >= EV.reach && f < EV.pull ? q2(Math.sin(t * 2), 10) : undefined;
    add(5, GUARD_O, "guard", GUARD[0], GUARD[2], exprOf("guard", f), reach !== undefined ? { wave: reach } : {});
    if (id === 13 && f >= EV.pull) for (let n = 0; n < 2; n++) {
      const w = ((t * 1.4 + n * 0.5) % 1);
      fx("sweat", 128, 160, fxSweat, GUARD[0] + (n ? 0.34 : -0.36), D0 + 2.05 - 0.3 * w, GUARD[2] + 0.05, 0.11, 0.14);
    }
    const x = andorX(id, f), walking = id === 14 && f >= EV.pass;
    andor(0, x, ROAD_Z, saintAt(id, f), walking);
  }
  if (id === 15) [0, 1, 2].forEach((n) => andor(n, -56 - n * 9 - 0.034 * (f - 1360), ROAD_Z + (n % 2) * 0.6, SAINT0, true));
  if (id === 16) {
    add(6, OTHERS[0], "gossipA", -3.1, -8, f % 50 < 25 ? "grin" : "smile", { wave: q2(Math.sin(t * 4), 10) });
    add(7, OTHERS[1], "gossipB", -2.0, -8.2, "laugh");
  }

  // --- today's "santo do pau oco" (shots 17-19) ---
  if (id >= 17) {
    const [sx, , sz] = SAINTLY;
    add(8, SAINTLY_O, "saintly", sx, sz, exprOf("saintly", f), id === 17 && f >= EV.knock - 20 && f < EV.knock + 20 ? { wave: q2(Math.sin(t * 14), 10) } : {});
    const halo = id === 17 || (id === 18 && f < EV.inside) || (id === 19 && f < 1920);
    if (halo) fx("halo", 300, 120, fxHalo, sx, D0 + 2.42 + 0.03 * Math.sin(t * 3), sz, 0.6, 0.24);
    if (id === 17) fx("bagS", 200, 220, fxBag, sx + 0.42, D0 + 0.95, sz - 0.12, 0.3, 0.33);
    if (id === 17 && f >= EV.knock - 6) {
      const k = q2(((f - EV.knock) / 18) % 1, 12);
      fx(`knock${k}`, 300, 300, (p) => fxKnock(p, k), sx - 0.05, D0 + 1.0, sz + 0.1, 0.5);
    }
    if (id === 18 && f >= EV.inside) {
      const u = easeOut((f - EV.inside) / 10);
      fx(`xray${q2(t, 6)}`, 300, 420, (p) => fxXray(p, q2(t, 6)), sx, D0 + 0.85, sz + 0.08, 0.4 * u, 0.56 * u);
    }
    if (id === 19) {
      const hx = sx, hz = sz, top = D0 + 2.2;
      if (f >= 1905 && f < EV.coin) { const u = clamp01((f - 1905) / (EV.coin - 1905)); coin([hx, top + 3.2 * (1 - u * u), hz + 0.1], 0.32, t * 1.4); }
      if (f >= EV.coin) {
        const w = (f - EV.coin) / 30;
        fx(`stars${q2(w, 30)}`, 420, 210, (p) => fxStars(p, q2(w, 30)), hx, D0 + 2.15, hz + 0.05, 0.9, 0.45);
        if (f < EV.coin + 8) fx(`burstB${f - EV.coin}`, 500, 500, (p) => fxBurst(p, (f - EV.coin) / 8), hx, D0 + 2.3, hz + 0.1, 1.1, 1.1);
      }
    }
  }
  void smooth; void LIGHTS; void bodySide; void fxShadow; void fxContact; void THREE; void mix; void ptAt; void PARENT; void OFFICIAL;
  return out;
};
export { FPS };
