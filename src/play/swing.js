const FRESH = 1.55, STARTED = 1.8, PURPOSE = 4;
export function nudge(swing, dx, dy) {
  if (swing.left > FRESH && swing.left <= STARTED) return null; const by = swing.by ??= { x: 0, y: 0 }; by.x += dx; by.y += dy; return Math.hypot(by.x, by.y) < PURPOSE ? null : by;
}
export function keep(aim, by, up, far) {
  const yaw = Math.atan(Math.tan(aim.yaw) + by / far); return { yaw, pitch: Math.atan((Math.tan(aim.pitch) * far / Math.cos(aim.yaw) - up) * Math.cos(yaw) / far) };
}
