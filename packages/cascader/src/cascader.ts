import { ICON_CHECK, ICON_CHEVRON_DOWN, ICON_CHEVRON_RIGHT, ICON_CLOSE } from "../../../icon/icons";
import { expand, find, Item, merge } from "./tree";
import type { CascaderOptions, CascaderPath, CascaderValue } from "./types";

function element<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text?: string) {
  const node = document.createElement(tag);
  node.className = `qcas-${name}`;
  if (text) node.textContent = text;
  return node;
}

function button(name: string, text: string, action: () => void, svg?: string) {
  const b = element("button", name);
  b.type = "button";
  if (text) b.append(element("span", "text", text));
  if (svg) b.insertAdjacentHTML("beforeend", svg);
  b.onclick = action;
  return b;
}

let uid = 0;

export class Cascader<M extends boolean = false> {
  static readonly SHOW_CHILD = "SHOW_CHILD";
  static readonly SHOW_PARENT = "SHOW_PARENT";
  private items: Item[] = [];
  private paths: CascaderPath[] = [];
  private active: Item[] = [];
  private readonly field = element("div", "field");
  private readonly values = element("div", "values");
  private readonly trigger = button(
    "trigger",
    "",
    () => (this.expanded ? this.close() : this.open()),
    ICON_CHEVRON_DOWN,
  );
  private readonly panel = element("div", "panel");
  private readonly resize = new ResizeObserver(() => this.layout());
  private pending?: {
    item: Item;
    trigger: "click" | "hover";
    timer: ReturnType<typeof setTimeout>;
  };
  private readonly controlled: boolean;
  private readonly multiple: boolean;
  private shown = false;

  constructor(
    private root: HTMLElement,
    private config: CascaderOptions<M>,
  ) {
    this.multiple = !!config.multiple;
    this.controlled = "value" in config;
    this.items = config.options.map((o) => new Item(o));
    this.read(this.controlled ? config.value : config.defaultValue);
    const first = this.paths[0];
    if (first) {
      let list = this.items;
      for (const value of first) {
        const current = list.find((item) => item.option.value === value);
        if (!current?.children.length || current.option.disabled) break;
        this.active.push(current);
        list = current.children;
      }
    }
    this.panel.id = `qcas-${++uid}`;
    this.panel.hidden = true;
    this.panel.setAttribute("popover", "manual");
    this.panel.setAttribute("role", "group");
    this.trigger.setAttribute("aria-controls", this.panel.id);
    this.trigger.setAttribute("aria-expanded", "false");
    this.field.append(this.values, this.trigger);
    this.field.onclick = (e) => {
      if (!(e.target as Element).closest("button")) {
        this.trigger.focus();
        this.trigger.click();
      }
    };
    root.classList.add("qcas");
    root.replaceChildren(this.field, this.panel);
    root.addEventListener("keydown", this.keydown);
    root.addEventListener("focusout", this.blur);
    this.resize.observe(this.field);
    this.render();
    if (config.defaultOpen) this.open();
  }

  private read(value?: CascaderValue<M>) {
    this.paths = !value ? [] : this.multiple ? (value as CascaderPath[]) : [value as CascaderPath];
  }

  private output(paths: CascaderPath[]) {
    if (!this.multiple) return (paths[0]?.slice() ?? null) as CascaderValue<M>;
    const selected = expand(this.items, paths);
    const visible =
      this.config.showCheckedStrategy === Cascader.SHOW_CHILD
        ? [...selected.values()]
        : merge(this.items, selected);
    return visible.map((path) => path.slice()) as CascaderValue<M>;
  }

  get value() {
    return this.output(this.paths);
  }
  get expanded() {
    return this.shown;
  }

  update(patch: Partial<Omit<CascaderOptions<M>, "multiple" | "defaultValue" | "defaultOpen">>) {
    this.cancelExpand();
    this.config = { ...this.config, ...patch };
    if (patch.options || "loadData" in patch) {
      this.items = this.config.options.map((o) => new Item(o));
      this.active = [];
    }
    if ("value" in patch) this.read(patch.value);
    if (this.config.disabled) this.close();
    this.render();
  }

  open() {
    if (this.shown || this.config.disabled) return;
    this.shown = true;
    this.trigger.setAttribute("aria-expanded", "true");
    this.panel.hidden = false;
    this.panel.showPopover?.();
    this.render();
    document.addEventListener("pointerdown", this.outside);
    window.addEventListener("scroll", this.layout, true);
    window.addEventListener("resize", this.layout);
    this.config.onOpenChange?.(true);
  }

  close() {
    if (!this.shown) return;
    this.shown = false;
    this.cancelExpand();
    this.panel.hidePopover?.();
    this.panel.hidden = true;
    this.trigger.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", this.outside);
    window.removeEventListener("scroll", this.layout, true);
    window.removeEventListener("resize", this.layout);
    this.config.onOpenChange?.(false);
  }

  destroy() {
    this.close();
    this.resize.disconnect();
    this.items = [];
    this.root.removeEventListener("keydown", this.keydown);
    this.root.removeEventListener("focusout", this.blur);
    this.root.classList.remove("qcas");
    this.root.replaceChildren();
  }

  private outside = (e: PointerEvent) => {
    if (!this.root.contains(e.target as Node)) this.close();
  };
  private blur = (e: FocusEvent) => {
    if (e.relatedTarget instanceof Node && !this.root.contains(e.relatedTarget)) this.close();
  };

  private finish() {
    this.close();
    this.trigger.focus();
  }

  private change(paths: CascaderPath[]) {
    this.cancelExpand();
    if (!this.controlled) this.paths = paths;
    this.render();
    this.config.onChange?.(this.output(paths));
  }

  private toggle(item: Item) {
    if (!this.multiple) {
      this.change([item.path]);
      this.finish();
      return;
    }
    const selected = expand(this.items, this.paths);
    const leaves = item.leaves();
    const remove = leaves.every((o) => selected.has(o.key));
    for (const leaf of leaves) {
      if (remove) selected.delete(leaf.key);
      else selected.set(leaf.key, leaf.path);
    }
    this.change([...selected.values()]);
  }

  private cancelExpand() {
    clearTimeout(this.pending?.timer);
    this.pending = undefined;
  }

  private scheduleExpand(item: Item, depth: number, trigger: "click" | "hover") {
    if (trigger === "hover" && this.pending?.item === item) return;
    this.cancelExpand();
    const delay = this.config.expandDelay ?? (trigger === "hover" ? 220 : 100);
    if (delay <= 0) return this.navigate(item, depth);
    this.pending = { item, trigger, timer: setTimeout(() => this.navigate(item, depth), delay) };
  }

  private async navigate(item: Item, depth: number) {
    this.cancelExpand();
    this.active = [...this.active.slice(0, depth), item];
    const load = this.config.loadData;
    if (!item.lazy || !load || item.status === "loading") {
      this.render();
      return;
    }
    item.status = "loading";
    this.render();
    const tree = this.items;
    try {
      const children = await load(item.trail.slice());
      if (tree !== this.items) return;
      item.children = children.map((o) => new Item(o, item));
      item.lazy = false;
      item.status = "idle";
      if (!children.length && this.active[depth] === item) this.active.length = depth;
    } catch {
      item.status = "error";
    }
    if (tree === this.items && (this.active[depth] === item || !item.branch)) this.render();
  }

  private render() {
    const { disabled, placeholder = "请选择", maxTagCount = "responsive" } = this.config;
    const labels = (path: CascaderPath) =>
      find(this.items, path)
        ?.trail.map((o) => o.label)
        .join(" / ") ?? path.join(" / ");
    const value = this.value;
    const paths = this.multiple ? (value as CascaderPath[]) : this.paths;
    this.trigger.disabled = !!disabled;
    this.trigger.setAttribute("aria-label", [placeholder, ...paths.map(labels)].join("，"));
    this.panel.setAttribute("aria-label", placeholder);
    this.values.replaceChildren();
    this.values.classList.toggle("is-wrapping", typeof maxTagCount === "number");
    if (!paths.length || !this.multiple) {
      const text = paths[0] ? labels(paths[0]) : placeholder;
      this.values.append(element("span", paths.length ? "text" : "placeholder", text));
    } else {
      const limit = maxTagCount === "responsive" ? paths.length : Math.max(0, maxTagCount);
      for (const path of paths.slice(0, limit)) {
        const item = find(this.items, path);
        const label = labels(path);
        const tag = button(
          "tag",
          label,
          () => {
            if (item) this.toggle(item);
            else this.change(paths.filter((p) => p !== path));
          },
          ICON_CLOSE,
        );
        tag.title = label;
        tag.setAttribute("aria-label", `移除 ${label}`);
        tag.disabled = !!disabled || !!item?.trail.some((o) => o.disabled);
        this.values.append(tag);
      }
      const more = element("span", "more");
      more.dataset.total = String(paths.length);
      this.values.append(more);
    }
    if (this.shown) this.drawPanel();
    this.layout();
  }

  private layout = (event?: Event) => {
    if (event?.target instanceof Node && this.panel.contains(event.target)) return;
    const more = this.values.querySelector<HTMLElement>(".qcas-more");
    if (more && !event) {
      const tags = Array.from(this.values.querySelectorAll<HTMLElement>(".qcas-tag"));
      const total = Number(more.dataset.total);
      for (const tag of tags) {
        tag.hidden = false;
        tag.style.flexShrink = "0";
      }
      const first = tags[0];
      const label = first?.querySelector<HTMLElement>(".qcas-text");
      if (first && label) label.textContent = first.title;
      let count = tags.length;
      if ((this.config.maxTagCount ?? "responsive") === "responsive") {
        // 先测量再批量折叠，避免每隐藏一个标签就重新布局。
        more.hidden = false;
        more.textContent = `+${total}`;
        const available = this.values.clientWidth;
        const gap = parseFloat(getComputedStyle(this.values).columnGap) || 0;
        const widths = tags.map((tag) => tag.offsetWidth + gap);
        let used = widths.reduce((a, b) => a + b, 0) - gap;
        if (used > available) {
          used += more.offsetWidth + gap;
          while (count > 1 && used > available) used -= widths[--count] ?? 0;
          for (const tag of tags.slice(count)) tag.hidden = true;
        }
      }
      more.hidden = count === total;
      more.textContent = `+${total - count}`;
      if (first && count === 1) {
        first.style.flexShrink = "1";
        if (label) {
          if (label.scrollWidth > label.clientWidth)
            label.textContent = first.title.split(" / ").slice(-2).join(" / ");
          if (label.scrollWidth > label.clientWidth)
            label.textContent = first.title.split(" / ").at(-1) ?? first.title;
        }
      }
    }
    if (!this.shown) return;
    const r = this.field.getBoundingClientRect();
    const width = Math.min(innerWidth - 16, Math.max(r.width, 480));
    const below = innerHeight - r.bottom - 16;
    const above = r.top - 16;
    const up = below < 340 && above > below;
    Object.assign(this.panel.style, {
      width: `${width}px`,
      left: `${Math.max(8, Math.min(r.left, innerWidth - width - 8))}px`,
      top: up ? "auto" : `${r.bottom + 8}px`,
      bottom: up ? `${innerHeight - r.top + 8}px` : "auto",
      maxHeight: `${Math.max(100, up ? above : below)}px`,
    });
  };

  private drawPanel() {
    const focus = document.activeElement;
    const key =
      focus instanceof HTMLElement && this.panel.contains(focus) ? focus.dataset.key : undefined;
    const previous = Array.from(this.panel.querySelectorAll<HTMLElement>(".qcas-col"));
    const selected = expand(this.items, this.paths);
    const columns = element("div", "columns");
    const crumbs = element("div", "crumbs");
    const back = (i: number) => {
      this.cancelExpand();
      this.active.length = i;
      this.render();
    };
    crumbs.append(button("back", "全部", () => back(0)));
    this.active.forEach((o, i) => {
      crumbs.append(
        " / ",
        button("back", o.option.label, () => back(i + 1)),
      );
    });
    this.panel.replaceChildren(crumbs, columns);
    for (let i = 0; i <= this.active.length; i++) {
      const parent = this.active[i - 1];
      const list = parent?.children ?? this.items;
      const col = element("div", "col");
      columns.append(col);
      if (parent?.status === "error") {
        col.append(button("retry", "加载失败，点击重试", () => this.navigate(parent, i - 1)));
      } else if (!list.length) {
        const status = element(
          "div",
          "status",
          parent?.status === "loading" ? "加载中…" : "暂无选项",
        );
        status.setAttribute("role", "status");
        col.append(status);
      }
      for (const item of list) {
        const { label, disabled } = item.option;
        const row = element("div", "row");
        const current = this.active[i] === item;
        row.classList.toggle("is-active", current);
        const checked = selected.has(item.key);
        if (this.multiple) {
          const leaves = item.leaves();
          const box = element("input", "box");
          box.type = "checkbox";
          box.disabled = !leaves.length;
          box.checked = !!leaves.length && leaves.every((o) => selected.has(o.key));
          box.indeterminate = !box.checked && leaves.some((o) => selected.has(o.key));
          box.setAttribute("aria-label", `选择${label}`);
          box.dataset.key = `check${item.key}`;
          box.onchange = () => this.toggle(item);
          const hit = element("label", "hit");
          hit.append(box);
          row.append(hit);
        }
        const b = button(
          "option",
          label,
          () => (item.branch ? this.scheduleExpand(item, i, "click") : this.toggle(item)),
          item.branch ? ICON_CHEVRON_RIGHT : !this.multiple && checked ? ICON_CHECK : undefined,
        );
        b.title = label;
        b.disabled = !!disabled;
        b.dataset.key = item.key;
        if (item.branch) {
          b.setAttribute("aria-expanded", String(current));
          row.onkeydown = (e) => {
            if (disabled) return;
            const right = e.key === "ArrowRight";
            if (!right && !(e.target === b && (e.key === "Enter" || e.key === " "))) return;
            e.preventDefault();
            void this.navigate(item, i);
            if (right)
              this.panel
                .querySelector<HTMLElement>(".qcas-col:last-child .qcas-option:enabled")
                ?.focus();
          };
          if (!disabled && !current && this.config.expandTrigger === "hover") {
            b.onpointerenter = (e) => {
              if (e.pointerType !== "mouse") return;
              this.scheduleExpand(item, i, "hover");
            };
            b.onpointerleave = () => {
              if (this.pending?.trigger === "hover" && this.pending.item === item)
                this.cancelExpand();
            };
          }
        } else b.setAttribute("aria-pressed", String(checked));
        row.append(b);
        col.append(row);
      }
      const old = previous[i];
      if (old?.dataset.parent === (parent?.key ?? "")) col.scrollTop = old.scrollTop;
      col.dataset.parent = parent?.key ?? "";
    }
    const footer = element("div", "footer");
    const count = element("span", "count", `已选 ${selected.size} 项`);
    count.setAttribute("aria-live", "polite");
    const clear = button("clear", "清空", () => this.change([]));
    clear.disabled = !selected.size;
    footer.append(
      count,
      clear,
      button("done", "完成", () => this.finish()),
    );
    this.panel.append(footer);
    columns.scrollLeft = columns.scrollWidth;
    if (key)
      Array.from(this.panel.querySelectorAll<HTMLElement>("[data-key]"))
        .find((o) => o.dataset.key === key)
        ?.focus({ preventScroll: true });
  }

  private keydown = (e: KeyboardEvent) => {
    if (e.defaultPrevented) return;
    if (e.key === "Escape" && this.shown) {
      e.preventDefault();
      this.finish();
      return;
    }
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    this.cancelExpand();
    this.open();
    const target = e.target as HTMLElement;
    const col = target.closest(".qcas-col");
    const options = (scope: Element | null) =>
      Array.from(scope?.querySelectorAll<HTMLButtonElement>(".qcas-option:enabled") ?? []);
    if (!col) {
      options(this.panel.querySelector(".qcas-col:last-child"))[0]?.focus();
    } else if (e.key === "ArrowLeft") {
      const parent = this.active.pop();
      if (!parent) return this.finish();
      this.render();
      options(this.panel)
        .find((o) => o.dataset.key === parent.key)
        ?.focus();
    } else if (e.key !== "ArrowRight") {
      const list = options(col);
      const index = list.findIndex((o) => o.parentElement === target.parentElement);
      list[(index + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
    }
  };
}
