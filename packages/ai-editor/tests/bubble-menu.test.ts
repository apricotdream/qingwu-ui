import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getEditorExtensions } from "../src/editor/extensions";
import {
  getBubbleMenuActions,
  looksLikeMath,
  unwrapDollars,
} from "../src/editor/extensions/bubble-menu";

function mathNodes(editor: Editor): string[] {
  const nodes: string[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "mathInline") nodes.push(node.attrs.latex);
  });
  return nodes;
}

describe("气泡栏", () => {
  afterEach(() => vi.restoreAllMocks());

  it("跨段高亮后在边界输入和回车不继承高亮，保留加粗", () => {
    const editor = new Editor({
      extensions: getEditorExtensions(),
      content: "<p>甲</p><p><strong>乙</strong></p>",
    });
    editor.chain().setTextSelection({ from: 1, to: 5 }).setHighlight({ color: "yellow" }).run();
    editor.commands.setTextSelection(5);
    editor.view.dispatch(editor.state.tr.insertText("丙"));
    expect(editor.isActive("bold")).toBe(true);
    editor.commands.setTextSelection(2);
    editor.commands.keyboardShortcut("Enter");
    editor.view.dispatch(editor.state.tr.insertText("丁"));
    const marks = editor.view.dom.querySelectorAll("mark");
    expect(Array.from(marks, (mark) => mark.textContent)).toEqual(["甲", "乙"]);
    expect(editor.state.doc.textContent).toBe("甲丁乙丙");
    editor.destroy();
  });

  it("选中文字后插入带表头的 3 × 3 表格，保留原文，Tab 切换单元格", () => {
    const editor = new Editor({ extensions: getEditorExtensions(), content: "<p>正文</p>" });
    editor.commands.setTextSelection({ from: 1, to: 3 });
    const insert = getBubbleMenuActions((key) => key).find((action) => action.key === "table")!;
    insert.command(editor);
    expect(editor.state.doc.firstChild?.textContent).toBe("正文");
    expect(editor.view.dom.querySelectorAll("tr")).toHaveLength(3);
    expect(editor.view.dom.querySelectorAll("th")).toHaveLength(3);
    const first = editor.state.selection.from;
    editor.view.dom.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(editor.state.selection.from).toBeGreaterThan(first);
    insert.command(editor);
    expect(editor.view.dom.querySelectorAll("table")).toHaveLength(1);
    editor.destroy();
  });

  it("复制控件复制选区纯文本", () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const editor = new Editor({
      extensions: getEditorExtensions({}),
      content: "<p>复制 <code>示例</code> 文本</p>",
    });
    editor.commands.setTextSelection({ from: 1, to: editor.state.doc.content.size - 1 });

    getBubbleMenuActions((key) => key)
      .find((action) => action.key === "copy")
      ?.command(editor);

    expect(writeText).toHaveBeenCalledWith("复制 示例 文本");
    editor.destroy();
  });

  it("looksLikeMath 判定公式样式文本", () => {
    expect(looksLikeMath("1/2")).toBe(true);
    expect(looksLikeMath("(a+b)^2")).toBe(true);
    expect(looksLikeMath("$E=mc^2$")).toBe(true);
    expect(looksLikeMath("2024年")).toBe(false);
    expect(looksLikeMath("你好世界")).toBe(false);
  });

  it("unwrapDollars 剥掉手输的美元符包裹", () => {
    expect(unwrapDollars("$\\frac{1}{2}$")).toBe("\\frac{1}{2}");
    expect(unwrapDollars("$$x^2$$")).toBe("x^2");
    expect(unwrapDollars("1+2=3")).toBe("1+2=3");
  });

  it("行内公式动作把选中的算式替换为 mathInline 节点", () => {
    const editor = new Editor({
      extensions: getEditorExtensions({}),
      content: "<p>结果是 1/2 没错</p>",
    });
    // 选中 “1/2”（结1 果2 是3 空格4 1=5 /=6 2=7 空格8）
    editor.commands.setTextSelection({ from: 5, to: 8 });

    getBubbleMenuActions((key) => key)
      .find((action) => action.key === "mathInline")
      ?.command(editor);

    expect(mathNodes(editor)).toEqual(["1/2"]);
    editor.destroy();
  });

  it("行内公式动作自动剥掉选中内容外层的 $", () => {
    const editor = new Editor({
      extensions: getEditorExtensions({}),
      content: "<p>$E=mc^2$</p>",
    });
    editor.commands.setTextSelection({ from: 1, to: editor.state.doc.content.size - 1 });

    getBubbleMenuActions((key) => key)
      .find((action) => action.key === "mathInline")
      ?.command(editor);

    expect(mathNodes(editor)).toEqual(["E=mc^2"]);
    editor.destroy();
  });
});
