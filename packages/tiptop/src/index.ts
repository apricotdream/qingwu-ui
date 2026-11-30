export type TiptopDirection = "auto" | "top" | "bottom";
export type TiptopAnimation = "typewriter" | "fade" | "none";

export interface TiptopOptions {
  content: string;
  /** 气泡的定位边界，默认使用浏览器视口。 */
  container?: HTMLElement;
  /** 自动模式优先向上，其次向下。两侧都放不下时使用空间较大的一侧。 */
  direction?: TiptopDirection;
  /** 默认为打字机效果。 */
  animation?: TiptopAnimation;
}

let nextId = 0;

export class Tiptop {
  readonly #trigger: HTMLElement;
  readonly #document: Document;
  readonly #view: Window;
  readonly #bubble: HTMLDivElement;
  readonly #description: HTMLSpanElement;
  readonly #frame: HTMLDivElement;
  readonly #copy: HTMLSpanElement;
  readonly #container?: HTMLElement;
  readonly #motion: MediaQueryList;
  readonly #events = new AbortController();
  #openEvents?: AbortController;
  #observer?: ResizeObserver;
  #content: string;
  #direction: TiptopDirection;
  #animation: TiptopAnimation;
  #pinned = false;
  #closeTimer = 0;
  #typingTimer = 0;
  #positionFrame = 0;

  constructor(trigger: HTMLElement, options: TiptopOptions) {
    const doc = trigger.ownerDocument;
    const view = doc.defaultView;
    if (!view) throw new TypeError("Tiptop 需要浏览器中的触发元素");

    this.#trigger = trigger;
    this.#document = doc;
    this.#view = view;
    this.#container = options.container;
    this.#motion = view.matchMedia("(prefers-reduced-motion: reduce)");
    this.#content = options.content;
    this.#direction = options.direction ?? "auto";
    this.#animation = options.animation ?? "typewriter";

    this.#bubble = doc.createElement("div");
    this.#bubble.id = `qw-tiptop-${++nextId}`;
    this.#bubble.className = "qw-tiptop";
    this.#bubble.setAttribute("role", "tooltip");
    this.#bubble.hidden = true;
    this.#description = doc.createElement("span");
    this.#description.className = "qw-tiptop__description";
    this.#description.textContent = this.#content;
    this.#frame = doc.createElement("div");
    this.#frame.className = "qw-tiptop__frame";
    this.#frame.setAttribute("aria-hidden", "true");
    this.#copy = doc.createElement("span");
    this.#copy.className = "qw-tiptop__copy";
    this.#frame.append(this.#copy);
    this.#bubble.append(this.#description, this.#frame);
    (trigger.closest("dialog") ?? doc.body).append(this.#bubble);
    trigger.setAttribute(
      "aria-describedby",
      [trigger.getAttribute("aria-describedby"), this.#bubble.id].filter(Boolean).join(" "),
    );

    const { signal } = this.#events;
    trigger.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType !== "touch") this.#show();
      },
      { signal },
    );
    trigger.addEventListener("pointerleave", this.#scheduleClose, { signal });
    trigger.addEventListener(
      "focus",
      () => {
        if (trigger.matches(":focus-visible")) this.#show();
      },
      { signal },
    );
    trigger.addEventListener("blur", this.#scheduleClose, { signal });
    trigger.addEventListener(
      "click",
      () => {
        if (this.#pinned) this.close();
        else this.open();
      },
      { signal },
    );
    this.#bubble.addEventListener("pointerenter", () => view.clearTimeout(this.#closeTimer), {
      signal,
    });
    this.#bubble.addEventListener("pointerleave", this.#scheduleClose, { signal });
  }

  /** 打开并固定气泡，可通过再次点按触发元素、点按外部或 Escape 关闭。 */
  open(): void {
    if (this.#events.signal.aborted) return;
    this.#pinned = true;
    this.#show();
  }

  close(): void {
    this.#pinned = false;
    this.#view.clearTimeout(this.#closeTimer);
    this.#view.clearTimeout(this.#typingTimer);
    this.#view.cancelAnimationFrame(this.#positionFrame);
    this.#positionFrame = 0;
    this.#openEvents?.abort();
    this.#openEvents = undefined;
    this.#observer?.disconnect();
    this.#observer = undefined;
    this.#bubble.hidden = true;
  }

  setOptions(options: Partial<Omit<TiptopOptions, "container">>): void {
    const previousContent = this.#content;
    const previousAnimation = this.#animation;
    this.#content = options.content ?? this.#content;
    this.#direction = options.direction ?? this.#direction;
    this.#animation = options.animation ?? this.#animation;
    this.#description.textContent = this.#content;
    if (this.#bubble.hidden) return;
    if (this.#content !== previousContent || this.#animation !== previousAnimation) {
      this.#playAnimation();
    }
    this.#position();
  }

  destroy(): void {
    this.close();
    this.#events.abort();
    this.#bubble.remove();
    const descriptions = this.#trigger.getAttribute("aria-describedby")?.split(/\s+/) ?? [];
    const remaining = descriptions.filter((id) => id && id !== this.#bubble.id);
    if (remaining.length) this.#trigger.setAttribute("aria-describedby", remaining.join(" "));
    else this.#trigger.removeAttribute("aria-describedby");
  }

  #show(): void {
    this.#view.clearTimeout(this.#closeTimer);
    if (!this.#bubble.hidden) return;
    const mount = this.#trigger.closest("dialog") ?? this.#document.body;
    if (this.#bubble.parentElement !== mount) mount.append(this.#bubble);
    this.#bubble.hidden = false;
    this.#playAnimation();
    this.#position();

    this.#openEvents = new AbortController();
    const { signal } = this.#openEvents;
    this.#document.addEventListener(
      "pointerdown",
      (event) => {
        const path = event.composedPath();
        if (!path.includes(this.#trigger) && !path.includes(this.#bubble)) this.close();
      },
      { signal },
    );
    this.#document.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        this.close();
      },
      { signal },
    );
    this.#view.addEventListener("resize", this.#schedulePosition, { signal });
    this.#view.addEventListener("scroll", this.#schedulePosition, { capture: true, signal });
    this.#motion.addEventListener("change", () => this.#playAnimation(), { signal });

    this.#observer = new ResizeObserver(this.#schedulePosition);
    this.#observer.observe(this.#trigger);
    if (this.#container) this.#observer.observe(this.#container);
  }

  #scheduleClose = (): void => {
    this.#view.clearTimeout(this.#closeTimer);
    this.#closeTimer = this.#view.setTimeout(() => {
      if (this.#pinned || this.#trigger.matches(":hover, :focus-visible")) return;
      if (!this.#bubble.matches(":hover")) this.close();
    }, 120);
  };

  #schedulePosition = (): void => {
    if (this.#positionFrame || this.#bubble.hidden) return;
    this.#positionFrame = this.#view.requestAnimationFrame(() => {
      this.#positionFrame = 0;
      this.#position();
    });
  };

  #position(): void {
    const gap = 14;
    const inset = 12;
    const viewport = this.#document.documentElement;
    const container = this.#container?.getBoundingClientRect();
    const top = Math.max(0, container?.top ?? 0);
    const left = Math.max(0, container?.left ?? 0);
    const right = Math.min(viewport.clientWidth, container?.right ?? viewport.clientWidth);
    const bottom = Math.min(viewport.clientHeight, container?.bottom ?? viewport.clientHeight);
    const anchor = this.#trigger.getBoundingClientRect();
    const above = anchor.top - top - gap - inset;
    const below = bottom - anchor.bottom - gap - inset;
    const width = right - left - inset * 2;

    const scrollTop = this.#frame.scrollTop;
    this.#bubble.style.setProperty("--qw-tiptop-available-width", `${Math.max(0, width)}px`);
    this.#bubble.style.removeProperty("--qw-tiptop-available-height");
    const naturalHeight = this.#frame.offsetHeight;
    const side =
      this.#direction === "auto"
        ? above >= naturalHeight || (below < naturalHeight && above >= below)
          ? "top"
          : "bottom"
        : this.#direction;
    const space = side === "top" ? above : below;
    const anchorVisible =
      anchor.width > 0 &&
      anchor.height > 0 &&
      anchor.bottom > top &&
      anchor.top < bottom &&
      anchor.right > left &&
      anchor.left < right;

    this.#bubble.dataset.side = side;
    this.#bubble.toggleAttribute("data-occluded", !anchorVisible || width < 34 || space < 16);
    this.#bubble.style.setProperty("--qw-tiptop-available-height", `${Math.max(0, space)}px`);
    const center = (anchor.left + anchor.right) / 2;
    const bubbleWidth = this.#bubble.offsetWidth;
    const x = Math.max(
      left + inset,
      Math.min(center - bubbleWidth / 2, right - inset - bubbleWidth),
    );
    const y = side === "top" ? anchor.top - gap - this.#bubble.offsetHeight : anchor.bottom + gap;
    const tail = Math.max(16, Math.min(center - x, bubbleWidth - 16));
    this.#bubble.style.left = `${x}px`;
    this.#bubble.style.top = `${y}px`;
    this.#bubble.style.setProperty("--qw-tiptop-tail", `${tail}px`);
    this.#frame.scrollTop = scrollTop;
  }

  #playAnimation(): void {
    this.#view.clearTimeout(this.#typingTimer);
    const effect = this.#motion.matches ? "none" : this.#animation;
    this.#bubble.dataset.animation = effect;
    this.#frame.scrollTop = 0;
    if (effect !== "typewriter" || !this.#content) {
      this.#copy.textContent = this.#content;
      return;
    }

    const segments =
      typeof Intl.Segmenter === "function"
        ? Array.from(new Intl.Segmenter().segment(this.#content), ({ segment }) => segment)
        : Array.from(this.#content);
    const characters = segments.map((segment) => {
      const character = this.#document.createElement("span");
      character.textContent = segment;
      character.setAttribute("data-untyped", "");
      return character;
    });
    this.#copy.replaceChildren(...characters);

    let index = 0;
    const reveal = () => {
      characters[index]?.removeAttribute("data-untyped");
      index += 1;
      if (index < characters.length) this.#typingTimer = this.#view.setTimeout(reveal, 42);
    };
    reveal();
  }
}
