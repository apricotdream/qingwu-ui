import { requireElement } from "./dom";

interface Piece {
  path: SVGPathElement;
  x: number;
  y: number;
  rotation: number;
  returnDuration: number;
}

const byId = <T extends Element = HTMLElement>(id: string) => requireElement<T>(`#${id}`);
const graphicMode = byId<HTMLSelectElement>("graphic-mode");
const showCaption = byId<HTMLInputElement>("show-caption");
const captionText = byId<HTMLInputElement>("caption-text");
const captionMode = byId<HTMLSelectElement>("caption-mode");
const caption = byId("caption");
const captionVisible = byId("caption-visible");
const timeline = byId<HTMLInputElement>("timeline");
const play = byId("play");
const split = byId<SVGGElement>("split");
const orbit = byId<SVGGElement>("orbit");
const wholeCircle = byId<SVGCircleElement>("whole-circle");
const pieceGroup = byId<SVGGElement>("pieces");
const orbitDots = byId<SVGGElement>("orbit-dots");
const duration = Number(timeline.max) * 1000;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const segmenter = new Intl.Segmenter("zh", { granularity: "grapheme" });

let pieces: Piece[] = [];
let characters: string[] = [];
let time = 0;
let running = false;
let lastFrame: number | undefined;
let frameId = 0;
let showStatic = reduceMotion.matches;

function shuffle(values: number[]) {
  return values
    .map((value) => ({ value, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);
}

function makePieces() {
  const turns = shuffle([0.3, 0.55, 0.9, 1.25, 1.65].map((weight) => weight + Math.random() * 0.3));
  const returnDurations = shuffle(
    [0.32, 0.47, 0.62, 0.77, 0.92].map((seconds) => seconds + Math.random() * 0.12),
  );
  const total = turns.reduce((sum, turn) => sum + turn, 0);
  let angle = Math.random() * 2 * Math.PI;
  const point = (radians: number) =>
    [60 + 31 * Math.cos(radians), 60 + 31 * Math.sin(radians)].join(" ");

  pieces = turns.map((turn, index) => {
    const start = angle;
    angle += (turn / total) * 2 * Math.PI;
    const middle = (start + angle) / 2;
    const distance = 13 + Math.random() * 8;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M 60 60 L ${point(start)} A 31 31 0 0 1 ${point(angle)} Z`);

    return {
      path,
      x: Math.cos(middle) * distance,
      y: Math.sin(middle) * distance,
      rotation: (Math.random() - 0.5) * 20,
      returnDuration: returnDurations[index] ?? 0.32,
    };
  });
  pieceGroup.replaceChildren(...pieces.map(({ path }) => path));
}

function ease(value: number) {
  const progress = Math.max(0, Math.min(1, value));
  return progress * progress * (3 - 2 * progress);
}

function render() {
  const seconds = time / 1000;
  const splitElapsed = seconds - 0.28;
  const returnElapsed = seconds - 1.02;
  const separation = showStatic ? 0 : ease(splitElapsed / 0.58);
  let isSplit = false;
  for (const { path, x, y, rotation, returnDuration } of pieces) {
    const spread = separation * (1 - ease(returnElapsed / returnDuration));
    isSplit ||= spread > 0;
    path.setAttribute(
      "transform",
      `translate(${x * spread} ${y * spread}) rotate(${rotation * spread} 60 60)`,
    );
  }
  const isMerged = returnElapsed >= 0 && !isSplit;
  const splitColorProgress = ease((splitElapsed - 0.1) / 0.18);
  const mergeColorWeight = isMerged ? 1 : 1 - splitColorProgress;
  split.style.setProperty("--merge-color-weight", `${showStatic ? 0 : mergeColorWeight * 100}%`);
  wholeCircle.toggleAttribute("hidden", isSplit);
  pieceGroup.toggleAttribute("hidden", !isSplit);
  orbitDots.setAttribute("transform", `rotate(${showStatic ? 0 : (360 * time) / duration} 60 60)`);

  const mode = showStatic ? "static" : captionMode.value;
  const typeProgress = Math.min(
    characters.length,
    Math.floor(time / Math.min(88, 1250 / characters.length)) + 1,
  );
  const typedCount = mode === "typewriter" ? typeProgress : characters.length;
  const visibleText = characters.slice(0, typedCount).join("");
  if (captionVisible.textContent !== visibleText) captionVisible.textContent = visibleText;
  captionVisible.style.opacity = mode === "fade" ? String(ease(seconds / 0.58)) : "1";
  caption.dataset.caret = String(mode === "typewriter" && typedCount < characters.length);
  timeline.value = String(seconds);
  byId("time").textContent = `${seconds.toFixed(1)} 秒`;
}

function tick(now: number) {
  if (lastFrame !== undefined) time += now - lastFrame;
  lastFrame = now;
  if (time >= duration) {
    time %= duration;
    makePieces();
  }
  render();
  frameId = requestAnimationFrame(tick);
}

function setPlaying(playing: boolean) {
  running = playing;
  play.textContent = playing ? "暂停" : "播放";
  cancelAnimationFrame(frameId);
  lastFrame = undefined;
  if (playing) {
    showStatic = false;
    frameId = requestAnimationFrame(tick);
  }
}

function updateCaption() {
  const text = captionText.value;
  const visible = showCaption.checked && text.trim().length > 0;
  characters = Array.from(segmenter.segment(text), ({ segment }) => segment);
  byId("announcement").textContent = visible ? text : "加载中";
  byId("caption-width").textContent = text;
  caption.hidden = !visible;
  captionText.disabled = !showCaption.checked;
  captionMode.disabled = !showCaption.checked;
  render();
}

graphicMode.addEventListener("change", () => {
  const useSplit = graphicMode.value === "split";
  split.toggleAttribute("hidden", !useSplit);
  orbit.toggleAttribute("hidden", useSplit);
  byId("graphic-help").textContent = useSplit
    ? "每轮切出大小不同的碎片，各自以不同速度归位。"
    : "示例 SVG 用两个圆点沿轨道环绕。";
  time = 0;
  render();
});
showCaption.addEventListener("change", updateCaption);
captionText.addEventListener("input", updateCaption);
captionMode.addEventListener("change", () => {
  time = 0;
  render();
});
play.addEventListener("click", () => setPlaying(!running));
byId("replay").addEventListener("click", () => {
  time = 0;
  makePieces();
  setPlaying(true);
  render();
});
timeline.addEventListener("input", () => {
  setPlaying(false);
  showStatic = false;
  time = Number(timeline.value) * 1000;
  render();
});
reduceMotion.addEventListener("change", () => {
  if (reduceMotion.matches) {
    setPlaying(false);
    showStatic = true;
    render();
  }
});

makePieces();
updateCaption();
setPlaying(!reduceMotion.matches);
