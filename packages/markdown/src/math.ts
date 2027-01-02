import katex from "katex";
import type MarkdownIt from "markdown-it";

export function renderMathHtml(latex: string, displayMode = false): string {
  if (!latex.trim()) return "";
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    strict: "ignore",
    trust: false,
    output: "htmlAndMathml",
  });
}

export function mathPlugin(md: MarkdownIt) {
  md.inline.ruler.before("backticks", "qw_math", (state, silent) => {
    const { pos, src, posMax } = state;
    if (src[pos] !== "$" || src[pos + 1] === "$" || src[pos - 1] === "$") return false;
    let end = pos + 1;
    while (end < posMax && src[end] !== "\n") {
      if (src[end] === "$" && src[end - 1] !== "\\") break;
      end++;
    }
    const formula = src.slice(pos + 1, end);
    if (end >= posMax || src[end] !== "$" || !formula || formula.trim() !== formula) return false;
    if (!silent) state.push("qw_math", "", 0).content = formula;
    state.pos = end + 1;
    return true;
  });

  md.block.ruler.before(
    "fence",
    "qw_math_block",
    (state, start, end, silent) => {
      const line = (n: number) => state.getLines(n, n + 1, state.blkIndent, false).trim();
      const first = line(start);
      if (!first.startsWith("$$")) return false;
      let last = start;
      if (first.length < 4 || !first.endsWith("$$")) {
        last++;
        while (last < end && !line(last).endsWith("$$")) last++;
      }
      // 流式输出中保留尚未闭合的原文。
      if (last >= end) return false;
      if (silent) return true;
      const token = state.push("qw_math_block", "", 0);
      token.content = state
        .getLines(start, last + 1, state.blkIndent, false)
        .trim()
        .slice(2, -2);
      token.map = [start, last + 1];
      state.line = last + 1;
      return true;
    },
    { alt: ["paragraph"] },
  );

  md.renderer.rules.qw_math = (tokens, i) => renderMathHtml(tokens[i]?.content ?? "");
  md.renderer.rules.qw_math_block = (tokens, i) => renderMathHtml(tokens[i]?.content ?? "", true);
}
