/**
 * Flashbulb Freeze Frame.
 *
 * Scroll drives a premiere press-line exposure sequence across a step-and-repeat banner:
 * 0.0 -> moody ambient step-and-repeat wall with warm red-carpet spill;
 * 0.5 -> blinding paparazzi flashbulb white-out with diffraction starbursts and high-key flare;
 * 1.0 -> one-beat frozen photographic negative inversion with silver-halide edge sprockets.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'EXPOSURE'; // giant centerpiece display word over the press wall
const SUBLINE = 'AUTUMN PREMIERE · PRESS LINE'; // crisp sub-headline anchored beneath the display word
const REPEAT_MARKS = ['PREMIERE', 'GALA 26', 'CINEMA', 'ARCHIVE']; // step-and-repeat backdrop words
const FLASH_PEAK = 0.5; // scroll fraction of peak xenon flashbulb white-out
const NEGATIVE_START = 0.72; // scroll fraction where the exposure freezes into film negative
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const badgeEl = document.querySelector('[data-badge]');
const modeEl = document.querySelector('[data-mode]');
const metaEl = document.querySelector('[data-meta]');
const captionEl = document.querySelector('[data-caption]');
const frameEl = document.querySelector('[data-frame]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

let W = 1280;
let H = 720;
let dpr = 1;
let currentProgress = 0;

function drawStepAndRepeat(mode, flashAmt, negAmt) {
  // Base wall color transitions: dark velvet -> high-key white-out -> deep cyan-black negative
  if (negAmt > 0.5) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071720');
    bg.addColorStop(0.5, '#0b222e');
    bg.addColorStop(1, '#041218');
    ctx.fillStyle = bg;
  } else if (flashAmt > 0.35) {
    const bg = ctx.createRadialGradient(W * 0.74, H * 0.24, 20, W * 0.5, H * 0.5, W * 0.85);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.45, '#f2f5fa');
    bg.addColorStop(0.82, '#d5dde8');
    bg.addColorStop(1, '#aeb8c7');
    ctx.fillStyle = bg;
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#131319');
    bg.addColorStop(0.65, '#19171e');
    bg.addColorStop(1, '#261217');
    ctx.fillStyle = bg;
  }
  ctx.fillRect(0, 0, W, H);

  // Warm red-carpet floor uplight in ambient; inverted cyan-teal spill in negative
  if (negAmt > 0.5) {
    const spill = ctx.createLinearGradient(0, H * 0.62, 0, H);
    spill.addColorStop(0, 'rgba(60, 210, 235, 0)');
    spill.addColorStop(1, 'rgba(60, 210, 235, 0.22)');
    ctx.fillStyle = spill;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
  } else if (flashAmt < 0.6) {
    const spill = ctx.createLinearGradient(0, H * 0.6, 0, H);
    spill.addColorStop(0, 'rgba(186, 36, 48, 0)');
    spill.addColorStop(1, `rgba(186, 36, 48, ${0.38 * (1 - flashAmt)})`);
    ctx.fillStyle = spill;
    ctx.fillRect(0, H * 0.6, W, H * 0.4);
  }

  // Step-and-repeat editorial banner grid, kept cleanly inside the HUD and sprocket safe zone
  const safeX = 58;
  const safeY = 74;
  const cols = 5;
  const rows = 5;
  const innerW = W - safeX * 2;
  const innerH = H - safeY * 2;
  const cellW = innerW / cols;
  const cellH = innerH / rows;

  ctx.save();
  ctx.beginPath();
  ctx.rect(safeX, safeY, innerW, innerH);
  ctx.clip();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(Math.min(cellW * 0.11, 20))}px "Mona Sans Var", "Inter Var", sans-serif`;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.35);
    for (let c = 0; c < cols; c++) {
      const x = safeX + c * cellW + cellW * 0.5 + offset - (r % 2) * (cellW * 0.18);
      const y = safeY + r * cellH + cellH * 0.5;
      const label = REPEAT_MARKS[(r * 3 + c + 8) % REPEAT_MARKS.length];

      if (negAmt > 0.5) {
        ctx.fillStyle = 'rgba(130, 230, 255, 0.22)';
      } else if (flashAmt > 0.35) {
        ctx.fillStyle = 'rgba(34, 42, 56, 0.2)';
      } else {
        ctx.fillStyle = 'rgba(235, 224, 206, 0.15)';
      }
      ctx.fillText(label, x, y);

      // Small diamond sponsor divider between words
      if (c < cols - 1) {
        ctx.save();
        ctx.translate(x + cellW * 0.5, y);
        ctx.rotate(Math.PI / 4);
        const d = 3.5;
        ctx.fillRect(-d / 2, -d / 2, d, d);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

function drawHeadline(flashAmt, negAmt) {
  const cx = W * 0.5;
  const cy = H * 0.49;
  const fontSize = Math.round(Math.min(W * 0.135, H * 0.24));

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;

  if (negAmt > 0.5) {
    // Photographic negative freeze-frame with crisp chromatic fringe
    ctx.fillStyle = 'rgba(255, 82, 58, 0.55)';
    ctx.fillText(HEADLINE, cx - 5, cy - 1);
    ctx.fillStyle = 'rgba(72, 232, 255, 0.55)';
    ctx.fillText(HEADLINE, cx + 5, cy + 1);

    // Core inverted dark-halide letterfill with bright cyan rim stroke
    ctx.fillStyle = '#06151e';
    ctx.fillText(HEADLINE, cx, cy);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#c8f5ff';
    ctx.strokeText(HEADLINE, cx, cy);
  } else if (flashAmt > 0.35) {
    // High-key flash white-out: blown-out bloom behind stark burned-in charcoal letterforms
    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.95)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#181e28';
    ctx.fillText(HEADLINE, cx, cy);
    ctx.restore();

    // Specular glare slash cutting cleanly across the exposed word
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const glare = ctx.createLinearGradient(cx - W * 0.35, cy - 80, cx + W * 0.35, cy + 80);
    glare.addColorStop(0, 'rgba(255, 255, 255, 0)');
    glare.addColorStop(0.45, `rgba(255, 255, 255, ${0.58 * flashAmt})`);
    glare.addColorStop(0.55, `rgba(255, 255, 255, ${0.72 * flashAmt})`);
    glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glare;
    ctx.fillRect(0, cy - fontSize * 0.7, W, fontSize * 1.4);
    ctx.restore();
  } else {
    // Ambient premiere lighting
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    const ink = ctx.createLinearGradient(0, cy - fontSize * 0.5, 0, cy + fontSize * 0.5);
    ink.addColorStop(0, '#fffaf0');
    ink.addColorStop(0.6, '#e9dfd0');
    ink.addColorStop(1, '#c9b49b');
    ctx.fillStyle = ink;
    ctx.fillText(HEADLINE, cx, cy);
  }

  // Draw subline on a crisp clean badge so it never collides with step-and-repeat marks
  const subFont = Math.round(fontSize * 0.125);
  ctx.font = `600 ${subFont}px "Inter Var", sans-serif`;
  const subW = ctx.measureText(SUBLINE).width + 32;
  const subH = subFont + 16;
  const subY = cy + fontSize * 0.72;

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.beginPath();
  ctx.roundRect(cx - subW / 2, subY - subH / 2, subW, subH, 999);
  if (negAmt > 0.5) {
    ctx.fillStyle = 'rgba(5, 20, 28, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(124, 234, 255, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#8ef0ff';
    ctx.fillText(SUBLINE, cx, subY + 1);
  } else if (flashAmt > 0.35) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(36, 44, 56, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#1b222e';
    ctx.fillText(SUBLINE, cx, subY + 1);
  } else {
    ctx.fillStyle = 'rgba(16, 15, 20, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 108, 100, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f0867e';
    ctx.fillText(SUBLINE, cx, subY + 1);
  }

  ctx.restore();
}

function drawFlashStarburst(x, y, radius, intensity) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);

  // Hot xenon core glow
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
  core.addColorStop(0, `rgba(255, 255, 255, ${0.98 * intensity})`);
  core.addColorStop(0.22, `rgba(235, 245, 255, ${0.78 * intensity})`);
  core.addColorStop(0.55, `rgba(210, 232, 255, ${0.28 * intensity})`);
  core.addColorStop(1, 'rgba(210, 232, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Anamorphic horizontal streak
  const streak = ctx.createLinearGradient(-radius * 1.4, 0, radius * 1.4, 0);
  streak.addColorStop(0, 'rgba(220, 238, 255, 0)');
  streak.addColorStop(0.5, `rgba(255, 255, 255, ${0.92 * intensity})`);
  streak.addColorStop(1, 'rgba(220, 238, 255, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(-radius * 1.4, -3.5, radius * 2.8, 7);

  // 6-point diffraction spikes
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3 + 0.18);
    const spike = ctx.createLinearGradient(0, -radius * 0.72, 0, radius * 0.72);
    spike.addColorStop(0, 'rgba(255, 255, 255, 0)');
    spike.addColorStop(0.5, `rgba(255, 255, 255, ${0.85 * intensity})`);
    spike.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = spike;
    ctx.fillRect(-1.8, -radius * 0.72, 3.6, radius * 1.44);
    ctx.restore();
  }

  ctx.restore();
}

function drawViewfinderAndSprockets(flashAmt, negAmt) {
  const mX = W * 0.065;
  const mY = H * 0.13;
  const cornerLen = 28;

  // Camera viewfinder crop brackets
  ctx.save();
  ctx.strokeStyle = negAmt > 0.5
    ? 'rgba(130, 235, 255, 0.75)'
    : flashAmt > 0.35
      ? 'rgba(24, 30, 42, 0.55)'
      : 'rgba(244, 241, 234, 0.38)';
  ctx.lineWidth = 2;

  const corners = [
    [mX, mY, 1, 1],
    [W - mX, mY, -1, 1],
    [mX, H - mY, 1, -1],
    [W - mX, H - mY, -1, -1],
  ];
  corners.forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x + sx * cornerLen, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * cornerLen);
    ctx.stroke();
  });

  // Film negative side sprocket holes when frozen into negative exposure
  if (negAmt > 0.15) {
    ctx.fillStyle = `rgba(198, 244, 255, ${0.82 * negAmt})`;
    const holeW = 14;
    const holeH = 22;
    const gap = 42;
    const count = Math.floor((H - 120) / gap);
    const startY = (H - count * gap) * 0.5;
    for (let i = 0; i < count; i++) {
      const y = startY + i * gap;
      ctx.beginPath();
      ctx.roundRect(18, y, holeW, holeH, 3);
      ctx.roundRect(W - 18 - holeW, y, holeW, holeH, 3);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAmbientBokeh(flashAmt, negAmt) {
  const spots = [
    [0.14, 0.24, 46],
    [0.86, 0.22, 58],
    [0.11, 0.76, 52],
    [0.88, 0.78, 44],
  ];
  spots.forEach(([rx, ry, r]) => {
    const x = W * rx;
    const y = H * ry;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (negAmt > 0.5) {
      ctx.strokeStyle = 'rgba(110, 232, 255, 0.34)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (flashAmt > 0.35) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(88, 108, 138, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255, 214, 170, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 224, 184, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  });
}

function updateHUD(p, flashAmt, negAmt) {
  badgeEl.classList.remove('is-flash', 'is-neg');
  if (negAmt > 0.5) {
    badgeEl.classList.add('is-neg');
    modeEl.textContent = '03 · NEGATIVE FREEZE FRAME';
    metaEl.textContent = 'SILVER HALIDE · INVERTED · 1 BEAT';
    captionEl.textContent = 'KODAK 400 · FROZEN EXPOSURE';
  } else if (flashAmt > 0.35) {
    badgeEl.classList.add('is-flash');
    modeEl.textContent = '02 · FLASHBULB WHITE-OUT';
    metaEl.textContent = 'XENON STROBE · 1/4000s · +3.0 EV';
    captionEl.textContent = 'PAPARAZZI PEAK · OVEREXPOSED';
  } else {
    modeEl.textContent = '01 · AMBIENT BANNER';
    metaEl.textContent = 'PRESS LINE · 1/60s · ISO 1600';
    captionEl.textContent = 'STEP-AND-REPEAT · PREMIERE WALL';
  }
  frameEl.textContent = `FRAME 24A · ${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

function draw(progress) {
  currentProgress = clamp(progress, 0, 1);
  const p = reduced ? (currentProgress < 0.33 ? 0 : currentProgress < 0.66 ? 0.5 : 1) : currentProgress;

  // Bell curve around FLASH_PEAK (0.5) for the blinding flashbulb white-out
  const flashDist = Math.abs(p - FLASH_PEAK);
  const flashAmt = clamp(1 - smoothstep(0.06, 0.28, flashDist), 0, 1);

  // Smooth transition into the frozen negative frame from NEGATIVE_START -> 1.0
  const negAmt = smoothstep(NEGATIVE_START, 0.92, p);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawStepAndRepeat(p, flashAmt, negAmt);
  drawAmbientBokeh(flashAmt, negAmt);
  drawHeadline(flashAmt, negAmt);

  // Paparazzi xenon flashbulbs firing from upper-right and lower-left during white-out
  if (flashAmt > 0.05) {
    drawFlashStarburst(W * 0.78, H * 0.24, W * 0.36, flashAmt);
    drawFlashStarburst(W * 0.2, H * 0.74, W * 0.26, flashAmt * 0.85);
  }

  drawViewfinderAndSprockets(flashAmt, negAmt);
  updateHUD(currentProgress, flashAmt, negAmt);
}

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  draw(currentProgress);
}

async function init() {
  try {
    await document.fonts.load('800 140px "Mona Sans Var"');
  } catch (_) {
    // fallback font if load rejects
  }
  await document.fonts.ready;
  resize();

  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      draw(self.progress);
    },
  });

  window.addEventListener('resize', resize);
}

init();
