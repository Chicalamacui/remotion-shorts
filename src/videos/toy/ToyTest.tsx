// Prototype of the "toy 3D" look (reference format: full 3D toy characters, bright day, cutaways, yellow labels).
// Frame 0-89: hook of video A v2 — Tião lights a ball of powder on the sand, BOOM, crater, sooty face.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, interpolate, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { makeTiao, sky, cloud, palm, mesh, M } from "./toy";

export const TOY_FRAMES = 120;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const w = useMemo(() => {
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const root = new THREE.Group();
    root.add(sky("#3d8ee8", "#bfe3ff"));
    const hemi = new THREE.HemisphereLight("#cfe8ff", "#e8c98a", 1.25); root.add(hemi);
    const sun = new THREE.DirectionalLight("#fff4e0", 2.6); sun.position.set(14, 22, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 70;
    sun.shadow.bias = -0.0004; root.add(sun, sun.target);
    // sand + sea
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), M("#f1d79a", 1)); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; root.add(sand);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 160), new THREE.MeshStandardMaterial({ color: "#27a9d6", roughness: 0.35 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.02, -95); root.add(sea);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(400, 1.2), M("#ffffff", 1)); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.03, -15.2); root.add(foam);
    root.add(cloud(-18, 22, -60, 3), cloud(16, 26, -70, 3.6), cloud(2, 30, -90, 4));
    root.add(palm(-6.5, -6, 5.5, 0.2), palm(7.5, -9, 6, -0.18), palm(-11, -12, 6.5, 0.1));
    // beach props
    const umb = new THREE.Group();
    const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 8), "#f4f1e6"); pole.position.y = 1.15; umb.add(pole);
    for (let i = 0; i < 8; i++) { const p = mesh(new THREE.ConeGeometry(1.3, 0.5, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? "#e2453c" : "#ffffff"); p.position.y = 2.3; umb.add(p); }
    umb.position.set(4.6, 0, -3.5); root.add(umb);
    // the powder ball
    const ball = mesh(new THREE.SphereGeometry(0.32, 20, 14), "#c89a62"); ball.position.set(0.9, 0.32, 0.2); root.add(ball);
    const fuse = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), "#4a3a2a"); fuse.position.set(0.9, 0.75, 0.2); fuse.rotation.z = 0.3; root.add(fuse);
    // crater (hidden until the boom)
    const crater = mesh(new THREE.TorusGeometry(1.1, 0.35, 8, 24), "#d9b878"); crater.rotation.x = -Math.PI / 2; crater.position.set(0.9, 0.05, 0.2); crater.scale.set(0.8, 0.8, 0.5); root.add(crater);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), M("#7a5a32", 1)); hole.rotation.x = -Math.PI / 2; hole.position.set(0.9, 0.04, 0.2); root.add(hole);
    // explosion: puffs + flash
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: i % 3 ? "#d8cfc2" : "#fff1b0", roughness: 1, flatShading: true, transparent: true })); root.add(p); puffs.push(p); }
    const flash = new THREE.PointLight("#ffd27a", 0, 25, 1.5); flash.position.set(0.9, 1.2, 0.6); root.add(flash);
    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), M("#a07c4c", 1)); s.castShadow = true; root.add(s); sparks.push(s); }
    const t = makeTiao(); t.root.position.set(-0.5, 0, 0.6); t.root.rotation.y = 0.45; root.add(t.root);
    const match = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), "#f0e0c0"); t.handR.add(match); match.position.set(0, -0.1, 0.05); match.rotation.x = 1.2;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffb02e" })); match.add(fl); fl.position.y = -0.12;
    return { root, ball, fuse, crater, hole, puffs, flash, sparks, t, sun, fl };
  }, [gl]);
  scene.background = null; scene.fog = new THREE.Fog("#bfe3ff", 40, 220);
  if (!scene.children.includes(w.root)) scene.add(w.root);

  const BOOM = 36;
  const b = clamp((f - BOOM) / 18), alive = f < BOOM;
  w.ball.visible = w.fuse.visible = alive; w.fl.visible = f > 8 && alive;
  w.crater.visible = w.hole.visible = !alive;
  const burn = clamp((f - 14) / (BOOM - 14));
  w.fuse.scale.y = 1 - 0.8 * burn; w.fuse.position.y = 0.62 + 0.13 * (1 - burn);
  w.flash.intensity = f >= BOOM ? 60 * Math.exp(-(f - BOOM) / 4) : 0;
  w.puffs.forEach((p, i) => {
    const a = (i / 14) * Math.PI * 2, r = 0.4 + 2.2 * Easing.out(Easing.cubic)(b), up = 0.6 + 2.6 * Easing.out(Easing.quad)(b) * (0.5 + (i % 4) / 4);
    p.visible = f >= BOOM && b < 1; p.position.set(0.9 + Math.cos(a) * r * 0.8, up, 0.2 + Math.sin(a) * r * 0.5);
    p.scale.setScalar(0.6 + 1.4 * b); (p.material as THREE.MeshStandardMaterial).opacity = 1 - b * b;
  });
  w.sparks.forEach((s, i) => {
    const a = i * 2.4, v = 3 + (i % 5), tt = (f - BOOM) / 30;
    s.visible = f >= BOOM && tt < 1.2;
    const x = 0.9 + Math.cos(a) * v * tt * 1.2, z = 0.2 + Math.sin(a) * v * tt * 0.8, y = Math.max(0.06, 0.3 + (5 + (i % 3)) * tt - 9.8 * tt * tt * 0.8);
    s.position.set(x, y, z); s.rotation.set(tt * 9 + i, tt * 7, 0);
  });
  // Tião: crouch + strike match, then blown back sitting with sooty face, blink
  const crouch = clamp((f - 2) / 10) * (1 - clamp((f - BOOM) / 3));
  const blown = clamp((f - BOOM) / 6);
  w.t.root.position.set(-0.5 - 0.35 * Easing.out(Easing.cubic)(blown), 0, 0.6 + 0.9 * blown);
  w.t.root.rotation.set(-0.5 * blown * (1 - clamp((f - BOOM - 10) / 12)), 0.45 - 0.25 * blown, 0);
  w.t.pose({
    armR: 0.9 * crouch + 2.6 * blown, armL: 0.3 * crouch + 2.4 * blown, armROut: 0.2 + 0.5 * blown, armLOut: 0.2 + 0.5 * blown,
    elbowR: 0.6 * crouch, lean: 0.45 * crouch - 0.2 * blown, legL: 0.5 * crouch, legR: -0.2 * crouch,
    mouth: f < BOOM ? "smile" : f < BOOM + 30 ? "o" : "flat", eyes: f < BOOM ? "open" : f % 40 < 3 ? "shut" : "wide", brow: f < BOOM ? 0 : 1, soot: blown,
  });
  // camera: quick push-in on the match, shake on the boom, settle wider
  const shake = f >= BOOM ? Math.exp(-(f - BOOM) / 5) * 0.12 * (f % 2 ? 1 : -1) : 0;
  const k = interpolate(f, [0, BOOM, BOOM + 30, 120], [0, 1, 1.2, 1.35], { extrapolateRight: "clamp" });
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 40; cam.position.set(1.6 - 0.4 * k + shake, 2.3 + 0.4 * Math.max(0, k - 1), 7.6 - 1.6 * Math.min(k, 1) + 3.0 * Math.max(0, k - 1)); const lx = 0.1 - 0.55 * blown; cam.position.x += -0.5 * blown; cam.lookAt(lx, 0.9 + shake, 0.4); cam.updateProjectionMatrix();
  return null;
};

const WORDS: [string, number, number, boolean?][] = [["SE", 0, 6], ["VOCÊ", 6, 12], ["ENCHE", 12, 19], ["UMA", 19, 23], ["BOLA", 23, 29], ["DE", 29, 32], ["PÓLVORA", 32, 44, true], ["E", 44, 48], ["ACENDE", 48, 60], ["NO", 60, 64], ["CHÃO,", 64, 78]];
const Caption: React.FC<{ f: number }> = ({ f }) => {
  const w = WORDS.find(([, a, b]) => f >= a && f < b);
  if (!w) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 260 }}>
      <span style={{ fontFamily: "'Arial Rounded MT Bold', 'Arial Black', sans-serif", fontWeight: 900, fontSize: 96, color: w[3] ? "#ffd21f" : "#fff", WebkitTextStroke: "10px #1c1a24", paintOrder: "stroke fill", textShadow: "0 6px 0 #1c1a24" }}>{w[0]}</span>
    </AbsoluteFill>
  );
};

export const ToyTest: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#bfe3ff" }}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 42, near: 0.1, far: 2000 }}>
        <Scene />
      </ThreeCanvas>
      <Caption f={f} />
    </AbsoluteFill>
  );
};
