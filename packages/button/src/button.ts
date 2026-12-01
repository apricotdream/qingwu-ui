/** Button 组件；零框架依赖，纯 DOM + CSS */
import { type CelebrationEffect, playCelebration } from "./celebration";

export type ButtonVariant = "default" | "primary" | "amber" | "icon";
export type ButtonCelebration = boolean | CelebrationEffect;

const celebrating = new WeakSet<Document>();

export interface ButtonOptions {
  text?: string;
  variant?: ButtonVariant;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  /** true 同时播放礼花与烟花。动效结束后执行点击回调。 */
  celebration?: ButtonCelebration;
}

export class Button {
  readonly el: HTMLButtonElement;
  celebration?: ButtonCelebration;
  private _text: string;
  private _variant: ButtonVariant;
  private _onClick?: () => void;
  private _playback?: AbortController;

  constructor(opts: ButtonOptions = {}) {
    this._text = opts.text ?? "";
    this._variant = opts.variant ?? "default";
    this._onClick = opts.onClick;
    this.celebration = opts.celebration;

    this.el = document.createElement("button");
    this.el.type = opts.type ?? "button";
    this.el.className = `qw-btn qw-btn-${this._variant}`;
    this.el.textContent = this._text;
    if (opts.disabled) this.el.disabled = true;

    this.el.addEventListener("click", this._handleClick);
  }

  private _handleClick = (event: MouseEvent): void => {
    if (this._playback) {
      event.preventDefault();
      return;
    }

    const effect = this.celebration;
    if (!effect) {
      if (this._onClick) Reflect.apply(this._onClick, this.el, [event]);
      return;
    }

    const doc = this.el.ownerDocument;
    if (this.el.disabled || celebrating.has(doc)) {
      event.preventDefault();
      return;
    }

    void this._celebrate(effect === true ? "combined" : effect, event, doc);
  };

  private async _celebrate(effect: CelebrationEffect, event: MouseEvent, doc: Document) {
    const type = this.el.type;
    const form = !event.defaultPrevented && type !== "button" ? this.el.form : null;
    if (form) event.preventDefault();

    const playback = new AbortController();
    this._playback = playback;
    celebrating.add(doc);
    this.el.setAttribute("aria-busy", "true");
    try {
      await playCelebration(doc, effect, playback.signal);
    } finally {
      this.el.removeAttribute("aria-busy");
      celebrating.delete(doc);
      this._playback = undefined;
    }

    if (playback.signal.aborted) return;
    if (this._onClick) Reflect.apply(this._onClick, this.el, [event]);
    if (form && this.el.form === form && this.el.type === type && !this.el.disabled) {
      if (type === "submit") form.requestSubmit(this.el);
      if (type === "reset") HTMLFormElement.prototype.reset.call(form);
    }
  }

  get text(): string {
    return this._text;
  }

  set text(val: string) {
    this._text = val;
    this.el.textContent = val;
  }

  get variant(): ButtonVariant {
    return this._variant;
  }

  set variant(val: ButtonVariant) {
    this.el.classList.remove(`qw-btn-${this._variant}`);
    this._variant = val;
    this.el.classList.add(`qw-btn-${this._variant}`);
  }

  get disabled(): boolean {
    return this.el.disabled;
  }

  set disabled(val: boolean) {
    this.el.disabled = val;
  }

  /** 销毁，释放事件监听 */
  destroy(): void {
    this._playback?.abort();
    this.el.removeEventListener("click", this._handleClick);
    this.el.remove();
  }
}
