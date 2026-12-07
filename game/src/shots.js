// Staged scenes for the screenshots (?shot=title|play|goal|end). Each one
// arranges the real actors and the real HUD into a composed frame — the same
// code paths a live match uses, frozen at the money moment.

import { KEEPER_LEVELS } from './config.js';

/**
 * Stage the named scene on `stage` with the broadcast layer set to match.
 * `snap` numbers feed both the LED board and the scorebug.
 */
export function stageShotScene(name, stage, hud) {
  if (name === 'play') {
    // Rounds 1-2: the player scored both (100 + 125 = streak x2) and Wallace
    // denied Azul both times — 2-0, and the round-3 kick is in flight.
    const snap = { home: 2, away: 0, clock: 54, label: 'KICK 3 OF 5' };
    stage.stageShot('play', snap);
    hud.setScore(2, 0, 54, 'KICK 3 OF 5');
    hud.setStreak(2);
    hud.setKeeper(KEEPER_LEVELS[1].name, 1);
    hud.setLog([
      'GOAL! Curled inside the far post — +125 pts, streak x2.',
      'DENIED! Brick Wallace beats Azul\'s strike away.',
      'GOAL! Low and hard to open the scoring — +100 pts.',
      'DENIED! Wallace reads Azul\'s first kick all the way.',
    ]);
    hud.setHint('');
    return;
  }
  if (name === 'goal') {
    // Round 1: Ramos saved the opener, Wallace denied Azul. Round 2: both
    // clubs scored (1-1). Round 3: player scored, Wallace denied Azul (2-1).
    // The round-4 kick has just gone in for streak x3 — 3-1, Azul yet to kick.
    const snap = { home: 3, away: 1, clock: 72, label: 'KICK 4 OF 5' };
    stage.stageShot('goal', snap);
    hud.setScore(3, 1, 72, 'KICK 4 OF 5');
    hud.setStreak(3);
    hud.setKeeper(KEEPER_LEVELS[1].name, 1);
    hud.pinBanner('GOAL! +150 PTS', 'goal');
    hud.setLog([
      'GOAL! Off the underside of the bar — +150 pts, streak x3.',
      'DENIED! Brick Wallace palms Azul\'s best strike away.',
      'GOAL! Curled inside the far post — +125 pts, streak x2.',
      'GOAL — AZUL. Their one strike that beat Wallace.',
      'GOAL! Low drive inside the near post — +100 pts.',
      'SAVED! Rookie Ramos guessed right on kick one.',
    ]);
    hud.setHint('');
    return;
  }
  if (name === 'end') {
    // The player scored four straight (100+125+150+175 = 550, streak x4)
    // before Wembley saved the fifth; Azul converted only one of their five
    // against Wallace: 4-1 at full time, exactly on the trophy line.
    const snap = { home: 4, away: 1, clock: 90, label: 'FULL TIME' };
    stage.stageShot('end', snap);
    hud.setScore(4, 1, 90, 'FULL TIME');
    hud.setStreak(0);
    hud.setKeeper(KEEPER_LEVELS[2].name, 2);
    hud.showEnd({ won: true, trophy: true, homeScore: 4, awayScore: 1, points: 550, goals: 4, bestStreak: 4 });
    hud.setLog(['FULL TIME: Golden Boot FC take the shootout 4–1!']);
    hud.setHint('');
    return;
  }
  // title
  const snap = { home: 0, away: 0, clock: 0, label: 'KICK 1 OF 5' };
  stage.stageShot('title', snap);
  hud.setScore(0, 0, 0, 'KICK 1 OF 5');
  hud.setKeeper(KEEPER_LEVELS[0].name, 0);
  hud.showTitle(true);
  hud.setHint('');
}
