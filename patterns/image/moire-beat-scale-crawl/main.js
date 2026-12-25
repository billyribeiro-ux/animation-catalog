import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('moire-canvas');
const ctx = canvas.getContext('2d');
const stagePill = document.getElementById('stage-pill');
const scaleVal = document.getElementById('scale-val');
const beatVal = document.getElementById('beat-val');
const spectrumFill = document.getElementById('spectrum-fill');
const noteVal = document.getElementById('note-val');
const stepItems = Array.from(document.querySelectorAll('.step-item'));

const CONFIG = {
  scrub: 0.6,
  maxDpr: 1.5,
  fieldW: 520,
  fieldH: 360,
  minScale: 0.63,
  maxScale: 1.14,
};

let width = 1280;
let height = 720;
let dpr = 1;
let progress = 0;

// Offscreen moiré image buffer for ultra-sharp fast software rendering
const fieldCanvas = document.createElement('canvas');
fieldCanvas.width = CONFIG.fieldW;
fieldCanvas.height = CONFIG.fieldH;
const fieldCtx = fieldCanvas.getContext('2d');
const fieldData = fieldCtx.createImageData(CONFIG.fieldW, CONFIG.fieldH);
const pixels = fieldData.data;

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

function smoothBell(t) {
  // Smooth symmetric peak at t = 0.5, exactly 0 at t = 0 and t = 1
  const s = Math.sin(clamp(t) * Math.PI);
  return Math.pow(s, 1.35);
}

function renderMoireBuffer(t, beatAmt, scaleValNum) {
  const w = CONFIG.fieldW;
  const h = CONFIG.fieldH;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const invScale = 1 / scaleValNum;
  const phase = t * 6.5;

  // Fine textile warp/weft & halftone base parameters
  const baseFreq = 1.48 * invScale;
  const orbX = cx * 0.94;
  const orbY = cy * 0.96;
  const orbR = Math.min(w, h) * 0.34;

  // Slight angular & radial pitch mismatch produces sweeping concentric interference rings
  const ringFreq = 0.24 + beatAmt * 0.095;
  const screenTilt = 0.055 * beatAmt;
  const cosT = Math.cos(screenTilt);
  const sinT = Math.sin(screenTilt);

  let idx = 0;
  for (let y = 0; y < h; y++) {
    const dy0 = y - cy;
    const ny = (y / h) * 2 - 1;
    const foldWave = Math.sin(ny * 4.4 + 0.55) * 0.14;

    for (let x = 0; x < w; x++) {
      const dx0 = x - cx;
      const nx = (x / w) * 2 - 1;

      // Sculptural drapery folds across cool grey cloth backdrop
      const clothFold =
        0.52 +
        0.21 * Math.sin(nx * 5.2 + Math.sin(ny * 2.1) * 1.4) +
        0.11 * Math.sin(nx * 10.6 - ny * 3.8) +
        0.07 * foldWave;

      // Central architectural halftone sphere + concentric guilloché medallion
      const sx = x - orbX;
      const sy = y - orbY;
      const sd = Math.sqrt(sx * sx + sy * sy);
      const inOrb = sd < orbR;

      let tone = clothFold;
      let isOrbEdge = false;
      if (inOrb) {
        const u = sx / orbR;
        const v = sy / orbR;
        const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        // Key light from top-left for crisp studio chiaroscuro
        const light = Math.max(0, u * -0.46 + v * -0.5 + z * 0.74);
        const rim = Math.pow(1 - z, 2.4) * 0.22;
        tone = 0.16 + Math.pow(light, 1.15) * 0.78 + rim;
        isOrbEdge = sd > orbR - 2.4;
      } else {
        // Soft drop shadow cast by sphere onto the silk weave
        const shX = x - (orbX + 24);
        const shY = y - (orbY + 18);
        const shD = Math.sqrt(shX * shX + shY * shY);
        if (shD < orbR * 1.06) {
          const shF = clamp((orbR * 1.06 - shD) / (orbR * 0.42));
          tone *= 1 - shF * 0.36;
        }
      }

      // Fine crisp silk warp-and-weft weave (high frequency over cloth)
      const rx = dx0 * cosT - dy0 * sinT;
      const ry = dx0 * sinT + dy0 * cosT;
      const warp = Math.sin(rx * baseFreq + ny * 3.8 * (1 - (inOrb ? 0.5 : 0)));
      const weft = Math.sin(ry * baseFreq * 0.94);
      const weave = 0.5 + 0.25 * warp + 0.25 * weft;

      // Crisp circular halftone dot screen across sphere (angled 45 deg)
      const cell = (inOrb ? 7.6 : 9.0) * scaleValNum;
      const rotX = dx0 * 0.7071 - dy0 * 0.7071;
      const rotY = dx0 * 0.7071 + dy0 * 0.7071;
      const uCell = ((rotX / cell) % 1 + 1) % 1 - 0.5;
      const vCell = ((rotY / cell) % 1 + 1) % 1 - 0.5;
      const dCell = Math.sqrt(uCell * uCell + vCell * vCell);
      const dotRadius = Math.sqrt(clamp(1 - tone)) * 0.52;
      const aa = 0.08;
      const inkMask = clamp((dCell - dotRadius) / aa + 0.5, 0, 1);
      const halftone = inOrb ? 0.22 + inkMask * 0.78 : 1;

      // Combine into cool neutral grey base print
      let baseGrey = inOrb
        ? lerp(tone, halftone * 0.94, 0.58)
        : clamp(tone * (0.86 + 0.14 * weave) + (weave - 0.5) * 0.055);

      // Sharpened resolution polish at t -> 1.0
      if (t > 0.65) {
        const polish = clamp((t - 0.65) / 0.35);
        baseGrey = lerp(baseGrey, Math.pow(baseGrey, 0.96) * 1.03, polish * 0.5);
      }

      if (isOrbEdge) baseGrey *= 0.72;

      // Cool grey palette base (slightly bluish studio silver ink on cool archival paper)
      const lum = clamp(baseGrey) * 218 + 24;
      let r = lum * 0.965;
      let g = lum * 0.985;
      let b = lum * 1.025;

      // True mathematical moiré superposition beat field:
      // Superimposes slightly offset radial + diagonal print lattices against subpixel RGB phases
      if (beatAmt > 0.008) {
        const radial = Math.sqrt((dx0 * 1.02) ** 2 + (dy0 * 1.1) ** 2);
        const radial2 = Math.sqrt((dx0 + 38) ** 2 + (dy0 - 24) ** 2);
        const beatPrimary =
          Math.cos(radial * ringFreq * 0.54 - phase * 1.6) *
          Math.cos(radial2 * 0.088 + phase * 0.7);
        const beatCross = Math.sin((rx * 0.14 + ry * 0.19) * (0.7 + beatAmt * 0.6) + phase);
        const envelope = Math.sin(clamp((sd / (w * 0.55)), 0, 1) * Math.PI * 0.92 + 0.2);

        // Spectral phase offsets across R, G, B channels recreate real chromatic moiré rainbows
        const angle = Math.atan2(dy0, dx0);
        const waveArg =
          radial * (0.145 + beatAmt * 0.032) +
          Math.sin(radial2 * 0.045 - phase) * 2.2 +
          beatCross * 1.1 +
          angle * (inOrb ? 2 : 0) -
          phase * 1.4;

        const moireR = 0.5 + 0.5 * Math.sin(waveArg);
        const moireG = 0.5 + 0.5 * Math.sin(waveArg + 2.094);
        const moireB = 0.5 + 0.5 * Math.sin(waveArg + 4.188);

        // Concentric dark-light moiré crawl bands
        const bandContrast = (0.5 + 0.5 * beatPrimary) * 2 - 1;
        const mixStrength = beatAmt * (inOrb ? 0.74 : 0.64) * (0.55 + 0.45 * envelope);

        // Iridescent interference fringes riding over the cool greys
        const targetR = lum * 0.76 + (moireR * 175 + 22) * (0.78 + 0.22 * bandContrast);
        const targetG = lum * 0.78 + (moireG * 175 + 22) * (0.78 + 0.22 * bandContrast);
        const targetB = lum * 0.84 + (moireB * 195 + 28) * (0.78 + 0.22 * bandContrast);

        r = lerp(r, targetR, mixStrength);
        g = lerp(g, targetG, mixStrength);
        b = lerp(b, targetB, mixStrength);

        // Crisp dark nodal moiré rings that unmistakably crawl across fabric & orb
        const nodal = Math.pow(Math.abs(Math.sin(waveArg * 0.5)), 6);
        const darkMul = 1 - nodal * 0.24 * beatAmt;
        r *= darkMul;
        g *= darkMul;
        b *= darkMul;
      }

      // Faint subtle diagonal sheen at resolved finish
      if (t > 0.75) {
        const resT = clamp((t - 0.75) / 0.25);
        const sheen = Math.exp(-Math.pow((nx + ny * 0.6 - 0.15) * 3.4, 2)) * 16 * resT;
        r += sheen;
        g += sheen;
        b += sheen * 1.1;
      }

      pixels[idx++] = Math.max(0, Math.min(255, r));
      pixels[idx++] = Math.max(0, Math.min(255, g));
      pixels[idx++] = Math.max(0, Math.min(255, b));
      pixels[idx++] = 255;
    }
  }

  fieldCtx.putImageData(fieldData, 0, 0);
}

function drawCropMark(x, y, sx, sy, len = 14) {
  ctx.beginPath();
  ctx.moveTo(x + sx * 6, y);
  ctx.lineTo(x + sx * (6 + len), y);
  ctx.moveTo(x, y + sy * 6);
  ctx.lineTo(x, y + sy * (6 + len));
  ctx.stroke();
}

function drawRegistrationTarget(x, y, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.moveTo(x - r - 4, y);
  ctx.lineTo(x + r + 4, y);
  ctx.moveTo(x, y - r - 4);
  ctx.lineTo(x, y + r + 4);
  ctx.stroke();
  ctx.restore();
}

function drawBeatWaveform(x, y, w, h, beatAmt, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(18, 22, 27, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(196, 208, 220, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);

  // Baseline grid
  const midY = y + h * 0.5;
  ctx.strokeStyle = 'rgba(196, 208, 220, 0.12)';
  ctx.beginPath();
  ctx.moveTo(x + 12, midY);
  ctx.lineTo(x + w - 12, midY);
  ctx.stroke();

  // Left label
  ctx.fillStyle = '#8b97a5';
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BEAT ENVELOPE', x + 14, y + 14);

  ctx.textAlign = 'right';
  ctx.fillStyle = beatAmt > 0.25 ? '#b9a7f8' : '#b7c2ce';
  ctx.fillText(
    beatAmt > 0.25 ? 'ALIASED · Δf HIGH' : t > 0.7 ? 'DAMPED · LOCKED' : '1:1 · PHASE LOCK',
    x + w - 14,
    y + 14
  );

  // Waveform stroke (flat at 0 & 1, high rainbow oscillation at 0.5)
  const waveGrad = ctx.createLinearGradient(x + 14, 0, x + w - 14, 0);
  if (beatAmt > 0.12) {
    waveGrad.addColorStop(0, '#5fd7e6');
    waveGrad.addColorStop(0.35, '#8a8cf5');
    waveGrad.addColorStop(0.7, '#e67ea7');
    waveGrad.addColorStop(1, '#f0be6a');
  } else {
    waveGrad.addColorStop(0, '#8d99a7');
    waveGrad.addColorStop(1, '#d7e0e9');
  }

  ctx.strokeStyle = waveGrad;
  ctx.lineWidth = beatAmt > 0.15 ? 2 : 1.5;
  ctx.beginPath();
  const plotW = w - 28;
  const amp = (h * 0.27) * beatAmt;
  for (let i = 0; i <= 140; i++) {
    const u = i / 140;
    const px = x + 14 + u * plotW;
    const env = Math.sin(u * Math.PI);
    const wy =
      midY +
      6 +
      Math.sin(u * Math.PI * (6 + beatAmt * 18) - t * 9) *
        Math.cos(u * Math.PI * 3.5) *
        amp *
        env;
    if (i === 0) ctx.moveTo(px, wy);
    else ctx.lineTo(px, wy);
  }
  ctx.stroke();

  ctx.restore();
}

function drawFrame() {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const t = progress;
  // Clear 3-beat scale curve:
  // 0.0 -> 1.00x (clean weave, zero moiré)
  // 0.5 -> 0.63x (scaled down inside crop frame, roaring rainbow beat rings)
  // 1.0 -> 1.14x (zoomed slightly back in, interference completely settled)
  const beatAmt = smoothBell(t);
  let printScale;
  if (t <= 0.5) {
    printScale = lerp(1.0, CONFIG.minScale, Math.sin(t * Math.PI));
  } else {
    const u = (t - 0.5) * 2;
    printScale = lerp(CONFIG.minScale, CONFIG.maxScale, u * u * (3 - 2 * u));
  }

  renderMoireBuffer(t, beatAmt, printScale);

  // Position archival specimen plate cleanly in center-right clear of the editorial rail
  const leftMargin = width > 820 ? 378 : 28;
  const rightMargin = width > 820 ? 52 : 28;
  const availW = width - leftMargin - rightMargin;
  const availH = height - 156;
  const plateMaxW = Math.min(availW, 780);
  const plateMaxH = Math.min(availH, plateMaxW * (CONFIG.fieldH / CONFIG.fieldW));
  const plateW = Math.min(plateMaxW, plateMaxH * (CONFIG.fieldW / CONFIG.fieldH));
  const plateH = plateW * (CONFIG.fieldH / CONFIG.fieldW);
  const plateX = leftMargin + (availW - plateW) * 0.5;
  const plateY = 48 + (availH - plateH) * 0.5;

  // Original 1:1 ghost dashed reference box visible while scaled down
  if (printScale < 0.96) {
    const ghostAlpha = clamp((0.96 - printScale) / 0.25) * 0.65;
    ctx.save();
    ctx.strokeStyle = `rgba(202, 214, 226, ${ghostAlpha})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(plateX - 10, plateY - 10, plateW + 20, plateH + 20);
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(202, 214, 226, ${ghostAlpha})`;
    ctx.font = '600 9.5px "Inter Var", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1:1 REFERENCE FRAME', plateX - 10, plateY - 18);
    ctx.restore();
  }

  // Scaled specimen sheet dimensions
  const visualScale = lerp(1.0, 0.78, Math.max(0, (1 - printScale) / (1 - CONFIG.minScale))) *
    (printScale > 1 ? lerp(1.0, 1.04, (printScale - 1) / (CONFIG.maxScale - 1)) : 1.0);
  const sw = plateW * visualScale;
  const sh = plateH * visualScale;
  const sx = plateX + (plateW - sw) * 0.5;
  const sy = plateY + (plateH - sh) * 0.5;

  // Crisp drop shadow + cool paper mat border
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#e5e9ee';
  ctx.fillRect(sx - 12, sy - 12, sw + 24, sh + 24);
  ctx.restore();

  // Draw the rendered cool-grey weave / moiré / resolved plate
  ctx.drawImage(fieldCanvas, sx, sy, sw, sh);

  // Subtle inner plate hairline
  ctx.strokeStyle = 'rgba(22, 28, 36, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx, sy, sw, sh);

  // Prepress crop marks & registration targets around the sheet corners
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 226, 236, 0.55)';
  ctx.lineWidth = 1;
  drawCropMark(sx - 12, sy - 12, -1, 0);
  drawCropMark(sx - 12, sy - 12, 0, -1);
  drawCropMark(sx + sw + 12, sy - 12, 1, 0);
  drawCropMark(sx + sw + 12, sy - 12, 0, -1);
  drawCropMark(sx - 12, sy + sh + 12, -1, 0);
  drawCropMark(sx - 12, sy + sh + 12, 0, 1);
  drawCropMark(sx + sw + 12, sy + sh + 12, 1, 0);
  drawCropMark(sx + sw + 12, sy + sh + 12, 0, 1);
  ctx.restore();

  drawRegistrationTarget(sx + sw * 0.5, sy - 24, 5.5, 'rgba(216, 224, 234, 0.65)');

  // Small archival specimen corner stamp on bottom edge of paper mat
  ctx.fillStyle = '#363d47';
  ctx.font = '600 8.5px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`PLATE 08 · SILK WEAVE & HALFTONE · ${(printScale * 100).toFixed(0)}%`, sx, sy + sh + 7);
  ctx.textAlign = 'right';
  ctx.fillText(beatAmt > 0.25 ? 'CHROMATIC BEAT' : 'GREY MONOCHROME', sx + sw, sy + sh + 7);

  // Optical inspection loupe peeking clearly on bottom-right during beat ring stage
  if (beatAmt > 0.14) {
    const loupeA = clamp((beatAmt - 0.14) / 0.3);
    const loupeR = 64;
    const lx = sx + sw - 42;
    const ly = sy + sh - 34;

    ctx.save();
    ctx.globalAlpha = loupeA;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.beginPath();
    ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
    ctx.fillStyle = '#15191f';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = loupeA;
    ctx.beginPath();
    ctx.arc(lx, ly, loupeR - 4, 0, Math.PI * 2);
    ctx.clip();
    // Zoomed 2.2x slice of the crawling rainbow interference
    const srcX = CONFIG.fieldW * 0.48 - 55;
    const srcY = CONFIG.fieldH * 0.5 - 55;
    ctx.drawImage(fieldCanvas, srcX, srcY, 110, 110, lx - loupeR, ly - loupeR, loupeR * 2, loupeR * 2);
    // Faint optical crosshair inside loupe
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(lx - 14, ly);
    ctx.lineTo(lx + 14, ly);
    ctx.moveTo(lx, ly - 14);
    ctx.lineTo(lx, ly + 14);
    ctx.stroke();
    ctx.restore();

    // Brushed steel bezel ring
    ctx.save();
    ctx.globalAlpha = loupeA;
    const bezel = ctx.createLinearGradient(lx - loupeR, ly - loupeR, lx + loupeR, ly + loupeR);
    bezel.addColorStop(0, '#eef3f8');
    bezel.addColorStop(0.5, '#687380');
    bezel.addColorStop(1, '#dce3ea');
    ctx.strokeStyle = bezel;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(lx, ly, loupeR - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#12161b';
    ctx.fillRect(lx - 26, ly + loupeR - 14, 52, 16);
    ctx.fillStyle = '#eef2f6';
    ctx.font = '600 8.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2.2× LOUPE', lx, ly + loupeR - 6);
    ctx.restore();
  }

  // Bottom beat-envelope waveform bar cleanly beneath plate
  const barY = plateY + plateH + 38;
  drawBeatWaveform(plateX, barY, plateW, 56, beatAmt, t);

  ctx.restore();

  // Update editorial readouts
  scaleVal.textContent = `${printScale.toFixed(2)}×`;
  const beatPct = Math.round(beatAmt * 100);
  beatVal.textContent = `${beatPct}%`;
  spectrumFill.style.width = `${beatPct}%`;

  const stepIdx = t < 0.25 ? 0 : t < 0.78 ? 1 : 2;
  stepItems.forEach((el, i) => el.classList.toggle('active', i === stepIdx));

  if (stepIdx === 0) {
    stagePill.textContent = 'Clean Weave';
    stagePill.classList.remove('active-beat');
    noteVal.textContent = 'Lattice phase locked · Zero alias';
  } else if (stepIdx === 1) {
    stagePill.textContent = 'Beat Rings';
    stagePill.classList.add('active-beat');
    noteVal.textContent = 'RGB subpixel interference crawling';
  } else {
    stagePill.textContent = 'Resolved Print';
    stagePill.classList.remove('active-beat');
    noteVal.textContent = 'Oversampled lock · Interference settled';
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  drawFrame();
}

function init() {
  resize();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { t: 0 };

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? true : CONFIG.scrub,
    },
    onUpdate: () => {
      progress = proxy.t;
      drawFrame();
    },
  });

  window.addEventListener('resize', resize);
}

init();
