const palette = ["#ffe17c", "#ff8f69", "#ff8bbc", "#bd9cff", "#7ddaff", "#8fffd3"] as const;
const duration = 2.36;
const fireworkBursts = [
  { x: 0, y: 0, at: 0.32, size: 1, color: "#ffdc85" },
  { x: -0.27, y: -0.13, at: 0.52, size: 0.72, color: "#8cddff" },
  { x: 0.27, y: -0.1, at: 0.65, size: 0.74, color: "#ff8fbc" },
  { x: -0.17, y: 0.13, at: 0.93, size: 0.55, color: "#9dffd4" },
  { x: 0.2, y: 0.11, at: 1.08, size: 0.57, color: "#ceaeff" },
];

function createFireworks() {
  return fireworkBursts.map((burst) => ({
    ...burst,
    sparks: Array.from({ length: Math.round(96 * burst.size) }, (_, i) => {
      const angle = i * 2.39996 + Math.random() * 0.09;
      const ring = i % 3 === 0 ? 0.55 : 1;
      const speed = ring * (0.76 + Math.random() * 0.3);
      return {
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed,
        life: 0.68 + Math.random() * 0.56,
        flare: i % 7 === 0,
        color: i % 4 === 0 ? "#fff5d7" : burst.color,
      };
    }),
  }));
}

function createConfetti() {
  return Array.from({ length: 145 }, (_, i) => {
    const angle = i * 2.39996;
    const speed = 0.36 + Math.random() * 0.68;
    return {
      x: Math.cos(angle) * speed,
      y: Math.sin(angle) * speed - 0.43,
      rotation: Math.random() * 6.28,
      spin: (Math.random() - 0.5) * 12,
      delay: Math.random() * 0.26,
      length: 0.008 + Math.random() * 0.011,
      width: 0.0035 + Math.random() * 0.003,
      ribbon: i % 8 === 0,
      color: palette[i % palette.length] ?? palette[0],
    };
  });
}

export type CelebrationEffect = "combined" | "confetti" | "fireworks";

function drawFireworks(
  ctx: CanvasRenderingContext2D,
  fireworks: ReturnType<typeof createFireworks>,
  time: number,
  size: number,
) {
  for (const { x, y, at, size: burstSize, color, sparks } of fireworks) {
    const age = time - at;
    const cx = x * size;
    const cy = y * size;
    const rise = 1 + age / 0.26;
    if (rise < 0) continue;

    if (age < 0) {
      const from = Math.max(0, rise - 0.29);
      ctx.lineCap = "round";
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.min(1, rise * 4);
      ctx.beginPath();
      ctx.moveTo(cx * from ** 1.5, cy + size * 0.3 * (1 - from) ** 2);
      ctx.lineTo(cx * rise ** 1.5, cy + size * 0.3 * (1 - rise) ** 2);
      ctx.stroke();
      continue;
    }

    if (age < 0.21) {
      const flash = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.095 * burstSize);
      flash.addColorStop(0, "#fff7d8");
      flash.addColorStop(0.22, color);
      flash.addColorStop(1, `${color}00`);
      ctx.globalAlpha = 0.85 * (1 - age / 0.21) ** 2;
      ctx.fillStyle = flash;
      ctx.fillRect(cx - size * 0.1, cy - size * 0.1, size * 0.2, size * 0.2);
    }

    const radius = size * 0.245 * burstSize;
    const spread = (1 - Math.exp(-age * 3.6)) * radius;
    const previous = Math.max(0, age - 0.075);
    const tail = (1 - Math.exp(-previous * 3.6)) * radius;
    for (const spark of sparks) {
      if (age >= spark.life) continue;
      const headX = cx + spark.x * spread;
      const headY = cy + spark.y * spread + age ** 2 * size * 0.052;
      const fade = (1 - age / spark.life) ** 0.85;

      ctx.globalAlpha = fade * 0.24;
      ctx.lineWidth = spark.flare ? 4.5 : 2.7;
      ctx.strokeStyle = spark.color;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + spark.x * tail, cy + spark.y * tail + previous ** 2 * size * 0.052);
      ctx.lineTo(headX, headY);
      ctx.stroke();
      ctx.globalAlpha = fade;
      ctx.lineWidth = spark.flare ? 1.65 : 1;
      ctx.stroke();

      if (spark.flare) {
        const glint = Math.max(0, Math.sin(age * 35 + spark.x * 11));
        const length = 1 + 3 * fade * glint;
        ctx.globalAlpha = fade * (0.24 + glint * 0.76);
        ctx.fillStyle = "#fff8e2";
        ctx.fillRect(headX - length / 2, headY - 0.5, length, 1);
        ctx.fillRect(headX - 0.5, headY - length / 2, 1, length);
      }
    }
  }
}

function drawConfetti(
  ctx: CanvasRenderingContext2D,
  confetti: ReturnType<typeof createConfetti>,
  time: number,
  size: number,
) {
  for (const piece of confetti) {
    const age = time - 0.075 - piece.delay;
    if (age < 0 || age >= 1.95) continue;
    const distance = (1 - Math.exp(-age * 2.45)) * size * 0.48;
    const x = piece.x * distance + Math.sin(age * 5 + piece.rotation) * age * size * 0.018;
    const y = piece.y * distance + age ** 2 * size * 0.16;
    const flip = Math.cos(age * (5 + Math.abs(piece.spin)) + piece.rotation);
    const length = piece.length * size;
    const width = piece.width * size;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(piece.rotation + age * piece.spin);
    ctx.scale(1, flip);
    ctx.globalAlpha = Math.min(1, age * 14, (1.95 - age) * 2.8) * (0.55 + Math.abs(flip) * 0.45);
    if (piece.ribbon) {
      ctx.lineWidth = width * 0.65;
      ctx.strokeStyle = piece.color;
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.bezierCurveTo(-length * 0.5, -width * 3, length * 0.5, width * 3, length, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = piece.color;
      ctx.fillRect(-length / 2, -width / 2, length, width);
    }
    ctx.restore();
  }
}

export async function playCelebration(
  doc: Document,
  effect: CelebrationEffect,
  signal: AbortSignal,
) {
  const view = doc.defaultView;
  if (!view || !doc.body || signal.aborted) return;

  const canvas = doc.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const quiet = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const end = quiet ? 0.28 : duration;
  const fireworks = effect === "confetti" ? [] : createFireworks();
  const confetti = effect === "fireworks" ? [] : createConfetti();
  canvas.className = "qw-btn-celebration";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;pointer-events:none;z-index:2147483647";

  // 手动 popover 进入浏览器顶层，也能显示在模态弹窗上方。
  const hasTopLayer = typeof canvas.showPopover === "function";
  if (hasTopLayer) canvas.popover = "manual";
  doc.body.append(canvas);

  try {
    if (hasTopLayer) canvas.showPopover();
    await new Promise<void>((resolve) => {
      let start: number | undefined;
      let request: number;

      const finish = () => {
        view.cancelAnimationFrame(request);
        signal.removeEventListener("abort", finish);
        resolve();
      };

      const frame = (now: number) => {
        start ??= now;
        const time = (now - start) / 1000;
        if (time >= end) {
          finish();
          return;
        }

        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const pixelRatio = Math.min(view.devicePixelRatio, 2);
        const pixelWidth = Math.round(width * pixelRatio);
        const pixelHeight = Math.round(height * pixelRatio);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
          canvas.width = pixelWidth;
          canvas.height = pixelHeight;
        }
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        ctx.clearRect(0, 0, width, height);
        const fade = Math.min(1, time * 9, (end - time) * 3.4);
        ctx.globalAlpha = fade * 0.76;
        if (quiet) canvas.style.opacity = String(fade * 0.52);
        ctx.fillStyle = "#10192b";
        ctx.fillRect(0, 0, width, height);
        ctx.translate(width / 2, height / 2);
        const size = Math.min(width, height * 1.3, 1040);
        drawFireworks(ctx, fireworks, quiet ? 0.84 : time, size);
        drawConfetti(ctx, confetti, quiet ? 0.68 : time, size);
        request = view.requestAnimationFrame(frame);
      };

      if (signal.aborted) {
        resolve();
        return;
      }
      signal.addEventListener("abort", finish);
      request = view.requestAnimationFrame(frame);
    });
  } finally {
    canvas.remove();
  }
}
