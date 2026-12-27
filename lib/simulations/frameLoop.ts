/** Calls `tick` once per screen refresh until the returned function is called. */
export function onEachFrame(tick: () => void) {
  let frame = requestAnimationFrame(function loop() {
    tick();
    frame = requestAnimationFrame(loop);
  });
  return () => cancelAnimationFrame(frame);
}
