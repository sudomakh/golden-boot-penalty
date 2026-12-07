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
    const snap = { home: 2, away: 1, clock: 54, label: 'KICK 3 OF 5' };
    stage.stageShot('play', snap);
    hud.setScore(2, 1, 54, 'KICK 3 OF 5');
    hud.setStreak(2);
    hud.setKeeper(KEEPER_LEVELS[1].name, 1);
    hud.setLog([
      'GOAL! Curled inside the far post — +125 pts, streak x2.',
      'SAVED! Rookie Ramos guessed right on kick one.',
      'GOAL! Low and hard to open the scoring — +100 pts.',
    ]);
    hud.setHint('');
    return;
  }
  if (name === 'goal') {
    const snap = { home: 3, away: 1, clock: 72, label: 'KICK 4 OF 5' };
    stage.stageShot('goal', snap);
    hud.setScore(3, 1, 72, 'KICK 4 OF 5');
    hud.setStreak(3);
    hud.setKeeper(KEEPER_LEVELS[1].name, 1);
    hud.pinBanner('GOAL! +150 PTS', 'goal');
    hud.setLog([
      'GOAL! Off the underside of the bar — +150 pts, streak x3.',
      'GOAL! Curled inside the far post — +125 pts, streak x2.',
      'SAVED! Rookie Ramos guessed right on kick one.',
    ]);
    hud.setHint('');
    return;
  }
  if (name === 'end') {
    const snap = { home: 4, away: 2, clock: 90, label: 'FULL TIME' };
    stage.stageShot('end', snap);
    hud.setScore(4, 2, 90, 'FULL TIME');
    hud.setStreak(0);
    hud.setKeeper(KEEPER_LEVELS[2].name, 2);
    hud.showEnd({ won: true, trophy: true, homeScore: 4, awayScore: 2, points: 650, goals: 4, bestStreak: 4 });
    hud.setLog(['FULL TIME: Golden Boot FC take the shootout 4–2!']);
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
