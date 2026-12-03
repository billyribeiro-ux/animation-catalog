/**
 * Glitch slices cut page transition.
 * Pre-rendered 2D canvas snapshots of both views are partitioned into uneven horizontal bands
 * that shear sideways, hard-cut band by band from outgoing to incoming view, and snap back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.88; // seconds for the full glitch slice cut
const SLICE_COUNT = 18; // number of horizontal tear slices
const MAX_OFFSET = 135; // peak horizontal slice shear in 640px buffer coordinates
const STEP_RATE = 15; // glitch jitter steps per second for crisp digital snap feel
const BUFFER_WIDTH = 640; // offscreen snapshot width
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const imgs = [document.querySelector('[data-art="0"]'), document.querySelector('[data-art="1"]')];
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d', { alpha: false });

const VIEW_SPECS = [
  {
    bg: '#080a0f',
    ink: '#f2f7f9',
    accent: '#38f2e6',
    ctaFg: '#080a0f',
    kicker: 'SIGNAL A · 138 BPM',
    lines: ['SUBHARMONIC', 'FRACTURE'],
    cta: 'CUT TO FEED 02 //',
  },
  {
    bg: '#17080d',
    ink: '#fff2f4',
    accent: '#ff3b5c',
    ctaFg: '#fff2f4',
    kicker: 'SIGNAL B · 152 BPM',
    lines: ['CRIMSON', 'CARRIER'],
    cta: '// CUT TO FEED 01',
  },
];

// Deterministic PRNG for repeatable uneven slice heights and cut order.
let seed = 421;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const slices = [];
{
  const weights = Array.from({ length: SLICE_COUNT }, () => 0.45 + rand() * 1.45);
  const sum = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let i = 0; i < SLICE_COUNT; i++) {
    const h = weights[i] / sum;
    slices.push({
      yFrac: acc,
      hFrac: h,
      dir: i % 2 === 0 ? 1 : -1,
      amp: 0.45 + rand() * 0.95,
      cutAt: 0.32 + rand() * 0.3, // staggered hard-cut across mid-transition
      snapAt: 0.58 + rand() * 0.28,
      phase: rand() * 100,
    });
    acc += h;
  }
}

let bufW = BUFFER_WIDTH;
let bufH = 360;
const snaps = [document.createElement('canvas'), document.createElement('canvas')];

function drawCover(targetCtx, img, x, y, w, h) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const ir = img.naturalWidth / img.naturalHeight;
  const tr = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (ir > tr) {
    sw = img.naturalHeight * tr;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / tr;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function paintSnapshot(index) {
  const snap = snaps[index];
  snap.width = bufW;
  snap.height = bufH;
  const sctx = snap.getContext('2d', { alpha: false });
  const spec = VIEW_SPECS[index];
  const sx = bufW / window.innerWidth;
  const sy = bufH / window.innerHeight;

  sctx.fillStyle = spec.bg;
  sctx.fillRect(0, 0, bufW, bufH);

  const view = views[index];
  const artRect = view.querySelector('.media').getBoundingClientRect();
  const h1Rect = view.querySelector('h1').getBoundingClientRect();
  const ctaRect = view.querySelector('.cta').getBoundingClientRect();

  drawCover(sctx, imgs[index], artRect.left * sx, artRect.top * sy, artRect.width * sx, artRect.height * sy);

  const lx = h1Rect.left * sx;
  const hy = h1Rect.top * sy;
  const fontSize = Math.max(22, Math.round(h1Rect.height * sy * 0.44));

  sctx.fillStyle = spec.accent;
  sctx.font = `600 ${Math.max(8, Math.round(fontSize * 0.22))}px ui-monospace, monospace`;
  sctx.textBaseline = 'top';
  sctx.fillText(spec.kicker, lx, hy - fontSize * 0.52);

  sctx.fillStyle = spec.ink;
  sctx.font = `700 ${fontSize}px "Mona Sans Var", sans-serif`;
  spec.lines.forEach((line, li) => {
    sctx.fillText(line, lx, hy + li * fontSize * 0.96);
  });

  // Lede preview lines
  sctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  const ledeY = hy + spec.lines.length * fontSize * 1.05 + 10;
  sctx.fillRect(lx, ledeY, bufW * 0.36, 4);
  sctx.fillRect(lx, ledeY + 10, bufW * 0.32, 4);
  sctx.fillRect(lx, ledeY + 20, bufW * 0.25, 4);

  // CTA block
  const cx = ctaRect.left * sx;
  const cy = ctaRect.top * sy;
  const cw = ctaRect.width * sx;
  const ch = ctaRect.height * sy;
  sctx.fillStyle = spec.accent;
  sctx.fillRect(cx, cy, cw, ch);
  sctx.fillStyle = spec.ctaFg;
  sctx.font = `700 ${Math.max(8, Math.round(ch * 0.32))}px ui-monospace, monospace`;
  sctx.fillText(spec.cta, cx + 10, cy + ch * 0.34);

  // Top & bottom architectural hairlines
  sctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  sctx.fillRect(lx, bufH * 0.11, bufW * 0.45, 1);
  sctx.fillRect(lx, bufH * 0.89, bufW * 0.45, 1);
}

function resizeBuffers() {
  const aspect = window.innerHeight / Math.max(1, window.innerWidth);
  bufW = BUFFER_WIDTH;
  bufH = Math.max(240, Math.round(BUFFER_WIDTH * aspect));
  canvas.width = bufW;
  canvas.height = bufH;
  paintSnapshot(0);
  paintSnapshot(1);
}

function renderGlitchSlices(p, fromIdx, toIdx) {
  // Base background shifts halfway so exposed slice gaps carry high contrast.
  ctx.fillStyle = p < 0.5 ? '#040507' : '#0c0407';
  ctx.fillRect(0, 0, bufW, bufH);

  const step = Math.floor(p * DURATION * STEP_RATE);
  const intensity = Math.pow(Math.sin(Math.min(1, Math.max(0, p)) * Math.PI), 0.65);

  for (let i = 0; i < slices.length; i++) {
    const s = slices[i];
    const y = Math.floor(s.yFrac * bufH);
    const h = Math.ceil(s.hFrac * bufH) + 1;
    const isIncoming = p >= s.cutAt;
    const src = isIncoming ? snaps[toIdx] : snaps[fromIdx];

    // Once past snapAt, slice locks cleanly back to x = 0.
    let dx = 0;
    if (p < s.snapAt) {
      const jitter = Math.sin(step * 2.7 + s.phase) * 0.55 + Math.cos(step * 5.1 + i) * 0.45;
      const baseShift = s.dir * s.amp * MAX_OFFSET * intensity;
      dx = Math.round(baseShift * (0.45 + Math.abs(jitter) * 0.85));
    }

    // Draw primary displaced slice (wrapped or shifted cleanly).
    ctx.drawImage(src, 0, y, bufW, h, dx, y, bufW, h);

    // Draw crisp scanline accent on strongly sheared cut boundaries.
    if (Math.abs(dx) > 22) {
      ctx.fillStyle = isIncoming ? 'rgba(255, 59, 92, 0.72)' : 'rgba(56, 242, 230, 0.72)';
      ctx.fillRect(0, y, bufW, 2);
      // Exposed gap bar on the vacated edge
      ctx.fillStyle = isIncoming ? '#ff3b5c' : '#38f2e6';
      if (dx > 0) {
        ctx.fillRect(0, y, Math.min(dx, 14), h);
      } else {
        ctx.fillRect(bufW + Math.max(dx, -14), y, Math.min(-dx, 14), h);
      }
    }
  }
}

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  paintSnapshot(0);
  paintSnapshot(1);

  const fromIdx = activeIndex;
  const toIdx = (activeIndex + 1) % views.length;
  const state = { p: 0 };
  let swapped = false;

  canvas.style.opacity = '1';
  renderGlitchSlices(0.03, fromIdx, toIdx);

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      renderGlitchSlices(state.p, fromIdx, toIdx);
      if (!swapped && state.p >= 0.55) {
        swapped = true;
        views[fromIdx].classList.remove('is-active');
        views[toIdx].classList.add('is-active');
        const bg = VIEW_SPECS[toIdx].bg;
        document.documentElement.style.background = bg;
        document.body.style.background = bg;
        activeIndex = toIdx;
      }
    },
    onComplete() {
      canvas.style.opacity = '0';
      busy = false;
    },
  });
}

document.fonts.ready.then(resizeBuffers);
imgs.forEach((img) => {
  if (!img.complete) img.addEventListener('load', resizeBuffers);
});
window.addEventListener('resize', resizeBuffers);
resizeBuffers();

document.querySelectorAll('[data-transition]').forEach((btn) => {
  btn.addEventListener('click', runTransition);
});
