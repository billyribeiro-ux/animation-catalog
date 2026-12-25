import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const W = 304;
const H = 190;
const SCRUB = 0.65;
const START_ROW = 16.42;

const PAPER = [243, 236, 222];
const INK = [22, 19, 16];
const HEAD_GLOW = [196, 57, 34];

const canvas = document.getElementById('plate');
const ctx = canvas.getContext('2d', { alpha: false });
const carriageRail = document.getElementById('carriageRail');
const printHead = document.getElementById('printHead');
const progressFill = document.getElementById('progressFill');

const dirBadge = document.getElementById('dirBadge');
const kCellLeft = document.getElementById('kCellLeft');
const kTextLeft = document.getElementById('kTextLeft');
const kCellRight = document.getElementById('kCellRight');
const kTextRight = document.getElementById('kTextRight');
const wDownLeft = document.getElementById('wDownLeft');
const wDown = document.getElementById('wDown');
const wDownRight = document.getElementById('wDownRight');
const aForward = document.getElementById('aForward');
const kernelCaption = document.getElementById('kernelCaption');
const rowVal = document.getElementById('rowVal');
const pctVal = document.getElementById('pctVal');
const dotsVal = document.getElementById('dotsVal');
const errVal = document.getElementById('errVal');
const stageCoord = document.getElementById('stageCoord');
const stageState = document.getElementById('stageState');

const srcRGBA = new Uint8ClampedArray(W * H * 4);
const workLuma = new Float32Array(W * H);
const bitOut = new Uint8Array(W * H);
const rowDotCum = new Uint32Array(H);
const rowErrAbs = new Float32Array(H);
const errSnapshot = new Float32Array(W * H);

const frameData = ctx.createImageData(W, H);
const outPixels = frameData.data;

let ready = false;
let currentProgress = 0;

function buildSourceAndDiffusion(img) {
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const octx = off.getContext('2d', { alpha: false });

  // Cover-fit image into plate
  const ir = img.width / img.height;
  const cr = W / H;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (ir > cr) {
    sw = img.height * cr;
    sx = (img.width - sw) * 0.5;
  } else {
    sh = img.width / cr;
    sy = (img.height - sh) * 0.5;
  }
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);

  const raw = octx.getImageData(0, 0, W, H).data;

  // Build gentle tonal continuous-tone sepia/duotone source + luminance buffer
  for (let i = 0; i < W * H; i++) {
    const r = raw[i * 4];
    const g = raw[i * 4 + 1];
    const b = raw[i * 4 + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // Slight editorial contrast curve so sky stipples delicately and ridges hold deep ink
    const toned = Math.max(0.02, Math.min(0.985, (lum - 0.5) * 1.12 + 0.53));
    workLuma[i] = toned;

    // Warm archival tint on the un-diffused continuous-tone side
    const sr = raw[i * 4] * 0.68 + PAPER[0] * 0.32;
    const sg = raw[i * 4 + 1] * 0.66 + PAPER[1] * 0.34;
    const sb = raw[i * 4 + 2] * 0.6 + PAPER[2] * 0.4;
    srcRGBA[i * 4] = sr;
    srcRGBA[i * 4 + 1] = sg;
    srcRGBA[i * 4 + 2] = sb;
    srcRGBA[i * 4 + 3] = 255;
  }

  // Serpentine Floyd-Steinberg diffusion pass
  let cumulativeDots = 0;
  for (let y = 0; y < H; y++) {
    const ltr = y % 2 === 0;
    const xStart = ltr ? 0 : W - 1;
    const xEnd = ltr ? W : -1;
    const dir = ltr ? 1 : -1;
    let errSum = 0;

    for (let x = xStart; x !== xEnd; x += dir) {
      const idx = y * W + x;
      const oldVal = workLuma[idx];
      const newVal = oldVal < 0.5 ? 0 : 1;
      bitOut[idx] = newVal;
      if (newVal === 0) cumulativeDots++;

      const err = oldVal - newVal;
      errSum += Math.abs(err);
      errSnapshot[idx] = err;

      // Distribute downhill error into the four forward/lower neighbours
      const nx = x + dir;
      if (nx >= 0 && nx < W) {
        workLuma[idx + dir] += err * (7 / 16);
      }
      if (y + 1 < H) {
        const below = (y + 1) * W + x;
        const backX = x - dir;
        if (backX >= 0 && backX < W) {
          workLuma[below - dir] += err * (3 / 16);
        }
        workLuma[below] += err * (5 / 16);
        if (nx >= 0 && nx < W) {
          workLuma[below + dir] += err * (1 / 16);
        }
      }
    }
    rowDotCum[y] = cumulativeDots;
    rowErrAbs[y] = errSum / W;
  }

  ready = true;
}

function updateKernelDiagram(ltr, complete) {
  if (complete) {
    dirBadge.textContent = 'DONE';
    kernelCaption.textContent =
      'Every pixel has been quantised and its rounding error diffused downhill into the carbon ink plate.';
    return;
  }
  if (ltr) {
    dirBadge.textContent = 'L → R';
    kCellLeft.setAttribute('fill', 'rgba(22,20,17,0.04)');
    kCellLeft.setAttribute('stroke', 'rgba(22,20,17,0.12)');
    kTextLeft.textContent = 'DONE';
    kTextLeft.setAttribute('y', '32');
    kTextLeft.setAttribute('font-size', '10');
    kTextLeft.setAttribute('font-weight', '400');
    kTextLeft.setAttribute('fill', '#8b8273');

    kCellRight.setAttribute('fill', 'rgba(196,57,34,0.14)');
    kCellRight.setAttribute('stroke', 'rgba(196,57,34,0.45)');
    kTextRight.textContent = '7/16';
    kTextRight.setAttribute('y', '33');
    kTextRight.setAttribute('font-size', '15');
    kTextRight.setAttribute('font-weight', '700');
    kTextRight.setAttribute('fill', '#c43922');

    wDownLeft.textContent = '3/16';
    wDown.textContent = '5/16';
    wDownRight.textContent = '1/16';
    aForward.setAttribute('x1', '170');
    aForward.setAttribute('x2', '180');
    kernelCaption.textContent =
      'Even rows march left to right, pushing 43.7% of rounding error forward and the remainder down-slope.';
  } else {
    dirBadge.textContent = 'R ← L';
    kCellRight.setAttribute('fill', 'rgba(22,20,17,0.04)');
    kCellRight.setAttribute('stroke', 'rgba(22,20,17,0.12)');
    kTextRight.textContent = 'DONE';
    kTextRight.setAttribute('y', '32');
    kTextRight.setAttribute('font-size', '10');
    kTextRight.setAttribute('font-weight', '400');
    kTextRight.setAttribute('fill', '#8b8273');

    kCellLeft.setAttribute('fill', 'rgba(196,57,34,0.14)');
    kCellLeft.setAttribute('stroke', 'rgba(196,57,34,0.45)');
    kTextLeft.textContent = '7/16';
    kTextLeft.setAttribute('y', '33');
    kTextLeft.setAttribute('font-size', '15');
    kTextLeft.setAttribute('font-weight', '700');
    kTextLeft.setAttribute('fill', '#c43922');

    wDownLeft.textContent = '1/16';
    wDown.textContent = '5/16';
    wDownRight.textContent = '3/16';
    aForward.setAttribute('x1', '94');
    aForward.setAttribute('x2', '84');
    kernelCaption.textContent =
      'Odd rows reverse right to left so residual ink bias cancels out instead of forming diagonal worms.';
  }
}

function render(p) {
  if (!ready) return;
  currentProgress = Math.max(0, Math.min(1, p));

  const complete = currentProgress >= 0.995;
  const totalSteps = (H - START_ROW) * W;
  const floatPos = START_ROW * W + currentProgress * totalSteps;
  const activeRow = complete ? H - 1 : Math.min(H - 1, Math.floor(floatPos / W));
  const rowFrac = complete ? 1 : (floatPos / W) - activeRow;
  const ltr = activeRow % 2 === 0;
  const headX = complete ? (ltr ? W - 1 : 0) : Math.round(ltr ? rowFrac * (W - 1) : (1 - rowFrac) * (W - 1));

  // Paint output buffer: diffused above frontier, continuous-tone below, warm vermilion error plume along downhill wave
  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    if (complete || y < activeRow) {
      for (let x = 0; x < W; x++) {
        const i = rowOff + x;
        const o = i * 4;
        const c = bitOut[i] === 0 ? INK : PAPER;
        outPixels[o] = c[0];
        outPixels[o + 1] = c[1];
        outPixels[o + 2] = c[2];
        outPixels[o + 3] = 255;
      }
    } else if (y === activeRow) {
      for (let x = 0; x < W; x++) {
        const i = rowOff + x;
        const o = i * 4;
        const passed = ltr ? x <= headX : x >= headX;
        if (passed) {
          const c = bitOut[i] === 0 ? INK : PAPER;
          // Subtle warm highlight right behind the print head
          const dist = Math.abs(x - headX);
          const heat = dist < 24 ? (1 - dist / 24) * 0.42 : 0;
          outPixels[o] = c[0] * (1 - heat) + HEAD_GLOW[0] * heat;
          outPixels[o + 1] = c[1] * (1 - heat) + HEAD_GLOW[1] * heat;
          outPixels[o + 2] = c[2] * (1 - heat) + HEAD_GLOW[2] * heat;
          outPixels[o + 3] = 255;
        } else {
          outPixels[o] = srcRGBA[o];
          outPixels[o + 1] = srcRGBA[o + 1];
          outPixels[o + 2] = srcRGBA[o + 2];
          outPixels[o + 3] = 255;
        }
      }
    } else if (y <= activeRow + 6) {
      // Downhill error-diffusion plume flowing into upcoming rows
      const dy = y - activeRow;
      const falloff = 1 - dy / 7;
      for (let x = 0; x < W; x++) {
        const i = rowOff + x;
        const o = i * 4;
        const dx = Math.abs(x - headX);
        const plume = dx < 46 ? Math.pow(1 - dx / 46, 1.5) * falloff : 0;
        const errMag = Math.min(1, Math.abs(errSnapshot[i]) * 2.2);
        const blend = plume * (0.2 + errMag * 0.65);
        outPixels[o] = srcRGBA[o] * (1 - blend) + HEAD_GLOW[0] * blend;
        outPixels[o + 1] = srcRGBA[o + 1] * (1 - blend) + HEAD_GLOW[1] * blend;
        outPixels[o + 2] = srcRGBA[o + 2] * (1 - blend) + HEAD_GLOW[2] * blend;
        outPixels[o + 3] = 255;
      }
    } else {
      for (let x = 0; x < W; x++) {
        const o = (rowOff + x) * 4;
        outPixels[o] = srcRGBA[o];
        outPixels[o + 1] = srcRGBA[o + 1];
        outPixels[o + 2] = srcRGBA[o + 2];
        outPixels[o + 3] = 255;
      }
    }
  }

  ctx.putImageData(frameData, 0, 0);

  // Move carriage rail & print head indicator
  const cw = canvas.clientWidth || 796;
  const ch = canvas.clientHeight || 498;
  const yPct = (activeRow + 0.5) / H;
  const xPct = (headX + 0.5) / W;

  carriageRail.style.top = `${yPct * 100}%`;
  carriageRail.style.opacity = complete ? '0.18' : '0.92';

  printHead.style.left = `${xPct * cw}px`;
  printHead.style.top = `${yPct * ch}px`;
  printHead.style.opacity = complete ? '0' : '1';

  progressFill.style.width = `${(complete ? 1 : currentProgress) * 100}%`;

  // Update telemetry
  const dispRow = String(complete ? H : activeRow + 1).padStart(3, '0');
  const dispX = String(headX).padStart(3, '0');
  rowVal.textContent = `${dispRow} / ${H}`;
  pctVal.textContent = `${String(Math.round((complete ? 1 : (activeRow + 1) / H) * 100)).padStart(2, '0')}%`;
  const dots = rowDotCum[complete ? H - 1 : activeRow];
  dotsVal.textContent = dots >= 1000 ? `${(dots / 1000).toFixed(1)}k` : String(dots);
  const avgErr = rowErrAbs[complete ? H - 1 : activeRow];
  errVal.textContent = complete ? '0.000' : `±${avgErr.toFixed(3)}`;
  stageCoord.textContent = `X ${dispX} · Y ${dispRow}`;

  if (currentProgress < 0.25) {
    stageState.textContent = 'I · PASS INITIATED';
  } else if (currentProgress < 0.96) {
    stageState.textContent = 'II · ERROR FLOWING DOWNHILL';
  } else {
    stageState.textContent = 'III · PLATE DIFFUSED';
  }

  updateKernelDiagram(ltr, complete);
}

const img = new Image();
img.src = '/assets/depth-color.jpg';
await new Promise((resolve) => {
  if (img.complete) resolve();
  else img.onload = resolve;
});

buildSourceAndDiffusion(img);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  const proxy = { p: 0 };
  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => render(currentProgress));
