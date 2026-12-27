# @qingwu-ui/cascader

青梧 UI 的 TypeScript 级联下拉框。可独立使用，无运行时依赖。

[在线演示](https://apricotdream.github.io/qingwu-ui/demo/cascader/) · [更新日志](https://github.com/apricotdream/qingwu-ui/blob/main/packages/cascader/CHANGELOG.md) · [源码](https://github.com/apricotdream/qingwu-ui/tree/main/packages/cascader)

## 安装

```bash
npm install @qingwu-ui/cascader
```

## 快速开始

在页面中放置 `<div id="region"></div>`，然后在挂载后创建实例。

```ts
import { Cascader } from "@qingwu-ui/cascader";
import "@qingwu-ui/cascader/style.css";

const root = document.getElementById("region")!;
const cascader = new Cascader(root, {
  placeholder: "请选择配送区域",
  multiple: true,
  expandTrigger: "hover",
  maxTagCount: "responsive",
  showCheckedStrategy: Cascader.SHOW_CHILD,
  defaultValue: [["zj", 1]],
  options: [
    {
      label: "浙江省",
      value: "zj",
      children: [
        { label: "杭州市", value: 1 },
        { label: "宁波市", value: 2 },
      ],
    },
    { label: "江苏省", value: "js", isLeaf: false },
  ],
  async loadData(path) {
    if (path[0]?.value !== "js") return [];
    return [
      { label: "南京市", value: 1 },
      { label: "苏州市", value: 2 },
    ];
  },
  onChange: (paths) => console.log(paths),
});
```

选择「浙江省 / 杭州市」和「江苏省 / 南京市」后，多选回调会收到 `[["zj", 1], ["js", 1]]`。路径保留原始值类型。单选时返回一条路径，清空返回 `null`。多选清空返回 `[]`。

## 展开延迟

从 1.1.0 起，点击默认等待 **100 毫秒**，悬停默认等待 **220 毫秒**。悬停模式下直接点击仍使用点击延迟。要恢复点击即展开的行为，可设置 `expandDelay: 0`。

```ts
cascader.update({ expandDelay: 150 }); // 点击和悬停都等待 150 毫秒
cascader.update({ expandDelay: 0 });   // 立即展开
```

等待期间保留当前列，切换父项只会为最后一项触发展开。鼠标提前移出会取消悬停展开。勾选、选择末级选项和键盘展开即时生效。

## 异步加载

有静态子项时填写 `children`。需要按需加载时，省略 `children` 并设置 `isLeaf: false`。`loadData` 收到从根到当前项的选项数组，返回下一级选项。示例中的返回值可以替换为接口请求。

同一节点加载期间不会重复请求，成功后缓存结果。请求失败可点击重试。展开延迟只影响尚未发起的请求，已发出的请求不会中止。替换 `options` 或 `loadData` 会重建选项树并清除缓存。

## 配置

| 属性 | 默认值 | 说明 |
| --- | --- | --- |
| `options` | 必填 | `CascaderOption[]`，每项包含 `label` 和字符串或数字类型的 `value`，可选 `children`、`isLeaf`、`disabled` |
| `expandTrigger` | `"click"` | 设为 `"hover"` 可在鼠标悬停时展开 |
| `expandDelay` | 按触发方式决定 | 延迟毫秒数，同时覆盖点击和悬停的默认值 |
| `loadData` | 无 | `(path: CascaderOption[]) => Promise<CascaderOption[]>` |
| `multiple` | `false` | 开启多选，勾选父项联动可选子项 |
| `showCheckedStrategy` | `Cascader.SHOW_PARENT` | 全选时合并为父路径。使用 `Cascader.SHOW_CHILD` 保留各子路径，影响标签和返回值 |
| `maxTagCount` | `"responsive"` | 自动折叠多选标签，也可指定显示数量 |
| `value` | 未传入 | 构造时传入即启用受控模式，通过 `update({ value })` 同步显示 |
| `defaultValue` | 无选中项 | 非受控初始值，单选传路径，多选传路径数组 |
| `placeholder` | `"请选择"` | 空值提示文字 |
| `disabled` | `false` | 禁用整个组件 |
| `defaultOpen` | `false` | 初始化时展开面板 |
| `onChange` | 无 | 接收用户操作后的选中值 |
| `onOpenChange` | 无 | 接收面板是否展开的布尔值 |

## 实例

调用 `open()`、`close()` 控制面板，读取 `value`、`expanded` 获取选中值和展开状态。`update(patch)` 可更新选项、受控值和延迟等配置。更新值不会触发 `onChange`。卸载时调用 `destroy()` 清理监听器和待执行的展开任务。
