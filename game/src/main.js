// GOLDEN BOOT: Penalty Nights — entry point. Wires the rules (world.js), the
// stage (render.js), the broadcast layer (hud.js) and the controls (input.js)
// into one shootout: aim with the mouse, hold to charge, release to strike.
// With ?shot=<scene> it stages a screenshot scene instead of playing.

import { AIM_ZONES, HOME_KEEPER } from './config.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createStage } from './render.js';
import { stageShotScene } from './shots.js';
import {
  PHASE_AIM,
  PHASE_OVER,
  RESULT_GOAL,
  RESULT_MISSED,
  advanceMatch,
  createMatch,
  currentKeeper,
  keeperDecision,
  keeperLevelForKick,
  kickLabel,
  matchClock,
  resolveAwayKick,
  resolveKick,
} from './world.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const canvas = document.getElementById('game');
const hud = createHud();
const stage = createStage(canvas, hud);
const match = createMatch(seed);

function syncHud() {
  hud.setScore(match.homeScore, match.awayScore, matchClock(match), kickLabel(match));
  hud.setStreak(match.streak);
  const levelIndex = keeperLevelForKick(match.kickIndex);
  // On Azul's turn the card names the home keeper they are shooting at;
  // on the player's turn it names the Azul keeper guarding the goal.
  if (match.turn === 'away') hud.setKeeper(HOME_KEEPER.name, levelIndex);
  else hud.setKeeper(currentKeeper(match).name, levelIndex);
  hud.setLog(match.log);
  stage.stadium.updateLed(
    'GOLDEN BOOT',
    `GBFC ${match.homeScore} — ${match.awayScore} AZUL`,
    match.turn === 'away'
      ? `${matchClock(match)}' · ${kickLabel(match)} · AZUL TO KICK`
      : `${matchClock(match)}' · ${kickLabel(match)} · KEEPER READ ${Math.round(currentKeeper(match).readChance * 100)}%`,
  );
}

function nearestZoneIndex(x, y) {
  let best = 0;
  let bestDist = Infinity;
  AIM_ZONES.forEach((zone, i) => {
    const zx = zone.x * 3.66;
    const zy = zone.y * 2.44;
    const d = (zx - x) * (zx - x) + (zy - y) * (zy - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

/**
 * After any kick's verdict: advance the match, then either blow the final
 * whistle, hand the round to Azul for their kick, or reset for the player's
 * next kick.
 */
function afterVerdict() {
  const wasSuddenDeath = match.suddenDeath;
  advanceMatch(match);
  if (match.phase === PHASE_OVER) {
    stage.stageShot('end', {
      home: match.homeScore,
      away: match.awayScore,
      clock: 90,
      label: 'FULL TIME',
    });
    hud.showEnd({
      won: match.winner === 'home',
      trophy: match.trophy,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      points: match.points,
      goals: match.goals,
      bestStreak: match.bestStreak,
    });
    syncHud();
    return;
  }
  if (match.turn === 'away') {
    runAwayKick();
    return;
  }
  stage.beginAim();
  match.phase = PHASE_AIM;
  input.setEnabled(true);
  hud.setHint(match.suddenDeath && !wasSuddenDeath
    ? 'SUDDEN DEATH — first split pair wins it. Aim, hold, release!'
    : 'Aim with the mouse — hold to charge, release to strike.');
  syncHud();
}

/** Azul's kick in the round: simulated by the rules, animated on the stage. */
function runAwayKick() {
  syncHud();
  hud.setHint(match.suddenDeath
    ? 'SUDDEN DEATH — Azul step up. Wallace must stand tall!'
    : 'Azul step up — Wallace guards your goal…');
  const kick = resolveAwayKick(match);
  match.phase = 'flight';
  stage.playAwayKick(kick, (done) => {
    if (done.result === RESULT_GOAL) hud.showBanner('AZUL GOAL!', 'missed');
    else if (done.result === RESULT_MISSED) hud.showBanner('WIDE!', 'saved');
    else hud.showBanner('DENIED!', 'saved');
    syncHud();
    window.setTimeout(afterVerdict, 1500);
  });
}

const input = createInput(canvas, {
  onChargeStart() {
    hud.setHint('');
  },
  onShoot(power) {
    if (match.phase !== PHASE_AIM) return;
    const aim = input.aimInMetres();
    const keeper = keeperDecision(match, nearestZoneIndex(aim.x, aim.y));
    const kick = resolveKick(match, aim.x, aim.y, power, keeper);
    match.phase = 'flight';
    input.setEnabled(false);
    hud.setPower(false, 0);
    syncHud();
    stage.playKick(kick, (done) => {
      if (done.result === RESULT_GOAL) hud.showBanner(`GOAL! +${done.pointsEarned} PTS`, 'goal');
      else if (done.result === RESULT_MISSED) hud.showBanner('MISSED!', 'missed');
      else hud.showBanner('SAVED!', 'saved');
      syncHud();
      window.setTimeout(afterVerdict, 1500);
    });
  },
});

document.getElementById('titleScreen').addEventListener('click', () => {
  if (match.phase !== 'title') return;
  hud.showTitle(false);
  match.phase = PHASE_AIM;
  stage.beginAim();
  input.setEnabled(true);
  hud.setHint('Aim with the mouse — hold to charge, release to strike.');
  syncHud();
});
document.getElementById('endScreen').addEventListener('click', () => {
  window.location.reload();
});

let last = performance.now();
let elapsed = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (shotName) {
    stage.snapCamera(elapsed);
    stage.frame(0, elapsed, null);
  } else {
    if (input.input.charging) hud.setPower(true, input.chargeFraction(now));
    const aim = input.aimInMetres();
    stage.frame(dt, elapsed, {
      x: aim.x,
      y: aim.y,
      visible: match.phase === PHASE_AIM,
    });
  }
  window.requestAnimationFrame(loop);
}

if (shotName) {
  // Wait for the GLB actors, then stage and render the frozen scene
  // synchronously a few times (headless browsers throttle timers and
  // animation frames, so readiness must not wait on either), then flag the
  // screenshot harness.
  stage.ready.then(() => {
    stageShotScene(shotName, stage, hud);
    for (let i = 0; i < 4; i += 1) {
      stage.snapCamera(i * 0.016);
      stage.frame(0, i * 0.016, null);
    }
    window.__gbReady = true;
  });
} else {
  hud.showTitle(true);
  syncHud();
  // Only live play animates on the frame loop; a staged screenshot scene is
  // frozen (rendered synchronously above) and must leave the main thread
  // idle so the screenshot harness can talk to the page.
  window.requestAnimationFrame(loop);
}
