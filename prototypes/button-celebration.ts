import { Button, type ButtonCelebration } from "../packages/button/src/index";
import { requireElement } from "./dom";

const dialog = requireElement<HTMLDialogElement>("#preview-dialog");
const statuses = [
  requireElement<HTMLElement>("#status"),
  requireElement<HTMLElement>("#dialog-status"),
];
const count = requireElement("#count");
let calls = 0;

function setStatus(phase: "playing" | "done", message: string) {
  for (const status of statuses) {
    status.dataset.phase = phase;
    status.textContent = message;
  }
}

function createTrigger(mount: string) {
  const button = new Button({
    text: "播放动效",
    variant: "primary",
    celebration: true,
    onClick() {
      count.textContent = String(++calls);
      setStatus("done", `动画已结束 · 已执行第 ${calls} 次回调`);
    },
  });
  button.el.addEventListener("click", () => {
    if (
      button.el.getAttribute("aria-busy") === "true" &&
      statuses[0]?.dataset.phase !== "playing"
    ) {
      setStatus("playing", "动画播放中 · 等待执行回调");
    }
  });
  requireElement(mount).append(button.el);
  return button;
}

const open = new Button({ text: "在弹窗中试播", onClick: () => dialog.showModal() });
requireElement("#page-actions").append(open.el);
const close = new Button({ text: "关闭", onClick: () => dialog.close() });
requireElement("#dialog-actions").append(close.el);
const triggers = [createTrigger("#stage"), createTrigger("#dialog-actions")];

for (const option of document.querySelectorAll<HTMLInputElement>("input[name=effect]")) {
  option.addEventListener("change", () => {
    for (const button of triggers) button.celebration = option.value as ButtonCelebration;
  });
}
