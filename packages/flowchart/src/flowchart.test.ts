import { afterEach, describe, expect, test, vi } from "vitest";
import { Flowchart, parseFlowchartData } from "./index";
import type { FlowchartData, FlowchartOptions } from "./types";

const sample = (): FlowchartData => ({
  activeNode: "a",
  nodes: [
    { id: "root", label: "开始" },
    { id: "a", label: "财务" },
    { id: "b", label: "合规" },
    { id: "merge", label: "汇合" },
    { id: "end", label: "完成" },
  ],
  edges: [
    { source: "root", target: "a" },
    { source: "root", target: "b" },
    { source: "a", target: "merge" },
    { source: "b", target: "merge" },
    { source: "merge", target: "end" },
  ],
});
const charts: Flowchart[] = [];
function mount(options: Partial<FlowchartOptions> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const flow = new Flowchart(host, { ...sample(), ...options });
  charts.push(flow);
  return flow;
}
const ids = (flow: Flowchart) =>
  [...flow.el.querySelectorAll<HTMLElement>(".qwf-node")].map((n) => n.dataset.id);

afterEach(() => {
  for (const flow of charts.splice(0)) flow.destroy();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("Flowchart", () => {
  test("所有并行前置节点完成后开放汇合节点并移除红线标记", () => {
    const data = sample();
    const merge = data.nodes.find(({ id }) => id === "merge");
    if (!merge) throw new Error("缺少汇合节点");
    merge.unlock = { mode: "all" };
    const onNodeClick = vi.fn();
    const flow = mount({ ...data, completedNodes: ["a"], onNodeClick });
    const card = () => flow.el.querySelector<HTMLButtonElement>('.qwf-card[data-id="merge"]');
    const blockedLines = () =>
      flow.el.querySelectorAll('.qwf-edge.qwf-locked[data-target="merge"]');
    expect(card()?.disabled).toBe(true);
    expect(blockedLines()).toHaveLength(2);
    expect(flow.el.querySelectorAll(".qwf-edge-block")).toHaveLength(2);
    expect(flow.setActiveNode("merge")).toBe(false);
    card()?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onNodeClick).not.toHaveBeenCalled();
    flow.setCompletedNodes(["a", "b"]);
    expect(card()?.disabled).toBe(false);
    expect(blockedLines()).toHaveLength(0);
    expect(flow.el.querySelectorAll(".qwf-edge-block")).toHaveLength(0);
    card()?.click();
    expect(flow.getData().activeNode).toBe("merge");
    expect(flow.getData().completedNodes).toEqual(["a", "b"]);
    expect(onNodeClick).toHaveBeenCalledTimes(1);
    flow.setCompletedNodes(["a"]);
    expect(flow.getData().activeNode).toBe("root");
    expect(card()?.disabled).toBe(true);
  });

  test("任一开放规则只接受指定的直接前置节点", () => {
    const data = sample();
    const merge = data.nodes.find(({ id }) => id === "merge");
    if (!merge) throw new Error("缺少汇合节点");
    data.nodes.push({ id: "c", label: "采购" });
    data.edges.push({ source: "root", target: "c" }, { source: "c", target: "merge" });
    merge.unlock = { mode: "any", nodeIds: ["a", "b"] };
    const flow = mount({ ...data, completedNodes: ["c"] });
    expect(flow.isNodeOpen("merge")).toBe(false);
    expect(() => flow.setFixedNode("merge")).toThrow("待前置完成");
    flow.setCompletedNodes(["b"]);
    expect(flow.isNodeOpen("merge")).toBe(true);
    expect(() => flow.setCompletedNodes(["missing"])).toThrow("节点不存在");
    expect(flow.isNodeOpen("merge")).toBe(true);
    merge.unlock = { mode: "any", nodeIds: ["root"] };
    expect(() => flow.setData(data)).toThrow("直接前置节点");
    expect(flow.isNodeOpen("merge")).toBe(true);
  });

  test("共享汇合节点仍可达时保留，所有入口收起后隐藏", () => {
    const flow = mount();
    flow.setExpanded("a", false);
    expect(ids(flow)).toContain("merge");
    flow.setExpanded("b", false);
    expect(ids(flow)).not.toContain("merge");
    expect(ids(flow)).not.toContain("end");
  });

  test("默认收起在重新载入时恢复，手动展开不修改默认属性", () => {
    const data = sample();
    data.nodes[0] = { id: "root", label: "开始", defaultExpanded: false };
    const flow = mount(data);
    expect(ids(flow)).toEqual(["root"]);
    flow.expandAll();
    expect(ids(flow)).toHaveLength(5);
    expect(flow.getData().nodes[0]?.defaultExpanded).toBe(false);
    flow.setData(data);
    expect(ids(flow)).toEqual(["root"]);
  });

  test("固定激活节点拒绝切换，并保护必要路径；解除后正常切换", () => {
    const flow = mount({ fixedNode: "a" });
    expect(flow.setActiveNode("b")).toBe(false);
    expect(flow.getData().activeNode).toBe("a");
    expect(flow.setExpanded("root", false)).toBe(false);
    flow.setFixedNode(null);
    expect(flow.setActiveNode("b")).toBe(true);
  });

  test("固定节点和定位节点独立，默认折叠不会隐藏它们", () => {
    const data = sample();
    data.nodes[0] = { id: "root", label: "开始", defaultExpanded: false };
    const flow = mount({ ...data, fixedNode: "a", focusNode: "b" });
    expect(ids(flow)).toContain("b");
    expect(flow.getData().activeNode).toBe("a");
    flow.focusNode("end");
    expect(flow.getData().activeNode).toBe("a");
  });

  test("收起激活节点的上级时回退到该父节点并通知调用方", () => {
    const onActiveChange = vi.fn();
    const flow = mount({ activeNode: "end", onActiveChange });
    flow.setExpanded("root", false);
    expect(flow.getData().activeNode).toBe("root");
    expect(onActiveChange).toHaveBeenCalledWith("root", expect.objectContaining({ id: "root" }));
  });

  test("上游线流动，下游灰化，无关分支保持普通状态", () => {
    const flow = mount();
    expect(flow.el.querySelectorAll(".qwf-flow")).toHaveLength(1);
    expect(flow.el.querySelector('[data-id="b"]')?.classList.contains("qwf-neutral")).toBe(true);
    expect(flow.el.querySelector('[data-id="merge"]')?.classList.contains("qwf-future")).toBe(true);
  });

  test("六种图形可切换，连线连接到圆形的实际边缘", () => {
    const flow = mount();
    for (const shape of [
      "rounded",
      "rectangle",
      "circle",
      "ellipse",
      "diamond",
      "parallelogram",
    ] as const) {
      flow.setNodeShape("a", shape);
      expect(flow.el.querySelector('[data-id="a"]')?.getAttribute("data-shape")).toBe(shape);
      expect(flow.getData().nodes.find((n) => n.id === "a")?.shape).toBe(shape);
    }
    flow.setNodeShape("root", "circle");
    expect(flow.el.querySelector('.qwf-edge[data-source="root"]')?.getAttribute("d")).toMatch(
      /^M123,/,
    );
  });

  test("JSON 导入失败保留旧数据，返回的数据不会反向修改实例", () => {
    const flow = mount();
    expect(() => flow.setData('{"nodes":[]}')).toThrow();
    expect(ids(flow)).toHaveLength(5);
    const copy = flow.getData();
    if (copy.nodes[0]) copy.nodes[0].label = "不应更新";
    expect(flow.getData().nodes[0]?.label).toBe("开始");
    flow.setData(JSON.stringify({ ...sample(), fixedNode: "b" }));
    expect(flow.getData().activeNode).toBe("b");
  });

  test("标签作为纯文本输出，不执行 HTML", () => {
    const data = sample();
    if (data.nodes[0]) data.nodes[0].label = '<img src=x onerror="alert(1)">';
    const flow = mount(data);
    expect(flow.el.querySelector("img")).toBeNull();
    expect(flow.el.textContent).toContain("<img");
  });

  test("多个实例的箭头 ID 独立，销毁移除 DOM", () => {
    const a = mount(),
      b = mount();
    expect(a.el.querySelector("marker")?.id).not.toBe(b.el.querySelector("marker")?.id);
    a.destroy();
    expect(a.el.isConnected).toBe(false);
    expect(b.el.isConnected).toBe(true);
  });

  test("拒绝循环、重复 ID、无效图形和失效连线", () => {
    const data = sample();
    expect(() =>
      parseFlowchartData({ ...data, edges: [...data.edges, { source: "end", target: "root" }] }),
    ).toThrow("循环");
    expect(() =>
      parseFlowchartData({ ...data, nodes: [...data.nodes, { id: "a", label: "重复" }] }),
    ).toThrow("重复");
    expect(() =>
      parseFlowchartData({
        ...data,
        nodes: [{ id: "x", label: "x", shape: "triangle" }],
        edges: [],
      }),
    ).toThrow("shape");
    expect(() =>
      parseFlowchartData({ ...data, edges: [{ source: "root", target: "missing" }] }),
    ).toThrow("已有节点");
  });
});
