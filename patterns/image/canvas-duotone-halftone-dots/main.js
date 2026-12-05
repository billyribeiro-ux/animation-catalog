/**
 * Duotone halftone dots, inspected through a loupe.
 *
 * The plate is sampled once into a luminance grid; every frame is redrawn as ink dots
 * whose area carries the tone — dark regions pull big dots, highlights leave the paper
 * bare, and dot colour shifts between a light and a deep ink so the print reads as a
 * duotone. Hovering moves a loupe: inside its radius the plate is resampled from a
 * tighter region around the pointer, so dots swell exactly as a magnifier would show
 * them. A faint travelling shimmer keeps the screen alive at rest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PITCH = 12;         // px between dot centres at the design width
const DOT_MAX = 0.72;     // dot diameter as a share of the pitch at full ink
const LOUPE_R = 210;      // px radius of the loupe
const LOUPE_ZOOM = 3;     // how much the loupe magnifies the sampled plate
const LOUPE_GAIN = 2.4;   // extra dot growth under the loupe centre
const SHIMMER = 0.05;     // idle wave amplitude on dot size
const FOLLOW = 0.16;      // share of the pointer gap closed per frame
const INK_LIGHT = [104, 122, 165]; // light end of the duotone ink ramp
const INK_DEEP = [24, 36, 74];     // deep end of the duotone ink ramp
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const inner = document.querySelector('[data-inner]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lens = document.querySelector('[data-lens]');
const screenOut = document.querySelector('[data-screen]');
const pitchOut = document.querySelector('[data-spec-pitch]');
const loupeOut = document.querySelector('[data-spec-loupe]');

const IMAGE = new Image();
IMAGE.src = '/assets/abstract-05.jpg';

const DPR = 1; // dots are geometric; one device pixel per CSS pixel keeps the fills cheap
let width = 2;
let height = 2;
let pitch = PITCH;
let cols = 0;
let rows = 0;
let tones = null; // luminance grid sampled once
let px = 0;
let py = 0;
let tx = 0;
let ty = 0;
let hovering = false;
let resizeTimer = 0;

const INKS = [];
for (let i = 0; i <= 9; i++) {
  const t = i / 9;
  INKS.push(
    `rgb(${Math.round(INK_LIGHT[0] + (INK_DEEP[0] - INK_LIGHT[0]) * t)}, ${Math.round(
      INK_LIGHT[1] + (INK_DEEP[1] - INK_LIGHT[1]) * t
    )}, ${Math.round(INK_LIGHT[2] + (INK_DEEP[2] - INK_LIGHT[2]) * t)})`
  );
}

function sampleTone(x, y) {
  const ix = Math.min(canvas.width - 1, Math.max(0, Math.round(x)));
  const iy = Math.min(canvas.height - 1, Math.max(0, Math.round(y)));
  const at = (iy * canvas.width + ix) * 4;
  const luma = 0.2126 * tones[at] + 0.7152 * tones[at + 1] + 0.0722 * tones[at + 2];
  return 1 - luma / 255;
}

function build() {
  width = Math.max(2, inner.clientWidth);
  height = Math.max(2, inner.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);

  const off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  const octx = off.getContext('2d', { willReadFrequently: true });
  const scale = Math.max(width / IMAGE.naturalWidth, height / IMAGE.naturalHeight);
  octx.drawImage(
    IMAGE,
    (width - IMAGE.naturalWidth * scale) / 2,
    (height - IMAGE.naturalHeight * scale) / 2,
    IMAGE.naturalWidth * scale,
    IMAGE.naturalHeight * scale
  );
  tones = octx.getImageData(0, 0, canvas.width, canvas.height).data;

  pitch = Math.max(9, Math.round(width / 110));
  cols = Math.ceil(width / pitch);
  rows = Math.ceil(height / pitch);
  px = tx = width / 2;
  py = ty = height / 2;
  if (lens) {
    lens.style.width = `${LOUPE_R * 2}px`;
    lens.style.height = `${LOUPE_R * 2}px`;
  }
  if (screenOut) screenOut.textContent = `${Math.round(25400 / (pitch * 4))} lpi`;
  if (pitchOut) pitchOut.textContent = `${pitch} px pitch`;
}

function render(now) {
  ctx.fillStyle = '#fbf7ee';
  ctx.fillRect(0, 0, width, height);
  const mag = 1 + (LOUPE_ZOOM - 1);
  for (let j = 0; j < rows; j++) {
    const y = (j + 0.5) * pitch;
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * pitch;
      let tone = sampleTone(x, y);
      let gain = 1;
      if (hovering) {
        const dx = x - px;
        const dy = y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < LOUPE_R) {
          const f = 1 - dist / LOUPE_R;
          const soft = f * f * (3 - 2 * f);
          tone = sampleTone(px + dx / (1 + soft * (mag - 1)), py + dy / (1 + soft * (mag - 1)));
          gain = 1 + soft * LOUPE_GAIN;
        }
      }
      const shimmer = 1 + SHIMMER * Math.sin(now * 1.4 + x * 0.011 + y * 0.009);
      const r = tone * DOT_MAX * pitch * 0.5 * gain * shimmer;
      if (r < 0.4) continue;
      ctx.fillStyle = INKS[Math.min(9, Math.round(tone * 9))];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Glass shading under the loupe: a soft shadow ring where the rim rests on the paper.
  if (hovering) {
    const glass = ctx.createRadialGradient(px, py, LOUPE_R * 0.5, px, py, LOUPE_R);
    glass.addColorStop(0, 'rgba(32, 41, 63, 0)');
    glass.addColorStop(0.82, 'rgba(32, 41, 63, 0.05)');
    glass.addColorStop(1, 'rgba(32, 41, 63, 0.17)');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(px, py, LOUPE_R, 0, Math.PI * 2);
    ctx.fill();
  }
  if (lens) lens.style.transform = `translate(${(px - LOUPE_R).toFixed(1)}px, ${(py - LOUPE_R).toFixed(1)}px)`;
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const gapX = tx - px;
  const gapY = ty - py;
  if (Math.abs(gapX) > 0.2 || Math.abs(gapY) > 0.2) {
    px += gapX * FOLLOW;
    py += gapY * FOLLOW;
  }
  render(now);
  requestAnimationFrame(frame);
}

IMAGE.addEventListener(
  'load',
  () => {
    build();
    render(0);
    requestAnimationFrame(frame);
  },
  { once: true }
);

inner.addEventListener('pointermove', (e) => {
  const rect = inner.getBoundingClientRect();
  tx = e.clientX - rect.left;
  ty = e.clientY - rect.top;
});
inner.addEventListener('pointerenter', () => {
  hovering = true;
  plate.classList.add('on');
});
inner.addEventListener('pointerleave', () => {
  hovering = false;
  plate.classList.remove('on');
});

if (loupeOut) loupeOut.textContent = `${LOUPE_ZOOM.toFixed(1)} × · r ${LOUPE_R} px`;

window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (IMAGE.complete && IMAGE.naturalWidth) build();
  }, 140);
});
