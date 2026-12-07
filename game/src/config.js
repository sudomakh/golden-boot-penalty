// GOLDEN BOOT: Penalty Nights — tuning constants for the shootout.
// Everything the match rules need lives here: the two clubs, the five-kick
// format, the match clock, the keeper difficulty ladder and the scoring table.

export const CLUB_HOME = {
  name: 'GOLDEN BOOT FC',
  short: 'GBFC',
  shirt: 0xffc21c,
  shorts: 0x14181f,
  socks: 0xffc21c,
  skin: 0xc98d5f,
};

export const CLUB_AWAY = {
  name: 'AZUL SC',
  short: 'AZUL',
  shirt: 0x2456e6,
  shorts: 0xf2f4f8,
  socks: 0x2456e6,
  skin: 0x8a5a34,
};

export const KEEPER_KIT = {
  shirt: 0x19d37a,
  shorts: 0x101418,
  socks: 0x19d37a,
  skin: 0x6e4525,
};

/** Regulation shootout length in rounds (each round: one kick per club). */
export const REGULATION_KICKS = 5;
/** Each round moves the match clock this many minutes; the fifth round lands on 90'. */
export const MINUTES_PER_KICK = 18;
/** Points for a goal before the streak multiplier is applied. */
export const POINTS_PER_GOAL = 100;
/** Extra points per step of the current scoring streak. */
export const POINTS_PER_STREAK_STEP = 25;
/** Points needed, on top of winning, to lift the Golden Boot trophy. */
export const TROPHY_POINTS = 550;

/**
 * The keeper difficulty ladder. `readChance` is how often the keeper guesses
 * the shooter's true zone; `diveSpeed` scales his dive; `reach` is the radius
 * around his dive target that still counts as a save.
 */
export const KEEPER_LEVELS = [
  { name: 'ROOKIE RAMOS', readChance: 0.25, diveSpeed: 0.8, reach: 0.85 },
  { name: 'PRO PIOTR', readChance: 0.5, diveSpeed: 1.0, reach: 1.05 },
  { name: 'WORLD-CLASS WEMBLEY', readChance: 0.72, diveSpeed: 1.2, reach: 1.25 },
];

/**
 * Golden Boot FC's own keeper, who guards the goal when Azul take their
 * kicks. He plays at the same tier as Azul's keeper in the same round (the
 * KEEPER_LEVELS ladder), so a shootout — sudden death included — is decided
 * by the takers, not by one goal being softer to beat.
 */
export const HOME_KEEPER = { name: 'BRICK WALLACE' };

/** The nine aim zones of the goal mouth, as fractions of width and height. */
export const AIM_ZONES = [
  { x: -0.78, y: 0.78 }, { x: 0, y: 0.82 }, { x: 0.78, y: 0.78 },
  { x: -0.82, y: 0.45 }, { x: 0, y: 0.42 }, { x: 0.82, y: 0.45 },
  { x: -0.8, y: 0.14 }, { x: 0, y: 0.1 }, { x: 0.8, y: 0.14 },
];

/** Goal mouth dimensions in metres (real goal: 7.32 x 2.44). */
export const GOAL_WIDTH = 7.32;
export const GOAL_HEIGHT = 2.44;
/** Penalty spot distance from the goal line, in metres. */
export const SPOT_DISTANCE = 11;
