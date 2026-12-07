// The shootout itself: match state, the kick-by-kick state machine, the keeper
// AI's guess, scoring with streaks and combos, sudden death and the final
// whistle. Pure rules — no rendering — so the renderer only animates verdicts
// this module has already reached.

import {
  AIM_ZONES,
  GOAL_HEIGHT,
  GOAL_WIDTH,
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
 * Create a fresh match. The home club (the player) shoots; every kick either
 * scores for the home club or counts for the away club, whose keeper guards
 * the goal. After REGULATION_KICKS kicks the higher score wins; a tie goes to
 * sudden death, one kick at a time, until a kick breaks it.
 */
export function createMatch(seed) {
  return {
    random: createRandom(seed),
    phase: PHASE_TITLE,
    kickIndex: 0,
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

/** Match clock in whole minutes: 18' per kick, 90' at the fifth. */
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
 * The keeper AI picks the zone he will dive to. With `readChance` he reads the
 * shooter's true aim zone; otherwise he guesses a neighbouring zone. His dive
 * lands with a small error that shrinks as his level rises.
 */
export function keeperDecision(match, aimZoneIndex) {
  const level = currentKeeper(match);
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

/**
 * Resolve one kick. `aimX`/`aimY` are the ball's target in goal-mouth metres
 * (x across, y up, goal centre is 0,0 — the caller converts from its aim UI);
 * `power` is 0..1. Overpowered shots (power > 0.92) can balloon over the bar;
 * shots aimed outside the frame miss; the keeper saves anything that finishes
 * within his reach of his dive target.
 */
export function resolveKick(match, aimX, aimY, power, keeper) {
  const halfW = GOAL_WIDTH / 2;
  const wild = power > 0.92 ? (power - 0.92) * 6 : 0;
  const ballX = aimX + (match.random() * 2 - 1) * wild * 0.4;
  const ballY = aimY + wild * match.random() * 0.9;
  let result;
  if (ballX < -halfW || ballX > halfW || ballY > GOAL_HEIGHT || ballY < 0) {
    result = RESULT_MISSED;
  } else {
    const dx = ballX - keeper.targetX;
    const dy = ballY - keeper.targetY;
    result = Math.hypot(dx, dy) <= keeper.reach ? RESULT_SAVED : RESULT_GOAL;
  }

  const kick = {
    index: match.kickIndex,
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
    match.awayScore += 1;
    match.streak = 0;
    kick.pointsEarned = 0;
    logLine(match, result === RESULT_SAVED
      ? `SAVED! ${kick.keeperName} reads it all the way.`
      : 'MISSED! It sails away from the frame.');
  }
  return kick;
}

/**
 * Advance after a verdict: either the next kick, sudden death, or the final
 * whistle. Returns the new phase.
 */
export function advanceMatch(match) {
  match.kickIndex += 1;
  if (match.kickIndex < REGULATION_KICKS) {
    match.phase = PHASE_AIM;
    return match.phase;
  }
  if (match.homeScore === match.awayScore) {
    if (!match.suddenDeath) {
      match.suddenDeath = true;
      logLine(match, 'Level at 90 minutes — SUDDEN DEATH. Next kick wins it.');
    }
    match.phase = PHASE_AIM;
    return match.phase;
  }
  match.phase = PHASE_OVER;
  match.winner = match.homeScore > match.awayScore ? 'home' : 'away';
  match.trophy = match.winner === 'home' && match.points >= TROPHY_POINTS;
  logLine(match, match.winner === 'home'
    ? `FULL TIME: Golden Boot FC take the shootout ${match.homeScore}–${match.awayScore}!`
    : `FULL TIME: Azul SC edge the shootout ${match.awayScore}–${match.homeScore}.`);
  return match.phase;
}
