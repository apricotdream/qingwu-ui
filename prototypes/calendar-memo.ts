import {
  type CalendarNoteChange,
  formatLunarDate,
  getAlmanac,
  getLunarDayName,
  getLunarFestival,
  getLunarMonthName,
  getNearbySolarTerms,
  getSolarFestival,
  getSolarTerm,
  getYearGanzhi,
  type HolidayData,
  solarToLunar,
} from "../packages/calendar/ui/src/core";
import { requireElement } from "./dom";

interface CalendarElements {
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
  memo: HTMLTextAreaElement;
  "range-start": HTMLInputElement;
  "range-end": HTMLInputElement;
  "enable-notes": HTMLInputElement;
  layout: HTMLSelectElement;
  scenario: HTMLSelectElement;
}
type SavedCalendar = { selected: string; notes: Record<string, string> };
type CalendarEvent =
  | { event: "onChange"; date: string }
  | { event: "onNotesChange"; changes: CalendarNoteChange[] };
const $ = <Id extends string>(id: Id) =>
  requireElement<Id extends keyof CalendarElements ? CalendarElements[Id] : HTMLElement>(`#${id}`);
declare global {
  interface Window {
    memoCalendarPrototype: {
      onNotesChange: ((changes: CalendarNoteChange[]) => void) | null;
      getOptions: () => {
        markedRanges: { start: string; end: string }[];
        enableNotes: boolean;
        notes: Record<string, string>;
      };
    };
  }
}
async function initCalendar() {
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const parse = (value: string) => new Date(`${value}T12:00:00`);
  // 固定评审日期，让原型随时能复现「今天在范围内」的红底状态。
  let today = "2026-11-19";
  const holidayData: HolidayData = await fetch("../packages/holiday-data/data.json").then(
    (response) => response.json(),
  );
  const holidayDays = new Map(
    holidayData.years.flatMap((year) => year.days).map((day) => [day.date, day]),
  );
  const storageKey = "qingwu-calendar-memo-prototype-v1";
  const initial = {
    selected: today,
    notes: {
      "2026-11-19": "下午 3 点，和设计同学确认日历原型。",
      "2026-11-23": "整理本周计划。",
      "2026-10-01": "上午出发，出门前检查行李。",
    },
  };
  let saved: SavedCalendar =
    (JSON.parse(localStorage.getItem(storageKey) || "null") as SavedCalendar | null) ||
    structuredClone(initial);
  let drafts = { ...saved.notes };
  let selected = saved.selected;
  let view = parse(selected);
  let range = { start: "2026-11-16", end: "2026-11-24" };
  let enabled = true;
  let events: CalendarEvent[] = [];
  const inRange = (value: string) =>
    !!range.start && !!range.end && value >= range.start && value <= range.end;
  const changedDates = () =>
    [...new Set([...Object.keys(saved.notes), ...Object.keys(drafts)])].filter(
      (date) => (saved.notes[date] || "") !== (drafts[date] || ""),
    );
  const hasChanges = () => changedDates().length > 0 || selected !== saved.selected;
  const announce = (message: string, success = false) => {
    $("feedback").textContent = message;
    $("feedback").classList.toggle("success", success);
  };

  function renderCalendar() {
    const year = view.getFullYear(),
      month = view.getMonth();
    $("month-title").replaceChildren(document.createTextNode(`${year}年 ${month + 1}月`));
    const gz = getYearGanzhi(year),
      tag = document.createElement("span");
    tag.textContent = `${gz.stem}${gz.branch}年`;
    $("month-title").append(tag);
    const first = new Date(year, month, 1),
      offset = (first.getDay() + 6) % 7;
    $("days").replaceChildren();
    for (let i = 0; i < 42; i++) {
      const date = new Date(year, month, 1 - offset + i),
        value = iso(date),
        lunar = solarToLunar(date);
      const holiday = holidayDays.get(value);
      const festival =
        (lunar.isLeap ? null : getLunarFestival(lunar.month, lunar.day)) ||
        getSolarFestival(date.getMonth() + 1, date.getDate());
      const term = getSolarTerm(date);
      const sub =
        festival?.name ||
        term?.name ||
        (lunar.day === 1
          ? getLunarMonthName(lunar.month, lunar.isLeap)
          : getLunarDayName(lunar.day));
      const button = document.createElement("button");
      button.type = "button";
      button.className = "day";
      button.dataset.date = value;
      button.classList.toggle("other", date.getMonth() !== month);
      button.classList.toggle("weekend", date.getDay() === 0 || date.getDay() === 6);
      button.classList.toggle("in-range", inRange(value));
      button.classList.toggle("today", value === today);
      button.classList.toggle("selected", value === selected);
      button.setAttribute("aria-pressed", String(value === selected));
      button.setAttribute(
        "aria-label",
        `${value}，${sub}${holiday ? `，${holiday.isOffDay ? "休息" : "调休上班"}` : ""}${value === today ? "，今天" : ""}${inRange(value) ? "，标记范围内" : ""}${enabled && drafts[value] ? "，有记事" : ""}`,
      );
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = String(date.getDate());
      const caption = document.createElement("span");
      caption.className = "lunar";
      caption.textContent = sub;
      if (festival) caption.classList.add("is-festival");
      button.append(num, caption);
      if (holiday) {
        const badge = document.createElement("span");
        badge.className = `holiday-badge${holiday.isOffDay ? "" : " workday"}`;
        badge.textContent = holiday.isOffDay ? "休" : "班";
        button.append(badge);
      }
      if (value === today) {
        const badge = document.createElement("span");
        badge.className = "today-word";
        badge.textContent = "今";
        button.append(badge);
      }
      if (enabled && drafts[value]) {
        const dot = document.createElement("i");
        dot.className = "note-dot";
        button.append(dot);
      }
      button.addEventListener("click", () => selectDate(value));
      $("days").append(button);
    }
    $("prev").disabled = year === 1900 && month === 0;
    $("next").disabled = year === 2100 && month === 11;
    $("memo-legend").hidden = !enabled;
  }

  function renderDetail() {
    const date = parse(selected),
      lunar = solarToLunar(date),
      gz = getYearGanzhi(lunar.year);
    $("big-day").textContent = String(date.getDate());
    $("detail-date").textContent =
      `${date.getMonth() + 1}月${date.getDate()}日 · 星期${"日一二三四五六"[date.getDay()]}`;
    $("detail-lunar").textContent = `农历 ${formatLunarDate(lunar)}`;
    $("ganzhi").textContent = `${gz.stem}${gz.branch}年 · ${gz.zodiac}年`;
    $("range-label").textContent = inRange(selected)
      ? selected === today
        ? "今天 · 在标记范围内"
        : "在标记范围内"
      : selected === today
        ? "今天 · 不在标记范围内"
        : "未标记范围";
    $("range-label").classList.toggle("red", inRange(selected) && selected === today);
    $("range-label").style.visibility =
      inRange(selected) || selected === today ? "visible" : "hidden";
    const holiday = holidayDays.get(selected);
    $("holiday-status").hidden = !holiday;
    $("holiday-status").textContent = holiday
      ? `${holiday.isOffDay ? "休息" : "调休上班"} · ${holiday.name}`
      : "";
    $("memo-editor").hidden = !enabled;
    $("memo-off").hidden = enabled;
    $("memo").value = drafts[selected] || "";
    renderNoteState();
    const term = getSolarTerm(date) || getNearbySolarTerms(date)[0];
    const almanac = getAlmanac(lunar.month, lunar.day);
    $("traditional-content").replaceChildren();
    for (const text of [
      term
        ? `${getSolarTerm(date) ? "今日" : "临近"}节气：${term.name} · ${term.month}月${term.day}日`
        : "",
      `宜：${almanac.suitable.join(" · ")}`,
      `忌：${almanac.unsuitable.join(" · ")}`,
      "黄历为现有算法简化示意，仅供参考。",
    ]) {
      if (!text) continue;
      const p = document.createElement("p");
      p.textContent = text;
      $("traditional-content").append(p);
    }
  }

  function renderNoteState() {
    const dirty = (drafts[selected] || "") !== (saved.notes[selected] || "");
    $("note-state").textContent = dirty ? "未保存" : saved.notes[selected] ? "已保存" : "暂无记事";
    $("note-state").classList.toggle("dirty", dirty);
    $("word-count").textContent = `${(drafts[selected] || "").length} / 500`;
    $("saved-output").textContent = `已确认日期：${saved.selected}`;
  }

  function renderProps() {
    $("props").textContent =
      `// 建议新增属性（尚未接入组件）\nmarkedRanges: [\n  { start: '${range.start}',\n    end: '${range.end}' }\n],\nenableNotes: ${enabled},\nnotes: ${JSON.stringify(saved.notes, null, 2)},\nonNotesChange: (changes) => {\n  // 在此持久化记事\n}`;
  }
  function render() {
    renderCalendar();
    renderDetail();
    renderProps();
  }
  function selectDate(value: string) {
    selected = value;
    view = parse(value);
    render();
    announce(
      hasChanges()
        ? "当前修改尚未保存，点击确认后统一提交。"
        : "选择日期，在详情中添加记事，点击确认保存。",
    );
  }
  $("memo").addEventListener("input", () => {
    const text = $("memo").value;
    if (text) drafts[selected] = text;
    else delete drafts[selected];
    renderNoteState();
    renderCalendar();
    announce(
      changedDates().length
        ? `${changedDates().length} 天的记事有修改，等待确认保存。`
        : "记事与已保存内容一致。",
    );
  });
  $("prev").onclick = () => {
    view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    renderCalendar();
  };
  $("next").onclick = () => {
    view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    renderCalendar();
  };
  $("today").onclick = () => selectDate(today);
  $("cancel").onclick = () => {
    drafts = { ...saved.notes };
    selected = saved.selected;
    view = parse(selected);
    render();
    announce("已取消本次修改，恢复到上次确认的日期和记事。");
  };
  $("confirm").onclick = () => {
    const changes = enabled
      ? changedDates().map((date) => ({ date, content: drafts[date] || "" }))
      : [];
    saved = { selected, notes: enabled ? { ...drafts } : { ...saved.notes } };
    localStorage.setItem(storageKey, JSON.stringify(saved));
    // 保留原有日期确认回调语义；记事回调只在确认且有实际变更时触发。
    window.dispatchEvent(new CustomEvent("qingwu:date-change", { detail: selected }));
    events = [{ event: "onChange", date: selected }];
    if (changes.length) {
      events.push({ event: "onNotesChange", changes });
      window.dispatchEvent(new CustomEvent("qingwu:notes-change", { detail: changes }));
      window.memoCalendarPrototype.onNotesChange?.(changes);
    }
    $("callback-empty").hidden = true;
    $("events").hidden = false;
    $("events").textContent = events.map((event) => JSON.stringify(event, null, 2)).join("\n\n");
    render();
    announce(
      changes.length
        ? `已保存 ${changes.length} 天的记事，已触发保存回调。`
        : "已确认日期；记事无变更，不触发记事回调。",
      true,
    );
  };
  function updateRange() {
    const start = $("range-start").value,
      end = $("range-end").value;
    if (!start || !end || start > end) {
      $("range-help").textContent = "请选择完整范围，结束日期不能早于开始日期。";
      return;
    }
    range = { start, end };
    $("range-help").textContent = "含起止日期；仅今天在范围内时变红。";
    render();
  }
  $("range-start").value = range.start;
  $("range-end").value = range.end;
  $("range-start").onchange = updateRange;
  $("range-end").onchange = updateRange;
  $("enable-notes").onchange = () => {
    enabled = $("enable-notes").checked;
    render();
    announce(enabled ? "记事功能已开启。" : "记事功能已关闭，已有记事与草稿保留，不提交记事变更。");
  };
  $("layout").onchange = () => {
    $("calendar-shell").className = `calendar-shell layout-${$("layout").value}`;
  };
  $("scenario").onchange = () => {
    const isHoliday = $("scenario").value === "holiday";
    today = isHoliday ? "2026-10-01" : "2026-11-19";
    range = isHoliday
      ? { start: "2026-10-01", end: "2026-10-10" }
      : { start: "2026-11-16", end: "2026-11-24" };
    $("range-start").value = range.start;
    $("range-end").value = range.end;
    $("demo-today").textContent = `演示今天：${today}（固定用于评审）`;
    selectDate(today);
    if (isHoliday) announce("叠加示例：1日红底＋国庆节＋休＋记事点，2—7日绿底＋休，10日绿底＋班。");
  };
  for (const tab of ["events", "props"])
    $("tab-" + tab).onclick = () => {
      for (const name of ["events", "props"]) {
        $("tab-" + name).classList.toggle("active", tab === name);
        $("tab-" + name).setAttribute("aria-selected", String(tab === name));
        $(name + "-pane").hidden = tab !== name;
      }
    };
  $("reset").onclick = () => {
    today = "2026-11-19";
    $("scenario").value = "normal";
    $("demo-today").textContent = `演示今天：${today}（固定用于评审）`;
    saved = structuredClone(initial);
    drafts = { ...saved.notes };
    selected = today;
    view = parse(today);
    range = { start: "2026-11-16", end: "2026-11-24" };
    enabled = true;
    $("range-start").value = range.start;
    $("range-end").value = range.end;
    $("enable-notes").checked = true;
    $("range-help").textContent = "含起止日期；仅今天在范围内时变红。";
    localStorage.setItem(storageKey, JSON.stringify(saved));
    events = [];
    $("callback-empty").hidden = false;
    $("events").hidden = true;
    $("events").textContent = "";
    render();
    announce("已恢复演示数据。");
  };
  $("demo-today").textContent = `演示今天：${today}（固定用于评审）`;
  // 外部可注册 onNotesChange，或监听 qingwu:notes-change 事件验证回调。
  window.memoCalendarPrototype = {
    onNotesChange: null,
    getOptions: () => ({
      markedRanges: [{ ...range }],
      enableNotes: enabled,
      notes: { ...saved.notes },
    }),
  };
  render();
}

void initCalendar();
