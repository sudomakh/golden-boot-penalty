// Mouse and keyboard control for the kick: move the mouse to place the aim
// in the goal mouth, hold the button (or SPACE) to charge the power meter,
// release to strike. Arrow keys nudge the aim for keyboard-only players.

import { GOAL_HEIGHT, GOAL_WIDTH } from './config.js';

const HALF_W = GOAL_WIDTH / 2;

/**
 * Track the shooter's intent. `aimX` runs -1..1 across the goal mouth and
 * `aimY` 0..1 up it; both are converted to metres by `aimInMetres`.
 * Callbacks: onChargeStart, onShoot(power 0..1).
 */
export function createInput(canvas, { onChargeStart, onShoot }) {
  const input = {
    aimX: 0.3,
    aimY: 0.55,
    charging: false,
    power: 0,
    enabled: false,
  };
  let chargeStartedAt = 0;
  const CHARGE_MS = 1100;

  function beginCharge(now) {
    if (!input.enabled || input.charging) return;
    input.charging = true;
    input.power = 0;
    chargeStartedAt = now;
    onChargeStart();
  }
  function releaseCharge(now) {
    if (!input.charging) return;
    input.charging = false;
    const power = Math.min(1, (now - chargeStartedAt) / CHARGE_MS);
    input.power = power;
    onShoot(power);
  }

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    input.aimX = Math.max(-1.15, Math.min(1.15, (nx - 0.5) * 2.1));
    input.aimY = Math.max(-0.1, Math.min(1.12, (0.72 - ny) * 1.6));
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    beginCharge(performance.now());
  });
  window.addEventListener('pointerup', () => releaseCharge(performance.now()));
  window.addEventListener('keydown', (event) => {
    const step = 0.07;
    if (event.code === 'ArrowLeft') input.aimX = Math.max(-1.15, input.aimX - step);
    else if (event.code === 'ArrowRight') input.aimX = Math.min(1.15, input.aimX + step);
    else if (event.code === 'ArrowUp') input.aimY = Math.min(1.12, input.aimY + step);
    else if (event.code === 'ArrowDown') input.aimY = Math.max(-0.1, input.aimY - step);
    else if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) beginCharge(performance.now());
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') releaseCharge(performance.now());
  });

  return {
    input,
    /** Convert the normalised aim to metres in the goal mouth. */
    aimInMetres() {
      return { x: input.aimX * HALF_W, y: Math.max(0.05, input.aimY * GOAL_HEIGHT) };
    },
    /** Live charge fraction while the button is held. */
    chargeFraction(now) {
      if (!input.charging) return 0;
      return Math.min(1, (now - chargeStartedAt) / CHARGE_MS);
    },
    setEnabled(enabled) {
      input.enabled = enabled;
      if (!enabled) input.charging = false;
    },
  };
}
