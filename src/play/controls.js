// A wheel notch is commonly 100 CSS pixels, three lines, or one page.
// Read deltaMode first: some browsers convert deltaY when it isn't read.
export function wheel(view, { deltaMode, deltaY, ctrlKey }) {
  if (!deltaY || ctrlKey) return;
  if (!view.scoped) {
    if (deltaY < 0) view.scoped = true;
    return;
  }
  if (view.mag <= 3 && deltaY > 0) {
    view.scoped = false;
    return;
  }
  const pixels = deltaY * (deltaMode === 1 ? 32 : deltaMode === 2 ? 100 : 1);
  view.mag = Math.min(16, Math.max(3, view.mag * Math.exp(-pixels * 0.0022)));
}

// A request may fail while the browser is releasing a previous pointer lock.
// Retrying after the player has left a case must never capture a menu click.
export function pointer(canvas, doc, playing) {
  let generation = 0, retry;
  function lock() {
    if (!playing() || doc.pointerLockElement || !canvas.requestPointerLock) return;
    clearTimeout(retry);
    const id = ++generation;
    function attempt(left) {
      if (generation !== id || !playing() || doc.pointerLockElement) return;
      canvas.requestPointerLock()?.catch(() => {
        if (left && generation === id && playing()) retry = setTimeout(attempt, 250, left - 1);
      });
    }
    attempt(8);
  }
  function unlock() {
    generation++;
    clearTimeout(retry);
    if (doc.pointerLockElement === canvas) doc.exitPointerLock();
  }
  return { lock, unlock };
}
