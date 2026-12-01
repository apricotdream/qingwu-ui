import {
  LOADING_CYCLE_MS,
  Loading,
  type LoadingCaptionAnimation,
  type LoadingGraphic,
  type LoadingPosition,
} from "../packages/loading/src/index";
import { requireElement } from "./dom";

const byId = <T extends Element = HTMLElement>(id: string) => requireElement<T>(`#${id}`);
const graphic = byId<HTMLSelectElement>("graphic-mode");
const showCaption = byId<HTMLInputElement>("show-caption");
const caption = byId<HTMLInputElement>("caption-text");
const captionMode = byId<HTMLSelectElement>("caption-mode");
const timeline = byId<HTMLInputElement>("timeline");
const play = byId<HTMLButtonElement>("play");
const position = byId<HTMLSelectElement>("animation-position");
const stampContent = byId<HTMLInputElement>("stamp-content");
const waitForStamp = byId<HTMLInputElement>("wait-for-stamp");
const finish = byId<HTMLButtonElement>("finish");
const flowStatus = byId("flow-status");
const time = byId("time");
const loading = new Loading(byId("stage"), {
  onProgress(elapsedMs) {
    timeline.value = String(elapsedMs / 1000);
    time.textContent = `${(elapsedMs / 1000).toFixed(1)} 秒`;
  },
});

let playing = true;
timeline.max = String(LOADING_CYCLE_MS / 1000);

function updateOptions() {
  const useSplit = graphic.value === "split";
  byId("graphic-help").textContent = useSplit
    ? "每轮切出大小不同的碎片，各自以不同速度归位。"
    : "两个圆点沿轨道环绕。";
  caption.disabled = !showCaption.checked;
  captionMode.disabled = !showCaption.checked;
  loading.setOptions({
    position: position.value as LoadingPosition,
    graphic: graphic.value as LoadingGraphic,
    caption: showCaption.checked ? caption.value : "",
    captionAnimation: captionMode.value as LoadingCaptionAnimation,
    stampText: stampContent.value,
    waitForStamp: waitForStamp.checked,
  });
}

function setPlaybackLabel() {
  play.textContent = playing ? "暂停" : "播放";
}

function setFlowStatus(status: string, ready = false) {
  flowStatus.textContent = status;
  flowStatus.dataset.ready = String(ready);
}

for (const field of [graphic, showCaption, captionMode, position, waitForStamp]) {
  field.addEventListener("change", updateOptions);
}
for (const field of [caption, stampContent]) field.addEventListener("input", updateOptions);

play.addEventListener("click", () => {
  playing = !playing;
  if (playing) loading.play();
  else loading.pause();
  setPlaybackLabel();
});
timeline.addEventListener("input", () => {
  playing = false;
  setPlaybackLabel();
  loading.seek(Number(timeline.value) * 1000);
});
byId("replay").addEventListener("click", () => {
  loading.start();
  playing = true;
  setPlaybackLabel();
  finish.disabled = play.disabled = timeline.disabled = false;
  setFlowStatus("等待任务完成");
});
finish.addEventListener("click", async () => {
  finish.disabled = play.disabled = timeline.disabled = true;
  playing = false;
  setPlaybackLabel();
  const text = stampContent.value.trim() || "通过";
  if (waitForStamp.checked) setFlowStatus(`盖章中 · ${text}`);
  if (await loading.finish()) setFlowStatus(`已进入下一步 · ${text}`, true);
});

updateOptions();
