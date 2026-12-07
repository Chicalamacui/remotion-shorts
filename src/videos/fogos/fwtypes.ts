// shared firework types + palette (no imports: breaks the story <-> build import cycle)
export type C3 = [number, number, number];
export type Shape = "peony" | "heart" | "ring" | "willow";
export type Burst = {
  t0: number;            // frame the shell bursts
  at: [number, number, number];
  col: C3;               // star colour (linear, 0..1, multiplied by intensity)
  cols?: C3[];           // per-star colours (cycled), overrides col for the stars
  r: number;             // final radius (m)
  n?: number;            // stars
  shape?: Shape;
  life?: number;         // frames the stars burn
  rise?: { from: [number, number, number]; dur: number; linear?: boolean }; // comet climbing to `at` before t0
  slow?: number;         // time stretch (2 = half speed, for slow-motion beats)
  freeze?: number;       // frame from which the burst holds (time stops)
  normal?: [number, number, number]; // heart / ring plane normal (default +z, faces a camera looking down -z)
};

export const COLORS: Record<string, C3> = {
  red: [1.0, 0.12, 0.08], green: [0.2, 1.0, 0.25], blue: [0.22, 0.35, 1.0], yellow: [1.0, 0.75, 0.12],
  gold: [1.0, 0.62, 0.22], white: [1.0, 0.95, 0.85], pink: [1.0, 0.3, 0.55], violet: [0.7, 0.3, 1.0],
};
