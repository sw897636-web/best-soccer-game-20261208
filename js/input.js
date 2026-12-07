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
    KeyM: 'mute',
    Tab: 'switch', KeyC: 'switch',
  };
  // A short arrow-key tap can press and release inside one frame, so the held
  // keys alone would drop it. Keep the last tap latched until one frame reads it.
  const pendingMove = new Set();
  const touchTarget = { active: false, x: 0, y: 0 };
  let autoVector = null;
  let lastActivityAt = Date.now();
  let pointerDownAt = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDragging = false;
  function markActivity() {
    lastActivityAt = Date.now();
  }
  function toGameCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    // The canvas is letterboxed with object-fit: contain, so the drawn game
    // is smaller than the element box: subtract the bars on each side first.
    const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
    const shownW = canvas.width * scale;
    const shownH = canvas.height * scale;
    const offsetX = rect.left + (rect.width - shownW) / 2;
    const offsetY = rect.top + (rect.height - shownH) / 2;
    return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
  }
  function codeToAction(code) {
    return keyMap[code] || null;
  }
  window.addEventListener('keydown', (e) => {
    const action = codeToAction(e.code);
    if (action) {
      e.preventDefault();
      markActivity();
      if (!keys.has(action)) pressed.add(action);
      keys.add(action);
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        pendingMove.add(action);
        touchTarget.active = false;
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = codeToAction(e.code);
    // Releasing a key is activity too: without this, a key held down for a
    // while and then released would read as idle for the whole hold.
    markActivity();
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    markActivity();
    const pos = toGameCoords(e.clientX, e.clientY);
    pointerDownAt = Date.now();
    pointerDownX = pos.x;
    pointerDownY = pos.y;
    pointerDragging = false;
    mouse.x = pos.x;
    mouse.y = pos.y;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointerDownAt) return;
    const pos = toGameCoords(e.clientX, e.clientY);
    mouse.x = pos.x;
    mouse.y = pos.y;
    // Dragging steers the player like a virtual joystick: keep running there.
    if (Math.hypot(pos.x - pointerDownX, pos.y - pointerDownY) > 24) {
      pointerDragging = true;
      touchTarget.active = true;
      touchTarget.x = pos.x;
      touchTarget.y = pos.y;
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!pointerDownAt) return;
    markActivity();
    const pos = toGameCoords(e.clientX, e.clientY);
    const heldMs = Date.now() - pointerDownAt;
    const moved = Math.hypot(pos.x - pointerDownX, pos.y - pointerDownY);
    pointerDownAt = 0;
    if (pointerDragging || heldMs > 300 || moved > 15) {
      // A drag or long press is a run order, not a click.
      touchTarget.active = true;
      touchTarget.x = pos.x;
      touchTarget.y = pos.y;
      return;
    }
    mouse.x = pos.x;
    mouse.y = pos.y;
    mouse.clickX = pos.x;
    mouse.clickY = pos.y;
    mouse.clicked = true;
  });
  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('left') || pendingMove.has('left')) x -= 1;
    if (keys.has('right') || pendingMove.has('right')) x += 1;
    if (keys.has('up') || pendingMove.has('up')) y -= 1;
    if (keys.has('down') || pendingMove.has('down')) y += 1;
    // The latch is read once: a tap that landed between frames still moves
    // the player for exactly one frame instead of vanishing.
    pendingMove.clear();
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    if (x !== 0 || y !== 0) return { x, y };
    if (autoVector) return { x: autoVector.x, y: autoVector.y };
    return { x: 0, y: 0 };
  }
  function getTouchTarget() {
    return touchTarget;
  }
  function clearTouchTarget() {
    touchTarget.active = false;
  }
  function setTouchTarget(x, y) {
    touchTarget.active = true;
    touchTarget.x = x;
    touchTarget.y = y;
  }
  function setAutoVector(x, y) {
    autoVector = x === null ? null : { x, y };
  }
  function idleMs() {
    // Held input is not idle: a key held down fires keydown only once, so
    // the clock alone would call a player steering with a held arrow idle
    // after half a second — and idle auto-play would then pass or shoot
    // for them, even right after they won the ball. A touch target being
    // steered to is activity too. Only no input at all counts as idle.
    if (keys.size > 0 || touchTarget.active) return 0;
    return Date.now() - lastActivityAt;
  }
  function clearStale() {
    pressed.clear();
    mouse.clicked = false;
    pendingMove.clear();
    touchTarget.active = false;
    autoVector = null;
    lastActivityAt = Date.now();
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
  return {
    moveVector, consumeClick, consumePress, isDown, mouse,
    getTouchTarget, clearTouchTarget, setTouchTarget, setAutoVector, idleMs, clearStale,
  };
}
