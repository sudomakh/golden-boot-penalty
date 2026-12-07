// The three.js stage: builds the stadium and the actors, choreographs the
// cameras (title wide, broadcast aim view, flight follow, celebration and
// full-time orbit), and animates every kick the rules module has resolved —
// run-up, strike, ball flight, the keeper's dive and the verdict settle.
// The footballers are Sculta-modelled GLB figures loaded at boot (see
// players.js); `stage.ready` resolves once they are on the pitch.

import * as THREE from 'three';
import {
  AIM_ZONES,
  CLUB_AWAY,
  CLUB_HOME,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  KEEPER_KIT,
  SPOT_DISTANCE,
} from './config.js';
import { GOAL_Z, buildStadium } from './stadium.js';
import {
  loadFigureAssets,
  makeBall,
  makeFigure,
  makeFootballer,
  poseCelebrate,
  poseIdle,
  poseKeeperDive,
  poseKeeperReady,
  poseRun,
  poseStrike,
} from './players.js';
import { RESULT_GOAL, RESULT_SAVED } from './world.js';

const SPOT = { x: 0, z: GOAL_Z + SPOT_DISTANCE };
const RUNUP_START_Z = SPOT.z + 4.6;
const FLIGHT_SECONDS = 0.42;
const VERDICT_SECONDS = 1.5;

function lerp(a, b, t) {
  return a + (b - a) * t;
}
function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function createStage(canvas, hud) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 500);
  const stadium = buildStadium(scene);

  const ballKit = makeBall();
  scene.add(ballKit.group);

  // The keeper's "brain": a hologram heat grid over the goal mouth during
  // the aim and flight beats — hot zones are where he expects the shot.
  const holo = new THREE.Group();
  {
    const heat = [0.95, 0.55, 0.95, 0.8, 0.3, 0.8, 0.9, 0.45, 0.9];
    const cool = new THREE.Color(0x19d3ff);
    const hot = new THREE.Color(0xff3d8a);
    heat.forEach((h, i) => {
      const zone = AIM_ZONES[i];
      const mat = new THREE.MeshBasicMaterial({
        color: cool.clone().lerp(hot, h),
        transparent: true,
        opacity: 0.13 + h * 0.33,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cell = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_WIDTH / 3 - 0.07, GOAL_HEIGHT / 3 - 0.07), mat);
      cell.position.set(zone.x * (GOAL_WIDTH / 2), zone.y * GOAL_HEIGHT, GOAL_Z + 0.07);
      cell.userData.baseOpacity = mat.opacity;
      holo.add(cell);
    });
  }
  holo.visible = false;
  scene.add(holo);

  // A warm spotlight that wakes up wherever the trophy is presented.
  const trophySpot = new THREE.SpotLight(0xffe9a8, 2.4, 40, 0.46, 0.5, 0);
  trophySpot.visible = false;
  scene.add(trophySpot, trophySpot.target);

  function presentTrophy(x, z, scale, rotY) {
    if (!trophy) return;
    trophy.visible = true;
    trophy.scale.setScalar(scale);
    trophy.position.set(x, 0, z);
    trophy.rotation.set(0, rotY, 0);
    trophySpot.visible = true;
    trophySpot.position.set(x, 7.5, z + 2.2);
    trophySpot.target.position.set(x, 0.6, z);
  }
  function hideTrophy() {
    if (trophy) trophy.visible = false;
    trophySpot.visible = false;
  }

  // Actors arrive asynchronously with the GLB assets; until then the stage
  // renders the empty stadium.
  let shooter = null;
  let keeper = null;
  let trophy = null;
  const goldMates = [];
  const azulLine = [];

  const ready = (async () => {
    try {
      const assets = await loadFigureAssets();
      shooter = makeFigure(assets.home);
      keeper = makeFigure(assets.keeper);
      for (let i = 0; i < 4; i += 1) goldMates.push(makeFigure(assets.home));
      for (let i = 0; i < 5; i += 1) azulLine.push(makeFigure(assets.away));
      trophy = assets.trophy;
      trophy.traverse((node) => { if (node.isMesh) node.castShadow = true; });
      trophy.visible = false;
      scene.add(trophy);
    } catch {
      // Fallback: the primitive men, so the game never ships an empty pitch.
      shooter = makeFootballer(CLUB_HOME);
      keeper = makeFootballer(KEEPER_KIT, { keeper: true });
      for (let i = 0; i < 4; i += 1) goldMates.push(makeFootballer(CLUB_HOME));
      for (let i = 0; i < 5; i += 1) azulLine.push(makeFootballer(CLUB_AWAY));
    }
    scene.add(shooter.group, keeper.group);
    for (const mate of goldMates) scene.add(mate.group);
    for (const player of azulLine) scene.add(player.group);
    placeForAim();
  })();

  const camGoal = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  let camMode = 'aim';
  let frozen = false;
  // `kicker`/`keeperActor` are whichever figures play out the current kick:
  // the home taker vs Azul's keeper, or (away kicks) an Azul taker vs a home
  // figure in goal. `away` marks Azul's kick of the round.
  const anim = {
    mode: 'idle', t: 0, kick: null, onSettled: null, verdictFired: false,
    kicker: null, keeperActor: null, away: false,
  };
  const ballFlight = { from: new THREE.Vector3(), to: new THREE.Vector3(), contact: new THREE.Vector3() };

  function placeForAim() {
    if (!shooter) return;
    shooter.group.position.set(0, 0, RUNUP_START_Z);
    shooter.group.rotation.set(0, Math.PI, 0);
    keeper.group.position.set(0, 0, GOAL_Z + 0.3);
    keeper.group.rotation.set(0, 0, 0);
    ballKit.group.scale.setScalar(1);
    ballKit.group.position.set(SPOT.x, 0.11, SPOT.z);
    goldMates.forEach((mate, i) => {
      mate.group.position.set(-4.5 + i * 3, 0, SPOT.z + 7.5 + (i % 2) * 1.6);
      mate.group.rotation.set(0, Math.PI, 0);
    });
    azulLine.forEach((player, i) => {
      player.group.position.set(14 + (i % 3) * 2.2, 0, -18 - Math.floor(i / 3) * 2.4);
      player.group.rotation.set(0, -Math.PI / 2, 0);
    });
    hideTrophy();
    stadium.bulgeNet(0);
  }

  function desiredCamera(elapsed) {
    switch (camMode) {
      case 'title':
        // Hero shot: the taker large in the right third, room for the
        // left-aligned title block, the trophy low in the foreground.
        return { pos: [0.1, 1.85, 5.8], target: [0.55, 1.0, -1.2], fov: 40 };
      case 'end':
        return { pos: [Math.sin(elapsed * 0.08) * 30, 12, Math.cos(elapsed * 0.08) * 30 - 10], target: [0, 1, -20], fov: 46 };
      case 'celebrate':
        return { pos: [-5.2, 2.6, SPOT.z + 6.5], target: [0, 1.3, SPOT.z], fov: 46 };
      case 'flight':
        return { pos: [3.6, 3.0, -31.0], target: [-0.5, 1.2, GOAL_Z + 3], fov: 42 };
      default:
        // Aim view: tight enough that the goal fills ~40% of the frame
        // width, offset so the taker never covers the keeper.
        return { pos: [3.3, 2.45, -34.4], target: [-0.55, 1.0, GOAL_Z], fov: 38 };
    }
  }

  function applyCamera(elapsed, snap) {
    const want = desiredCamera(elapsed);
    const fov = want.fov || 46;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (snap) {
      camera.position.set(want.pos[0], want.pos[1], want.pos[2]);
    } else {
      camGoal.pos.set(want.pos[0], want.pos[1], want.pos[2]);
      const damp = frozen ? 1 : camMode === 'flight' ? 0.35 : 0.06;
      camera.position.lerp(camGoal.pos, damp);
    }
    camera.lookAt(want.target[0], want.target[1], want.target[2]);
  }

  /** Reset everyone for the next kick and return the camera to the aim view. */
  function beginAim() {
    frozen = false;
    anim.mode = 'idle';
    anim.kick = null;
    anim.away = false;
    camMode = 'aim';
    stadium.confetti.visible = false;
    placeForAim();
  }

  /** Shared kick-off: point the animation at a kicker/keeper pair and roll. */
  function beginKickAnim(kick, onSettled, kicker, keeperActor, away) {
    frozen = false;
    anim.mode = 'runup';
    anim.t = 0;
    anim.kick = kick;
    anim.onSettled = onSettled;
    anim.verdictFired = false;
    anim.kicker = kicker;
    anim.keeperActor = keeperActor;
    anim.away = away;
    ballFlight.from.set(SPOT.x, 0.11, SPOT.z);
    ballFlight.to.set(kick.aimX, Math.max(0.12, kick.aimY), GOAL_Z - 0.05);
    if (kick.result === RESULT_SAVED) {
      ballFlight.to.set(kick.keeper.targetX, Math.max(0.15, kick.keeper.targetY), GOAL_Z - 0.05);
    }
    ballFlight.contact.copy(ballFlight.to);
  }

  /**
   * Animate a resolved kick from world.resolveKick: run-up, strike, flight,
   * dive, then the verdict settle. `onSettled` fires once it is done.
   */
  function playKick(kick, onSettled) {
    beginKickAnim(kick, onSettled, shooter, keeper, false);
  }

  /**
   * Animate Azul's kick of the round (world.resolveAwayKick) at the same
   * goal with the roles swapped: an Azul taker runs up, a home figure keeps
   * goal, and the player's taker and Azul's keeper watch from the side.
   */
  function playAwayKick(kick, onSettled) {
    const azulTaker = azulLine[0];
    const homeKeeper = goldMates[0];
    azulTaker.group.position.set(0, 0, RUNUP_START_Z);
    azulTaker.group.rotation.set(0, Math.PI, 0);
    homeKeeper.group.position.set(0, 0, GOAL_Z + 0.3);
    homeKeeper.group.rotation.set(0, 0, 0);
    shooter.group.position.set(-4.5, 0, SPOT.z + 7.5);
    shooter.group.rotation.set(0, Math.PI, 0);
    keeper.group.position.set(5.6, 0, GOAL_Z + 1.6);
    keeper.group.rotation.set(0, -Math.PI / 2, 0);
    ballKit.group.scale.setScalar(1);
    ballKit.group.position.set(SPOT.x, 0.11, SPOT.z);
    stadium.confetti.visible = false;
    stadium.bulgeNet(0);
    hideTrophy();
    beginKickAnim(kick, onSettled, azulTaker, homeKeeper, true);
  }

  function animateKick(dt, elapsed) {
    const kick = anim.kick;
    anim.t += dt;
    if (anim.mode === 'runup') {
      const t = Math.min(1, anim.t / 0.62);
      anim.kicker.group.position.z = lerp(RUNUP_START_Z, SPOT.z + 0.55, easeOut(t));
      poseRun(anim.kicker, anim.t * 2.6);
      if (t >= 1) {
        anim.mode = 'strike';
        anim.t = 0;
      }
      return;
    }
    if (anim.mode === 'strike') {
      poseStrike(anim.kicker, Math.min(1, anim.t / 0.16));
      if (anim.t >= 0.16) {
        anim.mode = 'flight';
        anim.t = 0;
        camMode = 'flight';
      }
      return;
    }
    if (anim.mode === 'flight' || anim.mode === 'verdict') {
      const ft = Math.min(1, anim.t / FLIGHT_SECONDS);
      if (anim.mode === 'flight') {
        poseStrike(anim.kicker, 1);
        ballKit.group.position.lerpVectors(ballFlight.from, ballFlight.to, easeOut(ft));
        ballKit.group.position.y += Math.sin(ft * Math.PI) * 0.12;
        ballKit.ball.rotation.x -= dt * 18;
        const diveP = Math.min(1, ft * (kick.keeper.diveSpeed + 0.35));
        anim.keeperActor.group.position.x = lerp(0, kick.keeper.targetX * 0.66, easeOut(diveP));
        anim.keeperActor.group.position.y = Math.max(0, kick.keeper.targetY - 1.05) * 0.6 * easeOut(diveP);
        poseKeeperDive(anim.keeperActor, easeOut(diveP), Math.sign(kick.keeper.targetX) || 1);
        if (ft >= 1) {
          anim.mode = 'verdict';
          anim.t = 0;
          if (kick.result === RESULT_GOAL) {
            // Confetti rains for the home club's goals, not for Azul's.
            if (!anim.away) stadium.confetti.visible = true;
            camMode = 'celebrate';
          } else {
            camMode = 'aim';
          }
          if (anim.onSettled && !anim.verdictFired) {
            anim.verdictFired = true;
            anim.onSettled(kick);
          }
        }
        return;
      }
      // Verdict settle: scorer celebrates or slumps, keeper recovers, a saved
      // ball deflects away, a scored ball nestles in the net.
      const vt = anim.t;
      if (kick.result === RESULT_GOAL) {
        poseCelebrate(anim.kicker, elapsed);
        if (anim.away) {
          // Azul celebrate their goal; the beaten home keeper stays down.
          azulLine.forEach((player, i) => { if (player !== anim.kicker) poseCelebrate(player, elapsed + i * 0.4); });
          anim.keeperActor.group.rotation.z = 0.9;
        } else {
          goldMates.forEach((mate, i) => poseCelebrate(mate, elapsed + i * 0.4));
        }
        stadium.bulgeNet(Math.max(0, 1 - vt * 1.1));
        ballKit.group.position.z = Math.max(GOAL_Z - 1.25, ballKit.group.position.z - dt * 0.7);
        ballKit.group.position.y = Math.max(0.11, ballKit.group.position.y - dt * 0.55);
      } else if (kick.result === RESULT_SAVED) {
        poseIdle(anim.kicker, elapsed);
        anim.kicker.torso.rotation.x = 0.3;
        ballKit.group.position.x += dt * Math.sign(ballFlight.contact.x || 1) * 3.4;
        ballKit.group.position.y = Math.max(0.11, ballKit.group.position.y + dt * (vt < 0.3 ? 1.6 : -2.6));
        ballKit.group.position.z += dt * 2.2;
      } else {
        poseIdle(anim.kicker, elapsed);
        anim.kicker.torso.rotation.x = 0.3;
        ballKit.group.position.z -= dt * 5;
        ballKit.group.position.y += dt * 0.8;
      }
      stadium.rainConfetti(dt);
      if (vt >= VERDICT_SECONDS) {
        anim.mode = 'idle';
        anim.kick = null;
      }
    }
  }

  /**
   * Freeze a composed scene for a screenshot. `name` is title, play, goal or
   * end; `snap` carries the scorebug numbers to show on the LED board.
   */
  function stageShot(name, snap) {
    frozen = true;
    anim.mode = 'idle';
    anim.kick = null;
    if (name === 'title') stadium.updateLed('GOLDEN BOOT', 'PENALTY NIGHTS', 'NIGHT LEAGUE FINAL');
    else stadium.updateLed('GOLDEN BOOT', `GBFC ${snap.home} — ${snap.away} AZUL`, `${snap.clock}' · ${snap.label}`);
    hideTrophy();
    stadium.bulgeNet(0);
    if (name === 'title') {
      // Hero staging: taker large in the right third, ball at his feet, the
      // trophy spotlit low in the foreground, both squads as a backdrop.
      camMode = 'title';
      shooter.group.position.set(2.1, 0, -0.9);
      shooter.group.rotation.set(0, -0.4, 0);
      ballKit.group.position.set(1.45, 0.11, 0.15);
      keeper.group.position.set(4.8, 0, -3.6);
      keeper.group.rotation.set(0, 0.9, 0);
      goldMates.forEach((mate, i) => {
        mate.group.position.set(-5.5 + i * 2.0, 0, -9.5);
        mate.group.rotation.set(0, 0.35, 0);
      });
      azulLine.forEach((player, i) => {
        player.group.position.set(-4.5 + i * 2.0, 0, -12.5);
        player.group.rotation.set(0, Math.PI - 0.35, 0);
      });
      // No trophy on the title hero — it belongs to the win screen.
      return;
    }
    placeForAim();
    if (name === 'play') {
      camMode = 'flight';
      shooter.group.position.z = SPOT.z + 0.55;
      poseStrike(shooter, 0.8);
      // Keep the watching team-mates clear of the broadcast camera.
      goldMates.forEach((mate, i) => {
        mate.group.position.set(-7.5 + i * 5, 0, SPOT.z + 10);
        mate.group.rotation.set(0, Math.PI, 0);
      });
      ballFlight.to.set(-GOAL_WIDTH * 0.38, GOAL_HEIGHT * 0.85, GOAL_Z - 0.05);
      ballKit.group.position.lerpVectors(new THREE.Vector3(SPOT.x, 0.17, SPOT.z), ballFlight.to, 0.78);
      ballKit.group.scale.setScalar(1.35);
      keeper.group.position.x = -1.9;
      keeper.group.position.y = 0.55;
      poseKeeperDive(keeper, 0.92, -1);
      return;
    }
    if (name === 'goal') {
      camMode = 'celebrate';
      shooter.group.position.z = SPOT.z + 0.4;
      poseCelebrate(shooter, 1.2);
      goldMates.forEach((mate, i) => poseCelebrate(mate, 1.2 + i * 0.4));
      ballKit.group.position.set(-2.95, 0.32, GOAL_Z - 0.85);
      stadium.bulgeNet(0.8);
      stadium.confetti.visible = true;
      keeper.group.position.set(-1.8, 0, GOAL_Z + 0.3);
      keeper.group.rotation.z = 0.9;
      return;
    }
    // end: slow orbit over the pitch, both teams shaking hands at halfway,
    // the Golden Boot trophy on its pedestal in front of them.
    camMode = 'end';
    goldMates.forEach((mate, i) => {
      mate.group.position.set(-3 + i * 2, 0, -4);
      mate.group.rotation.set(0, 0.4, 0);
    });
    azulLine.forEach((player, i) => {
      player.group.position.set(-2 + i * 2, 0, -8);
      player.group.rotation.set(0, Math.PI - 0.4, 0);
    });
    shooter.group.position.set(0.4, 0, -6);
    keeper.group.position.set(-0.8, 0, -6);
    ballKit.group.position.set(0, 0.11, -6.8);
    presentTrophy(2.6, -5.2, 2.6, -0.6);
  }

  const aimVector = new THREE.Vector3();

  /** Render one frame. `aim` (optional) is the live aim point in metres. */
  function frame(dt, elapsed, aim) {
    const width = canvas.clientWidth || 1280;
    const height = canvas.clientHeight || 720;
    if (canvas.width !== Math.round(width * renderer.getPixelRatio())) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    if (shooter) {
      if (anim.kick) animateKick(dt, elapsed);
      else if (!frozen && anim.mode === 'idle' && camMode !== 'title' && camMode !== 'end') {
        poseIdle(shooter, elapsed);
        poseKeeperReady(keeper, elapsed);
        goldMates.forEach((mate, i) => poseIdle(mate, elapsed + i * 0.7));
        azulLine.forEach((player, i) => poseIdle(player, elapsed + i * 0.5));
      }
    }

    // The hologram is Azul's keeper's brain — it comes down for Azul's kicks.
    holo.visible = !!shooter && !anim.away && (camMode === 'aim' || camMode === 'flight');
    if (holo.visible) {
      const pulse = 0.9 + 0.1 * Math.sin(elapsed * 3);
      holo.children.forEach((cell) => { cell.material.opacity = cell.userData.baseOpacity * pulse; });
    }
    if (trophy && trophy.visible && camMode === 'end') trophy.rotation.y += dt * 0.6;
    applyCamera(elapsed, false);

    if (aim && aim.visible) {
      aimVector.set(aim.x, aim.y, GOAL_Z);
      aimVector.project(camera);
      const px = (aimVector.x * 0.5 + 0.5) * width;
      const py = (-aimVector.y * 0.5 + 0.5) * height;
      hud.setReticle(px, py, true);
    } else {
      hud.setReticle(0, 0, false);
    }
    renderer.render(scene, camera);
  }

  /** Snap the camera straight to a mode's viewpoint (used by screenshots). */
  function snapCamera(elapsed) {
    applyCamera(elapsed, true);
  }

  return { beginAim, playKick, playAwayKick, stageShot, frame, snapCamera, stadium, ready };
}
