interface FloatingItem {
  el: HTMLDivElement;
  x: number;
  y: number;
  vy: number;
  age: number;
  life: number;
  w: number;
  h: number;
}

/** Projects crisp floating FF combat numbers, status tags, and title bursts above 3D sprites. */
export class FloatingTextLayer {
  private readonly items: FloatingItem[] = [];

  constructor(private readonly root: HTMLElement) {}

  spawn(
    x: number,
    y: number,
    text: string,
    options: { color?: string; crit?: boolean; label?: boolean; life?: number; mark?: { svg: string; motion: string } } = {}
  ): void {
    const el = document.createElement("div");
    el.className = "float-num";
    if (options.crit) el.classList.add("float-num--crit");
    if (options.label) el.classList.add("float-num--label");
    const inner = document.createElement("span");
    inner.textContent = text;
    if (options.mark) {
      // A pane's mark: its icon, moving its own way, above its name.
      el.classList.add("float-num--mark", options.mark.motion);
      const icon = document.createElement("i");
      icon.innerHTML = options.mark.svg;
      el.appendChild(icon);
    }
    el.appendChild(inner);
    el.style.color = options.color ?? "#ffffff";
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.root.appendChild(el);
    const box = el.getBoundingClientRect();
    const item: FloatingItem = {
      el,
      x,
      y,
      vy: options.label ? -38 : -54,
      age: 0,
      life: options.life ?? (options.crit ? 1.05 : 0.85),
      w: box.width || 60,
      h: box.height || 40
    };
    // Never on top of another: climb above whatever is still readable at this spot.
    for (let tries = 0; tries < 8; tries++) {
      const under = this.items.find(
        (it) => it.age < it.life * 0.75 && Math.abs(it.x - item.x) < (it.w + item.w) * 0.45 && Math.abs(it.y - item.y) < (it.h + item.h) * 0.5
      );
      if (!under) break;
      item.y = under.y - (under.h + item.h) * 0.5 - 2;
    }
    el.style.top = `${item.y}px`;
    this.items.push(item);
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!;
      it.age += dt;
      if (it.age >= it.life) {
        it.el.remove();
        this.items.splice(i, 1);
        continue;
      }
      it.y += it.vy * dt;
      it.vy *= Math.exp(-2.4 * dt);
      const alpha = it.age > it.life * 0.65 ? 1 - (it.age - it.life * 0.65) / (it.life * 0.35) : 1;
      it.el.style.top = `${it.y}px`;
      it.el.style.opacity = `${Math.max(0, alpha)}`;
    }
  }

  clear(): void {
    for (const it of this.items) it.el.remove();
    this.items.length = 0;
  }
}
