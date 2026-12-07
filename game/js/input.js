// input.js — keyboard and mouse state for Sunset Street Cup.
// One clear job: read the hardware, expose a clean snapshot. No game rules live here.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  const pressed = new Set();
  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyJ: 'pass', KeyZ: 'pass',
    KeyK: 'shoot', KeyX: 'shoot',
    Space: 'shoot',
    Enter: 'start', NumpadEnter: 'start',
    KeyR: 'restart', KeyP: 'pause', Escape: 'pause',
    Tab: 'switch', KeyC: 'switch',
  };
  function codeToAction(code) {
    return keyMap[code] || null;
  }
  window.addEventListener('keydown', (e) => {
    const action = codeToAction(e.code);
    if (action) {
      e.preventDefault();
      if (!keys.has(action)) pressed.add(action);
      keys.add(action);
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = codeToAction(e.code);
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouse.x = (e.clientX - rect.left) * scaleX;
    mouse.y = (e.clientY - rect.top) * scaleY;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    mouse.clicked = true;
  });
  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }
  function consumeClick() {
    if (!mouse.clicked) return null;
    mouse.clicked = false;
    return { x: mouse.clickX, y: mouse.clickY };
  }
  function consumePress(action) {
    if (!pressed.has(action)) return false;
    pressed.delete(action);
    return true;
  }
  function isDown(action) {
    return keys.has(action);
  }
  return { moveVector, consumeClick, consumePress, isDown, mouse };
}
