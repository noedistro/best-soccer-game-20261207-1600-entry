// Stamina: sprints and presses cost, shaped possession pays it back, same rules both teams.
import { STAMINA, clamp } from './config.js';

export function stepStamina(player, opts, dt) {
  const surfaceScale = opts.surfaceScale ?? 1;
  let delta = 0;
  if (opts.mode === 'sprint') delta -= STAMINA.sprintDrain * surfaceScale;
  else if (opts.mode === 'jog') delta += STAMINA.jogRegen;
  else delta += STAMINA.walkRegen;
  if (opts.teamHasBall) delta += STAMINA.possessionBonus;
  if (opts.soloDribble) delta -= STAMINA.soloDribbleDrain;
  player.stamina = clamp(player.stamina + delta * dt, 0, 100);
}

export function applyPressCost(player) {
  player.stamina = clamp(player.stamina - STAMINA.pressCost, 0, 100);
}

export function canPress(player) {
  return player.stamina >= STAMINA.pressMinStamina;
}

export function paceFactor(stamina) {
  return stamina < STAMINA.lowThreshold ? STAMINA.lowPaceFactor : 1;
}

export function shotSigmaFactor(stamina) {
  return stamina < STAMINA.lowThreshold ? STAMINA.lowShotSigmaFactor : 1;
}

export function teamStamina(players) {
  if (!players || players.length === 0) return 0;
  return players.reduce((sum, player) => sum + player.stamina, 0) / players.length;
}
