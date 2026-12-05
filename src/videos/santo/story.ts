// Video 02: "Santo do pau oco". Shots timed to the cloned narration (voice/02/words.json, 65.76 s = 1973 f at 30 fps).
// All functions are pure in the frame number. Ground height D0 keeps build.ts (houses) unchanged.
// The world holds five sets far apart: town square + church (origin), dirt road + checkpoint (x -20..-130),
// riverside gold diggings (x ~150), the carver's workshop (x -200) and the altar (x 300).
export const FPS = 30;
export const TOTAL = 1973;
export const D0 = 6.0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const G = D0;
const y = (v: number) => G + v;

// ---------------- places ----------------
export const FACE_Y = 1.72;                          // eye height of a full-size character (m)
export const CHURCH_Z = -26;                         // church facade (faces +z) at the north end of the square
export const ALTAR: V3 = [300, G + 1.0, -0.9];       // base of the saint on the altar (set at x 300)
export const BENCH: V3 = [-199.6, G + 0.92, -1.0];   // base of the saint on the carver's table (set at x -200)
export const CARVER: V3 = [-200.9, G, -2.2];
export const CANDLE_W: V3 = [-201.55, G + 0.92, -0.75];
export const MINER: V3 = [150, G, 0.6];              // gold digger on the river bank (river behind him, +z)
export const OFFICIAL: V3 = [153.3, G, 0.4];         // the Crown's tax man
export const PILE: V3 = [151.75, G, 0.9];            // gold heap on the ground
export const FISCAL: V3 = [-68.6, G, -3.2];          // checkpoint (registro) on the road
export const GUARD: V3 = [-71.7, G, -2.6];
export const SAINTLY: V3 = [2.0, G, -6.0];           // the modern "santo do pau oco" in the square
export const SAINT_H = 1.0;                          // statue card height on the altar / table (m)

export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 150, light: "golden" },     // altar close-up, crack on "perigoso"
  { id: 2, a: 150, b: 265, light: "golden" },   // gold dust pours out of the crack
  { id: 3, a: 265, b: 345, light: "day" },      // Minas Gerais, colonial town
  { id: 4, a: 345, b: 420, light: "day" },      // gold in the rivers
  { id: 5, a: 420, b: 475, light: "day" },      // a fifth belongs to the king
  { id: 6, a: 475, b: 525, light: "day" },      // twenty percent
  { id: 7, a: 525, b: 625, light: "day" },      // nobody wanted to pay
  { id: 8, a: 625, b: 720, light: "golden" },   // workshop: the trick
  { id: 9, a: 720, b: 805, light: "golden" },   // wooden saint
  { id: 10, a: 805, b: 865, light: "golden" },  // hollowed, filled with gold dust
  { id: 11, a: 865, b: 960, light: "golden" },  // closed and painted
  { id: 12, a: 960, b: 1090, light: "day" },    // procession on the road
  { id: 13, a: 1090, b: 1220, light: "day" },   // nobody searches a saint
  { id: 14, a: 1220, b: 1360, light: "day" },   // the tax man crosses himself
  { id: 15, a: 1360, b: 1490, light: "day" },   // the smuggling was huge
  { id: 16, a: 1490, b: 1530, light: "day" },   // and the saying stuck
  { id: 17, a: 1530, b: 1695, light: "day" },   // today's "santo do pau oco"
  { id: 18, a: 1695, b: 1860, light: "day" },   // outside devotion, inside interest
  { id: 19, a: 1860, b: 1973, light: "day" },   // everybody knows one
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];
export const FLASHES = [222, 708];
export const flashAt = (f: number) => {
  for (const s of FLASHES) if (f >= s && f < s + 4) return [1, 0.75, 0.45, 0.2][f - s];
  return 0;
};

// ---------------- events (frames), from words.json ----------------
export const EV = {
  crack: 118,       // "perigoso" 4.0 s
  dust: 196,        // "recheado" 6.6 s
  glow: 222,        // "ouro" 7.4 s
  fifth: 403,       // "um quinto" 13.4 s
  king: 445,        // "rei" 14.9 s
  vinte: 482,       // "Vinte por cento" 16.1 s
  hide: 552,        // "tinha gente" 18.1 s
  bulb: 706,        // "truque" 23.6 s
  scoop: 838,       // "enchiam de ouro" 28.0 s
  lid: 870,         // "fechavam" 29.5 s
  paint: 905,       // "pintavam" 31.1 s
  reach: 1104,      // "revistar" 37.2 s
  pull: 1150,       // "ninguem queria ofender" 38.3 s
  cross: 1262,      // "sinal da cruz" 42.4 s
  pass: 1300,       // "o tesouro passava" 43.6 s
  knock: 1676,      // "pau oco" 56.0 s
  inside: 1776,     // "Por dentro" 59.0 s
  coin: 1941,       // last word "um" 64.7 s
};

// ---------------- procession (andor carried by four bearers) ----------------
/** x of the andor centre on the road (z = 0.4) for shot id at frame f */
export const andorX = (id: number, f: number) => {
  if (id === 12) return -35.5 - 0.034 * (f - 960);
  if (id === 13) return -70 + 0.6 * (1 - smooth((f - 1090) / 40));
  if (id === 14) return f < EV.pass ? -65.5 : -65.5 - 0.07 * (f - EV.pass);
  return -60;
};
export const ROAD_Z = 0.4;

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Seg = { f0: number; f1: number; p0: V3; l0: V3; p1: V3; l1: V3; fov0?: number; fov1?: number; roll0?: number; roll1?: number };
const seg = (f0: number, f1: number, p0: V3, l0: V3, p1: V3, l1: V3, fov0 = 40, fov1 = fov0, roll0 = 0, roll1 = roll0): Seg =>
  ({ f0, f1, p0, l0, p1, l1, fov0, fov1, roll0, roll1 });
const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const SAINT_HEAD_A: V3 = [ALTAR[0], ALTAR[1] + 0.72, ALTAR[2]];
const SAINT_BELLY_A: V3 = [ALTAR[0], ALTAR[1] + 0.42, ALTAR[2]];
const SAINT_W: V3 = [BENCH[0], BENCH[1] + 0.45, BENCH[2]];
const SP_FACE: V3 = [SAINTLY[0], y(1.52), SAINTLY[2]];

const CAMS: Record<number, Seg[]> = {
  1: [seg(0, 150, [300.35, y(1.62), 2.6], SAINT_HEAD_A, [300.15, y(1.58), 1.45], [300, y(1.55), -0.9], 36, 31, -3, 0)],
  2: [seg(150, 265, [300.35, y(1.52), 1.25], SAINT_BELLY_A, [300.2, y(1.48), 0.75], SAINT_BELLY_A, 30, 28)],
  3: [seg(265, 345, [34, y(24), 46], [0, y(7), -24], [26, y(17), 36], [0, y(7), -26], 44, 40, -2, 0)],
  4: [seg(345, 420, [148.4, y(1.45), -4.6], [150, y(1.45), 0.6], [149.1, y(1.45), -3.3], [150, y(1.45), 0.8], 38, 34)],
  5: [seg(420, 475, [154.7, y(1.65), -5.6], [152.5, y(1.45), 0.4], [154.3, y(1.62), -4.8], [152.5, y(1.45), 0.4], 40, 38)],
  6: [seg(475, 525, [151.7, y(1.9), -2.7], [151.75, y(0.3), 0.9], [151.75, y(1.8), -2.2], [151.75, y(0.3), 0.9], 30, 27, 2, 0)],
  7: [seg(525, 625, [149.3, y(1.6), -3.2], [150.1, y(1.45), 0.6], [149.6, y(1.62), -2.45], [150.1, y(1.5), 0.6], 34, 30)],
  8: [seg(625, 720, [-197.9, y(1.75), 2.7], [-200.4, y(1.45), -1.6], [-198.5, y(1.72), 1.7], [-200.3, y(1.45), -1.6], 42, 38)],
  9: [seg(720, 805, [-199.25, y(1.4), 1.0], SAINT_W, [-199.45, y(1.38), 0.4], SAINT_W, 34, 30, 3, 0)],
  10: [seg(805, 865, [-199.5, y(1.55), 0.55], [BENCH[0], BENCH[1] + 0.35, BENCH[2]], [-199.55, y(1.5), 0.25], [BENCH[0], BENCH[1] + 0.35, BENCH[2]], 30, 28)],
  11: [seg(865, 960, [-199.05, y(1.42), 0.75], SAINT_W, [-199.4, y(1.4), 0.32], SAINT_W, 32, 29, -2, 0)],
  12: [seg(960, 1090, [-31.5, y(2.3), 10.5], [-37, y(1.5), 0], [-36.5, y(2.0), 9.0], [-40.2, y(1.5), 0], 42, 38)],
  13: [seg(1090, 1220, [-66.2, y(1.75), 6.2], [-70.2, y(1.55), -1.0], [-66.9, y(1.75), 5.0], [-70.4, y(1.6), -1.0], 40, 36)],
  14: [seg(1220, 1360, [-66.0, y(1.85), 7.2], [FISCAL[0], y(1.6), FISCAL[2]], [-66.5, y(1.82), 6.1], [FISCAL[0], y(1.62), FISCAL[2]], 30, 28)],
  15: [seg(1360, 1490, [-56, y(6.5), 17], [-66, y(1.4), 0], [-60, y(5.8), 15.5], [-69, y(1.4), 0], 40, 38, 0, -2)],
  16: [seg(1490, 1530, [-1.6, y(1.6), -3.0], [-2.6, y(1.45), -8], [-1.8, y(1.6), -3.6], [-2.6, y(1.45), -8], 38, 36)],
  17: [seg(1530, 1695, [2.7, y(1.75), -2.2], SP_FACE, [2.25, y(1.75), -3.5], SP_FACE, 38, 32)],
  18: [
    seg(1695, 1776, [2.4, y(1.6), -2.9], [2.0, y(1.45), -6], [2.25, y(1.6), -3.3], [2.0, y(1.45), -6], 36, 34),
    seg(1776, 1860, [2.25, y(1.4), -3.4], [2.0, y(1.2), -6], [2.15, y(1.35), -3.9], [2.0, y(1.2), -6], 34, 32, 0, 3),
  ],
  19: [seg(1860, 1973, [2.12, y(1.74), -3.0], SP_FACE, [2.05, y(1.76), -3.95], [2.0, y(1.6), -6], 32, 31)],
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
  { f: 0, cInf: 15, focus: SAINT_HEAD_A }, { f: 150, cInf: 15, focus: SAINT_BELLY_A }, { f: 265, cInf: 0 },
  { f: 345, cInf: 10, focus: [MINER[0], y(FACE_Y), MINER[2]] }, { f: 420, cInf: 9, focus: [OFFICIAL[0], y(FACE_Y), OFFICIAL[2]] },
  { f: 475, cInf: 12, focus: [PILE[0], y(0.3), PILE[2]] }, { f: 525, cInf: 12, focus: [MINER[0], y(FACE_Y), MINER[2]] },
  { f: 625, cInf: 9, focus: [CARVER[0], y(FACE_Y), CARVER[2]] }, { f: 720, cInf: 14, focus: SAINT_W }, { f: 960, cInf: 6, focus: [-38, y(1.6), 0.4] },
  { f: 1090, cInf: 9, focus: [-70, y(1.7), -1] }, { f: 1220, cInf: 11, focus: [FISCAL[0], y(FACE_Y), FISCAL[2]] }, { f: 1360, cInf: 0 },
  { f: 1490, cInf: 10, focus: [-2.6, y(FACE_Y), -8] }, { f: 1530, cInf: 12, focus: SP_FACE }, { f: 1695, cInf: 12, focus: [SAINTLY[0], y(1.4), SAINTLY[2]] },
  { f: 1860, cInf: 13, focus: SP_FACE },
];
export const dofAt = (f: number): { cInf: number; focus?: V3 } => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
