import { SHAPES } from "./shapes";
import type { FlowchartData, FlowchartEdge, FlowchartNode } from "./types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 先完整验证再替换旧数据，导入失败时保留原流程。 */
export function parseFlowchartData(input: unknown): FlowchartData {
  const value: unknown = typeof input === "string" ? JSON.parse(input) : input;
  if (
    !record(value) ||
    !Array.isArray(value.nodes) ||
    !value.nodes.length ||
    !Array.isArray(value.edges)
  ) {
    throw new Error("请提供非空 nodes 数组和 edges 数组。");
  }
  const ids = new Set<string>();
  for (const node of value.nodes as unknown[]) {
    if (
      !record(node) ||
      typeof node.id !== "string" ||
      !node.id ||
      typeof node.label !== "string" ||
      !node.label
    ) {
      throw new Error("每个节点需要非空字符串 id 和 label。");
    }
    if (ids.has(node.id)) throw new Error(`节点 ID 重复：${node.id}`);
    ids.add(node.id);
    if (
      node.shape !== undefined &&
      (typeof node.shape !== "string" || !Object.hasOwn(SHAPES, node.shape))
    ) {
      throw new Error(`不支持的 shape：${String(node.shape)}`);
    }
    if (node.defaultExpanded !== undefined && typeof node.defaultExpanded !== "boolean") {
      throw new Error("defaultExpanded 必须为 true 或 false。");
    }
    for (const key of ["type", "role", "description"]) {
      if (node[key] !== undefined && typeof node[key] !== "string")
        throw new Error(`${key} 必须为字符串。`);
    }
    const rule = node.unlock;
    if (rule === undefined) continue;
    if (!record(rule) || (rule.mode !== "all" && rule.mode !== "any")) {
      throw new Error("unlock.mode 必须为 all 或 any。");
    }
    if (rule.mode === "any" && (!Array.isArray(rule.nodeIds) || !rule.nodeIds.length)) {
      throw new Error("any 开放规则需要至少一个直接前置节点 ID。");
    }
  }
  const pairs = new Set<string>();
  for (const edge of value.edges as unknown[]) {
    if (
      !record(edge) ||
      typeof edge.source !== "string" ||
      typeof edge.target !== "string" ||
      !ids.has(edge.source) ||
      !ids.has(edge.target)
    ) {
      throw new Error("连线必须引用已有节点 ID。");
    }
    const pair = JSON.stringify([edge.source, edge.target]);
    if (pairs.has(pair)) throw new Error("同一对节点之间不能有重复连线。");
    pairs.add(pair);
    if (edge.label !== undefined && typeof edge.label !== "string")
      throw new Error("连线 label 必须为字符串。");
  }
  for (const key of ["activeNode", "fixedNode", "focusNode"]) {
    if (value[key] !== undefined && (typeof value[key] !== "string" || !ids.has(value[key]))) {
      throw new Error(`${key} 必须对应已有节点 ID；不需要时请删除该属性。`);
    }
  }
  if (value.title !== undefined && typeof value.title !== "string")
    throw new Error("title 必须为字符串。");
  if (
    value.completedNodes !== undefined &&
    (!Array.isArray(value.completedNodes) ||
      value.completedNodes.some((id) => typeof id !== "string" || !ids.has(id)))
  ) {
    throw new Error("completedNodes 必须由已有节点 ID 组成。");
  }
  const data = structuredClone({
    nodes: value.nodes as FlowchartNode[],
    edges: value.edges as FlowchartEdge[],
    title: value.title,
    ...(value.completedNodes !== undefined ? { completedNodes: value.completedNodes } : {}),
    activeNode: value.activeNode,
    fixedNode: value.fixedNode,
    focusNode: value.focusNode,
  }) as FlowchartData;
  const graph = new FlowGraph(data);
  for (const { id, unlock } of data.nodes) {
    if (!unlock) continue;
    const parents = graph.parents.get(id) ?? [];
    if (
      !parents.length ||
      (unlock.mode === "any" && unlock.nodeIds.some((parent) => !parents.includes(parent)))
    ) {
      throw new Error(`节点 ${id} 的开放规则必须引用直接前置节点。`);
    }
  }
  if (data.fixedNode && graph.lockedNodes(data.completedNodes).has(data.fixedNode)) {
    throw new Error(`固定节点 ${data.fixedNode} 待前置完成。`);
  }
  return data;
}

export class FlowGraph {
  readonly nodes = new Map<string, FlowchartNode>();
  readonly children = new Map<string, string[]>();
  readonly parents = new Map<string, string[]>();
  readonly levels = new Map<string, number>();
  readonly roots: string[];

  constructor(readonly data: FlowchartData) {
    for (const node of data.nodes) {
      this.nodes.set(node.id, node);
      this.children.set(node.id, []);
      this.parents.set(node.id, []);
      this.levels.set(node.id, 0);
    }
    for (const edge of data.edges) {
      this.children.get(edge.source)?.push(edge.target);
      this.parents.get(edge.target)?.push(edge.source);
    }
    this.roots = data.nodes.filter((n) => !this.parents.get(n.id)?.length).map((n) => n.id);
    const queue = [...this.roots];
    const remaining = new Map(data.nodes.map((n) => [n.id, this.parents.get(n.id)?.length ?? 0]));
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i];
      if (id === undefined) continue;
      for (const child of this.children.get(id) ?? []) {
        this.levels.set(
          child,
          Math.max(this.levels.get(child) ?? 0, (this.levels.get(id) ?? 0) + 1),
        );
        const count = (remaining.get(child) ?? 0) - 1;
        remaining.set(child, count);
        if (!count) queue.push(child);
      }
    }
    if (queue.length !== data.nodes.length) throw new Error("流程图暂不支持循环连线。");
  }

  visible(collapsed: Set<string>): Set<string> {
    const visible = new Set<string>();
    const queue = [...this.roots];
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i];
      if (id === undefined || visible.has(id)) continue;
      visible.add(id);
      if (!collapsed.has(id)) queue.push(...(this.children.get(id) ?? []));
    }
    return visible;
  }

  lockedNodes(completedNodes?: readonly string[]): Set<string> {
    const completed = new Set(completedNodes);
    const locked = new Set<string>();
    for (const { id, unlock } of this.nodes.values()) {
      if (!unlock) continue;
      const open =
        unlock.mode === "all"
          ? (this.parents.get(id) ?? []).every((parent) => completed.has(parent))
          : unlock.nodeIds.some((parent) => completed.has(parent));
      if (!open) locked.add(id);
    }
    return locked;
  }

  relatives(id: string, upstream = false): Set<string> {
    const links = upstream ? this.parents : this.children;
    const result = new Set<string>();
    const queue = [...(links.get(id) ?? [])];
    for (let i = 0; i < queue.length; i++) {
      const key = queue[i];
      if (key === undefined || result.has(key)) continue;
      result.add(key);
      queue.push(...(links.get(key) ?? []));
    }
    return result;
  }

  layout(visible: Set<string>) {
    const columns = new Map<number, string[]>();
    for (const id of visible) {
      const level = this.levels.get(id) ?? 0;
      if (!columns.has(level)) columns.set(level, []);
      columns.get(level)?.push(id);
    }
    const rows = Math.max(1, ...[...columns.values()].map((group) => group.length));
    const height = Math.max(260, rows * 160 + 30);
    const positions = new Map<string, { x: number; y: number }>();
    for (const [column, ids] of columns) {
      ids.forEach((id, index) => {
        positions.set(id, {
          x: column * 216,
          y: height / 2 + (index - (ids.length - 1) / 2) * 160 - 48,
        });
      });
    }
    return {
      positions,
      height,
      width: Math.max(0, ...[...positions.values()].map((p) => p.x)) + 154,
    };
  }
}
