import { requireElement } from "./dom";

const stage = requireElement("#stage");
const previewHeader = requireElement(".preview-header");
const trigger = requireElement("#trigger");
const bubble = requireElement("#tiptop");
const frame = requireElement("#speech-frame");
const copy = requireElement("#speech-copy");
const description = requireElement("#description").textContent ?? "";
const placement = requireElement("#placement");
const settings = requireElement("#settings");
const direction = requireElement<HTMLSelectElement>("#direction");
const animation = requireElement<HTMLSelectElement>("#animation");
const width = requireElement<HTMLInputElement>("#stage-width");
const height = requireElement<HTMLInputElement>("#stage-height");
const widthValue = requireElement<HTMLOutputElement>("#width-value");
const heightValue = requireElement<HTMLOutputElement>("#height-value");
const minWidth = Number(width.min);
const maxWidth = Number(width.max);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const graphemes =
  typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("zh").segment(description), (item) => item.segment)
    : Array.from(description);

let pinned = false;
let closeTimer: number | undefined;
let typingTimer: number | undefined;
let preferredWidth = width.valueAsNumber;

function positionBubble() {
  if (bubble.hidden) return;

  const gap = 14;
  const inset = 12;
  const boundary = stage.getBoundingClientRect();
  const anchor = trigger.getBoundingClientRect();
  const above = anchor.top - boundary.top - gap - inset;
  const below = boundary.bottom - anchor.bottom - gap - inset;

  // 保留完整文字的高度参与判断，逐字播放时也用同一尺寸。
  bubble.style.removeProperty("--available-height");
  const naturalHeight = frame.offsetHeight;
  let side = direction.value;
  if (side === "auto") {
    const topFits = above >= naturalHeight;
    const bottomFits = below >= naturalHeight;
    side = topFits || (!bottomFits && above >= below) ? "top" : "bottom";
  }

  bubble.style.setProperty(
    "--available-height",
    `${Math.max(0, side === "top" ? above : below)}px`,
  );
  const center = (anchor.left + anchor.right) / 2 - boundary.left;
  const left = Math.max(
    inset,
    Math.min(center - bubble.offsetWidth / 2, boundary.width - inset - bubble.offsetWidth),
  );
  const top = side === "top" ? anchor.top - gap - bubble.offsetHeight : anchor.bottom + gap;
  bubble.dataset.side = side;
  bubble.style.left = `${left}px`;
  bubble.style.top = `${top - boundary.top}px`;
  bubble.style.setProperty("--tail-x", `${center - left}px`);
  placement.textContent = side === "top" ? "当前向上展示" : "当前向下展示";
}

function playAnimation() {
  clearTimeout(typingTimer);
  const effect = reducedMotion.matches ? "none" : animation.value;
  bubble.dataset.effect = effect;
  if (effect !== "typewriter") {
    copy.textContent = description;
    return;
  }

  const characters = graphemes.map((grapheme) => {
    const character = document.createElement("span");
    character.textContent = grapheme;
    character.setAttribute("data-untyped", "");
    return character;
  });
  copy.replaceChildren(...characters);

  let index = 0;
  function revealNext() {
    characters[index]?.removeAttribute("data-untyped");
    index += 1;
    if (index < characters.length) typingTimer = setTimeout(revealNext, 42);
  }
  revealNext();
}

function openBubble() {
  clearTimeout(closeTimer);
  if (!bubble.hidden) return;
  bubble.hidden = false;
  playAnimation();
  positionBubble();
}

function closeBubble() {
  clearTimeout(closeTimer);
  clearTimeout(typingTimer);
  pinned = false;
  bubble.hidden = true;
  placement.textContent = "等待触发";
}

function scheduleClose() {
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => {
    if (!pinned && !trigger.matches(":hover, :focus-visible") && !bubble.matches(":hover"))
      closeBubble();
  }, 120);
}

function syncSize() {
  const availableWidth = Math.min(maxWidth, previewHeader.clientWidth);
  width.min = String(Math.min(minWidth, availableWidth));
  width.max = String(availableWidth);
  width.value = String(Math.min(preferredWidth, availableWidth));
  stage.style.setProperty("--stage-width", `${width.value}px`);
  stage.style.setProperty("--stage-height", `${height.value}px`);
  widthValue.value = `${stage.clientWidth} px`;
  heightValue.value = `${stage.clientHeight} px`;
  positionBubble();
}

trigger.addEventListener("pointerenter", (event) => {
  if (event.pointerType !== "touch") openBubble();
});
trigger.addEventListener("pointerleave", scheduleClose);
trigger.addEventListener("focus", () => {
  if (trigger.matches(":focus-visible")) openBubble();
});
trigger.addEventListener("blur", scheduleClose);
trigger.addEventListener("click", () => {
  if (pinned) {
    closeBubble();
  } else {
    pinned = true;
    openBubble();
  }
});
bubble.addEventListener("pointerenter", () => clearTimeout(closeTimer));
bubble.addEventListener("pointerleave", scheduleClose);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !bubble.hidden) closeBubble();
});
document.addEventListener("pointerdown", (event) => {
  if (
    event.target instanceof Node &&
    !trigger.contains(event.target) &&
    !bubble.contains(event.target) &&
    !settings.contains(event.target)
  )
    closeBubble();
});
direction.addEventListener("change", () => {
  if (bubble.hidden) openBubble();
  else positionBubble();
});
function updateAnimation() {
  if (bubble.hidden) return;
  playAnimation();
  positionBubble();
}
animation.addEventListener("change", () => {
  if (bubble.hidden) openBubble();
  else updateAnimation();
});
reducedMotion.addEventListener("change", updateAnimation);
width.addEventListener("input", () => {
  preferredWidth = width.valueAsNumber;
  syncSize();
  openBubble();
});
height.addEventListener("input", () => {
  syncSize();
  openBubble();
});

new ResizeObserver(syncSize).observe(previewHeader);
syncSize();
openBubble();
