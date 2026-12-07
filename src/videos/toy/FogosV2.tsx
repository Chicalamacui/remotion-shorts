// Video A v2 "Como funciona um fogo de artifício?" in the reference FORMAT (full 3D toy world, bright day, cutaways,
// yellow labels, one-word captions). Our own mascot Tião; our own script; timings from voice/04/words_final.json.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { makeTiao, sky, cloud, palm, mesh, M, Look } from "./toy";
import { T } from "./timing";
import { CAP_WORDS } from "./captionsV2";

const FPS = 30;
export const FOGOS2_FRAMES = Math.ceil((T.end + 1.6) * FPS);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => Easing.inOut(Easing.cubic)(clamp(x));
const eOut = (x: number) => Easing.out(Easing.cubic)(clamp(x));
const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
type V3 = [number, number, number];
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ---------------- places ----------------
const HOOK: V3 = [0, 0, 0];          // first explosion on the sand
const MORT: V3 = [-14, 0, 0];        // mortar in a cut-away pit
const CROWD: V3 = [10, 0, 5];        // the people on the beach
const TABLE: V3 = [-32, 0, 2];       // workbench where the shell is assembled
const RACK_Z = -9;                   // finale: row of tubes along the shore
const SKYB: V3 = [-6, 34, -40];      // where shells burst

// ---------------- shots: [start s, end s, camera keys] ----------------
type Key = { t: number; p: V3; l: V3; fov?: number };
const SH: { a: number; keys: Key[]; night?: number }[] = [
  { a: 0, keys: [{ t: 0, p: [0.6, 1.9, 5.4], l: [0.1, 0.75, 0.2] }, { t: 2.4, p: [0.4, 1.7, 4.4], l: [0.1, 0.7, 0.2] }, { t: 3.2, p: [0.3, 2.6, 6.8], l: [0, 0.8, 0] }, { t: T.s2, p: [-0.4, 3.2, 8.2], l: [-0.2, 0.6, 0] }] },
  { a: T.s2, keys: [{ t: T.s2, p: [-13.0, 2.4, 7.4], l: [-14, -1.0, -0.2] }, { t: T.acendeu, p: [-13.6, 1.3, 6.0], l: [-14, -1.5, -0.2] }, { t: T.chuta, p: [-13.6, 1.5, 6.4], l: [-14, -0.8, -0.2] }, { t: T.s3, p: [-13.2, 2.6, 8.0], l: [-14, 2.2, -0.2] }] },
  { a: T.s3, keys: [{ t: T.s3, p: [3, 4.5, 16], l: [8, 3.5, 2] }, { t: T.cai, p: [3.5, 3.2, 15], l: [9, 1.5, 4] }, { t: T.s4, p: [4.5, 2.6, 13.5], l: [10, 0.8, 5] }] },
  { a: T.s4, keys: [{ t: T.s4, p: [-3.5, 14.6, -31], l: [-6, 14, -40] }, { t: T.lancamento, p: [-3.8, 24.95, -31.5], l: [-6, 24.35, -40] }, { t: T.porisso1, p: [-4.2, 36.6, -32], l: [-6, 36, -40] }, { t: T.porisso1 + 0.01, p: [2, 2.2, 14], l: [-6, 16, -40], fov: 52 }, { t: T.s5, p: [1.5, 2.2, 13], l: [-6, 20, -40], fov: 52 }] },
  { a: T.s5, keys: [{ t: T.s5, p: [7, 2.0, 11], l: [-6, 22, -40], fov: 50 }, { t: T.ninguem, p: [9, 1.9, 9.2], l: [10, 1.3, 5] }, { t: T.s6, p: [9.4, 1.9, 8.6], l: [10, 1.3, 5] }] },
  { a: T.s6, keys: [{ t: T.s6, p: [-32, 3.6, 3.4], l: [-32, 0.9, 2] }, { t: T.estoura - 0.5, p: [-32, 2.8, 3.6], l: [-32, 0.95, 2] }, { t: T.estoura, p: [-33.5, 2.4, 5.5], l: [-32, 1.6, 2] }, { t: T.s7, p: [-34, 2.6, 6.5], l: [-32, 2.2, 2] }] },
  { a: T.s7, keys: [{ t: T.s7, p: [2, 2.0, 14], l: [-6, 20, -40], fov: 52 }, { t: T.vai2 - 0.6, p: [3, 2.0, 13], l: [-6, 18, -40], fov: 52 }, { t: T.vai2, p: [8.6, 1.8, 9.6], l: [10, 1.3, 5] }, { t: T.s8, p: [8.9, 1.8, 9.0], l: [10, 1.3, 5] }] },
  { a: T.s8, keys: [{ t: T.s8, p: [-32, 2.3, 4.6], l: [-32, 1.1, 1.6] }, { t: T.sr - 0.3, p: [-32, 2.2, 4.2], l: [-32, 1.1, 1.6] }, { t: T.sr, p: [1, 2.0, 14], l: [-4, 22, -40], fov: 56 }, { t: T.porisso2, p: [0.5, 2.0, 13], l: [-4, 22, -40], fov: 56 }, { t: T.s9, p: [0, 2.0, 12.5], l: [-4, 22, -40], fov: 56 }] },
  { a: T.s9, keys: [{ t: T.s9, p: [1, 2.0, 14], l: [-6, 22, -40], fov: 54 }, { t: T.s10, p: [0.5, 2.0, 13], l: [-6, 22, -40], fov: 54 }, { t: T.s10 + 0.01, p: [-32, 3.4, 2.9], l: [-32, 0.9, 2] }, { t: T.coracao1, p: [-32, 3.0, 3.1], l: [-32, 0.9, 2] }, { t: T.explode3 - 0.2, p: [-32, 3.0, 3.1], l: [-32, 0.9, 2] }, { t: T.explode3, p: [-2, 2.2, 14], l: [-6, 22, -40], fov: 54 }, { t: T.s11, p: [-2.4, 2.2, 13], l: [-6, 22, -40], fov: 54 }] },
  { a: T.s11, keys: [{ t: T.s11, p: [26, 3.2, 1], l: [18, 0.8, RACK_Z] }, { t: T.isqueiro, p: [22, 2.4, -2], l: [18, 0.9, RACK_Z] }, { t: T.s12, p: [30, 7, 6], l: [20, 0.5, RACK_Z] }, { t: T.ignicao, p: [26, 5, 4], l: [20, 0.6, RACK_Z] }, { t: T.porisso3, p: [12, 3, 14], l: [10, 18, -40], fov: 60 }, { t: T.parabens, p: [11, 2.6, 13], l: [10, 20, -40], fov: 60 }] },
  { a: T.parabens, night: 1, keys: [{ t: T.parabens, p: [11, 2.6, 13], l: [10, 16, -40], fov: 60 }, { t: T.qual, p: [11.2, 2.1, 13.0], l: [10.4, 1.3, 5.5] }, { t: T.end + 1.6, p: [11.0, 2.0, 11.8], l: [10.4, 1.3, 5.5] }] },
];
const shotAt = (t: number) => { let i = 0; while (i + 1 < SH.length && t >= SH[i + 1].a) i++; return i; };
const camAt = (t: number) => {
  if (shotAt(t) === 3 && t < T.porisso1) { // follow the climbing x-ray shell exactly
    const y = 14 + 22 * clamp((t - T.s4) / (T.porisso1 - T.s4));
    return { p: [-3.6, y + 0.6, -31.4] as V3, l: [-6, y, -40] as V3, fov: 44 };
  }
  const k = SH[shotAt(t)].keys;
  let j = 0; while (j + 1 < k.length && t >= k[j + 1].t) j++;
  const A = k[j], B = k[Math.min(j + 1, k.length - 1)];
  const u = B === A ? 0 : ease((t - A.t) / (B.t - A.t));
  return { p: lerp3(A.p, B.p, u), l: lerp3(A.l, B.l, u), fov: (A.fov ?? 44) + ((B.fov ?? 44) - (A.fov ?? 44)) * u };
};

// ---------------- bursts (sky) ----------------
type Burst = { t0: number; at: V3; cols: string[]; r: number; n: number; shape?: "ball" | "heart" | "mess"; life?: number };
const RED = "#ff3b30", GREEN = "#38e05a", BLUE = "#3d6bff", YEL = "#ffd21f", ORA = "#ff9a2e", PINK = "#ff4f8b", WHITE = "#fff6d8";
const BURSTS: Burst[] = [
  { t0: T.estouro, at: SKYB, cols: [ORA], r: 7, n: 90, life: 1.6 },
  { t0: T.estoura + 0.1, at: [-32, 1.6, 2], cols: [ORA], r: 2.4, n: 50, life: 1.3 },
  { t0: T.laranja - 0.3, at: SKYB, cols: [ORA], r: 9, n: 120, life: 2.2 },
  { t0: T.vermelho - 0.15, at: [-16, 30, -40], cols: [RED], r: 7, n: 110 },
  { t0: T.verde - 0.15, at: [-6, 36, -44], cols: [GREEN], r: 7, n: 110 },
  { t0: T.amarelo - 0.15, at: [4, 30, -40], cols: [YEL], r: 7, n: 110 },
  { t0: T.azul - 0.15, at: [12, 36, -44], cols: [BLUE], r: 7, n: 110, life: 3.2 },
  { t0: T.baguncadas - 0.3, at: SKYB, cols: [RED, GREEN, BLUE, YEL], r: 9, n: 140, shape: "mess", life: 2.2 },
  { t0: T.explode3 - 0.05, at: [-6, 30, -40], cols: [PINK], r: 8, n: 80, shape: "heart", life: 2.8 },
  ...Array.from({ length: 14 }, (_, i): Burst => ({ t0: T.porisso3 + 0.2 + i * 0.45, at: [-4 + 28 * hash(i, 2), 26 + 12 * hash(i, 3), -40 - 8 * hash(i, 4)], cols: [[RED, GREEN, BLUE, YEL, PINK][i % 5]], r: 6 + 3 * hash(i, 5), n: 90 })),
  ...Array.from({ length: 10 }, (_, i): Burst => ({ t0: T.parabens + 0.2 + i * 0.6, at: [-4 + 28 * hash(i, 12), 24 + 14 * hash(i, 13), -40 - 8 * hash(i, 14)], cols: i % 3 ? [[RED, GREEN, BLUE, YEL, PINK][i % 5]] : [RED, GREEN, BLUE, YEL], r: 7 + 3 * hash(i, 15), n: 100, shape: i === 6 ? "heart" : "ball" })),
];
const dirOf = (b: Burst, k: number, out: THREE.Vector3) => {
  if (b.shape === "heart") {
    const a = (k / b.n) * Math.PI * 2;
    return out.set(16 * Math.sin(a) ** 3 / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + 0.1, 0);
  }
  const y = 1 - (2 * (k + 0.5)) / b.n, r = Math.sqrt(1 - y * y), ph = k * 2.39996;
  const j = b.shape === "mess" ? 0.3 + 0.9 * hash(k, 9) : 0.95 + 0.1 * hash(k, 9);
  return out.set(Math.cos(ph) * r * j, y * j, Math.sin(ph) * r * j);
};
const MAXI = 6000;

// ---------------- labels (yellow technical names) ----------------
const LABELS: [string, number, number][] = [
  ["MORTEIRO", T.morteiro - 0.1, T.s3 - 0.1],
  ["ESTOPIM DE RETARDO", T.estopim - 0.1, T.porisso1 + 0.4],
  ["ESTRELAS", 51.0, T.s7 - 0.1],
  ["CARCAÇA MONTADA À MÃO", T.carcaca - 0.1, T.s11 - 0.1],
  ["IGNIÇÃO ELETRÔNICA", T.ignicao - 0.1, T.porisso3 + 0.3],
];
const ELEM: [string, string, string, number][] = [["Sr", "ESTRÔNCIO", RED, T.vermelho], ["Ba", "BÁRIO", GREEN, T.verde], ["Na", "SÓDIO", YEL, T.amarelo], ["Cu", "COBRE", BLUE, T.azul]];

const LOOKS: Look[] = [
  { suit: "#e2453c", suitD: "#3b3f52", hat: null, hair: "#2a1d14", stripe: null }, { suit: "#3f7fd8", suitD: "#2c3e66", hat: null, hair: "#c98b3a", stripe: null, skin: "#e8b48a" },
  { suit: "#f2d23a", suitD: "#3b5b9a", hat: null, hair: "#1b1410", stripe: null, skin: "#a8734d" }, { suit: "#5dbb63", suitD: "#3b3f52", hat: null, hair: "#6b3a1e", stripe: null },
  { suit: "#b05cc9", suitD: "#2f2f45", hat: null, hair: "#141010", stripe: null, skin: "#7a4b30" }, { suit: "#ffffff", suitD: "#3f7fd8", hat: null, hair: "#e0c070", stripe: null, skin: "#f3cfb0" },
];

const Scene: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene, gl, size } = useThree();
  const w = useMemo(() => {
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const R = new THREE.Group();
    const daySky = sky("#3d8ee8", "#bfe3ff"), nightSky = sky("#0b1638", "#3a2f6b"); R.add(daySky, nightSky);
    const hemi = new THREE.HemisphereLight("#cfe8ff", "#e8c98a", 1.25); R.add(hemi);
    const sun = new THREE.DirectionalLight("#fff4e0", 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0004;
    const sc = sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 90; R.add(sun, sun.target);
    // ground with a rectangular pit at the mortar
    const shp = new THREE.Shape([new THREE.Vector2(-150, -150), new THREE.Vector2(150, -150), new THREE.Vector2(150, 150), new THREE.Vector2(-150, 150)]);
    shp.holes.push(new THREE.Path([new THREE.Vector2(MORT[0] - 1.6, -MORT[2] - 4.0), new THREE.Vector2(MORT[0] + 1.6, -MORT[2] - 4.0), new THREE.Vector2(MORT[0] + 1.6, -MORT[2] + 0.0), new THREE.Vector2(MORT[0] - 1.6, -MORT[2] + 0.0)]));
    const ground = new THREE.Mesh(new THREE.ShapeGeometry(shp), M("#f1d79a", 1)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);
    // pit: back half filled (section face at z = 0), layered sand
    const layers = [["#e6c584", 0.5], ["#cfa865", 0.7], ["#b98c4f", 0.8], ["#9b7444", 1.0]] as const;
    let y0 = 0;
    for (const [c, h] of layers) {
      // open channel around the tube: two side blocks + a back block, so the half tube shows from the front
      for (const [x0, x1, z0, z1] of [[-1.6, -0.4, -1.6, 0], [0.4, 1.6, -1.6, 0], [-0.4, 0.4, -1.6, -0.4]] as const) {
        const bx = mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), c, 1); bx.position.set(MORT[0] + (x0 + x1) / 2, y0 - h / 2, (z0 + z1) / 2); R.add(bx);
      }
      y0 -= h;
    }
    const pitFloor = mesh(new THREE.BoxGeometry(3.2, 0.2, 4.0), "#8a6238", 1); pitFloor.position.set(MORT[0], y0 - 0.1, 2.0); R.add(pitFloor);
    for (const s of [-1, 1]) { const side = mesh(new THREE.BoxGeometry(0.1, -y0, 4.0), "#b98c4f", 1); side.position.set(MORT[0] + s * 1.6, y0 / 2, 2.0); R.add(side); }
    // mortar tube (half, cut by the section) with lift powder, a shell inside, and a red quick-match
    const tube = mesh(new THREE.CylinderGeometry(0.38, 0.38, 2.6, 28, 1, true, Math.PI / 2, Math.PI), "#2f6b54", 0.6); (tube.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    tube.position.set(MORT[0], -1.0, 0); R.add(tube);
    const powder = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.35, 24, 1, false, Math.PI / 2, Math.PI), "#2a2430", 1); powder.position.set(MORT[0], -2.1, 0); R.add(powder);
    // shells
    const shellMat = new THREE.MeshStandardMaterial({ color: "#c89a62", roughness: 0.9, transparent: true });
    const mkShell = (r: number) => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), shellMat.clone()); s.castShadow = true; g.add(s); return { g, s }; };
    const hookBall = mkShell(0.32); hookBall.g.position.set(0.9, 0.32, 0.2); R.add(hookBall.g);
    const mortBall = mkShell(0.3); R.add(mortBall.g);
    // x-ray shell for the fuse shot (big, in the sky): transparent skin, core, fuse, stars
    const xr = new THREE.Group(); R.add(xr);
    const xrSkin = new THREE.Mesh(new THREE.SphereGeometry(1.6, 36, 24), new THREE.MeshStandardMaterial({ color: "#c89a62", transparent: true, opacity: 0.35, roughness: 0.9, depthWrite: false })); xr.add(xrSkin);
    const xrCore = mesh(new THREE.SphereGeometry(0.42, 20, 14), "#2a2430", 1); xr.add(xrCore);
    const xrFuse = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 10), "#7a5a3a"); xrFuse.position.y = 1.0; xr.add(xrFuse);
    const xrSpark = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffe27a" })); xr.add(xrSpark);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0.7 })); R.add(tail);
    // the crater (after the hook explosion)
    const crater = mesh(new THREE.TorusGeometry(1.1, 0.35, 8, 24), "#d9b878"); crater.rotation.x = -Math.PI / 2; crater.position.set(0.9, 0.05, 0.2); crater.scale.set(0.8, 0.8, 0.5); R.add(crater);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), M("#7a5a32", 1)); hole.rotation.x = -Math.PI / 2; hole.position.set(0.9, 0.04, 0.2); R.add(hole);
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: i % 3 ? "#d8cfc2" : "#fff1b0", roughness: 1, flatShading: true, transparent: true })); R.add(p); puffs.push(p); }
    const flash = new THREE.PointLight("#ffd27a", 0, 30, 1.5); R.add(flash);
    // sea, clouds, palms, umbrellas, towels
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 200), new THREE.MeshStandardMaterial({ color: "#27a9d6", roughness: 0.35 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.02, -118); R.add(sea);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(500, 1.4), M("#ffffff", 1)); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.03, -18.2); R.add(foam);
    R.add(cloud(-30, 26, -80, 4), cloud(12, 30, -90, 4.5), cloud(40, 24, -85, 3.6), cloud(-60, 30, -95, 5));
    [[-6.5, -6, 5.5, 0.2], [7.5, -10, 6, -0.18], [-22, -8, 6.5, 0.1], [18, -4, 5.8, 0.15], [-40, -6, 6, -0.1], [30, -12, 6.2, 0.2], [-27, 7, 5.6, 0.1]].forEach(([x, z, h, l]) => R.add(palm(x, z, h, l)));
    const umbrella = (x: number, z: number, c: string) => { const u = new THREE.Group(); const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 8), "#f4f1e6"); pole.position.y = 1.15; u.add(pole);
      for (let i = 0; i < 8; i++) { const p = mesh(new THREE.ConeGeometry(1.3, 0.5, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? c : "#ffffff"); p.position.y = 2.3; u.add(p); }
      u.position.set(x, 0, z); return u; };
    R.add(umbrella(5.5, -3.5, "#e2453c"), umbrella(15, 1, "#3f7fd8"), umbrella(-20, 3, "#f2d23a"), umbrella(24, 6, "#5dbb63"));
    for (const [x, z, c] of [[13, 8, "#ff7a59"], [7, 9, "#4ab3e8"], [16, 4.5, "#f2d23a"]] as const) { const tw = mesh(new THREE.BoxGeometry(1.0, 0.02, 1.8), c, 1); tw.position.set(x, 0.01, z); R.add(tw); }
    // crowd
    const crowd = LOOKS.concat(LOOKS).map((lk, i) => {
      const p = makeTiao(lk); const x = CROWD[0] - 3 + (i % 6) * 1.25 + (hash(i, 1) - 0.5) * 0.5, z = CROWD[2] - 1 + Math.floor(i / 6) * 1.7 + (hash(i, 2) - 0.5) * 0.4;
      p.root.position.set(x, 0, z); p.root.rotation.y = Math.PI + (hash(i, 3) - 0.5) * 0.6; p.root.scale.setScalar(0.92 + 0.1 * hash(i, 4)); R.add(p.root); return { ...p, x, z };
    });
    // Tião
    const tiao = makeTiao(); R.add(tiao.root);
    const match = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), "#f0e0c0"); tiao.handR.add(match); match.position.set(0, -0.1, 0.05); match.rotation.x = 1.2;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffb02e" })); match.add(fl); fl.position.y = -0.12;
    // workbench: table, open half-shell, star bowls, element jars
    const table = new THREE.Group(); table.position.set(...TABLE); R.add(table);
    const top = mesh(new THREE.BoxGeometry(2.6, 0.1, 1.4), "#a8724a"); top.position.y = 0.85; table.add(top);
    for (const [x, z] of [[-1.2, -0.6], [1.2, -0.6], [-1.2, 0.6], [1.2, 0.6]]) { const l = mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), "#7a4f33"); l.position.set(x, 0.42, z); table.add(l); }
    const half = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#c89a62", side: THREE.DoubleSide, roughness: 0.9 }));
    half.position.set(0, 1.32, 0); half.castShadow = true; table.add(half);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#c89a62", side: THREE.DoubleSide, roughness: 0.9 }));
    table.add(lid);
    const core = mesh(new THREE.SphereGeometry(0.12, 16, 12), "#2a2430", 1); core.position.set(0, 1.16, 0); table.add(core);
    const pellets: THREE.Mesh[] = [];
    for (let i = 0; i < 40; i++) { const p = mesh(new THREE.SphereGeometry(0.045, 10, 8), ORA, 0.7); p.material = (p.material as THREE.Material).clone(); table.add(p); pellets.push(p); }
    const jars = ELEM.map(([, , c], i) => { const g = new THREE.Group(); const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 20), new THREE.MeshStandardMaterial({ color: "#dff4ff", transparent: true, opacity: 0.35, roughness: 0.1 }));
      const pw = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 20), c, 1); pw.position.y = -0.08; glass.position.y = 0; g.add(pw, glass); g.position.set(-0.85 + i * 0.57, 1.1, 0.45); table.add(g); return g; });
    // finale: rack of tubes, wires, laptop
    const rack = new THREE.Group(); R.add(rack);
    const tubes: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) { const x = 12 + i * 1.2; const tb = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 14), "#2f6b54", 0.6); tb.position.set(x, 0.45, RACK_Z); rack.add(tb); tubes.push(new THREE.Vector3(x, 0.9, RACK_Z)); }
    const wires: THREE.Mesh[] = tubes.map((p) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(22, 0.05, -3), new THREE.Vector3((p.x + 22) / 2, 0.05, (RACK_Z - 3) / 2 - 1), p.clone().setY(0.05)]);
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.03, 6), new THREE.MeshStandardMaterial({ color: "#e2453c" })); m.geometry.setDrawRange(0, 0); rack.add(m); return m; });
    const laptop = new THREE.Group(); const base = mesh(new THREE.BoxGeometry(0.9, 0.05, 0.6), "#4a4f5a"); const scr = mesh(new THREE.BoxGeometry(0.9, 0.6, 0.04), "#4a4f5a");
    scr.position.set(0, 0.3, -0.3); scr.rotation.x = -0.2; const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshBasicMaterial({ color: "#3dff9a" })); disp.position.set(0, 0.3, -0.27); disp.rotation.x = -0.2;
    const box = mesh(new THREE.BoxGeometry(1.2, 0.5, 0.9), "#8a6a4a"); box.position.y = -0.27; laptop.add(base, scr, disp, box); laptop.position.set(22, 0.55, -3); R.add(laptop);
    // sky bursts: instanced glowing spheres
    const starGeo = new THREE.IcosahedronGeometry(1, 1);
    const stars = new THREE.InstancedMesh(starGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), MAXI); stars.frustumCulled = false; stars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    stars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 3), 3); R.add(stars);
    const smoke = new THREE.Mesh(new THREE.IcosahedronGeometry(5, 1), new THREE.MeshStandardMaterial({ color: "#b8b4ae", flatShading: true, transparent: true, roughness: 1 })); R.add(smoke);
    return { R, daySky, nightSky, hemi, sun, hookBall, mortBall, xr, xrSkin, xrSpark, xrFuse, tail, crater, hole, puffs, flash, crowd, tiao, fl, match, half, lid, pellets, jars, core, wires, tubes, stars, smoke, rack, laptop };
  }, [gl]);
  if (!scene.children.includes(w.R)) scene.add(w.R);
  scene.background = null;

  // ---------------- time of day ----------------
  const night = clamp((t - (T.porisso3 - 0.6)) / 1.6);
  (w.daySky.material as THREE.ShaderMaterial).visible = night < 1; (w.nightSky.material as THREE.ShaderMaterial).visible = night > 0;
  (w.nightSky.material as THREE.ShaderMaterial).transparent = true; (w.nightSky.material as THREE.ShaderMaterial).opacity = night;
  w.nightSky.renderOrder = -0.5; w.nightSky.scale.setScalar(0.99);
  w.hemi.intensity = 1.25 - 0.85 * night; w.sun.intensity = 2.6 - 2.2 * night; w.sun.color.set(night > 0.5 ? "#9fb4ff" : "#fff4e0");
  scene.fog = new THREE.Fog(night > 0.5 ? "#1a2350" : "#bfe3ff", 60, 320);
  const cam = camAt(t);
  w.sun.position.set(cam.l[0] + 14, 24, cam.l[2] + 12); w.sun.target.position.set(cam.l[0], 0, cam.l[2]);

  // ---------------- hook: ball on the sand ----------------
  const BOOM = T.chao - 0.05;
  const alive = t < BOOM, b = clamp((t - BOOM) / 0.6);
  w.hookBall.g.visible = alive; w.crater.visible = w.hole.visible = !alive;
  w.puffs.forEach((p, i) => {
    const a = (i / 16) * Math.PI * 2, r = 0.4 + 2.2 * eOut(b), up = 0.6 + 2.6 * Easing.out(Easing.quad)(b) * (0.5 + (i % 4) / 4);
    p.visible = t >= BOOM && b < 1; p.position.set(0.9 + Math.cos(a) * r * 0.8, up, 0.2 + Math.sin(a) * r * 0.5);
    p.scale.setScalar(0.6 + 1.4 * b); (p.material as THREE.MeshStandardMaterial).opacity = 1 - b * b;
  });
  // ---------------- Tião: where he is and what he does ----------------
  const si = shotAt(t);
  const tp = w.tiao;
  if (si === 0) {
    const crouch = clamp(t / 0.4) * (1 - clamp((t - BOOM) / 0.1)), blown = clamp((t - BOOM) / 0.2);
    tp.root.position.set(-0.5 - 0.35 * eOut(blown), 0, 0.6 + 0.9 * blown); tp.root.rotation.set(-0.5 * blown * (1 - clamp((t - BOOM - 0.4) / 0.4)), 0.45 - 0.25 * blown, 0);
    w.fl.visible = alive; w.match.visible = alive;
    tp.pose({ armR: 0.9 * crouch + 2.6 * blown, armL: 0.3 * crouch + 2.4 * blown, armROut: 0.2 + 0.5 * blown, armLOut: 0.2 + 0.5 * blown, elbowR: 0.6 * crouch, lean: 0.45 * crouch - 0.2 * blown,
      legL: 0.5 * crouch, legR: -0.2 * crouch, mouth: alive ? "smile" : "o", eyes: alive ? "open" : (f % 45 < 3 ? "shut" : "wide"), brow: alive ? 0 : 1, soot: blown });
  } else if (si === 1) {
    tp.root.position.set(MORT[0] + 2.1, 0, 0.9); tp.root.rotation.set(0, -0.5, 0); w.fl.visible = w.match.visible = t > T.acendeu - 0.4 && t < T.explode1;
    const jump = clamp((t - T.explode1) / 0.25) * (1 - clamp((t - T.explode1 - 0.6) / 0.4));
    tp.pose({ armR: t < T.explode1 ? 1.2 : 2.8 * jump, armL: 2.6 * jump, armROut: 0.3, armLOut: 0.3 + jump, lean: t < T.explode1 ? 0.3 : -0.2 * jump, mouth: t < T.explode1 ? "smile" : "o", eyes: t < T.explode1 ? "open" : "wide", brow: jump });
    tp.root.position.y = 0.4 * Math.sin(Math.PI * jump);
  } else if (si === 4 || si === 6 || (si === 10 && t > T.qual - 0.5)) {
    tp.root.position.set(CROWD[0] + 0.6, 0, CROWD[2] + (si === 10 ? 2.6 : 3.2)); tp.root.rotation.set(0, si === 10 ? 0.15 : Math.PI - 0.3, 0); w.fl.visible = w.match.visible = false;
    const wave = si === 10 ? Math.sin(t * 9) * 0.4 : 0;
    tp.pose({ armR: si === 10 ? 2.8 : 0.1, armROut: si === 10 ? 0.6 + wave : 0.12, mouth: si === 10 ? "open" : "flat", eyes: si === 10 ? "open" : (f % 50 < 3 ? "shut" : "open"), brow: si === 10 ? 0 : 0.6 });
  } else if (si === 5 || si === 7 || (si === 8 && t >= T.s10 && t < T.explode3)) {
    tp.root.position.set(TABLE[0] + 0.2, 0, TABLE[2] - 1.15); tp.root.rotation.set(0, 0, 0); w.fl.visible = w.match.visible = false;
    tp.pose({ armR: 1.3 + 0.15 * Math.sin(t * 8), armL: 1.1, elbowR: 0.5, elbowL: 0.6, lean: 0.25, head: 0.35, mouth: "smile", eyes: f % 60 < 3 ? "shut" : "open" });
  } else if (si === 9) {
    const panic = t < T.s12 + 0.5;
    const run = panic ? Math.sin(t * 14) : 0;
    tp.root.position.set(panic ? 14 + ((t - T.s11) * 3.2) % 18 : 21.4, 0, RACK_Z + 1.2 + (panic ? 0 : 6.6)); tp.root.rotation.set(0, panic ? Math.PI / 2 : Math.PI + 0.4, 0);
    w.fl.visible = w.match.visible = panic;
    tp.pose({ legL: 0.7 * run, legR: -0.7 * run, armL: -0.8 * run, armR: panic ? 1.6 : 0.8, lean: panic ? 0.25 : 0.3, mouth: panic ? "o" : "smile", eyes: panic ? "wide" : "open", brow: panic ? 1 : 0, head: panic ? 0 : 0.3 });
  } else {
    tp.root.position.set(CROWD[0] + 0.8, 0, CROWD[2] + 3.2); tp.root.rotation.set(0, Math.PI, 0); w.fl.visible = w.match.visible = false; tp.pose({});
  }

  // ---------------- mortar demo ----------------
  const lift = clamp((t - T.explode1) / 0.9);
  const inTube = t < T.explode1;
  w.mortBall.g.visible = (si === 1);
  w.mortBall.g.position.set(MORT[0], inTube ? -1.65 + 0.0 * (t - T.s2) : -1.65 + 26 * lift * lift, 0);
  if (si === 1 && t < T.tubo + 0.6) w.mortBall.g.position.y = -1.65 + 3.5 * (1 - eOut((t - T.tubo + 0.2) / 0.8));
  w.flash.position.set(si === 0 ? 0.9 : MORT[0], si === 0 ? 1.2 : -1.6, si === 0 ? 0.6 : 0.6);
  w.flash.intensity = (t >= BOOM && si === 0 ? 70 * Math.exp(-(t - BOOM) * 8) : 0) + (si === 1 && t >= T.explode1 ? 60 * Math.exp(-(t - T.explode1) * 6) : 0);

  // ---------------- shot 3: ball falls back into the crowd ----------------
  const fallU = clamp((t - T.sobe) / (T.explode2 - T.sobe));
  const crowdBlast = si === 2 && t >= T.explode2;
  w.crowd.forEach((p, i) => {
    let px = p.x, pz = p.z, py = 0, rx = 0, ry = Math.PI + (hash(i, 3) - 0.5) * 0.6;
    let pose: Parameters<typeof p.pose>[0] = { mouth: "smile", eyes: f % (50 + i * 7) < 3 ? "shut" : "open" };
    if (si === 2 && t >= T.explode2) {
      const u = clamp((t - T.explode2) / 0.9), dir = Math.atan2(p.z - CROWD[2] - 1, p.x - CROWD[0]);
      px += Math.cos(dir) * 3.2 * eOut(u); pz += Math.sin(dir) * 2.4 * eOut(u); py = 2.0 * Math.sin(Math.PI * u); rx = -0.8 * Math.sin(Math.PI * u);
      pose = { armL: 2.8, armR: 2.6, armLOut: 0.8, armROut: 0.8, mouth: "o", eyes: "wide", brow: 1, soot: clamp(u * 2) };
      ry = Math.PI + (hash(i, 3) - 0.5) * 2;
    } else if (si === 2 && t > T.sobe) pose = { head: -0.5 + 0.9 * fallU, mouth: fallU > 0.6 ? "o" : "smile", eyes: fallU > 0.6 ? "wide" : "open", brow: fallU };
    else if (si === 4 || si === 6 || si === 3) {
      const bored = (si === 4 && t > T.fumaca) || (si === 6 && t > T.laranja);
      pose = bored ? { head: 0.15, mouth: "flat", eyes: f % 40 < 20 ? "shut" : "open", brow: -0.5, armL: 0.2, armR: 0.2, armLOut: -0.05, armROut: -0.05 } : { head: -0.45, mouth: "smile", eyes: "open" };
      if (si === 6 && t > T.vai2) { ry = 0.2 * (i % 2 ? 1 : -1); px += (t - T.vai2) * 1.4 * (i % 2 ? 1 : -1); pose = { ...pose, legL: Math.sin(t * 10 + i) * 0.6, legR: -Math.sin(t * 10 + i) * 0.6 }; }
    } else if (si === 7 || si === 8 || si === 9 || si === 10) {
      const cheer = Math.sin(t * 8 + i) * 0.3;
      pose = { head: -0.45, armL: 2.6 + cheer, armR: 2.5 - cheer, armLOut: 0.5, armROut: 0.5, mouth: "open", eyes: "open" };
      if (si === 10 && t > T.qual - 0.5) { pose = { armR: 2.7, armROut: 0.7 + cheer, mouth: "open", eyes: "open" }; ry = (hash(i, 3) - 0.5) * 0.6; }
    }
    p.root.position.set(px, py, pz); p.root.rotation.set(rx, ry, 0); p.pose(pose);
  });
  // the falling ball (shot 3)
  if (si === 2 && t < T.explode2) { w.mortBall.g.visible = true; const u = fallU; w.mortBall.g.position.set(-4 + (CROWD[0] - 4 + 4) * u, 14 * Math.sin(Math.PI * (0.5 + 0.5 * u)) + 0.4, 2 + (CROWD[2] - 2) * u); }
  if (si === 2) { w.flash.position.set(CROWD[0], 1.4, CROWD[2] + 0.5); w.flash.intensity = t >= T.explode2 ? 80 * Math.exp(-(t - T.explode2) * 6) : 0;
    w.puffs.forEach((p, i) => { const u = clamp((t - T.explode2) / 0.8), a = (i / 16) * Math.PI * 2; p.visible = t >= T.explode2 && u < 1;
      p.position.set(CROWD[0] + Math.cos(a) * 2.6 * eOut(u), 0.6 + 2.4 * u * (0.5 + (i % 4) / 4), CROWD[2] + 1 + Math.sin(a) * 1.6 * eOut(u)); p.scale.setScalar(0.7 + 1.6 * u); (p.material as THREE.MeshStandardMaterial).opacity = 1 - u * u; }); }

  // ---------------- shot 4: x-ray shell with the time fuse climbing ----------------
  w.xr.visible = si === 3 && t < T.porisso1;
  if (w.xr.visible) {
    const u = clamp((t - T.s4) / (T.porisso1 - T.s4)), y = 14 + 22 * u;
    w.xr.position.set(-6, y, -40); w.xr.rotation.set(0, t * 0.3, 0.15);
    const burnt = clamp((t - T.lancamento) / (T.miolo + 0.6 - T.lancamento));
    w.xrFuse.scale.y = 1 - 0.85 * burnt; w.xrFuse.position.y = 0.45 + 0.6 * (1 - burnt) + 0.0;
    w.xrSpark.visible = t > T.lancamento; w.xrSpark.position.set(0, 1.6 - 1.15 * burnt, 0); w.xrSpark.scale.setScalar(0.8 + 0.4 * Math.sin(t * 40));
    w.tail.visible = true; w.tail.position.set(-6, y - 2.2, -40); w.tail.scale.set(0.6, 2.2, 0.6);
  } else w.tail.visible = false;
  // a small shell climbing in the wide (por isso: "tum" ... estouro)
  if (si === 3 && t >= T.porisso1) { w.mortBall.g.visible = true; const u = clamp((t - T.tiro) / (T.estouro - T.tiro)); w.mortBall.g.position.set(SKYB[0], t < T.tiro ? -5 : 1 + (SKYB[1] - 1) * eOut(u), SKYB[2]); w.mortBall.g.scale.setScalar(2); w.mortBall.g.visible = t >= T.tiro && t < T.estouro; }
  else w.mortBall.g.scale.setScalar(1);
  // shot 5: flash and a smoke cloud
  const sm = clamp((t - T.clarao + 0.2) / 0.6);
  w.smoke.visible = si === 4 && t > T.clarao - 0.2 && t < T.ninguem + 0.3;
  w.smoke.position.set(SKYB[0], SKYB[1] - 2 * sm, SKYB[2]); w.smoke.scale.setScalar(0.4 + 1.4 * sm); (w.smoke.material as THREE.MeshStandardMaterial).opacity = 0.95 - 0.3 * sm;

  // ---------------- workbench ----------------
  const tableShot = si === 5 || si === 7 || (si === 8 && t >= T.s10 && t < T.explode3);
  const heart = si === 8;
  const fillU = si === 5 ? clamp((t - T.bolinhas + 0.3) / (T.carga - T.bolinhas)) : 1;
  w.pellets.forEach((p, i) => {
    const n = 40, k = i / n;
    let x: number, z: number;
    if (heart) { const a = k * Math.PI * 2; x = 0.018 * 16 * Math.sin(a) ** 3; z = -0.018 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.03; }
    else { const a = i * 2.39996, r = 0.33 * Math.sqrt((i + 0.5) / n); x = r * Math.cos(a); z = r * Math.sin(a); }
    const land = heart ? clamp((t - T.arruma - k * 3.2) / 0.25) : clamp((fillU * n - i) / 1);
    const yl = 1.2 + 0.08 * Math.sqrt(Math.max(0, 0.14 - x * x - z * z));
    p.visible = tableShot && land > 0 && !(si === 5 && t > T.estoura);
    p.position.set(x, yl + 0.6 * (1 - land), z);
    (p.material as THREE.MeshStandardMaterial).color.set(heart ? PINK : si === 7 ? ELEM[i % 4][2] : ORA);
  });
  const closeU = si === 5 ? clamp((t - T.carga - 0.3) / 0.5) : 0;
  w.lid.visible = tableShot && closeU > 0 && t < T.estoura; w.lid.position.set(0, 1.32 + 0.6 * (1 - closeU), 0);
  w.half.visible = tableShot && !(si === 5 && t > T.estoura); w.core.visible = w.half.visible && !heart;
  w.jars.forEach((j, i) => { j.visible = si === 7; j.position.y = 1.1 + (si === 7 && t > T.metal + i * 0.3 ? 0.08 * Math.sin(t * 6 + i) : 0); });

  // ---------------- finale: wires draw, tubes fire ----------------
  w.rack.visible = si >= 9;
  w.laptop.visible = si >= 9 && t > T.computador - 0.4;
  w.wires.forEach((m, i) => { const u = clamp((t - T.fio + 0.3 - i * 0.05) / 0.8); m.geometry.setDrawRange(0, Math.floor(u * 30 * 6 * 6)); });

  // ---------------- sky bursts ----------------
  const st = w.stars, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), d = new THREE.Vector3(), col = new THREE.Color();
  let n = 0;
  const put = (x: number, y: number, z: number, s: number, c: THREE.Color) => { if (n >= MAXI || s <= 0.01) return; m4.compose(d.set(x, y, z), q, new THREE.Vector3(s, s, s)); st.setMatrixAt(n, m4); st.setColorAt(n, c); n++; };
  const skyVisible = !(tableShot) && si !== 0 && si !== 1;
  if (skyVisible) for (const B of BURSTS) {
    const a = t - B.t0, life = B.life ?? 2.4;
    if (a < -0.6 || a > life) continue;
    if (B.at[1] < 5) { if (!(si === 5)) continue; }
    if (a < 0) { put(B.at[0], B.at[1] - 12 * (-a / 0.6), B.at[2], 0.35, col.set("#ffe2a0").multiplyScalar(2)); continue; }
    const fade = a < life * 0.6 ? 1 : 1 - (a - life * 0.6) / (life * 0.4);
    const out = 1 - Math.exp(-a * 3.2);
    for (let k = 0; k < B.n; k++) {
      dirOf(B, k, d);
      const dx = d.x, dy = d.y, dz = d.z;
      let c = B.cols[k % B.cols.length];
      if (B.cols[0] === BLUE && B.cols.length === 1 && t > T.chama) c = t > T.perde ? "#ffffff" : c; // blue turns white when the flame is too hot
      col.set(c).multiplyScalar(2.2 * fade);
      for (let tr = 0; tr < 4; tr++) {
        const at = Math.max(0, a - tr * 0.07), o2 = 1 - Math.exp(-at * 3.2), g = 1.2 * at * at;
        const x = B.at[0] + dx * B.r * o2, y = B.at[1] + dy * B.r * o2 - g, z = B.at[2] + dz * B.r * o2;
        put(x, y, z, (tr === 0 ? 0.32 : 0.22 - tr * 0.04) * (B.r / 7), tr === 0 ? col : col.clone().multiplyScalar(0.6));
      }
      void out;
    }
    if (a < 0.15) put(B.at[0], B.at[1], B.at[2], B.r * 0.5 * (1 - a / 0.15), col.set("#ffffff").multiplyScalar(3));
  }
  // table burst (orange stars flying out of the shell, shot 6)
  if (si === 5 && t >= T.estoura) {
    const a = t - T.estoura;
    for (let k = 0; k < 60; k++) { dirOf({ t0: 0, at: [0, 0, 0], cols: [ORA], r: 2, n: 60 }, k, d); const o2 = 1 - Math.exp(-a * 3); put(TABLE[0] + d.x * 2.2 * o2, 1.3 + d.y * 2.2 * o2 - 0.8 * a * a, TABLE[2] + d.z * 2.2 * o2, 0.07, col.set(ORA).multiplyScalar(2.2 * Math.max(0, 1 - a / 1.6))); }
  }
  // tubes firing in the finale (comets up from the rack)
  if (si >= 9 && t > T.porisso3) for (let i = 0; i < 16; i++) { const a = (t - T.porisso3 - 0.1 - (i % 8) * 0.22) % 1.4; if (a < 0 || a > 0.7) continue; const p = w.tubes[i]; put(p.x, p.y + a * 30, p.z, 0.25, col.set("#ffe2a0").multiplyScalar(2.5)); }
  st.count = n; st.instanceMatrix.needsUpdate = true; if (st.instanceColor) st.instanceColor.needsUpdate = true;

  // ---------------- camera ----------------
  const c3 = camera as THREE.PerspectiveCamera;
  const shake = (t >= BOOM && si === 0 ? Math.exp(-(t - BOOM) * 5) * 0.12 : 0) + (si === 1 && t >= T.explode1 ? Math.exp(-(t - T.explode1) * 5) * 0.1 : 0) + (si === 2 && t >= T.explode2 ? Math.exp(-(t - T.explode2) * 5) * 0.15 : 0);
  const sg = f % 2 ? 1 : -1;
  c3.fov = cam.fov; c3.near = 0.1; c3.far = 2000;
  c3.position.set(cam.p[0] + shake * sg, cam.p[1] + shake * sg * 0.5, cam.p[2]); c3.lookAt(cam.l[0], cam.l[1] + shake * sg, cam.l[2]); c3.updateProjectionMatrix();
  void size;
  return null;
};

// ---------------- overlays ----------------
const STROKE = "#1c1a24";
const KEYW = /^(MORTEIRO|ESTOPIM|RETARDO|ESTRELAS|CARCAÇA|IGNIÇÃO|ELETRÔNICA|ESTRÔNCIO|BÁRIO|SÓDIO|COBRE|PÓLVORA|BURACO|AZUL|VERMELHO|VERDE|AMARELO|CORAÇÃO)/;
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const w = CAP_WORDS.find(([, a, b]) => t >= a - 0.03 && t < b);
  if (!w) return null;
  const word = w[0].toUpperCase().replace(/[.,!?:;]+$/, "");
  const pop = Math.min(1, (t - w[1] + 0.03) / 0.08);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 300 }}>
      <span style={{ fontFamily: "'Arial Rounded MT Bold', 'Arial Black', sans-serif", fontWeight: 900, fontSize: 104, color: KEYW.test(word) ? "#ffd21f" : "#fff",
        WebkitTextStroke: `12px ${STROKE}`, paintOrder: "stroke fill", textShadow: `0 7px 0 ${STROKE}`, transform: `scale(${0.85 + 0.15 * pop})` }}>{word}</span>
    </AbsoluteFill>
  );
};
const Label: React.FC<{ t: number }> = ({ t }) => {
  const l = LABELS.find(([, a, b]) => t >= a && t < b);
  if (!l) return null;
  const k = Math.min(1, (t - l[1]) / 0.15), s = 0.6 + 0.4 * Easing.out(Easing.back(2))(k);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 330 }}>
      <div style={{ fontFamily: "'Arial Rounded MT Bold', 'Arial Black', sans-serif", fontWeight: 900, fontSize: 92, lineHeight: 1.0, textAlign: "center", maxWidth: 940, color: "#ffd21f",
        WebkitTextStroke: `13px ${STROKE}`, paintOrder: "stroke fill", textShadow: `0 8px 0 ${STROKE}`, transform: `scale(${s}) rotate(-3deg)` }}>{l[0]}</div>
    </AbsoluteFill>
  );
};
const Elements: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.sr - 0.3 || t > T.porisso2 + 0.2) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 250 }}>
      <div style={{ display: "flex", gap: 22 }}>
        {ELEM.map(([sym, name, c, t0]) => { const k = Math.min(1, Math.max(0, (t - t0 + 0.2) / 0.15)); return (
          <div key={sym} style={{ width: 200, height: 230, borderRadius: 26, background: "#fffaf0", border: `9px solid ${STROKE}`, boxShadow: `0 10px 0 ${STROKE}`, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", transform: `scale(${k}) translateY(${(1 - k) * 40}px)`, opacity: k }}>
            <div style={{ fontFamily: "Arial Black", fontSize: 92, color: c, WebkitTextStroke: `4px ${STROKE}`, lineHeight: 1 }}>{sym}</div>
            <div style={{ fontFamily: "Arial Black", fontSize: 26, color: STROKE, marginTop: 8 }}>{name}</div>
          </div>); })}
      </div>
    </AbsoluteFill>
  );
};
const Clock: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.pavio || t > T.estopim) return null;
  const a = ((t - T.pavio) / (T.miolo + 0.6 - T.pavio)) * 360;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "flex-end", padding: "260px 70px" }}>
      <svg width="230" height="250" viewBox="0 0 230 250">
        <rect x="95" y="0" width="40" height="30" rx="6" fill="#c9ccd6" stroke={STROKE} strokeWidth="8" />
        <circle cx="115" cy="140" r="100" fill="#fff" stroke={STROKE} strokeWidth="12" />
        <path d={`M115 140 L115 52 A88 88 0 ${a > 180 ? 1 : 0} 1 ${115 + 88 * Math.sin((a * Math.PI) / 180)} ${140 - 88 * Math.cos((a * Math.PI) / 180)} Z`} fill="#ffb4a8" />
        <line x1="115" y1="140" x2={115 + 80 * Math.sin((a * Math.PI) / 180)} y2={140 - 80 * Math.cos((a * Math.PI) / 180)} stroke="#e2453c" strokeWidth="12" strokeLinecap="round" />
        <circle cx="115" cy="140" r="12" fill={STROKE} />
      </svg>
    </AbsoluteFill>
  );
};
const Cta: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.qual - 0.2) return null;
  const k = Math.min(1, (t - T.qual + 0.2) / 0.2);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 230 }}>
      <div style={{ fontFamily: "'Arial Rounded MT Bold', 'Arial Black', sans-serif", fontWeight: 900, fontSize: 74, textAlign: "center", lineHeight: 1.1, color: "#fff", WebkitTextStroke: `11px ${STROKE}`,
        paintOrder: "stroke fill", transform: `scale(${0.6 + 0.4 * k})` }}>QUAL COR VOCÊ<br /><span style={{ color: "#ffd21f" }}>QUER VER?</span><br /><span style={{ fontSize: 56 }}>COMENTA AQUI</span></div>
    </AbsoluteFill>
  );
};

export const FogosV2: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const fl = t >= T.chao - 0.05 && t < T.chao + 0.12 ? 0.75 : t >= T.explode2 && t < T.explode2 + 0.1 ? 0.6 : 0;
  return (
    <AbsoluteFill style={{ background: "#bfe3ff" }}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 44, near: 0.1, far: 2000 }}>
        <Scene />
      </ThreeCanvas>
      {fl > 0 && <AbsoluteFill style={{ background: "#fff8e0", opacity: fl }} />}
      <Elements t={t} />
      <Clock t={t} />
      <Label t={t} />
      <Cta t={t} />
      <Caption t={t} />
    </AbsoluteFill>
  );
};
