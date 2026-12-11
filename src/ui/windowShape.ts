/** The five panes of the lancet, in a 100 × 150 box. Slots fill from the sill upward. */
export const PANE_SHAPES: { points: [number, number][]; centre: [number, number] }[] = [
  { points: [[6, 98], [50, 108], [50, 146], [6, 146]], centre: [28, 124] },
  { points: [[50, 108], [94, 98], [94, 146], [50, 146]], centre: [72, 124] },
  { points: [[6, 48], [50, 60], [50, 108], [6, 98]], centre: [28, 78] },
  { points: [[50, 60], [94, 48], [94, 98], [50, 108]], centre: [72, 78] },
  { points: [[6, 48], [12, 28], [28, 12], [50, 3], [72, 12], [88, 28], [94, 48], [50, 60]], centre: [50, 33] }
];

export const OUTLINE: [number, number][] = [[6, 146], [6, 48], [12, 28], [28, 12], [50, 3], [72, 12], [88, 28], [94, 48], [94, 146]];

export const KIND_COLORS = { forged: "#e0a53a", earned: "#f4e9bd", cursed: "#8a4ad0" } as const;
