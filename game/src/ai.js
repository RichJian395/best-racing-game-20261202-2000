// Ember Ridge GP — the AI drivers. One file, one job: given a car and
// where it is on the track, decide throttle, steering and braking the way
// a driver would (aim at a point ahead, brake before the sharp corners).
import { CAR } from './config.js';
import { curvatureAhead, pointAt } from './track.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Lateral grip the AI trusts, in px/s^2: how fast it may take a corner. */
const CORNER_GRIP = 1500;

/**
 * Drive `car` from arc position `s` with `skill` { topSpeed, brakeEarly }.
 * Returns { throttle, steer, drift }.
 */
export function driveAi(car, s, skill) {
  const speed = Math.abs(car.speed);
  const lookahead = 95 + speed * 0.38;
  const target = pointAt(s + lookahead);
  const wantHeading = Math.atan2(target[1] - car.y, target[0] - car.x);
  const error = angleDiff(wantHeading, car.heading);
  const steer = clamp(error * 2.4, -1, 1);

  // How fast the road ahead allows: slow for the sharpest bend in view.
  let cornerSpeed = CAR.maxSpeed;
  for (const ahead of [140, 260, 420]) {
    const curve = Math.abs(curvatureAhead(s, ahead));
    if (curve > 0.0004) {
      cornerSpeed = Math.min(cornerSpeed, Math.sqrt(CORNER_GRIP / curve));
    }
  }
  cornerSpeed *= skill.brakeEarly > 1 ? 1 / skill.brakeEarly : 1;

  const cruise = CAR.maxSpeed * skill.topSpeed;
  let throttle = 1;
  if (speed > Math.min(cruise, cornerSpeed)) {
    throttle = speed > cornerSpeed * 1.12 ? -0.7 : 0;
  }
  // Stuck against a wall: reverse out for a beat.
  if (speed < 25 && car.scraped) throttle = -0.8;
  return { throttle, steer, drift: false };
}
