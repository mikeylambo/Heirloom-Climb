/** Which vow brings each rule, and the dials the vows turn. No imports, so every rules module can read it. */

/**
 * The vow number each rule starts at. Vows stack, so a rule holds from its vow onward. `grasp` (a boss that kills
 * takes two panes) and `longDark` (dulled panes two tiers lower) are kept as rules but sit on no vow: measured at
 * vow 8 each was a wall (Grasp pushed lost-for-good to 78%; Long Dark a median of 137 heirs), so 99 leaves them off.
 * The last vow gives up the rose instead: the reward for the whole heirloom is what the final vow asks for.
 */
export const VOW = { leanForge: 1, bitterGlass: 2, dust: 3, plainReturn: 4, highTower: 5, shortMemory: 6, fearless: 7, darkRose: 8, longDark: 99, grasp: 99 };

/**
 * `highTower`: how many floors higher bosses fight under the High Tower. At a whole floor it was a wall (vow 5 median 36, p90 182).
 * `bitter`: how much more often curses bite under Bitter Glass.
 */
export const VOW_DIALS = { highTower: 0.5, bitter: 1.3 };

