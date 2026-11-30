import {
  FLOWCHART_SHAPES,
  Flowchart,
  type FlowchartOptions,
  type FlowchartShape,
  type FlowchartStyle,
} from "@qingwu-ui/flowchart";
import type { FieldDef, LogFn } from "@/components/Playground";
import { PKG } from "@/lib/pkg-meta";
import { FLOW_DATA } from "./data";

const nodeOptions = [
  { label: "不指定", value: "" },
  ...FLOW_DATA.nodes.map((n) => ({ label: n.label, value: n.id })),
];
export const FLOW_FIELDS: FieldDef[] = [
  {
    key: "style",
    label: "视觉风格",
    type: "select",
    defaultValue: "business",
    live: true,
    options: [
      { label: "商务风", value: "business" },
      { label: "手绘风 · 幼圆", value: "sketch" },
    ],
  },
  {
    key: "shape",
    label: "财务节点图形",
    type: "select",
    defaultValue: "rounded",
    live: true,
    options: FLOWCHART_SHAPES.map((s) => ({ label: s.label, value: s.value })),
  },
  { key: "expanded", label: "默认展开部门初审", type: "boolean", defaultValue: "true" },
  {
    key: "fixedNode",
    label: "固定激活节点",
    type: "select",
    defaultValue: "",
    options: nodeOptions,
  },
  {
    key: "focusNode",
    label: "初始定位节点",
    type: "select",
    defaultValue: "",
    options: nodeOptions,
  },
];

function options(values: Record<string, unknown>): FlowchartOptions {
  const data = structuredClone(FLOW_DATA);
  const review = data.nodes.find((n) => n.id === "review");
  const finance = data.nodes.find((n) => n.id === "finance");
  if (review) review.defaultExpanded = values.expanded !== false;
  if (finance) finance.shape = values.shape as FlowchartShape;
  return {
    ...data,
    style: values.style as FlowchartStyle,
    fixedNode: String(values.fixedNode || "") || undefined,
    focusNode: String(values.focusNode || "") || undefined,
  };
}

export function createFlowchart(host: HTMLElement, values: Record<string, unknown>, log: LogFn) {
  const flow = new Flowchart(host, {
    ...options(values),
    onActiveChange: (id) => log(`激活节点：${id}`),
    onExpandChange: (id, expanded) => log(`${expanded ? "展开" : "收起"}：${id}`),
  });
  return {
    destroy: () => flow.destroy(),
    update: (next: Record<string, unknown>) => {
      flow.setStyle(next.style as FlowchartStyle);
      flow.setNodeShape("finance", next.shape as FlowchartShape);
    },
  };
}

export function flowchartToCode(values: Record<string, unknown>) {
  return {
    meta: PKG.flowchart,
    symbol: "Flowchart",
    stmt: `const flow = new Flowchart(el, ${JSON.stringify(options(values), null, 2)});`,
    destroy: "flow.destroy()",
  };
}
