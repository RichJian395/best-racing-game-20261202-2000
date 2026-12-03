// Ember Ridge GP — keyboard and mouse input. One file, one job: turn
// keys and clicks into the drive commands the world understands, and
// report the one-off actions (start, restart, pause, mute) separately.
export function makeInput() {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    /** One-off actions, consumed by main.js each frame. */
    start: false,
    restart: false,
    pause: false,
    mute: false,
    /** The held drive state, read every tick. */
    drive: { throttle: 0, steer: 0, drift: false },
  };

  function keyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  }
  function keyUp(event) {
    keys.delete(event.code);
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', () => keys.clear());

  function refresh() {
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    input.drive.throttle = up ? 1 : down ? -1 : 0;
    input.drive.steer = (left ? -1 : 0) + (right ? 1 : 0);
    input.drive.drift = keys.has('Space');
    input.start = pressed.has('Enter') || pressed.has('Space');
    input.restart = pressed.has('KeyR');
    input.pause = pressed.has('KeyP');
    input.mute = pressed.has('KeyM');
    pressed.clear();
  }

  return {
    input,
    refresh,
    /** Clicking anywhere counts as "start" on the title screen. */
    clickStart() {
      input.start = true;
    },
  };
}
