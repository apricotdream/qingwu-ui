# @qingwu-ui/select

## 1.0.1

### 修复

- 为每个下拉实例生成独立的选项 ID，并通过 `aria-controls` 关联触发器和面板。使用键盘切换选项时，辅助技术可识别正确的面板和选项。

## 1.0.0

### 首个稳定版（GA）

- 结束 0.9.x beta 系列，发布首个稳定正式版。API 在 0.9 beta 期间已收敛，1.0.0 与最新 beta 保持兼容，无破坏性变更。
- 尺寸单位以 rem 为主：间距、字号、控件尺寸跟随浏览器字号设置；弹层与全屏高度使用 dvh/svh，适配移动端工具栏；大标题用 clamp 平滑缩放；贴边元素避让刘海与底部安全区。

## 0.9.0-beta.5
### Patch Changes

- 尺寸单位改为 rem 为主：间距、字号、控件尺寸跟随浏览器字号设置；弹层与全屏高度改用 dvh/svh，适配移动端浏览器工具栏；大标题用 clamp 随屏幕宽度平滑缩放；贴边元素避开刘海与底部安全区。

## 0.9.0-beta.4
### Patch Changes

- 修复 0.9.0-beta.3 高度钳制的两处回归：① 自然高度误用 `offsetHeight`（被 CSS `max-height:320` 钳住，24 项测成 320 致翻转判断失真），改 `scrollHeight` 取内容全高；② `position()` 临时把 `maxHeight` 置 `none` 会瞬时展开列表、浏览器把 `scrollTop` 钳回 0，而 position 挂在 window scroll 捕获监听上，列表内滚动反复触发致永远滚不动；chrome 改由 `panelH - list.clientHeight` 计算。无头实测 700/400 视口下滚到底 23:00 均可达

## 0.9.0-beta.3
### Patch Changes

- 浮层高度钳制视口可用空间：24 项长列表（如整点小时选择）在矮视口 / 触发器近底时此前只做上下翻转不钳高，面板伸出屏幕致末项物理不可达；现按展开方向将列表 `max-height` 钳到可用空间、内部滚动承接，极端矮视口保底 120px；补矮视口钳制 / 充足空间不钳制两个定位测试

## 0.9.0-beta.2
### Patch Changes

- 选项列表滚动条默认隐藏、hover 显示细滚动条：面板开 / 关的 scale+opacity 动画期滚动条在 GPU 合成下会闪现；滚轮 / 触摸滚动不受影响

## 0.9.0-beta.1
### Minor Changes

- 新增 `frosted` 选项（默认 `true`）：面板半透明磨砂质感（半透明底 + `backdrop-filter` 毛玻璃）；设为 `false` 回退不透明实体面板。`update({ frosted })` 可动态切换
- 演示页 `demo.html`：磨砂面板 vs 不透明面板 + 切换按钮（`bun run build:browser` 后打开）

## 0.9.0-beta
### Minor Changes

- 版本统一对齐 0.9.0（无功能变更；首次以 @qingwu-ui scope 发布，@qingwu → @qingwu-ui 品牌迁移）

## 0.8.0

### Minor Changes

- 版本统一对齐 0.8.0（无功能变更；所有 @qingwu 包版本对齐）


## 0.7.0

### Minor Changes

- **首发**：框架无关下拉选择器（`@qingwu-ui/select`）
  - 单选 · 手风琴错峰展开动画（选项像琴键逐项按下，向上展开反向级联）
  - 选项禁用（置灰、点击无效、键盘导航跳过）+ 整体禁用
  - 向上/向下自适应翻转（贴近视口底边自动向上弹）
  - 选项数超过 `maxStagger`（默认 12）自动降级为整体淡入
  - 键盘导航（↑↓ Home End Enter Esc Tab）+ 完整 ARIA combobox/listbox/option

### Patch Changes

- **悬浮反馈升级**：选项悬浮时「底色 + 轻微上浮 + 右侧 `›` 箭头」；选中项悬浮放大对勾。悬浮改为纯 `:hover` 视觉（跟手不粘滞），不再写死键盘焦点态 `is-active`（键盘导航才更新）
- 错峰动画结束帧不再锁定 transform，避免覆盖悬浮上浮效果
