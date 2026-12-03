/**
 * Duotone palette crossfade via live 256-entry luminance lookup table.
 *
 * The source photograph is converted once on load into a grayscale luminance array at
 * modest offscreen resolution. Scroll progress smoothly interpolates the shadow and
 * highlight RGB endpoints through three calibrated studio duotone palettes and updates the
 * canvas in a single fast LUT pass.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the palette grade lags behind scroll
const IMAGE_SRC = '/assets/depth-color.jpg';
const WORK_WIDTH = 480; // offscreen LUT processing width (keeps software rendering crisp & fast)
const WORK_HEIGHT = 300;
const CONTRAST = 1.16; // tonal S-curve intensity on the duotone LUT
const PALETTES = [
  { name: 'GRADE 01 · PRUSSIAN', dark: [15, 36, 84], light: [239, 232, 214] },
  { name: 'GRADE 02 · CINNABAR', dark: [91, 19, 24], light: [255, 184, 120] },
  { name: 'GRADE 03 · PINE', dark: [12, 53, 45], light: [217, 239, 139] },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const shell = document.querySelector('[data-shell]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rows = [...document.querySelectorAll('[data-row]')];
const chipDark = document.querySelector('[data-chip-dark]');
const chipLight = document.querySelector('[data-chip-light]');
const hexDark = document.querySelector('[data-hex-dark]');
const hexLight = document.querySelector('[data-hex-light]');
const gradeEl = document.querySelector('[data-grade]');

const off = document.createElement('canvas');
off.width = WORK_WIDTH;
off.height = WORK_HEIGHT;
const octx = off.getContext('2d', { willReadFrequently: true });
const outImage = octx.createImageData(WORK_WIDTH, WORK_HEIGHT);
const outData = outImage.data;

const lutR = new Uint8Array(256);
const lutG = new Uint8Array(256);
const lutB = new Uint8Array(256);

let luma = null;
let width = 1;
let height = 1;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const state = { progress: 0 };

const img = new Image();
img.src = IMAGE_SRC;

function toHex(rgb) {
  return (
    '#' +
    rgb
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function lerpRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function extractLuminance() {
  if (!img.complete || !img.naturalWidth) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = WORK_WIDTH / WORK_HEIGHT;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, WORK_WIDTH, WORK_HEIGHT);
  const px = octx.getImageData(0, 0, WORK_WIDTH, WORK_HEIGHT).data;
  luma = new Uint8Array(WORK_WIDTH * WORK_HEIGHT);
  for (let i = 0; i < luma.length; i++) {
    const o = i * 4;
    luma[i] = Math.round(0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]);
    outData[o + 3] = 255;
  }
}

function render() {
  if (!luma) return;
  const p = Math.max(0, Math.min(1, state.progress));
  const scaled = p * (PALETTES.length - 1);
  const seg = Math.min(PALETTES.length - 2, Math.floor(scaled));
  const local = scaled - seg;
  const smooth = local * local * (3 - 2 * local);

  const dark = lerpRgb(PALETTES[seg].dark, PALETTES[seg + 1].dark, smooth);
  const light = lerpRgb(PALETTES[seg].light, PALETTES[seg + 1].light, smooth);

  for (let v = 0; v < 256; v++) {
    let n = v / 255;
    n = Math.max(0, Math.min(1, (n - 0.5) * CONTRAST + 0.5));
    lutR[v] = dark[0] + (light[0] - dark[0]) * n;
    lutG[v] = dark[1] + (light[1] - dark[1]) * n;
    lutB[v] = dark[2] + (light[2] - dark[2]) * n;
  }

  for (let i = 0; i < luma.length; i++) {
    const lv = luma[i];
    const o = i * 4;
    outData[o] = lutR[lv];
    outData[o + 1] = lutG[lv];
    outData[o + 2] = lutB[lv];
  }

  octx.putImageData(outImage, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(off, 0, 0, width, height);

  const darkHex = toHex(dark);
  const lightHex = toHex(light);
  chipDark.style.background = darkHex;
  chipLight.style.background = lightHex;
  hexDark.textContent = darkHex;
  hexLight.textContent = lightHex;
  stage.style.setProperty('--hi', lightHex);

  const activeIndex = Math.round(scaled);
  rows.forEach((row, idx) => row.classList.toggle('active', idx === activeIndex));
  gradeEl.textContent = PALETTES[activeIndex].name;
}

function resize() {
  width = Math.max(1, shell.clientWidth);
  height = Math.max(1, shell.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

img.addEventListener('load', () => {
  extractLuminance();
  render();
});

new ResizeObserver(resize).observe(shell);
resize();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, onUpdate: render }, 0);
