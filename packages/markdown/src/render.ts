import MarkdownIt from "markdown-it";
import taskLists from "markdown-it-task-lists";
import { highlightCode } from "./highlight";
import { mathPlugin } from "./math";

export interface MarkdownOptions {
  math?: boolean;
  codeHighlight?: boolean;
  codeCopy?: boolean;
  mermaid?: boolean;
  streaming?: boolean;
  showCursor?: boolean;
}

function createParser(math: boolean) {
  const md = new MarkdownIt({ html: false, linkify: true }).use(taskLists, { enabled: false });
  if (math) md.use(mathPlugin);
  md.renderer.rules.fence = (tokens, i, _, options: MarkdownOptions) => {
    const token = tokens[i];
    if (!token) return "";
    const lang = token.info.trim().split(/\s+/)[0]?.toLowerCase() || "text";
    const { escapeHtml } = md.utils;
    const copy = options.codeCopy ? '<button type="button" data-qw-copy>复制</button>' : "";
    const diagram = options.mermaid && !options.streaming && lang === "mermaid";
    const highlighted =
      options.codeHighlight !== false && !options.streaming && highlightCode(token.content, lang);
    return `<div class="qw-md-code"${diagram ? " data-qw-diagram" : ""}><div class="qw-md-bar"><span>${escapeHtml(lang)}</span>${copy}</div><pre><code>${highlighted || escapeHtml(token.content)}</code></pre></div>\n`;
  };
  return md;
}

const plain = createParser(false);
const withMath = createParser(true);

/** 同步生成 HTML，默认不接收原始 HTML。复制、图表等交互由挂载入口增强。 */
export function renderMarkdown(content: string, options: MarkdownOptions = {}): string {
  const parser = options.math ? withMath : plain;
  // markdown-it 把文档的引用链接写入 env，不能污染调用方的选项。
  return parser.render(content, { ...options });
}
