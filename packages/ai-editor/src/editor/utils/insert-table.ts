import type { Editor } from "@tiptap/core";

export function insertDefaultTable(editor: Editor) {
  if (!editor.isEditable || editor.isActive("table")) return;
  const { empty, $to } = editor.state.selection;
  const chain = editor.chain().focus();
  // 有选区时在最后一段之后插表，保留选中的原文。
  if (!empty) chain.setTextSelection($to.end());
  chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).scrollIntoView().run();
}
