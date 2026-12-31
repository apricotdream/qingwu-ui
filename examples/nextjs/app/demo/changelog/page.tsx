import Link from "next/link";

/* 版本数据：新版本在上 */
const VERSIONS = [
  {
    version: "1.1.0",
    date: "2026-12-31",
    tag: "tokens",
    changes: [
      {
        type: "feat",
        text: "新增五档流式字号变量，从 --qw-text-fluid-lg 到 --qw-text-fluid-4xl，保留原有常规字号。",
      },
    ],
  },
  {
    version: "1.0.2",
    date: "2026-12-31",
    tag: "carousel",
    changes: [
      {
        type: "improve",
        text: "主标题、副标题和描述随视口宽度平滑缩放，修复主标题在 48rem 断点处突然变大的问题。",
      },
    ],
  },
  {
    version: "1.5.1",
    date: "2026-12-31",
    tag: "ai-editor",
    changes: [
      {
        type: "improve",
        text: "应用标题和正文中的一至三级标题随视口宽度平滑缩放，保留桌面端最大字号。",
      },
    ],
  },
  {
    version: "1.4.2",
    date: "2026-12-31",
    tag: "calendar",
    changes: [
      {
        type: "improve",
        text: "农历、节日和节气标题根据详情栏可用宽度调整字号，日期网格保持原有字号。",
      },
    ],
  },
  {
    version: "1.1.1",
    date: "2026-12-31",
    tag: "upload",
    changes: [{ type: "improve", text: "拖拽区主提示语根据上传框的内容宽度调整字号。" }],
  },
  {
    version: "1.0.1",
    date: "2026-12-31",
    tag: "confirm",
    changes: [
      { type: "improve", text: "确认框标题随视口宽度调整字号，连续长文本可在面板内换行。" },
    ],
  },
  {
    version: "1.0.2",
    date: "2026-12-31",
    tag: "avatar",
    changes: [{ type: "improve", text: "头像编辑面板标题随视口宽度平滑缩放。" }],
  },
  {
    version: "1.1.1",
    date: "2026-12-31",
    tag: "notifications",
    changes: [
      { type: "improve", text: "通知面板标题随视口宽度平滑缩放，消息列表和未读数保持原有字号。" },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-28",
    tag: "notifications",
    changes: [
      {
        type: "feat",
        text: "通知铃铛新增未读数和「全部已读」。清除未读标记后，消息保留在列表中，面板保持展开。",
      },
      {
        type: "improve",
        text: "未读消息以浅红底和红点标识。点击单条消息即可标为已读，铃铛红点和未读数同步更新。",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-27",
    tag: "cascader",
    changes: [
      {
        type: "feat",
        text: "级联下拉框新增 expandDelay。点击默认等待 100 毫秒，悬停默认等待 220 毫秒。设为 0 可立即展开。",
      },
      {
        type: "improve",
        text: "等待期间快速切换父项，只展开并加载最后一项。勾选和键盘展开仍即时生效。",
      },
    ],
  },
  {
    version: "1.5.0",
    date: "2026-12-27",
    tag: "ai-editor",
    changes: [
      {
        type: "feat",
        text: "从顶部工具栏或 / 菜单插入表格。点击单元格后，可增删行列、切换表头、合并或拆分单元格。",
      },
      {
        type: "feat",
        text: "在空行输入 1 至 6 个全角井号「＃」后按回车，可创建对应级别的标题。",
      },
      {
        type: "fix",
        text: "选区高亮不再延续到新输入的文字或下一段。普通段落中按 Tab 插入制表符，焦点留在编辑器内。",
      },
      {
        type: "fix",
        text: "修复切换全屏时图片预览被遮挡或意外关闭的问题。",
      },
    ],
  },
  {
    version: "1.4.1",
    date: "2026-12-13",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "AI 编辑器将 DOMPurify 的最低版本提高到 3.5.1。已有项目请同步检查锁文件中的 markdown-it 和 undici 版本。",
      },
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-13",
    tag: "ai-editor",
    changes: [
      {
        type: "feat",
        text: "AI 编辑器新增 allowManualListNumber 属性，默认关闭。开启后，在段落或有序列表项开头输入「2. 」即可从 2 开始编号，回车后从 3 继续。",
      },
      {
        type: "fix",
        text: "修复选中列表首项或整组后按 Tab 导致焦点跳出编辑器的问题，以及有序列表徽标忽略起始序号的问题。",
      },
    ],
  },
  {
    version: "1.4.1",
    date: "2026-12-06",
    tag: "calendar",
    changes: [
      {
        type: "improve",
        text: "补充日历任务的 README 示例、属性和排序说明，npm 安装包随附更新日志。",
      },
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-06",
    tag: "calendar",
    changes: [
      {
        type: "feat",
        text: "日历新增日期任务。开启 enableTasks 后，每个日期下方最多显示三条任务，点击日期可在详情中查看完整列表。",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-12-01",
    tag: "loading",
    changes: [
      {
        type: "feat",
        text: "新增加载与盖章动画。加载和盖章默认显示在右下角，可切换到九个位置。印文默认「通过」，可自定义。开启 waitForStamp 后，盖章播完才进入下一步。",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-11-29",
    tag: "tiptop",
    changes: [
      {
        type: "feat",
        text: "新增 Tiptop 漫画气泡，支持悬停、键盘聚焦和点按固定。气泡可按容器可用空间自动上下翻转，也可固定方向。默认逐字显示，可切换淡入或关闭动画。",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-11-29",
    tag: "modal",
    changes: [
      {
        type: "feat",
        text: "新增 Modal 模态框。从触发元素展开，关闭时收回并恢复焦点。头部和底部固定，中间内容独立滚动，支持响应式布局、隐藏滚动条与透明遮罩。",
      },
      {
        type: "feat",
        text: "支持独立自定义头部与底部的内容、对齐和排列方向，也可随时隐藏或恢复。设置 disabled 会关闭已打开的弹窗并阻止再次打开，恢复后可继续使用。",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-11-22",
    tag: "upload",
    changes: [
      {
        type: "feat",
        text: "新增 dropzoneStyle，可分别设置桌面和移动端上传框的边框与宽高比。imageAspectRatio 在压缩和上传前校验原图比例，覆盖选图、拖拽和 URL 导入。",
      },
    ],
  },
  {
    version: "1.3.0",
    date: "2026-11-20",
    tag: "ai-editor",
    changes: [
      {
        type: "feat",
        text: "AI 编辑器新增上标备注。选中文字后，从气泡菜单的「更多 → 上标备注」添加、修改或删除。悬停或轻触数字上标查看说明，浮层在编辑区边缘自动避让。",
      },
      {
        type: "improve",
        text: "HTML 导出保留可离线查看的上标；Markdown、TXT、Word 和 PDF 把备注写在原文后的括号里，JSON 保留备注结构供重新导入。",
      },
    ],
  },
  {
    version: "1.3.0",
    date: "2026-11-19",
    tag: "calendar",
    changes: [
      {
        type: "improve",
        text: "日历新增范围背景标记与日期记事，保留节日名称和休／工角标。记事在确认时统一提交并触发回调，取消时丢弃草稿；同月选择和编辑只更新相关日期格。",
      },
    ],
  },
  {
    version: "1.2.2",
    date: "2026-11-19",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "修复手输反引号后的行内代码显示和 Lenis 页面中的语言列表滚动，补齐 CSS、Markdown 等代码块高亮样式。",
      },
    ],
  },
  {
    version: "1.2.1",
    date: "2026-11-19",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "正文链接使用强调色和常驻下划线，修复复制或粘贴长链接时编辑气泡提前关闭的问题。",
      },
    ],
  },
  {
    version: "1.2.0",
    date: "2026-11-17",
    tag: "ai-editor",
    changes: [
      {
        type: "feat",
        text: "HTML 和 Markdown 支持下载内嵌正文图片的单文件，新增 Word 导出，可在同一份文档中编辑文字和图片。",
      },
    ],
  },
  {
    version: "1.1.10",
    date: "2026-11-16",
    tag: "ai-editor",
    changes: [{ type: "fix", text: "修复任务列表中复选框与正文分行，长文本可在复选框右侧换行。" }],
  },
  {
    version: "1.1.9",
    date: "2026-11-10",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "改善思考耗尽输出额度时的提示，思考过程与正文分别流式展示。未选中文字时，AI 操作可读取保留结构的完整 Markdown。",
      },
    ],
  },
  {
    version: "1.1.2",
    date: "2026-11-06",
    tag: "holiday-data",
    changes: [{ type: "improve", text: "同步已公布的 2027 年放假调休安排和公告来源。" }],
  },
  {
    version: "1.1.8",
    date: "2026-10-31",
    tag: "ai-editor",
    changes: [{ type: "fix", text: "修复中文加粗解析，统一标题层级和字数展示。" }],
  },
  {
    version: "0.1.0-beta.0",
    date: "2026-10-30",
    tag: "flowchart",
    changes: [
      {
        type: "feat",
        text: "新增 Flowchart 测试版，从 JSON 节点、连线生成支持分支与汇合的流程图，提供商务和手绘样式、六种节点形状，以及缩放、折叠和节点定位。",
      },
    ],
  },
  {
    version: "1.2.0",
    date: "2026-10-25",
    tag: "calendar · holiday-data",
    changes: [
      {
        type: "improve",
        text: "新增 @qingwu-ui/holiday-data 1.1.1：1998—2026 年覆盖状态与可核实历史安排（1998—2000 缺失，2001、2003 部分收录），以及附来源的节日介绍、渊源及习俗；calendar 默认可选接入，支持自带 JSON、独立 /core 入口及主动加载在线数据，演示页同步展示来源和数据更新时间",
      },
    ],
  },
  {
    version: "1.1.3",
    date: "2026-10-25",
    tag: "calendar",
    changes: [
      {
        type: "fix",
        text: "calendar 修复窄屏日期列和时间操作区溢出、浮层被宿主裁切及尺寸变化后定位失效；详情侧栏空间不足时改为可关闭的面板内覆盖，改善弹窗滚动和底部操作可达性",
      },
      {
        type: "improve",
        text: "calendar 统一输入框、标题、日期数字、节假日角标和主题色选中态，优化确认按钮、明暗主题对比度及移动端间距",
      },
    ],
  },
  {
    version: "1.1.7",
    date: "2026-10-24",
    tag: "ai-editor · calendar · carousel · search",
    changes: [
      {
        type: "fix",
        text: "ai-editor 修复标题样式及回车失效，优化图片附件间距、响应式气泡菜单、插入后光标和列表、引用交互；支持 Ctrl+Enter 退出标题，Markdown 导出携带资源，PDF 展示图片与附件名称",
      },
      {
        type: "fix",
        text: "组件安全修复：加强编辑器内容清洗、剪藏来源校验、S3 资源归属和预览代理防护；calendar 1.1.2、carousel 1.0.1、search 1.0.1 修复 HTML 注入及危险链接问题，并升级相关依赖",
      },
    ],
  },
  {
    version: "1.1.6",
    date: "2026-10-24",
    tag: "ai-editor",
    changes: [
      {
        type: "improve",
        text: "ai-editor 引用块（Markdown `>`）样式改版：圆角卡片 + 青色左竖条 + 浅青底 + 青色斜体文字，替换 tailwind typography 默认的灰色竖条与引号样式；暗色模式同步适配（青色半透明底 + 浅青文字），编辑态与只读态一致",
      },
    ],
  },
  {
    version: "1.1.3",
    date: "2026-10-22",
    tag: "ai-editor",
    changes: [
      {
        type: "improve",
        text: "ai-editor Mermaid 图表渲染引擎由 beautiful-mermaid 切换为 pele（obsidianmd/pele，MIT、零运行时依赖）：渲染器体积减小近一半（gzip 475KB → 254KB），加载更快；支持图表从 6 种扩展到 32 种，新增甘特图、饼图、思维导图、看板、时间线等；明暗主题改为 CSS 变量驱动，切换主题无需重新渲染。原有 Mermaid 语法、存量文档与「mermaid」代码块标识完全兼容，语法错误仍显示带行号的错误提示",
      },
      {
        type: "improve",
        text: "缩放灯箱内的图表改为独立注入 pele 主题变量：灯箱 portal 到 body 拿不到编辑器暗色上下文，现单例维护青梧青色强调与明暗配色，滚轮缩放、拖拽平移、Esc 关闭等交互不变",
      },
    ],
  },
  {
    version: "1.1.2",
    date: "2026-10-20",
    tag: "ai-editor · calendar",
    changes: [
      {
        type: "fix",
        text: "calendar 1.1.1 修复 1.1.0 官方包缺少 dist 的问题：日历包位于 packages/calendar/ui 嵌套目录，发布流程只构建了 packages/* 顶层包，CI 检出后没有产物，tarball 里只有 LICENSE / README / package.json。现在 release 构建覆盖所有嵌套工作区包，publish-check 也会扫描 packages/*/ui 并在产物缺失时阻断发布",
      },
      {
        type: "improve",
        text: "ai-editor 分隔线改为深青色渐变（3px 高），明暗模式下都更清晰，不再使用浏览器默认的浅灰细线；编辑器演示页新增「公式入口」提示，说明输入 / 后选择行内公式或块级公式",
      },
      {
        type: "improve",
        text: "移除独立的 LaTeX 公式演示页，公式用法统一收进「AI Editor 编辑器」演示页的提示卡与 README",
      },
    ],
  },
  {
    version: "1.1.1",
    date: "2026-10-20",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "ai-editor 修复逐行输入多行块级公式（$$ / 换行 / 公式内容 / 换行 / $$）后不渲染的问题：闭合的 $$ 出现后会自动把连续段落转换为块级公式；单行 $$...$$、粘贴与 Markdown 导入不受影响",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-10-19",
    tag: "calendar · ai-editor",
    changes: [
      {
        type: "feat",
        text: "ai-editor 新增 LaTeX 公式：行内 `$...$` / 块级 `$$...$$` 直接输入即可用 KaTeX 渲染，也可从斜杠菜单插入；点击公式打开浮层编辑并实时预览，Markdown 导入导出保留原始 TeX 源码",
      },
      {
        type: "feat",
        text: "ai-editor 的 Mermaid 图表改用青梧品牌主题：青色强调、透明底、自动跟随明暗模式，图表输出改为独立卡片外观",
      },
      {
        type: "feat",
        text: "ai-editor Mermaid 图表支持点击放大：灯箱内可放大 / 缩小 / 重置、滚轮缩放、拖拽平移、双击在 100% 与 200% 间切换，Esc 关闭",
      },
      {
        type: "feat",
        text: "日历支持「未选中」状态：setSelectedDate() 传空字符串 / null / undefined 即清空选中值 —— 输入框变空、日期网格与年份/月份视图都不高亮、详情侧栏收起，getSelectedDate() 返回空字符串；非空但非法的日期串仍按原样忽略，不会抹掉已有选中值",
      },
      {
        type: "feat",
        text: "面板打开期间外部赋值（含清空）同步成为新的回滚基准：之后按「取消」回到的是这次赋的值而非打开面板前的旧值；清空或重新选中后详情侧栏展开状态同步刷新。演示页新增「清空选中（未选中状态）」场景卡",
      },
      {
        type: "fix",
        text: "日历修复给 selected 传带时分秒的日期（如 2026-08-15 12:34:56）时，输入框与 getSelectedDate() 一律显示/回发 00:00:00 的问题：时分秒改从 selectedTime 读取（selected 只承载日期）",
      },
      {
        type: "fix",
        text: "日历修复纯日期串（2026-08-15）的时区假值：字符串被 Date 按 UTC 解析后本地读时分秒会得到 08:00 这类值，现在只有输入里显式写了 HH:mm[:ss] 才采用，纯日期串与未传 selected 一律按 00:00:00",
      },
      {
        type: "fix",
        text: "修正未选中状态下 syncInput() 读取空日期、往输入框写出 NaN 的问题：统一走 getSelectedDate()，未选中即写入空串（calendar 1.1.0）",
      },
    ],
  },
  {
    version: "1.0.3",
    date: "2026-10-15",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "代码块「折叠」此前从未真正生效：折叠只切换了代码区 `.cb-code-area` 的 class，而 React 外壳与代码区并非父子关系（外壳挂在 reactHost > .react-renderer 内，代码区是其叔父节点），parentElement.querySelector 永远匹配不到，于是点折叠只换图标、代码块纹丝不动。现改为在 NodeView 外层 `.code-block-node-view` 上切换折叠态",
      },
      {
        type: "fix",
        text: "折叠改为真实收缩：代码区由 flex 改 grid（grid-template-rows 1fr→0fr），新增 `.cb-code-inner` 以 min-height:0 + overflow:hidden 让网格轨道能收为 0。折叠后代码区高度归零、后续内容上移，展开时再向下推开（0.3s 过渡）",
      },
      {
        type: "feat",
        text: "折叠态新增语言胶囊：顶栏收成完整圆角容器，在原语言触发器位置渲染「语言图标 + 名称 + 展开箭头」，点击即展开；操作按钮折叠态常驻可见；mermaid 图表输出随折叠一并收起（ai-editor 1.0.3）",
      },
    ],
  },
  {
    version: "1.0.2",
    date: "2026-10-11",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "ai-editor 修复代码块处于选中（NodeSelection）状态时打开 AI 助手「自定义指令」，在指令输入框中按 Backspace 删字会误弹「确认删除代码块」的问题：删除确认的 keydown 监听原先挂在 window 捕获阶段、只判断代码块是否选中，不看焦点归属；现改为仅当焦点位于编辑区内才拦截。附件节点的同类 Backspace/Delete 监听一并加上相同守卫（包版本 1.0.1/1.0.2，1.0.2 仅同步编辑器内更新日志）",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-10-11",
    tag: "全家桶首个稳定版（GA）",
    changes: [
      {
        type: "feat",
        text: "结束 0.9.x beta 系列，17 个包统一发布首个稳定正式版：tokens、select、button、upload、calendar、search、action-menu、notifications、carousel、confirm、skeleton、toast、tag-input、avatar、scroll-fab、text-layout、ai-editor。API 与最新 beta 保持兼容，无破坏性变更（各包版本 1.0.0）",
      },
      {
        type: "feat",
        text: "尺寸单位以 rem 为主：间距、字号、控件尺寸跟随浏览器字号设置；弹层与全屏高度使用 dvh/svh，适配移动端工具栏；大标题用 clamp 平滑缩放；贴边元素避让刘海与底部安全区",
      },
      {
        type: "feat",
        text: "文档站演示体系统一为 Playground 范式：每个组件页提供可实时调整的属性控制台（应用 / 重置 / live 更新）与 HTML / Vue / React 三框架代码，HTML 片段存盘即可在浏览器直接打开运行",
      },
    ],
  },
  {
    version: "0.9.0-beta.22",
    date: "2026-09-29",
    tag: "notifications",
    changes: [
      {
        type: "fix",
        text: 'notifications 修复左侧徽标（glyph）传入长文本（如 "system"）时溢出 30px 方块、与右侧标题重叠错位：纯拉丁不超过 2 字符大写保留（"ai"→"AI"），超长取首字母（"system"→"S"），中日韩及混合文本取首字符（"系统消息"→"系"）；补充溢出兜底样式，拉丁字符改用 UI 字体（楷体拉丁字形怪异），完整值经 title 属性悬停可见（包版本 0.9.0-beta.2）',
      },
    ],
  },
  {
    version: "0.9.0-beta.21",
    date: "2026-09-28",
    tag: "scroll-fab",
    changes: [
      {
        type: "fix",
        text: "scroll-fab 修复键盘语义错误：Enter/Space 不再翻转模式，改为执行当前模式动作（走浏览器原生按钮激活，与鼠标点击同一路径）；双模式下新增方向键翻转（ArrowUp=返回顶部 / ArrowDown=滚动到底），preventDefault 只翻转不滚页、同方向不重复触发，单模式方向键不响应（包版本 0.9.0-beta.3）",
      },
      {
        type: "feat",
        text: "scroll-fab 新增显隐配置：showThreshold（默认 0 行为不变）——scrollPos 未越过阈值按钮隐藏、不打扰首屏，跨越即时显隐且不影响进行中动画与模式；modes——初始模式取数组首项、规范化去重过滤、空配置抛 TypeError，单模式无绕环/描边、静态 aria、图标按唯一模式方向（包版本 0.9.0-beta.3）",
      },
      {
        type: "feat",
        text: "scroll-fab 新增 onScroll(pct)：0..1 小数滚动进度，rAF 节流一帧一吐，按钮隐藏期间照吐，构造完成与 refresh() 后各补发一次；演示页新增「单模式 + 阈值显隐」卡片并实时显示百分比（包版本 0.9.0-beta.3）",
      },
    ],
  },
  {
    version: "0.9.0-beta.20",
    date: "2026-09-28",
    tag: "scroll-fab",
    changes: [
      {
        type: "feat",
        text: "scroll-fab 新增 Lenis 平滑滚动可插拔后端：lenis option 三态——传宿主已有 Lenis 实例则复用（组件不销毁）、true / 配置对象在首次点击时动态 import('lenis') 自建、缺省 / false 沿用内置 rAF；lenis 为 optional peerDependency，未安装静默回退、主包零增长。自建实例强制 smoothWheel:false（只驱动按钮程序滚动、不劫持宿主滚轮），target 容器自动映射为 Lenis wrapper，保留 wheel / touch / keydown 打断与懒加载到底追击语义，新增 onLenisReady 回调抛出内部实例（包版本 0.9.0-beta.2）",
      },
      {
        type: "feat",
        text: "scroll-fab 新增异形形状 shape: { viewBox?, fill, outline, outlineTransform? }：双 path 保证进度描边沿外扩轮廓完全包裹形状外缘（单 path 描边居中必有一半压进形状内部），outline 可与 fill 同形再配 outlineTransform 外扩；异形模式自动退场圆形外壳，阴影改用 drop-shadow 跟随叶片真实形状，保持矩形命中区（44px 触控下限）；演示页左下角新增银杏叶实例（包版本 0.9.0-beta.2）",
      },
    ],
  },
  {
    version: "0.9.0-beta.19",
    date: "2026-09-19",
    tag: "ai-editor",
    changes: [
      {
        type: "fix",
        text: "ai-editor 桌面目录悬浮框改为 portal 挂 document.body（同移动抽屉手法）：宿主存在 GSAP 入场 / 步骤切换动画时，动画进行中的祖先内联 transform 会抢走 fixed 目录的包含块，表现为目录先闪现在编辑器内部、动画 clearProps 后再跳到视口右侧；portal 到 body 后包含块恒为视口，定位不再被动画劫持。宿主注意：桌面 aside（.qingwu-toc-desktop）与移动抽屉（.qingwu-toc-drawer）均为 body 直子节点，不要以编辑器容器后代关系锚定它们；编辑器实例常驻、靠祖先 display:none 切视图的宿主需按自身步骤状态额外收掉面板",
      },
    ],
  },
  {
    version: "0.9.0-beta.18",
    date: "2026-09-16",
    tag: "scroll-fab 首发 · ai-editor beta 系列",
    changes: [
      {
        type: "feat",
        text: "新增 @qingwu-ui/scroll-fab 悬浮滚动栏：桌面悬停 / 触屏按住推进描边进度环，绕满一圈在「滚动到底部 / 返回顶部」间纯切换（不附带滚动），点击（轻点）恒直接执行当前箭头动作、与描边正交；rAF 缓动滚动支持滚轮/触摸/键盘打断与懒加载变长追击，尊重 prefers-reduced-motion；window 与自定义容器双支持、可滚动才渲染；移动端一等支持（Pointer Events 单路径、ghost click 抑制、safe-area、44px 命中下限）；零框架依赖（首发 0.9.0-beta.1）",
      },
      {
        type: "fix",
        text: "ai-editor 代码块内搜狗/QQ 拼音「空格选词上屏」行尾残留空位：新增 ImeCommitSpaceGuard，compositionend 后 100ms 内的 insertText 空格吞掉（段落因 white-space 折叠不可见、代码块 pre-wrap 暴露）（beta.18）",
      },
      {
        type: "fix",
        text: "ai-editor 桌面目录悬浮框到边接棒滚正文：悬浮框自身滚到顶/底后滚轮接力滚动正文，移除 beta.16 的 data-lenis-prevent（其导致悬浮框内滚不动目录）（beta.17）",
      },
      {
        type: "fix",
        text: "ai-editor 移动端目录抽屉：portal 挂 body 不再被导航栏遮挡、点面板外自动收起、浮动按钮上移避让返回顶部、修复目录需点两次才跳转（beta.16）；代码块行号真机底部对齐、深色边框提亮（beta.15）",
      },
    ],
  },
  {
    version: "0.9.0-beta.14",
    date: "2026-08-22",
    tag: "ai-editor beta 系列",
    changes: [
      {
        type: "feat",
        text: "ai-editor TOC 目录滚动自动跟踪：滚动内容时目录实时高亮当前所在章节，激活项自动滚动保持在目录视野内（桌面悬浮面板 / 移动抽屉均生效）；滚动到底激活末节、首个标题之上清空高亮；点击目录跳转的平滑滚动期间高亮锁定目标不闪烁；目录折叠遮住激活项时降级高亮最近可见祖先（beta.14）",
      },
      {
        type: "fix",
        text: "ai-editor 代码块解析兼容 Obsidian 逐行 div 包裹：代码块不再只保留第一行、后续行丢失（beta.13）",
      },
      {
        type: "feat",
        text: "ai-editor initialContent 支持 ProseMirror JSON 文档对象：宿主回显可直传 getJSON() 产物，避免 string→markdown 二次解析破坏代码块围栏（beta.13）",
      },
    ],
  },
  {
    version: "0.9.0-beta.12",
    date: "2026-08-20",
    tag: "ai-editor beta 系列",
    changes: [
      {
        type: "fix",
        text: "ai-editor 代码块移除 2000px 高度硬裁：超高代码块（>约 84 行）不再底部被裁且无滚动条，改为随内容自然撑高、滚动交给外层容器；折叠态仍收至 56px（beta.12）",
      },
      {
        type: "fix",
        text: "ai-editor 粘贴/回显媒体时 sanitize 放行 blob: URI：拖入媒体的占位 src 不再被 DOMPurify 清空（视频嵌入 src 变空、无法触发上传中占位的问题修复）（beta.11）",
      },
      {
        type: "fix",
        text: "ai-editor 视频嵌入健壮性：编码不受浏览器支持（HEVC/H.265 缺失）时显示友好占位（说明原因 + 引导安装 HEVC 扩展或转码 H.264）；只读态 src 仍为 blob: 时显示「视频上传中…」动画占位，替代黑屏（beta.9 / beta.10）",
      },
      {
        type: "fix",
        text: "ai-editor 代码块行号列与内容底部错位修复：通用 pre 样式排除自定义代码块（.cb-code-pre），卡片视觉移入自身，行号与代码逐行对齐（beta.7）",
      },
      {
        type: "fix",
        text: "ai-editor 修复 slash 命令框列表滚轮被宿主 Lenis 劫持无法滚动、键盘导航选中项滚出可视区（列表自动滚动跟随）（beta.4）",
      },
      {
        type: "fix",
        text: "ai-editor 修复工具栏「目录」按钮在宽屏点击时抽屉与侧栏同时出现（双面板重叠）（beta.3）",
      },
      {
        type: "feat",
        text: "ai-editor TOC 目录语义统一为「默认展开状态」：showToc={false} 仅默认收起（控件仍可用）；只读态/窄屏工具栏按钮不可见时由目录悬浮球接管入口（beta.2）",
      },
    ],
  },
  {
    version: "0.9.0-beta.1",
    date: "2026-08-15",
    tag: "Select 磨砂面板选项",
    changes: [
      {
        type: "feat",
        text: "@qingwu-ui/select 新增 frosted 选项（默认开启）：面板半透明磨砂质感（半透明底 + backdrop-filter 毛玻璃）；false 回退不透明实体面板，update({ frosted }) 动态切换。演示页新增「面板磨砂 vs 不透明」对比卡与 props 面板磨砂开关",
      },
    ],
  },
  {
    version: "0.9.0",
    date: "2026-08-12",
    tag: "十二包对齐 · @qingwu-ui scope 首发",
    changes: [
      {
        type: "feat",
        text: "新增 @qingwu-ui/notifications 通知铃铛组件：铃铛触发器 + 未读红点徽标 + 手风琴错峰下拉面板，ARIA menu/menuitem 全键盘导航，空态 / 自定义渲染 / 受控更新 / 向上翻转",
      },
      {
        type: "feat",
        text: "@qingwu-ui/calendar 新增 dateOnly 模式：仅选日期，隐藏时分秒时间行，onChange 回发 YYYY-MM-DD（默认仍回发完整 datetime）",
      },
      {
        type: "improve",
        text: "十二包版本统一对齐 0.9.0，首次以 @qingwu-ui scope 发布（品牌自 @qingwu 迁移）；演示页新增 Notifications 组件页与 API 属性表",
      },
    ],
  },
  {
    version: "0.8.0",
    date: "2026-08-09",
    tag: "十一包对齐 · ai-editor 增强",
    changes: [
      {
        type: "feat",
        text: "ai-editor AI 面板宽度随编辑器自适应、左缘对齐，高度钳进视口避免滚动跳变",
      },
      {
        type: "feat",
        text: "ai-editor AI 替换（选中 / 全文）前弹确认弹窗：列出本次将被移除的媒体节点（图片 / 附件 / 视频 / 音频）",
      },
      {
        type: "feat",
        text: "ai-editor 替换后孤儿媒体资源 30s 延迟删除（undo 可救回）；编辑器销毁时立即 flush 剩余孤儿",
      },
      {
        type: "improve",
        text: "十一包版本统一对齐 0.8.0（select / action-menu 随本版首次发布）",
      },
    ],
  },
  {
    version: "0.7.3",
    date: "2026-08-07",
    tag: "ai-editor AI 面板锚定",
    changes: [
      {
        type: "improve",
        text: "ai-editor AI 面板锚定工具栏按钮：点击 AI 按钮时面板贴近按钮下沿弹出（createPortal 挂载）",
      },
    ],
  },
  {
    version: "0.7.2",
    date: "2026-08-06",
    tag: "外部 Markdown 图片解析",
    changes: [
      {
        type: "feat",
        text: "ai-editor 粘贴外部 Markdown（Obsidian / Typora）时，本地相对路径图片 / 附件自动检测与解析（RelativeMedia 扩展）",
      },
      {
        type: "improve",
        text: "Obsidian [[wiki]] 粘贴不再转 base64 内联，统一 objectURL 占位预览 → 上传 → 换持久 URL 管线",
      },
      {
        type: "fix",
        text: "AI 模型调用显式走 openai.chat()（/chat/completions），修复 DeepSeek / 通义 / GLM 等兼容端点 404",
      },
    ],
  },
  {
    version: "0.6.0",
    date: "2026-08-02",
    tag: "TagInput 首发 · 九包对齐",
    changes: [
      {
        type: "feat",
        text: "新增 @qingwu-ui/tag-input 标签快捷插入组件：输入框 + 标签快捷栏，点击标签自动填入（逗号分隔），已插入自动隐藏、删除后重现",
      },
      {
        type: "feat",
        text: "Apple tinted 风格 chip（teal 品牌 tint、Lucide xmark、按压反馈、暗色 systemGray6 适配）",
      },
      {
        type: "feat",
        text: "allowEnterCreate：输入框回车将文本创建为新标签；createTag() 程序化创建",
      },
      {
        type: "feat",
        text: "inline chip-in-input 模式：已选标签 chip 内嵌输入框，× 删除即移除，回车添加已选；maxTags 数量上限",
      },
      {
        type: "improve",
        text: 'text-layout 驱动展开/收起（maxRows 折叠 + "+N 更多"）与标签栏高度；受控 / 非受控双模式',
      },
      {
        type: "improve",
        text: "九包版本统一对齐 0.6.0（tag-input 随本版首次发布，其余无功能变更）；演示页新增 TagInput / 骨架屏 API 属性表",
      },
    ],
  },
  {
    version: "0.5.1",
    date: "2026-08-01",
    tag: "Skeleton 骨架屏重设计",
    changes: [
      {
        type: "feat",
        text: "@qingwu-ui/skeleton 块级渐变位移：每块独立 ::before 渐变层 transform 滑动（合成器线程零 repaint），错峰级联（负延迟，staggerDelay 可配）",
      },
      {
        type: "feat",
        text: "refetch 自适应：结构签名（structureSignature）+ MutationObserver，loading 期间内容结构变化骨架实时跟上",
      },
      {
        type: "feat",
        text: "视口增量渲染：只渲染 ±1 屏内骨架块，滚动增量补渲，已渲染上限 500 双向淘汰——长页面 DOM/合成层有界",
      },
      {
        type: "feat",
        text: "加载期位置守卫：文档坐标逐帧比对，路由回退/布局沉降自动重定位+重测，骨架与内容像素级对齐",
      },
      {
        type: "feat",
        text: "zIndex 选项（默认 9999，页面 chrome 在上时调低）；root 脱离文档自动自毁（防孤儿覆盖层）",
      },
      {
        type: "improve",
        text: "门槛过滤：宽≥48px 且高≥8px 的块才建动画层（头像/图标静态），reduced-motion 全关",
      },
    ],
  },
  {
    version: "0.5.0",
    date: "2026-08-01",
    tag: "八包对齐",
    changes: [
      {
        type: "feat",
        text: "@qingwu-ui/editor 更名 @qingwu-ui/ai-editor，Toast 解耦为 onToast 事件通道",
      },
      {
        type: "feat",
        text: "@qingwu-ui/upload 新增 URL 批量导入；@qingwu-ui/toast 默认 top-center + 关键词强调 + error 震动；@qingwu-ui/search 关闭键/清空键内嵌、遮罩挂 body",
      },
      { type: "improve", text: "文档站 EP 化改造；八包全部对齐 0.5.0（calendar 直升）" },
    ],
  },
  {
    version: "0.4.0",
    date: "2026-07-31",
    tag: "Toast 组件",
    changes: [
      {
        type: "feat",
        text: "新增 @qingwu-ui/toast 轻提示组件：零依赖、纯 TypeScript + 原生 DOM 渲染",
      },
      {
        type: "feat",
        text: "ARIA live region 内建（role=status + aria-live=polite），prefers-reduced-motion 自动克制",
      },
      {
        type: "feat",
        text: "6 种定位（top/bottom × left/center/right），4 种语义类型（info/success/warning/error）",
      },
      {
        type: "feat",
        text: "Promise 链：loading → success/error 三态自动流转，支持函数式消息生成",
      },
      { type: "feat", text: "队列管理：maxVisible 控制同时显示上限，超出自动排队，关闭后按序出队" },
      {
        type: "feat",
        text: "现代 UI 设计：毛玻璃质感卡片、实心彩色图标圆底、双层柔光阴影、弹簧曲线入场动画",
      },
      {
        type: "feat",
        text: "移动端适配：安全区 inset 偏移、窄屏自适应宽度与两行文本换行、44px 触控热区",
      },
      { type: "feat", text: "明暗双主题：自动响应用户主题偏好，CSS 自定义属性驱动，支持宿主覆盖" },
      { type: "feat", text: "演示页：语义类型卡片、3×2 定位可视化网格、5 种场景演示、操作日志" },
      {
        type: "improve",
        text: "优化 Toast 动画为纯 opacity 淡入淡出，不触发 GPU 合成层，多 toast 并发无显存膨胀",
      },
      { type: "improve", text: "全部组件统一版本号至 0.4.0" },
      { type: "fix", text: "修复 Promise 链不跟随用户选择定位属性变化的问题" },
    ],
  },
  {
    version: "0.3.1",
    date: "2026-07-30",
    tag: "工程加固",
    changes: [
      {
        type: "improve",
        text: "发版流程接入 publish-check 产物校验门禁：workspace 依赖残留检测 / CHANGELOG 版本一致性 / exports 产物齐全性",
      },
      {
        type: "improve",
        text: "新增 Playwright e2e 端到端测试：拖拽上传、压缩产出 WebP/AVIF、单张数量限制、按钮触发、真实 HTTP 上传",
      },
      { type: "improve", text: "README 同步 0.3.0 状态与 upload 组件完整文档" },
    ],
  },
  {
    version: "0.3.0",
    date: "2026-07-29",
    tag: "Upload 上传",
    changes: [
      {
        type: "feat",
        text: "新增 @qingwu-ui/upload 图片上传组件：拖拽区 / 按钮两种触发形态，按钮形态复用 @qingwu-ui/button",
      },
      {
        type: "feat",
        text: "客户端压缩管线：支持原图 / WebP / AVIF 多份并行输出，AVIF 不支持时自动降级 WebP/PNG",
      },
      {
        type: "feat",
        text: "独立进度条组件，内置 XHR 上传与可插拔自定义上传函数，支持数量/大小/类型校验",
      },
      { type: "feat", text: "全部包统一版本号至 0.3.0" },
    ],
  },
  {
    version: "0.2.0",
    date: "2026-07-28",
    tag: "首个公开版",
    changes: [
      { type: "feat", text: "首次发布青梧 UI 组件库，Apache-2.0 协议开源" },
      {
        type: "feat",
        text: "@qingwu-ui/button 按钮：胶囊形（pill）风格，default / primary / amber / icon 四种变体，纯 DOM + CSS",
      },
      {
        type: "feat",
        text: "@qingwu-ui/editor 编辑器：Tiptap/ProseMirror 内核，斜杠命令、AI 写作助手（OpenAI/DeepSeek/Qwen）、代码高亮、i18n、Web Clipper",
      },
      {
        type: "feat",
        text: "@qingwu-ui/search 搜索：打字机占位轮播、Ctrl/⌘+K 全局唤起、全键盘导航+焦点陷阱、ARIA 完整语义、分类筛选",
      },
      {
        type: "feat",
        text: "@qingwu-ui/calendar-core 日历引擎：headless 纯日期工具，零依赖零 DOM 副作用，tree-shakeable",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-07-27",
    tag: "内部先行",
    changes: [
      {
        type: "feat",
        text: "发布 @qingwu-ui/calendar-core@0.1.0 与 @qingwu-ui/search@0.1.0（私有 Nexus registry）",
      },
      {
        type: "feat",
        text: "Calendar 弹出日历组件：农历/节气/节日/黄历宜忌详情侧栏，日期/月份/年份三视图，键盘导航",
      },
      {
        type: "feat",
        text: "自研农历引擎 lunar.ts：零依赖，覆盖 1900-2100 年公农历互转、节气（基础日期+年份修正）、天干地支",
      },
      {
        type: "feat",
        text: "休假日历 JSON 配置：holidays/workdays 支持，日期格右上角「休/工」角标",
      },
      {
        type: "feat",
        text: "演示页 props 面板：属性实时修改 + 应用配置重新渲染，展开代码支持 React / HTML / Vue 三格式",
      },
      { type: "fix", text: "修复公农历转换中闰月定位算法错误（原实现存在边界 bug）" },
      {
        type: "fix",
        text: "节气数据从固定日期升级为基础日期 + 年份修正表（2020-2030 精度 ±0 天）",
      },
      { type: "fix", text: "修复「今天」按钮在当月时 pointer-events 拦截导致点击无效" },
      { type: "fix", text: "确认按钮现在会同步面板内修改的时间到选中日期并触发 onChange" },
    ],
  },
];

const TYPE_LABELS: Record<string, { label: string; cls: string }> = {
  feat: { label: "新增", cls: "type-feat" },
  fix: { label: "修复", cls: "type-fix" },
  improve: { label: "改进", cls: "type-improve" },
};

export default function ChangelogPage() {
  return (
    <div className="changelog">
      <section style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8 }}>更新日志</h1>
        <p style={{ fontSize: 13.5, lineHeight: 1.7, color: "var(--ink-2)" }}>
          记录青梧 UI 各组件的版本更新内容。
        </p>
      </section>

      {VERSIONS.map((v) => (
        <section key={`${v.version}-${v.date}-${v.tag}`} className="changelog-version">
          <div className="changelog-head">
            <h2 className="changelog-ver">
              v{v.version}
              {v.tag && <span className="changelog-tag">{v.tag}</span>}
            </h2>
            <time className="changelog-date">{v.date}</time>
          </div>

          <ul className="changelog-list">
            {v.changes.map((c, i) => {
              const t = TYPE_LABELS[c.type] ?? TYPE_LABELS.improve;
              return (
                <li key={i} className="changelog-item">
                  <span className={`changelog-type ${t.cls}`}>{t.label}</span>
                  <span className="changelog-text">{c.text}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <div style={{ marginTop: 28, fontSize: 13, color: "var(--ink-3)" }}>
        更多版本信息见各包 CHANGELOG.md 或{" "}
        <Link
          href="/"
          className="home-card-link"
          style={{ color: "var(--teal)", textDecoration: "underline" }}
        >
          回到首页
        </Link>
      </div>
    </div>
  );
}
