import { isBossFloor } from "../sim/foes";
import { placement } from "../sim/heirloom";
import { startChoices } from "../sim/run";
import type { House } from "../sim/types";

/**
 * First-time lessons. Each is one line, shown once per house at the moment it matters,
 * so the game teaches in play rather than in a manual. Order matters: the first that applies is shown.
 */
export interface LessonContext {
  screen: "title" | "heir" | "door" | "fight" | "forge" | "grave";
  /** The forge is asking which pane to break or which curse to lift. */
  mode?: "break" | "cleanse";
  /** The grave is for a heir whose killer took a pane. */
  theft?: boolean;
  won?: boolean;
}

export interface Lesson {
  id: string;
  text: string;
}

const LESSONS: { id: string; text: string; when: (house: House, ctx: LessonContext) => boolean }[] = [
  {
    id: "heirloom",
    text: "Heirs fall. The heirloom does not. Choose who carries it first.",
    when: (h, c) => c.screen === "heir" && h.generation === 1 && !h.heirloom.panes.length
  },
  {
    id: "waypoint",
    text: "The heirloom remembers the way past every boss it has slain.",
    when: (h, c) => c.screen === "heir" && startChoices(h).length > 0
  },
  {
    id: "stake",
    text: "Each boss fears certain panes. Set one to blunt it; stake it to break it.",
    when: (h, c) => c.screen === "door" && Boolean(h.run && isBossFloor(h.run.floor))
  },
  {
    id: "thief",
    text: "A killer waits behind that door with your pane. Win it back deeper.",
    when: (h, c) => c.screen === "door" && Boolean(h.run?.doors.some((d) => d.role === "thief"))
  },
  {
    id: "doors",
    text: "Each door is a fight. Its gem shows what winning earns.",
    when: (_, c) => c.screen === "door"
  },
  {
    id: "fight",
    text: "The heir fights alone. Your choices come between fights.",
    when: (_, c) => c.screen === "fight"
  },
  {
    id: "room",
    text: "No fight in this room. What it asks for is the window.",
    when: (h, c) => c.screen === "forge" && !c.mode && h.run?.offers[0]?.kind === "event"
  },
  {
    id: "break",
    text: "The window holds five. Break one to make room.",
    when: (_, c) => c.screen === "forge" && c.mode === "break"
  },
  {
    id: "altar",
    text: "Curses are strong, but may bite. An altar can lift one.",
    when: (h, c) => c.screen === "forge" && !c.mode && h.run?.offers[0]?.kind === "altar"
  },
  {
    id: "deepen",
    text: "The same pane again sets it deeper, and stronger.",
    when: (h, c) => c.screen === "forge" && !c.mode && Boolean(h.run?.offers[0]?.panes.some((p) => placement(h.heirloom, p) === "deepen"))
  },
  {
    id: "forge",
    text: "Set a pane in the window. It stays when this heir falls.",
    when: (h, c) => c.screen === "forge" && !c.mode && h.run?.offers[0]?.kind === "forge"
  },
  {
    id: "theft",
    text: "Its killer holds the pane now. Beat them to win it back, deeper.",
    when: (_, c) => c.screen === "grave" && Boolean(c.theft) && !c.won
  },
  {
    id: "grave",
    text: "This heir is gone, but every pane they set is still in the window.",
    when: (h, c) => c.screen === "grave" && !c.won && h.heirloom.panes.length > 0
  }
];

/** The lesson to show now, if one applies that this house has not seen. */
export function lessonFor(house: House, ctx: LessonContext): Lesson | undefined {
  const taught = new Set(house.taught ?? []);
  // A house that has already lost a few heirs knows the basics, even if it began before lessons existed.
  if (house.generation > 3 || house.age > 1) for (const id of BASICS) taught.add(id);
  const found = LESSONS.find((l) => !taught.has(l.id) && l.when(house, ctx));
  return found ? { id: found.id, text: found.text } : undefined;
}

/** What any house past its first few heirs has already learned by playing. */
const BASICS = ["heirloom", "doors", "fight", "forge", "deepen", "grave"];

/** Marks a lesson as seen. */
export function teach(house: House, id: string): void {
  if (!(house.taught ?? []).includes(id)) house.taught = [...(house.taught ?? []), id];
}

/** Every lesson, for a house that wants none (or a save loaded mid-game). */
export const ALL_LESSONS = LESSONS.map((l) => l.id);

export const lessonHtml = (lesson: Lesson | undefined, cls = ""): string =>
  lesson ? `<p class="lesson ${cls}" role="note"><span>${lesson.text}</span></p>` : "";
