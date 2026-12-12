// Keyboard and mouse input: hold WASD or the arrow keys to walk, F burns a
// flare, R restarts, N takes the next maze after a win, and clicking a
// corridor tile chalks an X on it (click again to rub it out).

const KEY_DIRECTIONS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(handlers) {
  const held = [];
  const press = (direction) => {
    if (!held.includes(direction)) held.push(direction);
    handlers.onDirection(direction);
  };
  const release = (direction) => {
    const at = held.indexOf(direction);
    if (at !== -1) held.splice(at, 1);
  };

  window.addEventListener('keydown', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      event.preventDefault();
      if (!event.repeat) press(direction);
      return;
    }
    if (event.code === 'KeyF') handlers.onFlare();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyN' || event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      handlers.onConfirm();
    }
  });
  window.addEventListener('keyup', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) release(direction);
  });
  window.addEventListener('blur', () => {
    held.length = 0;
  });

  return {
    heldDirection() {
      return held.length > 0 ? held[held.length - 1] : null;
    },
    clearHeld() {
      held.length = 0;
    },
  };
}

export function attachChalkClicks(canvas, tileAt, onChalk) {
  canvas.addEventListener('click', (event) => {
    const tile = tileAt(event.clientX, event.clientY);
    if (tile) onChalk(tile.x, tile.y);
  });
}
