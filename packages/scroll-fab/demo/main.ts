import Lenis from "lenis";
import { ScrollFab } from "../src/index";

function requireElement(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`找不到演示元素 ${selector}`);
  return element;
}

const list = requireElement("#list");
const logEl = requireElement("#log");
let logTimer: ReturnType<typeof setTimeout> | undefined;
function log(msg: string) {
  logEl.textContent = msg;
  logEl.classList.add("show");
  clearTimeout(logTimer);
  logTimer = setTimeout(() => logEl.classList.remove("show"), 1800);
}

// ---- 长内容 ----
let n = 0;
function addBlocks(count: number) {
  for (let i = 0; i < count; i++) {
    n += 1;
    const s = document.createElement("section");
    s.innerHTML = `<h3>段落 ${n}</h3><p>滚动到此处以测试 FAB 的可见性、描边绕圈翻转与程序滚动。滚到底时点击「追加内容」可验证懒加载变长的追击行为：程序滚动需以实测底端持续重设行程，而不是停在旧的底端。</p><p>银杏叶异形使用双 path：叶片实体填充，进度描边沿外扩 12% 的同形轮廓走，描边完整包裹叶片外缘，不压入形状内部。</p>`;
    list.append(s);
  }
}
addBlocks(12);
requireElement("#grow").addEventListener("click", () => {
  addBlocks(10);
  log(`已追加，当前 ${n} 段`);
});

// 追击测试：回到顶 → 发起滚到底 → 300ms 后内容变长，应追到新底端
requireElement("#pursuit").addEventListener("click", () => {
  window.scrollTo(0, 0);
  setTimeout(() => {
    fab1.scrollToBottom();
    log("已发起滚到底…");
  }, 100);
  setTimeout(() => {
    addBlocks(10);
    log("途中内容变长，应追击新底端");
  }, 450);
});

// ---- 银杏叶双 path（48×48）----
const LEAF =
  "M24 46 L23.2 34 C16 33 9 28 7 20 C6.5 15 9 11 13 10 C12 13.5 14 16 17 15.5 C15.5 12.5 17.5 8.5 21 7.5 C22.4 7 23.4 8.5 24 10 C24.6 8.5 25.6 7 27 7.5 C30.5 8.5 32.5 12.5 31 15.5 C34 16 36 13.5 35 10 C39 11 41.5 15 41 20 C39 28 32 33 24.8 34 Z";
// ① 右下：圆形 + 内置 rAF
const fab1 = new ScrollFab({
  position: { right: 24, bottom: 24 },
  onModeChange: (m) => log(`① 模式 → ${m}`),
});

// ② 左下：银杏叶 + 自建 Lenis（秋叶配色）
const fab2 = new ScrollFab({
  position: { left: 24, bottom: 24 },
  lenis: true,
  shape: {
    fill: LEAF,
    outline: LEAF,
    outlineTransform: "translate(24 24) scale(1.13) translate(-24 -24)",
  },
  onLenisReady: () => log("② 自建 Lenis 就绪"),
  onModeChange: (m) => log(`② 模式 → ${m}`),
});
// 银杏秋叶配色
fab2.el.style.setProperty("--qsf-card", "#f6df7a");
fab2.el.style.setProperty("--qsf-line", "#caa53f");

// ③ 右上：银杏叶 + 外部宿主 Lenis（宿主自带全局平滑滚动 + 自己的 raf loop）
const hostLenis = new Lenis({ duration: 1.1 });
const hostRaf = (time: number) => {
  hostLenis.raf(time);
  requestAnimationFrame(hostRaf);
};
requestAnimationFrame(hostRaf);
const fab3 = new ScrollFab({
  position: { right: 24, top: 24 },
  lenis: { scrollTo: hostLenis.scrollTo.bind(hostLenis) },
  shape: {
    fill: LEAF,
    outline: LEAF,
    outlineTransform: "translate(24 24) scale(1.13) translate(-24 -24)",
  },
  onModeChange: (m) => log(`③ 模式 → ${m}`),
});
fab3.el.style.setProperty("--qsf-card", "#cfe6d8");
fab3.el.style.setProperty("--qsf-line", "#5f9276");

// ④ 左上：圆形 + 自定义内容 + rAF
new ScrollFab({
  position: { left: 24, top: 24 },
  content:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v18M5 10l7-7 7 7"/></svg>',
  onModeChange: (m) => log(`④ 模式 → ${m}`),
});
