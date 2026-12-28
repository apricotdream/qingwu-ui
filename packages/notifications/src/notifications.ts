/** 青梧UI 通知铃铛组件：零框架依赖，纯 DOM + CSS，ARIA 键盘可达 */

import { ICON_BELL, ICON_CHECK } from "../../../icon/icons";
import type { NotificationItem, NotificationsOptions } from "./types";

const PREFERS_REDUCED =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

function escapeHTML(s: string): string {
  return s.replace(/[&<>"]/g, (c) => HTML_ESCAPES[c] ?? c);
}

/**
 * 徽标字符规整：30px 方块只放得下 1 个 CJK 或 2 个拉丁字符。
 * - 纯拉丁字母/数字：≤2 字符原样保留（"ai" → "AI"），超长取首字母（"system" → "S"），统一大写
 * - 其余（CJK、混合）：取首个码位字符（"系统消息" → "系"）
 * 返回 latin 标记，供样式切换非楷体字体。
 */
function formatGlyph(raw: string): { text: string; latin: boolean } {
  const chars = Array.from(raw);
  if (chars.length <= 2 && chars.every((c) => /[A-Za-z0-9]/.test(c))) {
    return { text: raw.toUpperCase(), latin: true };
  }
  // 单字符且本身就是拉丁（长拉丁单词截首字母的情况）
  const first = chars[0] ?? "";
  return {
    text: /[A-Za-z0-9]/.test(first) ? first.toUpperCase() : first,
    latin: first !== "" && /[A-Za-z0-9]/.test(first),
  };
}

function el(tag: string, cls?: string, html?: string): HTMLElement {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}

let UID = 0;

/** 单轮摆动时长 ms，与 style.css 中 @keyframes qntf-ring 的时长保持一致 */
const RING_BURST = 900;

export class Notifications {
  private root: HTMLElement;
  private items: NotificationItem[] = [];
  private emptyText: string;
  private customClass: string;
  private readonly width: "trigger" | "auto";
  private readonly duration: number;
  private readonly stagger: number;
  private readonly animate: boolean;
  private readonly maxStagger: number;
  private ring: boolean;
  private ringMode: "persistent" | "intermittent";
  private ringInterval: number;
  private readonly renderItemCb?: (item: NotificationItem) => HTMLElement;
  private readonly onItemClickCb?: (item: NotificationItem) => void;
  private readonly onMarkAllReadCb?: () => void;
  private readonly onOpenChangeCb?: (open: boolean) => void;

  private isOpen = false;
  private unreadCount = 0;
  private active = -1;
  private dir: "down" | "up" = "down";
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private ringTimer: ReturnType<typeof setTimeout> | null = null;

  private trigger!: HTMLButtonElement;
  private badge!: HTMLElement;
  private count!: HTMLElement;
  private readAll!: HTMLButtonElement;
  private list!: HTMLUListElement;
  private panel!: HTMLElement;

  private onDocPointerDown: ((e: PointerEvent) => void) | null = null;
  private onWinScroll: ((event: Event) => void) | null = null;

  constructor(root: HTMLElement, opts: NotificationsOptions = {}) {
    this.root = root;
    this.setItems(opts.items ?? [], opts.unreadCount);
    this.emptyText = opts.emptyText ?? "暂无消息";
    this.customClass = opts.className ?? "";
    this.width = opts.width ?? "auto";
    this.duration = opts.duration ?? 380;
    this.stagger = opts.stagger ?? 28;
    this.animate = opts.animate !== false;
    this.maxStagger = opts.maxStagger ?? 12;
    this.ring = opts.ring !== false;
    this.ringMode = opts.ringMode ?? "persistent";
    this.ringInterval = opts.ringInterval ?? 3000;
    this.renderItemCb = opts.renderItem;
    this.onItemClickCb = opts.onItemClick;
    this.onMarkAllReadCb = opts.onMarkAllRead;
    this.onOpenChangeCb = opts.onOpenChange;

    this.build(opts);

    if (opts.open === true || (opts.defaultOpen === true && opts.open == null)) {
      this.open();
    }
  }

  /** 构建：一次性创建全部 DOM */
  private build(opts: NotificationsOptions): void {
    const ariaLabel = opts.ariaLabel ?? "消息";

    this.root.classList.add("qntf");
    if (this.customClass) this.root.classList.add(this.customClass);

    this.trigger = el("button", "qntf-trigger") as HTMLButtonElement;
    this.trigger.type = "button";
    this.trigger.setAttribute("aria-haspopup", "menu");
    this.trigger.setAttribute("aria-expanded", "false");
    this.trigger.setAttribute("aria-label", ariaLabel);

    const content = opts.triggerContent ?? ICON_BELL;
    if (typeof content === "string") {
      this.trigger.innerHTML = content;
    } else {
      this.trigger.append(content);
    }
    this.badge = el("span", "qntf-badge");
    this.badge.setAttribute("aria-hidden", "true");
    this.trigger.append(this.badge);
    this.applyRing();
    this.root.append(this.trigger);

    /* 面板（挂 body，避免宿主 transform/filter/overflow 裁剪） */
    this.panel = el("div", "qntf-panel");
    this.panel.hidden = true;
    this.panel.id = `qntf-panel-${++UID}`;
    this.panel.setAttribute("role", "menu");
    this.panel.setAttribute("aria-label", ariaLabel);
    this.trigger.setAttribute("aria-controls", this.panel.id);
    const header = el("div", "qntf-header");
    this.count = el("span", "qntf-count");
    this.count.setAttribute("aria-live", "polite");
    this.readAll = el("button", "qntf-read-all", ICON_CHECK + ICON_CHECK) as HTMLButtonElement;
    this.readAll.type = "button";
    this.readAll.setAttribute("role", "menuitem");
    this.readAll.append(el("span"));
    this.readAll.addEventListener("click", () => {
      this.trigger.focus({ preventScroll: true });
      this.markAllRead();
    });
    this.readAll.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === "Tab") {
        this.trigger.focus({ preventScroll: true });
        if (e.key === "Escape" || e.shiftKey) e.preventDefault();
        if (e.key === "Escape" || !e.shiftKey) this.close();
      }
    });
    header.append(el("strong", "qntf-title", "消息通知"), this.count, this.readAll);
    this.list = el("ul", "qntf-list") as HTMLUListElement;
    this.panel.append(header, this.list);
    document.body.append(this.panel);

    this.syncBadge();
    this.renderItems();

    this.trigger.addEventListener("click", () => {
      this.isOpen ? this.close() : this.open();
    });
    this.trigger.addEventListener("keydown", (e) => this.onTriggerKey(e));

    /* 阻止 pointerdown 默认行为：焦点留在触发器，键盘导航经 aria-activedescendant 驱动 */
    this.list.addEventListener("pointerdown", (e) => e.preventDefault());
    this.list.addEventListener("click", (e) => {
      const item = (e.target as HTMLElement).closest<HTMLElement>(".qntf-item");
      if (item) this.activate(Number(item.dataset.index));
    });
  }

  private setItems(items: NotificationItem[], count = items.filter((item) => item.unread).length): void {
    this.unreadCount = count;
    this.items = count === 0
      ? items.map((item) => (item.unread ? { ...item, unread: false } : item))
      : items;
  }

  /** 渲染 */
  private renderItems(animate = true): void {
    this.list.textContent = "";
    if (this.items.length === 0) {
      const empty = el("li", "qntf-empty", escapeHTML(this.emptyText));
      empty.setAttribute("role", "menuitem");
      empty.setAttribute("aria-disabled", "true");
      this.list.append(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    const shouldStagger = animate && this.shouldStagger();

    this.items.forEach((item, i) => {
      const li = el("li", "qntf-item");
      li.dataset.index = String(i);
      li.id = `${this.panel.id}-item-${i}`;
      li.setAttribute("role", "menuitem");
      if (item.unread) {
        li.classList.add("is-unread");
        li.setAttribute("aria-description", "未读");
      }
      if (shouldStagger) li.classList.add("is-enter");

      if (this.renderItemCb) {
        li.append(this.renderItemCb(item));
      } else {
        const rawGlyph = item.glyph ?? item.title.slice(0, 1);
        const glyph = formatGlyph(rawGlyph);
        li.innerHTML =
          `<span class="qntf-item-glyph${glyph.latin ? " is-latin" : ""}" title="${escapeHTML(rawGlyph)}">${escapeHTML(glyph.text)}</span>` +
          `<span class="qntf-item-main"><span class="qntf-item-title">${escapeHTML(item.title)}</span>` +
          (item.sub ? `<span class="qntf-item-sub">${escapeHTML(item.sub)}</span>` : "") +
          `</span>` +
          `<span class="qntf-item-dot" aria-hidden="true"></span>`;
      }
      frag.append(li);
    });
    this.list.append(frag);
  }

  /** 是否启用逐项错峰动画（尊重系统「减弱动态效果」设置，超大列表自动降级） */
  private shouldStagger(): boolean {
    return this.animate && !PREFERS_REDUCED && this.items.length <= this.maxStagger;
  }

  private syncBadge(): void {
    const unread = this.unreadCount > 0;
    this.badge.classList.toggle("is-visible", unread);
    this.count.textContent = unread ? `${this.unreadCount} 条未读` : "";
    this.readAll.disabled = !unread;
    this.readAll.lastElementChild!.textContent = unread ? "全部已读" : "暂无未读";
  }

  private clearRingTimer(): void {
    if (this.ringTimer !== null) {
      clearTimeout(this.ringTimer);
      this.ringTimer = null;
    }
  }

  /** 铃铛摆动状态机：persistent 常驻 / intermittent 间歇重响；面板展开、未读清空、ring=false、系统开启「减弱动态效果」时停摆 */
  private applyRing(): void {
    this.clearRingTimer();
    const shouldRing = this.ring && !PREFERS_REDUCED && this.unreadCount > 0 && !this.isOpen;
    if (!shouldRing) {
      this.trigger.classList.remove("is-ringing");
      return;
    }
    if (this.ringMode === "intermittent") {
      this.trigger.classList.add("is-ringing");
      this.ringTimer = setTimeout(() => {
        this.trigger.classList.remove("is-ringing");
        this.ringTimer = setTimeout(() => this.applyRing(), this.ringInterval);
      }, RING_BURST);
    } else {
      this.trigger.classList.add("is-ringing");
    }
  }

  /** 展开 / 关闭 / 定位 */

  /** 打开下拉面板 */
  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.applyRing();
    this.renderItems();

    this.panel.hidden = false;
    this.root.classList.add("is-open");
    this.trigger.setAttribute("aria-expanded", "true");

    this.position();
    this.active = -1;
    this.applyStagger();

    requestAnimationFrame(() => this.panel.classList.add("is-open"));

    this.onDocPointerDown = (e) => {
      const target = e.target as Node;
      if (!this.root.contains(target) && !this.panel.contains(target)) this.close();
    };
    document.addEventListener("pointerdown", this.onDocPointerDown);
    this.onWinScroll = (event) => {
      if (event.target !== this.list) this.position();
    };
    window.addEventListener("scroll", this.onWinScroll, true);
    window.addEventListener("resize", this.onWinScroll);

    this.onOpenChangeCb?.(true);
  }

  /** 关闭下拉面板 */
  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.applyRing();
    this.root.classList.remove("is-open");
    this.panel.classList.remove("is-open");
    this.trigger.setAttribute("aria-expanded", "false");
    this.trigger.removeAttribute("aria-activedescendant");
    this.active = -1;

    if (this.onDocPointerDown) {
      document.removeEventListener("pointerdown", this.onDocPointerDown);
      this.onDocPointerDown = null;
    }
    if (this.onWinScroll) {
      window.removeEventListener("scroll", this.onWinScroll, true);
      window.removeEventListener("resize", this.onWinScroll);
      this.onWinScroll = null;
    }

    if (this.closeTimer !== null) clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(
      () => {
        if (!this.isOpen) this.panel.hidden = true;
      },
      PREFERS_REDUCED ? 0 : this.duration,
    );

    this.onOpenChangeCb?.(false);
  }

  /** 切换展开状态 */
  toggle(): void {
    this.isOpen ? this.close() : this.open();
  }

  /** 计算面板位置：宽度跟随触发器、向上/向下翻转、错峰方向随之反向 */
  private position(): void {
    const tr = this.trigger.getBoundingClientRect();
    const gap = 8;

    this.panel.style.width = this.width === "auto" ? "max-content" : `${tr.width}px`;

    /* 隐藏态测量：决定展开方向（不闪烁） */
    this.panel.style.visibility = "hidden";
    this.list.style.maxHeight = "";
    const panelH = this.panel.offsetHeight;
    const panelW = this.panel.offsetWidth;
    const spaceBelow = window.innerHeight - tr.bottom;
    const spaceAbove = tr.top;

    const flipUp = spaceBelow - gap < panelH && spaceAbove > spaceBelow;
    const available = (flipUp ? spaceAbove : spaceBelow) - gap - 8;
    if (panelH > available) {
      this.list.style.maxHeight = `${Math.max(0, available - panelH + this.list.offsetHeight)}px`;
    }
    this.dir = flipUp ? "up" : "down";
    this.panel.classList.toggle("is-up", flipUp);

    /* 优先右对齐，左侧空间不足时改为左对齐 */
    const anchor = tr.right - panelW >= 8 ? tr.right - panelW : tr.left;
    const left = Math.max(8, Math.min(anchor, window.innerWidth - panelW - 8));
    this.panel.style.left = `${left}px`;

    if (flipUp) {
      this.panel.style.top = "auto";
      this.panel.style.bottom = `${Math.max(8, window.innerHeight - tr.top + gap)}px`;
    } else {
      this.panel.style.top = `${tr.bottom + gap}px`;
      this.panel.style.bottom = "auto";
    }
    this.panel.style.visibility = "";
  }

  /** 错峰动画：按展开方向给每个条目设置递增 / 递减延迟 */
  private applyStagger(): void {
    if (!this.shouldStagger()) return;
    const items = this.list.querySelectorAll<HTMLElement>(".qntf-item.is-enter");
    const n = items.length;
    items.forEach((o, i) => {
      const delay = this.dir === "up" ? (n - 1 - i) * this.stagger : i * this.stagger;
      o.style.animationDelay = `${delay}ms`;
      o.style.animationDuration = `${this.duration}ms`;
    });
  }

  /** 条目激活（点击 / 键盘） */
  private activate(index: number): void {
    const item = this.items[index];
    if (!item) return;
    if (item.unread) {
      const items = this.items.map((entry, i) => (i === index ? { ...entry, unread: false } : entry));
      this.setItems(items, Math.max(0, this.unreadCount - 1));
      this.syncBadge();
    }
    this.onItemClickCb?.(item);
    this.close();
  }

  private setActive(idx: number, scroll = true): void {
    const items = this.list.querySelectorAll<HTMLElement>(".qntf-item:not(.qntf-empty)");
    if (!items.length) return;
    this.active = Math.max(0, Math.min(idx, items.length - 1));
    items.forEach((o, i) => {
      const on = i === this.active;
      o.classList.toggle("is-active", on);
      if (on) {
        this.trigger.setAttribute("aria-activedescendant", o.id);
        if (scroll) o.scrollIntoView({ block: "nearest" });
      }
    });
  }

  private moveActive(delta: number): void {
    const items = this.list.querySelectorAll<HTMLElement>(".qntf-item:not(.qntf-empty)");
    if (!items.length) return;
    if (delta === Number.MIN_SAFE_INTEGER) {
      this.setActive(0);
      return;
    }
    if (delta === Number.MAX_SAFE_INTEGER) {
      this.setActive(items.length - 1);
      return;
    }
    const next = this.active < 0 ? (delta > 0 ? 0 : items.length - 1) : this.active + delta;
    this.setActive(next);
  }

  /** 键盘导航：焦点保持在触发器，aria-activedescendant 指向列表 */
  private onTriggerKey(e: KeyboardEvent): void {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!this.isOpen) this.open();
        else this.moveActive(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!this.isOpen) this.open();
        else this.moveActive(-1);
        break;
      case "Home":
        if (this.isOpen) {
          e.preventDefault();
          this.moveActive(Number.MIN_SAFE_INTEGER);
        }
        break;
      case "End":
        if (this.isOpen) {
          e.preventDefault();
          this.moveActive(Number.MAX_SAFE_INTEGER);
        }
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (this.isOpen) {
          if (this.active >= 0) this.activate(this.active);
        } else {
          this.open();
        }
        break;
      case "Escape":
        if (this.isOpen) {
          e.preventDefault();
          this.close();
        }
        break;
      case "Tab":
        if (this.isOpen && !e.shiftKey && !this.readAll.disabled) {
          e.preventDefault();
          this.readAll.focus();
        } else if (this.isOpen) this.close();
        break;
    }
  }

  /** 公开 API */

  /** 是否展开 */
  get expanded(): boolean {
    return this.isOpen;
  }

  /** 清除未读标记，保留消息和面板展开状态 */
  markAllRead(): void {
    if (!this.unreadCount) return;
    this.update({ unreadCount: 0 });
    this.onMarkAllReadCb?.();
  }

  /** 外部同步 / 更新配置 */
  update(patch: Partial<NotificationsOptions>): void {
    if (patch.items || patch.unreadCount !== undefined) {
      this.setItems(patch.items ?? this.items, patch.unreadCount);
      this.syncBadge();
      this.applyRing();
      if (patch.items || !this.unreadCount) {
        this.active = -1;
        this.trigger.removeAttribute("aria-activedescendant");
        this.renderItems(!!patch.items);
        if (this.isOpen) {
          if (patch.items) this.applyStagger();
          this.position();
        }
      }
    }
    if ("ring" in patch && patch.ring !== undefined) {
      this.ring = patch.ring;
      this.applyRing();
    }
    if ("ringMode" in patch && patch.ringMode !== undefined) {
      this.ringMode = patch.ringMode;
      this.applyRing();
    }
    if ("ringInterval" in patch && patch.ringInterval !== undefined) {
      this.ringInterval = patch.ringInterval;
      this.applyRing();
    }
    if ("open" in patch && patch.open !== undefined) {
      patch.open ? this.open() : this.close();
    }
    if ("emptyText" in patch && patch.emptyText !== undefined) {
      this.emptyText = patch.emptyText;
      if (this.items.length === 0) this.renderItems();
    }
    if ("ariaLabel" in patch && patch.ariaLabel !== undefined) {
      this.trigger.setAttribute("aria-label", patch.ariaLabel);
    }
  }

  /** 销毁组件，清空宿主容器并移除 body 上的面板 */
  destroy(): void {
    if (this.closeTimer !== null) clearTimeout(this.closeTimer);
    this.clearRingTimer();
    this.close();
    this.panel.remove();
    this.root.classList.remove("qntf", "is-open");
    if (this.customClass) this.root.classList.remove(this.customClass);
    this.root.textContent = "";
  }
}
