import { FlowGraph, parseFlowchartData } from "./graph";
import { SHAPES } from "./shapes";
import type {
  FlowchartData,
  FlowchartNode,
  FlowchartOptions,
  FlowchartShape,
  FlowchartStyle,
} from "./types";

let nextInstance = 0;
const NS = "http://www.w3.org/2000/svg";
function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

/** 原生 DOM 组件：样式单独导入 @qingwu-ui/flowchart/style.css。 */
export class Flowchart {
  readonly el: HTMLDivElement;
  private readonly viewport: HTMLDivElement;
  private readonly stage: HTMLDivElement;
  private readonly diagram: HTMLDivElement;
  private readonly summary: HTMLDivElement;
  private readonly zoomLabel: HTMLOutputElement;
  private readonly motionButton: HTMLButtonElement;
  private readonly observer: ResizeObserver | undefined;
  private readonly markerPrefix = `qwf-${++nextInstance}`;
  private data: FlowchartData;
  private graph: FlowGraph;
  private collapsed = new Set<string>();
  private locked = new Set<string>();
  private active = "";
  private style: FlowchartStyle;
  private zoom = 1;
  private scale = 1;
  private paused = false;
  private centered = false;
  private focusTarget: string | undefined;
  private frame = 0;
  private destroyed = false;
  private positions = new Map<string, { x: number; y: number }>();

  constructor(
    host: HTMLElement,
    private readonly options: FlowchartOptions,
  ) {
    this.data = parseFlowchartData(options);
    this.graph = new FlowGraph(this.data);
    this.style = options.style ?? "business";
    this.el = element("div", "qwf-root");
    if (options.className) this.el.classList.add(...options.className.split(/\s+/).filter(Boolean));
    this.el.setAttribute("role", "group");
    this.el.setAttribute("aria-label", options.ariaLabel ?? this.data.title ?? "流程图");
    this.el.style.setProperty(
      "--qwf-height",
      typeof options.height === "number" ? `${options.height}px` : (options.height ?? "460px"),
    );
    this.viewport = element("div", "qwf-viewport");
    this.stage = element("div", "qwf-stage");
    this.diagram = element("div", "qwf-diagram");
    this.stage.append(this.diagram);
    this.viewport.append(this.stage);
    this.summary = element("div", "qwf-summary");
    this.summary.setAttribute("aria-live", "polite");
    const toolbar = element("div", "qwf-toolbar");
    toolbar.setAttribute("aria-label", "流程图工具");
    const controls = element("div", "qwf-controls");
    const out = this.control("缩小", "−", () => this.setZoom(this.zoom - 0.15));
    this.zoomLabel = element("output", "qwf-zoom");
    const into = this.control("放大", "+", () => this.setZoom(this.zoom + 0.15));
    controls.append(
      out,
      this.zoomLabel,
      into,
      this.control("定位节点", "⌖", () => this.focusNode(this.data.focusNode ?? this.active)),
      // biome-ignore lint/suspicious/noFocusedTests: fit 是画布适应方法，不是聚焦测试。
      this.control("适应画布", "⛶", () => this.fit()),
      this.control("展开全部", "展开全部", () => this.expandAll()),
    );
    toolbar.append(this.summary, controls);
    const footer = element("div", "qwf-footer");
    const legend = element("div", "qwf-legend");
    for (const [state, text] of [
      ["upstream", "上游节点"],
      ["active", "当前激活"],
      ["future", "后续节点"],
    ]) {
      const item = element("span", "qwf-legend-item", text);
      item.prepend(element("i", `qwf-swatch qwf-${state}`));
      legend.append(item);
    }
    this.motionButton = this.control("暂停流动", "Ⅱ 暂停流动", () => this.setPaused(!this.paused));
    footer.append(legend, this.motionButton);
    this.el.append(toolbar, this.viewport, footer);
    host.append(this.el);
    this.diagram.addEventListener("click", this.onClick);
    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver(() => this.render());
      this.observer.observe(this.viewport);
    }
    this.initialize();
    this.render();
  }

  private control(label: string, text: string, action: () => unknown) {
    const button = element("button", "qwf-control", text);
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", action);
    return button;
  }

  private initialize() {
    this.collapsed = new Set(
      this.data.nodes.filter((n) => n.defaultExpanded === false).map((n) => n.id),
    );
    this.locked = this.graph.lockedNodes(this.data.completedNodes);
    for (const id of [this.data.fixedNode, this.data.focusNode]) if (id) this.reveal(id);
    this.active = this.data.fixedNode ?? this.data.activeNode ?? this.data.nodes[0]?.id ?? "";
    if (this.locked.has(this.active)) this.active = this.graph.roots[0] ?? "";
    this.zoom = 1;
    this.centered = Boolean(this.data.focusNode);
    this.focusTarget = this.data.focusNode;
    this.viewport.scrollTo(0, 0);
  }

  private reveal(id: string) {
    for (const parent of this.graph.relatives(id, true)) this.collapsed.delete(parent);
  }

  private readonly onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("button[data-action]");
    const id = button?.dataset.id;
    if (!button || !id || !this.diagram.contains(button)) return;
    if (button.dataset.action === "expand") {
      this.setExpanded(id, this.collapsed.has(id));
    } else {
      if (this.locked.has(id)) return;
      this.setActiveNode(id);
      const node = this.graph.nodes.get(id);
      if (node) this.options.onNodeClick?.(structuredClone(node));
    }
  };

  private outline(shape: FlowchartShape) {
    const geometry = SHAPES[shape];
    const drawing = svg("svg", {
      viewBox: "0 0 154 96",
      class: "qwf-outline",
      "aria-hidden": "true",
    });
    drawing.append(
      svg("path", { d: geometry.clean, class: "qwf-clean" }),
      svg("path", { d: geometry.rough, class: "qwf-rough" }),
      svg("path", { d: geometry.rough, class: "qwf-retrace" }),
    );
    return drawing;
  }

  private renderNode(node: FlowchartNode, state: string) {
    const position = this.positions.get(node.id);
    if (!position) return;
    const shape = node.shape ?? "rounded";
    const wrapper = element("div", `qwf-node qwf-${state}`);
    wrapper.dataset.id = node.id;
    wrapper.dataset.shape = shape;
    wrapper.style.left = `${position.x}px`;
    wrapper.style.top = `${position.y}px`;
    const card = element("button", "qwf-card");
    card.type = "button";
    card.dataset.action = "activate";
    card.dataset.id = node.id;
    const locked = this.locked.has(node.id);
    card.disabled = locked;
    card.setAttribute("aria-label", locked ? `${node.label}，待前置完成` : `激活${node.label}`);
    card.setAttribute("aria-pressed", String(node.id === this.active));
    const top = element("span", "qwf-node-top");
    const symbol = element(
      "span",
      "qwf-node-symbol",
      state === "active" ? "◉" : state === "upstream" ? "✓" : "≡",
    );
    symbol.setAttribute("aria-hidden", "true");
    top.append(
      symbol,
      element("span", "qwf-node-type", locked ? "待前置完成" : (node.type ?? "节点")),
    );
    const label = element("span", "qwf-node-label", node.label);
    label.title = node.label;
    const description = node.description ?? node.role ?? "";
    const sub = element("span", "qwf-node-sub", description);
    sub.title = description;
    card.append(this.outline(shape), top, label, sub);
    wrapper.append(card);
    if (this.graph.children.get(node.id)?.length) {
      const expanded = !this.collapsed.has(node.id);
      const toggle = element("button", "qwf-toggle");
      toggle.type = "button";
      toggle.dataset.action = "expand";
      toggle.dataset.id = node.id;
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.setAttribute("aria-label", `${expanded ? "收起" : "展开"}${node.label}的下级节点`);
      const next = new Set(this.collapsed).add(node.id);
      toggle.disabled = Boolean(
        expanded && this.data.fixedNode && !this.graph.visible(next).has(this.data.fixedNode),
      );
      toggle.title = toggle.disabled
        ? "固定节点所在路径不可收起"
        : `${expanded ? "收起" : "展开"}下级节点`;
      const icon = svg("svg", { viewBox: "0 0 12 12", "aria-hidden": "true" });
      icon.append(svg("path", { d: "M3 4.5 L6 7.5 L9 4.5" }));
      toggle.append(icon);
      wrapper.append(toggle);
      if (!expanded) wrapper.append(element("span", "qwf-collapse-note", "下级已收起"));
    }
    if (node.id === this.active)
      wrapper.append(
        element("span", "qwf-active-label", this.data.fixedNode ? "激活已固定" : "当前激活"),
      );
    this.diagram.append(wrapper);
  }

  private render() {
    if (this.destroyed) return;
    const focused = this.el.ownerDocument.activeElement;
    const focusId =
      focused instanceof HTMLElement && this.diagram.contains(focused)
        ? focused.dataset.id
        : undefined;
    const action = focused instanceof HTMLElement ? focused.dataset.action : undefined;
    const visible = this.graph.visible(this.collapsed);
    if (!visible.has(this.active)) this.active = this.graph.roots[0] ?? this.active;
    const upstream = this.graph.relatives(this.active, true);
    const downstream = this.graph.relatives(this.active);
    const layout = this.graph.layout(visible);
    this.positions = layout.positions;
    this.el.dataset.style = this.style;
    this.diagram.replaceChildren();
    const lines = svg("svg", {
      class: "qwf-lines",
      width: layout.width,
      height: layout.height,
      "aria-hidden": "true",
    });
    const defs = svg("defs");
    const edgeStates = ["upstream", "neutral", "future"];
    if (this.locked.size) edgeStates.push("locked");
    for (const state of edgeStates) {
      const marker = svg("marker", {
        id: `${this.markerPrefix}-${state}`,
        viewBox: "0 0 10 10",
        refX: 9,
        refY: 5,
        markerWidth: 5,
        markerHeight: 5,
        orient: "auto",
      });
      marker.append(svg("path", { d: "M1 1 L9 5 L1 9", class: `qwf-arrow qwf-${state}` }));
      defs.append(marker);
    }
    lines.append(defs);
    for (const edge of this.data.edges) {
      if (!visible.has(edge.source) || !visible.has(edge.target) || this.collapsed.has(edge.source))
        continue;
      const a = this.positions.get(edge.source),
        b = this.positions.get(edge.target);
      const source = this.graph.nodes.get(edge.source),
        target = this.graph.nodes.get(edge.target);
      if (!a || !b || !source || !target) continue;
      const x1 = a.x + SHAPES[source.shape ?? "rounded"].right,
        y1 = a.y + 48;
      const x2 = b.x + SHAPES[target.shape ?? "rounded"].left,
        y2 = b.y + 48;
      const d = `M${x1},${y1} C${x1 + 32},${y1} ${x2 - 32},${y2} ${x2},${y2}`;
      const flowing =
        upstream.has(edge.source) && (upstream.has(edge.target) || edge.target === this.active);
      const locked = this.locked.has(edge.target);
      const state = locked
        ? "locked"
        : flowing
          ? "upstream"
          : edge.source === this.active || downstream.has(edge.target)
            ? "future"
            : "neutral";
      lines.append(
        svg("path", {
          d,
          class: `qwf-edge qwf-${state}`,
          "data-source": edge.source,
          "data-target": edge.target,
          "marker-end": `url(#${this.markerPrefix}-${state})`,
        }),
      );
      const middleX = (x1 + x2) / 2;
      const middleY = (y1 + y2) / 2;
      if (locked) {
        const block = svg("g", {
          class: "qwf-edge-block",
          transform: `translate(${middleX} ${middleY})`,
        });
        block.append(svg("circle", { r: 7 }), svg("path", { d: "M-3 -3 L3 3 M3 -3 L-3 3" }));
        lines.append(block);
      } else if (flowing) {
        lines.append(svg("path", { d, class: "qwf-flow" }));
      }
      if (edge.label) {
        const text = svg("text", {
          x: middleX,
          y: middleY - 12,
          "text-anchor": "middle",
          class: "qwf-edge-label",
        });
        text.textContent = edge.label;
        lines.append(text);
      }
    }
    this.diagram.append(lines);
    for (const node of this.data.nodes)
      if (visible.has(node.id)) {
        this.renderNode(
          node,
          node.id === this.active
            ? "active"
            : upstream.has(node.id)
              ? "upstream"
              : downstream.has(node.id)
                ? "future"
                : "neutral",
        );
      }
    const width = this.viewport.clientWidth || 800;
    const height = this.viewport.clientHeight || 460;
    // 小屏保持节点可读，通过原生横向滚动查看；定位时预留四周空白。
    this.scale = Math.min(1, Math.max(640, width - 56) / layout.width) * this.zoom;
    this.diagram.style.width = `${layout.width}px`;
    this.diagram.style.height = `${layout.height}px`;
    this.diagram.style.transform = `scale(${this.scale})`;
    const padX = this.centered ? width / 2 : 28;
    const stageHeight = this.centered
      ? layout.height * this.scale + height
      : Math.max(height, layout.height * this.scale + 110);
    this.stage.style.width = `${this.centered ? layout.width * this.scale + width : Math.max(width, layout.width * this.scale + 56)}px`;
    this.stage.style.height = `${stageHeight}px`;
    this.diagram.style.left = `${this.centered ? padX : Math.max(padX, (width - layout.width * this.scale) / 2)}px`;
    this.diagram.style.top = `${this.centered ? height / 2 : (stageHeight - layout.height * this.scale) / 2}px`;
    this.summary.textContent = `${visible.size} / ${this.data.nodes.length} 个节点${this.data.fixedNode ? ` · 已固定 ${this.graph.nodes.get(this.data.fixedNode)?.label}` : ""}`;
    this.zoomLabel.value = `${Math.round(this.scale * 100)}%`;
    if (focusId && action) {
      const target = [
        ...this.diagram.querySelectorAll<HTMLButtonElement>("button[data-action]"),
      ].find((b) => b.dataset.id === focusId && b.dataset.action === action);
      target?.focus({ preventScroll: true });
    }
    cancelAnimationFrame(this.frame);
    if (this.centered && this.focusTarget)
      this.frame = requestAnimationFrame(() => this.scrollToNode());
  }

  private scrollToNode() {
    if (this.destroyed || !this.focusTarget) return;
    const p = this.positions.get(this.focusTarget);
    if (p) this.viewport.scrollTo({ left: (p.x + 77) * this.scale, top: (p.y + 48) * this.scale });
  }

  setData(input: FlowchartData | string): void {
    const data = parseFlowchartData(input);
    this.data = data;
    this.graph = new FlowGraph(data);
    this.el.setAttribute("aria-label", this.options.ariaLabel ?? data.title ?? "流程图");
    this.initialize();
    this.render();
  }

  getData(): FlowchartData {
    return structuredClone({ ...this.data, activeNode: this.active });
  }

  isNodeOpen(id: string): boolean {
    if (!this.graph.nodes.has(id)) throw new Error(`节点不存在：${id}`);
    return !this.locked.has(id);
  }

  /** 以业务提供的完成状态替换当前进度，并更新下游节点的开放状态。 */
  setCompletedNodes(ids: readonly string[]): void {
    const completed = [...new Set(ids)];
    for (const id of completed) {
      if (!this.graph.nodes.has(id)) throw new Error(`节点不存在：${id}`);
    }
    this.data.completedNodes = completed;
    this.locked = this.graph.lockedNodes(completed);
    if (this.data.fixedNode && this.locked.has(this.data.fixedNode)) delete this.data.fixedNode;
    const previous = this.active;
    if (this.locked.has(previous)) this.active = this.graph.roots[0] ?? "";
    this.render();
    const active = this.graph.nodes.get(this.active);
    if (active && this.active !== previous)
      this.options.onActiveChange?.(this.active, structuredClone(active));
  }

  setStyle(style: FlowchartStyle): void {
    if (style !== "business" && style !== "sketch")
      throw new Error("style 只支持 business 或 sketch。");
    this.style = style;
    this.render();
  }

  setActiveNode(id: string): boolean {
    const node = this.graph.nodes.get(id);
    if (!node) throw new Error(`节点不存在：${id}`);
    if (this.locked.has(id)) return false;
    if (this.data.fixedNode && this.data.fixedNode !== id) return false;
    if (id === this.active) return true;
    this.reveal(id);
    this.active = id;
    this.render();
    this.options.onActiveChange?.(id, structuredClone(node));
    return true;
  }

  setFixedNode(id: string | null): void {
    if (id !== null && !this.graph.nodes.has(id)) throw new Error(`节点不存在：${id}`);
    if (id !== null && this.locked.has(id)) throw new Error(`节点 ${id} 待前置完成。`);
    if (id === null) delete this.data.fixedNode;
    else {
      this.data.fixedNode = id;
      this.reveal(id);
      const changed = this.active !== id;
      this.active = id;
      const node = this.graph.nodes.get(id);
      if (changed && node) this.options.onActiveChange?.(id, structuredClone(node));
    }
    this.render();
  }

  setExpanded(id: string, expanded: boolean): boolean {
    if (!this.graph.nodes.has(id)) throw new Error(`节点不存在：${id}`);
    const next = new Set(this.collapsed);
    if (expanded) next.delete(id);
    else next.add(id);
    const visible = this.graph.visible(next);
    if (this.data.fixedNode && !visible.has(this.data.fixedNode)) return false;
    this.collapsed = next;
    const changed = !visible.has(this.active);
    if (changed) this.active = this.locked.has(id) ? (this.graph.roots[0] ?? id) : id;
    this.render();
    if (changed) {
      const node = this.graph.nodes.get(this.active);
      if (node) this.options.onActiveChange?.(this.active, structuredClone(node));
    }
    this.options.onExpandChange?.(id, expanded);
    return true;
  }

  isExpanded(id: string): boolean {
    if (!this.graph.nodes.has(id)) throw new Error(`节点不存在：${id}`);
    return !this.collapsed.has(id);
  }

  expandAll(): void {
    this.collapsed.clear();
    this.render();
  }

  setNodeShape(id: string, shape: FlowchartShape): void {
    const node = this.graph.nodes.get(id);
    if (!node) throw new Error(`节点不存在：${id}`);
    if (!Object.hasOwn(SHAPES, shape)) throw new Error(`不支持的 shape：${shape}`);
    node.shape = shape;
    this.render();
  }

  focusNode(id: string): void {
    if (!this.graph.nodes.has(id)) throw new Error(`节点不存在：${id}`);
    this.reveal(id);
    this.centered = true;
    this.focusTarget = id;
    this.render();
  }

  fit(): void {
    this.zoom = 1;
    this.centered = false;
    this.render();
    this.viewport.scrollTo(0, 0);
  }

  setZoom(zoom: number): void {
    if (!Number.isFinite(zoom)) throw new Error("缩放值必须为有限数字。");
    this.zoom = Math.max(0.5, Math.min(2, zoom));
    this.render();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.el.dataset.paused = String(paused);
    this.motionButton.textContent = paused ? "▷ 继续流动" : "Ⅱ 暂停流动";
    this.motionButton.setAttribute("aria-label", paused ? "继续流动" : "暂停流动");
    this.motionButton.setAttribute("aria-pressed", String(paused));
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.diagram.removeEventListener("click", this.onClick);
    this.el.remove();
  }
}
