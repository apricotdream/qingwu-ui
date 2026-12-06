/** 青梧UI 农历与备忘日历：农历/节气/节日/休假、范围背景标记与确认保存的日期记事；纯 DOM+CSS */

import { normalizeHolidayData } from "./holiday-data";
import { getYearGanzhi } from "./lunar";
import type { DayMetaProvider, PanelProvider } from "./providers";
import { DetailPanelProvider, HolidayBadgeProvider, LunarDayMetaProvider } from "./providers";
import type {
  CalendarMarkedRange,
  CalendarMode,
  CalendarNoteChange,
  CalendarNotes,
  CalendarTasks,
  CalendarUiOptions,
  DetailPosition,
  HolidayConfig,
} from "./types";

type ViewMode = "day" | "month" | "year";

const PREFERS_REDUCED =
  typeof window !== "undefined"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"];

import { ICO_ARROW_LEFT, ICO_ARROW_RIGHT, ICO_CALENDAR } from "../../../../icon/icons";

const CALENDAR_ICON = ICO_CALENDAR;
const ARROW_LEFT = ICO_ARROW_LEFT;
const ARROW_RIGHT = ICO_ARROW_RIGHT;

function el(tag: string, cls?: string, html?: string): HTMLElement {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}

function toDate(input: Date | string | null | undefined): Date | null {
  if (!input) return null;
  if (input instanceof Date) return input;
  const d = new Date(input);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * 取调用方显式给出的时分秒；没写时间就返回 null（由调用处落回 00:00:00）。
 * 纯日期串（"2026-08-15"）会被 Date 按 UTC 解析，本地取时分秒会得到 08:00 这种时区假值，
 * 所以字符串一律从字面里找 HH:mm[:ss]，找不到就当没写时间。
 */
function parseExplicitTime(
  input: Date | string | null | undefined,
): { hour: number; minute: number; second: number } | null {
  if (!input) return null;
  if (input instanceof Date) {
    return { hour: input.getHours(), minute: input.getMinutes(), second: input.getSeconds() };
  }
  const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(input);
  if (!m) return null;
  return { hour: Number(m[1]), minute: Number(m[2]), second: Number(m[3] ?? 0) };
}

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export class Calendar {
  private root: HTMLElement;
  private readonly mode: CalendarMode;
  /** dateOnly：仅选日期，隐藏时分秒输入，onChange 回发 YYYY-MM-DD */
  private readonly dateOnly: boolean;
  private selected: Date | null;
  private viewDate: Date; // 当前视图的年月
  private minDate: Date | null;
  private maxDate: Date | null;
  private readonly placeholder: string;
  private readonly inputName: string | undefined;
  private readonly onChangeCb?: (date: string) => void;
  private readonly onOpenChangeCb?: (open: boolean) => void;
  private readonly markedRanges: CalendarMarkedRange[];
  private readonly enableNotes: boolean;
  private readonly onNotesChangeCb?: (changes: CalendarNoteChange[]) => void;
  private notes: CalendarNotes;
  private draftNotes: CalendarNotes;
  private readonly tasks?: CalendarTasks;
  /** 控制点击日期后右侧详情面板的显示 */
  private readonly showDetailPanel: boolean;
  /** 详情面板悬浮方式：inside 内覆盖浮层（不改面板宽）/ left 左展开 / right 右展开 */
  private readonly detailPosition: DetailPosition;
  /** 节假日配置 */
  private readonly holidays: HolidayConfig;
  private readonly animate: boolean;

  private readonly dayMetaProviders: DayMetaProvider[];
  private readonly panelProviders: PanelProvider[];

  private isOpen = false;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  private scrollListener: (() => void) | null = null;
  private scrollTargets: Array<Window | HTMLElement> = [];
  private readonly popoverMinWidth = 320;
  private readonly reposition = () => {
    if (this.isOpen) this.placePopover();
  };

  /* 提交制快照：open 时记录，取消/收起时回滚 */
  private snapshot: {
    selected: Date | null;
    time: { hour: number; minute: number; second: number };
    inputValue: string;
  } | null = null;

  private triggerWrap!: HTMLElement;
  private input!: HTMLInputElement;
  private iconBtn!: HTMLButtonElement;
  private overlay!: HTMLElement;
  private panel!: HTMLElement;
  private mainArea!: HTMLElement;
  private titleEl!: HTMLElement;
  private grid!: HTMLElement;
  private detailPanel!: HTMLElement;
  private detailContent!: HTMLElement;
  private todayBtn!: HTMLButtonElement;
  private confirmBtn!: HTMLButtonElement;

  private viewMode: ViewMode = "day";
  private timeRow!: HTMLElement;
  private hourInput!: HTMLInputElement;
  private minuteInput!: HTMLInputElement;
  private secondInput!: HTMLInputElement;
  private selectedTime = { hour: 0, minute: 0, second: 0 };

  private docKey: ((e: KeyboardEvent) => void) | null = null;
  private docClick: ((e: MouseEvent) => void) | null = null;

  constructor(root: HTMLElement, opts: CalendarUiOptions = {}) {
    this.root = root;
    this.mode = opts.mode ?? "modal";
    this.dateOnly = opts.dateOnly ?? false;
    this.selected = toDate(opts.selected) ?? new Date();
    this.viewDate = new Date(this.selected);
    this.viewDate.setDate(1);
    this.minDate = toDate(opts.min);
    this.maxDate = toDate(opts.max);
    this.placeholder = opts.placeholder ?? "选择日期";
    this.inputName = opts.inputName;
    this.onChangeCb = opts.onChange;
    this.onOpenChangeCb = opts.onOpenChange;
    this.markedRanges = (opts.markedRanges ?? []).map((range) => ({ ...range }));
    this.enableNotes = opts.enableNotes ?? false;
    this.notes = { ...opts.notes };
    this.draftNotes = { ...this.notes };
    this.onNotesChangeCb = opts.onNotesChange;
    if (opts.enableTasks) {
      this.tasks = Object.fromEntries(
        Object.entries(opts.tasks ?? {}).map(([date, tasks]) => [
          date,
          tasks
            .map((task) => ({ ...task }))
            .sort((a, b) => (a.time ?? "24:00").localeCompare(b.time ?? "24:00")),
        ]),
      );
    }
    this.showDetailPanel = opts.showDetailPanel ?? true;
    this.detailPosition = opts.detailPosition ?? "right";
    this.holidays = opts.holidays ?? {};
    const holidayData = normalizeHolidayData(opts.holidayData);
    this.animate = !PREFERS_REDUCED;

    /* 内置 provider 默认注册；用户 provider 追加在后（顺序即渲染顺序） */
    this.dayMetaProviders = [
      new LunarDayMetaProvider(holidayData),
      new HolidayBadgeProvider(this.holidays, holidayData),
      ...(opts.dayMetaProviders ?? []),
    ];
    this.panelProviders = [
      new DetailPanelProvider(holidayData, this.holidays),
      ...(opts.panelProviders ?? []),
    ];

    this.selectedTime = parseExplicitTime(opts.selected) ?? { hour: 0, minute: 0, second: 0 };
    this.selected = new Date(
      this.selected.getFullYear(),
      this.selected.getMonth(),
      this.selected.getDate(),
    );
    if (this.minDate) {
      this.minDate = new Date(
        this.minDate.getFullYear(),
        this.minDate.getMonth(),
        this.minDate.getDate(),
      );
    }
    if (this.maxDate) {
      this.maxDate = new Date(
        this.maxDate.getFullYear(),
        this.maxDate.getMonth(),
        this.maxDate.getDate(),
      );
    }

    this.build();
    this.bind();
    this.syncInput();
  }

  private build(): void {
    this.root.classList.add("qw-cal-root");
    this.triggerWrap = el("div", "qw-cal-trigger");

    this.input = el("input", "qw-cal-input") as HTMLInputElement;
    this.input.type = "text";
    this.input.placeholder = this.placeholder;
    this.input.setAttribute("aria-haspopup", "dialog");
    this.input.setAttribute("readonly", "");
    if (this.inputName) this.input.name = this.inputName;

    this.iconBtn = el("button", "qw-cal-icon-btn", CALENDAR_ICON) as HTMLButtonElement;
    this.iconBtn.type = "button";
    this.iconBtn.setAttribute("aria-label", "打开日历");

    this.triggerWrap.append(this.input, this.iconBtn);

    /* 遮罩+面板；popover 为锚定输入框的紧凑浮层，无全屏遮罩 */
    this.overlay = el(
      "div",
      this.mode === "popover" ? "qw-cal-overlay qw-cal-overlay--popover" : "qw-cal-overlay",
    );
    this.overlay.hidden = true;
    /* 详情悬浮方向 class（is-detail-inside/left/right） */
    this.overlay.classList.add(`is-detail-${this.detailPosition}`);
    this.overlay.classList.toggle("is-task-calendar", this.tasks !== undefined);
    this.overlay.classList.toggle(
      "is-memo-calendar",
      this.enableNotes || this.markedRanges.length > 0,
    );

    this.panel = el("div", "qw-cal-panel");
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-modal", "true");
    this.panel.setAttribute("aria-label", "选择日期");

    this.mainArea = el("div", "qw-cal-main");

    const header = el("div", "qw-cal-header");

    const prevBtn = el("button", "qw-cal-nav-btn qw-cal-prev", ARROW_LEFT) as HTMLButtonElement;
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "上个月");
    prevBtn.addEventListener("click", () => this.navigate(-1));

    const nextBtn = el("button", "qw-cal-nav-btn qw-cal-next", ARROW_RIGHT) as HTMLButtonElement;
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "下个月");
    nextBtn.addEventListener("click", () => this.navigate(1));

    this.titleEl = el("div", "qw-cal-title");

    this.todayBtn = el("button", "qw-cal-today-btn", "今天") as HTMLButtonElement;
    this.todayBtn.type = "button";
    this.todayBtn.addEventListener("click", () => this.goToday());

    header.append(prevBtn, this.titleEl, nextBtn, this.todayBtn);
    this.mainArea.append(header);

    const weekRow = el("div", "qw-cal-weekdays");
    for (const w of WEEKDAY_LABELS) {
      weekRow.append(el("span", "qw-cal-weekday", w));
    }
    this.mainArea.append(weekRow);

    this.grid = el("div", "qw-cal-grid");
    this.grid.setAttribute("role", "grid");
    this.grid.setAttribute("aria-label", "日期网格");
    this.mainArea.append(this.grid);

    this.timeRow = el("div", "qw-cal-time");
    this.hourInput = el("input", "qw-cal-time-input") as HTMLInputElement;
    this.hourInput.type = "number";
    this.hourInput.min = "0";
    this.hourInput.max = "23";
    this.hourInput.value = "00";
    this.hourInput.setAttribute("aria-label", "时");
    this.minuteInput = el("input", "qw-cal-time-input") as HTMLInputElement;
    this.minuteInput.type = "number";
    this.minuteInput.min = "0";
    this.minuteInput.max = "59";
    this.minuteInput.value = "00";
    this.minuteInput.setAttribute("aria-label", "分");
    this.secondInput = el("input", "qw-cal-time-input") as HTMLInputElement;
    this.secondInput.type = "number";
    this.secondInput.min = "0";
    this.secondInput.max = "59";
    this.secondInput.value = "00";
    this.secondInput.setAttribute("aria-label", "秒");

    const sep1 = el("span", "qw-cal-time-sep", ":");
    const sep2 = el("span", "qw-cal-time-sep", ":");
    const zeroBtn = el("button", "qw-cal-time-btn", "零时") as HTMLButtonElement;
    zeroBtn.type = "button";
    zeroBtn.addEventListener("click", () => {
      this.setTimeTo(0, 0, 0);
    });
    const endBtn = el("button", "qw-cal-time-btn", "日终") as HTMLButtonElement;
    endBtn.type = "button";
    endBtn.addEventListener("click", () => {
      this.setTimeTo(23, 59, 59);
    });
    this.timeRow.append(
      el("span", "qw-cal-time-label", "时间"),
      this.hourInput,
      sep1,
      this.minuteInput,
      sep2,
      this.secondInput,
      zeroBtn,
      endBtn,
    );
    /* dateOnly：隐藏时间行（元素保留，renderTime 仍安全引用） */
    this.timeRow.hidden = this.dateOnly;
    this.mainArea.append(this.timeRow);

    /* 底部操作栏（提交制：确认才回发 onChange） */
    const actions = el("div", "qw-cal-actions");
    const cancelBtn = el("button", "qw-cal-cancel-btn", "取消") as HTMLButtonElement;
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", () => this.cancel());
    this.confirmBtn = el("button", "qw-cal-confirm-btn", "确认") as HTMLButtonElement;
    this.confirmBtn.type = "button";
    this.confirmBtn.addEventListener("click", () => this.confirm());
    actions.append(cancelBtn, this.confirmBtn);
    this.mainArea.append(actions);

    this.detailPanel = el("div", "qw-cal-side");
    this.detailContent = el("div", "qw-cal-detail");

    const sideCloseBtn = el("button", "qw-cal-side-close", "×") as HTMLButtonElement;
    sideCloseBtn.type = "button";
    sideCloseBtn.setAttribute("aria-label", "关闭详情");
    sideCloseBtn.addEventListener("click", () => this.hideDetail());
    this.detailContent.append(sideCloseBtn);
    this.detailPanel.append(this.detailContent);

    this.panel.append(this.mainArea, this.detailPanel);
    this.overlay.append(this.panel);
    this.root.append(this.triggerWrap);
    /* 两种浮层都脱离宿主的 overflow/transform，始终以视口定位。 */
    document.body.appendChild(this.overlay);
  }

  private bind(): void {
    this.input.addEventListener("click", () => this.open());
    this.iconBtn.addEventListener("click", () => this.open());

    this.overlay.addEventListener("mousedown", (e) => {
      if (e.target === this.overlay) this.cancel();
    });

    const syncTime = () => {
      this.selectedTime.hour = Math.min(23, Math.max(0, parseInt(this.hourInput.value) || 0));
      this.selectedTime.minute = Math.min(59, Math.max(0, parseInt(this.minuteInput.value) || 0));
      this.selectedTime.second = Math.min(59, Math.max(0, parseInt(this.secondInput.value) || 0));
      this.hourInput.value = String(this.selectedTime.hour).padStart(2, "0");
      this.minuteInput.value = String(this.selectedTime.minute).padStart(2, "0");
      this.secondInput.value = String(this.selectedTime.second).padStart(2, "0");
      this.syncInput();
    };
    this.hourInput.addEventListener("change", syncTime);
    this.minuteInput.addEventListener("change", syncTime);
    this.secondInput.addEventListener("change", syncTime);

    /* 日格点击（年/月/日三视图） */
    this.grid.addEventListener("click", (e) => {
      const cell = (e.target as HTMLElement).closest<HTMLElement>(
        ".qw-cal-cell, .qw-cal-month-cell, .qw-cal-year-cell",
      );
      if (!cell) return;

      // 年视图：点击年份 → 日视图
      if (cell.classList.contains("qw-cal-year-cell")) {
        const y = Number(cell.dataset.year);
        if (!y) return;
        this.viewDate = new Date(y, 0, 1);
        this.viewMode = "day";
        this.render();
        this.hideDetail();
        return;
      }

      // 月视图：点击月份 → 日视图
      if (cell.classList.contains("qw-cal-month-cell")) {
        const m = Number(cell.dataset.month);
        if (!m) return;
        this.viewDate = new Date(this.viewDate.getFullYear(), m - 1, 1);
        this.viewMode = "day";
        this.render();
        this.hideDetail();
        return;
      }

      // 日视图：点击日期
      const iso = cell.dataset.date;
      if (!iso) return;
      const [y, m, d] = iso.split("-").map(Number);
      if (y === undefined || m === undefined || d === undefined) return;
      const date = new Date(y, m - 1, d);
      if (this.isDisabled(date)) return;
      const isCurrentMonth = date.getMonth() === this.viewDate.getMonth();
      if (isCurrentMonth) {
        this.selectDate(date, true);
      } else {
        this.viewDate = new Date(date.getFullYear(), date.getMonth(), 1);
        this.selectDate(date, true);
      }
    });

    this.docKey = (e) => {
      if (!this.isOpen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        this.cancel();
      }
      // 记事编辑时保留换行、左右移动光标和输入法的默认行为。
      if ((e.target as HTMLElement | null)?.tagName === "TEXTAREA") return;
      /* Enter=确认；焦点在按钮上时交给原生 click */
      if (e.key === "Enter" && (e.target as HTMLElement | null)?.tagName !== "BUTTON") {
        e.preventDefault();
        this.confirm();
      }
      if (e.key === "ArrowLeft" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        this.navigate(-1);
      }
      if (e.key === "ArrowRight" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        this.navigate(1);
      }
    };
    document.addEventListener("keydown", this.docKey, true);

    this.docClick = (e) => {
      if (!this.isOpen) return;
      const target = e.target as HTMLElement;
      /* popover 浮层挂在 body 上、不在 root 内，需一并排除，否则点面板内任意处会误收起 */
      if (!this.root.contains(target) && !this.overlay.contains(target)) {
        this.cancel();
      }
    };
    document.addEventListener("mousedown", this.docClick);
  }

  /** 打开日历面板 */
  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.draftNotes = { ...this.notes };

    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }

    this.viewDate = new Date(this.selected ?? new Date());
    this.viewDate.setDate(1);
    this.viewMode = "day";

    this.selectedTime = {
      hour: this.selected?.getHours() ?? 0,
      minute: this.selected?.getMinutes() ?? 0,
      second: this.selected?.getSeconds() ?? 0,
    };

    /* 提交制快照：取消/Esc/点外部/滚动收起时回滚 */
    this.snapshot = {
      selected: this.selected ? new Date(this.selected) : null,
      time: { ...this.selectedTime },
      inputValue: this.input.value,
    };

    this.overlay.hidden = false;

    if (this.mode === "popover") {
      /* popover：不锁 body 滚动、不设 transform-origin（CSS 负责位移动画） */
      this.bindPopoverScroll();
    } else {
      document.body.style.overflow = "hidden";
      /* 锚定动画：transform-origin 指向输入框位置 */
      const ir = this.input.getBoundingClientRect();
      const pr = this.panel.getBoundingClientRect();
      if (pr.width > 0 && pr.height > 0) {
        const ox = ((ir.left + ir.width / 2 - pr.left) / pr.width) * 100;
        const oy = ((ir.top + ir.height / 2 - pr.top) / pr.height) * 100;
        this.panel.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
      }
    }

    if (this.animate) {
      requestAnimationFrame(() => {
        this.overlay.classList.add("is-open");
        this.panel.classList.add("is-open");
      });
    } else {
      this.overlay.classList.add("is-open");
      this.panel.classList.add("is-open");
    }

    this.render();
    /* 打开时渲染选中日期详情（popover 需先激活再量宽） */
    if (this.showDetailPanel && this.selected) {
      this.showDetail(this.selected);
    } else {
      this.hideDetail();
    }
    /* popover：render 后测量尺寸做上下锚定 */
    if (this.mode === "popover") this.placePopover();
    /* 焦点移入今天按钮（不可用时聚焦面板） */
    this.panel.tabIndex = -1;
    const focusTarget = this.todayBtn.classList.contains("is-hidden") ? this.panel : this.todayBtn;
    focusTarget.focus();
    this.onOpenChangeCb?.(true);
  }

  /** 关闭日历面板 */
  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;

    this.overlay.classList.remove("is-open");
    this.panel.classList.remove("is-open");
    if (this.mode === "modal") document.body.style.overflow = "";
    if (this.mode === "popover") this.unbindPopoverScroll();

    const finish = () => {
      this.overlay.hidden = true;
      this.closeTimer = null;
      /* 动画结束后归还焦点到输入框 */
      this.input.focus();
    };
    if (this.animate) {
      this.closeTimer = setTimeout(finish, 220);
    } else {
      finish();
    }
    this.onOpenChangeCb?.(false);
  }

  /** 确认选中：提交面板内状态（日期+时间），回发 onChange 后收起 */
  private confirm(): void {
    if (!this.isOpen) return;
    if (this.selected) {
      this.selected = new Date(
        this.selected.getFullYear(),
        this.selected.getMonth(),
        this.selected.getDate(),
        this.selectedTime.hour,
        this.selectedTime.minute,
        this.selectedTime.second,
      );
    }
    this.syncInput();
    const noteChanges: CalendarNoteChange[] = [];
    if (this.enableNotes) {
      const dates = new Set([...Object.keys(this.notes), ...Object.keys(this.draftNotes)]);
      for (const date of dates) {
        const content = this.draftNotes[date] ?? "";
        if (content !== (this.notes[date] ?? "")) noteChanges.push({ date, content });
      }
      this.notes = { ...this.draftNotes };
    }
    this.snapshot = null;
    this.onChangeCb?.(this.getSelectedDate());
    if (noteChanges.length) this.onNotesChangeCb?.(noteChanges);
    this.close();
  }

  /** 取消：回滚到打开前的已确认状态（不回发 onChange），再收起 */
  private cancel(): void {
    if (!this.isOpen) return;
    this.draftNotes = { ...this.notes };
    if (this.snapshot) {
      this.selected = this.snapshot.selected ? new Date(this.snapshot.selected) : null;
      this.selectedTime = { ...this.snapshot.time };
      /* 输入框按快照恢复（宿主可能用空值表"未设置"，不能经 syncInput 覆写） */
      this.input.value = this.snapshot.inputValue;
      this.snapshot = null;
    }
    this.close();
  }

  /** 获取当前选中日期；dateOnly 回 `YYYY-MM-DD`，否则含时分秒 */
  getSelectedDate(): string {
    const d = this.selected;
    if (!d) return "";
    if (this.dateOnly) return formatDate(d);
    /* 时分秒一律取自 selectedTime：this.selected 只承载日期
       （构造函数会把它的时间归零到当天 0 点），从 selected 读时分秒会永远得到 00:00:00 */
    const { hour, minute, second } = this.selectedTime;
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${formatDate(d)} ${pad(hour)}:${pad(minute)}:${pad(second)}`;
  }

  /** 获取已确认的记事副本，不包含尚未确认的草稿。 */
  getNotes(): CalendarNotes {
    return { ...this.notes };
  }

  /** 设置选中日期；空字符串、null 或 undefined 清空选中值 */
  setSelectedDate(date: Date | string | null | undefined): void {
    const d = toDate(date);
    if (!d && date != null && date !== "") return;
    this.selected = d ? new Date(d) : null;
    if (d) {
      this.viewDate = new Date(d);
      this.viewDate.setDate(1);
    }
    this.selectedTime = parseExplicitTime(date) ?? { hour: 0, minute: 0, second: 0 };
    this.syncInput();
    if (this.isOpen) {
      // 外部赋值成为新的回滚基准，取消时不能恢复 setter 之前的旧值。
      this.snapshot = {
        selected: this.selected ? new Date(this.selected) : null,
        time: { ...this.selectedTime },
        inputValue: this.input.value,
      };
      this.render();
      if (this.showDetailPanel && this.selected) this.showDetail(this.selected);
      else this.hideDetail();
    }
  }

  /** 销毁 */
  destroy(): void {
    if (this.closeTimer !== null) clearTimeout(this.closeTimer);
    if (this.docKey) document.removeEventListener("keydown", this.docKey, true);
    if (this.docClick) document.removeEventListener("mousedown", this.docClick);
    this.unbindPopoverScroll();
    for (const p of this.dayMetaProviders) p.destroy?.();
    for (const p of this.panelProviders) p.destroy?.();
    this.root.textContent = "";
    /* popover 浮层挂在 body 上，需独立移除 */
    this.overlay.remove();
  }

  /** popover 锚定：宽=触发区+详情栏，左缘对齐；放不下向上翻，仍放不下钳制高度内滚 */
  private placePopover(): void {
    const ir = this.input.getBoundingClientRect();
    const viewport = window.visualViewport;
    const vh = viewport?.height ?? window.innerHeight;
    const vw = viewport?.width ?? window.innerWidth;
    const viewportTop = viewport?.offsetTop ?? 0;
    const viewportLeft = viewport?.offsetLeft ?? 0;
    const gap = 8;
    const availableWidth = Math.max(0, vw - gap * 2);
    const base = Math.min(Math.max(ir.width, this.popoverMinWidth), availableWidth);
    const sideActive = this.showDetailPanel && this.detailPanel.classList.contains("is-active");
    /* inside 详情为面板内覆盖，不参与宽度；left/right 详情参与面板宽度 */
    /* 测宽前临时取消 width 过渡（过渡中间值会测不准） */
    const prevSideTrans = this.detailPanel.style.transition;
    this.detailPanel.style.transition = "none";
    this.overlay.classList.remove("is-detail-compact");
    let sideW = sideActive && this.detailPosition !== "inside" ? this.detailPanel.offsetWidth : 0;
    // 横向放不下详情时，改为面板内覆盖；关闭详情即可回到日期网格。
    const compact = base + sideW > availableWidth;
    this.overlay.classList.toggle("is-detail-compact", compact);
    if (compact) sideW = 0;
    this.detailPanel.style.transition = prevSideTrans;

    /* 日期网格和可见详情的总宽度，已限制在视口内。 */
    const panelW = base + sideW;
    this.overlay.style.width = `${panelW}px`;

    /* left：向左展开（网格锚点保持输入框处）；right/inside：左缘对齐输入框 */
    const leftShift = sideActive && this.detailPosition === "left" ? sideW : 0;
    const left = Math.max(
      viewportLeft + gap,
      Math.min(ir.left - leftShift, viewportLeft + vw - panelW - gap),
    );
    this.overlay.style.left = `${left}px`;

    /* 复位钳制后测量自然高度 */
    this.panel.style.maxHeight = "";
    const natural = this.panel.offsetHeight;
    const availableHeight = Math.max(0, vh - gap * 2);
    const spaceBelow = Math.max(
      0,
      Math.min(availableHeight, viewportTop + vh - ir.bottom - gap * 2),
    );
    const spaceAbove = Math.max(0, Math.min(availableHeight, ir.top - viewportTop - gap * 2));

    let flip = false;
    if (vh > 0 && natural > spaceBelow) {
      flip = spaceAbove > spaceBelow; /* 翻向空间更大的一侧 */
      const avail = flip ? spaceAbove : spaceBelow;
      /* 选中侧仍放不下 → 钳制高度，面板内部滚动 */
      if (avail > 0 && natural > avail) this.panel.style.maxHeight = `${avail}px`;
    }

    const h = this.panel.offsetHeight;
    this.overlay.classList.toggle("is-flip", flip);
    const top = flip ? ir.top - h - gap : ir.bottom + gap;
    this.overlay.style.top = `${Math.max(viewportTop + gap, Math.min(top, viewportTop + vh - h - gap))}px`;
  }

  /** popover 滚动即收起：监听 window 与输入框所有可滚动祖先的 scroll */
  private bindPopoverScroll(): void {
    const scrollables: Array<Window | HTMLElement> = [window];
    let node = this.root.parentElement;
    while (node) {
      if (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth) {
        scrollables.push(node);
      }
      node = node.parentElement;
    }
    /* 滚动即被动收起（等同取消，未确认的选择不回发） */
    const onScroll = () => this.cancel();
    for (const s of scrollables) {
      s.addEventListener("scroll", onScroll, { passive: true });
    }
    this.scrollTargets = scrollables;
    this.scrollListener = onScroll;
    window.addEventListener("resize", this.reposition);
    window.visualViewport?.addEventListener("resize", this.reposition);
  }

  private unbindPopoverScroll(): void {
    if (!this.scrollListener) return;
    for (const s of this.scrollTargets) {
      s.removeEventListener("scroll", this.scrollListener);
    }
    this.scrollTargets = [];
    this.scrollListener = null;
    window.removeEventListener("resize", this.reposition);
    window.visualViewport?.removeEventListener("resize", this.reposition);
  }

  private render(): void {
    this.renderTitle();
    this.renderTime();

    const weekEl = this.mainArea.querySelector<HTMLElement>(".qw-cal-weekdays");
    this.grid.classList.remove("is-year-grid", "is-month-grid");
    if (this.viewMode === "year") {
      if (weekEl) weekEl.style.display = "none";
      this.grid.classList.add("is-year-grid");
      this.renderYearGrid();
    } else if (this.viewMode === "month") {
      if (weekEl) weekEl.style.display = "none";
      this.grid.classList.add("is-month-grid");
      this.renderMonthGrid();
    } else {
      if (weekEl) weekEl.style.display = "";
      this.renderDayGrid();
    }
  }

  private renderTitle(): void {
    const y = this.viewDate.getFullYear();
    const m = this.viewDate.getMonth() + 1;
    this.titleEl.textContent = "";

    const yearBtn = el("button", "qw-cal-title-year", `${y}年`) as HTMLButtonElement;
    yearBtn.type = "button";
    yearBtn.addEventListener("click", () => {
      this.viewMode = "year";
      this.render();
      this.hideDetail();
    });

    if (this.viewMode === "year") {
      // 年视图：只显示年份
      this.titleEl.append(yearBtn);
    } else if (this.viewMode === "month") {
      // 月视图：显示年份（可点击回日视图）
      yearBtn.addEventListener("click", () => {
        this.viewMode = "day";
        this.render();
        this.hideDetail();
      });
      this.titleEl.append(yearBtn);
    } else {
      // 日视图：显示年 + 月
      const monthBtn = el("button", "qw-cal-title-month", `${m}月`) as HTMLButtonElement;
      monthBtn.type = "button";
      monthBtn.addEventListener("click", () => {
        this.viewMode = "month";
        this.render();
        this.hideDetail();
      });
      this.titleEl.append(yearBtn, monthBtn);

      const gz = getYearGanzhi(y);
      const suffix = el("span", "qw-cal-title-sub", `（${gz.stem}${gz.branch}${gz.zodiac}年）`);
      this.titleEl.append(suffix);
    }

    // today 按钮状态
    const now = new Date();
    this.todayBtn.classList.toggle(
      "is-hidden",
      now.getFullYear() === y && now.getMonth() + 1 === m,
    );
  }

  private renderTime(): void {
    this.hourInput.value = String(this.selectedTime.hour).padStart(2, "0");
    this.minuteInput.value = String(this.selectedTime.minute).padStart(2, "0");
    this.secondInput.value = String(this.selectedTime.second).padStart(2, "0");
  }

  /** 年视图：显示12个年份供选择 */
  private renderYearGrid(): void {
    this.grid.textContent = "";
    const curYear = this.viewDate.getFullYear();
    const startYear = Math.floor(curYear / 12) * 12;
    const now = new Date();
    const selY = this.selected?.getFullYear();
    const frag = document.createDocumentFragment();

    for (let i = 0; i < 12; i++) {
      const y = startYear + i;
      const cell = el("button", "qw-cal-year-cell") as HTMLButtonElement;
      cell.type = "button";
      cell.dataset.year = String(y);
      cell.textContent = `${y}年`;
      if (y === now.getFullYear()) cell.classList.add("is-current");
      if (y === selY) cell.classList.add("is-selected");
      frag.append(cell);
    }
    this.grid.append(frag);
  }

  /** 月视图：显示12个月份供选择 */
  private renderMonthGrid(): void {
    this.grid.textContent = "";
    const y = this.viewDate.getFullYear();
    const now = new Date();
    const selY = this.selected?.getFullYear();
    const selM = this.selected ? this.selected.getMonth() + 1 : null;
    const frag = document.createDocumentFragment();

    for (let m = 1; m <= 12; m++) {
      const cell = el("button", "qw-cal-month-cell") as HTMLButtonElement;
      cell.type = "button";
      cell.dataset.month = String(m);
      cell.textContent = `${m}月`;
      if (y === now.getFullYear() && m === now.getMonth() + 1) cell.classList.add("is-current");
      if (y === selY && m === selM) cell.classList.add("is-selected");
      frag.append(cell);
    }
    this.grid.append(frag);
  }

  private renderDayGrid(): void {
    this.grid.textContent = "";

    const y = this.viewDate.getFullYear();
    const m = this.viewDate.getMonth();
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const selIso = this.selected ? formatDate(this.selected) : "";

    // 当月第一天（getDay：0=周日 → 映射为周一=0）
    const firstDay = new Date(y, m, 1).getDay();
    const startPad = firstDay === 0 ? 6 : firstDay - 1;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    // 上月天数（补齐前一月格子）
    const prevMonthDays = new Date(y, m, 0).getDate();
    // 总格数（补齐到 6 行）
    const totalCells = Math.ceil((startPad + daysInMonth) / 7) * 7;

    const frag = document.createDocumentFragment();

    for (let i = 0; i < totalCells; i++) {
      const cellDay = i - startPad + 1;
      let date: Date;
      let iso: string;
      let isCurrentMonth: boolean;

      if (cellDay < 1) {
        const prevM = m === 0 ? 11 : m - 1;
        const prevY = m === 0 ? y - 1 : y;
        date = new Date(prevY, prevM, prevMonthDays + cellDay);
        iso = formatDate(date);
        isCurrentMonth = false;
      } else if (cellDay > daysInMonth) {
        const nextM = m === 11 ? 0 : m + 1;
        const nextY = m === 11 ? y + 1 : y;
        date = new Date(nextY, nextM, cellDay - daysInMonth);
        iso = formatDate(date);
        isCurrentMonth = false;
      } else {
        date = new Date(y, m, cellDay);
        iso = formatDate(date);
        isCurrentMonth = true;
      }

      const isToday = iso === todayIso;
      const isSelected = isCurrentMonth && iso === selIso;
      const isWeekend = date.getDay() === 0 || date.getDay() === 6;

      const cell = el("div", "qw-cal-cell") as HTMLElement;
      cell.dataset.date = iso;
      cell.setAttribute("role", "gridcell");
      cell.toggleAttribute("data-today", isToday);
      cell.toggleAttribute("data-selected", isSelected);

      if (!isCurrentMonth) cell.classList.add("is-other-month");
      if (isToday) cell.classList.add("is-today");
      if (isSelected) cell.classList.add("is-selected");
      if (isWeekend) cell.classList.add("is-weekend");
      if (this.markedRanges.some((range) => iso >= range.start && iso <= range.end)) {
        cell.classList.add("is-marked-range");
      }
      if (this.isDisabled(date)) cell.classList.add("is-disabled");

      const dayNum = el("span", "qw-cal-cell-num", String(date.getDate()));
      cell.append(dayNum);

      // 合并 DayMetaProvider：sub/badge 取最后一个非空（用户 provider 可覆盖内置），cellClass 全合并
      let sub = "";
      let subClass = "qw-cal-cell-sub";
      let badge = "";
      const cellClasses: string[] = [];

      for (const p of this.dayMetaProviders) {
        const meta = p.getDayMeta(date);
        if (!meta) continue;
        if (meta.sub) {
          sub = meta.sub;
          subClass = `qw-cal-cell-sub${meta.subClass ? ` ${meta.subClass}` : ""}`;
        }
        if (meta.badge) badge = meta.badge;
        if (meta.cellClass) cellClasses.push(...meta.cellClass.split(/\s+/));
      }

      if (sub) {
        const label = el("span", subClass);
        label.textContent = sub;
        cell.append(label);
      }
      for (const c of cellClasses) if (c) cell.classList.add(c);
      if (badge) {
        const label = el("span", "qw-cal-cell-badge");
        label.textContent = badge;
        cell.append(label);
      }
      if (this.enableNotes && this.draftNotes[iso]) {
        const dot = el("span", "qw-cal-note-dot");
        dot.setAttribute("aria-hidden", "true");
        cell.append(dot);
      }
      const previews = isCurrentMonth ? this.tasks?.[iso]?.slice(0, 3) : undefined;
      if (previews?.length) {
        const list = el("span", "qw-cal-cell-tasks");
        for (const { title } of previews) {
          const item = el("span", "qw-cal-task-preview");
          item.textContent = title;
          list.append(item);
        }
        cell.append(list);
      }
      this.updateDayLabel(cell, iso);

      frag.append(cell);
    }

    this.grid.append(frag);
  }

  private updateDayLabel(cell: HTMLElement, iso: string): void {
    const labels = [iso];
    if (this.enableNotes && this.draftNotes[iso]) labels.push("有记事");
    if (this.tasks) {
      for (const preview of cell.querySelectorAll(".qw-cal-task-preview")) {
        labels.push(preview.textContent ?? "");
      }
    }
    cell.setAttribute("aria-label", labels.join("，"));
  }

  private selectDate(date: Date, rerender: boolean): void {
    this.selected = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      this.selectedTime.hour,
      this.selectedTime.minute,
      this.selectedTime.second,
    );

    if (rerender) {
      const cell = this.grid.querySelector<HTMLElement>(`[data-date="${formatDate(date)}"]`);
      if (this.viewMode === "day" && cell && !cell.classList.contains("is-other-month")) {
        // 同月切换只更新选中态，避免重复计算整月农历及节假日。
        for (const previous of this.grid.querySelectorAll("[data-selected]")) {
          previous.classList.remove("is-selected");
          previous.removeAttribute("data-selected");
        }
        cell.classList.add("is-selected");
        cell.setAttribute("data-selected", "");
        this.renderTime();
      } else {
        this.render();
      }
    }

    this.syncInput();
    if (this.showDetailPanel) this.showDetail(date);
    /* 详情激活改变面板宽度，popover 重新锚定 */
    if (this.mode === "popover") this.placePopover();
    /* 提交制：点日期只更新面板，确认才回发 onChange */
  }

  private showDetail(date: Date): void {
    /* 清空重建：× 按钮 + PanelProvider 内容块 */
    this.detailContent.textContent = "";
    const sideCloseBtn = el("button", "qw-cal-side-close", "×") as HTMLButtonElement;
    sideCloseBtn.type = "button";
    sideCloseBtn.setAttribute("aria-label", "关闭详情");
    sideCloseBtn.addEventListener("click", () => this.hideDetail());
    this.detailContent.append(sideCloseBtn);

    // 在内置日期概览后插入任务和记事，原有节日、节气和黄历内容继续保留。
    const taskSection = this.tasks ? this.createTaskList(date) : null;
    const noteSection = this.enableNotes ? this.createNoteEditor(date) : null;

    for (const p of this.panelProviders) {
      const out = p.render(date);
      if (out == null) continue;
      if (typeof out === "string") {
        /* provider 为开发者可信代码，字符串按 HTML 解析 */
        this.detailContent.insertAdjacentHTML("beforeend", out);
      } else {
        this.detailContent.append(out);
      }
      if (p.id === "detail" && (taskSection || noteSection)) {
        const firstSection = this.detailContent.querySelector(".qw-detail-section");
        const sections = [taskSection, noteSection].filter((section) => section !== null);
        if (firstSection) firstSection.before(...sections);
        else this.detailContent.append(...sections);
      }
    }

    this.detailPanel.classList.add("is-active");
  }

  private createTaskList(date: Date): HTMLElement {
    const tasks = this.tasks?.[formatDate(date)] ?? [];
    const section = el("section", "qw-detail-section qw-cal-tasks");
    const heading = el("div", "qw-cal-task-heading");
    heading.append(
      el("h3", "qw-detail-label", "当日任务"),
      el("span", undefined, `${tasks.length} 项`),
    );
    section.append(heading);

    if (!tasks.length) {
      section.append(el("p", "qw-detail-text", "当天暂无任务"));
      return section;
    }

    const list = el("ol", "qw-cal-task-list");
    for (const { title, time } of tasks) {
      const item = el("li", "qw-cal-task-item");
      const label = el("span");
      label.textContent = title;
      item.append(label);
      if (time) {
        const timeLabel = el("time") as HTMLTimeElement;
        timeLabel.dateTime = time;
        timeLabel.textContent = time;
        item.append(timeLabel);
      }
      list.append(item);
    }
    section.append(list);
    return section;
  }

  private createNoteEditor(date: Date): HTMLElement {
    const iso = formatDate(date);
    const section = el("div", "qw-cal-note");
    const heading = el("div", "qw-cal-note-heading");
    const label = el("label", "qw-cal-note-field");
    const status = el("span", "qw-cal-note-status");
    const textarea = el("textarea", "qw-cal-note-input") as HTMLTextAreaElement;
    textarea.rows = 4;
    textarea.maxLength = 500;
    textarea.placeholder = "写下这一天要记住的事…";
    textarea.setAttribute("aria-label", "当日记事");
    textarea.value = this.draftNotes[iso] ?? "";
    label.append(heading, textarea);
    const hint = el("div", "qw-cal-note-hint", "点击「确认」保存，取消则放弃本次修改");
    const updateStatus = () => {
      status.textContent =
        (this.draftNotes[iso] ?? "") !== (this.notes[iso] ?? "")
          ? "未保存"
          : this.notes[iso]
            ? "已保存"
            : "暂无记事";
    };
    updateStatus();
    textarea.addEventListener("input", () => {
      if (textarea.value) this.draftNotes[iso] = textarea.value;
      else delete this.draftNotes[iso];
      updateStatus();
      // 输入只更新当前日的圆点，保留整月 DOM、光标和输入法状态。
      const cell = this.grid.querySelector<HTMLElement>(`[data-date="${iso}"]`);
      if (cell) {
        const dot = cell.querySelector(".qw-cal-note-dot");
        if (textarea.value && !dot) {
          const marker = el("span", "qw-cal-note-dot");
          marker.setAttribute("aria-hidden", "true");
          cell.append(marker);
        } else if (!textarea.value) dot?.remove();
        this.updateDayLabel(cell, iso);
      }
    });
    heading.append(el("span", "qw-detail-label", "当日记事"), status);
    section.append(label, hint);
    return section;
  }

  private hideDetail(): void {
    this.detailPanel.classList.remove("is-active");
    /* 详情收起面板变窄，popover 重新锚定 */
    if (this.mode === "popover") this.placePopover();
  }

  private syncInput(): void {
    this.input.value = this.getSelectedDate();
  }

  private navigate(delta: number): void {
    if (this.viewMode === "year") {
      // 年视图按12年翻页
      this.viewDate.setFullYear(this.viewDate.getFullYear() + delta * 12);
    } else if (this.viewMode === "month") {
      // 月视图按年翻页
      this.viewDate.setFullYear(this.viewDate.getFullYear() + delta);
    } else {
      // 日视图按月翻页
      this.viewDate.setMonth(this.viewDate.getMonth() + delta);
    }
    this.render();
  }

  private setTimeTo(hour: number, minute: number, second: number): void {
    this.selectedTime = { hour, minute, second };
    this.renderTime();
    this.syncInput();
  }

  private goToday(): void {
    const today = new Date();
    this.selectedTime = {
      hour: today.getHours(),
      minute: today.getMinutes(),
      second: today.getSeconds(),
    };
    this.viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
    this.selectDate(today, true);
  }

  private isDisabled(date: Date): boolean {
    if (this.minDate && date < this.minDate) return true;
    if (this.maxDate && date > this.maxDate) return true;
    return false;
  }
}
