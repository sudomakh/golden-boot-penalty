// Generates the Sculta-Pipe figure scripts (keeper / shooter / away) and the
// Golden Boot trophy, then evaluates them with the `sculta` CLI into GLBs
// under game/assets/. Run:  node assets/figures.gen.mjs [path-to-sculta]
// Sculta space: Z-up, metres; the figure's front faces -Y (glTF export maps
// that to +Z in three.js, matching the game's primitive footballers).
// Both body sides are built explicitly — no mirror() (it double-builds
// geometry and z-fights).

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sculta = process.argv[2] ?? join(here, '..', '..', '..', 'forma-test', 'forma', 'target', 'release', 'sculta');

const f = (n) => Number(n.toFixed(3));
const rgb = (hex) => {
  const v = [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
  return `(${v.map(f).join(', ')})`;
};
const mat = (name, hex, opts = '') => `mat("${name}", color=${rgb(hex)}${opts})`;

/** Octagon cross-section points for a loft at half-extents (a, b). */
function oct(a, b) {
  const pts = [
    [a, 0.45 * b], [0.62 * a, b], [-0.62 * a, b], [-a, 0.45 * b],
    [-a, -0.45 * b], [-0.62 * a, -b], [0.62 * a, -b], [a, -0.45 * b],
  ];
  return `[${pts.map(([x, y]) => `(${f(x)}, ${f(y)})`).join(', ')}]`;
}

function figureScript(kit) {
  const L = [];
  L.push(`# ${kit.label} — stylised footballer, ~2.03 m, front faces -Y.`);
  // Hips / pelvis (shorts), rounded with a bevelled box.
  L.push(`pelvis = box(0.42, 0.25, 0.27, at=(0, 0, 0.99))`);
  L.push(`  | bevel(all, 0.05, segs=2)`);
  L.push(`  | ${mat('shorts', kit.shorts, ', roughness=0.8')}`);
  // Torso: a five-section loft (waist -> chest -> shoulders), far above a
  // plain cylinder; a contrasting chest band rides on it.
  const sections = [
    [1.04, 0.195, 0.115], [1.22, 0.225, 0.128], [1.44, 0.238, 0.132],
    [1.62, 0.222, 0.122], [1.71, 0.185, 0.105],
  ];
  L.push(`torso = loft([${sections.map(([z, a, b]) => `(${z}, ${oct(a, b)})`).join(', ')}])`);
  L.push(`  | ${mat('shirt', kit.shirt, ', roughness=0.72')}`);
  L.push(`torso_band = box(0.478, 0.268, 0.075, at=(0, 0, 1.47))`);
  L.push(`  | bevel(all, 0.02, segs=1)`);
  L.push(`  | ${mat('band', kit.band, ', roughness=0.6')}`);
  // Neck, head, hair cap, eyes.
  L.push(`neck = cyl(0.052, 0.10, segs=12, at=(0, 0, 1.735))`);
  L.push(`  | ${mat('skin', kit.skin, ', roughness=0.65')}`);
  L.push(`head = sphere(0.14)`);
  L.push(`  | scale(0.94, 0.99, 1.08)`);
  L.push(`  | move(0, 0, 1.88)`);
  L.push(`  | ${mat('skin', kit.skin, ', roughness=0.65')}`);
  L.push(`hair = sphere(0.146)`);
  L.push(`  | scale(0.97, 1.0, 1.04)`);
  L.push(`  | move(0, 0.024, 1.918)`);
  L.push(`  | ${mat('hair', kit.hair, ', roughness=0.92')}`);
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    L.push(`eye${side} = sphere(0.017, at=(${f(s * 0.052)}, -0.128, 1.905))`);
    L.push(`  | ${mat('hair', kit.hair, ', roughness=0.6')}`);
  }
  // Arms: shoulder ball, shirt sleeve frustum, skin forearm, hand/glove.
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const x = f(s * 0.315);
    const xs = f(s * 0.27);
    L.push(`shoulder${side} = sphere(0.082, at=(${xs}, 0, 1.665))`);
    L.push(`  | ${mat('shirt', kit.shirt, ', roughness=0.72')}`);
    L.push(`sleeve${side} = cone(0.050, 0.080, 0.30, at=(${x}, 0, 1.51))`);
    L.push(`  | ${mat('shirt', kit.shirt, ', roughness=0.72')}`);
    L.push(`forearm${side} = cone(0.040, 0.052, 0.30, at=(${x}, 0, 1.21))`);
    L.push(`  | ${mat('skin', kit.skin, ', roughness=0.65')}`);
    if (kit.gloves) {
      L.push(`glove${side} = box(0.145, 0.075, 0.21, at=(${x}, -0.012, 1.02))`);
      L.push(`  | bevel(all, 0.03, segs=2)`);
      L.push(`  | ${mat('glove', 0xf5f7fa, ', roughness=0.5')}`);
      L.push(`thumb${side} = sphere(0.038, at=(${f(s * 0.315 - s * 0.075)}, -0.038, 1.05))`);
      L.push(`  | ${mat('glove', 0xf5f7fa, ', roughness=0.5')}`);
    } else {
      L.push(`hand${side} = sphere(0.052, at=(${x}, 0, 1.02))`);
      L.push(`  | scale(0.9, 0.9, 1.25)`);
      L.push(`  | ${mat('skin', kit.skin, ', roughness=0.65')}`);
    }
  }
  // Legs: shorts thigh frustum + cuff, knee ball, sock shin, bevelled boot.
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const x = f(s * 0.13);
    L.push(`thigh${side} = cone(0.060, 0.090, 0.52, at=(${x}, 0, 0.64))`);
    L.push(`  | ${mat('shorts', kit.shorts, ', roughness=0.8')}`);
    L.push(`cuff${side} = cone(0.088, 0.099, 0.18, at=(${x}, 0, 0.83))`);
    L.push(`  | ${mat('shorts', kit.shorts, ', roughness=0.8')}`);
    L.push(`knee${side} = sphere(0.058, at=(${x}, 0, 0.38))`);
    L.push(`  | ${mat('skin', kit.skin, ', roughness=0.65')}`);
    L.push(`shin${side} = cone(0.038, 0.056, 0.34, at=(${x}, 0, 0.20))`);
    L.push(`  | ${mat('socks', kit.socks, ', roughness=0.85')}`);
    L.push(`boot${side} = box(0.105, 0.26, 0.08, at=(${x}, -0.040, 0.048))`);
    L.push(`  | bevel(all, 0.018, segs=2)`);
    L.push(`  | ${mat('boot', 0x14181f, ', roughness=0.45, metallic=0.15')}`);
    L.push(`sole${side} = box(0.11, 0.27, 0.018, at=(${x}, -0.040, 0.010))`);
    L.push(`  | ${mat('band', kit.band, ', roughness=0.6')}`);
  }
  return `${L.join('\n')}\n`;
}

function trophyScript() {
  // A golden boot in side profile (toe +X), extruded, on a navy pedestal.
  const profile = [
    [0.00, 0.10], [0.02, 0.02], [0.07, 0.00], [0.50, 0.00], [0.585, 0.025],
    [0.615, 0.085], [0.565, 0.145], [0.41, 0.195], [0.355, 0.30],
    [0.35, 0.52], [0.335, 0.585], [0.175, 0.585], [0.16, 0.50],
    [0.135, 0.25], [0.055, 0.135],
  ];
  const pts = profile.map(([x, y]) => `(${x}, ${y})`).join(', ');
  return `# The Golden Boot trophy — extruded boot profile on a pedestal.
boot = extrude2d([${pts}], -0.075, 0.075)
  | rot(90, 0, 0)
  | move(-0.30, 0, 0.115)
  | mat("gold", color=(1.0, 0.76, 0.11), metallic=0.95, roughness=0.24, emissive=(0.35, 0.24, 0.04), emissive_strength=0.55)
pedestal = cyl(0.30, 0.10, segs=28, at=(0, 0, 0.05))
  | mat("pedestal", color=(0.05, 0.08, 0.20), metallic=0.4, roughness=0.35)
trim = torus(0.295, 0.016)
  | move(0, 0, 0.10)
  | mat("gold", color=(1.0, 0.76, 0.11), metallic=0.95, roughness=0.24)
base = cyl(0.36, 0.035, segs=28, at=(0, 0, 0.0175))
  | mat("pedestal", color=(0.05, 0.08, 0.20), metallic=0.4, roughness=0.35)
`;
}

const KITS = {
  keeper: {
    label: 'KEEPER', shirt: 0x19d37a, band: 0x101418, shorts: 0x101418,
    socks: 0x19d37a, skin: 0x6e4525, hair: 0x120d0a, gloves: true,
  },
  shooter: {
    label: 'SHOOTER (GBFC home)', shirt: 0xffc21c, band: 0x0d1440, shorts: 0x14181f,
    socks: 0xffc21c, skin: 0xc98d5f, hair: 0x1c1410, gloves: false,
  },
  away: {
    label: 'AZUL SC away', shirt: 0x2456e6, band: 0xf2f4f8, shorts: 0xf2f4f8,
    socks: 0x2456e6, skin: 0x8a5a34, hair: 0x0d0a08, gloves: false,
  },
};

for (const [name, kit] of Object.entries(KITS)) {
  const scriptPath = join(here, `${name}.sculta`);
  writeFileSync(scriptPath, figureScript(kit));
  const out = join(here, '..', 'game', 'assets', `${name}.glb`);
  const res = execFileSync(sculta, ['eval', '--strict', '--critique', '--scene', '--out', out, scriptPath], { encoding: 'utf8' });
  console.log(`== ${name}: ${res.trim().split('\n').slice(0, 3).join(' | ')}`);
}
{
  const scriptPath = join(here, 'trophy.sculta');
  writeFileSync(scriptPath, trophyScript());
  const out = join(here, '..', 'game', 'assets', 'trophy.glb');
  const res = execFileSync(sculta, ['eval', '--strict', '--critique', '--scene', '--out', out, scriptPath], { encoding: 'utf8' });
  console.log(`== trophy: ${res.trim().split('\n').slice(0, 3).join(' | ')}`);
}
