# @qingwu-ui/calendar

查看源码、反馈问题或参与贡献。 [GitHub](https://github.com/apricotdream/qingwu-ui) · [Gitee](https://gitee.com/apricotdream/qingwu-ui)

[青梧UI](https://github.com/apricotdream/qingwu-ui) 的 **自渲染日历组件** —— 框架无关，纯 DOM + CSS，零依赖。以**中国历法**为核心差异化：农历 / 节气 / 节日 / 黄历宜忌。

- **中国历法内建**：提供农历、二十四节气和黄历宜忌示意。放假调休数据由 [@qingwu-ui/holiday-data](https://www.npmjs.com/package/@qingwu-ui/holiday-data) 提供，并按年份标注公告来源和资料覆盖状态。
- **三种视图**：日 / 月 / 年切换，`今天` 快速回位；日期 + 时分秒选择
- **`dateOnly` 纯日期模式**：隐藏时间行，`onChange` 回发 `YYYY-MM-DD`（0.9.0 新增）
- **日期任务**：每个日期下方最多显示三条任务，点击日期可查看当天的完整列表。
- **无障碍内建**：全键盘导航（`←` / `→` 翻页、`Esc` / 遮罩关闭）、ARIA dialog 语义、焦点进出管理
- **开放扩展**：`DayMetaProvider` / `PanelProvider` 双接口，可追加或覆盖小字、角标与详情面板
- 锚定弹出动画，自动响应 `prefers-reduced-motion`

## 安装

```bash
npm install @qingwu-ui/calendar
```

## 使用

```ts
import { Calendar } from "@qingwu-ui/calendar";
import "@qingwu-ui/calendar/style.css";

const cal = new Calendar(document.getElementById("calendar")!, {
  selected: "2026-07-29",
  onChange: (date) => console.log("选中：", date),
});
```

## 日期任务

传入 `enableTasks: true` 开启日期任务。示例中的 12 月 10 日有五条任务，月历只显示「晨会同步」「日历评审」「交互联调」，日期详情显示全部五条。

```ts
import { Calendar, type CalendarTasks } from "@qingwu-ui/calendar";
import "@qingwu-ui/calendar/style.css";

const tasks: CalendarTasks = {
  "2026-12-10": [
    { title: "晨会同步", time: "09:30" },
    { title: "日历评审", time: "11:00" },
    { title: "交互联调", time: "14:00" },
    { title: "窄屏走查", time: "15:30" },
    { title: "验收反馈" },
  ],
};

new Calendar(document.getElementById("calendar")!, {
  selected: new Date(2026, 11, 10),
  dateOnly: true,
  enableTasks: true,
  tasks,
});
```

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `enableTasks` | `boolean` | `false` | 开启日格任务预览和日期详情中的任务列表。 |
| `tasks` | `CalendarTasks` | `{}` | 以 `YYYY-MM-DD` 为键，每个日期对应一个 `CalendarTask` 数组。 |
| `showDetailPanel` | `boolean` | `true` | 日期详情开启时可查看完整任务列表。关闭时，任务只在月历中预览。 |

每条任务必填 `title`，可选 `time`，格式为 24 小时制 `HH:mm`。有时间的任务按时间升序显示，无时间的任务排在当天末尾。`tasks` 由调用方提供，日历只负责展示。

[线上演示](https://apricotdream.github.io/qingwu-ui/demo/calendar-popup/) · [更新日志](https://github.com/apricotdream/qingwu-ui/blob/main/packages/calendar/ui/CHANGELOG.md)
