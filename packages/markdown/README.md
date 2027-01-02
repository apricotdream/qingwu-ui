# @qingwu-ui/markdown

在文章和 AI 对话里展示 Markdown。支持原生 TypeScript、React 和独立的 SSE 解析入口，无需安装青梧 AI 编辑器。查看[更新日志](./CHANGELOG.md)。

## 安装

```bash
bun add @qingwu-ui/markdown
```

使用 React 入口时，宿主项目需要 React 18 或更高版本。样式只需在应用入口引入一次，已包含 KaTeX 字体。

## React

```tsx
import { QingWuMarkdown } from "@qingwu-ui/markdown/react";
import "@qingwu-ui/markdown/style.css";

export function Reply({ text, pending }: { text: string; pending: boolean }) {
  return <QingWuMarkdown content={text} streaming={pending} math mermaid />;
}
```

`content` 传入当前消息的完整文本。收到新片段时将它追加到文本末尾。流结束或中断后将 `streaming` 设为 `false`，以便立即刷新最后一帧并完成代码高亮和图表渲染。

## 原生 JavaScript

```js
import { mountMarkdown, renderMarkdown } from "@qingwu-ui/markdown";
import "@qingwu-ui/markdown/style.css";

const root = document.querySelector("#reply");
const view = mountMarkdown(root, "正在生成…", { streaming: true });
view.update("**青梧**");
view.update("**青梧** 支持 $x^2$。", { streaming: false, math: true });
// 离开页面或移除节点前调用 view.destroy()。

const html = renderMarkdown("## 标题"); // 同步返回 HTML，适合服务端渲染
```

`update(text)` 沿用上次的选项。传入第二个参数时会替换整组选项。静态 HTML 可用 `<div class="qw-markdown">` 包裹以应用样式。复制按钮与图表增强需要挂载到浏览器。

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `streaming` | `false` | 合并同一帧内的更新，暂缓代码高亮与图表渲染 |
| `showCursor` | `true` | 流式输出期间显示光标 |
| `codeCopy` | 挂载时为 `true` | 显示代码复制按钮，需要浏览器允许剪贴板写入 |
| `codeHighlight` | `true` | 高亮带语言标记的围栏代码块，未知语言按纯文本展示 |
| `math` | `false` | 渲染行内 `$...$` 与独占行的 `$$...$$` 公式 |
| `mermaid` | `false` | 按需加载 Pele 渲染支持的 Mermaid 图表，失败时保留源码 |
| `className` | 未设置 | 仅 React，添加到外层容器 |

支持表格、任务列表和删除线。原始 HTML 默认按文本显示。流式更新按帧重绘当前消息，建议每条消息使用独立实例。

## 读取 SSE

`readSSE` 接收 Fetch 返回的 `Response`，保留事件名、原始字符串数据及事件 ID。只引入 `/sse` 时不会载入 Markdown 或 React。请求地址、鉴权、业务错误和用量统计由调用方处理。

以下示例适用于青茅网关的 `chunk`、`done` 和 `error` 事件。其他服务可以根据自己的事件格式读取 `data`。

```ts
import { readSSE } from "@qingwu-ui/markdown/sse";

export async function chat(token: string, onText: (text: string) => void, signal?: AbortSignal) {
  const response = await fetch("/api/ai/chat/stream", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "介绍一下青梧" }] }),
    signal,
  });
  if (response.headers.get("content-type")?.includes("application/json")) {
    throw new Error((await response.json()).message || "请求失败");
  }

  let text = "";
  for await (const { event, data } of readSSE(response)) {
    const value = JSON.parse(data);
    if (event === "error") throw new Error(value.message);
    if (event === "done") return value.usage;
    if (event === "chunk") {
      text += value.choices?.[0]?.delta?.content ?? "";
      onText(text);
    }
  }
  throw new Error("流在结束事件之前中断");
}
```

提前退出循环会取消上游读取。需要主动停止生成时，向 Fetch 传入 `AbortController.signal`，再调用 `abort()`。对于 HTTP 失败、缺少响应体或类型不为 `text/event-stream` 的响应，`readSSE` 会抛出异常并保留未消费的响应体。

## 独立入口

| 导入路径 | 导出 |
| --- | --- |
| `@qingwu-ui/markdown` | `renderMarkdown`、`mountMarkdown` |
| `@qingwu-ui/markdown/react` | `QingWuMarkdown` |
| `@qingwu-ui/markdown/sse` | `readSSE`、`createParser`、`EventSourceParserStream` |
| `@qingwu-ui/markdown/math` | `renderMathHtml`、`mathPlugin` |
| `@qingwu-ui/markdown/highlight` | `highlightCode` |
