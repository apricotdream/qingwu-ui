import { requireElement } from "./dom";

const modal = requireElement<HTMLDialogElement>("#export-modal");
const panel = requireElement<HTMLFormElement>("#export-settings");
const scrim = requireElement(".scrim");
const launcher = requireElement("#launcher");
const launcherIcon = requireElement(".launcher-icon");
const body = requireElement("#modal-content");
const hideScrollbar = requireElement<HTMLInputElement>("#hide-scrollbar");
const transparentBackdrop = requireElement<HTMLInputElement>("#transparent-backdrop");
const status = requireElement("#status");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let opening: Animation[] = [];
let closing = false;
let savedSettings = new FormData(panel);

function dockFrame() {
  const icon = launcherIcon.getBoundingClientRect();
  const frame = panel.getBoundingClientRect();
  const x = icon.left + icon.width / 2 - (frame.left + frame.width / 2);
  const y = icon.top + icon.height / 2 - (frame.top + frame.height / 2);
  return {
    transform: `translate(${x}px, ${y}px) scale(${icon.width / frame.width}, ${icon.height / frame.height})`,
    opacity: 0,
  };
}

launcher.addEventListener("click", () => {
  for (const field of panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[name]")) {
    if (field instanceof HTMLInputElement && field.type === "checkbox")
      field.checked = savedSettings.has(field.name);
    else field.value = String(savedSettings.get(field.name) ?? "");
  }
  modal.showModal();
  body.scrollTop = 0;
  const start = reducedMotion.matches ? { opacity: 0 } : dockFrame();
  opening = [
    panel.animate([start, { transform: "none", opacity: 1 }], {
      duration: reducedMotion.matches ? 100 : 420,
      easing: "cubic-bezier(.18, .8, .25, 1)",
    }),
    scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" }),
  ];
});

async function closeModal() {
  if (!modal.open || closing) return;
  closing = true;
  const panelStyle = getComputedStyle(panel);
  const start = { transform: panelStyle.transform, opacity: panelStyle.opacity };
  const scrimOpacity = getComputedStyle(scrim).opacity;
  for (const animation of opening) animation.cancel();
  const end = reducedMotion.matches ? { opacity: 0 } : dockFrame();
  const duration = reducedMotion.matches ? 100 : 290;
  const shrink = panel.animate([start, end], {
    duration,
    easing: "cubic-bezier(.55, .05, .8, .4)",
    fill: "forwards",
  });
  const fade = scrim.animate([{ opacity: scrimOpacity }, { opacity: 0 }], {
    duration,
    fill: "forwards",
  });
  await shrink.finished;
  modal.close();
  launcher.focus({ preventScroll: true });
  shrink.cancel();
  fade.cancel();
  closing = false;
}

for (const button of modal.querySelectorAll("[data-dismiss]"))
  button.addEventListener("click", closeModal);
scrim.addEventListener("click", () => {
  if (!modal.hasAttribute("data-transparent-backdrop")) closeModal();
});
modal.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeModal();
});
panel.addEventListener("submit", (event) => {
  event.preventDefault();
  if (closing) return;
  savedSettings = new FormData(panel);
  closeModal().then(() => {
    status.textContent = `当前导出格式为 ${savedSettings.get("format")}`;
  });
});
hideScrollbar.addEventListener("change", () => {
  body.classList.toggle("hide-scrollbar", hideScrollbar.checked);
});
transparentBackdrop.addEventListener("change", () => {
  modal.toggleAttribute("data-transparent-backdrop", transparentBackdrop.checked);
});
