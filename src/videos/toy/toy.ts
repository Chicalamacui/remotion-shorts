// "Toy 3D" kit: low-poly, flat saturated colours, bright daylight, soft sun shadows, no outlines.
// Our own mascot "Tião" (pyro tech: orange overalls, blue helmet), built from primitives so every joint can be posed.
import * as THREE from "three";

const mats = new Map<string, THREE.Material>();
export const M = (c: string, rough = 0.85) => {
  const k = c + rough;
  let m = mats.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, flatShading: false }); mats.set(k, m); }
  return m;
};
const mesh = (g: THREE.BufferGeometry, c: string, rough = 0.85) => {
  const m = new THREE.Mesh(g, M(c, rough)); m.castShadow = true; m.receiveShadow = true; return m;
};

export type Pose = {
  armL?: number; armR?: number;      // shoulder swing forward (rad), + = forward/up
  armLOut?: number; armROut?: number; // shoulder raise sideways
  elbowL?: number; elbowR?: number;
  legL?: number; legR?: number;
  head?: number; headTilt?: number; lean?: number;
  mouth?: "smile" | "open" | "o" | "flat"; brow?: number; eyes?: "open" | "shut" | "wide";
  soot?: number;                     // 0..1 face blackened (after the explosion)
};

/** Tião: ~1.75 m tall when scale = 1. Returns the root and a pose(p) function. */
export type Look = { skin?: string; suit?: string; suitD?: string; hat?: string | null; hair?: string; boot?: string; stripe?: string | null; gloves?: string };
export const makeTiao = (look: Look = {}) => {
  const root = new THREE.Group();
  const SKIN = look.skin ?? "#f2c49b", SUIT = look.suit ?? "#f07c1f", SUIT_D = look.suitD ?? "#c95f10", HELMET = look.hat === undefined ? "#2f6fd6" : look.hat, BOOT = look.boot ?? "#3a2a22", STRIPE = look.stripe === undefined ? "#f4f1e6" : look.stripe;
  const hips = new THREE.Group(); hips.position.y = 0.82; root.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  const body = mesh(new THREE.CapsuleGeometry(0.2, 0.36, 6, 16), SUIT); body.position.y = 0.3; body.scale.set(1.05, 1, 0.82); torso.add(body);
  if (STRIPE) { const stripe = mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.045, 20), STRIPE); stripe.position.y = 0.2; stripe.scale.set(1.05, 1, 0.82); torso.add(stripe); }
  const belt = mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.06, 20), "#3b2c22"); belt.position.y = 0.06; belt.scale.set(1.05, 1, 0.82); torso.add(belt);
  // head
  const neck = new THREE.Group(); neck.position.y = 0.66; torso.add(neck);
  const head = mesh(new THREE.SphereGeometry(0.24, 28, 20), SKIN); head.position.y = 0.2; head.scale.set(1, 1.04, 0.95); neck.add(head);
  const hat = new THREE.Group(); neck.add(hat);
  if (HELMET) {
    const helm = mesh(new THREE.SphereGeometry(0.255, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), HELMET, 0.45); helm.position.y = 0.25; hat.add(helm);
    const brim = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 28), HELMET, 0.45); brim.position.set(0, 0.25, 0.03); hat.add(brim);
    const ridge = mesh(new THREE.BoxGeometry(0.05, 0.05, 0.42), HELMET, 0.45); ridge.position.y = 0.49; hat.add(ridge);
  } else {
    const hair = mesh(new THREE.SphereGeometry(0.25, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.2), look.hair ?? "#3a2618"); hair.position.y = 0.23; hair.rotation.x = -0.25; hat.add(hair);
  }
  // face
  const eyeG = new THREE.SphereGeometry(0.032, 14, 10);
  const eyes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) { const e = mesh(eyeG, "#1b1622", 0.3); e.position.set(s * 0.085, 0.22, 0.215); e.scale.set(1, 1.25, 0.5); neck.add(e); eyes.push(e); }
  const brows: THREE.Mesh[] = [];
  for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.08, 0.018, 0.02), "#3a2618"); b.position.set(s * 0.085, 0.3, 0.215); neck.add(b); brows.push(b); }
  const nose = mesh(new THREE.SphereGeometry(0.035, 12, 10), "#e9ad84"); nose.position.set(0, 0.17, 0.235); neck.add(nose);
  const mouthSmile = mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16, Math.PI), "#5a1e28"); mouthSmile.position.set(0, 0.1, 0.22); mouthSmile.rotation.z = Math.PI; neck.add(mouthSmile);
  const mouthOpen = mesh(new THREE.SphereGeometry(0.05, 14, 10), "#5a1e28"); mouthOpen.position.set(0, 0.085, 0.215); mouthOpen.scale.set(1.2, 0.8, 0.4); neck.add(mouthOpen);
  const soot = new THREE.Mesh(new THREE.SphereGeometry(0.243, 24, 16, -0.9, 1.8, 0.9, 1.4), new THREE.MeshStandardMaterial({ color: "#222", transparent: true, opacity: 0, roughness: 1 }));
  soot.position.y = 0.2; soot.rotation.y = Math.PI / 2 - Math.PI / 2; neck.add(soot);
  // arms
  const arm = (s: number) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.25, 0.52, 0); torso.add(sh);
    const up = mesh(new THREE.CapsuleGeometry(0.065, 0.22, 4, 10), SUIT); up.position.y = -0.15; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    const lo = mesh(new THREE.CapsuleGeometry(0.058, 0.2, 4, 10), SUIT_D); lo.position.y = -0.12; el.add(lo);
    const hand = mesh(new THREE.SphereGeometry(0.075, 14, 10), look.gloves ?? (HELMET ? "#f2d23a" : SKIN), 0.6); hand.position.y = -0.28; el.add(hand); // yellow gloves
    return { sh, el, hand };
  };
  const L = arm(-1), R = arm(1);
  // legs
  const leg = (s: number) => {
    const hp = new THREE.Group(); hp.position.set(s * 0.1, 0, 0); hips.add(hp);
    const th = mesh(new THREE.CapsuleGeometry(0.085, 0.5, 4, 10), SUIT_D); th.position.y = -0.33; hp.add(th);
    const boot = mesh(new THREE.BoxGeometry(0.15, 0.1, 0.25), BOOT); boot.position.set(0, -0.76, 0.04); hp.add(boot);
    return hp;
  };
  const LL = leg(-1), LR = leg(1);
  const pose = (p: Pose) => {
    L.sh.rotation.set(-(p.armL ?? 0), 0, -(p.armLOut ?? 0.12)); R.sh.rotation.set(-(p.armR ?? 0), 0, p.armROut ?? 0.12);
    L.el.rotation.x = -(p.elbowL ?? 0.15); R.el.rotation.x = -(p.elbowR ?? 0.15);
    LL.rotation.x = -(p.legL ?? 0); LR.rotation.x = -(p.legR ?? 0);
    neck.rotation.set(p.head ?? 0, 0, p.headTilt ?? 0); torso.rotation.x = p.lean ?? 0;
    const m = p.mouth ?? "smile";
    mouthSmile.visible = m === "smile"; mouthOpen.visible = m === "open" || m === "o";
    mouthOpen.scale.set(m === "o" ? 0.7 : 1.2, m === "o" ? 1.0 : 0.8, 0.4);
    const ey = p.eyes ?? "open";
    for (const e of eyes) e.scale.set(ey === "wide" ? 1.3 : 1, ey === "shut" ? 0.15 : ey === "wide" ? 1.6 : 1.25, 0.5);
    brows.forEach((b, i) => { b.position.y = 0.3 + (p.brow ?? 0) * 0.03; b.rotation.z = (i ? -1 : 1) * (p.brow ?? 0) * -0.3; });
    (soot.material as THREE.MeshStandardMaterial).opacity = (p.soot ?? 0) * 0.85; soot.visible = (p.soot ?? 0) > 0;
  };
  pose({});
  return { root, pose, handR: R.hand, handL: L.hand, hat };
};

/** sky dome with a vertical gradient (top -> horizon) */
export const sky = (top: string, hor: string) => {
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: new THREE.Color(top) }, h: { value: new THREE.Color(hor) } },
    vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 t, h; varying vec3 p; void main(){ float k = smoothstep(-0.02, 0.45, p.y); gl_FragColor = vec4(mix(h, t, k), 1.0); }",
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m); s.renderOrder = -1;
  return s;
};
/** puffy low-poly cloud */
export const cloud = (x: number, y: number, z: number, s = 1) => {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.35, flatShading: true });
  [[0, 0, 0, 1], [1.1, -0.2, 0, 0.75], [-1.1, -0.25, 0, 0.7], [0.4, 0.45, 0, 0.7]].forEach(([a, b, c, r]) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat); m.position.set(a, b, c); g.add(m);
  });
  g.position.set(x, y, z); g.scale.setScalar(s);
  return g;
};
/** low-poly palm tree */
export const palm = (x: number, z: number, h = 5, lean = 0.15) => {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const seg = mesh(new THREE.CylinderGeometry(0.16 - i * 0.012, 0.18 - i * 0.012, h / 6, 7), i % 2 ? "#a8743f" : "#94642f");
    seg.position.set(Math.sin(lean) * (i + 0.5) * h / 6 * 0.6, (i + 0.5) * h / 6, 0); g.add(seg);
  }
  const top = new THREE.Vector3(Math.sin(lean) * h * 0.6, h, 0);
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.ConeGeometry(0.35, 2.4, 4, 1), i % 2 ? "#3fae4a" : "#2f9a3c");
    leaf.position.copy(top); leaf.rotation.set(0, (i / 7) * Math.PI * 2, 1.25); leaf.translateY(1.0); leaf.scale.set(1, 1, 0.25); g.add(leaf);
  }
  const coco = mesh(new THREE.SphereGeometry(0.18, 8, 6), "#6b4a2a"); coco.position.copy(top).add(new THREE.Vector3(0.15, -0.2, 0.1)); g.add(coco);
  g.position.set(x, 0, z);
  return g;
};
export { mesh };
