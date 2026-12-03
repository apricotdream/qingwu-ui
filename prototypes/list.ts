import { Button } from "../packages/button/src";
import { confirm } from "../packages/confirm/src";
import { DataList, type ListColumn } from "../packages/data-list/src";
import { Modal } from "../packages/modal/src";
import { requireElement } from "./dom";

type RecordRow = {
  id: number;
  name: string;
  category: string;
  enabled: boolean;
  owner: string;
  notes: string;
  updated: string;
};

const names = [
  "入驻申请材料与审核清单",
  "授信复核记录",
  "设备巡检报告",
  "合作项目交付清单",
  "培训签到记录",
  "费用对账申请",
  "服务支持反馈",
  "合规审阅记录",
  "月度库存盘点",
  "客户验收记录",
  "跨区域运营部项目权限配置与负责人交接确认记录",
  "采购入库记录",
  "内容审核记录",
  "退换货核查记录",
];
const categories = ["运营资料", "审批记录", "日常台账"];
const owners = ["林可", "周铭", "许丹", "任然"];
const notes = [
  "等待业务负责人补齐客户验收附件。归档前请核对记录编号、签署日期和附件版本，并将复核结果同步到项目跟进台账。",
  "已完成初审，等待负责人复核并补充确认意见。",
  "附件已归档。",
  "下次复核前请更新项目联系人和登记信息。",
];
const rows: RecordRow[] = Array.from({ length: 42 }, (_, index) => {
  const batch = Math.floor(index / names.length) + 1;
  const name = names[index % names.length];
  return {
    id: index + 1,
    name: batch === 1 ? String(name) : `${name}（第 ${batch} 批）`,
    category: categories[index % categories.length] ?? "",
    enabled: index % 4 !== 2,
    owner: owners[index % owners.length] ?? "",
    notes: notes[index % notes.length] ?? "",
    updated: `2026-11-${String(30 - Math.floor(index / 2)).padStart(2, "0")}`,
  };
});
let nextId = rows.length + 1;

const callbackStatus = requireElement("#callback-status");
const report = (message: string) => {
  callbackStatus.textContent = `最近回调 · ${message}`;
};
const dialog = requireElement<HTMLDialogElement>("#record-dialog");
const modal = new Modal(dialog);
const form = requireElement<HTMLFormElement>("#dialog-form");
const dialogTitle = requireElement("#dialog-title");
const dialogBody = requireElement("#dialog-body");
const actions = requireElement(".dialog-actions");
const closeButton = new Button({ text: "取消", onClick: () => void modal.close() }).el;
const saveButton = new Button({ text: "保存", type: "submit", variant: "primary" }).el;
actions.append(closeButton, saveButton);
let saveRecord: ((fields: FormData) => void) | undefined;

const fields = [
  { key: "name", label: "记录名称" },
  { key: "category", label: "分类" },
  { key: "owner", label: "负责人" },
  { key: "notes", label: "备注" },
] as const;

function openEditor(trigger: HTMLElement, row?: RecordRow) {
  dialogTitle.textContent = row ? "编辑记录" : "新增记录";
  closeButton.textContent = "取消";
  saveButton.hidden = false;
  dialogBody.replaceChildren();
  for (const { key, label } of fields) {
    const field = document.createElement("label");
    const input = document.createElement("input");
    input.name = key;
    input.value = row?.[key] ?? "";
    input.required = key === "name";
    input.autofocus = key === "name";
    field.append(label, input);
    dialogBody.append(field);
  }
  const status = document.createElement("label");
  const select = document.createElement("select");
  select.name = "enabled";
  select.append(new Option("启用", "yes"), new Option("停用", "no"));
  select.value = row?.enabled === false ? "no" : "yes";
  status.append("状态", select);
  dialogBody.append(status);

  saveRecord = (data) => {
    const record: RecordRow = {
      id: row?.id ?? nextId++,
      name: String(data.get("name")).trim(),
      category: String(data.get("category")).trim(),
      owner: String(data.get("owner")).trim(),
      notes: String(data.get("notes")).trim(),
      enabled: data.get("enabled") === "yes",
      updated: new Date().toLocaleDateString("sv-SE"),
    };
    if (row) {
      list.setRows(list.rows.map((item) => (item.id === row.id ? record : item)));
      const editLabel = CSS.escape(`编辑 ${record.name}`);
      requireElement("#record-list")
        .querySelector<HTMLButtonElement>(`[aria-label="${editLabel}"]`)
        ?.focus();
    } else {
      list.setRows([record, ...list.rows]);
      list.goToPage(1);
    }
    report(`${(row ? "已更新「" : "已新增「") + record.name}」`);
  };
  modal.open(trigger);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!saveRecord) return;
  const name = requireElement<HTMLInputElement>('[name="name"]', form);
  if (!name.value.trim()) {
    name.value = "";
    name.reportValidity();
    return;
  }
  const data = new FormData(form);
  const save = saveRecord;
  saveRecord = undefined;
  void modal.close().then(() => save(data));
});

function openDetails(row: RecordRow, trigger: HTMLElement) {
  report(`查看「${row.name}」`);
  dialogTitle.textContent = "记录详情";
  closeButton.textContent = "关闭";
  saveButton.hidden = true;
  saveRecord = undefined;
  const details = document.createElement("dl");
  for (const [label, value] of [
    ...fields.map(({ key, label }) => [label, row[key]] as const),
    ["状态", row.enabled ? "启用" : "停用"],
    ["更新日期", row.updated],
  ] as const) {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value || "—";
    details.append(term, description);
  }
  dialogBody.replaceChildren(details);
  modal.open(trigger);
}

function textColumn(
  key: (typeof fields)[number]["key"],
  label: string,
  width: number,
  options: Pick<ListColumn<RecordRow>, "fixed" | "className" | "maxLength"> = {},
): ListColumn<RecordRow> {
  return {
    ...options,
    label,
    width,
    render: (row) => row[key],
    sortValue: (row) => row[key],
    onEdit: (row, value) => {
      if (key === "name" && !value) {
        report("记录名称不能为空");
        return;
      }
      const updated = new Date().toLocaleDateString("sv-SE");
      list.setRows(
        list.rows.map((item) => (item.id === row.id ? { ...item, [key]: value, updated } : item)),
      );
      report(`已保存${label}${value ? `「${value}」` : "（空值）"}`);
    },
  };
}

const listHost = requireElement("#record-list");
const list: DataList<RecordRow> = new DataList(listHost, {
  rows,
  rowKey: (row) => row.id,
  rowLabel: (row) => row.name,
  rowColor: {
    when: (row) => row.category === "审批记录",
    trueColor: "var(--row-true-color, var(--qw-list-true-color))",
    falseColor: "var(--row-false-color, var(--qw-list-false-color))",
  },
  ariaLabel: "记录列表",
  maxWidth: 1120,
  showRowNumber: true,
  pagination: {
    page: 1,
    pageSize: 10,
    pageSizes: [5, 10, 20],
    onChange: ({ page, pageSize }) => report(`切换到第 ${page} 页 · 每页 ${pageSize} 条`),
  },
  selection: {
    scope: "page",
    onChange: ({ selectedKeys }) => report(`选择变更 · ${selectedKeys.length} 条记录`),
  },
  columns: [
    textColumn("name", "记录名称", 220, { fixed: "left", className: "name-cell" }),
    {
      label: "状态",
      width: 120,
      render: (row) => (row.enabled ? "启用" : "停用"),
      sortValue: (row) => Number(row.enabled),
      color: {
        when: (row) => row.enabled,
        trueColor: "var(--status-true-color, var(--qw-list-true-color))",
        falseColor: "var(--status-false-color, var(--qw-list-false-color))",
      },
    },
    textColumn("category", "分类", 148),
    textColumn("owner", "负责人", 140),
    textColumn("notes", "备注", 260, { maxLength: 16 }),
    {
      label: "更新日期",
      width: 186,
      render: (row) => row.updated,
      sortValue: (row) => row.updated,
    },
  ],
  excel: {
    onImport: (file) => report(`导入 Excel · 已收到文件 ${file.name}`),
    onExport: (records) => report(`导出 Excel · 已收到 ${records.length} 条记录`),
  },
  toolbar: [
    { label: "＋ 新增记录", variant: "primary", onClick: (_, trigger) => openEditor(trigger) },
    {
      label: "批量删除",
      variant: "danger",
      requiresSelection: true,
      onClick: async ({ selectedKeys }, trigger) => {
        const response = await confirm(trigger, {
          title: "批量删除",
          message: `确定删除选中的 **${selectedKeys.length} 条记录**？`,
          confirmText: "删除记录",
          danger: true,
        });
        if (response !== "confirm") return;
        const keys = new Set(selectedKeys);
        list.setRows(list.rows.filter((row) => !keys.has(row.id)));
        report(`已删除 ${keys.size} 条记录`);
        list.focus();
      },
    },
  ],
  rowActions: [
    { label: "查看", onClick: openDetails },
    { label: "编辑", onClick: (row, trigger) => openEditor(trigger, row) },
  ],
});

const listTheme = getComputedStyle(requireElement(".qw-list", listHost));

function bindColorSettings(target: "status" | "row") {
  const group = requireElement(`#${target}-colors`);
  const channels = ["true", "false"].map((result) => {
    const input = requireElement<HTMLInputElement>(`#${target}-${result}-color`, group);
    const property = `--${target}-${result}-color`;
    const defaultColor = listTheme.getPropertyValue(`--qw-list-${result}-color`).trim();
    input.addEventListener("input", () => listHost.style.setProperty(property, input.value));
    return { input, property, defaultColor };
  });

  function resetColors() {
    for (const { input, property, defaultColor } of channels) {
      input.value = defaultColor;
      listHost.style.removeProperty(property);
    }
  }

  resetColors();
  group.append(new Button({ text: "恢复默认", onClick: resetColors }).el);
}

bindColorSettings("status");
bindColorSettings("row");

const striped = requireElement<HTMLInputElement>("#striped");
const fixed = requireElement<HTMLInputElement>("#fixed");
const scrollPagination = requireElement<HTMLInputElement>("#scroll-pagination");
striped.addEventListener("change", () => list.setStriped(striped.checked));
fixed.addEventListener("change", () => list.setFixedColumns(fixed.checked));
scrollPagination.addEventListener("change", () => {
  list.setPaginationMode(scrollPagination.checked ? "scroll" : "page");
});
