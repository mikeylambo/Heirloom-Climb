/** Shape before colour: every pane, stat and door has its own silhouette. */
const PATHS: Record<string, string> = {
  // panes
  keen: "M16 2l4 1-9 19-3-1zM8 3l3 1-6 12-3-1z",
  barbed: "M12 1l2 7 6-3-3 6 6 1-6 2 3 6-6-3-2 7-2-7-6 3 3-6-6-1 6-2-3-6 6 3z",
  leech: "M12 2c4 6 7 9.5 7 13a7 7 0 0 1-14 0c0-3.500 3-7 7-13zm-3 12v2h2v2h2v-2h2v-2h-2v-2h-2v2z",
  ward: "M12 2l8 3v6c0 5-3.4 9.600-8 11-4.600-1.400-8-6-8-11V5z",
  cleave: "M2 15C5 6 13 2 22 4c-6 1-11 5-13 11l4 1-7 6-4-8z",
  firstblood: "M14 1L4 13h6l-2 10 12-14h-7z",
  // An executioner's axe on a slanted haft, so it cannot read as a letter.
  headsman: "M2 20.500l12-12 1.500 1.500-12 12zM12 4.500c3-3.500 8.500-3 10.500 1.500 1.500 3.500-.500 8-4 9.500.500-2.500-.500-5-2.500-7s-4.500-3-7-2.500z",
  // an empty arched frame
  young: "M12 2c4.400 0 8 3.600 8 8v12H4V10c0-4.400 3.600-8 8-8zm0 3a5 5 0 0 0-5 5v9h10v-9a5 5 0 0 0-5-5z",
  // three panes stacked, each deeper than the last
  kindred: "M12 1l5 5-5 5-5-5zm-6 8l5 5-5 5-5-5zm12 0l5 5-5 5-5-5zM12 17l3 3-3 3-3-3z",
  // a halo above a lead came
  saint: "M12 1c5 0 9 1.800 9 4s-4 4-9 4-9-1.800-9-4 4-4 9-4zm0 2.200c-3.800 0-6.500 1-6.500 1.800S8.200 6.800 12 6.800s6.500-1 6.500-1.800S15.800 3.200 12 3.200zM10 11h4v12h-4z",
  flurry: "M3 4l8 8-8 8v-5l3-3-3-3zm9 0l9 8-9 8v-5l4-3-4-3z",
  crown: "M3 17l1-11 5 5 3-8 3 8 5-5 1 11zm0 2h18v3H3z",
  tear: "M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 4c2.500 4 4.500 6 4.500 8.500a4.500 4.500 0 0 1-9 0C7.500 11 9.500 9 12 5z",
  hollow: "M12 5c5 0 9 3 11 7-2 4-6 7-11 7S3 16 1 12c2-4 6-7 11-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z",
  heart: "M12 22S2 15.500 2 8.500A5.500 5.500 0 0 1 12 5a5.500 5.500 0 0 1 10 3.500C22 15.500 12 22 12 22z",
  thirst: "M3 4c5 3 13 3 18 0-1 5-3 7-3 7l-2 11-2-10h-4l-2 10-2-11S4 9 3 4z",
  frenzy: "M12 2a10 10 0 1 1-10 10h4a6 6 0 1 0 6-6c-2 0-3.500 1-4 2.500L11 10 3 12 2 4l3 2.500C6.500 3.800 9 2 12 2z",
  pyre: "M12 1c3 5 7 7.500 7 12.500a7 7 0 0 1-14 0c0-3 1.500-5.500 3-7 0 2.500 1 3.500 2 3.500 0-3.500.5-6 2-9z",
  deathless: "M12 2a8 8 0 0 0-8 8c0 3 1.600 5.500 4 6.800V21h2v-2h1v2h2v-2h1v2h2v-4.200c2.400-1.300 4-3.800 4-6.800a8 8 0 0 0-8-8zm-3 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z",
  // stats
  atk: "M19 2l3 1-1 3-9 10 2 2-2 2-3-3-4 5-3-3 5-4-3-3 2-2 2 2z",
  hp: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  spd: "M4 4l9 8-9 8zm9 0l9 8-9 8z",
  lck: "M12 11c-3-1-6-3-4.500-6S12 4 12 7c0-3 3-5 4.500-2S15 10 12 11zm1 1c1-3 3-6 6-4.500S20 12 17 12c3 0 5 3 2 4.500S14 15 13 12zm-1 1c3 1 6 3 4.500 6S12 20 12 17c0 3-3 5-4.500 2S9 14 12 13zm-1-1c-1 3-3 6-6 4.500S4 12 7 12c-3 0-5-3-2-4.500S10 9 11 12z",
  // doors
  forge: "M14 2l8 8-3 3-3-3-10 11-3-3 11-10-3-3z",
  altar: "M12 1l3 7 8 .8-6 5.200 1.800 8L12 17.800 5.200 22 7 14 1 8.800 9 8z",
  rest: "M14 2a10 10 0 1 0 8 14A8 8 0 0 1 14 2z",
  claim: "M3 17l1-11 5 5 3-8 3 8 5-5 1 11zm0 2h18v3H3z",
  // rooms without a fight: a pane on the bench, a pilgrim's staff, an ancestor's candle
  glazier: "M12 1l9 11-9 11-9-11zm0 4.500L6.700 12 12 18.500 17.300 12zM11 9h2v6h-2z",
  pilgrim: "M10 1h3v22h-3zM13 2.500c3.500 0 6 1.200 7.500 3.500-2.500 0-5 1-7.500 1.500zM5 20l5-1v2l-5 1z",
  shade: "M12 1c2.500 3.200 4.500 5.500 4.500 8.500a4.500 4.500 0 0 1-9 0C7.500 6.500 9.500 4.200 12 1zm0 5.500c-1 1.500-2 2.500-2 3.800a2 2 0 0 0 4 0c0-1.300-1-2.300-2-3.800zM8.500 16h7v6h-7z",
  // three small lancets side by side: the gallery of windows
  gallery: "M5 3a3 3 0 0 1 3 3v15H2V6a3 3 0 0 1 3-3zm7 0a3 3 0 0 1 3 3v15H9V6a3 3 0 0 1 3-3zm7 0a3 3 0 0 1 3 3v15h-6V6a3 3 0 0 1 3-3z",
  etch: "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z",
  // controls
  pause: "M6 4h4v16H6zm8 0h4v16h-4z",
  card: "M4 3h16v18H4zm3 4v2h10V7zm0 5v2h7v-2z"
};

export const iconPath = (name: string): string => PATHS[name] ?? PATHS.altar!;

export function iconSvg(name: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${iconPath(name)}"/></svg>`;
}
