// The broadcast layer: every DOM element over the 3D picture — the TV-style
// scorebug with the match clock, the streak flame, the keeper card, the power
// meter, the aim reticle, the big verdict banners, the match-log ticker and
// the title / full-time screens. Styling lives in index.html; this module
// only fills and toggles.

function el(id) {
  return document.getElementById(id);
}

export function createHud() {
  const scorebug = el('scorebug');
  const homeScore = el('homeScore');
  const awayScore = el('awayScore');
  const clockEl = el('matchClock');
  const kickEl = el('kickLabel');
  const streakEl = el('streakBadge');
  const keeperEl = el('keeperCard');
  const powerWrap = el('powerWrap');
  const powerFill = el('powerFill');
  const reticle = el('reticle');
  const banner = el('banner');
  const ticker = el('ticker');
  const hint = el('hint');
  const titleScreen = el('titleScreen');
  const endScreen = el('endScreen');
  let bannerTimer = 0;

  return {
    /** Refresh the scorebug from match state. */
    setScore(home, away, clockMinutes, label) {
      homeScore.textContent = String(home);
      awayScore.textContent = String(away);
      clockEl.textContent = `${clockMinutes}'`;
      kickEl.textContent = label;
      scorebug.classList.add('live');
    },
    /** Show the scoring streak flame (hidden at streak 0 and 1). */
    setStreak(streak) {
      if (streak >= 2) {
        streakEl.textContent = `STREAK x${streak}`;
        streakEl.classList.add('show');
      } else {
        streakEl.classList.remove('show');
      }
    },
    /** Name the keeper guarding this kick and his level. */
    setKeeper(name, levelIndex) {
      keeperEl.textContent = `KEEPER · ${'★'.repeat(levelIndex + 1)} ${name}`;
    },
    /** Charge meter: visible while charging, fill 0..1, red zone past 0.92. */
    setPower(visible, fraction) {
      powerWrap.classList.toggle('show', visible);
      if (visible) powerFill.style.width = `${Math.round(fraction * 100)}%`;
    },
    /** Move the aim reticle in page pixels (null hides it). */
    setReticle(x, y, visible) {
      reticle.style.transform = `translate(${x}px, ${y}px)`;
      reticle.classList.toggle('show', visible);
    },
    /** Flash a big centre banner: GOAL!, SAVED!, SUDDEN DEATH… */
    showBanner(text, kind) {
      banner.textContent = text;
      banner.className = `show ${kind || ''}`;
      window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => banner.classList.remove('show'), 1500);
    },
    /** Pin a banner on screen with no fade (staged screenshot scenes). */
    pinBanner(text, kind) {
      window.clearTimeout(bannerTimer);
      banner.textContent = text;
      banner.className = `show ${kind || ''}`;
    },
    /** The match log ticker: newest line first. */
    setLog(lines) {
      ticker.innerHTML = lines.map((line) => `<div>${line}</div>`).join('');
    },
    /** One-line instruction under the action. */
    setHint(text) {
      hint.textContent = text;
    },
    showTitle(visible) {
      titleScreen.classList.toggle('show', visible);
    },
    /** Full-time screen with the shootout breakdown. */
    showEnd({ won, trophy, homeScore, awayScore, points, goals, bestStreak }) {
      el('endTitle').textContent = trophy ? 'GOLDEN BOOT CHAMPIONS!' : won ? 'SHOOTOUT WON!' : 'FULL TIME — AZUL TAKE IT';
      el('endScore').textContent = `GBFC ${homeScore} — ${awayScore} AZUL`;
      el('endBreakdown').innerHTML = [
        `<div><span>Match points</span><b>${points}</b></div>`,
        `<div><span>Goals scored</span><b>${goals}</b></div>`,
        `<div><span>Best streak</span><b>x${bestStreak}</b></div>`,
        `<div><span>Trophy line</span><b>${trophy ? 'CLEARED' : '550 PTS'}</b></div>`,
      ].join('');
      endScreen.classList.add('show');
    },
    hideEnd() {
      endScreen.classList.remove('show');
    },
  };
}
