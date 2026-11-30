export type ModalSectionLayout = "start" | "center" | "end" | "space-between";

export interface ModalSectionOptions {
  /** 替换区域内容。字符串作为纯文本，null 清空。 */
  content?: Node | string | null;
  /** 子项在主轴上的对齐方式。 */
  layout?: ModalSectionLayout;
  /** 子项横排或竖排，默认横排。 */
  direction?: "row" | "column";
  /** 隐藏区域并移出布局，保留其中的内容。 */
  hidden?: boolean;
}

export interface ModalOptions {
  header?: ModalSectionOptions;
  footer?: ModalSectionOptions;
  /** 隐藏中间内容区的滚动条，保留滚动能力。默认 false。 */
  hideScrollbar?: boolean;
  /** 遮罩透明，继续拦截背景交互，点击遮罩也不关闭。默认 false。 */
  transparentBackdrop?: boolean;
  /** 禁止通过 Esc 或点击遮罩关闭，仍可调用 close()。默认 true。 */
  closeOnlyFromControls?: boolean;
  /** 禁止打开。切换为 true 时关闭已打开的弹窗，切回 false 后可再次打开。 */
  disabled?: boolean;
}

/** 增强原生 dialog。面板与内容区分别使用 qw-modal__panel 和 qw-modal__body。 */
export class Modal {
  readonly #dialog: HTMLDialogElement;
  readonly #panel: HTMLElement;
  readonly #body: HTMLElement;
  readonly #backdrop: HTMLElement;
  readonly #events = new AbortController();
  #trigger?: HTMLElement;
  #returnFocus?: HTMLElement;
  #panelAnimation?: Animation;
  #backdropAnimation?: Animation;
  #closing?: Promise<void>;
  #closeOnlyFromControls = true;
  #disabled = false;

  constructor(dialog: HTMLDialogElement, options: ModalOptions = {}) {
    const panel = dialog.querySelector<HTMLElement>(":scope > .qw-modal__panel");
    const body = panel?.querySelector<HTMLElement>(":scope > .qw-modal__body");
    if (!panel || !body) {
      throw new TypeError("Modal 需要 qw-modal__panel 面板和 qw-modal__body 内容区");
    }

    this.#dialog = dialog;
    this.#panel = panel;
    this.#body = body;
    this.#backdrop = dialog.ownerDocument.createElement("div");
    this.#backdrop.className = "qw-modal__backdrop";
    this.#backdrop.setAttribute("aria-hidden", "true");
    dialog.classList.add("qw-modal");
    dialog.prepend(this.#backdrop);
    this.setOptions(options);

    const { signal } = this.#events;
    dialog.addEventListener(
      "cancel",
      (event) => {
        event.preventDefault();
        if (!this.#closeOnlyFromControls) void this.close();
      },
      { signal },
    );
    this.#backdrop.addEventListener(
      "click",
      () => {
        if (!this.#closeOnlyFromControls && !dialog.hasAttribute("data-transparent-backdrop")) {
          void this.close();
        }
      },
      { signal },
    );
  }

  setOptions(options: ModalOptions): void {
    if (this.#events.signal.aborted) return;
    if (options.header) this.#updateSection("header", options.header);
    if (options.footer) this.#updateSection("footer", options.footer);
    if (options.hideScrollbar !== undefined) {
      this.#dialog.toggleAttribute("data-hide-scrollbar", options.hideScrollbar);
    }
    if (options.transparentBackdrop !== undefined) {
      this.#dialog.toggleAttribute("data-transparent-backdrop", options.transparentBackdrop);
    }
    if (options.closeOnlyFromControls !== undefined) {
      this.#closeOnlyFromControls = options.closeOnlyFromControls;
    }
    if (options.disabled !== undefined) {
      this.#disabled = options.disabled;
      if (this.#disabled) void this.close();
    }
  }

  /** 传入触发元素以定位转场起点，关闭后焦点回到该元素。 */
  open(trigger?: HTMLElement): void {
    if (this.#disabled || this.#dialog.open || this.#events.signal.aborted) return;
    const active = this.#dialog.ownerDocument.activeElement;
    this.#trigger = trigger;
    this.#returnFocus = trigger ?? (active instanceof HTMLElement ? active : undefined);
    this.#dialog.showModal();
    this.#body.scrollTop = 0;

    const reducedMotion = this.#prefersReducedMotion();
    this.#panelAnimation = this.#panel.animate(
      [this.#collapsedFrame(reducedMotion), { transform: "none", opacity: 1 }],
      { duration: reducedMotion ? 100 : 420, easing: "cubic-bezier(.18, .8, .25, 1)" },
    );
    this.#backdropAnimation = this.#backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: reducedMotion ? 100 : 180,
      easing: "ease-out",
    });
  }

  /** 退场动画结束后关闭原生 dialog，并触发其 close 事件。 */
  close(): Promise<void> {
    if (this.#closing) return this.#closing;
    if (!this.#dialog.open) return Promise.resolve();

    const panelStyle = getComputedStyle(this.#panel);
    const start = { transform: panelStyle.transform, opacity: panelStyle.opacity };
    const backdropOpacity = getComputedStyle(this.#backdrop).opacity;
    this.#cancelAnimations();

    const reducedMotion = this.#prefersReducedMotion();
    const duration = reducedMotion ? 100 : 290;
    const exit = this.#panel.animate([start, this.#collapsedFrame(reducedMotion)], {
      duration,
      easing: "cubic-bezier(.55, .05, .8, .4)",
      fill: "forwards",
    });
    this.#panelAnimation = exit;
    this.#backdropAnimation = this.#backdrop.animate(
      [{ opacity: backdropOpacity }, { opacity: 0 }],
      { duration, fill: "forwards" },
    );
    this.#closing = exit.finished
      .then(
        () => this.#finishClose(),
        () => {
          if (!this.#events.signal.aborted) this.#finishClose();
        },
      )
      .finally(() => {
        this.#closing = undefined;
      });
    return this.#closing;
  }

  /** 释放交互与动效，保留调用方传入的内容节点。 */
  destroy(): void {
    this.#events.abort();
    this.#finishClose();
    this.#backdrop.remove();
    this.#dialog.classList.remove("qw-modal");
    this.#dialog.removeAttribute("data-hide-scrollbar");
    this.#dialog.removeAttribute("data-transparent-backdrop");
  }

  #updateSection(name: "header" | "footer", options: ModalSectionOptions): void {
    const className = `qw-modal__${name}`;
    let section = this.#panel.querySelector<HTMLElement>(`:scope > .${className}`);
    if (!section) {
      section = this.#dialog.ownerDocument.createElement(name);
      section.className = className;
      if (name === "header") this.#body.before(section);
      else this.#body.after(section);
    }

    if (options.content === null) section.replaceChildren();
    else if (options.content !== undefined) section.replaceChildren(options.content);
    if (options.layout !== undefined) section.style.justifyContent = options.layout;
    if (options.direction !== undefined) section.style.flexDirection = options.direction;
    if (options.hidden !== undefined) section.hidden = options.hidden;
  }

  #prefersReducedMotion(): boolean {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  #collapsedFrame(reducedMotion: boolean): Keyframe {
    const fade = { transform: "none", opacity: 0 };
    if (reducedMotion || !this.#trigger?.isConnected) return fade;
    const trigger = this.#trigger.getBoundingClientRect();
    const panel = this.#panel.getBoundingClientRect();
    if (!trigger.width || !trigger.height || !panel.width || !panel.height) return fade;

    const x = trigger.left + trigger.width / 2 - (panel.left + panel.width / 2);
    const y = trigger.top + trigger.height / 2 - (panel.top + panel.height / 2);
    const scaleX = trigger.width / panel.width;
    const scaleY = trigger.height / panel.height;
    return { transform: `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})`, opacity: 0 };
  }

  #cancelAnimations(): void {
    this.#panelAnimation?.cancel();
    this.#backdropAnimation?.cancel();
    this.#panelAnimation = undefined;
    this.#backdropAnimation = undefined;
  }

  #finishClose(): void {
    const wasOpen = this.#dialog.open;
    if (wasOpen) this.#dialog.close();
    this.#cancelAnimations();
    if (wasOpen && this.#returnFocus?.isConnected) {
      this.#returnFocus.focus({ preventScroll: true });
    }
    this.#trigger = undefined;
    this.#returnFocus = undefined;
  }
}
