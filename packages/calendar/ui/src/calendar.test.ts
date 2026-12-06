import { afterEach, describe, expect, it, vi } from "vitest";
import { Calendar } from "./calendar";
import type { DayMetaProvider, PanelProvider } from "./providers";

function mount(): HTMLElement {
  const root = document.createElement("div");
  document.body.append(root);
  return root;
}

afterEach(() => {
  document.body.textContent = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("日期说明和角标只显示文字，不解析外部数据中的 HTML", () => {
  const text = '<img src=x onerror="window.securityTest=1">';
  const cal = new Calendar(mount(), {
    selected: "2026-08-15",
    dayMetaProviders: [{ id: "untrusted", getDayMeta: () => ({ sub: text, badge: text }) }],
  });
  cal.open();
  expect(document.querySelector(".qw-cal-cell-sub")?.textContent).toBe(text);
  expect(document.querySelector(".qw-cal-grid img")).toBeNull();
  cal.destroy();
});

it.each([undefined, true])("日期任务开关为 %s 时控制月历和详情的任务显示", (enableTasks) => {
  const cal = new Calendar(mount(), {
    selected: new Date(2026, 11, 10),
    enableTasks,
    tasks: {
      "2026-12-10": [
        { title: "无时间" },
        { time: "14:00", title: "下午" },
        { time: "08:00", title: "早上" },
        { time: "12:00", title: "中午" },
        { time: "17:00", title: "<b>晚间</b>" },
      ],
    },
  });
  cal.open();
  const grid = document.querySelector(".qw-cal-grid")!;
  const previews = Array.from(
    grid.querySelectorAll(".qw-cal-task-preview"),
    (node) => node.textContent,
  );
  const items = Array.from(
    document.querySelectorAll(".qw-cal-task-item > span"),
    (node) => node.textContent,
  );
  expect(previews).toEqual(enableTasks ? ["早上", "中午", "下午"] : []);
  expect(items).toEqual(enableTasks ? ["早上", "中午", "下午", "<b>晚间</b>", "无时间"] : []);
  expect(document.querySelector(".qw-cal-task-item b")).toBeNull();
  cal.destroy();
});

describe("Calendar · 预设时分秒", () => {
  it("构造时带时分秒的 selected，输入框与 getSelectedDate 都保留时间", () => {
    const cal = new Calendar(mount(), { selected: "2026-08-15 12:34:56" });
    expect(cal.getSelectedDate()).toBe("2026-08-15 12:34:56");
    expect(document.querySelector<HTMLInputElement>(".qw-cal-input")!.value).toBe(
      "2026-08-15 12:34:56",
    );
    cal.destroy();
  });
});

describe("Calendar · 空值 setter", () => {
  it.each(["", null, undefined])("赋值 %s 后清空输入、选中值和各视图高亮", (value) => {
    const onChange = vi.fn();
    const cal = new Calendar(mount(), { selected: "2026-08-15 12:34:56", onChange });
    cal.setSelectedDate(value);
    expect(cal.getSelectedDate()).toBe("");
    expect(document.querySelector<HTMLInputElement>(".qw-cal-input")!.value).toBe("");

    cal.open();
    expect(document.querySelector("[data-selected], .is-selected")).toBeNull();
    expect(document.querySelector(".qw-cal-side.is-active")).toBeNull();
    expect(document.querySelector<HTMLInputElement>('[aria-label="时"]')!.value).toBe("00");
    document.querySelector<HTMLButtonElement>(".qw-cal-title-month")!.click();
    expect(document.querySelector(".is-selected")).toBeNull();
    document.querySelector<HTMLButtonElement>(".qw-cal-title-year")!.click();
    expect(document.querySelector(".is-selected")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    cal.destroy();
  });

  it.each([false, true])("面板打开时清空后，取消不会恢复旧值（dateOnly=%s）", (dateOnly) => {
    const cal = new Calendar(mount(), { selected: "2026-08-15 12:34:56", dateOnly });
    cal.open();
    cal.setSelectedDate("");
    expect(document.querySelector("[data-selected], .is-selected")).toBeNull();
    expect(document.querySelector(".qw-cal-side.is-active")).toBeNull();
    document.querySelector<HTMLButtonElement>(".qw-cal-cancel-btn")!.click();
    expect(cal.getSelectedDate()).toBe("");
    expect(document.querySelector<HTMLInputElement>(".qw-cal-input")!.value).toBe("");
    cal.open();
    expect(document.querySelector("[data-selected], .is-selected")).toBeNull();
    cal.destroy();
  });

  it("空值确认保持为空并回发空字符串", () => {
    const onChange = vi.fn();
    const cal = new Calendar(mount(), { selected: "2026-08-15", onChange });
    cal.setSelectedDate(null);
    cal.open();
    document.querySelector<HTMLButtonElement>(".qw-cal-confirm-btn")!.click();
    expect(cal.getSelectedDate()).toBe("");
    expect(onChange).toHaveBeenCalledExactlyOnceWith("");
    cal.destroy();
  });

  it.each([false, true])(
    "清空后可重新选择，取消恢复空值，确认提交新值（dateOnly=%s）",
    (dateOnly) => {
      const onChange = vi.fn();
      const cal = new Calendar(mount(), { selected: "2026-08-15 12:34:56", dateOnly, onChange });
      cal.open();
      cal.setSelectedDate(undefined);
      document.querySelector<HTMLElement>('[data-date="2026-08-20"]')!.click();
      document.querySelector<HTMLButtonElement>(".qw-cal-cancel-btn")!.click();
      expect(cal.getSelectedDate()).toBe("");
      expect(onChange).not.toHaveBeenCalled();

      cal.setSelectedDate("2026-08-01 01:02:03");
      cal.open();
      cal.setSelectedDate("");
      document.querySelector<HTMLElement>('[data-date="2026-08-20"]')!.click();
      document.querySelector<HTMLButtonElement>(".qw-cal-confirm-btn")!.click();
      const expected = dateOnly ? "2026-08-20" : "2026-08-20 00:00:00";
      expect(cal.getSelectedDate()).toBe(expected);
      expect(document.querySelector<HTMLInputElement>(".qw-cal-input")!.value).toBe(expected);
      expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
      cal.destroy();
    },
  );

  it("非空非法日期仍忽略", () => {
    const cal = new Calendar(mount(), { selected: "2026-08-15" });
    cal.setSelectedDate("invalid-date");
    expect(cal.getSelectedDate()).toBe("2026-08-15 00:00:00");
    cal.destroy();
  });
});

describe("Calendar · 内置 Provider 默认注册", () => {
  it("打开后面板渲染出农历小字（内置 LunarDayMetaProvider）", () => {
    const cal = new Calendar(mount(), { selected: "2026-08-01" });
    cal.open();
    expect(document.querySelector(".qw-cal-cell-sub")).not.toBeNull();
    cal.destroy();
  });
});

describe("Calendar · 用户 Provider 追加", () => {
  it("自定义 DayMetaProvider 的小字按追加顺序渲染", () => {
    const custom: DayMetaProvider = {
      id: "custom",
      getDayMeta: (date) =>
        date.getDate() === 15 ? { sub: "自定义", subClass: "is-custom" } : null,
    };
    const cal = new Calendar(mount(), {
      selected: "2026-08-01",
      dayMetaProviders: [custom],
    });
    cal.open();
    const subs = [...document.querySelectorAll<HTMLElement>(".qw-cal-cell-sub")];
    const hit = subs.find((s) => s.textContent === "自定义");
    expect(hit).not.toBeUndefined();
    expect(hit?.className).toContain("is-custom");
    cal.destroy();
  });

  it("PanelProvider 在打开时渲染一次选中日期；翻月不重渲；选中变化重渲", () => {
    const render = vi.fn(() => '<div class="test-weather">晴</div>');
    const panelProvider: PanelProvider = {
      id: "weather",
      render,
    };
    const cal = new Calendar(mount(), {
      selected: "2026-08-01",
      panelProviders: [panelProvider],
    });

    cal.open();
    expect(render).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".test-weather")).not.toBeNull();

    // 翻月（navigate）不触发重渲
    (cal as unknown as { navigate(delta: number): void }).navigate(1);
    expect(render).toHaveBeenCalledTimes(1);

    // 选中日期变化 → 重渲（翻月后点击新月份网格内的日期）
    const grid = document.querySelector(".qw-cal-grid")!;
    const cell = grid.querySelector<HTMLElement>('[data-date="2026-09-15"]');
    cell?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(render).toHaveBeenCalledTimes(2);
    cal.destroy();
  });
});

describe("Calendar · 焦点管理（最小档）", () => {
  it("打开后焦点移到「今天」按钮", () => {
    // 选中日不在当前月，保证「今天」按钮可见。
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 1));
    const cal = new Calendar(mount(), { selected: "2026-12-25" });
    cal.open();
    expect(document.activeElement).toBe(document.querySelector(".qw-cal-today-btn"));
    cal.destroy();
  });

  it("关闭动画结束后焦点归还输入框", () => {
    vi.useFakeTimers();
    const cal = new Calendar(mount(), { selected: "2026-08-01" });
    cal.open();
    cal.close();
    expect(document.activeElement).not.toBe(document.querySelector(".qw-cal-input"));
    vi.advanceTimersByTime(250);
    expect(document.activeElement).toBe(document.querySelector(".qw-cal-input"));
    cal.destroy();
  });
});

describe("Calendar · popover 形态", () => {
  it("open 后 overlay 带 --popover 类，且不锁 body 滚动", () => {
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01" });
    cal.open();
    const overlay = document.querySelector(".qw-cal-overlay--popover");
    expect(overlay).not.toBeNull();
    expect(document.body.style.overflow).toBe("");
    cal.destroy();
  });

  it("popover 也渲染取消/确认按钮（两种形态统一提交制）", () => {
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01" });
    cal.open();
    expect(document.querySelector(".qw-cal-confirm-btn")).not.toBeNull();
    expect(document.querySelector(".qw-cal-cancel-btn")).not.toBeNull();
    cal.destroy();
  });

  it("popover 点日期不收起不回发；确认才回发完整 datetime 并收起", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), {
      mode: "popover",
      selected: "2026-08-01",
      onChange,
    });
    cal.open();
    /* 打开即激活内嵌详情栏（当前选中日期） */
    const side = document.querySelector(".qw-cal-side")!;
    expect(side.classList.contains("is-active")).toBe(true);

    const grid = document.querySelector(".qw-cal-grid")!;
    const cell = grid.querySelector<HTMLElement>('[data-date="2026-08-15"]');
    cell?.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    /* 提交制：点日期只更新面板，不回发、不收起 */
    expect(onChange).not.toHaveBeenCalled();
    const overlay = document.querySelector(".qw-cal-overlay--popover") as HTMLElement;
    expect(overlay.classList.contains("is-open")).toBe(true);
    /* 详情内嵌仍激活 */
    expect(side.classList.contains("is-active")).toBe(true);

    document
      .querySelector<HTMLButtonElement>(".qw-cal-confirm-btn")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-08-15 00:00:00");
    expect(overlay.classList.contains("is-open")).toBe(false);
    cal.destroy();
  });

  it("popover 面板内 mousedown 不误收起（浮层挂 body，docClick 需排除 overlay）", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01" });
    cal.open();
    document
      .querySelector(".qw-cal-panel")!
      .dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    const overlay = document.querySelector(".qw-cal-overlay--popover") as HTMLElement;
    expect(overlay.classList.contains("is-open")).toBe(true);
    cal.destroy();
  });

  it("取消回滚到打开前状态且不回发", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01", onChange });
    cal.open();
    const input = document.querySelector<HTMLInputElement>(".qw-cal-input")!;
    expect(input.value).toBe("2026-08-01 00:00:00");

    /* 点新日期：输入框实时更新为待定值 */
    document
      .querySelector(".qw-cal-grid")!
      .querySelector<HTMLElement>('[data-date="2026-08-15"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(input.value).toBe("2026-08-15 00:00:00");

    document
      .querySelector<HTMLButtonElement>(".qw-cal-cancel-btn")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("2026-08-01 00:00:00");
    const overlay = document.querySelector(".qw-cal-overlay--popover") as HTMLElement;
    expect(overlay.classList.contains("is-open")).toBe(false);
    cal.destroy();
  });

  it("Esc 与点外部等同取消：收起 + 回滚 + 不回发", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01", onChange });
    cal.open();
    const input = document.querySelector<HTMLInputElement>(".qw-cal-input")!;

    document
      .querySelector(".qw-cal-grid")!
      .querySelector<HTMLElement>('[data-date="2026-08-15"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));

    /* Esc */
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    const overlay = document.querySelector(".qw-cal-overlay--popover") as HTMLElement;
    expect(overlay.classList.contains("is-open")).toBe(false);
    expect(input.value).toBe("2026-08-01 00:00:00");
    expect(onChange).not.toHaveBeenCalled();

    /* 再开，点外部 mousedown 同样回滚 */
    cal.open();
    document
      .querySelector(".qw-cal-grid")!
      .querySelector<HTMLElement>('[data-date="2026-08-20"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    expect(overlay.classList.contains("is-open")).toBe(false);
    expect(input.value).toBe("2026-08-01 00:00:00");
    expect(onChange).not.toHaveBeenCalled();
    cal.destroy();
  });

  it("Enter 等同确认（焦点不在按钮上时）", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01", onChange });
    cal.open();
    document
      .querySelector(".qw-cal-grid")!
      .querySelector<HTMLElement>('[data-date="2026-08-15"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-08-15 00:00:00");
    cal.destroy();
  });
});

describe("Calendar · popover 视口钳制（溢出可滚）", () => {
  /** 输入框视口位置 */
  function stubInputRect(input: HTMLElement, top: number, bottom: number): void {
    input.getBoundingClientRect = () =>
      ({ top, bottom, left: 40, right: 360, width: 320, height: bottom - top }) as DOMRect;
  }
  /** 面板自然高 naturalH；施加 max-height 后实际高度跟随钳制值 */
  function stubPanelHeight(panel: HTMLElement, naturalH: number): void {
    Object.defineProperty(panel, "offsetHeight", {
      configurable: true,
      get() {
        const mh = parseInt(this.style.maxHeight, 10);
        return Number.isFinite(mh) && mh > 0 ? Math.min(naturalH, mh) : naturalH;
      },
    });
  }
  function setup(vh: number, top: number, bottom: number, naturalH: number) {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    vi.stubGlobal("innerHeight", vh);
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01" });
    const input = document.querySelector<HTMLElement>(".qw-cal-input")!;
    const panel = document.querySelector<HTMLElement>(".qw-cal-panel")!;
    stubInputRect(input, top, bottom);
    stubPanelHeight(panel, naturalH);
    return {
      cal,
      panel,
      overlay: document.querySelector<HTMLElement>(".qw-cal-overlay--popover")!,
    };
  }

  it("下方空间充足：不钳制，锚定输入框下方", () => {
    const { cal, panel, overlay } = setup(800, 100, 142, 500);
    cal.open();
    expect(panel.style.maxHeight).toBe("");
    expect(overlay.style.top).toBe("150px"); /* 142 + 8 */
    cal.destroy();
  });

  it("下方不足而上方充足：上翻且不钳制", () => {
    const { cal, panel, overlay } = setup(700, 550, 592, 500);
    cal.open();
    expect(overlay.classList.contains("is-flip")).toBe(true);
    expect(panel.style.maxHeight).toBe("");
    expect(overlay.style.top).toBe("42px"); /* 550 - 500 - 8 */
    cal.destroy();
  });

  it("两侧都放不下：留在空间更大的下方并钳制高度", () => {
    const { cal, panel, overlay } = setup(500, 200, 242, 500);
    cal.open();
    expect(overlay.classList.contains("is-flip")).toBe(false);
    expect(panel.style.maxHeight).toBe("242px"); /* 500 - 242 - 16 */
    expect(overlay.style.top).toBe("250px"); /* 242 + 8 */
    cal.destroy();
  });

  it("两侧都放不下且上方更大：上翻并钳制高度", () => {
    const { cal, panel, overlay } = setup(500, 300, 342, 500);
    cal.open();
    expect(overlay.classList.contains("is-flip")).toBe(true);
    expect(panel.style.maxHeight).toBe("284px"); /* 300 - 16 */
    expect(overlay.style.top).toBe("8px"); /* 300 - 284 - 8，钳制底部 */
    cal.destroy();
  });
});

describe("Calendar · 响应式浮层", () => {
  function setup(width = 320) {
    vi.stubGlobal("innerWidth", width);
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01", onChange });
    const input = document.querySelector<HTMLElement>(".qw-cal-input")!;
    input.getBoundingClientRect = () =>
      ({ left: 40, right: 160, top: 100, bottom: 142, width: 120, height: 42 }) as DOMRect;
    const overlay = document.querySelector<HTMLElement>(".qw-cal-overlay")!;
    const side = overlay.querySelector<HTMLElement>(".qw-cal-side")!;
    Object.defineProperty(side, "offsetWidth", { configurable: true, get: () => 240 });
    cal.open();
    return { cal, overlay, onChange };
  }

  it.each(["modal", "popover"] as const)("%s 脱离带 transform / overflow 的宿主", (mode) => {
    const host = mount();
    host.style.transform = "translateX(0)";
    host.style.overflow = "hidden";
    const cal = new Calendar(host, { mode });
    expect(host.classList.contains("qw-cal-root")).toBe(true);
    expect(document.querySelector(".qw-cal-overlay")!.parentElement).toBe(document.body);
    cal.destroy();
    expect(document.querySelector(".qw-cal-overlay")).toBeNull();
  });

  it("窄输入框保留可用的日历宽度，两边不越过视口", () => {
    const { cal, overlay } = setup();
    expect(overlay.style.width).toBe("304px");
    expect(overlay.style.left).toBe("8px");
    expect(overlay.classList.contains("is-detail-compact")).toBe(true);
    expect(overlay.querySelector(".qw-cal-side.is-active")).not.toBeNull();
    cal.destroy();
  });

  it("年、月视图使用独立网格，选完后恢复日期网格", () => {
    const { cal, overlay } = setup();
    const grid = overlay.querySelector<HTMLElement>(".qw-cal-grid")!;
    overlay.querySelector<HTMLButtonElement>(".qw-cal-title-year")!.click();
    expect(grid.classList.contains("is-year-grid")).toBe(true);
    expect(grid.querySelectorAll(".qw-cal-year-cell")).toHaveLength(12);
    grid.querySelector<HTMLButtonElement>('[data-year="2026"]')!.click();
    expect(grid.classList.contains("is-year-grid")).toBe(false);
    overlay.querySelector<HTMLButtonElement>(".qw-cal-title-month")!.click();
    expect(grid.classList.contains("is-month-grid")).toBe(true);
    expect(grid.querySelectorAll(".qw-cal-month-cell")).toHaveLength(12);
    grid.querySelector<HTMLButtonElement>('[data-month="8"]')!.click();
    expect(grid.className).toBe("qw-cal-grid");
    expect(grid.querySelector('[data-date="2026-08-15"]')).not.toBeNull();
    cal.destroy();
  });

  it("窗口变窄改为覆盖详情，变宽后恢复侧栏且不提交日期", () => {
    const { cal, overlay, onChange } = setup(1000);
    expect(overlay.style.width).toBe("560px");
    expect(overlay.classList.contains("is-detail-compact")).toBe(false);
    vi.stubGlobal("innerWidth", 375);
    window.dispatchEvent(new Event("resize"));
    expect(overlay.style.width).toBe("320px");
    expect(overlay.classList.contains("is-detail-compact")).toBe(true);
    vi.stubGlobal("innerWidth", 1000);
    window.dispatchEvent(new Event("resize"));
    expect(overlay.style.width).toBe("560px");
    expect(overlay.classList.contains("is-detail-compact")).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    cal.close();
    vi.stubGlobal("innerWidth", 320);
    window.dispatchEvent(new Event("resize"));
    expect(overlay.style.width).toBe("560px");
    cal.destroy();
  });

  it("软键盘缩小可见视口后重新限制位置与高度，并清理监听", () => {
    const viewport = Object.assign(new EventTarget(), {
      width: 320,
      height: 300,
      offsetTop: 50,
      offsetLeft: 20,
    });
    vi.stubGlobal("visualViewport", viewport);
    const remove = vi.spyOn(viewport, "removeEventListener");
    const { cal, overlay } = setup(1000);
    const panel = overlay.querySelector<HTMLElement>(".qw-cal-panel")!;
    Object.defineProperty(panel, "offsetHeight", {
      get: () => Math.min(500, Number.parseFloat(panel.style.maxHeight) || 500),
    });
    viewport.dispatchEvent(new Event("resize"));
    expect(overlay.style.width).toBe("304px");
    expect(overlay.style.left).toBe("28px");
    expect(overlay.style.top).toBe("150px");
    expect(panel.style.maxHeight).toBe("192px");
    cal.destroy();
    expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
  });

  it("尺寸变化使输入框移出可见区时，面板仍限制在视口内", () => {
    vi.stubGlobal("innerHeight", 600);
    const { cal, overlay } = setup();
    document.querySelector<HTMLElement>(".qw-cal-input")!.getBoundingClientRect = () =>
      ({ left: 40, right: 160, top: -120, bottom: -78, width: 120, height: 42 }) as DOMRect;
    const panel = overlay.querySelector<HTMLElement>(".qw-cal-panel")!;
    Object.defineProperty(panel, "offsetHeight", {
      get: () => Math.min(800, Number.parseFloat(panel.style.maxHeight) || 800),
    });
    window.dispatchEvent(new Event("resize"));
    expect(overlay.style.top).toBe("8px");
    expect(panel.style.maxHeight).toBe("584px");
    cal.destroy();
  });
});

describe("Calendar · modal 提交制", () => {
  it("modal 点日期不回发；确认回发完整 datetime 并收起", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), { selected: "2026-08-01", onChange });
    cal.open();

    document
      .querySelector(".qw-cal-grid")!
      .querySelector<HTMLElement>('[data-date="2026-08-15"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onChange).not.toHaveBeenCalled();

    document
      .querySelector<HTMLButtonElement>(".qw-cal-confirm-btn")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-08-15 00:00:00");
    const overlay = document.querySelector(".qw-cal-overlay") as HTMLElement;
    expect(overlay.classList.contains("is-open")).toBe(false);
    cal.destroy();
  });
});

describe("Calendar · dateOnly 模式", () => {
  it("隐藏时分秒时间行", () => {
    const cal = new Calendar(mount(), { dateOnly: true, selected: "2026-08-01" });
    cal.open();
    const time = document.querySelector<HTMLElement>(".qw-cal-time");
    expect(time).not.toBeNull();
    expect(time?.hidden).toBe(true);
    cal.destroy();
  });

  it("非 dateOnly 仍显示时间行", () => {
    const cal = new Calendar(mount(), { selected: "2026-08-01" });
    cal.open();
    const time = document.querySelector<HTMLElement>(".qw-cal-time");
    expect(time?.hidden).toBe(false);
    cal.destroy();
  });

  it("dateOnly 输入框与 onChange 均回 YYYY-MM-DD（确认回发）", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), {
      mode: "popover",
      dateOnly: true,
      selected: "2026-08-01",
      onChange,
    });
    cal.open();
    const input = document.querySelector<HTMLInputElement>(".qw-cal-input")!;
    expect(input.value).toBe("2026-08-01");

    document
      .querySelector(".qw-cal-grid")!
      .querySelector<HTMLElement>('[data-date="2026-08-15"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    /* 提交制：点日期不回发，但输入框实时更新为 date-only */
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("2026-08-15");

    document
      .querySelector<HTMLButtonElement>(".qw-cal-confirm-btn")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-08-15");
    cal.destroy();
  });

  it("dateOnly 取消回滚到打开前 date-only 值且不回发", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const onChange = vi.fn();
    const cal = new Calendar(mount(), {
      mode: "popover",
      dateOnly: true,
      selected: "2026-08-01",
      onChange,
    });
    cal.open();
    const input = document.querySelector<HTMLInputElement>(".qw-cal-input")!;

    document
      .querySelector(".qw-cal-grid")!
      .querySelector<HTMLElement>('[data-date="2026-08-20"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(input.value).toBe("2026-08-20");

    document
      .querySelector<HTMLButtonElement>(".qw-cal-cancel-btn")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("2026-08-01");
    cal.destroy();
  });
});

describe("Calendar · 销毁清理", () => {
  it("destroy 调用所有 Provider 的 destroy 钩子", () => {
    const dmDestroy = vi.fn();
    const pnDestroy = vi.fn();
    const cal = new Calendar(mount(), {
      dayMetaProviders: [{ id: "dm", getDayMeta: () => null, destroy: dmDestroy }],
      panelProviders: [{ id: "pn", render: () => null, destroy: pnDestroy }],
    });
    cal.destroy();
    expect(dmDestroy).toHaveBeenCalledTimes(1);
    expect(pnDestroy).toHaveBeenCalledTimes(1);
  });
});

describe("Calendar · 详情悬浮方向 detailPosition", () => {
  it("默认 right：overlay 带 is-detail-right", () => {
    const cal = new Calendar(mount(), { mode: "popover", selected: "2026-08-01" });
    cal.open();
    const overlay = document.querySelector(".qw-cal-overlay--popover")!;
    expect(overlay.classList.contains("is-detail-right")).toBe(true);
    expect(overlay.classList.contains("is-detail-inside")).toBe(false);
    cal.destroy();
  });

  it("inside：overlay 带 is-detail-inside，点击日期后详情侧栏仍激活", () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    const cal = new Calendar(mount(), {
      mode: "popover",
      detailPosition: "inside",
      selected: "2026-08-01",
    });
    cal.open();
    const overlay = document.querySelector(".qw-cal-overlay--popover")!;
    expect(overlay.classList.contains("is-detail-inside")).toBe(true);

    const grid = document.querySelector(".qw-cal-grid")!;
    const cell = grid.querySelector<HTMLElement>('[data-date="2026-08-15"]');
    cell?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const side = document.querySelector(".qw-cal-side")!;
    expect(side.classList.contains("is-active")).toBe(true);
    expect(overlay.classList.contains("is-open")).toBe(true);
    cal.destroy();
  });

  it("left：overlay 带 is-detail-left，面板行反向（侧栏在左）", () => {
    const cal = new Calendar(mount(), {
      mode: "popover",
      detailPosition: "left",
      selected: "2026-08-01",
    });
    cal.open();
    const overlay = document.querySelector(".qw-cal-overlay--popover")!;
    expect(overlay.classList.contains("is-detail-left")).toBe(true);
    cal.destroy();
  });
});
