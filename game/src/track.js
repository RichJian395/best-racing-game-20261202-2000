// Ember Ridge GP — the circuit's geometry. One file, one job: turn the
// control points into a smooth closed loop and answer every question the
// cars and the renderer ask about it (where am I on the track, how sharp
// is the road ahead, am I still on the tarmac).
import { TRACK_POINTS, TRACK_SAMPLES, TRACK_HALF_WIDTH } from './config.js';

/** Catmull-Rom interpolation of four control points at t in [0, 1). */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: points, tangents and arc-length table. */
function buildCentreline() {
  const points = [];
  const count = TRACK_POINTS.length;
  for (let i = 0; i < count; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    const steps = Math.floor(TRACK_SAMPLES / count);
    for (let j = 0; j < steps; j += 1) {
      points.push(catmullRom(p0, p1, p2, p3, j / steps));
    }
  }
  // Tangents (unit) and cumulative arc length.
  const tangents = [];
  const arc = [0];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    tangents.push([dx / len, dy / len]);
    arc.push(arc[i] + len);
  }
  return { points, tangents, arc, length: arc[arc.length - 1] };
}

const centreline = buildCentreline();

/** Total lap length in world units. */
export const lapLength = centreline.length;

/** Centreline point at arc distance `s` (wraps around the loop). */
export function pointAt(s) {
  const wrapped = ((s % centreline.length) + centreline.length) % centreline.length;
  const arc = centreline.arc;
  let lo = 0;
  let hi = arc.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (arc[mid] <= wrapped) lo = mid; else hi = mid;
  }
  const i = lo % centreline.points.length;
  const segLen = arc[i + 1] - arc[i] || 1;
  const t = (wrapped - arc[i]) / segLen;
  const a = centreline.points[i];
  const b = centreline.points[(i + 1) % centreline.points.length];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Unit tangent at arc distance `s`. */
export function tangentAt(s) {
  const wrapped = ((s % centreline.length) + centreline.length) % centreline.length;
  const arc = centreline.arc;
  let lo = 0;
  let hi = arc.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (arc[mid] <= wrapped) lo = mid; else hi = mid;
  }
  return centreline.tangents[lo % centreline.tangents.length];
}

/**
 * Nearest centreline sample to (x, y): the arc distance `s`, the signed
 * lateral offset `d` (positive = left of the driving direction) and the
 * distance to the centreline. Brute force over the samples, which is fast
 * enough at 720 samples and keeps the code honest.
 */
export function nearestOnTrack(x, y) {
  let best = 0;
  let bestDistSq = Infinity;
  const pts = centreline.points;
  for (let i = 0; i < pts.length; i += 1) {
    const dx = x - pts[i][0];
    const dy = y - pts[i][1];
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      best = i;
    }
  }
  const tan = centreline.tangents[best];
  const px = x - pts[best][0];
  const py = y - pts[best][1];
  // Left normal of the tangent is (-ty, tx).
  const lateral = -tan[1] * px + tan[0] * py;
  return { s: centreline.arc[best], lateral, dist: Math.sqrt(bestDistSq), index: best };
}

/** True when (x, y) is on the tarmac (inside the half width). */
export function onTrack(x, y) {
  return nearestOnTrack(x, y).dist <= TRACK_HALF_WIDTH;
}

/**
 * Signed curvature (1/radius) of the road `ahead` units in front of arc
 * distance `s`: positive means the road bends left. Sampled from the
 * tangent's turn over a short window.
 */
export function curvatureAhead(s, ahead) {
  const a = tangentAt(s + ahead);
  const b = tangentAt(s + ahead + 60);
  const cross = a[0] * b[1] - a[1] * b[0];
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]));
  const angle = Math.atan2(cross, dot);
  return angle / 60;
}

/** The centreline samples, for the renderer and the minimap. */
export function centrelinePoints() {
  return centreline.points;
}

/** Arc distance of the start/finish line (the first control point). */
export const startS = 0;
