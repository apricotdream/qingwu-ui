# @qingwu-ui/upload

## 1.1.1

- 拖拽区主提示语根据上传框的内容宽度调整字号。

## 1.1.0

### Minor Changes

- 新增 `dropzoneStyle`，通过 `mobile` 和 `desktop` 分别设置上传框的 `border` 和 `aspectRatio`。单图预览沿用同一上传框的宽高比。
- 新增 `imageAspectRatio`，按 `[宽, 高]` 在压缩和上传前校验原图宽高比，覆盖本地选图、拖拽和 URL 导入。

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


## 0.6.1

### Patch Changes

- **@qingwu-ui/ai-editor**

  - 修复：Toast 提示默认内置 `@qingwu-ui/toast` 渲染（不再静默丢弃），新增 `setToastProvider()` 全局替换与 `onToast` 实例级覆盖，并支持 `maxLines` / `duration` 透传
  - 新增：删除确认开放 `setConfirmProvider()` 覆盖接口，默认仍用内置项目 `DeleteConfirmDialog`，6 处删除流程（图片/视频/音频/附件/代码块/表格）统一生效
  - 修复：MD 导入选择兜底由原生 `window.confirm` 改为内置项目风格弹窗（渲染/附加/取消），取消不再误附加
  - 修复：Obsidian 粘贴本地路径图片/视频警告改走统一 toast 通道
  - 新增：图片加载失败（本地路径/远程加载失败）占位支持右上角删除按钮（带确认弹窗）

  **@qingwu-ui/upload**

  - 修复：依赖对齐 `@qingwu-ui/button` `^0.5.0` → `^0.6.0`

## 0.6.0

### Patch Changes

- 版本统一对齐 0.6.0（无功能变更；`@qingwu-ui/tag-input` 随本版首次发布）

## 0.5.0

### Minor Changes

- 新增 **URL 导入** 功能（dropzone 形态）：从 URL 批量导入图片

  - 支持多行批量导入，协议白名单仅 http/https/data，非法协议与格式错误给出中文提示
  - 导入前 HEAD 预检 Content-Length 超限拦截，不支持的协议按 GET 降级；单次请求超时 `urlImportTimeout`（默认 10000ms）可配
  - 按文件头签名（magic bytes）识别真实图片格式（PNG/JPEG/GIF/BMP/WebP/AVIF/SVG），后缀不再可信，作为 accept 校验 / 命名 / 压缩判断的权威依据
  - 新增 `source`（local/url）与 `originalUrl` 字段；无预览的失败条目以占位符展示
  - 新增 `urlImport` / `urlImportTimeout` 配置项与对应样式

### Patch Changes

- Updated dependencies
  - @qingwu-ui/button@0.5.0

## 0.4.0

### Minor Changes

- - `@qingwu-ui/upload` 新增 `supportedFormats` 属性：图片格式白名单（无点扩展名），指定后映射为 input accept 并驱动拖拽区提示文案；不传默认全支持（原行为不变）
  - 图片上传支持 AVIF：`@qingwu-ui/upload` 拖拽区提示文案、editor 图片上传对话框白名单与文案补充 avif（editor 其余图片识别路径早已支持）

### Patch Changes

- 版本统一对齐至 0.4.0
- Updated dependencies
  - @qingwu-ui/button@0.3.2

## 0.3.1

### Patch Changes

- 版本统一对齐 0.3.1。工程级更新：发版流程接入 `bun run publish-check` 产物校验门禁（workspace 依赖残留 / CHANGELOG 版本一致 / exports 产物齐全）；新增 Playwright e2e（拖拽上传、压缩产出 WebP/AVIF、单张限制、按钮触发、真实上传）；README 同步 0.3.0 状态与 upload 组件文档。
- Updated dependencies
  - @qingwu-ui/button@0.3.1

## 0.3.0

### Minor Changes

- 新增 @qingwu-ui/upload 图片上传组件：拖拽/按钮两种触发形态（trigger 复用 @qingwu-ui/button）、独立进度条、客户端压缩（原图/WebP/AVIF 按配置多份输出、AVIF 不支持时自动降级 WebP/PNG）、内置 XHR 上传与可插拔自定义上传函数、数量/大小/类型校验。

### Patch Changes

- Updated dependencies
  - @qingwu-ui/button@0.3.0
