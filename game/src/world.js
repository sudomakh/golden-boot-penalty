// The shootout itself: match state, the kick-by-kick state machine, the keeper
// AI's guess, scoring with streaks and combos, sudden death and the final
// whistle. Pure rules — no rendering — so the renderer only animates verdicts
// this module has already reached.

import {
  AIM_ZONES,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  HOME_KEEPER,
  KEEPER_LEVELS,
  MINUTES_PER_KICK,
  POINTS_PER_GOAL,
  POINTS_PER_STREAK_STEP,
  REGULATION_KICKS,
  TROPHY_POINTS,
} from './config.js';
import { createRandom, randomPick } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_AIM = 'aim';
export const PHASE_CHARGE = 'charge';
export const PHASE_FLIGHT = 'flight';
export const PHASE_VERDICT = 'verdict';
export const PHASE_OVER = 'over';

export const RESULT_GOAL = 'goal';
export const RESULT_SAVED = 'saved';
export const RESULT_MISSED = 'missed';

/** Which keeper level guards the net on a given kick (0-based kick index). */
export function keeperLevelForKick(kickIndex) {
  if (kickIndex < 2) return 0;
  if (kickIndex < 4) return 1;
  return 2;
}

/**
 * Create a fresh match. A shootout of traded kicks: in every round the home
 * club (the player) shoots first against Azul's keeper, then Azul shoot
 * against the home keeper, Brick Wallace. Scores are the goals each club
 * actually scores, so after REGULATION_KICKS rounds a tie is genuinely
 * possible — a tie goes to sudden-death rounds, one traded pair at a time,
 * until a pair ends with the scores split.
 */
export function createMatch(seed) {
  return {
    random: createRandom(seed),
    phase: PHASE_TITLE,
    kickIndex: 0,
    turn: 'home',
    homeScore: 0,
    awayScore: 0,
    points: 0,
    streak: 0,
    bestStreak: 0,
    goals: 0,
    suddenDeath: false,
    winner: null,
    trophy: false,
    lastResult: null,
    lastKick: null,
    log: [],
  };
}

/** Match clock in whole minutes: 18' per round, 90' at the fifth. */
export function matchClock(match) {
  return Math.min(90, match.kickIndex * MINUTES_PER_KICK + (match.phase === PHASE_TITLE ? 0 : MINUTES_PER_KICK));
}

/** The keeper level guarding the current kick. */
export function currentKeeper(match) {
  return KEEPER_LEVELS[keeperLevelForKick(match.kickIndex)];
}

/** Human label for the current kick, e.g. "KICK 3 OF 5" or "SUDDEN DEATH". */
export function kickLabel(match) {
  if (match.suddenDeath) return 'SUDDEN DEATH';
  return `KICK ${Math.min(match.kickIndex + 1, REGULATION_KICKS)} OF ${REGULATION_KICKS}`;
}

function logLine(match, line) {
  match.log.unshift(line);
  if (match.log.length > 5) match.log.length = 5;
}

/**
 * A keeper picks the zone he will dive to. With `readChance` he reads the
 * shooter's true aim zone; otherwise he guesses a zone at random. His dive
 * lands with a small error that shrinks as his read chance rises.
 */
export function keeperDecisionFor(match, aimZoneIndex, level) {
  const read = match.random() < level.readChance;
  const zoneIndex = read ? aimZoneIndex : randomPick(match.random, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const zone = AIM_ZONES[zoneIndex];
  const error = (1 - level.readChance) * 0.35;
  return {
    zoneIndex,
    read,
    targetX: zone.x * (GOAL_WIDTH / 2) + (match.random() * 2 - 1) * error,
    targetY: zone.y * GOAL_HEIGHT + (match.random() * 2 - 1) * error * 0.5,
    diveSpeed: level.diveSpeed,
    reach: level.reach,
  };
}

/** Azul's keeper decides against the player's aim, at the round's level. */
export function keeperDecision(match, aimZoneIndex) {
  return keeperDecisionFor(match, aimZoneIndex, currentKeeper(match));
}

/** Judge a finished ball position against a keeper's dive: goal, save or miss. */
function judgeShot(ballX, ballY, keeper) {
  const halfW = GOAL_WIDTH / 2;
  if (ballX < -halfW || ballX > halfW || ballY > GOAL_HEIGHT || ballY < 0) {
    return RESULT_MISSED;
  }
  const dx = ballX - keeper.targetX;
  const dy = ballY - keeper.targetY;
  return Math.hypot(dx, dy) <= keeper.reach ? RESULT_SAVED : RESULT_GOAL;
}

/**
 * Resolve one kick. `aimX`/`aimY` are the ball's target in goal-mouth metres
 * (x across, y up, goal centre is 0,0 — the caller converts from its aim UI);
 * `power` is 0..1. Overpowered shots (power > 0.92) can balloon over the bar;
 * shots aimed outside the frame miss; the keeper saves anything that finishes
 * within his reach of his dive target.
 */
export function resolveKick(match, aimX, aimY, power, keeper) {
  const wild = power > 0.92 ? (power - 0.92) * 6 : 0;
  const ballX = aimX + (match.random() * 2 - 1) * wild * 0.4;
  const ballY = aimY + wild * match.random() * 0.9;
  const result = judgeShot(ballX, ballY, keeper);

  const kick = {
    index: match.kickIndex,
    side: 'home',
    result,
    aimX: ballX,
    aimY: ballY,
    power,
    keeper,
    keeperName: currentKeeper(match).name,
  };
  match.lastKick = kick;
  match.lastResult = result;

  if (result === RESULT_GOAL) {
    match.homeScore += 1;
    match.goals += 1;
    match.streak += 1;
    match.bestStreak = Math.max(match.bestStreak, match.streak);
    const earned = POINTS_PER_GOAL + (match.streak - 1) * POINTS_PER_STREAK_STEP;
    match.points += earned;
    kick.pointsEarned = earned;
    logLine(match, `GOAL! Top-bin strike beats ${kick.keeperName} — +${earned} pts, streak x${match.streak}.`);
  } else {
    // A saved or missed home kick is simply no goal — Azul score only from
    // their own kicks now, never from the player's failures.
    match.streak = 0;
    kick.pointsEarned = 0;
    logLine(match, result === RESULT_SAVED
      ? `SAVED! ${kick.keeperName} reads it all the way.`
      : 'MISSED! It sails away from the frame.');
  }
  return kick;
}

/**
 * Resolve Azul's kick in the current round, fully simulated: their taker
 * picks a zone and strikes with club-level accuracy (an occasional balloon
 * over the bar included), and the home keeper Brick Wallace reads or guesses
 * like any keeper. Same geometry as the player's kicks. An Azul goal adds to
 * the away score; the player's streak and points are never touched.
 */
export function resolveAwayKick(match) {
  const zoneIndex = randomPick(match.random, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const zone = AIM_ZONES[zoneIndex];
  let ballX = zone.x * (GOAL_WIDTH / 2) + (match.random() * 2 - 1) * 0.38;
  let ballY = zone.y * GOAL_HEIGHT + (match.random() * 2 - 1) * 0.2;
  if (match.random() < 0.08) ballY += 1.1 + match.random() * 0.5; // skied it
  // Wallace plays at the round's keeper tier, same as Azul's keeper.
  const keeper = keeperDecisionFor(match, zoneIndex, KEEPER_LEVELS[keeperLevelForKick(match.kickIndex)]);
  const result = judgeShot(ballX, ballY, keeper);

  const kick = {
    index: match.kickIndex,
    side: 'away',
    result,
    aimX: ballX,
    aimY: ballY,
    power: 0.8,
    keeper,
    keeperName: HOME_KEEPER.name,
    pointsEarned: 0,
  };
  match.lastKick = kick;
  match.lastResult = result;

  if (result === RESULT_GOAL) {
    match.awayScore += 1;
    logLine(match, `GOAL — AZUL. Their taker beats ${HOME_KEEPER.name} into the corner.`);
  } else {
    logLine(match, result === RESULT_SAVED
      ? `DENIED! ${HOME_KEEPER.name} palms Azul's strike away.`
      : 'WIDE! Azul drag it past the post — no goal.');
  }
  return kick;
}

/** Blow the final whistle and settle winner and trophy. */
function finishMatch(match) {
  match.phase = PHASE_OVER;
  match.winner = match.homeScore > match.awayScore ? 'home' : 'away';
  match.trophy = match.winner === 'home' && match.points >= TROPHY_POINTS;
  logLine(match, match.winner === 'home'
    ? `FULL TIME: Golden Boot FC take the shootout ${match.homeScore}–${match.awayScore}!`
    : `FULL TIME: Azul SC edge the shootout ${match.awayScore}–${match.homeScore}.`);
  return match.phase;
}

/**
 * Advance after a verdict. Called once per kick: after the home kick it hands
 * the round to Azul; after Azul's kick the round is complete and the match
 * moves on — the next round, sudden death, or the final whistle. A round
 * boundary also ends the match early when the trailing club can no longer
 * catch up with the rounds left. In sudden death each traded pair is checked
 * the same way: a pair that ends split settles the shootout. Returns the new
 * phase.
 */
export function advanceMatch(match) {
  if (match.turn === 'home') {
    match.turn = 'away';
    match.phase = PHASE_AIM;
    return match.phase;
  }
  match.turn = 'home';
  match.kickIndex += 1;

  if (match.suddenDeath) {
    if (match.homeScore !== match.awayScore) return finishMatch(match);
    match.phase = PHASE_AIM;
    return match.phase;
  }
  if (match.kickIndex < REGULATION_KICKS) {
    const roundsLeft = REGULATION_KICKS - match.kickIndex;
    if (Math.abs(match.homeScore - match.awayScore) > roundsLeft) return finishMatch(match);
    match.phase = PHASE_AIM;
    return match.phase;
  }
  if (match.homeScore === match.awayScore) {
    match.suddenDeath = true;
    logLine(match, 'Level after five rounds — SUDDEN DEATH. First split pair wins it.');
    match.phase = PHASE_AIM;
    return match.phase;
  }
  return finishMatch(match);
}
