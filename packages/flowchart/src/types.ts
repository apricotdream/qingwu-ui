export type FlowchartStyle = "business" | "sketch";
export type FlowchartShape =
  | "rounded"
  | "rectangle"
  | "circle"
  | "ellipse"
  | "diamond"
  | "parallelogram";

export type FlowchartUnlockRule = { mode: "all" } | { mode: "any"; nodeIds: readonly string[] };

export interface FlowchartNode {
  id: string;
  label: string;
  type?: string;
  role?: string;
  description?: string;
  /** 未指定时使用 rounded。 */
  shape?: FlowchartShape;
  /** 仅在载入数据时生效；默认 true，收起的是该节点的下级分支。 */
  defaultExpanded?: boolean;
  /** 等待所有直接前置节点，或等待指定的直接前置节点中的任一个完成。 */
  unlock?: FlowchartUnlockRule;
}

export interface FlowchartEdge {
  source: string;
  target: string;
  label?: string;
}

export interface FlowchartData {
  title?: string;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  /** 已完成节点由接入方提供，激活节点不会更新完成状态。 */
  completedNodes?: string[];
  activeNode?: string;
  /** 固定激活节点，优先于 activeNode；其必要上游路径不可收起。 */
  fixedNode?: string;
  /** 初始定位到画布中央的节点，与 fixedNode 独立。 */
  focusNode?: string;
}

export interface FlowchartOptions extends FlowchartData {
  style?: FlowchartStyle;
  height?: number | string;
  className?: string;
  ariaLabel?: string;
  onNodeClick?: (node: FlowchartNode) => void;
  onActiveChange?: (id: string, node: FlowchartNode) => void;
  onExpandChange?: (id: string, expanded: boolean) => void;
}
