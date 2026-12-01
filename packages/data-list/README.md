# @qingwu-ui/data-list

框架无关的数据列表，支持页码分页、滚动加载、跨页选择、固定列和单元格编辑。

## 安装

```bash
npm install @qingwu-ui/data-list
```

## 快速上手

```ts
import { DataList } from "@qingwu-ui/data-list";
import "@qingwu-ui/data-list/style.css";

const list = new DataList(document.querySelector<HTMLElement>("#records")!, {
  rows: [{ id: 1, title: "待复核" }],
  rowKey: (row) => row.id,
  rowLabel: (row) => row.title,
  columns: [
    {
      label: "标题",
      width: 240,
      render: (row) => row.title,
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
| `columns` | 设置列宽、固定方向、文本截断和编辑回调。 |
| `toolbar`、`rowActions` | 配置工具栏和行级操作。 |
| `excel` | 通过 `onImport` 和 `onExport` 接收文件与记录，由接入应用处理 Excel 数据。 |

使用 `setRows(rows)` 更新数据，`goToPage(page)` 跳转分页，`destroy()` 卸载列表。
