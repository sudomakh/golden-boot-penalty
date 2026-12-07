// The actors: the ball and the footballers. The men are Sculta-modelled GLB
// figures (assets/*.sculta -> game/assets/*.glb): lofted torsos, bevelled
// boots, the keeper's big gloves — each GLB part is re-hung on a joint pivot
// here so the pose functions below drive them exactly like the old primitive
// men (idle sway, run-up, strike, dive, celebration). If a GLB fails to load,
// the primitive builder remains as a fallback. Poses are just rotations.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGlowTexture } from './stadium.js';

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Match ball texture: white panels with black patches and a gold band. */
export function createBallTexture() {
  return canvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f7f8fa';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#14181f';
    for (const [x, y] of [[30, 30], [110, 20], [190, 36], [70, 84], [150, 92], [228, 88], [10, 100]]) {
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffc21c';
    ctx.fillRect(0, 58, w, 10);
  });
}

/** A soft dark ellipse that grounds an actor (fallback figures only). */
export function makeBlobShadow(radius) {
  const texture = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  return shadow;
}

// ---------------------------------------------------------------------------
// GLB figures. Part name -> the pivot that animates it, and each pivot's
// joint position in model space (metres, Y-up, the man faces +z).

const PART_PIVOT = {
  pelvis: 'hips',
  torso: 'torso', torso_band: 'torso', neck: 'torso', head: 'torso',
  hair: 'torso', eyeL: 'torso', eyeR: 'torso',
  shoulderL: 'armL', sleeveL: 'armL', forearmL: 'armL', handL: 'armL', gloveL: 'armL', thumbL: 'armL',
  shoulderR: 'armR', sleeveR: 'armR', forearmR: 'armR', handR: 'armR', gloveR: 'armR', thumbR: 'armR',
  thighL: 'legL', cuffL: 'legL', thighR: 'legR', cuffR: 'legR',
  kneeL: 'shinL', shinL: 'shinL', bootL: 'shinL', soleL: 'shinL',
  kneeR: 'shinR', shinR: 'shinR', bootR: 'shinR', soleR: 'shinR',
};

const JOINTS = {
  hips: [0, 0.98, 0],
  torso: [0, 1.08, 0],
  armL: [-0.30, 1.66, 0],
  armR: [0.30, 1.66, 0],
  legL: [-0.13, 0.90, 0],
  legR: [0.13, 0.90, 0],
  shinL: [-0.13, 0.38, 0],
  shinR: [0.13, 0.38, 0],
};

/** Extract per-part geometries (baked to model space, re-based on joints). */
function templateFromGltf(gltf) {
  const parts = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((node) => {
    if (!node.isMesh) return;
    const pivotName = PART_PIVOT[node.name];
    if (!pivotName) return;
    const geometry = node.geometry.clone();
    geometry.applyMatrix4(node.matrixWorld);
    const [jx, jy, jz] = JOINTS[pivotName];
    geometry.translate(-jx, -jy, -jz);
    parts.push({ pivotName, geometry, material: node.material });
  });
  return parts;
}

/**
 * Load the three kit GLBs and the trophy once. Resolves to
 * { home, away, keeper, trophy } — templates plus a trophy scene group.
 */
export async function loadFigureAssets() {
  const loader = new GLTFLoader();
  const load = (path) => new Promise((resolvePromise, rejectPromise) => {
    loader.load(path, resolvePromise, undefined, rejectPromise);
  });
  const [home, away, keeper, trophy] = await Promise.all([
    load('./assets/shooter.glb'),
    load('./assets/away.glb'),
    load('./assets/keeper.glb'),
    load('./assets/trophy.glb'),
  ]);
  return {
    home: templateFromGltf(home),
    away: templateFromGltf(away),
    keeper: templateFromGltf(keeper),
    trophy: trophy.scene,
  };
}

/** Build one articulated footballer from a GLB template. */
export function makeFigure(template) {
  const group = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.set(0, 0.98, 0);
  group.add(hips);
  const torso = new THREE.Group();
  torso.position.set(0, 0.10, 0);
  hips.add(torso);
  const armL = new THREE.Group();
  armL.position.set(-0.30, 0.58, 0);
  torso.add(armL);
  const armR = new THREE.Group();
  armR.position.set(0.30, 0.58, 0);
  torso.add(armR);
  const legL = new THREE.Group();
  legL.position.set(-0.13, -0.08, 0);
  hips.add(legL);
  const legR = new THREE.Group();
  legR.position.set(0.13, -0.08, 0);
  hips.add(legR);
  const shinL = new THREE.Group();
  shinL.position.set(0, -0.52, 0);
  legL.add(shinL);
  const shinR = new THREE.Group();
  shinR.position.set(0, -0.52, 0);
  legR.add(shinR);
  const pivots = { hips, torso, armL, armR, legL, legR, shinL, shinR };
  let head = null;
  for (const part of template) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    if (part.pivotName === 'hips') hips.add(mesh);
    else pivots[part.pivotName].add(mesh);
    if (mesh.geometry && part.pivotName === 'torso' && !head) head = mesh;
  }
  return { group, hips, torso, head, armL, armR, legL, legR, shinL, shinR };
}

// ---------------------------------------------------------------------------
// Fallback: the original primitive footballer, kept in case a GLB is missing.

function limb(radius, length, material) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.8, radius, length, 8), material);
  mesh.position.y = -length / 2;
  mesh.castShadow = true;
  pivot.add(mesh);
  return pivot;
}

export function makeFootballer(kit, { keeper = false } = {}) {
  const group = new THREE.Group();
  const shirt = new THREE.MeshStandardMaterial({ color: kit.shirt, roughness: 0.75 });
  const shorts = new THREE.MeshStandardMaterial({ color: kit.shorts, roughness: 0.8 });
  const socks = new THREE.MeshStandardMaterial({ color: kit.socks, roughness: 0.85 });
  const skin = new THREE.MeshStandardMaterial({ color: kit.skin, roughness: 0.65 });
  const boots = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.5 });

  const hips = new THREE.Group();
  hips.position.y = 0.98;
  group.add(hips);
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.26), shorts);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.1;
  hips.add(torsoPivot);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.62, 10), shirt);
  torso.position.y = 0.33;
  torso.castShadow = true;
  torsoPivot.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), skin);
  head.position.y = 0.82;
  head.castShadow = true;
  torsoPivot.add(head);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.9 }),
  );
  hair.position.y = 0.845;
  torsoPivot.add(hair);

  const armL = limb(0.055, 0.62, shirt);
  armL.position.set(-0.3, 0.58, 0);
  torsoPivot.add(armL);
  const armR = limb(0.055, 0.62, shirt);
  armR.position.set(0.3, 0.58, 0);
  torsoPivot.add(armR);
  if (keeper) {
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.5 });
    for (const arm of [armL, armR]) {
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), gloveMat);
      glove.position.y = -0.64;
      arm.add(glove);
    }
  }

  const legL = limb(0.075, 0.52, shorts);
  legL.position.set(-0.13, -0.08, 0);
  hips.add(legL);
  const shinL = limb(0.055, 0.44, socks);
  shinL.position.y = -0.52;
  legL.add(shinL);
  const legR = limb(0.075, 0.52, shorts);
  legR.position.set(0.13, -0.08, 0);
  hips.add(legR);
  const shinR = limb(0.055, 0.44, socks);
  shinR.position.y = -0.52;
  legR.add(shinR);
  for (const shin of [shinL, shinR]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.27), boots);
    boot.position.set(0, -0.47, 0.06);
    shin.add(boot);
  }

  return { group, hips, torso: torsoPivot, head, armL, armR, legL, legR, shinL, shinR };
}

// ---------------------------------------------------------------------------
// Poses (shared by GLB figures and the primitive fallback).

/** Relaxed standing pose with a gentle breathing sway. */
export function poseIdle(player, t) {
  const sway = Math.sin(t * 1.6) * 0.04;
  player.legL.rotation.x = sway;
  player.legR.rotation.x = -sway;
  player.shinL.rotation.x = 0.06;
  player.shinR.rotation.x = 0.06;
  player.armL.rotation.x = -sway * 1.4;
  player.armR.rotation.x = sway * 1.4;
  player.torso.rotation.x = 0.03;
  player.hips.position.y = 0.98 + Math.sin(t * 3.2) * 0.012;
}

/** Running pose: legs and arms swing with phase 0..1 looping. */
export function poseRun(player, phase) {
  const s = Math.sin(phase * Math.PI * 2);
  player.legL.rotation.x = s * 0.85;
  player.legR.rotation.x = -s * 0.85;
  player.shinL.rotation.x = Math.max(0, -s) * 1.1 + 0.1;
  player.shinR.rotation.x = Math.max(0, s) * 1.1 + 0.1;
  player.armL.rotation.x = -s * 0.9;
  player.armR.rotation.x = s * 0.9;
  player.torso.rotation.x = 0.22;
  player.hips.position.y = 0.98 + Math.abs(Math.cos(phase * Math.PI * 2)) * 0.06;
}

/** The strike: right leg cocked back, then snapped through (progress 0..1). */
export function poseStrike(player, progress) {
  if (progress < 0.45) {
    const k = progress / 0.45;
    player.legR.rotation.x = -0.95 * k;
    player.shinR.rotation.x = 1.25 * k;
    player.torso.rotation.x = 0.12 * k;
  } else {
    const k = (progress - 0.45) / 0.55;
    player.legR.rotation.x = -0.95 + 1.75 * k;
    player.shinR.rotation.x = 1.25 * (1 - k);
    player.torso.rotation.x = 0.12 - 0.2 * k;
  }
  player.legL.rotation.x = 0.08;
  player.shinL.rotation.x = 0.05;
  player.armL.rotation.x = -0.7;
  player.armR.rotation.x = 0.55;
  player.hips.position.y = 0.98;
}

/** Arms to the sky, bouncing: the scorer's celebration. */
export function poseCelebrate(player, t) {
  player.armL.rotation.z = 2.6 + Math.sin(t * 7) * 0.12;
  player.armR.rotation.z = -2.6 - Math.cos(t * 7) * 0.12;
  player.armL.rotation.x = 0;
  player.armR.rotation.x = 0;
  player.legL.rotation.x = 0.15;
  player.legR.rotation.x = -0.15;
  player.torso.rotation.x = -0.08;
  player.hips.position.y = 0.98 + Math.abs(Math.sin(t * 7)) * 0.09;
}

/** Keeper set position: crouched, arms wide and low, on his toes. */
export function poseKeeperReady(player, t) {
  player.legL.rotation.x = 0.35;
  player.legR.rotation.x = 0.35;
  player.shinL.rotation.x = 0.5;
  player.shinR.rotation.x = 0.5;
  player.armL.rotation.z = 0.85 + Math.sin(t * 2.2) * 0.05;
  player.armR.rotation.z = -0.85 - Math.sin(t * 2.2) * 0.05;
  player.torso.rotation.x = 0.28;
  player.hips.position.y = 0.86 + Math.sin(t * 4.4) * 0.015;
}

/**
 * Keeper dive: the whole man rotates toward (dirX, heightY) as progress runs
 * 0..1; his gloves chase the dive target. Apply position separately.
 */
export function poseKeeperDive(player, progress, dirX) {
  const lean = dirX * progress * 1.25;
  player.group.rotation.z = -lean;
  player.torso.rotation.x = 0.1;
  player.armL.rotation.z = dirX < 0 ? 2.4 * progress : 0.5;
  player.armR.rotation.z = dirX > 0 ? -2.4 * progress : -0.5;
  player.armL.rotation.x = -0.4 * progress;
  player.armR.rotation.x = -0.4 * progress;
  player.legL.rotation.x = 0.3 * progress;
  player.legR.rotation.x = -0.2 * progress;
  player.shinL.rotation.x = 0.4;
  player.shinR.rotation.x = 0.4;
}

/** The ball, with a glow halo (it casts a real shadow now). */
export function makeBall() {
  const group = new THREE.Group();
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 20, 16),
    new THREE.MeshStandardMaterial({ map: createBallTexture(), roughness: 0.35 }),
  );
  ball.castShadow = true;
  group.add(ball);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: createGlowTexture(), transparent: true, opacity: 0.5, depthWrite: false,
  }));
  halo.scale.set(0.95, 0.95, 1);
  group.add(halo);
  return { group, ball };
}
