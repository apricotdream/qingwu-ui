"use client";

import {
  Calendar,
  type CalendarTasks,
  getLunarDayName,
  getLunarFestival,
  getLunarMonthName,
  getSolarFestival,
  getSolarTerm,
  getYearGanzhi,
  holidayData,
  solarToLunar,
} from "@qingwu-ui/calendar";
import { useEffect, useRef, useState } from "react";
import "@qingwu-ui/calendar/style.css";
import "@qingwu-ui/button/style.css";
import DemoCard from "@/components/DemoCard";
import Playground from "@/components/Playground";
import { genAll } from "@/lib/codegen";
import { PKG } from "@/lib/pkg-meta";
import HolidayDataDemo from "./holiday-data-demo";
import MemoDemo from "./memo-demo";
import { CALENDAR_FIELDS, calendarToCode, createCalendar } from "./playground.config";

/* ============================================================
   日格可视化（原 calendar-basic demo）
   ============================================================ */

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

function gridCells(view: Date) {
  const year = view.getFullYear();
  const month = view.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(year, month, index - offset + 1);
    const lunar = solarToLunar(date);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const day = holidayData.years.flatMap((item) => item.days).find((item) => item.date === iso);
    const festival =
      (!lunar.isLeap && getLunarFestival(lunar.month, lunar.day)) ||
      getSolarFestival(date.getMonth() + 1, date.getDate());
    return {
      d: date.getDate(),
      sub:
        festival?.name ??
        getSolarTerm(date)?.name ??
        (lunar.day === 1
          ? getLunarMonthName(lunar.month, lunar.isLeap)
          : getLunarDayName(lunar.day)),
      m: date.getMonth() === month ? "curr" : "other",
      holiday: day?.isOffDay,
      badge: day ? (day.isOffDay ? "休" : "工") : undefined,
      badgeClass: day?.isOffDay ? "rest" : "work",
    };
  });
}

/* ============================================================
   节假日与调休（原 holiday demo）
   ============================================================ */

const YEAR_DAYS = holidayData.years.find((year) => year.year === 2026)?.days ?? [];
const HOLIDAYS = [...new Set(YEAR_DAYS.filter((day) => day.isOffDay).map((day) => day.name))].map(
  (name) => {
    const dates = YEAR_DAYS.filter((day) => day.name === name && day.isOffDay)
      .map((day) => day.date)
      .sort();
    return {
      start: dates[0] ?? "",
      end: dates[dates.length - 1] ?? "",
      name,
      color: "var(--teal)",
    };
  },
);
const WORKDAYS = YEAR_DAYS.filter((day) => !day.isOffDay).map((day) => ({
  date: day.date,
  name: `${day.name}补班`,
}));

const MONTH_DAYS = Object.fromEntries(
  [1, 2, 4, 5, 6, 9, 10].map((month) => [
    String(month),
    {
      days: new Date(2026, month, 0).getDate(),
      startDow: (new Date(2026, month - 1, 1).getDay() + 6) % 7,
    },
  ]),
);

/* ============================================================
   禁用规则（原 rules demo）
   ============================================================ */

const RULES_EXAMPLES = [
  {
    title: "禁用周末",
    code: `registerRules([\n  { type: "dayOfWeek", values: [0, 6] },\n]);`,
    desc: "禁用所有周六和周日，不可选择。",
  },
  {
    title: "日期区间禁用",
    code: `registerRules([\n  {\n    type: "range",\n    start: "2026-10-01",\n    end: "2026-10-08",\n  },\n]);`,
    desc: "国庆期间（含调休）全部禁用。",
  },
  {
    title: "组合规则",
    code: `registerRules([\n  { type: "dayOfWeek", values: [0, 6] },\n  { type: "before", date: "2026-01-01" },\n  { type: "after", date: "2026-12-31" },\n]);`,
    desc: "仅允许 2026 年内的工作日（周一至周五）可选。",
  },
  {
    title: "自定义判断函数",
    code: `registerRules([\n  {\n    type: "custom",\n    fn: (dayMeta) => {\n      return dayMeta.isHoliday !== true;\n    },\n  },\n]);`,
    desc: "通过自定义函数，根据 dayMeta 动态判断是否禁用。",
  },
];

function DisabledCalendar({ ruleTitle }: { ruleTitle: string }) {
  /* 根据规则标题决定哪些日期被禁用 */
  const isDisabled = (day: number, dow: number): boolean => {
    if (ruleTitle === "禁用周末") return dow === 5 || dow === 6;
    if (ruleTitle === "日期区间禁用") return day >= 1 && day <= 8;
    if (ruleTitle === "组合规则") return dow === 5 || dow === 6;
    if (ruleTitle === "自定义判断函数") return day % 3 === 0;
    return false;
  };

  /* 模拟 2026 年 10 月：1 号是周四 (dow=3) */
  const startDow = 3;
  const days = 31;
  const cells: { d: number; disabled: boolean }[] = [];
  for (let i = 0; i < startDow; i++) cells.push({ d: 0, disabled: false });
  for (let d = 1; d <= days; d++) {
    cells.push({ d, disabled: isDisabled(d, (startDow + d - 1) % 7) });
  }
  while (cells.length % 7 !== 0) cells.push({ d: 0, disabled: false });

  return (
    <div style={{ marginTop: 10 }}>
      <div className="qw-weekdays">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="vis-cal" style={{ borderRadius: 6, maxWidth: 280 }}>
        {cells.map((cell, i) => (
          <div
            key={i}
            className="vis-cal-cell"
            style={{
              minHeight: 34,
              padding: "4px 1px",
              opacity: cell.d === 0 ? 0.15 : cell.disabled ? 0.35 : 1,
              background: cell.disabled
                ? "color-mix(in srgb, var(--line) 40%, transparent)"
                : undefined,
              textDecoration: cell.disabled ? "line-through" : undefined,
            }}
          >
            {cell.d > 0 && (
              <span
                className="vis-cal-cell-num"
                style={{ fontSize: 11, color: cell.disabled ? "var(--ink-3)" : undefined }}
              >
                {cell.d}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================ */

/* 场景卡代码：手写实例化语句，框架外壳由 codegen 统一产出 */
const snippet = (stmt: string, destroy?: string) =>
  genAll({ meta: PKG.calendar, symbol: "Calendar", stmt, destroy });

const DEMO_TASKS: CalendarTasks = {
  "2026-12-08": [{ title: "方案评审" }, { title: "日历联调" }, { title: "文案校对" }],
  "2026-12-10": [
    { time: "09:30", title: "晨会同步" },
    { time: "11:00", title: "日历评审" },
    { time: "14:00", title: "交互联调" },
    { time: "15:30", title: "窄屏走查" },
    { time: "17:00", title: "验收反馈" },
  ],
};

function TaskCalendarDemo() {
  const root = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    if (!root.current) return;
    const calendar = new Calendar(root.current, {
      dateOnly: true,
      selected: new Date(2026, 11, 10),
      enableTasks: enabled,
      tasks: DEMO_TASKS,
    });
    return () => calendar.destroy();
  }, [enabled]);

  return (
    <DemoCard
      title="日期任务"
      desc="enableTasks 默认关闭。开启后，12 月 10 日在月历显示前三条任务，在日期详情显示全部五条。"
      full
    >
      <label>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />{" "}
        显示日期任务
      </label>
      <div ref={root} />
    </DemoCard>
  );
}

/* 详情悬浮方式三实例并排演示 */
function DetailPositionDemo() {
  const r1 = useRef<HTMLDivElement>(null);
  const r2 = useRef<HTMLDivElement>(null);
  const r3 = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cals = [
      new Calendar(r1.current!, {
        mode: "popover",
        selected: "2026-08-01",
        detailPosition: "right",
      }),
      new Calendar(r2.current!, {
        mode: "popover",
        selected: "2026-08-01",
        detailPosition: "left",
      }),
      new Calendar(r3.current!, {
        mode: "popover",
        selected: "2026-08-01",
        detailPosition: "inside",
      }),
    ];
    return () => cals.forEach((c) => c.destroy());
  }, []);
  return (
    <div style={{ display: "flex", gap: 40, flexWrap: "wrap", alignItems: "flex-start" }}>
      <div>
        <div style={{ fontSize: 13, marginBottom: 8 }}>right · 右侧展开</div>
        <div ref={r1} className="dp-demo" />
      </div>
      <div>
        <div style={{ fontSize: 13, marginBottom: 8 }}>left · 左侧展开</div>
        <div ref={r2} className="dp-demo" />
      </div>
      <div>
        <div style={{ fontSize: 13, marginBottom: 8 }}>inside · 面板内覆盖</div>
        <div ref={r3} className="dp-demo" />
      </div>
    </div>
  );
}

/* 清空选中：setSelectedDate 传空值 → 进入「未选中」状态 */
function ClearableDemo() {
  const host = useRef<HTMLDivElement>(null);
  const calRef = useRef<Calendar | null>(null);
  useEffect(() => {
    const cal = new Calendar(host.current!, {
      mode: "popover",
      selected: "2026-08-15 12:34:56",
    });
    calRef.current = cal;
    return () => {
      cal.destroy();
      calRef.current = null;
    };
  }, []);
  return (
    <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
      <div ref={host} />
      <button className="qw-btn" type="button" onClick={() => calRef.current?.setSelectedDate("")}>
        清空选中
      </button>
    </div>
  );
}

export default function CalendarPopupPage() {
  const [gridMonth, setGridMonth] = useState(new Date(2026, 7, 1));
  const ganzhi = getYearGanzhi(gridMonth.getFullYear());
  /* 节假日开关（原 holiday demo） */
  const [enabled, setEnabled] = useState<Set<string>>(new Set(HOLIDAYS.map((h) => h.name)));
  const toggleHoliday = (name: string) => {
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  /* 禁用规则（原 rules demo） */
  const [activeRule, setActiveRule] = useState(0);

  const getHolidayName = (month: string, day: number): string | null => {
    const d = `2026-${month.padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    for (const h of HOLIDAYS) {
      if (!enabled.has(h.name)) continue;
      if (d >= h.start && d <= h.end) return h.name;
    }
    return null;
  };

  const getWorkdayName = (month: string, day: number): string | null => {
    const d = `2026-${month.padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return WORKDAYS.find((w) => w.date === d)?.name ?? null;
  };

  return (
    <div className="demo-grid">
      <Playground
        title="Calendar 弹出选择"
        desc="中国农历与备忘日历：农历/节气/节日/黄历宜忌，支持日期范围背景标记、详情记事及确认保存回调。范围配色与节假日角标独立。调整属性后点「应用」。"
        fields={CALENDAR_FIELDS}
        create={createCalendar}
        toCode={calendarToCode}
        log
      />

      <HolidayDataDemo />
      <MemoDemo />
      <TaskCalendarDemo />

      {/* ---- 详情悬浮方式（detailPosition） ---- */}
      <DemoCard
        title="详情悬浮方式"
        desc="detailPosition 控制详情面板的悬浮方式：right 右侧展开（面板加宽）/ left 左侧展开 / inside 面板内覆盖浮层（不改变面板宽度）。点击各日历中的日期查看效果。"
        full
        snippets={snippet(
          `const c1 = new Calendar(elA, {
  mode: "popover",
  selected: "2026-08-01",
  detailPosition: "right"
});
const c2 = new Calendar(elB, {
  mode: "popover",
  selected: "2026-08-01",
  detailPosition: "left"
});
const c3 = new Calendar(elC, {
  mode: "popover",
  selected: "2026-08-01",
  detailPosition: "inside"
});`,
          "c1.destroy(); c2.destroy(); c3.destroy()",
        )}
      >
        <DetailPositionDemo />
      </DemoCard>

      {/* ---- 清空选中（未选中状态） ---- */}
      <DemoCard
        title="清空选中（未选中状态）"
        desc="setSelectedDate 传空字符串 / null / undefined 即清空选中值：输入框变空，日期网格与年份、月份视图都不再高亮，getSelectedDate() 返回空串。非空但非法的日期串仍按原样忽略，不会抹掉已有选中值。"
        full
        snippets={snippet(
          `const cal = new Calendar(el, {
  mode: "popover",
  selected: "2026-08-15 12:34:56"
});

// 传空字符串 / null / undefined 即清空，进入未选中状态
cal.setSelectedDate("");`,
          "cal.destroy()",
        )}
      >
        <ClearableDemo />
      </DemoCard>

      {/* ---- 日格结构（原 calendar-basic） ---- */}
      <DemoCard
        title="日格结构"
        desc="日历月视图的网格结构。每个日格包含公历数字、农历日期、节日/节气标注、休/工角标。"
        full
      >
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div style={{ maxWidth: 500, width: "100%" }}>
            {/* 月导航 */}
            <div className="cal-top" style={{ justifyContent: "center", marginBottom: 14 }}>
              <button
                aria-label="日格示例上个月"
                onClick={() =>
                  setGridMonth(new Date(gridMonth.getFullYear(), gridMonth.getMonth() - 1, 1))
                }
                className="btn icon"
                style={{ width: 32, height: 32, fontSize: 14 }}
              >
                ‹
              </button>
              <div className="cal-title" style={{ minWidth: 120, justifyContent: "center" }}>
                <span className="cal-month">
                  {gridMonth.getFullYear()} 年 {gridMonth.getMonth() + 1} 月
                </span>
                <span className="cal-lunar-year">
                  {ganzhi.stem}
                  {ganzhi.branch}年
                </span>
              </div>
              <button
                aria-label="日格示例下个月"
                onClick={() =>
                  setGridMonth(new Date(gridMonth.getFullYear(), gridMonth.getMonth() + 1, 1))
                }
                className="btn icon"
                style={{ width: 32, height: 32, fontSize: 14 }}
              >
                ›
              </button>
            </div>

            {/* 星期头 */}
            <div className="qw-weekdays">
              {WEEKDAYS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>

            {/* 日格网格 */}
            <div className="vis-cal">
              {gridCells(gridMonth).map((cell, i) => (
                <div
                  key={i}
                  className={`vis-cal-cell${cell.m !== "curr" ? " other-month" : ""}${cell.holiday ? " holiday" : ""}`}
                >
                  <span className="vis-cal-cell-num">{cell.d}</span>
                  <span className="vis-cal-cell-sub">{cell.sub}</span>
                  {cell.badge && (
                    <span className={`vis-cal-cell-badge ${cell.badgeClass}`}>{cell.badge}</span>
                  )}
                </div>
              ))}
            </div>

            <div className="cal-foot" style={{ textAlign: "center" }}>
              <span className="cal-foot-label">图例：</span>
              <span style={{ color: "var(--vermilion)" }}>休</span> = 休息日 ·{" "}
              <span style={{ color: "var(--teal)" }}>工</span> = 调班工作日 ·{" "}
              <span style={{ marginLeft: 4, color: "var(--amber)" }}>节气</span> = 节气标注
            </div>
          </div>
        </div>
      </DemoCard>

      {/* ---- DayMeta 渲染管线（原 calendar-basic） ---- */}
      <DemoCard
        title="DayMeta 渲染管线"
        desc="每个日格的 dayMeta 对象经过多层插件管线合并生成，最终写入 DOM。所有插件遵循统一的 DayMetaProvider 契约。"
        full
      >
        <div className="pipeline" style={{ justifyContent: "center" }}>
          <div className="pipeline-step">
            <div className="pipeline-step-label">Step 1</div>
            <div className="pipeline-step-name">基础日期</div>
          </div>
          <span className="pipeline-arrow">→</span>
          <div className="pipeline-step">
            <div className="pipeline-step-label">Step 2</div>
            <div className="pipeline-step-name">农历插件</div>
          </div>
          <span className="pipeline-arrow">→</span>
          <div className="pipeline-step">
            <div className="pipeline-step-label">Step 3</div>
            <div className="pipeline-step-name">节日/节气</div>
          </div>
          <span className="pipeline-arrow">→</span>
          <div className="pipeline-step">
            <div className="pipeline-step-label">Step 4</div>
            <div className="pipeline-step-name">休假表</div>
          </div>
          <span className="pipeline-arrow">→</span>
          <div className="pipeline-step">
            <div className="pipeline-step-label">Step 5</div>
            <div className="pipeline-step-name">规则引擎</div>
          </div>
          <span className="pipeline-arrow">→</span>
          <div className="pipeline-step">
            <div className="pipeline-step-label">Output</div>
            <div className="pipeline-step-name">dayMeta</div>
          </div>
        </div>
        <p style={{ textAlign: "center", fontSize: 12.5, color: "var(--ink-3)", marginTop: 12 }}>
          完整交互演示请使用上方「Calendar 弹出选择」卡片。
        </p>
      </DemoCard>

      {/* ---- 节假日与调休（原 holiday demo） ---- */}
      <DemoCard
        title="节假日与调休"
        desc="下方日期来自 @qingwu-ui/holiday-data 的 2026 年年度 JSON，包含已公布的放假与调休补班安排。"
        full
      >
        <div className="holiday-toggles">
          {HOLIDAYS.map((h) => (
            <button
              key={h.name}
              className={`holiday-toggle${enabled.has(h.name) ? " is-on" : ""}`}
              onClick={() => toggleHoliday(h.name)}
              style={
                enabled.has(h.name)
                  ? { borderColor: h.color, color: h.color, background: `${h.color}15` }
                  : undefined
              }
            >
              {h.name} ({h.start} ~ {h.end})
            </button>
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 16 }}>
          {Object.entries(MONTH_DAYS).map(([month, { days, startDow }]) => {
            const monthNames: Record<string, string> = {
              "1": "一月",
              "2": "二月",
              "4": "四月",
              "5": "五月",
              "6": "六月",
              "9": "九月",
              "10": "十月",
            };
            const cells: {
              d: number;
              isHoliday: boolean;
              isWorkday: boolean;
              holidayName?: string;
              workdayName?: string;
            }[] = [];
            for (let i = 0; i < startDow; i++)
              cells.push({ d: 0, isHoliday: false, isWorkday: false });
            for (let d = 1; d <= days; d++) {
              const hn = getHolidayName(month, d);
              const wn = getWorkdayName(month, d);
              cells.push({
                d,
                isHoliday: !!hn,
                isWorkday: !!wn,
                holidayName: hn ?? undefined,
                workdayName: wn ?? undefined,
              });
            }
            while (cells.length % 7 !== 0) cells.push({ d: 0, isHoliday: false, isWorkday: false });

            return (
              <div key={month} style={{ flex: "1 1 150px", minWidth: 150 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  {monthNames[month]}
                </div>
                <div className="qw-weekdays">
                  {WEEKDAYS.map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                </div>
                <div className="vis-cal" style={{ borderRadius: 6 }}>
                  {cells.map((cell, i) => (
                    <div
                      key={i}
                      className={`vis-cal-cell${cell.d === 0 ? " other-month" : ""}${cell.isHoliday ? " holiday" : ""}${cell.isWorkday ? " workday" : ""}`}
                      style={{ minHeight: 42, padding: "5px 1px" }}
                      title={cell.holidayName ?? cell.workdayName}
                    >
                      {cell.d > 0 && (
                        <>
                          <span className="vis-cal-cell-num" style={{ fontSize: 11.5 }}>
                            {cell.d}
                          </span>
                          {cell.isHoliday && <span className="vis-cal-cell-badge rest">休</span>}
                          {cell.isWorkday && <span className="vis-cal-cell-badge work">班</span>}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </DemoCard>

      {/* ---- 休假表配置（原 holiday demo） ---- */}
      <DemoCard
        title="休假表配置"
        desc="向 Calendar 组件传入 holidays / workdays JSON 配置即可启用休假标记。"
        full
      >
        <div
          style={{
            background: "var(--qw-code-bg)",
            padding: 16,
            borderRadius: 8,
            fontFamily: "var(--font-mono)",
            fontSize: 12.5,
            lineHeight: 1.7,
            color: "var(--ink-2)",
          }}
        >
          <span style={{ color: "var(--ink-3)", fontStyle: "italic" }}>
            // 在日历初始化时传入休假配置
          </span>
          <br />
          <span style={{ color: "var(--teal)" }}>new</span> Calendar(el, {"{"}
          <br />
          {"  "}holidays: {"{"}
          <br />
          {"    "}
          <span style={{ color: "var(--vermilion)" }}>holidays</span>: [
          <span style={{ color: "var(--vermilion)" }}>&quot;2026-10-01&quot;</span>,{" "}
          <span style={{ color: "var(--vermilion)" }}>&quot;2026-10-02&quot;</span>, ...],
          <br />
          {"    "}
          <span style={{ color: "var(--teal)" }}>workdays</span>: [
          <span style={{ color: "var(--teal)" }}>&quot;2026-10-10&quot;</span>, ...],
          <br />
          {"  }"},<br />
          {"}"});
        </div>
      </DemoCard>

      {/* ---- 禁用规则（原 rules demo） ---- */}
      <DemoCard
        title="禁用规则"
        desc="通过 registerRules() 注册禁用规则，与内置插件走同一管线。支持星期、区间、日期范围、自定义函数四种规则类型。"
        full
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
          {RULES_EXAMPLES.map((r, i) => (
            <button
              key={r.title}
              className={`holiday-toggle${i === activeRule ? " is-on" : ""}`}
              onClick={() => setActiveRule(i)}
              style={
                i === activeRule
                  ? {
                      borderColor: "var(--teal)",
                      color: "var(--teal)",
                      background: "color-mix(in srgb, var(--teal) 10%, transparent)",
                    }
                  : undefined
              }
            >
              {r.title}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 32, flexWrap: "wrap", alignItems: "flex-start" }}>
          <DisabledCalendar ruleTitle={RULES_EXAMPLES[activeRule].title} />
          <div style={{ flex: 1, minWidth: 280 }}>
            <div className="rule-card" style={{ marginBottom: 8 }}>
              <div className="rule-card-title">规则代码</div>
              <pre className="rule-card-code" style={{ margin: 0 }}>
                <code>
                  {RULES_EXAMPLES[activeRule].code.split("\n").map((line, i) => {
                    const highlighted = line
                      .replace(/"([^"]+)"/g, '<span class="hl-str">"$1"</span>')
                      .replace(
                        /\b(registerRules|type|values|start|end|date|fn|dayOfWeek|range|before|after|custom)\b/g,
                        '<span class="hl-fn">$1</span>',
                      )
                      .replace(/\b([0-9]+)\b/g, '<span class="hl-num">$1</span>');
                    return (
                      <span key={i} dangerouslySetInnerHTML={{ __html: highlighted + "\n" }} />
                    );
                  })}
                </code>
              </pre>
            </div>
            <div style={{ fontSize: 12.5, color: "var(--ink-3)", lineHeight: 1.6 }}>
              {RULES_EXAMPLES[activeRule].desc}
            </div>
          </div>
        </div>
      </DemoCard>

      {/* ---- 规则类型一览（原 rules demo） ---- */}
      <DemoCard
        title="支持的规则类型"
        desc="四种内置规则类型覆盖常见禁用场景，同时支持自定义函数实现复杂逻辑。"
        full
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 14,
          }}
        >
          {[
            { type: "dayOfWeek", desc: "按星期禁用（0=周日，6=周六）", example: "values: [0, 6]" },
            {
              type: "range",
              desc: "日期区间禁用（含起止日）",
              example: 'start: "2026-10-01", end: "2026-10-08"',
            },
            {
              type: "before / after",
              desc: "某日期之前/之后全部禁用",
              example: 'date: "2026-01-01"',
            },
            {
              type: "custom",
              desc: "自定义函数，接收 dayMeta 返回 boolean",
              example: "fn: (dayMeta) => boolean",
            },
          ].map((r) => (
            <div key={r.type} className="rule-card">
              <div className="rule-card-title">{r.type}</div>
              <div
                style={{ fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.6, marginBottom: 6 }}
              >
                {r.desc}
              </div>
              <code
                style={{ fontSize: 11.5, fontFamily: "var(--font-mono)", color: "var(--ink-3)" }}
              >
                {r.example}
              </code>
            </div>
          ))}
        </div>
      </DemoCard>
    </div>
  );
}
