import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../src/index";

describe("Markdown", () => {
  it("渲染表格、任务和删除线，拒绝原始 HTML 与危险链接", () => {
    const html = renderMarkdown(
      "| 名称 |\n| --- |\n| 青梧 |\n\n- [x] ~~完成~~\n\n<script>bad</script> [x](javascript:alert(1))",
    );
    for (const part of ["<td>青梧</td>", "checkbox", "checked", "<s>完成</s>", "&lt;script&gt;"])
      expect(html).toContain(part);
    expect(html).not.toContain('href="javascript:');
  });
  it("高亮已知语言，未知语言和围栏标题按文本显示", () => {
    const code = "```js\nconst a = 1;\n```";
    expect(renderMarkdown(code)).toContain("hljs-keyword");
    expect(renderMarkdown(code, { streaming: true })).not.toContain("hljs-");
    const html = renderMarkdown("```<foo>\n<b>\n```");
    expect(html).toContain("&lt;foo&gt;");
    expect(html).toContain("&lt;b&gt;");
  });
  it("启用数学插件后只渲染闭合的公式", () => {
    const text = "$x+1$\n\n$$\nx^2\n$$";
    expect(renderMarkdown(text)).not.toContain("katex");
    const html = renderMarkdown(text, { math: true });
    expect(html).toContain("katex-display");
    expect(html).toContain("<mrow>");
    expect(renderMarkdown("$$\nx^2", { math: true })).not.toContain("katex");
    expect(renderMarkdown("`$x$`", { math: true })).toContain("<code>$x$</code>");
  });
  it("不同消息的引用链接相互隔离", () => {
    const options = Object.freeze({ math: true });
    renderMarkdown("[a]: https://example.com", options);
    expect(renderMarkdown("[a]", options)).not.toContain("example.com");
  });
});
