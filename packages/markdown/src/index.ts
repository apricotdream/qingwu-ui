import { type MarkdownOptions, renderMarkdown } from "./render";

export { type MarkdownOptions, renderMarkdown };

export interface MarkdownView {
  update(content: string, options?: MarkdownOptions): void;
  destroy(): void;
}

async function showDiagram(block: HTMLElement) {
  const pre = block.querySelector("pre");
  if (!pre) return;
  try {
    const [{ render }, { default: purify }] = await Promise.all([
      import("pele"),
      import("dompurify"),
    ]);
    const { svg } = render(pre.textContent ?? "", { padding: 20 });
    const clean = purify.sanitize(svg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: [
        "foreignObject",
        "animate",
        "set",
        "animateMotion",
        "animateTransform",
        "style",
        "a",
        "image",
      ],
      RETURN_DOM_FRAGMENT: true,
    });
    if (clean?.querySelector("svg")) {
      pre.hidden = true;
      block.append(clean);
    }
  } catch {
    // 不支持的图表保留可复制的源码。
  }
}

async function copyCode(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLButtonElement>("button[data-qw-copy]");
  const code = button?.closest(".qw-md-code")?.querySelector("code");
  if (!button || !code) return;
  try {
    await navigator.clipboard.writeText(code.textContent ?? "");
    button.textContent = "已复制";
  } catch {
    button.textContent = "复制失败";
  }
  setTimeout(() => {
    button.textContent = "复制";
  }, 1600);
}

/** 每次传入完整累计文本。同一帧的多次更新只绘制最后一份，结束时立即定稿。 */
export function mountMarkdown(
  root: HTMLElement,
  content: string,
  options: MarkdownOptions = {},
): MarkdownView {
  let frame: number | undefined;
  let current = options;
  root.classList.add("qw-markdown");
  root.addEventListener("click", copyCode);

  function update(text: string, next = current) {
    current = next;
    if (frame !== undefined) cancelAnimationFrame(frame);
    const paint = () => {
      frame = undefined;
      root.classList.toggle(
        "qw-md-streaming",
        Boolean(next.streaming && next.showCursor !== false),
      );
      root.innerHTML = renderMarkdown(text, { codeCopy: true, ...next });
      for (const block of root.querySelectorAll<HTMLElement>("[data-qw-diagram]")) {
        void showDiagram(block);
      }
    };
    if (next.streaming) frame = requestAnimationFrame(paint);
    else paint();
  }

  update(content);
  return {
    update,
    destroy() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      root.removeEventListener("click", copyCode);
      root.classList.remove("qw-markdown", "qw-md-streaming");
      root.replaceChildren();
    },
  };
}
