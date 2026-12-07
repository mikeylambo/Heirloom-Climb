/** Crisp semantic SVG icons (SLU Rule #9: Shape & behavior before color). */

const PATHS: Record<string, string> = {
  shield: "M12 2L4 5v6c0 5.2 3.4 9.7 8 11 4.6-1.3 8-5.8 8-11V5l-8-3z",
  axe: "M14 4l6 6-4 4-3-3-7 9-2-2 9-7-3-3 4-4z",
  sword: "M19 3l2 2-9 9 2 2-2 2-3-3-4 4-2-2 4-4-3-3 2-2 2 2 9-9z",
  greatsword: "M20 2l2 2-11 11 3 3-2 2-4-4-3 3-2-2 3-3-4-4 2-2 3 3L18 2z",
  rapier: "M21 3l-11 11 2 2-2 2-2-2-3 3-2-2 3-3-2-2 2-2 2 2L19 1l2 2z",
  halberd: "M13 2l6 4-4 5h-2v11h-2V9H7l4-7h2z",
  dagger: "M18 4l2 2-7 7 1 1-2 2-2-2-4 4-2-2 4-4-2-2 2-2 1 1 7-7z",
  mace: "M16 3l2 2-1 2 3 1-1 3-2 1-8 8-2-2 8-8-1-2 2-2-1-2 1-2z",
  sigil: "M12 2l2.9 6.2 6.6.7-5 4.4 1.5 6.5L12 16.4 6 19.8l1.5-6.5-5-4.4 6.6-.7L12 2z",
  halo: "M12 3a9 4 0 1 0 0 8 9 4 0 0 0 0-8zm0 9l2 9h-4l2-9z",
  locket: "M12 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  ring: "M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z",
  lantern: "M9 3h6v3h2l-1 11H8L7 6h2V3zm1 5v7h4V8h-4z",
  crown: "M3 17l2-9 5 4 2-6 2 6 5-4 2 9H3zm0 2h18v2H3v-2z",
  chalice: "M6 3h12v4a6 6 0 0 1-5 5.9V17h4v2H7v-2h4v-4.1A6 6 0 0 1 6 7V3z",
  hourglass: "M6 2h12v3l-4 5 4 5v7H6v-7l4-5-4-5V2z",
  skull: "M12 2a8 8 0 0 0-8 8c0 3 1.6 5.5 4 6.8V20h8v-3.2c2.4-1.3 4-3.8 4-6.8a8 8 0 0 0-8-8zm-3 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm6 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z",
  flame: "M12 2c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-3 1.5-5.5 3-7 0 2 1 3 2 3 0-3 .5-5 1-7z",
  charm: "M12 2l7 6-3 12H8L5 8l7-6zm0 4l-3.5 3 1.5 7h4l1.5-7L12 6z",
  pack: "M7 6V4a5 5 0 0 1 10 0v2h3v15H4V6h3zm2 0h6V4a3 3 0 0 0-6 0v2z",
  relic: "M12 2l8 10-8 10-8-10 8-10z",
  balance: "M11 3h2v16h5v2H6v-2h5V3zM4 8l3 6H1l3-6zm16 0l3 6h-6l3-6z",
  pause: "M6 4h4v16H6V4zm8 0h4v16h-4V4z",
  speed: "M4 5l8 7-8 7V5zm9 0l8 7-8 7V5z",
  card: "M4 3h16v18H4V3zm3 4v2h10V7H7zm0 5v2h7v-2H7z"
};

export function iconSvg(name: string, color = "currentColor"): string {
  const d = PATHS[name] ?? PATHS.sigil!;
  return `<svg class="svg-icon" viewBox="0 0 24 24" fill="${color}" aria-hidden="true"><path d="${d}"/></svg>`;
}
