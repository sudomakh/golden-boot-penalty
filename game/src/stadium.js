// The night stadium as a three.js scene: a striped pitch with painted lines,
// two netted goals, crowd stands that sparkle with phone lights, floodlight
// pylons with glow, touchline ad boards and the big LED scoreboard behind the
// goal. Every texture is painted on a canvas at runtime — no image files.

import * as THREE from 'three';
import { GOAL_HEIGHT, GOAL_WIDTH } from './config.js';

export const PITCH_WIDTH = 68;
export const PITCH_LENGTH = 105;
export const GOAL_Z = -PITCH_LENGTH / 2;
export const FAR_GOAL_Z = PITCH_LENGTH / 2;

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Grass with mowing stripes and every painted line of a real pitch. */
export function createPitchTexture() {
  return canvasTexture(1024, 1536, (ctx, w, h) => {
    const sx = w / PITCH_WIDTH;
    const sz = h / PITCH_LENGTH;
    for (let i = 0; i < 16; i += 1) {
      ctx.fillStyle = i % 2 ? '#1d6a2e' : '#226f31';
      ctx.fillRect(0, (h / 16) * i, w, h / 16 + 1);
    }
    // Mow-wear noise so the turf reads as grass, not neon plastic.
    let ns = 987654321;
    const nrnd = () => {
      ns = (ns * 1103515245 + 12345) & 0x7fffffff;
      return ns / 0x7fffffff;
    };
    for (let i = 0; i < 9000; i += 1) {
      ctx.fillStyle = nrnd() > 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,220,0.045)';
      ctx.fillRect(nrnd() * w, nrnd() * h, 2.2, 3.2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    const line = (x1, z1, x2, z2) => {
      ctx.beginPath();
      ctx.moveTo((x1 + PITCH_WIDTH / 2) * sx, (z1 + PITCH_LENGTH / 2) * sz);
      ctx.lineTo((x2 + PITCH_WIDTH / 2) * sx, (z2 + PITCH_LENGTH / 2) * sz);
      ctx.stroke();
    };
    const box = (cx, cz, bw, bh) => ctx.strokeRect((cx - bw / 2 + PITCH_WIDTH / 2) * sx, (cz - bh / 2 + PITCH_LENGTH / 2) * sz, bw * sx, bh * sz);
    box(0, 0, PITCH_WIDTH - 2, PITCH_LENGTH - 2);
    line(-PITCH_WIDTH / 2 + 1, 0, PITCH_WIDTH / 2 - 1, 0);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 9.15 * sx, 0, Math.PI * 2);
    ctx.stroke();
    for (const end of [-1, 1]) {
      const gl = end * (PITCH_LENGTH / 2 - 1);
      box(0, gl - end * 8.25, 40.3, 16.5);
      box(0, gl - end * 2.75, 18.3, 5.5);
      ctx.beginPath();
      ctx.arc(w / 2, (gl - end * 11 + PITCH_LENGTH / 2) * sz, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * A stand full of supporters, organised in club-colour blocks (gold home
 * sections, blue away sections, mixed neutrals) rather than random noise,
 * with a scatter of lit phones on top.
 */
export function createCrowdTexture(seedHue) {
  const texture = canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#10141f';
    ctx.fillRect(0, 0, w, h);
    let s = 1234567 + seedHue * 999;
    const rnd = () => {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
    const families = [
      ['#f2c230', '#d9a41c', '#ffe066', '#b8860b'], // GBFC gold
      ['#3f6fd9', '#2456e6', '#6f9bf0', '#1a3f9e'], // AZUL blue
      ['#e8e8ec', '#c9ccd4', '#9aa0ac', '#f5f7fa'], // neutrals
      ['#f2c230', '#3f6fd9', '#e8e8ec', '#37b24d'], // mixed
    ];
    const cols = 6;
    const rows = 3;
    const bw = w / cols;
    const bh = h / rows;
    for (let by = 0; by < rows; by += 1) {
      for (let bx = 0; bx < cols; bx += 1) {
        const family = families[Math.floor(rnd() * families.length)];
        for (let i = 0; i < 850; i += 1) {
          ctx.fillStyle = family[Math.floor(rnd() * family.length)];
          ctx.globalAlpha = 0.4 + rnd() * 0.6;
          ctx.fillRect(bx * bw + rnd() * bw, by * bh + rnd() * bh, 2.4, 3.2);
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff7d6';
    for (let i = 0; i < 320; i += 1) ctx.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

/** Netting: a fine diagonal lattice, transparent elsewhere. */
export function createNetTexture() {
  const texture = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(240,244,248,0.85)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Soft radial glow for floodlights and flares. */
export function createGlowTexture() {  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,246,214,1)');
    g.addColorStop(0.35, 'rgba(255,240,190,0.45)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/** One goal: white posts and bar, netted back and sides. Faces +z when built. */
export function buildGoal(netTexture) {
  const goal = new THREE.Group();
  const postMaterial = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.4, metalness: 0.1 });
  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, GOAL_HEIGHT, 10);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMaterial);
    post.position.set(side * GOAL_WIDTH / 2, GOAL_HEIGHT / 2, 0);
    goal.add(post);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, GOAL_WIDTH + 0.12, 10), postMaterial);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = GOAL_HEIGHT;
  goal.add(bar);
  const netMaterial = new THREE.MeshBasicMaterial({ map: netTexture, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_HEIGHT), netMaterial);
  back.position.set(0, GOAL_HEIGHT / 2, -1.6);
  back.rotation.x = 0.18;
  goal.add(back);
  goal.userData.netBack = back;
  for (const side of [-1, 1]) {
    const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(1.6, GOAL_HEIGHT), netMaterial);
    sideNet.position.set(side * GOAL_WIDTH / 2, GOAL_HEIGHT / 2, -0.8);
    sideNet.rotation.y = Math.PI / 2;
    goal.add(sideNet);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_WIDTH, 1.6), netMaterial);
  top.rotation.x = Math.PI / 2 - 0.18;
  top.position.set(0, GOAL_HEIGHT, -0.8);
  goal.add(top);
  return goal;
}

function buildFloodlight(glowTexture) {
  const pylon = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x39424f, roughness: 0.6, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 26, 8), metal);
  pole.position.y = 13;
  pylon.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 0.4), metal);
  head.position.y = 26.5;
  pylon.add(head);
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), lampMaterial);
      lamp.position.set(-1.7 + c * 1.13, 25.9 + r * 1.1, 0.22);
      pylon.add(lamp);
    }
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, transparent: true, opacity: 0.85, depthWrite: false }));
  glow.scale.set(16, 10, 1);
  glow.position.y = 26.5;
  pylon.add(glow);
  return pylon;
}

const AD_TEXTS = ['GOLDEN BOOT', 'PENALTY NIGHTS', 'VOLT COLA', 'STRIKER+ BOOTS', 'NIGHT LEAGUE', 'TOP BIN ENERGY'];

function buildAdBoard(text, colour) {
  const texture = canvasTexture(512, 64, (ctx, w, h) => {
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(9, 1.05, 0.25),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  return board;
}

/**
 * Build the whole stadium into `scene`. Returns the LED board handle
 * ({ update(lines) }) and the confetti system for goal celebrations.
 */
export function buildStadium(scene) {
  scene.background = new THREE.Color(0x060a16);
  scene.fog = new THREE.Fog(0x060a16, 120, 260);

  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH_WIDTH, PITCH_LENGTH),
    new THREE.MeshStandardMaterial({ map: createPitchTexture(), roughness: 0.9 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  scene.add(pitch);
  const surround = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: 0x14401f, roughness: 1 }),
  );
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.05;
  scene.add(surround);

  const netTexture = createNetTexture();
  const nearGoal = buildGoal(netTexture);
  nearGoal.position.z = GOAL_Z;
  scene.add(nearGoal);
  const farGoal = buildGoal(netTexture);
  farGoal.rotation.y = Math.PI;
  farGoal.position.z = FAR_GOAL_Z;
  scene.add(farGoal);

  // Stands on all four sides, raked boxes wrapped in crowd texture.
  const standMaterial = (hue) => new THREE.MeshBasicMaterial({ map: createCrowdTexture(hue) });
  const stands = [
    { w: 150, x: 0, z: -78, ry: 0, hue: 1 },
    { w: 150, x: 0, z: 78, ry: Math.PI, hue: 2 },
    { w: 130, x: -62, z: 0, ry: Math.PI / 2, hue: 3 },
    { w: 130, x: 62, z: 0, ry: -Math.PI / 2, hue: 4 },
  ];
  for (const s of stands) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(s.w, 17, 12), standMaterial(s.hue));
    stand.position.set(s.x, 8.5, s.z);
    stand.rotation.y = s.ry;
    stand.rotation.x = 0;
    scene.add(stand);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(s.w, 0.5, 15),
      new THREE.MeshStandardMaterial({ color: 0x232c3b, roughness: 0.7 }),
    );
    roof.position.set(s.x, 17.6, s.z);
    roof.rotation.y = s.ry;
    scene.add(roof);
  }

  const glowTexture = createGlowTexture();
  for (const [x, z] of [[-46, -66], [46, -66], [-46, 66], [46, 66]]) {
    const pylon = buildFloodlight(glowTexture);
    pylon.position.set(x, 0, z);
    pylon.lookAt(0, 0, 0);
    scene.add(pylon);
  }

  const adColours = ['#b8860b', '#123a8f', '#7a1020', '#0d6e4f', '#3d2c8d', '#8f4b08'];
  AD_TEXTS.forEach((text, i) => {
    const board = buildAdBoard(text, adColours[i]);
    const angle = (i / AD_TEXTS.length) * Math.PI * 2;
    board.position.set(Math.sin(angle) * 44, 0.55, Math.cos(angle) * 62);
    board.lookAt(0, 0.55, 0);
    scene.add(board);
  });
  const behindGoal = buildAdBoard('GOLDEN BOOT — PENALTY NIGHTS', '#b8860b');
  behindGoal.position.set(0, 0.55, GOAL_Z - 4.5);
  scene.add(behindGoal);

  // The LED scoreboard: a big screen behind the shooting goal.
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 1024;
  ledCanvas.height = 320;
  const ledTexture = new THREE.CanvasTexture(ledCanvas);
  ledTexture.colorSpace = THREE.SRGBColorSpace;
  const led = new THREE.Mesh(
    new THREE.BoxGeometry(34, 10.6, 0.8),
    new THREE.MeshBasicMaterial({ color: 0x05070c }),
  );
  led.position.set(0, 22.5, -72);
  scene.add(led);
  const ledScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(33, 10),
    new THREE.MeshBasicMaterial({ map: ledTexture }),
  );
  ledScreen.position.set(0, 22.5, -71.55);
  scene.add(ledScreen);
  const ledGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, transparent: true, opacity: 0.3, depthWrite: false }));
  ledGlow.scale.set(50, 20, 1);
  ledGlow.position.set(0, 22.5, -70);
  scene.add(ledGlow);

  function updateLed(title, line1, line2) {
    const ctx = ledCanvas.getContext('2d');
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, 1024, 320);
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 54px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 512, 78);
    ctx.fillStyle = '#f5f7fa';
    ctx.font = 'bold 96px Arial, sans-serif';
    ctx.fillText(line1, 512, 190);
    ctx.fillStyle = '#57d9ff';
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.fillText(line2, 512, 278);
    ledTexture.needsUpdate = true;
  }
  updateLed('GOLDEN BOOT', 'PENALTY NIGHTS', 'GBFC vs AZUL');

  // Lighting: cool ambient, a warm shadow-casting key light, two pitch spots
  // and a magenta rim from behind the goal for night-match colour contrast.
  scene.add(new THREE.AmbientLight(0x8fb4ff, 0.45));
  const key = new THREE.DirectionalLight(0xfff1cf, 1.7);
  key.position.set(30, 50, -20);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -70;
  key.shadow.camera.right = 70;
  key.shadow.camera.top = 70;
  key.shadow.camera.bottom = -70;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 180;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fb7ff, 0.6);
  rim.position.set(-18, 14, -70);
  scene.add(rim);
  for (const x of [-30, 30]) {
    const spot = new THREE.SpotLight(0xdfeaff, 0.85, 220, 0.7, 0.5, 0);
    spot.position.set(x, 42, -30);
    spot.target.position.set(0, 0, -44);
    scene.add(spot, spot.target);
  }
  pitch.receiveShadow = true;

  // Confetti for goal celebrations: coloured points that rain and recycle.
  const confettiCount = 680;
  const positions = new Float32Array(confettiCount * 3);
  const colours = new Float32Array(confettiCount * 3);
  const palette = [[1, 0.76, 0.1], [0.15, 0.4, 1], [1, 1, 1], [0.2, 0.9, 0.5]];
  for (let i = 0; i < confettiCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = Math.random() * 16;
    positions[i * 3 + 2] = GOAL_Z + Math.random() * 16 - 4;
    const c = palette[i % palette.length];
    colours.set(c, i * 3);
  }
  const confettiGeo = new THREE.BufferGeometry();
  confettiGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  confettiGeo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const confetti = new THREE.Points(confettiGeo, new THREE.PointsMaterial({ size: 0.32, vertexColors: true, transparent: true, opacity: 0.95 }));
  confetti.visible = false;
  scene.add(confetti);

  // The near goal's back net bulges when a shot hits it (k = 0..1).
  const netBack = nearGoal.userData.netBack;
  function bulgeNet(k) {
    netBack.position.z = -1.6 - 0.38 * k;
    netBack.rotation.x = 0.18 + 0.22 * k;
  }

  return {
    updateLed,
    bulgeNet,
    confetti,
    rainConfetti(dt) {
      if (!confetti.visible) return;
      const arr = confettiGeo.attributes.position.array;
      for (let i = 0; i < confettiCount; i += 1) {
        arr[i * 3 + 1] -= dt * (2.2 + (i % 5) * 0.4);
        arr[i * 3] += Math.sin(i * 1.7 + arr[i * 3 + 1]) * dt * 0.7;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 14 + (i % 7);
      }
      confettiGeo.attributes.position.needsUpdate = true;
    },
  };
}
