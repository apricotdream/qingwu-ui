import { appendFileSync, cpSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// 让普通 <link> 与打包工具都能解析 KaTeX 字体的相对路径。
const dir = dirname(fileURLToPath(import.meta.resolve("katex/dist/katex.min.css")));
appendFileSync("dist/style.css", readFileSync(join(dir, "katex.min.css")));
cpSync(join(dir, "fonts"), "dist/fonts", { recursive: true });
