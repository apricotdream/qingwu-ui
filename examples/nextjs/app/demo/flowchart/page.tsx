"use client";

import "@qingwu-ui/button/style.css";
import {
  FLOWCHART_SHAPES,
  Flowchart,
  type FlowchartShape,
  type FlowchartStyle,
} from "@qingwu-ui/flowchart";
import "@qingwu-ui/flowchart/style.css";
import { useEffect, useRef, useState } from "react";
import DemoCard from "@/components/DemoCard";
import Playground from "@/components/Playground";
import { genAll } from "@/lib/codegen";
import { PKG } from "@/lib/pkg-meta";
import { FLOW_DATA } from "./data";
import styles from "./page.module.css";
import { createFlowchart, FLOW_FIELDS, flowchartToCode } from "./playground.config";

const snippets = genAll({
  meta: PKG.flowchart,
  symbol: "Flowchart",
  stmt: `const flow = new Flowchart(el, ${JSON.stringify(FLOW_DATA, null, 2)});\n// 数据可由 JSON 文件或接口返回。\nflow.setStyle("sketch");\nflow.setNodeShape("review", "diamond");`,
  destroy: "flow.destroy()",
});

function JsonEditor() {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<Flowchart | null>(null);
  const [json, setJson] = useState(JSON.stringify(FLOW_DATA, null, 2));
  const [message, setMessage] = useState("数据仅在浏览器本地处理。");
  const [error, setError] = useState(false);
  const [nodeId, setNodeId] = useState("finance");
  const [data, setData] = useState(FLOW_DATA);
  const [style, setStyle] = useState<FlowchartStyle>("business");

  useEffect(() => {
    if (!host.current) return;
    const flow: Flowchart = new Flowchart(host.current, {
      ...FLOW_DATA,
      onActiveChange: () => {
        const next = flow.getData();
        setData(next);
        setJson(JSON.stringify(next, null, 2));
        setNodeId(next.activeNode ?? "");
      },
    });
    chart.current = flow;
    return () => {
      flow.destroy();
      chart.current = null;
    };
  }, []);

  function apply(text: string) {
    try {
      const flow = chart.current;
      if (!flow) return;
      flow.setData(text);
      const next = flow.getData();
      setData(next);
      setJson(JSON.stringify(next, null, 2));
      setNodeId(next.activeNode ?? next.nodes[0]?.id ?? "");
      setError(false);
      setMessage(`已应用 ${next.nodes.length} 个节点、${next.edges.length} 条连线。`);
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error ? cause.message : "数据读取失败。");
    }
  }

  function changeShape(shape: FlowchartShape) {
    const flow = chart.current;
    if (!flow) return;
    flow.setNodeShape(nodeId, shape);
    const next = flow.getData();
    setData(next);
    setJson(JSON.stringify(next, null, 2));
  }

  const selected = data.nodes.find((n) => n.id === nodeId);
  return (
    <div className={styles.editor}>
      <div className={styles.preview}>
        <div className={styles.switches}>
          {(["business", "sketch"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={style === value}
              onClick={() => {
                chart.current?.setStyle(value);
                setStyle(value);
              }}
            >
              {value === "business" ? "商务风" : "手绘风 · 幼圆"}
            </button>
          ))}
        </div>
        <div ref={host} data-testid="json-flowchart" />
      </div>
      <div className={styles.settings}>
        <label htmlFor="flow-shape-node">选择节点图形</label>
        <select
          id="flow-shape-node"
          value={nodeId}
          onChange={(event) => setNodeId(event.target.value)}
        >
          {data.nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </select>
        <div className={styles.shapes}>
          {FLOWCHART_SHAPES.map((shape) => (
            <button
              type="button"
              key={shape.value}
              aria-label={`选择${shape.label}`}
              aria-pressed={(selected?.shape ?? "rounded") === shape.value}
              onClick={() => changeShape(shape.value)}
            >
              {shape.label}
            </button>
          ))}
        </div>
        <label htmlFor="flow-json">JSON 数据</label>
        <textarea
          id="flow-json"
          spellCheck={false}
          value={json}
          onChange={(event) => setJson(event.target.value)}
        />
        <div className={styles.actions}>
          <button type="button" onClick={() => apply(json)}>
            应用 JSON
          </button>
          <label className={styles.file}>
            导入文件
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (event) => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                if (file) {
                  try {
                    const text = await file.text();
                    setJson(text);
                    apply(text);
                  } catch {
                    setError(true);
                    setMessage("文件读取失败。");
                  }
                }
                input.value = "";
              }}
            />
          </label>
        </div>
        <p role="status" className={error ? styles.error : styles.message}>
          {message}
        </p>
      </div>
    </div>
  );
}

export default function FlowchartPage() {
  return (
    <div className="demo-grid">
      <Playground
        title="Flowchart 流程图 · Beta"
        desc="六种节点图形、分支与汇合、点击激活、上游连线流动、下游置灰。手绘风使用仿手绘轮廓与幼圆字体。"
        fields={FLOW_FIELDS}
        create={createFlowchart}
        toCode={flowchartToCode}
        hostStyle={{ width: "100%" }}
        log
      />
      <DemoCard
        title="JSON 接入与节点图形"
        desc="可直接导入 JSON 文件。nodes[].defaultExpanded 控制默认展开，fixedNode 锁定激活，focusNode 指定初始定位；两者会自动展开目标的上游路径。"
        snippets={snippets}
        full
      >
        <JsonEditor />
      </DemoCard>
    </div>
  );
}
