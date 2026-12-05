// The five sets of "Santo do pau oco", built once into the world root:
//  - town square + baroque church (origin), whitewashed colonial houses, a fountain (shots 3, 16-19)
//  - dirt road west of the square + the Crown's checkpoint (registro) at x -70 (shots 12-15)
//  - riverside gold diggings at x ~150 (shots 4-7)
//  - the carver's workshop at x -200 (shots 8-11), back wall only (the lens never sees the sides)
//  - the altar at x 300 (shots 1-2)
// Returns the processional litters (andors) so world.ts can move them every frame.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house, prop, Kit, quad, tri } from "./build";
import { ctex, stoneHD, cobbleHD, grassHD, planksHD, rep, rng } from "./paint";
import { twoTone } from "./shade";
import { D0, CHURCH_Z, ALTAR, BENCH, CANDLE_W } from "./story";

/** horizontal quad facing up at height D0 + dy covering x0..x1, z0..z1, u x v texture repeats */
export function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const G = D0;
const INKL = "rgba(40,30,40,0.85)";

// ---------------- painted textures ----------------
const dirtTex = () => ctex("dirtHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#c99a62"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1400; i++) {
    const x = r() * 1024, y = r() * 1024, s = 4 + r() * 18;
    g.fillStyle = r() < 0.5 ? "rgba(150,105,60,0.35)" : "rgba(222,184,132,0.4)";
    g.beginPath(); g.ellipse(x, y, s, s * 0.6, r() * 3, 0, 7); g.fill();
  }
  g.strokeStyle = "rgba(120,80,45,0.35)"; g.lineWidth = 10;
  for (const yy of [300, 720]) { g.beginPath(); g.moveTo(0, yy); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, yy + 14 * Math.sin(x / 90)); g.stroke(); }
});
const waterTex = () => ctex("riverHD", 1024, 1024, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#3d8fc4"); gr.addColorStop(1, "#4aa3d8");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "rgba(220,240,255,0.65)"; g.lineCap = "round";
  for (let i = 0; i < 70; i++) {
    const x = r() * 1024, y = r() * 1024, l = 30 + r() * 90; g.lineWidth = 4 + r() * 5;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 8, x + l, y); g.stroke();
  }
});
const sandTex = () => ctex("sandHD", 512, 512, (g, r) => {
  g.fillStyle = "#e2c48e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? "rgba(170,130,80,0.35)" : "rgba(250,232,190,0.5)"; g.fillRect(r() * 512, r() * 512, 3 + r() * 6, 3 + r() * 6); }
});
/** baroque church front (Ouro Preto style): whitewash, ochre stone pilasters + cornice, arched door, oculus, windows */
const churchFront = () => ctex("churchFront", 1024, 1228, (g) => {
  const W = 1024, H = 1228, s = W / 10; // 10 m wide x 12 m tall
  g.fillStyle = "#f6ecd4"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#d9a957"; g.strokeStyle = INKL; g.lineWidth = 6;
  for (const x of [0, W - 0.7 * s]) { g.fillRect(x, 0, 0.7 * s, H); g.strokeRect(x, 0, 0.7 * s, H); }
  g.fillRect(0, 0, W, 0.5 * s); g.strokeRect(0, 0, W, 0.5 * s);               // top cornice
  g.fillRect(0, H - 0.45 * s, W, 0.45 * s); g.strokeRect(0, H - 0.45 * s, W, 0.45 * s);
  // door: arched, ochre stone frame, green-blue leaves
  const dx = W / 2, dw = 2.2 * s, dh = 4.4 * s, db = H - 0.45 * s;
  g.fillStyle = "#d9a957"; g.beginPath(); g.moveTo(dx - dw / 2 - 0.35 * s, db); g.lineTo(dx - dw / 2 - 0.35 * s, db - dh); g.arc(dx, db - dh, dw / 2 + 0.35 * s, Math.PI, 0); g.lineTo(dx + dw / 2 + 0.35 * s, db); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#2f5f6a"; g.beginPath(); g.moveTo(dx - dw / 2, db); g.lineTo(dx - dw / 2, db - dh); g.arc(dx, db - dh, dw / 2, Math.PI, 0); g.lineTo(dx + dw / 2, db); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(dx, db); g.lineTo(dx, db - dh - dw / 2); g.stroke();
  // medallion above the door
  g.fillStyle = "#d9a957"; g.beginPath(); g.ellipse(dx, db - dh - 1.6 * s, 0.75 * s, 0.9 * s, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#f6ecd4"; g.beginPath(); g.ellipse(dx, db - dh - 1.6 * s, 0.45 * s, 0.6 * s, 0, 0, 7); g.fill(); g.stroke();
  // two upper windows with balcony bars + oculus
  for (const wx of [W * 0.26, W * 0.74]) {
    const wy = 3.0 * s;
    g.fillStyle = "#d9a957"; g.fillRect(wx - 0.75 * s, wy - 0.2 * s, 1.5 * s, 2.6 * s); g.strokeRect(wx - 0.75 * s, wy - 0.2 * s, 1.5 * s, 2.6 * s);
    g.fillStyle = "#2f5f6a"; g.fillRect(wx - 0.5 * s, wy, 1.0 * s, 2.2 * s); g.strokeRect(wx - 0.5 * s, wy, 1.0 * s, 2.2 * s);
    g.strokeStyle = "#2a2230"; g.lineWidth = 5;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(wx - 0.6 * s + i * 0.24 * s, wy + 1.5 * s); g.lineTo(wx - 0.6 * s + i * 0.24 * s, wy + 2.4 * s); g.stroke(); }
    g.strokeStyle = INKL; g.lineWidth = 6;
  }
  g.fillStyle = "#d9a957"; g.beginPath(); g.arc(dx, 2.0 * s, 0.85 * s, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#2f5f6a"; g.beginPath(); g.arc(dx, 2.0 * s, 0.55 * s, 0, 7); g.fill(); g.stroke();
});
const towerTex = () => ctex("churchTower", 512, 1536, (g) => {
  const W = 512, H = 1536, s = W / 3.5; // 3.5 m wide x 10.5 m tall section
  g.fillStyle = "#f6ecd4"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#d9a957"; g.strokeStyle = INKL; g.lineWidth = 6;
  for (const x of [0, W - 0.45 * s]) { g.fillRect(x, 0, 0.45 * s, H); g.strokeRect(x, 0, 0.45 * s, H); }
  g.fillRect(0, 0, W, 0.4 * s); g.strokeRect(0, 0, W, 0.4 * s);
  g.fillRect(0, 3.2 * s, W, 0.3 * s); g.strokeRect(0, 3.2 * s, W, 0.3 * s);
  // belfry arch (top) + small window (middle)
  g.fillStyle = "#3b3550"; g.beginPath(); g.moveTo(W / 2 - 0.8 * s, 2.9 * s); g.lineTo(W / 2 - 0.8 * s, 1.4 * s); g.arc(W / 2, 1.4 * s, 0.8 * s, Math.PI, 0); g.lineTo(W / 2 + 0.8 * s, 2.9 * s); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#d9a957"; g.beginPath(); g.ellipse(W / 2, 2.3 * s, 0.32 * s, 0.42 * s, 0, 0, 7); g.fill(); g.stroke(); // bell
  g.fillStyle = "#2f5f6a"; g.fillRect(W / 2 - 0.35 * s, 5.0 * s, 0.7 * s, 1.2 * s); g.strokeRect(W / 2 - 0.35 * s, 5.0 * s, 0.7 * s, 1.2 * s);
});
/** gilded altar retable: deep blue panel, gold arch niche with carved scrolls, red curtain sides */
const altarWall = () => ctex("altarWall", 1024, 768, (g, r) => {
  const W = 1024, H = 768; // 6 m x 4.4 m
  g.fillStyle = "#24305f"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#8c2232"; g.fillRect(0, 0, 180, H); g.fillRect(W - 180, 0, 180, H);
  g.strokeStyle = "rgba(40,10,20,0.5)"; g.lineWidth = 8; for (let x = 20; x < 180; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, H); g.stroke(); g.beginPath(); g.moveTo(W - x, 0); g.lineTo(W - x - 6, H); g.stroke(); }
  const cx = W / 2, top = 120, bw = 300;
  g.fillStyle = "#e8b84a"; g.strokeStyle = INKL; g.lineWidth = 8;
  g.beginPath(); g.moveTo(cx - bw, H); g.lineTo(cx - bw, top + bw); g.arc(cx, top + bw, bw, Math.PI, 0); g.lineTo(cx + bw, H); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#3b2a5a"; g.beginPath(); g.moveTo(cx - bw + 60, H); g.lineTo(cx - bw + 60, top + bw); g.arc(cx, top + bw, bw - 60, Math.PI, 0); g.lineTo(cx + bw - 60, H); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#c58a1e";
  for (let i = 0; i < 26; i++) { const a = Math.PI + (i / 25) * Math.PI, x = cx + (bw - 30) * Math.cos(a), y = top + bw + (bw - 30) * Math.sin(a); g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
  for (const sx of [-1, 1]) for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(cx + sx * (bw - 30), top + bw + 30 + i * 52, 12, 0, 7); g.fill(); }
  g.fillStyle = "rgba(255,236,170,0.25)"; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(cx + (r() - 0.5) * 380, top + 200 + r() * 400, 3 + r() * 4, 0, 7); g.fill(); }
});
const clothTex = () => ctex("altarCloth", 1024, 512, (g) => {
  g.fillStyle = "#f7f2e4"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#c8323a"; g.fillRect(0, 40, 1024, 26);
  g.fillStyle = "#e8b84a"; for (let x = 20; x < 1024; x += 60) { g.beginPath(); g.moveTo(x, 66); g.lineTo(x + 30, 110); g.lineTo(x + 60, 66); g.fill(); }
  g.strokeStyle = "#e8b84a"; g.lineWidth = 10; g.beginPath(); g.moveTo(512, 170); g.lineTo(512, 400); g.moveTo(430, 250); g.lineTo(594, 250); g.stroke();
});
const plankWall = () => ctex("plankWall", 1024, 512, (g, r) => {
  for (let i = 0; i < 16; i++) {
    const x = i * 64, c = ["#8a5a36", "#7c5030", "#94643e", "#83552f"][i % 4];
    g.fillStyle = c; g.fillRect(x, 0, 64, 512);
    g.fillStyle = "rgba(60,35,20,0.6)"; g.fillRect(x, 0, 4, 512);
    g.strokeStyle = "rgba(60,35,20,0.25)"; g.lineWidth = 3;
    for (let k = 0; k < 4; k++) { const y0 = r() * 512; g.beginPath(); g.moveTo(x + 10 + r() * 40, y0); g.quadraticCurveTo(x + 32, y0 + 60, x + 20 + r() * 30, y0 + 140); g.stroke(); }
  }
});
const royalFlag = () => ctex("royalFlag", 256, 170, (g) => {
  g.fillStyle = "#f4f0e6"; g.fillRect(0, 0, 256, 170);
  g.fillStyle = "#c8323a"; g.strokeStyle = INKL; g.lineWidth = 4;
  g.beginPath(); g.moveTo(98, 50); g.lineTo(158, 50); g.lineTo(158, 110); g.quadraticCurveTo(128, 138, 98, 110); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#f4f0e6"; g.fillRect(112, 62, 32, 40); g.strokeRect(112, 62, 32, 40);
  g.fillStyle = "#2f5fa8"; for (const [x, y] of [[128, 72], [120, 84], [136, 84], [128, 94]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  g.fillStyle = "#e8b84a"; g.beginPath(); g.moveTo(104, 46); g.lineTo(108, 30); g.lineTo(118, 40); g.lineTo(128, 24); g.lineTo(138, 40); g.lineTo(148, 30); g.lineTo(152, 46); g.closePath(); g.fill(); g.stroke();
});

// ---------------- helpers ----------------
const tt = (c: string) => twoTone(new THREE.MeshLambertMaterial({ color: c }));
const unlit = (key: string, make: () => THREE.MeshBasicMaterialParameters) => { const m = new THREE.MeshBasicMaterial(make()); m.name = key; return m; };
const box = (b: Batch, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, G + y0, z0), V(x1, G + y1, z1), tile), mat);
const cyl = (b: Batch, mat: THREE.Material, x: number, y0: number, z: number, r0: number, r1: number, h: number, n = 14) =>
  b.add(new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0), mat, new THREE.Matrix4().makeTranslation(x, G + y0, z));

export const buildSets = (R: THREE.Object3D, kit: Kit): THREE.Group[] => {
  const b = new Batch(), r = rng(5);
  // ---- ground ----
  b.add(quadUp(-700, 700, -500, 500, 350, 250, -0.05), lam("grassHD", () => ({ map: grassHD() })));
  b.add(quadUp(-16, 16, -25, 14, 8, 10, 0.03), lam("pavingSq", () => ({ map: stoneHD("pavingSq", ["#e0d2b8", "#d6c6a8", "#e8dcc4", "#cdbd9f"], "#a39072") })));
  b.add(quadUp(-40, -16, -2.4, 3.2, 6, 1.4, 0.02), lam("cobbleHD", () => ({ map: cobbleHD() })));
  b.add(quadUp(-150, -40, -2.6, 3.4, 18, 1, 0.015), lam("dirtHD", () => ({ map: dirtTex() })));

  // ---- town: square framed by colonial houses ----
  let n = 0;
  const pickW = () => [7, 9, 8][n % 3], pickH = () => [7, 8.4, 7.6][(n * 7) % 3];
  for (const [cx, yaw] of [[-20, Math.PI / 2], [20, -Math.PI / 2]] as const) {
    let z = -25;
    while (z < 14) {
      const w = pickW();
      if (!(cx < 0 && z + w > -3.5 && z < 4.5)) house(b, cx, z + w / 2, yaw, w, 8, pickH(), n % 8);
      z += w + 0.25; n++;
    }
  }
  { let x = -16; while (x < 16) { const w = pickW(); house(b, x + w / 2, 18, Math.PI, w, 8, pickH(), (n + 3) % 8); x += w + 0.25; n++; } }
  // houses on the north side of the road out of town
  { let x = -46; while (x < -25) { const w = pickW(); house(b, x + w / 2, -8.6, 0, w, 8, pickH(), (n + 5) % 8); x += w + 1.2; n++; } }
  // houses climbing the hills behind (seen in the establishing shot)
  for (let i = 0; i < 26; i++) {
    const x = -70 + r() * 140, z = -60 - r() * 60, w = 7 + Math.floor(r() * 3) * 1;
    if (Math.abs(x) < 12 && z > -52) continue;
    house(b, x, z, 0, w, 7, 6.4 + r() * 1.6, Math.floor(r() * 8), G + Math.max(0, (-z - 55) * 0.18));
  }

  // ---- the church ----
  const white = lam("churchWhite", () => ({ color: "#f3e8cf" })), ochre = lam("churchOchre", () => ({ color: "#d9a957" }));
  const roofT = lam("churchRoof", () => ({ color: "#c06048" })), capM = lam("towerCap", () => ({ color: "#4f6f9a" }));
  const Z = CHURCH_Z;
  box(b, white, -5, 0, Z - 20, 5, 12, Z - 0.02);
  b.add(quad(V(-5, G, Z), V(5, G, Z), V(5, G + 12, Z), V(-5, G + 12, Z)), lam("churchFront", () => ({ map: churchFront() })));
  b.add(tri(V(-5.4, G + 12, Z + 0.02), V(5.4, G + 12, Z + 0.02), V(0, G + 15, Z + 0.02)), white);
  b.add(tri(V(5.4, G + 12, Z - 20), V(-5.4, G + 12, Z - 20), V(0, G + 15, Z - 20)), white);
  for (const s of [-1, 1]) b.add(quad(V(s * 5.6, G + 11.8, s > 0 ? Z - 20 : Z + 0.2), V(s * 5.6, G + 11.8, s > 0 ? Z + 0.2 : Z - 20), V(0, G + 15.2, s > 0 ? Z + 0.2 : Z - 20), V(0, G + 15.2, s > 0 ? Z - 20 : Z + 0.2), 6, 2), roofT);
  box(b, ochre, -5.6, 11.6, Z - 0.3, 5.6, 12.1, Z + 0.25);
  box(b, ochre, -0.12, 15, Z - 0.1, 0.12, 16.8, Z + 0.1); box(b, ochre, -0.6, 16.0, Z - 0.1, 0.6, 16.24, Z + 0.1); // cross
  for (const tx of [-6.75, 6.75]) {
    const t = lam("churchTower", () => ({ map: towerTex() }));
    box(b, ochre, tx - 1.85, 0, Z - 3.6, tx + 1.85, 7.5, Z + 0.4);
    const x0 = tx - 1.75, x1 = tx + 1.75, z0 = Z - 3.5, z1 = Z + 0.3;
    b.add(quad(V(x0, G + 7.5, z1), V(x1, G + 7.5, z1), V(x1, G + 18, z1), V(x0, G + 18, z1)), t);
    b.add(quad(V(x1, G + 7.5, z0), V(x0, G + 7.5, z0), V(x0, G + 18, z0), V(x1, G + 18, z0)), t);
    b.add(quad(V(x0, G + 7.5, z0), V(x0, G + 7.5, z1), V(x0, G + 18, z1), V(x0, G + 18, z0)), t);
    b.add(quad(V(x1, G + 7.5, z1), V(x1, G + 7.5, z0), V(x1, G + 18, z0), V(x1, G + 18, z1)), t);
    box(b, ochre, tx - 2.0, 18, Z - 3.75, tx + 2.0, 18.4, Z + 0.55);
    const cap = new THREE.ConeGeometry(2.3, 3.6, 4, 1); cap.rotateY(Math.PI / 4);
    b.add(cap, capM, new THREE.Matrix4().makeTranslation(tx, G + 18.4 + 1.8, Z - 1.6));
    box(b, ochre, tx - 0.08, 22, Z - 1.68, tx + 0.08, 23.3, Z - 1.52); box(b, ochre, tx - 0.4, 22.7, Z - 1.68, tx + 0.4, 22.86, Z - 1.52);
  }
  box(b, lam("steps", () => ({ map: stoneHD("stepsHD", ["#d9cbb0", "#cfc0a3", "#e2d5bc", "#c7b799"], "#9c8b70") })), -6, 0, Z, 6, 0.4, Z + 1.6, 1);
  // ---- fountain (chafariz) in the square ----
  const stoneM = lam("fountStone", () => ({ map: stoneHD("fountHD", ["#d8cbb0", "#cfc0a3", "#e2d5bc", "#c7b799"], "#9c8b70") }));
  cyl(b, stoneM, 0, 0, 5, 1.7, 1.6, 0.6, 24);
  b.add(quadUp(-1.5, 1.5, 3.5, 6.5, 1, 1, 0.55), lam("fountWater", () => ({ map: waterTex() })));
  cyl(b, stoneM, 0, 0.6, 5, 0.25, 0.2, 1.6, 12); cyl(b, stoneM, 0, 2.2, 5, 0.55, 0.45, 0.25, 16);
  // trees + lanterns in the square
  for (const [x, z] of [[-12, -20], [12, -20], [-12, 10], [12, 10]] as const) prop(b, kit, "tree_oak", x, G, z, 6);
  for (const [x, z] of [[-9, -2], [9, -2], [-9, 9], [9, 9], [-24, -4.2], [-34, -4.2]] as const) prop(b, kit, "lantern", x, G, z, 3.0);

  // ---- road out of town + the checkpoint (registro) ----
  for (let x = -50; x > -140; x -= 9) {
    if (Math.abs(x + 70) < 8) continue;
    prop(b, kit, (x / 9) % 2 ? "tree_default" : "tree_oak", x + r() * 2, G, -6.5 - r() * 3, 6 + r() * 2);
    if (x < -84) prop(b, kit, "tree_fat", x + 3 + r() * 2, G, 8 + r() * 4, 5.5 + r() * 2);
  }
  for (let x = -20; x > -26; x -= 7) prop(b, kit, "tree_default", x, G, 8.5 + r(), 5.5); // none near shot 12's lens (x -31..-37, z 9-10.5)
  const fence = lam("fenceWood", () => ({ color: "#8a5a36" }));
  for (let x = -48; x > -140; x -= 2.5) { if (Math.abs(x + 70) < 6) continue; box(b, fence, x - 0.06, 0, -3.3, x + 0.06, 1.0, -3.18); }
  box(b, fence, -140, 0.75, -3.3, -76, 0.85, -3.18); box(b, fence, -64, 0.75, -3.3, -48, 0.85, -3.18);
  const booth = lam("boothWall", () => ({ map: rep(plankWall(), 1, 1) })), boothRoof = lam("boothRoof", () => ({ color: "#b85a42" }));
  box(b, booth, -73.4, 0, -8.4, -70.4, 2.7, -5.4, 3);
  b.add(quad(V(-73.8, G + 2.6, -5.0), V(-70.0, G + 2.6, -5.0), V(-70.0, G + 3.5, -6.9), V(-73.8, G + 3.5, -6.9), 2, 1), boothRoof);
  b.add(quad(V(-70.0, G + 2.6, -8.8), V(-73.8, G + 2.6, -8.8), V(-73.8, G + 3.5, -6.9), V(-70.0, G + 3.5, -6.9), 2, 1), boothRoof);
  b.add(quad(V(-72.6, G + 0.0, -5.38), V(-71.4, G + 0.0, -5.38), V(-71.4, G + 2.0, -5.38), V(-72.6, G + 2.0, -5.38)), lam("boothDoor", () => ({ color: "#4a3426" })));
  b.add(quad(V(-71.1, G + 1.2, -5.37), V(-70.6, G + 1.2, -5.37), V(-70.6, G + 1.9, -5.37), V(-71.1, G + 1.9, -5.37)), lam("boothWin", () => ({ color: "#2f5f6a" })));
  box(b, fence, -66.3, 0, 3.7, -66.0, 1.15, 4.0);                                 // barrier post
  b.add(boxGeo(V(0, -0.06, -0.06), V(4.8, 0.06, 0.06)), lam("barrier", () => ({ color: "#c8323a" })),
    new THREE.Matrix4().makeTranslation(-66.15, G + 1.15, 3.85).multiply(new THREE.Matrix4().makeRotationZ(1.05)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
  box(b, lam("flagPole", () => ({ color: "#6b4a2a" })), -74.6, 0, -4.9, -74.48, 5.6, -4.78);
  b.add(quad(V(-74.48, G + 4.2, -4.84), V(-72.6, G + 4.2, -4.84), V(-72.6, G + 5.45, -4.84), V(-74.48, G + 5.45, -4.84)), lam("royalFlag", () => ({ map: royalFlag(), side: THREE.DoubleSide })));
  prop(b, kit, "cart", -76, G, -2.9, 2.0, 0.3);
  prop(b, kit, "stall-bench", -68, G, -5.6, 0.95);

  // ---- riverside gold diggings (x ~150) ----
  b.add(quadUp(60, 240, 1.6, 34, 30, 6, -0.02), lam("riverHD", () => ({ map: waterTex() })));
  b.add(quadUp(60, 240, -1.0, 1.6, 30, 1, 0.01), lam("sandHD", () => ({ map: sandTex() })));
  const rock = lam("rock", () => ({ color: "#a9a196" }));
  for (let i = 0; i < 14; i++) b.add(new THREE.SphereGeometry(0.5, 10, 7), rock, new THREE.Matrix4().compose(V(110 + r() * 80, G - 0.15, 2.5 + r() * 26), new THREE.Quaternion(), V(0.6 + r(), 0.35 + r() * 0.3, 0.6 + r())));
  for (let x = 66; x < 236; x += 7) prop(b, kit, ["tree_oak", "tree_default", "tree_fat"][Math.floor(r() * 3)], x + r() * 3, G, 37 + r() * 6, 6 + r() * 3);
  for (let i = 0; i < 12; i++) house(b, 110 + i * 7.5 + r() * 2, 60 + r() * 10, Math.PI, 7, 7, 6.4, Math.floor(r() * 8), G + 3 + r() * 3);
  for (const [x, z] of [[143, -3.4], [157.5, -3.6], [160, -1.0]] as const) prop(b, kit, "plant_bushLarge", x, G, z, 1.1);
  prop(b, kit, "canoe", 147, G - 0.05, 4.2, 0.6, 0.2);

  // ---- carver's workshop (x -200) ----
  const wall = lam("plankWall", () => ({ map: rep(plankWall(), 2, 1) }));
  box(b, wall, -206, 0, -3.6, -194, 4.6, -3.2);
  b.add(quadUp(-206, -194, -3.2, 4.5, 6, 4, 0.01), lam("planksHD", () => ({ map: rep(planksHD(), 3, 2) })));
  b.add(quad(V(-198.6, G + 1.5, -3.19), V(-197.0, G + 1.5, -3.19), V(-197.0, G + 2.8, -3.19), V(-198.6, G + 2.8, -3.19)), unlit("night", () => ({ color: "#1f2a5a" })));
  const frame = lam("winFrame", () => ({ color: "#5a3b2a" }));
  box(b, frame, -198.75, 1.38, -3.2, -196.85, 1.5, -3.0); box(b, frame, -198.75, 2.8, -3.2, -196.85, 2.92, -3.0);
  box(b, frame, -198.75, 1.38, -3.2, -198.6, 2.92, -3.0); box(b, frame, -197.0, 1.38, -3.2, -196.85, 2.92, -3.0); box(b, frame, -197.85, 1.5, -3.2, -197.75, 2.8, -3.0);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), unlit("moon", () => ({ color: "#fff3c4" })));
  moon.position.set(-197.4, G + 2.45, -3.18); R.add(moon);
  const wood = lam("tableWood", () => ({ color: "#9b6a3e" })), woodD = lam("tableWoodD", () => ({ color: "#6b4528" }));
  box(b, wood, BENCH[0] - 1.8, 0.84, -1.7, BENCH[0] + 1.0, 0.92, -0.3);
  for (const [x, z] of [[BENCH[0] - 1.7, -1.6], [BENCH[0] + 0.9, -1.6], [BENCH[0] - 1.7, -0.4], [BENCH[0] + 0.9, -0.4]] as const) box(b, woodD, x - 0.05, 0, z - 0.05, x + 0.05, 0.84, z + 0.05);
  box(b, woodD, -203.9, 1.75, -3.2, -201.6, 1.83, -2.85);                          // shelf
  for (let i = 0; i < 4; i++) cyl(b, lam("pot" + i, () => ({ color: ["#b8684a", "#d9a957", "#5d7a3a", "#8c3b4a"][i] })), -203.6 + i * 0.55, 1.83, -3.0, 0.1, 0.13, 0.24 + 0.06 * (i % 2), 10);
  for (let i = 0; i < 5; i++) box(b, lam("tool", () => ({ color: "#4a4f5a" })), -195.8 + i * 0.22, 1.4, -3.19, -195.75 + i * 0.22, 2.0 + 0.1 * (i % 2), -3.12); // chisels on the wall
  for (let i = 0; i < 9; i++) box(b, lam("chip", () => ({ color: "#dcae7c" })), BENCH[0] - 0.6 + r() * 1.2, 0.92, -1.4 + r() * 0.9, BENCH[0] - 0.55 + r() * 1.2, 0.935, -1.36 + r() * 0.9);
  cyl(b, lam("candleWax", () => ({ color: "#f3e8cf" })), CANDLE_W[0], 0.92, CANDLE_W[2], 0.035, 0.035, 0.3, 10);
  cyl(b, lam("brass", () => ({ color: "#c58a1e" })), CANDLE_W[0], 0.92, CANDLE_W[2], 0.09, 0.07, 0.03, 14);
  b.add(new THREE.CylinderGeometry(0.3, 0.3, 1.3, 14).rotateZ(Math.PI / 2), wood, new THREE.Matrix4().makeTranslation(-203.6, G + 0.3, -0.6)); // log to carve

  // ---- altar (x 300) ----
  box(b, lam("altarWall", () => ({ map: altarWall() })), 297, 0, -2.4, 303, 4.4, -2.0);
  b.add(quadUp(296, 304, -2.0, 4, 4, 3, 0.01), lam("altarFloor", () => ({ map: stoneHD("altarFloorHD", ["#c9b7a0", "#bba78e", "#d4c3ac", "#b09c84"], "#8c7a64") })));
  box(b, lam("altarBox", () => ({ color: "#e9d9b4" })), 298.6, 0, -1.6, 301.4, 0.97, -0.25);
  b.add(quad(V(298.55, G + 0.3, -0.2), V(301.45, G + 0.3, -0.2), V(301.45, G + 1.0, -0.2), V(298.55, G + 1.0, -0.2)), lam("altarCloth", () => ({ map: clothTex() })));
  box(b, lam("clothTop", () => ({ color: "#f7f2e4" })), 298.55, 0.97, -1.65, 301.45, 1.0, -0.2);
  const gold = lam("goldStick", () => ({ color: "#e0aa3a" }));
  for (const cx of [ALTAR[0] - 0.62, ALTAR[0] + 0.62]) {
    cyl(b, gold, cx, 1.0, ALTAR[2] + 0.1, 0.07, 0.03, 0.2, 12);
    cyl(b, lam("candleWax", () => ({ color: "#f3e8cf" })), cx, 1.2, ALTAR[2] + 0.1, 0.03, 0.03, 0.25, 10);
  }
  for (const cx of [ALTAR[0] - 1.05, ALTAR[0] + 1.05]) { cyl(b, lam("vase", () => ({ color: "#2f5fa8" })), cx, 1.0, ALTAR[2] - 0.2, 0.07, 0.1, 0.22, 12); prop(b, kit, "flower_redA", cx, G + 1.2, ALTAR[2] - 0.2, 0.3); }

  // ---- hills around everything ----
  const hill = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const hm = [lam("hillA", () => ({ color: "#78b257" })), lam("hillB", () => ({ color: "#6aa24e" })), lam("hillC", () => ({ color: "#8bbf63" }))];
  ([[-60, -170, 170, 60, 90], [80, -190, 190, 72, 100], [-200, -120, 150, 50, 90], [220, -140, 160, 55, 110], [150, 170, 200, 60, 90],
    [-250, 160, 200, 55, 120], [330, 120, 160, 50, 100], [-420, -40, 190, 44, 150], [480, -40, 170, 46, 140]] as const).forEach(([x, z, sx, sy, sz], i) =>
    b.add(hill, hm[i % 3], new THREE.Matrix4().compose(V(x, G - 2, z), new THREE.Quaternion(), V(sx, sy, sz))));
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, d = 140 + r() * 200;
    prop(b, kit, ["tree_cone", "tree_default", "tree_oak", "tree-high-round"][i % 4], Math.cos(a) * d * 1.2, G, Math.sin(a) * d, 9 + r() * 6, r() * 6);
  }
  b.build(R);

  // ---- processional litters (andor): moved by world.ts ----
  const andors: THREE.Group[] = [];
  const velvet = tt("#a8283a"), trim = tt("#e8b84a"), pole = tt("#6b4528");
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, yy: number, z: number) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, yy, z); ms.castShadow = true; ms.receiveShadow = true; g.add(ms); };
    add(new THREE.BoxGeometry(1.2, 0.08, 0.86), trim, 0, 1.6, 0);
    add(new THREE.BoxGeometry(1.24, 0.26, 0.9), velvet, 0, 1.43, 0);
    add(new THREE.BoxGeometry(1.26, 0.05, 0.92), trim, 0, 1.3, 0);
    for (const z of [-0.62, 0.62]) add(new THREE.BoxGeometry(3.0, 0.08, 0.08), pole, 0, 1.48, z);
    for (const [x, z] of [[-0.55, -0.38], [0.55, -0.38], [-0.55, 0.38], [0.55, 0.38]]) add(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), trim, x, 2.24, z);
    add(new THREE.BoxGeometry(1.16, 0.05, 0.82), trim, 0, 2.86, 0);
    g.visible = false;
    R.add(g); andors.push(g);
  }
  return andors;
};
