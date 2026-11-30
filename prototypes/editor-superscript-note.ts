import { requireElement } from "./dom";

interface NoteRange {
  paragraph: number;
  start: number;
  end: number;
  id?: number;
  text?: string;
}

const paragraphs = [
  "对长期连续运行的设备，可优先考虑交流电机。选型前先核对现场供电、安装空间和负载变化，再确定驱动方式。",
  "额定功率需要按实际工况进行校核。若设备频繁启停，建议记录启动电流和环境温度，为后续复核留档。",
] as const;
let notes = [
  {
    id: 1,
    paragraph: 0,
    start: paragraphs[0].indexOf("交流电机"),
    end: paragraphs[0].indexOf("交流电机") + 4,
    text: "本说明中的交流电机，指用于恒速工况的三相异步电机。",
  },
  {
    id: 2,
    paragraph: 1,
    start: 0,
    end: 4,
    text: "额定功率以设备铭牌标注为准，短时峰值功率另行记录。",
  },
];
let nextId = 3;
let mode: "text" | "html" = "text";
let selected: NoteRange | undefined;
let selectedRect: DOMRect | undefined;
let pinned: HTMLButtonElement | null = null;
let marker: HTMLButtonElement | null = null;
const editor = requireElement("#editor");
const editorColumn = requireElement(".editor-column");
const preview = requireElement("#preview");
const speech = requireElement("#speech");
const toolbar = requireElement("#toolbar");
const moreButton = requireElement("#bubble-more");
const moreMenu = requireElement("#bubble-more-menu");
const form = requireElement("#note-form");
const textarea = requireElement<HTMLTextAreaElement>("#note-text");
const status = requireElement("#editor-status");
const editButton = requireElement("#edit-note");
const deleteButton = requireElement("#delete-note");
const escapeHtml = (value: string) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch] ?? ch,
  );

const orderedNotes = () =>
  [...notes].sort((a, b) => a.paragraph - b.paragraph || a.start - b.start);
function compose(format: "plain" | "text" | "html" | "file", scope?: "editor" | "preview") {
  const ordered = orderedNotes();
  return paragraphs
    .map((paragraph, paragraphIndex) => {
      let position = 0;
      let result = "";
      const encode = format === "plain" ? (value: string) => value : escapeHtml;
      ordered.forEach((note, index) => {
        if (note.paragraph !== paragraphIndex) return;
        const content = paragraph.slice(note.start, note.end);
        result += encode(paragraph.slice(position, note.start));
        if (format === "plain") result += content + "（" + note.text + "）";
        if (format === "text")
          result +=
            escapeHtml(content) +
            '<span class="parenthetical">（' +
            escapeHtml(note.text) +
            "）</span>";
        if (format === "html") {
          result +=
            '<span class="marked">' +
            escapeHtml(content) +
            '</span><sup><button class="marker" type="button" data-note="' +
            note.id +
            '" aria-label="查看备注 ' +
            (index + 1) +
            "：" +
            escapeHtml(content) +
            '" aria-expanded="false">' +
            (index + 1) +
            "</button></sup>";
        }
        if (format === "file") {
          result +=
            escapeHtml(content) +
            '<sup class="note"><button type="button" aria-label="查看备注 ' +
            (index + 1) +
            '" aria-expanded="false">' +
            (index + 1) +
            '</button><span class="tip">' +
            escapeHtml(note.text) +
            "</span></sup>";
        }
        position = note.end;
      });
      result += encode(paragraph.slice(position));
      return format === "plain"
        ? result
        : '<p class="body-text"' +
            (scope === "editor" ? ' data-paragraph="' + paragraphIndex + '"' : "") +
            ">" +
            result +
            "</p>";
    })
    .join(format === "plain" ? "\n\n" : "");
}
function renderPreview() {
  preview.innerHTML = "<h3>电机选型说明</h3>" + compose(mode, "preview");
  requireElement("#format-help").textContent =
    mode === "text" ? "备注紧跟原文，以全角括号显示。" : "保留数字上标，悬停或轻触可读说明。";
  requireElement("#download").textContent = mode === "text" ? "下载 TXT 样例" : "下载 HTML 样例";
  requireElement("#export-status").textContent = "";
}
function render() {
  editor.innerHTML = compose("html", "editor");
  renderPreview();
}
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
function horizontalEdges(boundary: DOMRect) {
  const margin = 12;
  return {
    left: Math.max(margin, boundary.left + margin),
    right: Math.min(innerWidth - margin, boundary.right - margin),
  };
}
function position(element: HTMLElement, rect: DOMRect, above: boolean, boundary: DOMRect) {
  const margin = 12;
  const edges = horizontalEdges(boundary);
  element.style.maxWidth = Math.max(0, edges.right - edges.left) + "px";
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const idealLeft = above ? rect.left + rect.width / 2 - 16 : rect.left;
  const left = clamp(idealLeft, edges.left, edges.right - width);
  const topBefore = rect.top - height - 12;
  const below = !above || topBefore < margin;
  const top = below ? rect.bottom + 12 : topBefore;
  element.style.left = left + "px";
  element.style.top = clamp(top, margin, innerHeight - height - margin) + "px";
  element.style.setProperty(
    "--tail",
    clamp(rect.left + rect.width / 2 - left, 11, width - 11) + "px",
  );
  element.classList.toggle("below", below);
}
function hideSpeech() {
  if (marker) {
    marker.setAttribute("aria-expanded", "false");
    marker.removeAttribute("aria-describedby");
  }
  speech.hidden = true;
  marker = null;
}
function positionSpeech() {
  if (!marker) return;
  const container = marker.closest(".editor-column, .exports");
  if (!container) return;
  const boundary = container.getBoundingClientRect();
  position(speech, marker.getBoundingClientRect(), true, boundary);
}
function showSpeech(button: HTMLButtonElement, pin = false) {
  const note = notes.find((item) => item.id === Number(button.dataset.note));
  if (!note || !form.hidden) return;
  hideSpeech();
  marker = button;
  if (pin) pinned = button;
  button.setAttribute("aria-expanded", "true");
  button.setAttribute("aria-describedby", speech.id);
  requireElement("strong", speech).textContent = "备注 " + button.textContent;
  requireElement("span", speech).textContent = note.text;
  speech.hidden = false;
  positionSpeech();
}
function positionPanel(panel: HTMLElement) {
  const anchor = moreButton.getBoundingClientRect();
  const row = toolbar.getBoundingClientRect();
  const edges = horizontalEdges(editorColumn.getBoundingClientRect());
  const below = innerHeight - row.bottom - 20;
  const above = row.top - 20;
  panel.style.maxWidth = Math.max(0, edges.right - edges.left) + "px";
  panel.style.maxHeight = Math.max(0, Math.max(above, below)) + "px";
  const flip = below < panel.offsetHeight && above > below;
  panel.style.left =
    clamp(anchor.right - panel.offsetWidth, edges.left, edges.right - panel.offsetWidth) + "px";
  panel.style.top = (flip ? row.top - panel.offsetHeight - 6 : row.bottom + 6) + "px";
}
function setMore(open: boolean) {
  moreMenu.hidden = !open;
  moreButton.setAttribute("aria-expanded", String(open));
  if (open) positionPanel(moreMenu);
}
function closeToolbar() {
  setMore(false);
  form.hidden = true;
  toolbar.hidden = true;
}
function showToolbar(range: NoteRange, rect: DOMRect) {
  const sameSelection =
    !toolbar.hidden &&
    selected?.paragraph === range.paragraph &&
    selected.start === range.start &&
    selected.end === range.end;
  selected = range;
  selectedRect = rect;
  if (!sameSelection) setMore(false);
  toolbar.hidden = false;
  position(toolbar, rect, false, editorColumn.getBoundingClientRect());
  if (!moreMenu.hidden) positionPanel(moreMenu);
}
function textOffset(paragraph: HTMLElement, container: Node, offset: number) {
  const prefix = document.createRange();
  prefix.selectNodeContents(paragraph);
  prefix.setEnd(container, offset);
  const fragment = prefix.cloneContents();
  for (const node of fragment.querySelectorAll("sup")) node.remove();
  return fragment.textContent?.length ?? 0;
}
document.addEventListener("selectionchange", () => {
  if (!form.hidden) return;
  const selection = getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  const paragraph = range.startContainer.parentElement?.closest<HTMLElement>("[data-paragraph]");
  if (!paragraph || !paragraph.contains(range.endContainer)) {
    closeToolbar();
    return;
  }
  const paragraphIndex = Number(paragraph.dataset.paragraph);
  const start = textOffset(paragraph, range.startContainer, range.startOffset);
  const end = textOffset(paragraph, range.endContainer, range.endOffset);
  if (!paragraphs[paragraphIndex]?.slice(start, end).trim()) return;
  const overlaps = notes.filter(
    (note) => note.paragraph === paragraphIndex && start < note.end && end > note.start,
  );
  if (overlaps.length > 1) {
    closeToolbar();
    status.textContent = "请一次选中一条备注对应的文字。";
    return;
  }
  pinned = null;
  hideSpeech();
  showToolbar(
    overlaps[0] || { paragraph: paragraphIndex, start, end },
    range.getBoundingClientRect(),
  );
});
document.addEventListener("pointerover", (event) => {
  const button =
    event.target instanceof Element ? event.target.closest<HTMLButtonElement>(".marker") : null;
  if (button && event.pointerType !== "touch" && !pinned) showSpeech(button);
});
document.addEventListener("pointerout", (event) => {
  if (event.target === marker && !pinned) hideSpeech();
});
document.addEventListener("focusin", (event) => {
  if (event.target instanceof HTMLButtonElement && event.target.matches(".marker") && !pinned)
    showSpeech(event.target);
});
document.addEventListener("focusout", (event) => {
  if (event.target === marker && !pinned) hideSpeech();
});
document.addEventListener("click", (event) => {
  const button =
    event.target instanceof Element ? event.target.closest<HTMLButtonElement>(".marker") : null;
  if (button) {
    if (!form.hidden) closeToolbar();
    if (pinned === button) {
      pinned = null;
      hideSpeech();
      closeToolbar();
      return;
    }
    showSpeech(button, true);
    if (editor.contains(button)) {
      const note = notes.find((note) => note.id === Number(button.dataset.note));
      if (note) showToolbar(note, button.getBoundingClientRect());
    } else closeToolbar();
  } else if (
    event.target instanceof Element &&
    !event.target.closest(".toolbar, .note-form, #try")
  ) {
    pinned = null;
    hideSpeech();
    const selection = getSelection();
    if (!selection || selection.isCollapsed || !editor.contains(selection.anchorNode))
      closeToolbar();
  }
});
requireElement("#try").addEventListener("click", () => {
  if (!form.hidden) form.hidden = true;
  const phrase = "启动电流";
  const start = paragraphs[1].indexOf(phrase);
  const existing = notes.find(
    (note) => note.paragraph === 1 && note.start < start + phrase.length && note.end > start,
  );
  const paragraph = requireElement("[data-paragraph='1']", editor);
  const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let seen = 0;
  let hasStart = false;
  while (walker.nextNode()) {
    if (walker.currentNode.parentElement?.closest("sup")) continue;
    const length = (walker.currentNode as Text).length;
    if (!hasStart && seen + length >= start) {
      range.setStart(walker.currentNode, start - seen);
      hasStart = true;
    }
    if (seen + length >= start + phrase.length) {
      range.setEnd(walker.currentNode, start + phrase.length - seen);
      break;
    }
    seen += length;
  }
  pinned = null;
  hideSpeech();
  const selection = getSelection();
  if (!selection) return;
  selection.removeAllRanges();
  selection.addRange(range);
  showToolbar(
    existing || { paragraph: 1, start, end: start + phrase.length },
    range.getBoundingClientRect(),
  );
  moreButton.focus({ preventScroll: true });
});
requireElement(".bubble-row", toolbar).addEventListener("pointerdown", (event) => {
  if (event.target instanceof Element && event.target.closest("button")) event.preventDefault();
});
moreMenu.addEventListener("pointerdown", (event) => {
  if (event.target instanceof Element && event.target.closest("button")) event.preventDefault();
});
moreButton.addEventListener("click", () => {
  if (!form.hidden) form.hidden = true;
  setMore(Boolean(moreMenu.hidden));
  if (!moreMenu.hidden) editButton.focus({ preventScroll: true });
});
editButton.addEventListener("click", () => {
  if (!selected) return;
  requireElement("#form-label").textContent = selected.id ? "修改备注" : "添加备注";
  requireElement("#excerpt").textContent =
    paragraphs[selected.paragraph]?.slice(selected.start, selected.end) ?? "";
  textarea.value = selected.text || "";
  requireElement("#form-error").hidden = true;
  deleteButton.hidden = !selected.id;
  setMore(false);
  pinned = null;
  hideSpeech();
  form.hidden = false;
  positionPanel(form);
  textarea.focus({ preventScroll: true });
});
function finish(text: string, id?: number) {
  getSelection()?.removeAllRanges();
  form.hidden = true;
  closeToolbar();
  pinned = null;
  hideSpeech();
  render();
  status.textContent = text;
  if (id)
    editor
      .querySelector<HTMLButtonElement>('.marker[data-note="' + id + '"]')
      ?.focus({ preventScroll: true });
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!selected) return;
  const text = textarea.value.trim();
  if (!text) {
    requireElement("#form-error").hidden = false;
    textarea.focus();
    return;
  }
  const id = selected.id || nextId++;
  notes = [...notes.filter((note) => note.id !== id), { ...selected, id, text }];
  finish(selected.id ? "备注已修改。" : "备注已添加。", id);
});
deleteButton.addEventListener("click", () => {
  const id = selected?.id;
  if (!id) return;
  notes = notes.filter((note) => note.id !== id);
  finish("备注已删除。");
  requireElement("#try").focus({ preventScroll: true });
});
function cancel() {
  form.hidden = true;
  setMore(true);
  editButton.focus({ preventScroll: true });
}
requireElement("#cancel").addEventListener("click", cancel);
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!form.hidden) cancel();
  else if (!moreMenu.hidden) {
    setMore(false);
    moreButton.focus({ preventScroll: true });
  } else {
    pinned = null;
    hideSpeech();
    closeToolbar();
  }
});
window.addEventListener("resize", () => {
  positionSpeech();
  if (!toolbar.hidden && selectedRect)
    position(toolbar, selectedRect, false, editorColumn.getBoundingClientRect());
  if (!moreMenu.hidden) positionPanel(moreMenu);
  if (!form.hidden) positionPanel(form);
});
window.addEventListener(
  "scroll",
  () => {
    positionSpeech();
    if (form.hidden) closeToolbar();
  },
  { passive: true },
);
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-mode]")) {
  button.addEventListener("click", () => {
    const nextMode = button.dataset.mode;
    if (nextMode !== "text" && nextMode !== "html") return;
    mode = nextMode;
    for (const tab of document.querySelectorAll("[data-mode]")) {
      tab.setAttribute("aria-pressed", String(tab === button));
    }
    renderPreview();
  });
}
function exportHtml() {
  return (
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>电机选型说明</title><style>' +
    'body{max-width:720px;margin:40px auto;padding:0 24px;color:#172522;font:17px/2.1 system-ui,sans-serif}sup{position:relative;margin:0 3px;font-size:.75em}button{font:inherit;color:#126454;background:#edf8f2;border:1px solid #a9cebd;border-radius:5px;cursor:pointer} .tip{display:none;position:fixed;z-index:1;width:min(248px,calc(100vw - 48px));padding:10px 12px;background:#f3fbf6;border:1px solid #a9cebd;border-radius:10px;color:#214438;font:14px/1.6 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere}.tip::after{content:"";position:absolute;left:var(--tail);bottom:-6px;width:10px;height:10px;background:inherit;border:solid #a9cebd;border-width:0 1px 1px 0;transform:rotate(45deg)}.tip.below::after{top:-6px;bottom:auto;transform:rotate(225deg)}.note[data-open] .tip{display:block}</style><body><h1>电机选型说明</h1>' +
    compose("file") +
    "<script>(" +
    setupExportNotes.toString() +
    ")();</script></body></html>"
  );
}
function setupExportNotes() {
  let pinnedNote: Element | null = null;
  let active: Element | null = null;
  function close() {
    if (!active) return;
    active.removeAttribute("data-open");
    active.querySelector("button")?.setAttribute("aria-expanded", "false");
    active = null;
  }
  function position() {
    if (!active) return;
    const anchor = active.querySelector("button")?.getBoundingClientRect();
    const tip = active.querySelector<HTMLElement>(".tip");
    if (!anchor || !tip) return;
    const left = Math.max(12, Math.min(innerWidth - tip.offsetWidth - 12, anchor.left - 6));
    const above = anchor.top - tip.offsetHeight - 10;
    tip.style.left = left + "px";
    tip.style.top = (above < 12 ? anchor.bottom + 10 : above) + "px";
    tip.classList.toggle("below", above < 12);
    tip.style.setProperty(
      "--tail",
      Math.max(8, Math.min(tip.offsetWidth - 18, anchor.left + 4 - left)) + "px",
    );
  }
  function open(note: Element) {
    close();
    active = note;
    active.setAttribute("data-open", "");
    active.querySelector("button")?.setAttribute("aria-expanded", "true");
    position();
  }
  document.querySelectorAll(".note").forEach((note) => {
    const button = note.querySelector("button");
    if (!button) return;
    button.addEventListener("pointerenter", (event) => {
      if (!pinnedNote && event.pointerType !== "touch") open(note);
    });
    button.addEventListener("pointerleave", () => {
      if (!pinnedNote) close();
    });
    button.addEventListener("focus", () => {
      if (!pinnedNote) open(note);
    });
    button.addEventListener("blur", () => {
      if (!pinnedNote) close();
    });
    button.addEventListener("click", () => {
      if (pinnedNote === note) {
        pinnedNote = null;
        close();
      } else {
        pinnedNote = note;
        open(note);
      }
    });
  });
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && !event.target.closest(".note")) {
      pinnedNote = null;
      close();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      pinnedNote = null;
      close();
    }
  });
  window.addEventListener("scroll", position, { passive: true });
  window.addEventListener("resize", position);
}
requireElement("#download").addEventListener("click", () => {
  const isHtml = mode === "html";
  const data = isHtml ? exportHtml() : "电机选型说明\n\n" + compose("plain");
  const uri = URL.createObjectURL(
    new Blob([data], { type: isHtml ? "text/html;charset=utf-8" : "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = uri;
  link.download = isHtml ? "电机选型说明.html" : "电机选型说明.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(uri), 1000);
  requireElement("#export-status").textContent = "已生成样例";
});
render();
if (matchMedia("(min-width: 831px)").matches)
  showSpeech(requireElement<HTMLButtonElement>(".marker", editor));
