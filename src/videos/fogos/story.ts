// Video 03: "Como funciona um fogo de artifício?" Shots timed to the cloned narration (voice/03/words.json).
// All functions are pure in the frame number. Ground height D0 keeps build.ts (houses) unchanged.
// Sets reused from video 02 (sets.ts): the town square + church (origin) at NIGHT ("golden" preset = night here),
// with a launch rack at the back of the square, and the workshop (x -200) for the artisan.
import { Burst, COLORS, C3 } from "./fwtypes";
export const FPS = 30;
// ---------------- narration timing (seconds, from words.json) ----------------
export const T = {
  total: 73.0,
  red: 3.4, green: 4.3, blue: 4.8, papelao: 6.3, // hook: "vermelha, verde, azul"
  s2: 5.6,                       // "Mas como uma bola de papelão vira isso?"
  s3: 8.2, morteiro: 9.7,        // "Tudo começa em um tubo, o morteiro"
  s4: 14.0, bomba: 15.0, melao: 18.0,
  s5: 20.1, polvora: 21.1, acende: 22.4, explode: 23.4, canhao: 26.5,
  s6: 26.9, pavio: 28.7, segundos: 33.0, alto: 35.9,
  s7: 37.2, bum: 40.0, estrelas: 43.9,
  s8: 45.6, sr: 49.7, ba: 51.1, cu: 52.6, na: 53.6,
  s9: 56.2, s10: 60.8, coracao: 61.7,
  s11: 62.6, sai: 62.9,
  s12: 64.7, mao: 67.2, tres: 69.9, end: 71.2,
};
const F = (s: number) => Math.round(s * FPS);
export const TOTAL = F(T.total);
export const D0 = 6.0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const G = D0;
const y = (v: number) => G + v;

// ---------------- places ----------------
export const FACE_Y = 1.72;
export const CHURCH_Z = -26;
export const ALTAR: V3 = [300, G + 1.0, -0.9];        // unused set (kept for sets.ts)
export const BENCH: V3 = [-199.6, G + 0.92, -1.0];    // workshop table
export const CARVER: V3 = [-200.9, G, -2.2];
export const CANDLE_W: V3 = [-201.55, G + 0.92, -0.75];
export const KIDP: V3 = [-2.6, G, 9.0];
export const PARENTP: V3 = [-3.7, G, 9.5];
export const PYRO: V3 = [1.6, G, -15.6];
export const RACK: V3 = [3.3, G, -16.8];
export const COMET_X = RACK[0], COMET_Z = RACK[2];
export const BURST0: V3 = [RACK[0], G + 58, RACK[2]];
/** height of the climbing shell: linear from the rack mouth at the shot to BURST0 at "Bum" */
export const cometY = (f: number) => G + 1 + 57 * clamp01((f - EV.explode) / (EV.bum - EV.explode));
export const CROWD_AT: [number, number][] = [[-6.2, 3.6], [-0.6, 8.0], [2.2, 4.4], [4.0, 7.2], [-8.0, 6.2], [5.8, 3.4], [-5.0, 8.4], [1.2, 2.0]];

export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
const cuts = [0, T.s2, T.s3, T.s4, T.s5, T.s6, T.s7, T.s8, T.s9, T.s10, T.s11, T.s12, T.total].map(F);
export const SHOTS: ShotDef[] = cuts.slice(0, -1).map((a, i) => ({ id: i + 1, a, b: cuts[i + 1], light: "golden" as Light }));
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];
export const FLASHES = [F(T.explode), F(T.bum)];
export const flashAt = (f: number) => {
  for (const s of FLASHES) if (f >= s && f < s + 4) return [0.9, 0.6, 0.35, 0.15][f - s];
  return 0;
};

// ---------------- events (frames) ----------------
export const EV: Record<string, number> = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, F(v)]));

// ---------------- fireworks ----------------
export const ELEMS: { ev: string; sym: string; num: number; name: string; col: string; c3: C3; at: V3; dx: number }[] = [
  { ev: "sr", sym: "Sr", num: 38, name: "Estrôncio", col: "#ff4a3a", c3: COLORS.red, at: [-22, G + 30, -46], dx: 0 },
  { ev: "ba", sym: "Ba", num: 56, name: "Bário", col: "#4ade5a", c3: COLORS.green, at: [-7, G + 38, -50], dx: 0 },
  { ev: "cu", sym: "Cu", num: 29, name: "Cobre", col: "#4a6cff", c3: COLORS.blue, at: [8, G + 30, -46], dx: 0 },
  { ev: "na", sym: "Na", num: 11, name: "Sódio", col: "#ffd23a", c3: COLORS.yellow, at: [23, G + 38, -50], dx: 0 },
];
const HOOK: V3[] = [[-14, G + 44, -62], [12, G + 52, -68], [-1, G + 36, -56]];
const MIX: C3[] = [COLORS.red, COLORS.green, COLORS.blue, COLORS.yellow];
const HEART_AT: V3 = [-1, G + 46, -60];
const HEART_CAM: V3 = [-3.2, G + 1.3, 12.0];
const nrm = (a: V3, b: V3): V3 => { const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l]; };
const hsh = (i: number) => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); };
const BURSTS: Burst[] = (() => {
  const L: Burst[] = [];
  // hook: red, green, blue flowers on the three colour words; a background show behind the kid close-up
  L.push({ t0: EV.red, at: HOOK[0], col: COLORS.red, r: 17, n: 170, life: 70 });
  L.push({ t0: EV.green, at: HOOK[1], col: COLORS.green, r: 19, n: 170, life: 70 });
  L.push({ t0: EV.blue, at: HOOK[2], col: COLORS.blue, r: 15, n: 150, life: 70 });
  for (let i = 0; i < 5; i++) L.push({ t0: EV.s2 + 14 + i * 16, at: [-24 + 12 * i, G + 40 + 10 * hsh(i), -64 - 6 * hsh(i + 3)], col: MIX[i % 4], r: 14, n: 120, life: 60 });
  // the launched shell: comet from the rack, bursts on "Bum" in slow motion, multicoloured stars
  L.push({ t0: EV.bum, at: BURST0, col: COLORS.gold, cols: MIX, r: 20, n: 220, life: 110, slow: 1.8, rise: { from: [RACK[0], G + 1.0, RACK[2]], dur: EV.bum - EV.explode, linear: true } });
  // chemistry: one colour per metal
  for (const e of ELEMS) L.push({ t0: EV[e.ev] - 4, at: e.at, col: e.c3, r: 13, n: 150, life: 80 });
  // the heart
  L.push({ t0: EV.sai - 3, at: HEART_AT, col: COLORS.pink, r: 16, n: 70, life: 90, shape: "heart", normal: nrm(HEART_AT, HEART_CAM) });
  // finale: rolling show, last spark fades on "céu"
  for (let i = 0; i < 12; i++) {
    const t0 = EV.s12 + 6 + Math.round((EV.tres - EV.s12 - 30) * (i / 11));
    L.push({ t0, at: [-30 + 60 * hsh(i + 7), G + 38 + 18 * hsh(i + 11), -60 - 14 * hsh(i + 13)], col: MIX[i % 4], cols: i % 3 === 0 ? MIX : undefined, r: 12 + 6 * hsh(i), n: 130, life: 70, shape: i % 5 === 4 ? "willow" : "peony" });
  }
  L.push({ t0: EV.tres - 6, at: [0, G + 50, -64], col: COLORS.gold, r: 24, n: 260, life: Math.max(40, EV.end - EV.tres + 20), shape: "willow" });
  return L;
})();
export const burstsAt = (id: number, f: number): Burst[] => {
  if (id === 9 || id === 10) return [];                       // workshop interior
  if (id === 6) return [{ t0: EV.bum, at: BURST0, col: COLORS.gold, r: 20, rise: { from: [RACK[0], G + 1.0, RACK[2]], dur: EV.bum - EV.explode, linear: true } }];
  return BURSTS.filter((b) => f >= b.t0 - (b.rise?.dur ?? 0) - 1 && f < b.t0 + (b.life ?? 60) * (b.slow ?? 1) + 20);
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Seg = { f0: number; f1: number; p0: V3; l0: V3; p1: V3; l1: V3; fov0?: number; fov1?: number; roll0?: number; roll1?: number };
const seg = (f0: number, f1: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0 = 40, fov1 = fov0, roll0 = 0, roll1 = roll0): Seg =>
  ({ f0, f1, p0, l0, p1, l1, fov0, fov1, roll0, roll1 });
const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const S = (id: number) => SHOTS[id - 1];
const KID_FACE: V3 = [KIDP[0], y(1.05), KIDP[2]];
const PYRO_FACE: V3 = [PYRO[0], y(FACE_Y), PYRO[2]];
const W_BENCH: V3 = [BENCH[0], BENCH[1] + 0.05, BENCH[2]];

const CAMS: Record<number, () => Seg[]> = {
  1: () => [seg(S(1).a, S(1).b, [KIDP[0] + 0.5, y(0.55), KIDP[2] + 4.2], [KIDP[0] - 1, y(10), -40], [KIDP[0] + 0.4, y(0.6), KIDP[2] + 3.4], [KIDP[0] - 1, y(14), -40], 58, 54, -3, 0)],
  2: () => [seg(S(2).a, S(2).b, [KIDP[0] + 0.25, y(1.0), KIDP[2] + 2.3], KID_FACE, [KIDP[0] + 0.15, y(1.0), KIDP[2] + 1.6], KID_FACE, 40, 36)],
  3: () => [seg(S(3).a, S(3).b, [1.0, y(3.0), -7.0], [(RACK[0] + PYRO[0]) / 2, y(0.8), RACK[2]], [2.2, y(1.5), -11.0], [(RACK[0] + PYRO[0]) / 2, y(0.8), RACK[2]], 44, 40, 3, 0)],
  4: () => [seg(S(4).a, S(4).b, [5.2, y(1.6), -10.8], [PYRO[0] + 0.3, y(1.3), PYRO[2]], [5.7, y(1.55), -11.8], [PYRO[0] + 0.3, y(1.3), PYRO[2]], 40, 36)],
  5: () => [seg(S(5).a, S(5).b, [9.6, y(1.8), -10.4], [RACK[0] + 1.1, y(1.3), RACK[2] + 0.6], [9.5, y(1.7), -11.3], [RACK[0] + 1.1, y(1.3), RACK[2] + 0.6], 42, 38)],
  6: () => [seg(S(6).a, S(6).b, [COMET_X + 2.2, cometY(S(6).a) + 1.2, COMET_Z + 12.5], [COMET_X, cometY(S(6).a), COMET_Z + 2], [COMET_X + 2.2, cometY(S(6).b) + 1.2, COMET_Z + 12.5], [COMET_X, cometY(S(6).b), COMET_Z + 2], 40, 40, 2, -2)],
  7: () => [seg(S(7).a, S(7).b, [BURST0[0] - 8, BURST0[1] - 6, BURST0[2] + 44], [BURST0[0], BURST0[1], BURST0[2]], [BURST0[0] - 7, BURST0[1] - 5, BURST0[2] + 52], [BURST0[0], BURST0[1] - 2, BURST0[2]], 44, 56)],
  8: () => [seg(S(8).a, S(8).b, [-3.5, y(1.8), 12.5], [0, y(24), -45], [-3.2, y(2.0), 11.5], [0, y(26), -45], 64, 62)],
  9: () => [seg(S(9).a, S(9).b, [-198.7, y(2.15), 1.4], [BENCH[0] - 0.45, BENCH[1] + 0.35, BENCH[2] - 0.6], [-198.95, y(2.05), 0.85], [BENCH[0] - 0.35, BENCH[1] + 0.25, BENCH[2] - 0.5], 40, 36)],
  10: () => [seg(S(10).a, S(10).b, [-199.3, y(1.7), -0.15], W_BENCH, [-199.45, y(1.62), -0.4], W_BENCH, 32, 28, 0, 2)],
  11: () => [seg(S(11).a, S(11).b, HEART_CAM, HEART_AT, [HEART_CAM[0], HEART_CAM[1], HEART_CAM[2] - 1.2], [HEART_AT[0], HEART_AT[1] - 4, HEART_AT[2]], 52, 48)],
  12: () => [seg(S(12).a, S(12).b, [2.0, y(2.6), 13.0], [-1, y(9), -40], [1.6, y(2.4), 12.3], [-1, y(12), -40], 58, 54, 0, -2)],
};
const camCache = new Map<number, Seg[]>();
export const camAt = (id: number, f: number): Cam => {
  if (id === 6) { // follows the climbing shell exactly (linear), a slow roll
    const u = clamp01((f - S(6).a) / (S(6).b - S(6).a)), cy = cometY(f);
    return { pos: [COMET_X + 2.2, cy + 1.2, COMET_Z + 12.5], look: [COMET_X, cy, COMET_Z + 2], fov: 40, roll: (2 - 4 * u) * (Math.PI / 180) };
  }
  let L = camCache.get(id);
  if (!L) { L = CAMS[id](); camCache.set(id, L); }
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
const DOF = (): Dof[] => [
  { f: 0, cInf: 0 }, { f: S(2).a, cInf: 14, focus: KID_FACE }, { f: S(3).a, cInf: 6, focus: [RACK[0], y(0.6), RACK[2]] },
  { f: S(4).a, cInf: 11, focus: PYRO_FACE }, { f: S(5).a, cInf: 9, focus: [RACK[0] + 1.5, y(1.5), RACK[2] + 1.4] }, { f: S(6).a, cInf: 0 },
  { f: S(9).a, cInf: 13, focus: W_BENCH }, { f: S(11).a, cInf: 0 },
];
let dofL: Dof[] | null = null;
export const dofAt = (f: number): { cInf: number; focus?: V3 } => {
  const D = (dofL ??= DOF());
  let i = 0; while (i + 1 < D.length && f >= D[i + 1].f) i++;
  const d = D[i], p = D[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
