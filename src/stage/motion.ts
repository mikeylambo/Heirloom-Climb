import type { FeelDirector } from "@slu/web-shell/feel";

/**
 * One place that decides how much the screen may move. Reduced motion turns off shake and hit-stop outright
 * (the shell alone only softens shake), and hit-stop is divided by fight speed so 3x stays 3x.
 */
export interface MotionPolicy {
  reduced: boolean;
  speed: number;
}

const policies = new WeakMap<FeelDirector, MotionPolicy>();

/** Hit-stop after the policy: none when reduced, shorter at higher speed. */
export const scaledHitstop = (ms: number, policy: MotionPolicy): number => (policy.reduced ? 0 : ms / Math.max(1, policy.speed));

export function applyMotion(feel: FeelDirector, change: Partial<MotionPolicy>): MotionPolicy {
  let policy = policies.get(feel);
  if (!policy) {
    policy = { reduced: false, speed: 1 };
    policies.set(feel, policy);
    // Every hit-stop, from impact bundles or panes, goes through this one gate.
    const time = feel.time;
    const raw = time.hitstop.bind(time);
    const gate = policy;
    time.hitstop = (ms: number) => {
      const held = scaledHitstop(ms, gate);
      if (held > 0) raw(held);
    };
  }
  Object.assign(policy, change);
  feel.accessibility = { ...feel.accessibility, screenShake: policy.reduced ? 0 : 1, reducedMotion: policy.reduced };
  if (policy.reduced) feel.shake.trauma = 0;
  return policy;
}
