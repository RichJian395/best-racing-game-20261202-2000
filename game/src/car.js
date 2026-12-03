// Ember Ridge GP — one car's physics. One file, one job: a car is a
// position, a heading and a velocity, and this is the only place that
// moves it (engine, steering, grip, dirt and walls).
import { CAR, TRACK_HALF_WIDTH } from './config.js';
import { nearestOnTrack, pointAt } from './track.js';

/** A fresh car at (x, y) facing `heading` (radians). */
export function makeCar(x, y, heading) {
  return {
    x, y, heading,
    vx: 0, vy: 0,
    speed: 0, // forward speed, px/s
    offTrack: false,
    scraped: false,
    drifting: false,
    distance: 0, // odometer, world units
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Advance one car by `dt` seconds.
 * `drive` is { throttle: -1..1, steer: -1..1, drift: boolean }.
 * Returns nothing; the car's `scraped` / `offTrack` flags say what happened.
 */
export function stepCar(car, drive, dt) {
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  let forwardSpeed = car.vx * fx + car.vy * fy;
  const rightX = -fy;
  const rightY = fx;
  let lateralSpeed = car.vx * rightX + car.vy * rightY;

  // Engine and brakes along the heading.
  if (drive.throttle > 0) {
    forwardSpeed += CAR.accel * drive.throttle * dt;
  } else if (drive.throttle < 0) {
    if (forwardSpeed > 5) forwardSpeed += CAR.brake * drive.throttle * dt;
    else forwardSpeed += CAR.accel * 0.55 * drive.throttle * dt; // reverse
  }
  forwardSpeed = clamp(forwardSpeed, -CAR.maxReverse, CAR.maxSpeed);

  // Steering: stronger at low speed, and it bites harder while drifting.
  // Dirt dulls the steering too: a car that runs wide cannot just flick
  // back onto the line.
  const speedFactor = clamp(Math.abs(forwardSpeed) / CAR.maxSpeed, 0, 1);
  let steerRate = CAR.steerRate + (CAR.steerAtSpeed - CAR.steerRate) * speedFactor;
  if (drive.drift) steerRate *= 1.45;
  const near0 = nearestOnTrack(car.x, car.y);
  if (near0.dist > TRACK_HALF_WIDTH - 4) steerRate *= 0.7;
  const direction = forwardSpeed >= 0 ? 1 : -1;
  car.heading += drive.steer * steerRate * direction * dt * clamp(Math.abs(forwardSpeed) / 60, 0, 1);

  // Grip kills lateral slide; drifting keeps the slide alive.
  const grip = drive.drift ? CAR.driftGrip : CAR.grip;
  lateralSpeed *= Math.exp(-grip * dt);
  car.drifting = drive.drift && Math.abs(lateralSpeed) > 40 && Math.abs(forwardSpeed) > 120;

  // Rebuild the velocity from its forward and lateral parts.
  const nx = Math.cos(car.heading);
  const ny = Math.sin(car.heading);
  const rx = -ny;
  const ry = nx;
  car.vx = nx * forwardSpeed + rx * lateralSpeed;
  car.vy = ny * forwardSpeed + ry * lateralSpeed;

  // Drag: dirt drags much harder than tarmac, and dirt has a hard speed
  // ceiling: a car that runs wide pays for it in seconds, not tenths.
  const near = nearestOnTrack(car.x, car.y);
  car.offTrack = near.dist > TRACK_HALF_WIDTH - 4;
  const drag = car.offTrack ? CAR.offTrackDrag : CAR.drag;
  const dragFactor = Math.exp(-drag * dt * (0.25 + speedFactor));
  car.vx *= dragFactor;
  car.vy *= dragFactor;
  if (car.offTrack) {
    const fwd = car.vx * nx + car.vy * ny;
    if (fwd > 240) {
      const scale = 240 / fwd;
      car.vx *= scale;
      car.vy *= scale;
    }
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.distance += Math.abs(forwardSpeed) * dt;

  // Walls: the track edge is a hard wall. Push the car back onto the
  // tarmac, kill the outward speed and mark the scrape.
  car.scraped = false;
  const after = nearestOnTrack(car.x, car.y);
  const limit = TRACK_HALF_WIDTH + 8;
  if (after.dist > limit) {
    const edge = pointAt(after.s);
    const ox = car.x - edge[0];
    const oy = car.y - edge[1];
    const len = Math.hypot(ox, oy) || 1;
    car.x = edge[0] + (ox / len) * limit;
    car.y = edge[1] + (oy / len) * limit;
    // Remove the velocity pointing out of the track.
    const outward = (car.vx * ox + car.vy * oy) / len;
    if (outward > 0) {
      car.vx -= (ox / len) * outward * 1.6;
      car.vy -= (oy / len) * outward * 1.6;
    }
    car.vx *= 0.68;
    car.vy *= 0.68;
    car.scraped = true;
  }

  car.speed = car.vx * Math.cos(car.heading) + car.vy * Math.sin(car.heading);
}

/** Push two overlapping cars apart and trade a little speed between them. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.radius * 2 - 4;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const push = -rel * 0.55;
    a.vx -= nx * push;
    a.vy -= ny * push;
    b.vx += nx * push;
    b.vy += ny * push;
  }
  return true;
}
