import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { getEditorExtensions } from "../src/editor/extensions";

let editor: Editor;

function setup(tag: string) {
  editor = new Editor({
    extensions: getEditorExtensions(),
    content: `<${tag}><li><p>第一项</p></li><li><p>第二项</p></li><li><p>第三项</p></li></${tag}>`,
  });
}

function position(text: string) {
  let pos = 0;
  editor.state.doc.descendants((node, offset) => {
    if (node.isText && node.text === text) pos = offset;
  });
  return pos;
}

afterEach(() => editor?.destroy());

it("普通段落 Tab 插入制表符并阻止焦点跳走，回车仍然分段", () => {
  editor = new Editor({ extensions: getEditorExtensions(), content: "<p>正文</p>" });
  editor.commands.setTextSelection(3);
  const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
  editor.view.dom.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  editor.commands.keyboardShortcut("Enter");
  expect(editor.state.doc.firstChild?.textContent).toBe("正文\t");
  expect(editor.state.doc.childCount).toBe(2);
});

describe("列表 Tab 缩进", () => {
  it.each(["ol", "ul"])("%s 选中首项时拦截 Tab，反向缩进恢复原选区", (tag) => {
    setup(tag);
    const from = position("第一项");
    editor.commands.setTextSelection({ from, to: from + 3 });
    const before = editor.getJSON();
    const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    editor.view.dom.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    const list = editor.state.doc.firstChild!;
    expect(list.firstChild!.attrs.indent).toBe(1);
    expect(list.child(1).attrs.indent).toBe(0);
    editor.commands.keyboardShortcut("Shift-Tab");
    expect(editor.getJSON()).toEqual(before);
    expect(editor.state.selection).toMatchObject({ from, to: from + 3 });
  });

  it.each(["ol", "ul"])("%s 全选缩进可保存并退回", (tag) => {
    setup(tag);
    editor.commands.selectAll();
    editor.commands.keyboardShortcut("Tab");
    editor.commands.setContent(editor.getHTML());
    editor.state.doc.firstChild!.forEach((item) => expect(item.attrs.indent).toBe(1));
    editor.commands.selectAll();
    editor.commands.keyboardShortcut("Shift-Tab");
    editor.state.doc.firstChild!.forEach((item) => expect(item.attrs.indent).toBe(0));
  });

  it.each(["ol", "ul"])("%s 的第二项缩进与反向缩进保留内容和光标", (tag) => {
    setup(tag);
    editor.commands.setTextSelection(position("第二项") + 1);
    const before = editor.getJSON();
    editor.commands.keyboardShortcut("Tab");
    const list = editor.state.doc.firstChild!;
    expect(list.childCount).toBe(2);
    expect(list.firstChild!.lastChild!.type.name).toBe(tag === "ol" ? "orderedList" : "bulletList");
    expect(editor.state.selection.$head.parentOffset).toBe(1);
    expect(editor.state.selection.$head.parent.textContent).toBe("第二项");
    editor.commands.keyboardShortcut("Shift-Tab");
    expect(editor.getJSON()).toEqual(before);
  });

  it("回车生成的空有序项可缩进并继续输入", () => {
    setup("ol");
    editor.commands.setTextSelection(position("第三项") + 3);
    editor.commands.keyboardShortcut("Enter");
    editor.commands.keyboardShortcut("Tab");
    editor.commands.insertContent("新的子项");
    expect(editor.state.selection.$head.depth).toBe(5);
    expect(editor.state.doc.firstChild!.lastChild!.lastChild!.textContent).toBe("新的子项");
  });

  it("选中多个有序项时一起缩进", () => {
    setup("ol");
    editor.commands.setTextSelection({ from: position("第二项"), to: position("第三项") + 3 });
    editor.commands.keyboardShortcut("Tab");
    const list = editor.state.doc.firstChild!;
    expect(list.childCount).toBe(1);
    expect(list.firstChild!.lastChild!.childCount).toBe(2);
    expect(list.textContent).toBe("第一项第二项第三项");
  });
});

describe("手动编号", () => {
  function typeNumber(content: string, allowManualListNumber?: boolean) {
    editor = new Editor({
      extensions: getEditorExtensions({ allowManualListNumber }),
      content,
    });
    const pos = position("2.") + 2;
    editor.commands.setTextSelection(pos);
    editor.view.someProp("handleTextInput", (handle) =>
      handle(editor.view, pos, pos, " ", () => editor.state.tr.insertText(" ")),
    );
  }

  it("默认沿用自动合并列表的规则", () => {
    typeNumber("<ol><li>上一项</li></ol><p>2.</p>");
    expect(editor.state.doc.firstChild!.childCount).toBe(2);
  });

  it("开启后即使序号连续，也独立创建列表", () => {
    typeNumber("<ol><li>上一项</li></ol><p>2.</p>", true);
    expect(editor.state.doc.firstChild!.childCount).toBe(1);
    expect(editor.state.doc.child(1).attrs.start).toBe(2);
  });

  it("重设当前项后回车不复制指定值，保存后保留编号", () => {
    typeNumber('<ol start="5"><li>上一项</li><li>2.</li></ol>', true);
    editor.commands.insertContent("当前项");
    editor.commands.keyboardShortcut("Enter");
    editor.commands.insertContent("下一项");
    editor.commands.setContent(editor.getHTML());
    const list = editor.state.doc.firstChild!;
    expect(list.attrs.start).toBe(5);
    expect(list.child(1).attrs.value).toBe(2);
    expect(list.child(1).textContent).toBe("当前项");
    expect(list.child(2).attrs.value).toBeNull();
  });
});
