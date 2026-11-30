"use client";

import { Tiptop, type TiptopAnimation, type TiptopDirection } from "@qingwu-ui/tiptop";
import "@qingwu-ui/tiptop/style.css";
import { useEffect, useRef, useState } from "react";
import DemoCard from "@/components/DemoCard";
import { PKG } from "@/lib/pkg-meta";
import styles from "./page.module.css";

const content = "嗨，我是小梧！上方空间变小时，我就换到下面继续说。";
const code = `import { Tiptop } from "${PKG.tiptop.pkg}";
import "${PKG.tiptop.cssImport}";

const tiptop = new Tiptop(triggerElement, {
  content: "${content}",
  container: previewElement,
  direction: "auto",
  animation: "typewriter",
});

// 卸载时清理浮层和监听器。
tiptop.destroy();`;

export default function TiptopPage() {
  const stage = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const tiptop = useRef<Tiptop>(null);
  const [width, setWidth] = useState(100);
  const [height, setHeight] = useState(320);

  useEffect(() => {
    if (!trigger.current || !stage.current) return;
    const instance = new Tiptop(trigger.current, { content, container: stage.current });
    tiptop.current = instance;
    return () => {
      instance.destroy();
      tiptop.current = null;
    };
  }, []);

  return (
    <div className="demo-grid">
      <DemoCard
        title="漫画对话框"
        desc="悬停、聚焦或点按小梧查看气泡。缩小容器高度，观察它如何切换方向。"
        code={code}
        full
      >
        <div className={styles.workbench}>
          <div className={styles.preview}>
            <div ref={stage} className={styles.stage} style={{ width: `${width}%`, height }}>
              <button ref={trigger} className={styles.trigger} type="button">
                <span aria-hidden="true">梧</span> 问小梧
              </button>
            </div>
          </div>
          <div className={styles.settings}>
            <label>
              展示方向
              <select
                defaultValue="auto"
                onChange={(event) => {
                  tiptop.current?.setOptions({
                    direction: event.currentTarget.value as TiptopDirection,
                  });
                  tiptop.current?.open();
                }}
              >
                <option value="auto">自动</option>
                <option value="top">固定向上</option>
                <option value="bottom">固定向下</option>
              </select>
            </label>
            <label>
              动画效果
              <select
                defaultValue="typewriter"
                onChange={(event) => {
                  tiptop.current?.setOptions({
                    animation: event.currentTarget.value as TiptopAnimation,
                  });
                  tiptop.current?.open();
                }}
              >
                <option value="typewriter">打字机</option>
                <option value="fade">淡入</option>
                <option value="none">无动画</option>
              </select>
            </label>
            <div className={styles.range}>
              <label htmlFor="tiptop-demo-width">容器宽度</label>
              <output htmlFor="tiptop-demo-width">{width}%</output>
              <input
                id="tiptop-demo-width"
                type="range"
                min={65}
                max={100}
                value={width}
                onChange={(event) => {
                  setWidth(event.currentTarget.valueAsNumber);
                  tiptop.current?.open();
                }}
              />
            </div>
            <div className={styles.range}>
              <label htmlFor="tiptop-demo-height">容器高度</label>
              <output htmlFor="tiptop-demo-height">{height} px</output>
              <input
                id="tiptop-demo-height"
                type="range"
                min={210}
                max={420}
                step={10}
                value={height}
                onChange={(event) => {
                  setHeight(event.currentTarget.valueAsNumber);
                  tiptop.current?.open();
                }}
              />
            </div>
          </div>
        </div>
      </DemoCard>
    </div>
  );
}
