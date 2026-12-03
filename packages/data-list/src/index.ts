import { Button } from "@qingwu-ui/button";
import { Select } from "@qingwu-ui/select";

const listMarkup = `
  <div class="qw-list-toolbar" data-toolbar></div>
  <div class="qw-list-selection" data-selection>
    <div class="qw-list-select-field"><span>全选范围</span><div data-scope></div></div>
    <span class="qw-list-count" data-count role="status"></span>
  </div>
  <section class="qw-list-scroll" data-scroll tabindex="0" aria-label="数据表格，可滚动">
    <table><colgroup></colgroup><thead></thead><tbody></tbody></table>
  </section>
  <footer class="qw-list-footer">
    <span data-total></span>
    <nav class="qw-list-pagination" data-pagination aria-label="列表分页">
      <div class="qw-list-select-field"><span>每页</span><div data-page-size></div><span>条</span></div>
      <div class="qw-list-page-buttons" data-pages></div>
      <div class="qw-list-scroll-actions" data-scroll-actions hidden>
        <span data-load-progress role="status"></span>
      </div>
    </nav>
  </footer>`;

const scopeLabels = {
  page: "当前页",
  all: "所有页",
  throughPage: "第 1 页至当前页",
};

export type SelectionScope = keyof typeof scopeLabels;
export type ListSortScope = "page" | "all";
type SortDirection = "ascending" | "descending";
type SortValue = string | number | null | undefined;
export type RowKey = string | number;
type FixedSide = "left" | "right";
export type PaginationMode = "page" | "scroll";
export interface ListPage {
  page: number;
  pageSize: number;
  total: number;
  mode: PaginationMode;
}
export interface ListSelection<T> {
  scope: SelectionScope;
  selectedRows: T[];
  selectedKeys: RowKey[];
}

export interface ListBooleanColor<T> {
  /** 在渲染当前记录时判断使用哪种颜色。 */
  when: (row: T) => boolean;
  /** CSS 颜色，默认绿色。 */
  trueColor?: string;
  /** CSS 颜色，默认红色。 */
  falseColor?: string;
}

export interface ListColumn<T> {
  label: string;
  width: number;
  maxLength?: number;
  fixed?: FixedSide;
  className?: string;
  render: (row: T) => string | Node;
  /** 提供排序值以启用该列排序。空值始终排在末尾。 */
  sortValue?: (row: T) => SortValue;
  /** 根据当前记录为该列单元格着色。 */
  color?: ListBooleanColor<T>;
  /** 提交后由接入方保存，并用 setRows 同步列表。 */
  onEdit?: (row: T, value: string) => void;
}

type DisplayColumn<T> = ListColumn<T> & { kind?: "checkbox" | "rowNumber" };

export interface ListActionContext<T> extends ListPage, ListSelection<T> {
  pageRows: T[];
  rows: readonly T[];
}

export interface ListAction<T> {
  label: string;
  variant?: "primary" | "danger";
  requiresSelection?: boolean;
  onClick: (context: ListActionContext<T>, trigger: HTMLButtonElement) => void;
}

export interface ListRowAction<T> {
  label: string;
  onClick: (row: T, trigger: HTMLButtonElement) => void;
}

export interface ListExcelOptions<T> {
  onImport?: (file: File, context: ListActionContext<T>) => void;
  /** 有选中项时导出所选项，否则导出传入列表的全部数据。 */
  onExport?: (rows: readonly T[], context: ListActionContext<T>) => void;
}

export interface ListOptions<T> {
  rows: readonly T[];
  rowKey: (row: T) => RowKey;
  rowLabel: (row: T) => string;
  columns: readonly ListColumn<T>[];
  /** 根据当前记录为整行背景着色。 */
  rowColor?: ListBooleanColor<T>;
  ariaLabel?: string;
  /** 配置排序开关和默认范围，传入 false 可隐藏排序功能。 */
  sorting?: false | { enabled?: boolean; scope?: ListSortScope };
  pagination?:
    | false
    | {
        page?: number;
        pageSize?: number;
        pageSizes?: readonly number[];
        mode?: PaginationMode;
        onChange?: (page: ListPage) => void;
      };
  selection?:
    | false
    | {
        scope?: SelectionScope;
        onChange?: (selection: ListSelection<T>) => void;
      };
  /** 显示从 1 开始、跨页连续的序号列，默认关闭。 */
  showRowNumber?: boolean;
  /** 选择功能启用时显示复选框列，默认开启。 */
  showCheckbox?: boolean;
  striped?: boolean;
  fixedColumns?: boolean;
  maxWidth?: number;
  excel?: false | ListExcelOptions<T>;
  toolbar?: readonly ListAction<T>[];
  rowActions?: readonly ListRowAction<T>[];
}

function listButton(
  label: string,
  onClick?: (trigger: HTMLButtonElement) => void,
  className = "qw-list-button",
) {
  const button: Button = new Button({ text: label, onClick: () => onClick?.(button.el) });
  const { el } = button;
  el.classList.add(...className.split(" "));
  return el;
}

function applyBooleanColor<T>(
  element: HTMLElement,
  target: "row" | "cell",
  rule: ListBooleanColor<T>,
  record: T,
) {
  const matches = rule.when(record);
  const color = matches ? rule.trueColor : rule.falseColor;
  element.setAttribute(`data-${target}-color`, String(matches));
  if (color !== undefined) element.style.setProperty(`--qw-list-${target}-color`, color);
}

let sortCollator: Intl.Collator | undefined;

function sortRecords<T>(rows: readonly T[], getValue: (row: T) => SortValue, order: SortDirection) {
  const direction = order === "ascending" ? 1 : -1;
  return rows
    .map((row) => {
      const value = getValue(row);
      return { row, value: Number.isNaN(value) ? undefined : value };
    })
    .sort(({ value: left }, { value: right }) => {
      if (left == null) return right == null ? 0 : 1;
      if (right == null) return -1;
      if (typeof left === "number" && typeof right === "number") {
        return left === right ? 0 : (left < right ? -1 : 1) * direction;
      }
      if (typeof left === "number") return -direction;
      if (typeof right === "number") return direction;
      sortCollator ??= new Intl.Collator("zh-CN", { numeric: true });
      return sortCollator.compare(left, right) * direction;
    })
    .map(({ row }) => row);
}

export class DataList<T> {
  #view: HTMLElement;
  #events = new AbortController();
  #selects: Select[] = [];
  #rows: readonly T[];
  #selected = new Set<RowKey>();
  #page: number;
  #pageSize: number;
  #mode: PaginationMode;
  #lastScrollTop = 0;
  #scope: SelectionScope;
  #sortEnabled: boolean;
  #sortScope: ListSortScope;
  #sort?: { column: DisplayColumn<T>; value: (row: T) => SortValue; direction: SortDirection };
  #sortedRows?: T[];
  #sortCheck?: HTMLInputElement;
  #sortScopeSelect?: Select;
  #sortHeaders: {
    column: DisplayColumn<T>;
    cell: HTMLTableCellElement;
    button: HTMLButtonElement;
  }[] = [];
  #body: HTMLTableSectionElement;
  #scroll: HTMLElement;
  #tooltip: HTMLElement;
  #tooltipTimer?: ReturnType<typeof setTimeout>;
  #count: HTMLElement;
  #clear: HTMLButtonElement;
  #total: HTMLElement;
  #pages: HTMLElement;
  #scrollActions: HTMLElement;
  #progress: HTMLElement;
  #loadMore: HTMLButtonElement;
  #headerCheck?: HTMLInputElement;
  #selectionButtons: HTMLButtonElement[] = [];
  #selectableRows: { row: HTMLTableRowElement; check?: HTMLInputElement; key: RowKey }[] = [];

  constructor(
    root: HTMLElement,
    private readonly options: ListOptions<T>,
  ) {
    this.#view = document.createElement("section");
    this.#view.className = "qw-list";
    this.#view.innerHTML = listMarkup;
    this.#view.setAttribute("aria-label", options.ariaLabel ?? "数据列表");
    root.append(this.#view);
    const find = <E extends HTMLElement = HTMLElement>(selector: string): E => {
      const element = this.#view.querySelector<E>(selector);
      if (!element) throw new Error(`列表缺少元素 ${selector}`);
      return element;
    };
    const pagination = options.pagination || undefined;
    const selection = options.selection || undefined;
    this.#rows = options.rows;
    this.#page = pagination?.page ?? 1;
    const pageSize = pagination?.pageSize ?? 10;
    this.#pageSize = Number.isSafeInteger(pageSize) && pageSize > 0 ? pageSize : 10;
    this.#mode = pagination?.mode ?? "page";
    this.#view.dataset.paginationMode = this.#mode;
    this.#scope = selection?.scope ?? "page";
    const sorting = options.sorting || undefined;
    this.#sortEnabled = options.sorting !== false && (sorting?.enabled ?? true);
    this.#sortScope = sorting?.scope ?? "page";
    this.#body = find<HTMLTableSectionElement>("tbody");
    this.#scroll = find("[data-scroll]");
    this.#count = find("[data-count]");
    this.#clear = listButton(
      "清空选择",
      () => {
        this.#selected.clear();
        this.#selectionChanged();
      },
      "qw-list-text-button",
    );
    find("[data-selection]").append(this.#clear);
    this.#total = find("[data-total]");
    this.#pages = find("[data-pages]");
    this.#scrollActions = find("[data-scroll-actions]");
    this.#progress = find("[data-load-progress]");
    this.#loadMore = listButton("加载下一页", () => this.#loadNextPage());
    this.#scrollActions.append(this.#loadMore);
    this.#tooltip = document.createElement("div");
    this.#tooltip.className = "qw-list-tooltip";
    this.#tooltip.hidden = true;
    this.#tooltip.setAttribute("aria-hidden", "true");
    this.#view.append(this.#tooltip);
    this.#tooltip.addEventListener("mouseenter", () => clearTimeout(this.#tooltipTimer));
    this.#tooltip.addEventListener("mouseleave", () => this.#hideTooltip());
    this.#scroll.addEventListener("scroll", () => {
      this.#hideTooltip();
      const { scrollTop, clientHeight, scrollHeight } = this.#scroll;
      const movingDown = scrollTop > this.#lastScrollTop;
      this.#lastScrollTop = scrollTop;
      if (this.#mode === "scroll" && movingDown && scrollHeight - scrollTop - clientHeight <= 16) {
        this.#loadNextPage();
      }
    });
    window.addEventListener("scroll", () => this.#hideTooltip(), {
      passive: true,
      signal: this.#events.signal,
    });
    if (options.maxWidth !== undefined) this.#view.style.maxWidth = `${options.maxWidth}px`;
    find("table").setAttribute("aria-label", options.ariaLabel ?? "数据列表");

    find("[data-selection]").hidden = options.selection === false;
    find("[data-pagination]").hidden = options.pagination === false;
    if (options.selection !== false) {
      this.#selects.push(
        new Select(find("[data-scope]"), {
          ariaLabel: "全选范围",
          options: Object.entries(scopeLabels).map(([value, label]) => ({ value, label })),
          defaultValue: this.#scope,
          width: "auto",
          frosted: false,
          animate: false,
          hoverCloseDelay: 0,
          onChange: (value) => {
            this.#scope = (value ?? "page") as SelectionScope;
            this.#selected = new Set(this.#scopeRows().map(this.options.rowKey));
            this.#selectionChanged();
          },
        }),
      );
    }
    if (options.pagination !== false) {
      const sizes = [
        ...new Set([...(pagination?.pageSizes ?? [5, 10, 20]), this.#pageSize]),
      ].filter((size) => Number.isSafeInteger(size) && size > 0);
      sizes.sort((a, b) => a - b);
      this.#selects.push(
        new Select(find("[data-page-size]"), {
          ariaLabel: "每页条数",
          options: sizes.map((size) => ({ value: String(size), label: String(size) })),
          defaultValue: String(this.#pageSize),
          width: "auto",
          frosted: false,
          animate: false,
          hoverCloseDelay: 0,
          onChange: (value) => {
            if (value) {
              const pageSize = Number(value);
              if (pageSize !== this.#pageSize) this.#clearPageSort();
              this.#pageSize = pageSize;
              this.goToPage(1);
            }
          },
        }),
      );
    }
    this.#renderToolbar(find("[data-toolbar]"));
    this.setStriped(options.striped ?? true);
    this.setFixedColumns(options.fixedColumns ?? true);
    this.#renderHeader(find("table"), find("colgroup"), find("thead"));
    this.#updateSortHeaders();
    this.#render();
  }

  #renderToolbar(toolbar: HTMLElement) {
    const addAction = (action: ListAction<T>) => {
      const button = listButton(
        action.label,
        (trigger) => action.onClick(this.#context(), trigger),
        action.variant ? `qw-list-button is-${action.variant}` : "qw-list-button",
      );
      if (action.requiresSelection) this.#selectionButtons.push(button);
      toolbar.append(button);
    };
    const actions = this.options.toolbar ?? [];
    for (const action of actions.filter(({ variant }) => variant === "primary")) addAction(action);
    if (this.options.excel !== false) {
      const { onImport, onExport } = this.options.excel ?? {};
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = ".xlsx,.xls,.xlsm";
      fileInput.hidden = true;
      fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        fileInput.value = "";
        if (file) onImport?.(file, this.#context());
      });
      const importButton = listButton("导入 Excel", () => fileInput.click());
      importButton.disabled = !onImport;
      const exportButton = listButton("导出 Excel", () => {
        const context = this.#context();
        onExport?.(context.selectedRows.length ? context.selectedRows : context.rows, context);
      });
      exportButton.disabled = !onExport;
      toolbar.append(importButton, exportButton, fileInput);
    }
    for (const action of actions.filter(({ variant }) => variant !== "primary")) addAction(action);
    if (this.options.sorting !== false && this.options.columns.some((column) => column.sortValue)) {
      this.#renderSortControls(toolbar);
    }
    toolbar.hidden = !toolbar.childElementCount;
  }

  #renderSortControls(toolbar: HTMLElement) {
    const controls = document.createElement("div");
    controls.className = "qw-list-sorting";
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = this.#sortEnabled;
    checkbox.addEventListener("change", () => this.setSortingEnabled(checkbox.checked));
    this.#sortCheck = checkbox;
    label.append(checkbox, "启用排序");
    controls.append(label);
    if (this.options.pagination !== false) {
      const field = document.createElement("div");
      field.className = "qw-list-select-field qw-list-sort-scope";
      const host = document.createElement("div");
      field.append("排序范围", host);
      controls.append(field);
      this.#sortScopeSelect = new Select(host, {
        ariaLabel: "排序范围",
        options: [
          { value: "page", label: scopeLabels.page },
          { value: "all", label: scopeLabels.all },
        ],
        defaultValue: this.#sortScope,
        disabled: !this.#sortEnabled,
        width: "auto",
        frosted: false,
        animate: false,
        hoverCloseDelay: 0,
        onChange: (value) => {
          if (value !== "page" && value !== "all") return;
          if (this.#sortScope === value) return;
          this.#sortScope = value;
          if (this.#sort) this.#applySort();
        },
      });
      this.#selects.push(this.#sortScopeSelect);
    }
    toolbar.append(controls);
  }

  /** 卸载列表及其下拉面板。 */
  destroy() {
    this.#hideTooltip();
    this.#events.abort();
    for (const select of this.#selects) select.destroy();
    this.#view.remove();
  }

  focus() {
    this.#scroll.focus({ preventScroll: true });
  }

  get rows() {
    return this.#rows;
  }

  setRows(rows: readonly T[]) {
    const previousPage = this.#page;
    const previousSelectionSize = this.#selected.size;
    const keys = new Set(rows.map(this.options.rowKey));
    this.#rows = rows;
    if (this.#sortScope === "all") this.#updateSortedRows();
    for (const key of this.#selected) {
      if (!keys.has(key)) this.#selected.delete(key);
    }
    this.#render();
    if (previousSelectionSize !== this.#selected.size) this.#notifySelection();
    if (previousPage !== this.#page) this.#notifyPage();
  }

  setStriped(enabled: boolean) {
    this.#body.toggleAttribute("data-striped", enabled);
  }

  setFixedColumns(enabled: boolean) {
    this.#view.toggleAttribute("data-fixed-columns", enabled);
  }

  setSortingEnabled(enabled: boolean) {
    if (!this.#sortCheck || this.#sortEnabled === enabled) return;
    this.#sortEnabled = enabled;
    this.#sortCheck.checked = enabled;
    this.#sortScopeSelect?.setDisabled(!enabled);
    const hadSort = this.#sort !== undefined;
    if (!enabled) {
      this.#sort = undefined;
      this.#sortedRows = undefined;
    }
    this.#updateSortHeaders();
    if (hadSort && !enabled) this.#render();
  }

  setPaginationMode(mode: PaginationMode) {
    if (this.options.pagination === false || this.#mode === mode) return;
    this.#clearPageSort();
    this.#mode = mode;
    this.#view.dataset.paginationMode = mode;
    this.goToPage(1);
  }

  goToPage(page: number) {
    if (page !== this.#page) this.#clearPageSort();
    this.#page = page;
    this.#scroll.scrollTop = 0;
    this.#lastScrollTop = 0;
    this.#render();
    this.#notifyPage();
  }

  #getPageCount() {
    return Math.max(1, Math.ceil(this.#rows.length / this.#pageSize));
  }

  #clearPageSort() {
    if (this.#sortScope !== "page" || !this.#sort) return;
    this.#sort = undefined;
    this.#sortedRows = undefined;
    this.#updateSortHeaders();
  }

  #applySort() {
    this.#updateSortHeaders();
    if (this.#sortScope === "all") {
      this.#updateSortedRows();
      this.goToPage(1);
    } else {
      this.#render();
    }
  }

  #updateSortedRows() {
    const sort = this.#sort;
    if (!sort) return;
    let records = this.#rows;
    if (this.#sortScope === "page" && this.options.pagination !== false) {
      const start = this.#mode === "scroll" ? 0 : this.#pageOffset;
      records = records.slice(start, this.#pageOffset + this.#pageSize);
    }
    this.#sortedRows = sortRecords(records, sort.value, sort.direction);
  }

  #updateSortHeaders() {
    for (const { column, cell, button } of this.#sortHeaders) {
      const direction = this.#sort?.column === column ? this.#sort.direction : undefined;
      if (direction) cell.setAttribute("aria-sort", direction);
      else cell.removeAttribute("aria-sort");
      const next = direction === "ascending" ? "降序" : "升序";
      button.disabled = !this.#sortEnabled;
      button.setAttribute(
        "aria-label",
        this.#sortEnabled ? `${column.label}，${next}排序` : column.label,
      );
    }
  }

  #loadNextPage() {
    if (this.#page >= this.#getPageCount()) return;
    this.#page++;
    if (this.#sortScope === "page" && this.#sort) {
      this.#render();
    } else {
      this.#renderRows(this.#getPageRows(), this.#pageOffset);
      this.#renderSelection();
      this.#renderPagination();
    }
    this.#notifyPage();
  }

  #getColumns(): DisplayColumn<T>[] {
    const columns = this.options.columns;
    const displayed: DisplayColumn<T>[] = [
      ...columns.filter((column) => column.fixed === "left"),
      ...columns.filter((column) => !column.fixed),
      ...columns.filter((column) => column.fixed === "right"),
    ];
    if (this.options.showRowNumber) {
      displayed.unshift({
        kind: "rowNumber",
        label: "序号",
        width: 64,
        fixed: "left",
        className: "qw-list-row-number",
        render: () => "",
      });
    }
    if (this.options.selection !== false && this.options.showCheckbox !== false) {
      displayed.unshift({
        kind: "checkbox",
        label: "选择",
        width: 48,
        fixed: "left",
        className: "qw-list-row-select",
        render: () => "",
      });
    }
    if (this.options.rowActions?.length) {
      const actions = this.options.rowActions;
      displayed.push({
        label: "操作",
        width: Math.max(104, actions.length * 46 + 12),
        fixed: "right",
        className: "qw-list-row-actions",
        render: (row) => {
          const content = document.createDocumentFragment();
          for (const action of actions) {
            const button = listButton(
              action.label,
              (trigger) => action.onClick(row, trigger),
              "qw-list-text-button",
            );
            button.setAttribute("aria-label", `${action.label} ${this.options.rowLabel(row)}`);
            content.append(button);
          }
          return content;
        },
      });
    }
    return displayed;
  }

  #columns: DisplayColumn<T>[] = [];

  #styleCell(cell: HTMLTableCellElement, column: ListColumn<T>, index: number) {
    if (column.className) cell.className = column.className;
    if (!column.fixed) return;
    cell.dataset.fixed = column.fixed;
    const left = column.fixed === "left";
    const otherColumns = left ? this.#columns.slice(0, index) : this.#columns.slice(index + 1);
    const offset = otherColumns.reduce((sum, other) => sum + other.width, 0);
    cell.style.setProperty("--fixed-offset", `${offset}px`);
    if (this.#columns[index + (left ? 1 : -1)]?.fixed !== column.fixed) {
      cell.dataset.fixedEdge = column.fixed;
    }
  }

  #renderHeader(table: HTMLTableElement, colgroup: HTMLElement, head: HTMLTableSectionElement) {
    this.#columns = this.#getColumns();
    const width = this.#columns.reduce((sum, column) => sum + column.width, 0);
    table.style.width = `max(100%, ${width}px)`;
    const header = head.insertRow();
    for (const [index, column] of this.#columns.entries()) {
      const { sortValue } = column;
      const col = document.createElement("col");
      col.style.width = `${column.width}px`;
      colgroup.append(col);
      const cell = document.createElement("th");
      cell.scope = "col";
      this.#styleCell(cell, column, index);
      if (column.kind === "checkbox") {
        this.#headerCheck = document.createElement("input");
        this.#headerCheck.type = "checkbox";
        this.#headerCheck.addEventListener("change", () => this.#toggleScope());
        cell.append(this.#headerCheck);
      } else if (sortValue && this.options.sorting !== false) {
        const button = listButton(
          "",
          () => {
            const ascending = this.#sort?.column === column && this.#sort.direction === "ascending";
            this.#sort = {
              column,
              value: sortValue,
              direction: ascending ? "descending" : "ascending",
            };
            this.#applySort();
          },
          "qw-list-sort-button",
        );
        const label = document.createElement("span");
        label.textContent = column.label;
        button.append(label);
        cell.append(button);
        this.#sortHeaders.push({ column, cell, button });
      } else {
        cell.textContent = column.label;
      }
      header.append(cell);
    }
  }

  get #pageOffset() {
    return (this.#page - 1) * this.#pageSize;
  }

  #getPageRows() {
    const rows = this.#sortedRows ?? this.#rows;
    if (this.options.pagination === false) return rows.slice();
    if (this.#sortedRows && this.#sortScope === "page" && this.#mode === "page") {
      return this.#sortedRows.slice();
    }
    return rows.slice(this.#pageOffset, this.#pageOffset + this.#pageSize);
  }

  #scopeRows() {
    if (this.#scope === "all") return this.#rows;
    if (this.#scope === "throughPage" && this.options.pagination !== false) {
      return this.#getLoadedRows();
    }
    return this.#getPageRows();
  }

  #getLoadedRows() {
    if (this.#sortedRows && this.#sortScope === "page" && this.#mode === "page") {
      return [...this.#rows.slice(0, this.#pageOffset), ...this.#sortedRows];
    }
    return (this.#sortedRows ?? this.#rows).slice(0, this.#page * this.#pageSize);
  }

  #getSelection(): ListSelection<T> {
    const selectedRows = this.#rows.filter((row) => this.#selected.has(this.options.rowKey(row)));
    return {
      scope: this.#scope,
      selectedRows,
      selectedKeys: selectedRows.map(this.options.rowKey),
    };
  }

  #context(): ListActionContext<T> {
    return {
      ...this.#getSelection(),
      page: this.#page,
      pageSize: this.#pageSize,
      total: this.#rows.length,
      mode: this.#mode,
      rows: this.#rows,
      pageRows: this.#getPageRows(),
    };
  }

  #toggleScope() {
    const keys = this.#scopeRows().map(this.options.rowKey);
    const allSelected = keys.every((key) => this.#selected.has(key));
    for (const key of keys) {
      if (allSelected) this.#selected.delete(key);
      else this.#selected.add(key);
    }
    this.#selectionChanged();
  }

  #selectionChanged() {
    this.#renderSelection();
    this.#notifySelection();
  }

  #notifySelection() {
    const selection = this.options.selection;
    if (selection) selection.onChange?.(this.#getSelection());
  }

  #renderSelection() {
    const count = this.#selected.size;
    this.#count.textContent = `已选 ${count} 条`;
    this.#count.toggleAttribute("data-active", count > 0);
    this.#clear.disabled = !count;
    for (const button of this.#selectionButtons) button.disabled = !count;
    for (const { row, check, key } of this.#selectableRows) {
      const selected = this.#selected.has(key);
      if (check) check.checked = selected;
      row.toggleAttribute("data-selected", selected);
    }
    if (this.#headerCheck) {
      const keys = this.#scopeRows().map(this.options.rowKey);
      const selectedCount = keys.filter((key) => this.#selected.has(key)).length;
      this.#headerCheck.checked = keys.length > 0 && selectedCount === keys.length;
      this.#headerCheck.indeterminate = selectedCount > 0 && selectedCount < keys.length;
      this.#headerCheck.disabled = !keys.length;
      this.#headerCheck.setAttribute("aria-label", `全选范围 · ${scopeLabels[this.#scope]}`);
    }
  }

  #render() {
    const pageCount = this.#getPageCount();
    const page = Number.isSafeInteger(this.#page) ? this.#page : 1;
    const nextPage = this.options.pagination === false ? 1 : Math.min(Math.max(1, page), pageCount);
    if (nextPage !== this.#page) this.#clearPageSort();
    this.#page = nextPage;
    if (this.#sortScope === "page" && this.#sort) this.#updateSortedRows();
    const scrollTop = this.#scroll.scrollTop;
    this.#body.replaceChildren();
    this.#hideTooltip();
    this.#selectableRows = [];
    const scrolling = this.#mode === "scroll";
    this.#renderRows(
      scrolling ? this.#getLoadedRows() : this.#getPageRows(),
      scrolling ? 0 : this.#pageOffset,
    );
    if (!this.#rows.length) {
      const cell = this.#body.insertRow().insertCell();
      cell.colSpan = this.#columns.length;
      cell.className = "qw-list-empty";
      cell.textContent = "暂无记录";
    }
    this.#scroll.scrollTop = scrollTop;
    this.#lastScrollTop = this.#scroll.scrollTop;
    this.#total.textContent = `共 ${this.#rows.length} 条记录`;
    this.#renderSelection();
    this.#renderPagination();
  }

  #renderRows(records: readonly T[], offset: number) {
    const { rowColor } = this.options;
    for (const [rowIndex, record] of records.entries()) {
      const row = this.#body.insertRow();
      const key = this.options.rowKey(record);
      if (rowColor) applyBooleanColor(row, "row", rowColor, record);
      let checkbox: HTMLInputElement | undefined;
      for (const [index, column] of this.#columns.entries()) {
        const cell = row.insertCell();
        this.#styleCell(cell, column, index);
        if (column.kind === "checkbox") {
          const check = document.createElement("input");
          check.type = "checkbox";
          check.setAttribute("aria-label", `选择 ${this.options.rowLabel(record)}`);
          check.addEventListener("change", () => {
            if (check.checked) this.#selected.add(key);
            else this.#selected.delete(key);
            this.#selectionChanged();
          });
          checkbox = check;
          cell.append(check);
        } else if (column.kind === "rowNumber") {
          cell.textContent = String(offset + rowIndex + 1);
        } else {
          if (column.color) applyBooleanColor(cell, "cell", column.color, record);
          const content = column.render(record);
          if (typeof content === "string") this.#renderText(cell, column, record, content);
          else cell.append(content);
        }
      }
      if (this.options.selection !== false) {
        this.#selectableRows.push({ row, check: checkbox, key });
      }
    }
  }

  #renderText(cell: HTMLTableCellElement, column: ListColumn<T>, record: T, value: string) {
    const characters = column.maxLength === undefined ? [] : Array.from(value);
    const truncated = column.maxLength !== undefined && characters.length > column.maxLength;
    const text = document.createElement("span");
    text.className = "qw-list-cell-text";
    text.textContent = truncated ? `${characters.slice(0, column.maxLength).join("")}...` : value;
    if (truncated) cell.setAttribute("aria-label", value);
    cell.append(text);
    cell.addEventListener("mouseenter", () => {
      if ((truncated || text.scrollWidth > text.clientWidth) && text.isConnected) {
        this.#showTooltip(cell, value);
      }
    });
    cell.addEventListener("mouseleave", () => {
      clearTimeout(this.#tooltipTimer);
      this.#tooltipTimer = setTimeout(() => this.#hideTooltip(), 150);
    });
    const onEdit = column.onEdit;
    if (!onEdit) return;

    cell.dataset.editable = "";
    cell.tabIndex = 0;
    const edit = () => {
      if (!text.isConnected) return;
      this.#hideTooltip();
      const input = document.createElement("input");
      input.className = "qw-list-cell-input";
      input.value = value;
      input.setAttribute("aria-label", `编辑${column.label}`);
      let finished = false;
      const finish = (save: boolean) => {
        if (finished) return;
        finished = true;
        const nextValue = input.value.trim();
        cell.replaceChildren(text);
        if (save && nextValue !== value) onEdit(record, nextValue);
      };
      input.addEventListener("keydown", (event) => {
        if (event.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
        event.preventDefault();
        event.stopPropagation();
        const rowIndex = (cell.parentElement as HTMLTableRowElement).sectionRowIndex;
        const columnIndex = cell.cellIndex;
        finish(event.key === "Enter");
        this.#body.rows[rowIndex]?.cells[columnIndex]?.focus({ preventScroll: true });
      });
      input.addEventListener("blur", () => finish(false));
      cell.replaceChildren(input);
      input.focus();
      input.select();
    };
    cell.addEventListener("dblclick", edit);
    cell.addEventListener("keydown", (event) => {
      if (event.target === cell && (event.key === "Enter" || event.key === "F2")) {
        event.preventDefault();
        edit();
      }
    });
  }

  #showTooltip(cell: HTMLTableCellElement, value: string) {
    clearTimeout(this.#tooltipTimer);
    const anchor = cell.getBoundingClientRect();
    const container = this.#scroll.getBoundingClientRect();
    const view = this.#view.getBoundingClientRect();
    const tooltip = this.#tooltip;
    const gap = 6;
    const headerBottom = this.#mode === "scroll" ? container.top + 40 : container.top;
    const top = Math.max(headerBottom, 0);
    const left = Math.max(container.left, 0) + gap;
    const right = Math.min(container.right, document.documentElement.clientWidth) - gap;
    tooltip.textContent = value;
    tooltip.style.maxWidth = `${Math.min(360, right - left)}px`;
    tooltip.style.maxHeight = "";
    tooltip.hidden = false;
    const above = anchor.top - tooltip.offsetHeight - gap;
    const y = above >= top ? above : anchor.bottom + gap;
    const x = Math.max(left, Math.min(anchor.left, right - tooltip.offsetWidth));
    tooltip.style.top = `${y - view.top - this.#view.clientTop}px`;
    tooltip.style.left = `${x - view.left - this.#view.clientLeft}px`;
    tooltip.style.maxHeight = `${Math.max(1, window.innerHeight - y - gap)}px`;
  }

  #hideTooltip() {
    clearTimeout(this.#tooltipTimer);
    this.#tooltip.hidden = true;
  }

  #notifyPage() {
    const pagination = this.options.pagination;
    if (pagination) {
      pagination.onChange?.({
        page: this.#page,
        pageSize: this.#pageSize,
        total: this.#rows.length,
        mode: this.#mode,
      });
    }
  }

  #renderPagination() {
    if (this.options.pagination === false) return;
    const scrolling = this.#mode === "scroll";
    this.#pages.hidden = scrolling;
    this.#scrollActions.hidden = !scrolling;
    if (scrolling) {
      this.#scroll.style.setProperty("--visible-rows", String(Math.max(1, this.#pageSize - 1)));
      const loaded = Math.min(this.#page * this.#pageSize, this.#rows.length);
      const complete = loaded === this.#rows.length;
      if (complete && document.activeElement === this.#loadMore) this.#scroll.focus();
      this.#loadMore.hidden = complete;
      this.#progress.textContent = complete
        ? "全部记录已加载"
        : `已加载 ${loaded} 条 · 向下滚动加载更多`;
    } else {
      this.#renderPages(this.#getPageCount());
    }
  }

  #renderPages(pageCount: number) {
    const start = Math.max(1, Math.min(this.#page - 2, pageCount - 4));
    const add = (label: string, accessibleLabel: string, page: number, disabled = false) => {
      const button = listButton(label, () => {
        if (page === this.#page) return;
        this.goToPage(page);
        this.#pages.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
      });
      button.disabled = disabled;
      button.setAttribute("aria-label", accessibleLabel);
      this.#pages.append(button);
      return button;
    };
    this.#pages.replaceChildren();
    add("‹", "上一页", this.#page - 1, this.#page === 1);
    for (let page = start; page <= Math.min(pageCount, start + 4); page++) {
      const button = add(String(page), `第 ${page} 页`, page);
      if (page === this.#page) button.setAttribute("aria-current", "page");
    }
    add("›", "下一页", this.#page + 1, this.#page === pageCount);
  }
}
