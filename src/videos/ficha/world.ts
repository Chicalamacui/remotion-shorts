// "Cair a ficha": a Brazilian street with a payphone (orelhao), a newsstand and two rows of houses, as one three.js
// scene. update(id, f, camera) poses everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, house, prop, Kit, kitClone } from "./build";
import { ctex, stoneHD, cobbleHD, grassHD, cloudHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, D0, SHOTS, ShotDef, camAt, OR, STALL } from "./story";

// ---------------- assets ----------------
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "plant_bushLarge", "plant_bush", "hedge", "flower_redA", "flower_yellowA",
  "flower_purpleA", "grass_large", "grass", "lantern", "cart", "stall-red", "stall-green", "stall-bench", "banner-red", "banner-green"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});

/** horizontal quad facing up at height D0 + dy covering x0..x1, z0..z1 (z0 < z1), u x v texture repeats */
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- ground: grass, road, sidewalks, curbs ----
    const b = new Batch();
    const grass = lam("grassHD", () => ({ map: grassHD() }));
    const cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    const paving = lam("pavingHD", () => ({ map: stoneHD("pavingHD", ["#d9cfbf", "#cfc4b3", "#e1d8c8", "#c6baa8"], "#9c917f") }));
    const curb = lam("curbHD", () => ({ map: stoneHD("curbHD", ["#e6dccd", "#ddd3c3", "#ece4d6", "#d6cbba"], "#aea293") }));
    b.add(quadUp(-600, 600, -120, 120, 300, 120, -0.05), grass);
    b.add(quadUp(-160, 160, -4.2, 8, 40, 3, 0.0), cobble);
    b.add(quadUp(-160, 160, -10, -4.2, 64, 2.3, 0.04), paving);   // sidewalk in front of the north houses
    b.add(quadUp(-160, 160, 8, 18, 64, 4, 0.04), paving);          // sidewalk in front of the south houses
    b.add(boxGeo(V(-160, D0, -4.35), V(160, D0 + 0.14, -4.2), 2), curb);
    b.add(boxGeo(V(-160, D0, 8), V(160, D0 + 0.14, 8.15), 2), curb);

    // ---- houses: north row (fronts face +z), south row (fronts face -z) ----
    const seeds = [0, 3, 5, 1, 6, 2, 4, 7];
    const hs = [8.4, 7, 9.8, 8.4, 7, 9.8];
    let n = 0;
    for (const [cz, yaw, front] of [[-14, 0, -10], [22, Math.PI, 18]] as const) {
      let x = -90 + (cz < 0 ? 0 : 5);
      while (x < 90) {
        const w = [7, 9, 8][n % 3], h = hs[n % hs.length];
        house(b, x + w / 2, cz, yaw, w, 8, h, seeds[n % 8]);
        x += w + (n % 4 === 3 ? 2.2 : 0.25);
        n++;
      }
      void front;
    }
    // ---- trees, lanterns, planters ----
    for (const [x, z, h] of [[-12.5, -8.4, 5.2], [-6.2, -8.6, 4.6], [9.2, -8.5, 5.4], [15.5, -8.4, 4.8], [-18, -8.4, 5.2], [-6, 13, 5], [4, 13.5, 5.2], [12, 13, 4.8], [-14, 13.4, 5.4]] as const)
      prop(b, kit, n++ % 2 ? "tree_default" : "tree_oak", x, D0, z, h);
    for (const [x, z] of [[8.6, -4.9], [-5.2, -4.9], [-13, -4.9], [12.2, -4.9], [-2, 9.2], [8, 9.2]] as const) prop(b, kit, "lantern", x, D0, z, 3.0);
    for (const [x, z] of [[-1.8, -8.8], [9.8, -8.8], [14.5, -9]] as const) prop(b, kit, "hedge", x, D0, z, 0.75);
    b.build(R);

    // ---- newsstand (banca de jornal) ----
    const stall = kitClone(kit, "stall-red", 2.7);
    if (stall) { stall.position.set(STALL[0], D0, STALL[2] + 0.2); stall.traverse((o) => { o.castShadow = true; o.receiveShadow = true; }); R.add(stall); }
    else {
      const sb = new Batch();
      sb.add(boxGeo(V(STALL[0] - 1.6, D0, STALL[2] - 0.8), V(STALL[0] + 1.6, D0 + 1.1, STALL[2] + 0.8)), lam("stallBase", () => ({ color: "#b8553c" })));
      sb.add(boxGeo(V(STALL[0] - 1.9, D0 + 2.3, STALL[2] - 1.0), V(STALL[0] + 1.9, D0 + 2.55, STALL[2] + 1.2)), lam("stallRoof", () => ({ color: "#c43c36" })));
      sb.build(R);
    }
    // a few newspapers on the counter
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.36), lam("paper", () => ({ color: "#efe7d2" })));
    paper.position.set(STALL[0] + 0.6, D0 + 1.12, STALL[2] + 0.35); paper.castShadow = true; R.add(paper);

    // ---- the payphone: pole + orange shell + phone body, dial, handset (the slot is a coin card) ----
    const orange = twoTone(new THREE.MeshLambertMaterial({ color: "#1fa59f", side: THREE.DoubleSide }));
    const inner = twoTone(new THREE.MeshLambertMaterial({ color: "#127a78", side: THREE.DoubleSide }));
    const dark = twoTone(new THREE.MeshLambertMaterial({ color: "#38425a" }));
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#8a8f9c", specular: "#cccccc", shininess: 40 }));
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.66, 40, 24, Math.PI, Math.PI, 0, Math.PI), orange);
    shell.scale.set(0.88, 1.2, 1.0); shell.rotation.x = -0.1; shell.position.set(OR[0], D0 + 1.5, OR[2] + 0.05);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.035, 8, 40, Math.PI), inner);
    rim.position.copy(shell.position); rim.rotation.set(0, 0, 0); rim.scale.set(0.88, 1.2, 1.0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.25, 14), dark);
    pole.position.set(OR[0], D0 + 0.62, OR[2] - 0.2);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 18), steel);
    foot.position.set(OR[0], D0 + 0.04, OR[2] - 0.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.2), dark);
    body.position.set(OR[0], D0 + 1.47, OR[2] - 0.42);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.1), dark);
    hand.position.set(OR[0] - 0.3, D0 + 1.5, OR[2] - 0.34);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.12), steel);
    top.position.set(OR[0] + 0.1, D0 + 1.78, OR[2] - 0.36);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.01), lam("platecream", () => ({ color: "#e8e2d0" })));
    plate.position.set(OR[0], D0 + 1.47, OR[2] - 0.315);
    const slotBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.012), dark);
    slotBar.position.set(OR[0] + 0.1, D0 + 1.58, OR[2] - 0.31);
    const extra: THREE.Mesh[] = [];
    const add = (m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(OR[0] + x, D0 + y, OR[2] + z); extra.push(m); return m; };
    const cream = lam("platecream", () => ({ color: "#e8e2d0" }));
    const paper2 = lam("placard", () => ({ color: "#f7f1de" }));
    const band = twoTone(new THREE.MeshLambertMaterial({ color: "#d9f2ee" }));
    // cream band on the shell rim + thicker inner lip
    const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.05, 8, 40, Math.PI), band); band1.position.copy(shell.position); band1.position.z += 0.02; band1.scale.set(0.88, 1.2, 1.0); extra.push(band1);
    // chunky housing: top visor, steel side cheeks
    add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.26), steel), 0, 1.79, -0.40);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.22), steel), -0.255, 1.47, -0.42);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.22), steel), 0.255, 1.47, -0.42);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.24), steel), 0, 1.17, -0.41);
    // instruction placard with printed lines, coin slot bevel, bolts
    add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.008), paper2), -0.07, 1.66, -0.308);
    for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.004), dark), -0.07, 1.70 - i * 0.025, -0.302);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.012), steel), 0.1, 1.58, -0.312);
    for (const [bx, by] of [[-0.18, 1.69], [0.18, 1.69], [-0.18, 1.25], [0.18, 1.25]]) add(new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), steel), bx, by, -0.305);
    // coin return cup with flap
    add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.07), dark), 0.07, 1.2, -0.31);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.012), steel), 0.07, 1.2, -0.27);
    // handset: ear and mouth pieces, hook, coiled cord sagging to the body
    const capGeo = new THREE.CylinderGeometry(0.075, 0.07, 0.07, 14);
    for (const cy of [1.71, 1.29]) { const cap = add(new THREE.Mesh(capGeo, dark), -0.3, cy, -0.29); cap.rotation.x = Math.PI / 2; }
    add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.05), steel), -0.3, 1.5, -0.4);
    const stick = (c: string, x: number, y: number, w: number, h: number, z = -0.2) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.01), twoTone(new THREE.MeshLambertMaterial({ color: c }))), x, y, z);
    stick("#ff9a1f", 0, 0.78, 0.07, 0.07, -0.13);      // orange sticker on the pole
    const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.3, 1.27, -0.29), new THREE.Vector3(-0.33, 1.12, -0.26), new THREE.Vector3(-0.2, 1.06, -0.26), new THREE.Vector3(-0.1, 1.16, -0.3)]), 24, 0.012, 6), dark);
    cord.position.set(OR[0], D0, OR[2]); extra.push(cord);
    for (const m of [shell, rim, pole, foot, body, hand, top, plate, slotBar, ...extra]) { m.castShadow = true; m.receiveShadow = true; R.add(m); }
    void cream;
    void FPS;
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.light === "day" ? 32 : 42), el = THREE.MathUtils.degToRad(s.light === "day" ? L.el : 13);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); // screen right = (-fz, fx)
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, f, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
