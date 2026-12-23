/**
 * One shared animation loop for every screen, meter and knob on the page.
 *
 * `requestAnimationFrame(fn)` asks the browser to call `fn` just before it paints the next
 * frame (about 60 times a second, and never while the tab is hidden). Instead of one loop
 * per canvas, every display subscribes here; the loop runs only while someone listens.
 * Displays draw straight to their canvas or DOM node, so a frame never re-renders React.
 */

type FrameFn = (now: number) => void;

const subscribers = new Set<FrameFn>();
let handle = 0;

function tick(now: number): void {
  for (const fn of subscribers) fn(now);
  handle = subscribers.size > 0 ? requestAnimationFrame(tick) : 0;
}

/** Call `fn(now)` on every animation frame. Returns an unsubscribe function. */
export function onFrame(fn: FrameFn): () => void {
  subscribers.add(fn);
  if (handle === 0) handle = requestAnimationFrame(tick);
  return () => {
    subscribers.delete(fn);
  };
}

/** `matchMedia` answers a CSS question about the device, in an object that stays up to date. */
let motionQuery: MediaQueryList | undefined;

/**
 * The user asked the system for less motion (an OS accessibility setting). Cheap: ask it on
 * every frame, not once, because the setting can change during a visit.
 */
export function prefersReducedMotion(): boolean {
  motionQuery ??= globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  return motionQuery?.matches ?? false;
}
