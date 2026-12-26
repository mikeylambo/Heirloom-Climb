/**
 * Update the DOM to match new markup without replacing nodes that did not change shape.
 * The battle HUD refreshes many times a second; rebuilding it would drop focus and swallow clicks.
 */
export function morph(root: HTMLElement, html: string): void {
  const next = document.createElement("template");
  next.innerHTML = html;
  patchChildren(root, next.content);
}

function patchChildren(current: Node, next: Node): void {
  const from = Array.from(current.childNodes);
  const to = Array.from(next.childNodes);
  for (let i = 0; i < to.length; i++) {
    const a = from[i];
    const b = to[i]!;
    if (!a) {
      current.appendChild(b);
    } else if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || keyOf(a) !== keyOf(b)) {
      current.replaceChild(b, a);
    } else if (a.nodeType === Node.TEXT_NODE) {
      if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    } else if (a instanceof Element && b instanceof Element) {
      for (const attr of Array.from(a.attributes)) if (!b.hasAttribute(attr.name)) a.removeAttribute(attr.name);
      for (const attr of Array.from(b.attributes)) {
        if (a.getAttribute(attr.name) !== attr.value) a.setAttribute(attr.name, attr.value);
      }
      patchChildren(a, b);
    }
  }
  for (let i = from.length - 1; i >= to.length; i--) current.removeChild(from[i]!);
}

/** An element with a `data-key` is replaced, not patched, when its key changes: a new screen settles in afresh. */
const keyOf = (n: Node): string | null => (n instanceof Element ? n.getAttribute("data-key") : null);
