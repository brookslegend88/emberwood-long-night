// EMBERWOOD: The Long Night — keyboard and mouse input, build selection.
(function (EW) {
  const I = {
    keys: {}, pressed: {}, mouse: { x: 0, y: 0, clicked: false },
    buildIndex: 0, wallVertical: false,
  };
  EW.Input = I;

  I.attach = function (canvas, onFirstGesture) {
    let gestured = false;
    const gesture = () => { if (!gestured) { gestured = true; if (onFirstGesture) onFirstGesture(); } };
    window.addEventListener('keydown', (e) => {
      gesture();
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!I.keys[k]) I.pressed[k] = true;
      I.keys[k] = true;
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) >= 0) e.preventDefault();
      if (k >= '1' && k <= '6') I.buildIndex = Number(k) - 1;
      if (k === 'b') I.buildIndex = (I.buildIndex + 1) % 6;
      if (k === 'r') I.wallVertical = !I.wallVertical;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      I.keys[k] = false;
    });
    canvas.addEventListener('mousedown', (e) => {
      gesture();
      const r = canvas.getBoundingClientRect();
      I.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      I.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      I.mouse.clicked = true;
    });
    window.addEventListener('blur', () => { I.keys = {}; });
  };

  I.down = function (k) { return !!I.keys[k]; };
  // Edge-triggered: true once per key press, then cleared at end of frame.
  I.hit = function (k) { return !!I.pressed[k]; };
  I.endFrame = function () { I.pressed = {}; I.mouse.clicked = false; };

  I.moveVec = function () {
    let x = 0, y = 0;
    if (I.down('a') || I.down('ArrowLeft')) x -= 1;
    if (I.down('d') || I.down('ArrowRight')) x += 1;
    if (I.down('w') || I.down('ArrowUp')) y -= 1;
    if (I.down('s') || I.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x: x, y: y };
  };

  I.selectedBuild = function () { return EW.BUILD_ORDER[I.buildIndex]; };
})(window.EW = window.EW || {});
