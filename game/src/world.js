// Ember Ridge GP — the race itself. One file, one job: hold the whole
// race state (cars, laps, times, positions, particles) and step it forward
// one fixed tick at a time. Rendering and input live elsewhere.
import {
  AI_SKILL, CAR, COUNTDOWN_SECONDS, DRIVERS, RACE_LAPS, STEP,
} from './config.js';
import { lapLength, nearestOnTrack, pointAt, tangentAt } from './track.js';
import { collideCars, makeCar, stepCar } from './car.js';
import { driveAi } from './ai.js';
import { makeRng, range } from './random.js';

const MAX_PARTICLES = 420;
const MAX_SKIDS = 700;
// How long the race waits for the rest of the field after the player
// finishes before the results go up.
const FIELD_WAIT_SECONDS = 25;
/** The autopilot that takes the player's car over after they finish. */
const FINISH_PILOT = { topSpeed: 0.95, brakeEarly: 1.05 };

/** Where each car starts: staggered grid rows behind the start line. */
function gridSlot(index) {
  const row = Math.floor(index / 2);
  const side = index % 2 === 0 ? -1 : 1;
  const s = lapLength - 55 - row * 62;
  const at = pointAt(s);
  const tan = tangentAt(s);
  const nx = -tan[1];
  const ny = tan[0];
  const lateral = side * 27;
  return {
    x: at[0] + nx * lateral,
    y: at[1] + ny * lateral,
    heading: Math.atan2(tan[1], tan[0]),
    s,
  };
}

/** A fresh race, seeded so a staged screenshot always looks the same. */
export function makeWorld(seed = 20261202) {
  const world = {
    seed,
    rng: makeRng(seed),
    phase: 'title', // title | countdown | racing | finished
    countdown: COUNTDOWN_SECONDS,
    raceTime: 0,
    cars: [],
    particles: [],
    skids: [],
    message: '',
    messageT: 0,
    finishedAt: 0,
    winner: null,
  };
  resetWorld(world);
  return world;
}

/** Put every car back on the grid and clear the race. */
export function resetWorld(world) {
  world.rng = makeRng(world.seed);
  world.phase = 'title';
  world.countdown = COUNTDOWN_SECONDS;
  world.raceTime = 0;
  world.particles = [];
  world.skids = [];
  world.message = '';
  world.messageT = 0;
  world.finishedAt = 0;
  world.winner = null;
  // Player starts last on the grid: fighting through the field is the game.
  const order = [1, 2, 3, 0];
  world.cars = order.map((driverIndex, slot) => {
    const spot = gridSlot(slot);
    const car = makeCar(spot.x, spot.y, spot.heading);
    return {
      driver: DRIVERS[driverIndex],
      driverIndex,
      isPlayer: driverIndex === 0,
      car,
      s: spot.s,
      lastS: spot.s,
      lapsDone: 0,
      lapStart: 0,
      lapTimes: [],
      bestLap: null,
      sinceCross: 0,
      finished: false,
      finishTime: null,
      ai: driverIndex === 0 ? null : AI_SKILL[driverIndex - 1],
      prevX: spot.x,
      prevY: spot.y,
    };
  });
}

/** The player's race entry, for the HUD and the results screen. */
export function playerEntry(world) {
  return world.cars.find((c) => c.isPlayer);
}

/** Race positions, best first, by laps then distance along the track. */
export function standings(world) {
  return [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return (b.lapsDone * lapLength + b.s) - (a.lapsDone * lapLength + a.s);
  });
}

/** The player's current position, 1-based. */
export function playerPosition(world) {
  return standings(world).findIndex((c) => c.isPlayer) + 1;
}

function announce(world, text, seconds = 2.2) {
  world.message = text;
  world.messageT = seconds;
}

function spawnDust(world, x, y, n) {
  for (let i = 0; i < n && world.particles.length < MAX_PARTICLES; i += 1) {
    world.particles.push({
      kind: 'dust',
      x: x + range(world.rng, -8, 8),
      y: y + range(world.rng, -8, 8),
      vx: range(world.rng, -30, 30),
      vy: range(world.rng, -30, 30),
      life: range(world.rng, 0.4, 0.9),
      maxLife: 0.9,
      size: range(world.rng, 5, 11),
    });
  }
}

function spawnSparks(world, x, y, n) {
  for (let i = 0; i < n && world.particles.length < MAX_PARTICLES; i += 1) {
    world.particles.push({
      kind: 'spark',
      x,
      y,
      vx: range(world.rng, -160, 160),
      vy: range(world.rng, -160, 160),
      life: range(world.rng, 0.15, 0.4),
      maxLife: 0.4,
      size: range(world.rng, 2, 4),
    });
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-3 * dt);
    p.vy *= Math.exp(-3 * dt);
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const s of world.skids) s.life -= dt * 0.16;
  world.skids = world.skids.filter((s) => s.life > 0);
}

/** Crossed the start/finish line forward after at least half a lap. */
function crossedLine(entry, nextS) {
  const wrapped = entry.lastS > lapLength - 220 && nextS < 220;
  return wrapped && entry.sinceCross > lapLength * 0.5;
}

function stepEntry(world, entry, drive, dt) {
  const car = entry.car;
  entry.prevX = car.x;
  entry.prevY = car.y;
  stepCar(car, drive, dt);
  const near = nearestOnTrack(car.x, car.y);
  entry.s = near.s;
  entry.sinceCross += Math.abs(car.speed) * dt;
  if (crossedLine(entry, near.s)) {
    entry.lapsDone += 1;
    entry.sinceCross = 0;
    const lapTime = world.raceTime - entry.lapStart;
    entry.lapStart = world.raceTime;
    entry.lapTimes.push(lapTime);
    if (entry.bestLap === null || lapTime < entry.bestLap) entry.bestLap = lapTime;
    if (entry.isPlayer) {
      if (entry.lapsDone === RACE_LAPS) {
        // The player is done, but the race is not: the field keeps going
        // until every car finishes (or the wait runs out) so the results
        // table carries real times, not just the winner's.
        entry.finished = true;
        entry.finishTime = world.raceTime;
        const place = standings(world).findIndex((c) => c.isPlayer) + 1;
        const suffix = place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th';
        announce(world, `FINISH! — P${place}${suffix}`, 999);
      } else if (entry.lapsDone === RACE_LAPS - 1) {
        announce(world, 'FINAL LAP');
      } else {
        announce(world, `LAP ${entry.lapsDone + 1} / ${RACE_LAPS}`, 1.6);
      }
    }
    if (entry.lapsDone >= RACE_LAPS && !entry.finished) {
      entry.finished = true;
      entry.finishTime = world.raceTime;
    }
  }
  entry.lastS = near.s;
  // Dust off the track, sparks off the wall, skid marks while sliding.
  if (car.offTrack && Math.abs(car.speed) > 80) spawnDust(world, car.x, car.y, 1);
  if (car.scraped) spawnSparks(world, car.x, car.y, 3);
  if (car.drifting) {
    world.skids.push({
      x1: entry.prevX, y1: entry.prevY, x2: car.x, y2: car.y, life: 1,
    });
    if (world.skids.length > MAX_SKIDS) world.skids.splice(0, world.skids.length - MAX_SKIDS);
    spawnDust(world, car.x, car.y, 1);
  }
}

/**
 * Step the race one tick. `input` is the player's { throttle, steer, drift }
 * plus { start } to leave the title screen. Returns nothing.
 */
export function stepWorld(world, input, dt = STEP) {
  // Announcements clear themselves when their timer runs out (the
  // FINISH! banner is the exception: it stays until the results go up).
  if (world.messageT > 0 && world.messageT < 900) {
    world.messageT -= dt;
    if (world.messageT <= 0) world.message = '';
  }
  stepParticles(world, dt);

  if (world.phase === 'title') {
    if (input.start) {
      world.phase = 'countdown';
      world.countdown = COUNTDOWN_SECONDS;
      announce(world, '3', 1);
    }
    return;
  }
  if (world.phase === 'countdown') {
    const before = Math.ceil(world.countdown);
    world.countdown -= dt;
    const after = Math.ceil(world.countdown);
    if (world.countdown <= 0) {
      world.phase = 'racing';
      announce(world, 'GO!', 1.2);
    } else if (after !== before) {
      announce(world, String(after), 1);
    }
    return;
  }
  if (world.phase === 'finished') return;

  world.raceTime += dt;
  const player = playerEntry(world);
  // After the player finishes, the autopilot takes their car over and the
  // race runs on until the field is home (or the wait runs out).
  const playerDrive = player.finished
    ? driveAi(player.car, player.s, FINISH_PILOT)
    : input;
  stepEntry(world, player, playerDrive, dt);
  for (const entry of world.cars) {
    if (entry.isPlayer) continue;
    stepEntry(world, entry, driveAi(entry.car, entry.s, entry.ai), dt);
  }
  // Car-to-car contact, every pair once.
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) {
      collideCars(world.cars[i].car, world.cars[j].car);
    }
  }
  // Keep every car's track position honest after the shoves.
  for (const entry of world.cars) {
    entry.s = nearestOnTrack(entry.car.x, entry.car.y).s;
  }
  // The results go up once the field is home, or the wait runs out.
  if (player.finished) {
    const allHome = world.cars.every((c) => c.finished);
    const waitedOut = world.raceTime - (player.finishTime ?? 0) > FIELD_WAIT_SECONDS;
    if (allHome || waitedOut) {
      world.phase = 'finished';
      world.finishedAt = world.raceTime;
      world.winner = standings(world)[0];
      world.message = '';
    }
  }
}

/** Total race time of a finished entry, or null. */
export function totalTime(entry) {
  if (!entry.finished || entry.finishTime === null) return null;
  return entry.finishTime;
}

/** Format seconds as M:SS.mmm. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
