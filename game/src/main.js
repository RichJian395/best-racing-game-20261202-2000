// Ember Ridge GP — the entry point. One file, one job: own the animation
// loop, wire input and sound into the world, and draw each frame. With a
// ?shot= name in the URL it stages one deterministic screenshot scene
// instead and renders exactly one frame.
import { STEP, VIEW } from './config.js';
import { makeWorld, playerEntry, resetWorld, stepWorld } from './world.js';
import { render } from './render.js';
import { makeInput } from './input.js';
import { makeSound } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const world = makeWorld(20261202);
const input = makeInput();
const sound = makeSound();
// Debug handle for automated playtests: the race state, live.
window.__game = { world, input };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
if (Number.isFinite(seedParam) && seedParam > 0) world.seed = seedParam;

function announceStatus() {
  const player = playerEntry(world);
  const lap = Math.min(player.lapsDone + 1, 3);
  status.textContent = `Ember Ridge GP, lap ${lap} of 3, ${Math.round(Math.abs(player.car.speed) * 0.36)} km/h, ${world.phase}`;
}

if (shot) {
  // Screenshot mode: stage the scene, draw one frame, stop. The
  // screenshot tool waits for window.__shotReady before capturing.
  stageShot(shot, world);
  render(ctx, world, VIEW);
  announceStatus();
  window.__shotReady = true;
  document.title = `Ember Ridge GP — ${shot}`;
} else {
  // Play mode: fixed-step simulation, render every animation frame.
  let paused = false;
  let last = performance.now();
  let acc = 0;
  let lastMessage = '';
  let wasScraping = false;

  canvas.addEventListener('click', () => {
    sound.unlock();
    input.clickStart();
  });

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    input.refresh();
    if (input.input.mute) sound.toggle();
    if (input.input.pause && world.phase !== 'title') paused = !paused;
    if (input.input.restart && world.phase !== 'title') {
      resetWorld(world);
      world.phase = 'countdown';
      world.countdown = 3;
      world.message = '3';
      world.messageT = 1;
      paused = false;
    }
    if (!paused) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        const drive = {
          throttle: input.input.drive.throttle,
          steer: input.input.drive.steer,
          drift: input.input.drive.drift,
          start: input.input.start,
        };
        stepWorld(world, drive);
        acc -= STEP;
        guard += 1;
      }
      if (guard >= 8) acc = 0;
    }
    // Sound cues on the race's beats.
    if (world.message !== lastMessage) {
      if (world.message === 'GO!') sound.go();
      else if (/^[123]$/.test(world.message)) sound.beep();
      else if (world.message.startsWith('FINISH!')) sound.finish();
      lastMessage = world.message;
    }
    const player = playerEntry(world);
    if (player.car.scraped && !wasScraping) sound.scrape();
    wasScraping = player.car.scraped;
    if (world.phase === 'racing') {
      sound.engineStart();
      sound.engineSet(Math.abs(player.car.speed) / 560, input.input.drive.throttle);
    } else {
      sound.engineStop();
    }
    render(ctx, world, VIEW);
    if (paused) {
      ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#f5f2e8';
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 44);
    }
    announceStatus();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
