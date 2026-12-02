/**
 * Duotone channel shift: maps a portrait study's tonal values through smoothly interpolating
 * shadow/highlight duotone palettes while oscillating a subtle lithographic registration offset.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/sequence/frame-014.jpg'; // sculptural studio-lit subject
const BUF_W = 360; // offscreen processing width
const BUF_H = 414; // offscreen processing height (4:4.6 portrait crop)
const PALETTE_DURATION = 2.1; // seconds per duotone map before blending to the next
const OFFSET_PX = 5.5; // peak registration shift in buffer pixels between ink plates
const PALETTES = [
  { name: 'Cobalt / Apricot', shadow: [18, 35, 90], highlight: [255, 190, 152] },
  { name: 'Oxblood / Parchment', shadow: [76, 16, 28], highlight: [247, 224, 184] },
  { name: 'Pine / Chartreuse', shadow: [13, 56, 42], highlight: [220, 242, 108] },
  { name: 'Indigo / Vermilion', shadow: [28, 20, 74], highlight: [255, 98, 62] },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const swatchBox = document.querySelector('[data-swatches]');
const activeNameEl = document.querySelector('[data-active-name]');
const offsetEl = document.querySelector('[data-offset]');
const inkPairEl = document.querySelector('[data-ink-pair]');

canvas.width = BUF_W;
canvas.height = BUF_H;

const toHex = ([r, g, b]) =>
  '#' +
  [r, g, b]
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

const swatchButtons = PALETTES.map((p, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'swatch';
  const sHex = toHex(p.shadow);
  const hHex = toHex(p.highlight);
  btn.innerHTML =
    `<span class="chip" style="background:linear-gradient(135deg,${sHex} 50%,${hHex} 50%)"></span>` +
    `<span><span class="swatch-name">${p.name}</span><span class="swatch-hex">${sHex} / ${hHex}</span></span>`;
  btn.addEventListener('click', () => {
    phaseOffset = idx * PALETTE_DURATION - (performance.now() / 1000 - startSec);
  });
  swatchBox.appendChild(btn);
  return btn;
});

let luma = null;
let outImg = null;
let outData = null;
let startSec = performance.now() / 1000;
let phaseOffset = 0;

function prepareLuminance(img) {
  const off = document.createElement('canvas');
  off.width = BUF_W;
  off.height = BUF_H;
  const octx = off.getContext('2d');

  // Cover-fit portrait crop focused on center sculpture.
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = img.naturalHeight * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  const pixels = octx.getImageData(0, 0, BUF_W, BUF_H).data;
  luma = new Float32Array(BUF_W * BUF_H);

  // Compute normalized luminance with an editorial S-curve for rich tonal separation.
  for (let i = 0; i < luma.length; i++) {
    const p = i * 4;
    const raw = (pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114) / 255;
    const contrasted = Math.max(0, Math.min(1, (raw - 0.08) / 0.84));
    luma[i] = contrasted * contrasted * (3 - 2 * contrasted);
  }
  outImg = ctx.createImageData(BUF_W, BUF_H);
  outData = outImg.data;
}

function lerpRGB(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function render(nowSec) {
  if (!luma) return;
  const total = PALETTE_DURATION * PALETTES.length;
  const t = (((nowSec - startSec + phaseOffset) % total) + total) % total;
  const exactIndex = t / PALETTE_DURATION;
  const idxA = Math.floor(exactIndex) % PALETTES.length;
  const idxB = (idxA + 1) % PALETTES.length;
  const frac = exactIndex - Math.floor(exactIndex);

  // Dwell briefly on each curated map, then glide smoothly across the transition half.
  const blend = frac < 0.35 ? 0 : Math.min(1, (frac - 0.35) / 0.65);
  const smooth = blend * blend * (3 - 2 * blend);

  const shadow = lerpRGB(PALETTES[idxA].shadow, PALETTES[idxB].shadow, smooth);
  const highlight = lerpRGB(PALETTES[idxA].highlight, PALETTES[idxB].highlight, smooth);

  // Subtle lithographic registration shift peaks as color maps crossfade.
  const shiftGain = 0.35 + 0.65 * Math.sin(smooth * Math.PI);
  const ox = Math.round(Math.cos(nowSec * 1.35) * OFFSET_PX * shiftGain);
  const oy = Math.round(Math.sin(nowSec * 1.05) * OFFSET_PX * 0.65 * shiftGain);

  const sR = shadow[0];
  const sG = shadow[1];
  const sB = shadow[2];
  const dR = highlight[0] - sR;
  const dG = highlight[1] - sG;
  const dB = highlight[2] - sB;

  for (let y = 0; y < BUF_H; y++) {
    const yHi = Math.max(0, Math.min(BUF_H - 1, y - oy));
    const ySh = Math.max(0, Math.min(BUF_H - 1, y + oy));
    const rowOff = y * BUF_W;
    const hiRow = yHi * BUF_W;
    const shRow = ySh * BUF_W;

    for (let x = 0; x < BUF_W; x++) {
      const xHi = Math.max(0, Math.min(BUF_W - 1, x - ox));
      const xSh = Math.max(0, Math.min(BUF_W - 1, x + ox));
      const lBase = luma[rowOff + x];
      const lHi = luma[hiRow + xHi];
      const lSh = luma[shRow + xSh];

      // Slight channel split between shadow plate (red/blue) and highlight plate (green/red).
      const rTone = lBase * 0.55 + lHi * 0.45;
      const gTone = lBase;
      const bTone = lBase * 0.55 + lSh * 0.45;

      const p = (rowOff + x) * 4;
      outData[p] = sR + dR * rTone;
      outData[p + 1] = sG + dG * gTone;
      outData[p + 2] = sB + dB * bTone;
      outData[p + 3] = 255;
    }
  }

  ctx.putImageData(outImg, 0, 0);

  const activeIdx = smooth > 0.5 ? idxB : idxA;
  swatchButtons.forEach((btn, i) => btn.classList.toggle('is-active', i === activeIdx));
  activeNameEl.textContent = PALETTES[activeIdx].name;
  inkPairEl.textContent = `${toHex(shadow)} · ${toHex(highlight)}`;
  const fmt = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}px`;
  offsetEl.textContent = `REG ${fmt(ox * 0.6)} / ${fmt(oy * 0.6)}`;
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  prepareLuminance(img);
  startSec = performance.now() / 1000;
  render(startSec);
  function frame(now) {
    render(now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};
