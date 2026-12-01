# @qingwu-ui/button

## 1.1.0

- 新增 `celebration` 选项，可在视口中央播放礼花、烟花或组合动效。动画使用浏览器顶层显示，播放结束后执行点击回调。

## 1.0.0

### 首个稳定版（GA）

- 结束 0.9.x beta 系列，发布首个稳定正式版。API 在 0.9 beta 期间已收敛，1.0.0 与最新 beta 保持兼容，无破坏性变更。
- 尺寸单位以 rem 为主：间距、字号、控件尺寸跟随浏览器字号设置；弹层与全屏高度使用 dvh/svh，适配移动端工具栏；大标题用 clamp 平滑缩放；贴边元素避让刘海与底部安全区。

## 0.9.0-beta.1
### Patch Changes

- 尺寸单位改为 rem 为主：间距、字号、控件尺寸跟随浏览器字号设置；弹层与全屏高度改用 dvh/svh，适配移动端浏览器工具栏；大标题用 clamp 随屏幕宽度平滑缩放；贴边元素避开刘海与底部安全区。

## 0.9.0-beta
### Minor Changes

- 版本统一对齐 0.9.0（无功能变更；首次以 @qingwu-ui scope 发布，@qingwu → @qingwu-ui 品牌迁移）

## 0.8.0

### Minor Changes

- 版本统一对齐 0.8.0（无功能变更；所有 @qingwu 包版本对齐）


## 0.6.0

### Patch Changes

- 版本统一对齐 0.6.0（无功能变更；`@qingwu-ui/tag-input` 随本版首次发布）

## 0.5.0

### Minor Changes

- 版本统一对齐 0.5.0（无功能变更；repository/homepage/bugs 统一为 apricotdream/qingwu-ui）

## 0.4.0

### Patch Changes

- 版本统一对齐至 0.4.0

## 0.3.1

### Patch Changes

- 版本统一对齐 0.3.1。工程级更新：发版流程接入 `bun run publish-check` 产物校验门禁（workspace 依赖残留 / CHANGELOG 版本一致 / exports 产物齐全）；新增 Playwright e2e（拖拽上传、压缩产出 WebP/AVIF、单张限制、按钮触发、真实上传）；README 同步 0.3.0 状态与 upload 组件文档。

## 0.3.0

### Minor Changes

- 版本统一对齐 0.3.0，API 完全兼容。按钮样式现随 `@qingwu-ui/upload` 的 style.css 合并导出（upload 按钮触发形态无需单独引入 `@qingwu-ui/button/style.css`）。

## 0.2.0

### Minor Changes

- 首个公开版本 0.2.0。青梧 UI 通用按钮 —— 胶囊形（pill）风格，`default` / `primary` / `amber` / `icon` 四种变体，纯 DOM + CSS 实现，零依赖、框架无关。样式经 `@qingwu-ui/button/style.css` 子路径单独导出。
