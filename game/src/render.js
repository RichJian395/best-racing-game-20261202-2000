// Ember Ridge GP — everything the eye sees. One file, one job: draw the
// world (grass, track, kerbs, cars, dust), the HUD (lap, speed, position,
// minimap) and the screens (title, countdown, results) on one canvas.
import { CAR, COLORS, COUNTDOWN_SECONDS, RACE_LAPS, VIEW } from './config.js';
import {
  centrelinePoints, curvatureAhead, lapLength, pointAt, tangentAt,
} from './track.js';
import { formatTime, playerEntry, playerPosition, standings } from './world.js';
import { makeRng, range } from './random.js';

const CAMERA_SCALE = 0.72;
const MINIMAP = { x: 24, y: VIEW.height - 158, w: 210, h: 134 };

// ---- scenery, placed once from a fixed seed so every run looks the same ----
function buildDecor() {
  const rng = makeRng(777);
  const pts = centrelinePoints();
  const trees = [];
  let guard = 0;
  while (trees.length < 110 && guard < 4000) {
    guard += 1;
    const x = range(rng, 60, 2540);
    const y = range(rng, 60, 1640);
    let clear = true;
    for (let i = 0; i < pts.length; i += 12) {
      const dx = x - pts[i][0];
      const dy = y - pts[i][1];
      if (dx * dx + dy * dy < 150 * 150) { clear = false; break; }
    }
    if (clear) trees.push({ x, y, r: range(rng, 13, 22), shade: rng() });
  }
  // Grandstands along the top straight, outside the track.
  const stands = [];
  for (const s of [240, 520, 800]) {
    const at = pointAt(s);
    const tan = tangentAt(s);
    stands.push({ x: at[0] - tan[1] * 150, y: at[1] + tan[0] * 150, angle: Math.atan2(tan[1], tan[0]) });
  }
  // Kerb segments: where the road bends hard, paint the edges red/white.
  const kerbs = [];
  for (let i = 0; i < pts.length; i += 1) {
    const curve = Math.abs(curvatureAhead((i / pts.length) * lapLength, 0));
    if (curve > 0.0016) kerbs.push(i);
  }
  return { trees, stands, kerbs };
}
const decor = buildDecor();

function trackPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTrack(ctx) {
  const pts = centrelinePoints();
  // Mown grass stripes.
  for (let x = 0; x < 2600; x += 200) {
    ctx.fillStyle = (x / 200) % 2 === 0 ? COLORS.grassLight : COLORS.grassDark;
    ctx.fillRect(x, 0, 200, 1700);
  }
  // Dirt runoff, then asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx, pts);
  ctx.strokeStyle = COLORS.dirt;
  ctx.lineWidth = 152;
  ctx.stroke();
  trackPath(ctx, pts);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = 110;
  ctx.stroke();
  // Edge lines.
  trackPath(ctx, pts);
  ctx.strokeStyle = COLORS.lineWhite;
  ctx.lineWidth = 3;
  ctx.stroke();
  trackPath(ctx, pts);
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = 104;
  ctx.globalAlpha = 0.25;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Dashed centre line.
  trackPath(ctx, pts);
  ctx.strokeStyle = 'rgba(232, 230, 223, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs on the bends.
  for (let k = 0; k < decor.kerbs.length; k += 1) {
    const i = decor.kerbs[k];
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const red = Math.floor(k / 2) % 2 === 0;
    ctx.fillStyle = red ? COLORS.kerbRed : COLORS.kerbWhite;
    for (const side of [-1, 1]) {
      const cx = p[0] + nx * side * 58;
      const cy = p[1] + ny * side * 58;
      ctx.fillRect(cx - 7, cy - 7, 14, 14);
    }
  }
  // Start/finish chequered band across the road at s = 0.
  const at = pointAt(0);
  const tan = tangentAt(0);
  const nx = -tan[1];
  const ny = tan[0];
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.rotate(Math.atan2(tan[1], tan[0]));
  for (let row = -2; row < 2; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? COLORS.startWhite : COLORS.startBlack;
      ctx.fillRect(col * 14 - 56, row * 14, 14, 14);
    }
  }
  ctx.restore();
}

function drawDecor(ctx) {
  for (const s of decor.stands) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = COLORS.grandstandRoof;
    roundRect(ctx, -95, -32, 190, 64, 6);
    ctx.fill();
    ctx.fillStyle = COLORS.grandstand;
    roundRect(ctx, -85, -22, 170, 44, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 8; i += 1) ctx.fillRect(-78 + i * 20, -14, 12, 10);
    ctx.restore();
  }
  for (const t of decor.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(t.x + 5, t.y + 7, t.r, t.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.shade > 0.5 ? COLORS.tree : COLORS.treeDark;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkids(ctx, world) {
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.4)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of world.skids) {
    ctx.globalAlpha = Math.min(0.5, s.life * 0.5);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(190, 170, 130, ${0.55 * a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255, 200, 80, ${a})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
}

function drawCar(ctx, entry, isPlayer, time) {
  const car = entry.car;
  const d = entry.driver;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(3, 5, CAR.length * 0.55, CAR.width * 0.55, car.heading, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.heading);
  // Body: a tapered wedge with a spoiler and a nose.
  ctx.fillStyle = d.dark;
  roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
  ctx.fill();
  ctx.fillStyle = d.color;
  roundRect(ctx, -CAR.length / 2 + 2, -CAR.width / 2 + 2, CAR.length - 4, CAR.width - 4, 5);
  ctx.fill();
  // Nose stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(CAR.length / 2 - 8, -CAR.width / 2 + 4, 4, CAR.width - 8);
  // Windshield and cockpit.
  ctx.fillStyle = '#10151c';
  roundRect(ctx, -2, -CAR.width / 2 + 4, 12, CAR.width - 8, 3);
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = d.dark;
  ctx.fillRect(-CAR.length / 2 - 3, -CAR.width / 2 - 1, 5, CAR.width + 2);
  // Number.
  ctx.fillStyle = '#f5f2e8';
  ctx.beginPath();
  ctx.arc(-CAR.length / 2 + 11, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(d.number), -CAR.length / 2 + 11, 0.5);
  // Player marker: a small chevron above the car, bobbing gently.
  if (isPlayer) {
    const bob = Math.sin(time * 4) * 2;
    ctx.fillStyle = '#ffc53d';
    ctx.beginPath();
    ctx.moveTo(0, -CAR.width / 2 - 14 + bob);
    ctx.lineTo(-7, -CAR.width / 2 - 24 + bob);
    ctx.lineTo(7, -CAR.width / 2 - 24 + bob);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(ctx, world) {
  const { x, y, w, h } = MINIMAP;
  const pts = centrelinePoints();
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x - 8, y - 8, w + 16, h + 26, 10);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x - 8, y - 8, w + 16, h + 26, 10);
  ctx.clip();
  const scale = Math.min(w / 2600, h / 1700);
  const ox = x + (w - 2600 * scale) / 2;
  const oy = y + (h - 1700 * scale) / 2;
  ctx.strokeStyle = '#8b95a5';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(ox + pts[0][0] * scale, oy + pts[0][1] * scale);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(ox + pts[i][0] * scale, oy + pts[i][1] * scale);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#f5f2e8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const entry of world.cars) {
    ctx.fillStyle = entry.driver.color;
    ctx.beginPath();
    ctx.arc(ox + entry.car.x * scale, oy + entry.car.y * scale, entry.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (entry.isPlayer) {
      ctx.strokeStyle = '#ffc53d';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('EMBER RIDGE', x, y + h + 12);
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function drawHud(ctx, world) {
  const player = playerEntry(world);
  const pos = playerPosition(world);
  const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
  const speedKmh = Math.round(Math.abs(player.car.speed) * 0.36);
  ctx.textBaseline = 'alphabetic';
  // Lap + time, top left.
  hudPanel(ctx, 20, 16, 218, 74);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const lapText = world.phase === 'finished'
    ? `LAP ${RACE_LAPS}/${RACE_LAPS}`
    : `LAP ${Math.min(player.lapsDone + 1, RACE_LAPS)}/${RACE_LAPS}`;
  ctx.fillText(lapText, 36, 48);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b4';
  ctx.fillText(formatTime(world.raceTime), 36, 74);
  // Position, top centre.
  hudPanel(ctx, VIEW.width / 2 - 70, 16, 140, 74);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${pos}${suffix}`, VIEW.width / 2, 62);
  ctx.fillStyle = '#c9c4b4';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('POSITION', VIEW.width / 2, 80);
  // Best lap, top right.
  hudPanel(ctx, VIEW.width - 238, 16, 218, 74);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(player.bestLap === null ? 'BEST --:--.---' : `BEST ${formatTime(player.bestLap)}`, VIEW.width - 36, 48);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b4';
  const lastLap = player.lapTimes.length > 0 ? player.lapTimes[player.lapTimes.length - 1] : null;
  ctx.fillText(lastLap === null ? 'LAST --:--.---' : `LAST ${formatTime(lastLap)}`, VIEW.width - 36, 74);
  // Speed, bottom right.
  hudPanel(ctx, VIEW.width - 238, VIEW.height - 96, 218, 80);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(speedKmh), VIEW.width - 96, VIEW.height - 34);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b4';
  ctx.fillText('km/h', VIEW.width - 36, VIEW.height - 34);
  // Speed bar.
  const barW = 186;
  const frac = Math.min(1, Math.abs(player.car.speed) / 560);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, VIEW.width - 222, VIEW.height - 24, barW, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.85 ? '#e5484d' : COLORS.hudAccent;
  roundRect(ctx, VIEW.width - 222, VIEW.height - 24, Math.max(8, barW * frac), 8, 4);
  ctx.fill();
  drawMinimap(ctx, world);
  // Centre announcements.
  if (world.message) {
    ctx.textAlign = 'center';
    const big = world.message === 'GO!' || /^[123]$/.test(world.message);
    ctx.font = big ? 'bold 92px system-ui, sans-serif' : 'bold 54px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    const my = big ? VIEW.height / 2 - 40 : 150;
    ctx.fillText(world.message, VIEW.width / 2 + 3, my + 3);
    ctx.fillStyle = world.message === 'GO!' ? '#7ee787' : COLORS.hudText;
    ctx.fillText(world.message, VIEW.width / 2, my);
  }
  // Off-track warning.
  if (player.car.offTrack && world.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffc53d';
    ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW.width / 2, VIEW.height - 120);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8, 12, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN  •  EMBER RIDGE GRAND PRIX', VIEW.width / 2, 150);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBER RIDGE GP', VIEW.width / 2, 245);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#d8d2c2';
  ctx.fillText('Four cars. Three laps. One ridge. Beat Tide, Solar and Violet to the flag.', VIEW.width / 2, 290);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#f5f2e8';
  const lines = [
    '↑ / W  accelerate      ↓ / S  brake & reverse',
    '← → / A D  steer      SPACE  drift',
    'R  restart      P  pause      M  sound on/off',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 360 + i * 30));
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = Math.floor(world.raceTime * 2) % 2 === 0;
  if (blink) ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW.width / 2, 500);
  // The grid, bottom.
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b4';
  ctx.fillText('GRID:  Tide  •  Solar  •  Violet  •  Ember (you, last)', VIEW.width / 2, 560);
}

function drawResults(ctx, world) {
  ctx.fillStyle = 'rgba(8, 12, 18, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const rows = standings(world);
  const player = playerEntry(world);
  const pos = playerPosition(world);
  const w = 640;
  const h = 120 + rows.length * 46 + 70;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  hudPanel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(pos === 1 ? '🏁 YOU WIN THE RIDGE!' : '🏁 RACE OVER', VIEW.width / 2, y + 58);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Your time ${formatTime(player.finishTime)}  •  Best lap ${formatTime(player.bestLap)}`, VIEW.width / 2, y + 92);
  ctx.textAlign = 'left';
  ctx.font = '18px system-ui, sans-serif';
  rows.forEach((entry, i) => {
    const ry = y + 128 + i * 46;
    ctx.fillStyle = entry.isPlayer ? COLORS.hudAccent : COLORS.hudText;
    const place = i + 1;
    const time = entry.finished ? formatTime(entry.finishTime) : `+${RACE_LAPS - entry.lapsDone} LAP`;
    const best = entry.bestLap === null ? '--:--.---' : formatTime(entry.bestLap);
    ctx.fillText(`${place}`, x + 36, ry);
    ctx.fillStyle = entry.driver.color;
    ctx.fillRect(x + 62, ry - 13, 16, 16);
    ctx.fillStyle = entry.isPlayer ? COLORS.hudAccent : COLORS.hudText;
    ctx.fillText(`${entry.driver.name}  #${entry.driver.number}`, x + 92, ry);
    ctx.textAlign = 'right';
    ctx.fillText(time, x + w - 170, ry);
    ctx.fillText(best, x + w - 36, ry);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9c4b4';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('PRESS R TO RACE AGAIN', VIEW.width / 2, y + h - 24);
}

/** The countdown lights: three red dots that go green at GO. */
function drawLights(ctx, world) {
  if (world.phase !== 'countdown') return;
  const lit = COUNTDOWN_SECONDS - Math.ceil(world.countdown) + 1;
  for (let i = 0; i < 3; i += 1) {
    const cx = VIEW.width / 2 - 44 + i * 44;
    const cy = 210;
    ctx.fillStyle = 'rgba(12,16,22,0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < lit ? '#e5484d' : '#3a3f46';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw one frame. `view` is { width, height } of the canvas in CSS pixels;
 * the world camera follows the player, except on the title screen, which
 * shows the whole circuit.
 */
export function render(ctx, world, view) {
  const player = playerEntry(world);
  const time = world.raceTime;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Grass everywhere first: the camera often sees past the world's edge.
  ctx.fillStyle = COLORS.grassDark;
  ctx.fillRect(0, 0, view.width, view.height);
  let scale;
  let camX;
  let camY;
  if (world.phase === 'title') {
    scale = 0.42;
    camX = 1300;
    camY = 850;
  } else {
    scale = CAMERA_SCALE;
    const look = 0.35;
    camX = player.car.x + player.car.vx * look;
    camY = player.car.y + player.car.vy * look;
  }
  const tx = view.width / 2 - camX * scale;
  const ty = view.height / 2 - camY * scale;
  ctx.setTransform(scale, 0, 0, scale, tx, ty);
  drawTrack(ctx);
  drawDecor(ctx);
  drawSkids(ctx, world);
  drawParticles(ctx, world);
  // Cars furthest back first, so the leader draws on top.
  const order = standings(world);
  for (let i = order.length - 1; i >= 0; i -= 1) {
    drawCar(ctx, order[i], order[i].isPlayer, time);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Speed streaks at very high speed.
  if (world.phase === 'racing' && Math.abs(player.car.speed) > 430) {
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const yy = ((i * 137 + Math.floor(time * 900)) % 720);
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(90 + (i % 3) * 40, yy);
      ctx.stroke();
    }
  }
  if (world.phase === 'title') drawTitle(ctx, world);
  else drawHud(ctx, world);
  drawLights(ctx, world);
  if (world.phase === 'finished') drawResults(ctx, world);
}
