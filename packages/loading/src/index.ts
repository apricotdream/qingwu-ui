export type LoadingPosition = `${"top" | "middle" | "bottom"}-${"left" | "center" | "right"}`;
export type LoadingGraphic = "split" | "orbit";
export type LoadingCaptionAnimation = "typewriter" | "fade" | "static";

export interface LoadingOptions {
  position?: LoadingPosition;
  graphic?: LoadingGraphic;
  caption?: string;
  captionAnimation?: LoadingCaptionAnimation;
  stampText?: string;
  waitForStamp?: boolean;
  onProgress?: (elapsedMs: number) => void;
}

export const LOADING_CYCLE_MS = 2600;

const markup = `
  <span class="qw-loading__status" role="status" aria-atomic="true"></span>
  <div class="qw-loading__progress" aria-hidden="true">
    <svg class="qw-loading__graphic" viewBox="0 0 120 120" fill="currentColor">
      <g data-split><circle cx="60" cy="60" r="31"/><g data-pieces hidden></g></g>
      <g data-orbit hidden>
        <circle cx="60" cy="60" r="28" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".28"/>
        <g data-dots><circle cx="60" cy="32" r="6"/><circle cx="60" cy="88" r="4" opacity=".5"/></g>
      </g>
    </svg>
    <div class="qw-loading__caption"><span data-caption-width></span><span data-caption-text></span></div>
  </div>
  <div class="qw-loading__result" aria-hidden="true" hidden>
    <div class="qw-loading__stamp"><span></span></div>
    <span class="qw-loading__label">流程状态</span>
  </div>`;

const stampFrames: Keyframe[] = [
  { opacity: 0, transform: "translateY(-25px) rotate(-15deg) scale(1.37)" },
  { opacity: 1, transform: "rotate(-7deg) scale(.94)", offset: 0.36 },
  { transform: "rotate(-7deg) scale(1.035)", offset: 0.53 },
  { transform: "rotate(-7deg)", offset: 0.73 },
  { transform: "rotate(-7deg)" },
];

interface Piece {
  path: SVGPathElement;
  x: number;
  y: number;
  rotation: number;
  returnDuration: number;
}

function ease(value: number) {
  const progress = Math.max(0, Math.min(1, value));
  return progress * progress * (3 - 2 * progress);
}

function shuffle(values: number[]) {
  return values
    .map((value) => ({ value, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);
}

function characters(text: string) {
  return typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
    : Array.from(text);
}

export class Loading {
  readonly el: HTMLElement;
  #view: Window;
  #motion: MediaQueryList;
  #options: LoadingOptions;
  #status: HTMLElement;
  #progress: HTMLElement;
  #caption: HTMLElement;
  #captionText: HTMLElement;
  #captionWidth: HTMLElement;
  #split: SVGGElement;
  #whole: SVGCircleElement;
  #piecesGroup: SVGGElement;
  #orbit: SVGGElement;
  #dots: SVGGElement;
  #result: HTMLElement;
  #stamp: HTMLElement;
  #stampText: HTMLElement;
  #pieces: Piece[] = [];
  #characters: string[] = [];
  #time = 0;
  #frame = 0;
  #previousFrame: number | undefined;
  #playing = true;
  #destroyed = false;
  #stampAnimation: Animation | undefined;
  #completion: Promise<boolean> | undefined;

  constructor(root: HTMLElement, options: LoadingOptions = {}) {
    const doc = root.ownerDocument;
    const view = doc.defaultView;
    if (!view) throw new Error("加载动画需要浏览器窗口");
    this.#view = view;
    this.#motion = view.matchMedia("(prefers-reduced-motion: reduce)");
    this.#options = { ...options };
    this.el = doc.createElement("div");
    this.el.className = "qw-loading";
    this.el.innerHTML = markup;
    const get = <T extends Element = HTMLElement>(selector: string) => {
      const element = this.el.querySelector<T>(selector);
      if (!element) throw new Error(`加载动画缺少元素 ${selector}`);
      return element;
    };
    this.#status = get(".qw-loading__status");
    this.#progress = get(".qw-loading__progress");
    this.#caption = get(".qw-loading__caption");
    this.#captionText = get("[data-caption-text]");
    this.#captionWidth = get("[data-caption-width]");
    this.#split = get("[data-split]");
    this.#whole = get("[data-split] circle");
    this.#piecesGroup = get("[data-pieces]");
    this.#orbit = get("[data-orbit]");
    this.#dots = get("[data-dots]");
    this.#result = get(".qw-loading__result");
    this.#stamp = get(".qw-loading__stamp");
    this.#stampText = get(".qw-loading__stamp span");
    this.#motion.addEventListener("change", this.#handleMotion);
    root.append(this.el);
    this.#updateOptions();
    this.start();
  }

  start(): void {
    if (this.#destroyed) return;
    this.#stopFrame();
    this.#stampAnimation?.cancel();
    this.#stampAnimation = undefined;
    this.#completion = undefined;
    this.#time = 0;
    this.#makePieces();
    this.#result.hidden = true;
    this.#progress.hidden = false;
    this.#announceLoading();
    this.#render();
    this.play();
  }

  setOptions(options: Partial<LoadingOptions>): void {
    Object.assign(this.#options, options);
    this.#updateOptions();
    if (!this.#progress.hidden) {
      this.#announceLoading();
      this.#render();
    }
  }

  /** 任务完成后盖章。等待模式被重新开始或销毁打断时，返回 false。 */
  finish(): Promise<boolean> {
    if (this.#destroyed) return Promise.resolve(false);
    if (this.#completion) return this.#completion;
    this.pause();
    const text = this.#options.stampText?.trim() || "通过";
    this.#stampText.textContent = text;
    this.#stampText.toggleAttribute("data-compact", characters(text).length > 3);
    this.#progress.hidden = true;
    this.#result.hidden = false;
    this.#status.textContent = `流程状态：${text}`;

    if (!this.#motion.matches) {
      this.#stampAnimation = this.#stamp.animate(stampFrames, {
        duration: 780,
        easing: "cubic-bezier(.3, .02, .3, 1)",
      });
    }
    this.#completion =
      this.#options.waitForStamp && this.#stampAnimation
        ? this.#stampAnimation.finished.then(
            () => true,
            () => false,
          )
        : Promise.resolve(true);
    return this.#completion;
  }

  play(): void {
    if (this.#destroyed || this.#progress.hidden) return;
    this.#playing = true;
    if (!this.#motion.matches && !this.#frame) {
      this.#frame = this.#view.requestAnimationFrame(this.#tick);
    }
  }

  pause(): void {
    this.#playing = false;
    this.#stopFrame();
  }

  seek(elapsedMs: number): void {
    if (this.#destroyed || this.#progress.hidden) return;
    this.pause();
    this.#time = Math.max(0, Math.min(elapsedMs, LOADING_CYCLE_MS));
    this.#render();
  }

  destroy(): void {
    this.#destroyed = true;
    this.pause();
    this.#stampAnimation?.cancel();
    this.#motion.removeEventListener("change", this.#handleMotion);
    this.el.remove();
  }

  #updateOptions(): void {
    this.el.dataset.position = this.#options.position ?? "bottom-right";
    const useSplit = this.#options.graphic !== "orbit";
    this.#split.toggleAttribute("hidden", !useSplit);
    this.#orbit.toggleAttribute("hidden", useSplit);
    const text = this.#options.caption ?? "正在加载，请稍候…";
    this.#characters = characters(text);
    this.#captionWidth.textContent = text;
    this.#caption.hidden = !text.trim();
  }

  #announceLoading(): void {
    const text = this.#options.caption?.trim() || "正在加载";
    if (this.#status.textContent !== text) this.#status.textContent = text;
  }

  #makePieces(): void {
    const turns = shuffle(
      [0.3, 0.55, 0.9, 1.25, 1.65].map((weight) => weight + Math.random() * 0.3),
    );
    const returns = shuffle(
      [0.32, 0.47, 0.62, 0.77, 0.92].map((value) => value + Math.random() * 0.12),
    );
    const total = turns.reduce((sum, turn) => sum + turn, 0);
    let angle = Math.random() * 2 * Math.PI;
    const point = (radians: number) =>
      [60 + 31 * Math.cos(radians), 60 + 31 * Math.sin(radians)].join(" ");

    this.#pieces = turns.map((turn, index) => {
      const start = angle;
      angle += (turn / total) * 2 * Math.PI;
      const middle = (start + angle) / 2;
      const distance = 13 + Math.random() * 8;
      const path = this.el.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M 60 60 L ${point(start)} A 31 31 0 0 1 ${point(angle)} Z`);
      return {
        path,
        x: Math.cos(middle) * distance,
        y: Math.sin(middle) * distance,
        rotation: (Math.random() - 0.5) * 20,
        returnDuration: returns[index] ?? 0.32,
      };
    });
    this.#piecesGroup.replaceChildren(...this.#pieces.map(({ path }) => path));
  }

  #render(): void {
    const seconds = this.#time / 1000;
    const still = this.#motion.matches;
    if (this.#options.graphic === "orbit") {
      this.#dots.setAttribute(
        "transform",
        `rotate(${still ? 0 : (360 * this.#time) / LOADING_CYCLE_MS} 60 60)`,
      );
    } else {
      const separation = still ? 0 : ease((seconds - 0.28) / 0.58);
      const returnElapsed = seconds - 1.02;
      let isSplit = false;
      for (const { path, x, y, rotation, returnDuration } of this.#pieces) {
        const spread = separation * (1 - ease(returnElapsed / returnDuration));
        isSplit ||= spread > 0;
        path.setAttribute(
          "transform",
          `translate(${x * spread} ${y * spread}) rotate(${rotation * spread} 60 60)`,
        );
      }
      const merged = returnElapsed >= 0 && !isSplit;
      const weight = merged || still ? 1 : 1 - ease((seconds - 0.38) / 0.18);
      this.#split.style.setProperty("--qw-loading-merge-weight", `${weight * 100}%`);
      this.#whole.toggleAttribute("hidden", isSplit);
      this.#piecesGroup.toggleAttribute("hidden", !isSplit);
    }

    const mode = still ? "static" : (this.#options.captionAnimation ?? "typewriter");
    const count = this.#characters.length;
    const shown =
      mode === "typewriter" ? Math.floor(this.#time / Math.min(88, 1250 / count)) + 1 : count;
    const text = this.#characters.slice(0, shown).join("");
    if (this.#captionText.textContent !== text) this.#captionText.textContent = text;
    this.#captionText.style.opacity = mode === "fade" ? String(ease(seconds / 0.58)) : "1";
    this.#caption.toggleAttribute("data-caret", mode === "typewriter" && shown < count);
    this.#options.onProgress?.(this.#time);
  }

  #tick = (now: number): void => {
    this.#frame = 0;
    if (this.#previousFrame !== undefined) this.#time += now - this.#previousFrame;
    this.#previousFrame = now;
    if (this.#time >= LOADING_CYCLE_MS) {
      this.#time %= LOADING_CYCLE_MS;
      this.#makePieces();
    }
    this.#render();
    if (this.#playing) this.play();
  };

  #stopFrame(): void {
    this.#view.cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#previousFrame = undefined;
  }

  #handleMotion = (): void => {
    if (this.#motion.matches) {
      if (this.#stampAnimation?.playState === "running") this.#stampAnimation.finish();
      this.#stopFrame();
    } else if (this.#playing) {
      this.play();
    }
    if (!this.#progress.hidden) this.#render();
  };
}
