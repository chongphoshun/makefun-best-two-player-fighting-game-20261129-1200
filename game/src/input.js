// Keyboard + mouse input for two players on one keyboard, plus the
// on-screen buttons the mouse can press (start, rematch, CPU toggle).
// Keys are read by `code` so the layout does not depend on the keyboard.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', blast: 'KeyV',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'KeyK', kick: 'KeyL', blast: 'KeyM',
};

export function makeInput() {
  const down = new Set();
  const pressed = new Set();
  const buttons = [];
  return {
    down,
    pressed,
    buttons,
    // A named control hint for the HUD and the dossier, same wording in both.
    hints: {
      p1: 'P1 — A/D move · W jump · S block · F jab · G kick · V blast',
      p2: 'P2 — ←/→ move · ↑ jump · ↓ block · K jab · L kick · M blast',
    },
    keyDown(code) {
      if (!down.has(code)) pressed.add(code);
      down.add(code);
    },
    keyUp(code) {
      down.delete(code);
    },
    // Edge-triggered presses: consumed once per frame by the game loop.
    endFrame() {
      pressed.clear();
    },
    // Per-player view of the held keys, from a mapping above.
    pad(map) {
      return {
        left: down.has(map.left),
        right: down.has(map.right),
        jump: down.has(map.jump),
        block: down.has(map.block),
        jab: pressed.has(map.jab),
        kick: pressed.has(map.kick),
        blast: pressed.has(map.blast),
      };
    },
    // A button is {x, y, w, h, id}; click() returns the id under the point.
    click(x, y) {
      for (const b of buttons) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
      }
      return null;
    },
  };
}
