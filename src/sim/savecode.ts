import { deserializeHouse, serializeHouse } from "./save";
import type { House } from "./types";

const PREFIX = "HC1:";

/** The whole house as one line of text, to keep somewhere safe or carry to another browser. */
export function encodeSave(house: House): string {
  const bytes = new TextEncoder().encode(serializeHouse(house));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return PREFIX + btoa(binary);
}

/** The house in a pasted code, or undefined if it is not one. Never repairs a bad code into a fresh house. */
export function decodeSave(code: string): House | undefined {
  const text = code.trim().replace(/\s+/g, "");
  if (!text.startsWith(PREFIX)) return undefined;
  try {
    const binary = atob(text.slice(PREFIX.length));
    const json = new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    const { house, recovered } = deserializeHouse(json);
    return recovered ? undefined : house;
  } catch {
    return undefined;
  }
}
