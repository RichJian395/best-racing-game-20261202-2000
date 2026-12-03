// Ember Ridge GP — the screenshot scenes behind ?shot=. One file, one job:
// stage the world into a fixed, seeded moment (grid, mid-race, a battle,
// the results) by playing the real rules forward with an autopilot, so a
// screenshot is what a real game looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { driveAi } from './ai.js';
import { playerEntry, resetWorld, stepWorld } from './world.js';

const RACE_SECONDS = 26;
const BATTLE_SECONDS = 44;
const FINISH_LIMIT_SECONDS = 420;

/** The player's autopilot: a solid club driver, not a perfect one. */
const PILOT = { topSpeed: 0.96, brakeEarly: 1.05 };

/** Run the race forward with the autopilot until `until` says stop. */
function runWithPilot(world, until) {
  world.phase = 'countdown';
  let steps = 0;
  const cap = Math.ceil(FINISH_LIMIT_SECONDS / STEP) + 600;
  while (world.phase !== 'finished' && steps < cap) {
    const player = playerEntry(world);
    const drive = world.phase === 'racing'
      ? driveAi(player.car, player.s, PILOT)
      : { throttle: 0, steer: 0, drift: false };
    stepWorld(world, { ...drive, start: false });
    steps += 1;
    if (until(world)) break;
  }
}

/**
 * Set `world` to the named scene and return the phase it lands in.
 * start: the grid under the lights. race: mid-race on lap 2. battle: a
 * late fight for position. finish: the results screen. Anything else is
 * the title screen.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'start') {
    world.phase = 'countdown';
    world.countdown = 2.95;
    world.message = '3';
    world.messageT = 1;
    return world.phase;
  }
  if (name === 'race') {
    runWithPilot(world, (w) => w.phase === 'racing' && w.raceTime >= RACE_SECONDS);
    return world.phase;
  }
  if (name === 'battle') {
    runWithPilot(world, (w) => w.phase === 'racing' && w.raceTime >= BATTLE_SECONDS);
    return world.phase;
  }
  if (name === 'finish') {
    runWithPilot(world, (w) => w.phase === 'finished');
    return world.phase;
  }
  return world.phase;
}
