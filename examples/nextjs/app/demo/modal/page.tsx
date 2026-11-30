"use client";

import "@qingwu-ui/button/style.css";
import { Modal, type ModalSectionLayout } from "@qingwu-ui/modal";
import "@qingwu-ui/modal/style.css";
import { type FormEvent, useEffect, useRef, useState } from "react";
import DemoCard from "@/components/DemoCard";
import styles from "./page.module.css";

const contentOptions = [
  { name: "images", label: "正文图片", checked: true },
  { name: "links", label: "外部链接", checked: true },
  { name: "comments", label: "批注", checked: false },
  { name: "metadata", label: "作者与创建日期", checked: false },
];

const alignments = [
  ["start", "起点对齐"],
  ["center", "居中"],
  ["end", "终点对齐"],
  ["space-between", "两端对齐"],
] as const;

export default function ModalPage() {
  const dialog = useRef<HTMLDialogElement>(null);
  const modal = useRef<Modal>(null);
  const [format, setFormat] = useState("PDF");
  const [title, setTitle] = useState("导出设置");
  const [buttonText, setButtonText] = useState("应用设置");
  const [headerHidden, setHeaderHidden] = useState(false);
  const [footerHidden, setFooterHidden] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const modalTitle = title.trim() || "导出设置";

  useEffect(() => {
    if (!dialog.current) return;
    const instance = new Modal(dialog.current, { footer: { layout: "space-between" } });
    modal.current = instance;
    return () => {
      instance.destroy();
      modal.current = null;
    };
  }, []);

  function applySettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("format");
    if (typeof value === "string") setFormat(value);
    void modal.current?.close();
  }

  return (
    <div className="demo-grid">
      <DemoCard title="导出设置" desc="调整头尾配置后打开弹窗，检查布局和滚动效果。" full>
        <div className={styles.preview}>
          <div className={styles.fields}>
            <label>
              弹窗标题
              <input value={title} onChange={(event) => setTitle(event.currentTarget.value)} />
            </label>
            <label>
              主按钮文字
              <input
                value={buttonText}
                onChange={(event) => setButtonText(event.currentTarget.value)}
              />
            </label>
            <label>
              头部对齐
              <select
                defaultValue="space-between"
                onChange={(event) =>
                  modal.current?.setOptions({
                    header: { layout: event.currentTarget.value as ModalSectionLayout },
                  })
                }
              >
                {alignments.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              底部对齐
              <select
                defaultValue="space-between"
                onChange={(event) =>
                  modal.current?.setOptions({
                    footer: { layout: event.currentTarget.value as ModalSectionLayout },
                  })
                }
              >
                {alignments.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.actions}>
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={headerHidden}
                onChange={(event) => {
                  const hidden = event.currentTarget.checked;
                  setHeaderHidden(hidden);
                  modal.current?.setOptions({ header: { hidden } });
                }}
              />
              隐藏头部
            </label>
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={footerHidden}
                onChange={(event) => {
                  const hidden = event.currentTarget.checked;
                  setFooterHidden(hidden);
                  modal.current?.setOptions({ footer: { hidden } });
                }}
              />
              隐藏底部
            </label>
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={disabled}
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setDisabled(checked);
                  modal.current?.setOptions({ disabled: checked });
                }}
              />
              禁用弹窗
            </label>
          </div>
          <p role="status">当前导出格式为 {format}</p>
          <button
            className="qw-btn"
            type="button"
            aria-haspopup="dialog"
            aria-controls="export-modal"
            disabled={disabled}
            onClick={(event) => modal.current?.open(event.currentTarget)}
          >
            打开导出设置
          </button>
        </div>
      </DemoCard>

      <dialog ref={dialog} id="export-modal" aria-label={modalTitle}>
        <form className="qw-modal__panel" onSubmit={applySettings}>
          <header className="qw-modal__header">
            <h2 className={styles.title}>{modalTitle}</h2>
            <button
              type="button"
              className="qw-btn qw-btn-icon"
              aria-label="关闭"
              onClick={() => void modal.current?.close()}
            >
              ×
            </button>
          </header>

          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: 内容区可聚焦，以便用键盘滚动 */}
          <section className="qw-modal__body" aria-label="导出选项" tabIndex={0}>
            {headerHidden && footerHidden && (
              <button
                type="button"
                className={`qw-btn ${styles.closeInBody}`}
                onClick={() => void modal.current?.close()}
              >
                关闭弹窗
              </button>
            )}
            <fieldset className={styles.section}>
              <legend>文件</legend>
              <div className={styles.fields}>
                <label>
                  文件名称
                  <input name="filename" defaultValue="产品笔记" required />
                </label>
                <label>
                  导出格式
                  <select name="format" defaultValue="PDF">
                    <option>PDF</option>
                    <option>HTML</option>
                    <option>Markdown</option>
                  </select>
                </label>
              </div>
            </fieldset>
            <fieldset className={styles.section}>
              <legend>包含内容</legend>
              {contentOptions.map(({ name, label, checked }) => (
                <label key={name} className={styles.option}>
                  <input name={name} type="checkbox" defaultChecked={checked} />
                  {label}
                </label>
              ))}
            </fieldset>
            <fieldset className={styles.section}>
              <legend>版式</legend>
              <div className={styles.fields}>
                <label>
                  页面尺寸
                  <select name="page-size">
                    <option>A4</option>
                    <option>A5</option>
                    <option>Letter</option>
                  </select>
                </label>
                <label>
                  页面方向
                  <select name="orientation">
                    <option>纵向</option>
                    <option>横向</option>
                  </select>
                </label>
              </div>
            </fieldset>
          </section>

          <footer className="qw-modal__footer">
            <div className={styles.actions}>
              <label className={styles.option}>
                <input
                  type="checkbox"
                  onChange={(event) =>
                    modal.current?.setOptions({ hideScrollbar: event.currentTarget.checked })
                  }
                />
                隐藏滚动条
              </label>
              <label className={styles.option}>
                <input
                  type="checkbox"
                  onChange={(event) =>
                    modal.current?.setOptions({ transparentBackdrop: event.currentTarget.checked })
                  }
                />
                透明遮罩
              </label>
            </div>
            <div className={styles.actions}>
              <button className="qw-btn" type="button" onClick={() => void modal.current?.close()}>
                取消
              </button>
              <button className="qw-btn qw-btn-primary" type="submit">
                {buttonText.trim() || "应用设置"}
              </button>
            </div>
          </footer>
        </form>
      </dialog>
    </div>
  );
}
