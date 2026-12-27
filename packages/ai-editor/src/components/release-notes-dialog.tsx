import type { FC } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface Note {
  version: string;
  date: string;
  items: string[];
}

const NOTES: Note[] = [
  {
    version: "1.5.0",
    date: "2026-12-27",
    items: [
      "从顶部工具栏或 / 菜单插入表格。点击单元格，打开「编辑表格」即可增删行列、切换表头、合并或拆分单元格。",
      "在空行输入 1 至 6 个全角井号「＃」后按回车，可创建对应级别的标题。",
      "高亮只作用于选中文字，跨段选中后续写或回车也不会延续高亮。",
      "普通段落中按 Tab 插入制表符，焦点留在正文，回车正常换行。",
      "切换全屏时，图片预览保持可见。",
    ],
  },
  {
    version: "1.4.1",
    date: "2026-12-13",
    items: ["将 HTML 清洗依赖 DOMPurify 的最低版本提高到 3.5.1，修复模板清洗相关的安全风险。"],
  },
  {
    version: "1.4.0",
    date: "2026-12-13",
    items: [
      "开启 allowManualListNumber 后，在段落或有序列表项开头输入「2. 」即可从 2 开始编号，回车后接着显示 3。",
      "选中有序或无序列表的首项或整组时，按 Tab 缩进、Shift+Tab 退回，焦点留在编辑器中。",
      "修复有序列表徽标忽略起始序号的问题。",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-11-20",
    items: [
      "选中文字后，可从气泡菜单的「更多 → 上标备注」添加、修改或删除备注。",
      "悬停或轻触数字上标查看说明，气泡和菜单在编辑区边缘自动避让。",
      "HTML 保留可离线查看的上标，Markdown、TXT、Word 和 PDF 使用括号说明，JSON 保留可重新编辑的备注。",
    ],
  },
  {
    version: "1.1.7",
    date: "2026-10-24",
    items: [
      "修复标题字号及回车失效；优化媒体间距、气泡菜单、列表标记与引用整块反馈，支持窄屏",
      "插入媒体和附件后自动进入下一行，Ctrl+Enter 可将当前标题转换为正文",
      "Markdown 导出可携带图片与附件，PDF 展示图片和附件名称、图标",
      "加强内容清洗、剪藏接收、云存储资源校验及预览代理安全防护，升级相关依赖",
    ],
  },
  {
    version: "1.1.5",
    date: "2026-10-23",
    items: [
      "安全修复：升级附件预览引擎 @file-viewer/* 至 2.4.0，修复预览恶意旧版 .doc 文件并点击其中链接时的 DOM XSS 风险（1.1.4 发布包遗漏此升级，本版补上）",
    ],
  },
  {
    version: "1.1.4",
    date: "2026-10-22",
    items: [
      "悬浮菜单新增「行内公式」：选中算式（如 1/2、E=mc^2，或带 $ 包裹的内容）一键转成行内 LaTeX 公式；按钮仅在选中数字/公式样式文本时出现",
      "修复行内公式在行文中无法点击定位的问题：单击公式左/右半区将光标定位到公式前/后，双击打开编辑浮层",
      "粘贴的 $...$ 与单行/多行 $$...$$ 自动识别为行内/块级公式，反斜杠命令完好保留",
    ],
  },
  {
    version: "1.1.3",
    date: "2026-10-22",
    items: [
      "Mermaid 图表渲染引擎升级：加载更快（体积减小近一半），支持的图表从 6 种扩展到 32 种（甘特图、饼图、思维导图、看板、时间线等）",
      "图表明暗主题切换不再需要重新渲染；原有 Mermaid 语法和文档完全兼容",
    ],
  },
  {
    version: "1.1.2",
    date: "2026-10-20",
    items: ["分隔线改为深青色渐变（3px 高），明暗模式下都更清晰；不再使用默认的浅灰细线"],
  },
  {
    version: "1.1.1",
    date: "2026-10-20",
    items: [
      "修复逐行输入多行块级公式（$$ / 换行 / 公式内容 / 换行 / $$）后不渲染的问题；闭合的 $$ 一出现就会自动转成公式块",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-10-19",
    items: [
      "新增 LaTeX 公式：直接输入 $...$ 或 $$...$$ 即可渲染，也可从斜杠菜单插入；点击公式可打开浮层编辑并实时预览",
      "公式在 Markdown 导入/导出时保留原始 TeX 源码，复制到其他支持 KaTeX 的工具仍可继续使用",
      "Mermaid 图表改用青梧品牌主题（青色强调、自动跟随明暗模式）",
      "Mermaid 图表支持点击放大：灯箱内可放大/缩小/重置、滚轮缩放、拖拽平移，Esc 关闭",
    ],
  },
  {
    version: "1.0.3",
    date: "2026-10-15",
    items: [
      "修复代码块折叠从未生效：点折叠只换图标、代码块不动。现在折叠后代码区真正收为 0，后面的内容随之向上收紧，展开时再推开",
      "折叠态顶栏左侧变成「语言 + 箭头」胶囊，点一下即展开；右上角操作按钮在折叠时保持可见",
    ],
  },
  {
    version: "1.0.1",
    date: "2026-10-11",
    items: [
      "修复代码块选中时点 AI「自定义指令」，在指令输入框按退格键会误弹「确认删除代码块」——焦点在面板输入框时退格只删指令文字，不再触发删除代码块",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-10-11",
    items: [
      "首个稳定正式版（GA）：结束 0.9.x beta 系列，API 与最新 beta 兼容，无破坏性变更",
      "尺寸单位 rem 化：间距、字号、控件尺寸跟随浏览器字号；弹层高度使用 dvh/svh 适配移动端工具栏；大标题 clamp 平滑缩放",
    ],
  },
  {
    version: "0.9.0-beta.25",
    date: "2026-10-07",
    items: [
      "安装更省心：Tiptap 全套与文件预览全套改由编辑器自动管理，无需再手动逐个安装，版本也不会装错",
      "附件预览资源一条命令备好：npx @qingwu-ui/ai-editor copy-assets，自动拷贝 PDF / Word / Excel / PPT / 压缩包所需 worker",
    ],
  },
  {
    version: "0.9.0-beta.24",
    date: "2026-10-07",
    items: ["演示页新增本「更新日志」入口，可随时查看近期版本修复记录；README 文档同步补全"],
  },
  {
    version: "0.9.0-beta.23",
    date: "2026-10-07",
    items: ["修复手写反引号在行尾（如 `代码` 后直接回车）不能生成行内代码，现在行末也能识别"],
  },
  {
    version: "0.9.0-beta.22",
    date: "2026-10-07",
    items: ["图片、附件与正文之间的纵向间隔再收窄一半，从约 13px 减到约 7px"],
  },
  {
    version: "0.9.0-beta.21",
    date: "2026-10-07",
    items: [
      "图片、附件与文字间隔过大问题修复，统一间距并收窄约三分之一",
      "修复气泡菜单「高亮 / 链接」二级面板被编辑器下边缘遮挡：面板移到页面最外层，下方放不下时自动翻转到上方，滚动时自动收起",
    ],
  },
  {
    version: "0.9.0-beta.20",
    date: "2026-10-07",
    items: ["修复目录面板在编辑器快速卸载 / 重挂载时偶发报错，四处 DOM 读取改为安全跳过"],
  },
  {
    version: "0.9.0-beta.19",
    date: "2026-10-07",
    items: ["桌面目录移到页面最外层，修复宿主入场动画期间目录定位先闪现再跳位的问题"],
  },
];

export const ReleaseNotesDialog: FC<Props> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="bg-background w-full max-w-lg max-h-[80dvh] overflow-y-auto rounded-2xl border border-default-200 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-default-200 bg-background px-5 py-4">
          <div>
            <div className="text-base font-semibold">更新日志</div>
            <div className="text-xs text-default-400">青梧 AI 编辑器版本记录</div>
          </div>
          <button
            type="button"
            className="text-default-400 hover:text-default-600 text-xl leading-none"
            onClick={onClose}
            title="关闭"
          >
            ×
          </button>
        </div>
        <div className="px-5 py-4">
          {NOTES.map((n) => (
            <div key={n.version} className="mb-5 last:mb-0">
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-qingwu-600">{n.version}</span>
                <span className="text-xs text-default-400">{n.date}</span>
              </div>
              <ul className="mt-1.5 space-y-1">
                {n.items.map((it, i) => (
                  <li key={i} className="text-sm text-default-600 flex gap-2">
                    <span className="text-default-300 shrink-0">·</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
