// Video 01: "Cair a ficha". Shots timed to the narrator's words (voice/01/words.json, 62.98 s = 1890 f at 30 fps).
// All functions are pure in the frame number. Ground height D0 keeps build.ts (houses) unchanged.
export const FPS = 30;
export const TOTAL = 1890;
export const D0 = 6.0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const G = D0;

// ---------------- places ----------------
export const OR: V3 = [1.4, G, -6.4];                 // the payphone ("orelhao"): pole + dome, opening toward +z
export const SLOT: V3 = [1.5, G + 1.58, -6.70];       // coin slot on the phone body
export const HERO: V3 = [-0.35, G, -5.0];
export const VENDOR: V3 = [-6.9, G, -5.6];
export const STALL: V3 = [-8.5, G, -6.2];
export const NEIGH: V3 = [5.4, G, -9.5];              // the neighbour who picks up
export const FACE_Y = 1.72;                            // eye height of a full-size character (m)

export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 153, light: "day" },
  { id: 2, a: 153, b: 225, light: "day" },
  { id: 3, a: 225, b: 297, light: "day" },
  { id: 4, a: 297, b: 384, light: "day" },
  { id: 5, a: 384, b: 474, light: "day" },
  { id: 6, a: 474, b: 603, light: "day" },
  { id: 7, a: 603, b: 759, light: "day" },
  { id: 8, a: 759, b: 828, light: "day" },
  { id: 9, a: 828, b: 951, light: "day" },
  { id: 10, a: 951, b: 1044, light: "day" },
  { id: 11, a: 1044, b: 1164, light: "day" },
  { id: 12, a: 1164, b: 1275, light: "day" },
  { id: 13, a: 1275, b: 1419, light: "day" },
  { id: 14, a: 1419, b: 1518, light: "day" },
  { id: 15, a: 1518, b: 1578, light: "day" },
  { id: 16, a: 1578, b: 1695, light: "day" },
  { id: 17, a: 1695, b: 1890, light: "golden" },
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** every shot is a hard cut (no crossfade layers) */
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];
/** white flashes: frame at which a 4-frame flash starts */
export const FLASHES = [951, 1359, 1550];
export const flashAt = (f: number) => {
  for (const s of FLASHES) if (f >= s && f < s + 4) return [1, 0.75, 0.45, 0.2][f - s];
  return 0;
};

// ---------------- events (frames), from words.json ----------------
export const EV = {
  coinFall: 906,        // "a ficha despencava la dentro" starts 30.2 s
  clunk: 951,           // "Clunque!" 31.7 s
  bulb: 1359,           // "de repente tudo faz sentido" 45.3 s
  ahh: 1419,            // "ahh, entendi" 47.3 s
  coinHit: 1551,        // "caiu a ficha" 51.7 s
  finalHit: 1860,       // last words "dentro da cabeca" 62.0 s
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Seg = { f0: number; f1: number; p0: V3; l0: V3; p1: V3; l1: V3; fov0?: number; fov1?: number; roll0?: number; roll1?: number };
const seg = (f0: number, f1: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0 = 40, fov1 = fov0, roll0 = 0, roll1 = roll0): Seg =>
  ({ f0, f1, p0, l0, p1, l1, fov0, fov1, roll0, roll1 });
const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const y = (v: number) => G + v;
const COIN0: V3 = [1.1, y(1.5), -5.7];

const CAMS: Record<number, Seg[]> = {
  1: [seg(0, 153, [1.3, y(1.5), -4.8], COIN0, [3.9, y(1.5), 0.6], [1.4, y(1.35), -6.3], 36, 40, 3, 0)],
  2: [seg(153, 225, [2.6, y(1.45), -3.4], [1.45, y(1.45), -6.7], [1.95, y(1.55), -4.9], [1.5, y(1.58), -6.75], 38, 30)],
  3: [seg(225, 297, [15, y(3.2), 11], [1, y(1.9), -7], [11, y(2.7), 9], [0, y(1.9), -7], 42, 40, -2, 0)],
  4: [seg(297, 384, [-3.4, y(1.5), -0.2], [0.2, y(1.35), -5.2], [-2.7, y(1.45), -1.7], [0.3, y(1.35), -5.3], 38, 36)],
  5: [seg(384, 474, [-4.2, y(1.55), -1.2], [-7.7, y(1.5), -5.9], [-5.4, y(1.55), -2.4], [-7.3, y(1.5), -5.9], 40, 36, 2, 0)],
  6: [seg(474, 603, [1.95, y(1.5), -3.9], [1.4, y(1.5), -6.7], [1.6, y(1.52), -5.0], [1.5, y(1.55), -6.75], 36, 28)],
  7: [
    seg(603, 690, [-0.1, y(FACE_Y), -3.2], [-0.35, y(FACE_Y), -5.0], [-0.2, y(FACE_Y), -3.9], [-0.35, y(FACE_Y), -5.0], 36, 34, -3, -4),
    seg(690, 759, [1.75, y(1.6), -5.4], [1.5, y(1.58), -6.73], [1.6, y(1.6), -5.95], [1.5, y(1.58), -6.73], 28, 26),
  ],
  8: [seg(759, 828, [-2.4, y(1.6), -1.2], [0.5, y(1.5), -5.6], [-1.9, y(1.5), -2.3], [0.5, y(1.5), -5.6], 38, 36)],
  9: [
    seg(828, 866, [3.4, y(1.8), -2.2], [1.6, y(1.7), -6.4], [6.9, y(1.75), -3.6], [5.5, y(1.7), -9.5], 38, 36),
    seg(866, 900, [6.9, y(1.75), -3.6], [5.5, y(1.7), -9.5], [6.4, y(1.75), -4.9], [5.5, y(1.75), -9.5], 36, 32),
    seg(900, 951, [1.75, y(1.78), -5.45], [1.5, y(1.7), -6.73], [1.65, y(1.74), -5.9], [1.5, y(1.55), -6.73], 28, 26),
  ],
  10: [seg(951, 1044, [-0.9, y(1.6), -2.4], [0.5, y(1.6), -5.7], [-0.6, y(1.6), -3.2], [0.5, y(1.6), -5.7], 40, 38, 3, 0)],
  11: [seg(1044, 1164, [3.0, y(2.0), 5.6], [3.2, y(1.9), -7], [3.3, y(2.0), 3.6], [3.2, y(1.9), -7], 40, 38)],
  12: [
    seg(1164, 1200, [-5.8, y(1.7), -2.2], [-6.2, y(1.7), -5.4], [-5.9, y(1.7), -2.8], [-6.2, y(1.7), -5.4], 36, 34),
    seg(1200, 1237, [-2.7, y(1.7), -2.3], [-3.2, y(1.7), -5.4], [-2.9, y(1.7), -2.9], [-3.2, y(1.7), -5.4], 36, 34, 3, 3),
    seg(1237, 1275, [3.2, y(1.7), -2.3], [2.7, y(1.7), -5.4], [3.0, y(1.7), -2.9], [2.7, y(1.7), -5.4], 36, 34, -3, -3),
  ],
  13: [seg(1275, 1419, [-2.2, y(1.8), -1.4], [-0.35, y(1.9), -5.0], [-1.5, y(2.2), -2.2], [-0.35, y(2.5), -5.0], 40, 38, 0, -4)],
  14: [seg(1419, 1518, [-0.3, y(FACE_Y), -3.4], [-0.35, y(FACE_Y), -5.0], [-0.3, y(FACE_Y), -4.1], [-0.35, y(FACE_Y), -5.0], 34, 32, 4, 5)],
  15: [seg(1518, 1578, [-0.7, y(1.9), 1.6], [-0.35, y(3.4), -5.0], [-0.55, y(1.9), 0.2], [-0.35, y(2.4), -5.0], 40, 38)],
  16: [seg(1578, 1695, [-2.5, y(1.9), 0.4], [-3.0, y(2.3), -5.0], [-2.8, y(1.9), -0.6], [-3.0, y(2.3), -5.0], 40, 38, 0, 3)],
  17: [
    seg(1695, 1779, [2.2, y(1.2), -3.6], [1.4, y(1.4), -6.6], [2.5, y(1.7), -2.8], [1.4, y(1.5), -6.6], 38, 36),
    seg(1779, 1890, [2.5, y(1.7), -2.8], [1.4, y(1.5), -6.6], [2.6, y(2.6), 3.4], [0.2, y(2.7), -5.4], 36, 40),
  ],
};
export const camAt = (id: number, f: number): Cam => {
  const L = CAMS[id];
  let s = L[0];
  for (const c of L) if (f >= c.f0) s = c;
  const k = glide((f - s.f0) / (s.f1 - s.f0));
  return {
    pos: mix3(s.p0, s.p1, k), look: mix3(s.l0, s.l1, k),
    fov: (s.fov0 ?? 40) + ((s.fov1 ?? s.fov0 ?? 40) - (s.fov0 ?? 40)) * k, roll: ((s.roll0 ?? 0) + ((s.roll1 ?? 0) - (s.roll0 ?? 0)) * k) * (Math.PI / 180),
  };
};

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 15, focus: COIN0 }, { f: 70, dur: 60, cInf: 0 },
  { f: 153, cInf: 8, focus: SLOT }, { f: 225, cInf: 0 },
  { f: 297, cInf: 9, focus: [-0.35, y(FACE_Y), -5.0] }, { f: 384, cInf: 9, focus: [-6.9, y(1.7), -5.6] },
  { f: 474, cInf: 12, focus: SLOT }, { f: 603, cInf: 14, focus: [-0.35, y(FACE_Y), -5.0] }, { f: 690, cInf: 14, focus: SLOT },
  { f: 759, cInf: 8, focus: [-0.35, y(FACE_Y), -5.0] }, { f: 828, cInf: 8, focus: [NEIGH[0], y(1.7), NEIGH[2]] },
  { f: 900, cInf: 14, focus: SLOT }, { f: 951, cInf: 9, focus: [-0.35, y(FACE_Y), -5.0] }, { f: 1044, cInf: 0 },
  { f: 1164, cInf: 10, focus: [-6.2, y(1.7), -5.4] }, { f: 1200, cInf: 10, focus: [-3.2, y(1.7), -5.4] }, { f: 1237, cInf: 10, focus: [2.7, y(1.7), -5.4] },
  { f: 1275, cInf: 8, focus: [-0.35, y(FACE_Y), -5.0] }, { f: 1419, cInf: 14, focus: [-0.35, y(FACE_Y), -5.0] },
  { f: 1518, cInf: 6, focus: [-0.35, y(1.8), -5.0] }, { f: 1578, cInf: 8, focus: [-3.0, y(1.8), -5.0] },
  { f: 1695, cInf: 10, focus: [1.4, y(1.4), -6.6] }, { f: 1779, dur: 40, cInf: 0 },
];
export const dofAt = (f: number): { cInf: number; focus?: V3 } => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export { COIN0 };
