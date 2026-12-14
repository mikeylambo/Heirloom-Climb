/**
 * Some hosts (an embedded viewer, a locked-down frame) forbid the Gamepad API by permissions policy, and there
 * `navigator.getGamepads()` throws instead of returning an empty list. The frame loop and the shell both poll it
 * every frame, so one throw stopped the scene from drawing. If the call throws, replace it with one that reports
 * no pads. Returns whether the guard had to step in.
 */
export function guardGamepads(nav: { getGamepads?: () => unknown } | undefined = typeof navigator === "undefined" ? undefined : navigator): boolean {
  if (!nav || typeof nav.getGamepads !== "function") return false;
  try {
    nav.getGamepads();
    return false;
  } catch {
    Object.defineProperty(nav, "getGamepads", { value: () => [], configurable: true, writable: true });
    return true;
  }
}
