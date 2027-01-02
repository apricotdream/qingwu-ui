import hljs from "highlight.js/lib/common";
import dockerfile from "highlight.js/lib/languages/dockerfile";

hljs.registerLanguage("dockerfile", dockerfile);
const aliases = new Map([
  ["vue", "xml"],
  ["jsx", "javascript"],
  ["react", "javascript"],
  ["tsx", "typescript"],
]);

/** 未知语言返回 null，由调用方以纯文本渲染。 */
export function highlightCode(code: string, name: string): string | null {
  const language = aliases.get(name) ?? name;
  if (!hljs.getLanguage(language)) return null;
  return hljs.highlight(code, { language, ignoreIllegals: true }).value;
}
