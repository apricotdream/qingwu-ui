# @qingwu-ui/loading

框架无关的加载动画。任务完成时，圆底红色状态章落下并回弹，默认印文为「通过」。

## 安装

```bash
npm install @qingwu-ui/loading
```

## 快速上手

```html
<div id="loading-area" style="position: relative; min-height: 260px;"></div>
```

```ts
import { Loading } from "@qingwu-ui/loading";
import "@qingwu-ui/loading/style.css";

const loading = new Loading(document.querySelector<HTMLElement>("#loading-area")!, {
  position: "bottom-right",
  stampText: "校验通过",
  waitForStamp: true,
});

async function submit() {
  loading.start();
  await saveChanges();
  if (await loading.finish()) showNextStep();
}
```

加载图形和完成章共用定位容器。容器需要有可用高度，并设置 `position: relative`。界面卸载时调用 `loading.destroy()`。

## 配置

| 属性 | 默认值 | 说明 |
| --- | --- | --- |
| `position` | `bottom-right` | 将 `top`、`middle`、`bottom` 与 `left`、`center`、`right` 组合，得到九个位置。可用 `setOptions({ position })` 即时切换。 |
| `stampText` | `通过` | 自定义印文。空白印文恢复默认，短文字更易辨认。 |
| `waitForStamp` | `false` | 开启后，`finish()` 等盖章动画完成才返回 `true`。关闭时立即返回，盖章仍会播放。 |
| `graphic` | `split` | `split` 为圆形拆合，`orbit` 为双点环绕。 |
| `caption` | `正在加载，请稍候…` | 加载提示文字，传入空字符串可隐藏。 |
| `captionAnimation` | `typewriter` | 支持 `typewriter`、`fade` 和 `static`。 |
| `onProgress` | — | 可选进度回调，传入当前加载循环内的毫秒数。 |

在等待期间调用 `start()` 或 `destroy()` 会取消当前盖章，`finish()` 返回 `false`。启用系统减少动态效果时，组件直接展示状态章并继续。组件也提供 `play()`、`pause()` 和 `seek(elapsedMs)` 控制加载预览。
