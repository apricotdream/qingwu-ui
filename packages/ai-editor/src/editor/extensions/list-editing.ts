import { type Editor, Extension, InputRule, wrappingInputRule } from "@tiptap/core";

interface ListOptions {
  allowManualListNumber: boolean;
}

declare module "@tiptap/core" {
  interface Storage {
    listEditing: ListOptions;
  }
}

function indentList(editor: Editor, delta: 1 | -1) {
  if (!editor.isEditable || editor.isActive("codeBlock") || editor.isActive("table")) return false;

  const { selection, doc, tr, schema } = editor.state;
  const { $from, $to } = selection;
  const { orderedList, bulletList, listItem } = schema.nodes;
  const range = $from.blockRange(
    $to,
    (node) => node.type === orderedList || node.type === bulletList,
  );

  // 有上一项时交给 StarterKit 做真正的列表嵌套。首项没有父项可挂靠，单独记录缩进。
  if (range && delta > 0 && range.startIndex > 0) return false;
  if (!range && selection.empty) return false;

  // 整块选中或全选时，选区边界可能在列表外。子列表随父项移动，避免重复缩进。
  const start = range?.start ?? selection.from;
  const end = range?.end ?? selection.to;
  doc.nodesBetween(start, end, (node, pos) => {
    if (node.type !== listItem) return;
    if (range && pos < start) return;
    const indent = node.attrs.indent + delta;
    if (indent >= 0) tr.setNodeAttribute(pos, "indent", indent);
    return false;
  });
  if (!tr.docChanged) return false;
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

export const ListEditing = Extension.create<ListOptions, ListOptions>({
  name: "listEditing",
  priority: 110,

  addOptions() {
    return { allowManualListNumber: false };
  },

  addStorage() {
    return { ...this.options };
  },

  addGlobalAttributes() {
    return [
      {
        types: ["listItem"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (el) => Number(el.dataset.indent) || 0,
            renderHTML: ({ indent }) =>
              indent
                ? { "data-indent": indent, style: `margin-inline-start: ${indent * 2}rem` }
                : {},
          },
          value: {
            default: null,
            keepOnSplit: false,
            parseHTML: (el) => (el.hasAttribute("value") ? Number(el.getAttribute("value")) : null),
            // Chrome 的自定义徽标需要显式设置计数器，才能让下一项接着编号。
            renderHTML: ({ value }) =>
              value == null ? {} : { value, style: `counter-set: list-item ${Number(value)}` },
          },
        },
      },
    ];
  },

  addKeyboardShortcuts() {
    return {
      Tab: () => {
        const { state, view, isEditable } = this.editor;
        const { $from, empty } = state.selection;
        // 普通正文保留焦点，嵌套在列表和表格里的段落交给各自的快捷键。
        if (
          isEditable &&
          empty &&
          $from.depth === 1 &&
          $from.parent.type === state.schema.nodes.paragraph
        ) {
          view.dispatch(state.tr.insertText("\t").scrollIntoView());
          return true;
        }
        return indentList(this.editor, 1);
      },
      "Shift-Tab": () => indentList(this.editor, -1),
    };
  },

  addInputRules() {
    const find = /^(\d+)\. $/;
    const orderedList = this.editor.schema.nodes.orderedList;
    const newList = wrappingInputRule({
      find,
      type: orderedList,
      getAttributes: (match) => ({ start: Number(match[1]) }),
      joinPredicate: () => false,
    });
    return [
      new InputRule({
        find,
        handler: (props) => {
          if (!this.storage.allowManualListNumber) return null;
          const { state, range, match } = props;
          const $start = state.doc.resolve(range.from);
          if ($start.parent.type !== state.schema.nodes.paragraph) return null;
          if ($start.node(-1).type !== state.schema.nodes.listItem) return newList.handler(props);
          if ($start.node(-2).type !== orderedList || $start.index(-1) !== 0) return null;

          state.tr
            .delete(range.from, range.to)
            .setNodeAttribute($start.before(-1), "value", Number(match[1]));
        },
      }),
    ];
  },
});
