# @qingwu-ui/data-list

框架无关的数据列表，支持页码分页、滚动加载、跨页选择、固定列、单元格编辑、字段排序和条件配色。

## 安装

```bash
npm install @qingwu-ui/data-list
```

## 快速上手

```ts
import { DataList } from "@qingwu-ui/data-list";
import "@qingwu-ui/data-list/style.css";

const list = new DataList(document.querySelector<HTMLElement>("#records")!, {
  rows: [{ id: 1, title: "待复核" }, { id: 2, title: "已归档" }],
  rowKey: (row) => row.id,
  rowLabel: (row) => row.title,
  columns: [
    {
      label: "标题",
      width: 240,
      render: (row) => row.title,
      sortValue: (row) => row.title,
      onEdit: (row, title) => {
        list.setRows(list.rows.map((record) => record.id === row.id ? { ...record, title } : record));
      },
    },
  ],
  pagination: { mode: "page", pageSize: 10 },
  showRowNumber: true,
  showCheckbox: true,
});
```

## 常用配置

| 选项 | 用途 |
| --- | --- |
| `pagination` | `mode` 可选 `page` 或 `scroll`。传入 `false` 可关闭分页。 |
| `selection` | 支持选择当前页、所有页或第 1 页至当前页。传入 `false` 可关闭选择。 |
| `showRowNumber` | 显示跨页连续编号，默认关闭。 |
| `showCheckbox` | 控制复选框列，默认显示。隐藏后仍可使用全选范围。 |
| `columns` | 设置列宽、固定方向、文本截断、编辑回调、排序取值和单元格配色。 |
| `sorting` | 配置排序的初始开关和范围。传入 `false` 可隐藏排序控件。 |
| `rowColor` | 根据布尔回调为整行背景着色，可与单元格配色同时使用。 |
| `toolbar`、`rowActions` | 配置工具栏和行级操作。 |
| `excel` | 通过 `onImport` 和 `onExport` 接收文件与记录，由接入应用处理 Excel 数据。 |

使用 `setRows(rows)` 更新数据，`goToPage(page)` 跳转分页，`destroy()` 卸载列表。

## 字段排序

给列配置 `sortValue(row)` 即可按该字段排序。回调返回字符串或数字。首次点击列头按升序排列，再次点击切换为降序。相等的值保留传入顺序，`null`、`undefined` 和 `NaN` 始终排在末尾。

- **当前页**（`scope: "page"`，默认）只重排当前页并保留页码。翻页清除本次排序。滚动分页时，排序范围为已加载记录。
- **所有页**（`scope: "all"`）先排序全部传入记录，再回到第 1 页。后续翻页沿用排序结果。

配置可排序列后，工具栏默认启用排序，列表初次显示按传入顺序排列。使用 `sorting: { enabled: false, scope: "all" }` 可设置初始关闭并预选所有页。用工具栏开关或 `setSortingEnabled(false)` 关闭排序时，列表会恢复传入顺序。

## 条件配色

在列配置中使用 `color` 为单元格着色，在列表配置中使用 `rowColor` 为整行添加浅色背景。两项配置都接收 `when(row)` 回调，并按其布尔结果取色。`trueColor` 默认是绿色（`#176b55`），`falseColor` 默认是红色（`#a33136`），可以分别传入任意有效的 CSS 颜色。单元格内容由 `render` 决定。

```ts
new DataList(document.querySelector<HTMLElement>("#records")!, {
  rows: [
    { id: 1, title: "入驻申请", enabled: true, approved: false },
    { id: 2, title: "授信复核", enabled: false, approved: true },
  ],
  rowKey: (row) => row.id,
  rowLabel: (row) => row.title,
  rowColor: { when: (row) => row.approved },
  columns: [
    { label: "记录", width: 240, render: (row) => row.title },
    {
      label: "状态",
      width: 120,
      render: (row) => (row.enabled ? "启用" : "停用"),
      color: {
        when: (row) => row.enabled,
        trueColor: "#2563eb",
        falseColor: "#9a3412",
      },
    },
  ],
});
```
