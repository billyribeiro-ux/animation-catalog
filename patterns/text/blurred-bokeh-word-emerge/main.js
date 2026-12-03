/**
 * Blurred Bokeh Word Emerge.
 *
 * A centered word is sampled offscreen into optical glyph nodes. Each node begins as a soft,
 * luminous pre-rendered bokeh aperture disc scattered in depth and tightens smoothly onto its
 * glyph stroke as the crisp geometric letterform resolves into focus, then gently racks back
 * out on a continuous optical cycle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FOCAL'; // centered display word
const CYCLE_SECONDS = 8.0; // full focus-in, lock, and rack-out cycle duration
const WARMUP_SECONDS = 0.0; // starting phase offset along the optical cycle
const SAMPLE_STEP = 15; // offscreen grid step keeping individual bokeh circles crisp and distinct
const MAX_SCATTER = 210; // radial px scatter of bokeh circles at full defocus
const MAX_BOKEH_RADIUS = 44; // largest bokeh aperture disc radius (px)
const AMBIENT_COUNT = 26; // drifting background lens bokeh orbs
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fstopOut = document.querySelector('[data-fstop]');
const lockOut = document.querySelector('[data-lock]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PALETTE = [
  ['255, 198, 108', '255, 232, 178'], // warm champagne gold
  ['245, 228, 196', '255, 248, 232'], // soft optical ivory
  ['118, 182, 255', '196, 226, 255'], // cool sapphire lens flare
];

let width = 1280;
let height = 720;
let nodes = [];
let ambient = [];
let sprites = [];
let backdropGlow = null;
let fontPx = 190;

// Deterministic PRNG for repeatable optical layout.
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Pre-render translucent aperture bokeh discs with crisp bright optical rims so overlaps keep color.
function buildBokehSprites() {
  sprites = PALETTE.map(([outer, rim]) => {
    const size = 96;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const c = off.getContext('2d');
    const half = size / 2;

    const grad = c.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, `rgba(${outer}, 0.16)`);
    grad.addColorStop(0.66, `rgba(${outer}, 0.14)`);
    grad.addColorStop(0.84, `rgba(${rim}, 0.56)`);
    grad.addColorStop(0.93, `rgba(${outer}, 0.16)`);
    grad.addColorStop(1.0, `rgba(${outer}, 0.0)`);

    c.fillStyle = grad;
    c.beginPath();
    c.arc(half, half, half, 0, Math.PI * 2);
    c.fill();
    return off;
  });
}

function sampleWord() {
  seed = 41;
  fontPx = Math.round(Math.min(width * 0.175, height * 0.34));
  const offW = Math.max(360, Math.round(width * 0.78));
  const offH = Math.max(180, Math.round(fontPx * 1.45));

  const off = document.createElement('canvas');
  off.width = offW;
  off.height = offH;
  const octx = off.getContext('2d');
  octx.font = `800 ${fontPx}px "Mona Sans Var"`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillStyle = '#ffffff';
  octx.fillText(WORD, offW / 2, offH / 2);

  const data = octx.getImageData(0, 0, offW, offH).data;
  const originX = (width - offW) / 2;
  const originY = (height - offH) / 2;

  nodes = [];
  const step = Math.max(11, Math.round(SAMPLE_STEP * (width / 1280)));
  for (let y = 0; y < offH; y += step) {
    for (let x = 0; x < offW; x += step) {
      if (data[(y * offW + x) * 4 + 3] > 140) {
        const angle = rand() * Math.PI * 2;
        const dist = (0.35 + rand() * 0.65) * MAX_SCATTER;
        nodes.push({
          tx: originX + x,
          ty: originY + y,
          ox: Math.cos(angle) * dist,
          oy: Math.sin(angle) * dist * 0.82,
          r0: MAX_BOKEH_RADIUS * (0.5 + rand() * 0.72),
          phase: rand() * Math.PI * 2,
          delay: (x / offW) * 0.16,
          sprite: sprites[Math.floor(rand() * sprites.length)],
        });
      }
    }
  }

  ambient = Array.from({ length: AMBIENT_COUNT }, () => ({
    x: rand() * width,
    y: rand() * height,
    r: 26 + rand() * 62,
    vx: (rand() - 0.5) * 14,
    vy: (rand() - 0.5) * 10,
    phase: rand() * Math.PI * 2,
    sprite: sprites[Math.floor(rand() * sprites.length)],
  }));
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  backdropGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    0,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.52
  );
  backdropGlow.addColorStop(0.0, 'rgba(255, 196, 110, 0.12)');
  backdropGlow.addColorStop(0.45, 'rgba(118, 162, 224, 0.045)');
  backdropGlow.addColorStop(1.0, 'rgba(8, 9, 14, 0)');

  sampleWord();
}

const smoothstep = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

// Focus curve: lush glowing bokeh cloud -> steady tighten into emerging letters -> crisp lock -> rack out.
function focusAt(cycleTime) {
  const u = (cycleTime % CYCLE_SECONDS) / CYCLE_SECONDS;
  if (u < 0.14) return 0;
  if (u < 0.48) return smoothstep((u - 0.14) / 0.34);
  if (u < 0.62) return 1;
  if (u < 0.92) return 1 - smoothstep((u - 0.62) / 0.3);
  return 0;
}

function render(nowSec) {
  const t = nowSec + WARMUP_SECONDS;
  const focus = focusAt(t);
  const defocus = 1 - focus;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#08090e';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = backdropGlow;
  ctx.fillRect(0, 0, width, height);

  // Screen compositing preserves warm gold and sapphire hues when overlapping bokeh discs cluster.
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < ambient.length; i++) {
    const a = ambient[i];
    const ax = ((a.x + t * a.vx) % (width + 160) + width + 160) % (width + 160) - 80;
    const ay = ((a.y + t * a.vy) % (height + 160) + height + 160) % (height + 160) - 80;
    const r = a.r * (0.72 + defocus * 0.58);
    ctx.globalAlpha = (0.28 + 0.1 * Math.sin(t * 1.1 + a.phase)) * (0.45 + defocus * 0.6);
    ctx.drawImage(a.sprite, ax - r, ay - r, r * 2, r * 2);
  }

  // Word bokeh circles tightening smoothly onto each letterform stroke.
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const localFocus = smoothstep(focus * 1.14 - n.delay);
    const blur = 1 - localFocus;
    const driftX = Math.sin(t * 1.3 + n.phase) * 10 * blur;
    const driftY = Math.cos(t * 1.05 + n.phase) * 8 * blur;
    const x = n.tx + n.ox * (blur ** 1.35) + driftX;
    const y = n.ty + n.oy * (blur ** 1.35) + driftY;
    const r = 4.5 + n.r0 * blur;

    ctx.globalAlpha = Math.max(0.06, (0.42 + blur * 0.34) * (1 - Math.max(0, focus - 0.72) * 3.2));
    ctx.drawImage(n.sprite, x - r, y - r, r * 2, r * 2);
  }

  // Crisp geometric letterforms emerge cleanly as the circles tighten.
  ctx.globalCompositeOperation = 'source-over';
  const wordAlpha = smoothstep((focus - 0.38) / 0.5);
  if (wordAlpha > 0.005) {
    ctx.font = `800 ${fontPx}px "Mona Sans Var"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.globalAlpha = wordAlpha * 0.58;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#ffd58a';
    ctx.strokeText(WORD, width / 2, height / 2);

    ctx.globalAlpha = wordAlpha;
    ctx.fillStyle = '#f8f3e9';
    ctx.fillText(WORD, width / 2, height / 2);
  }

  // Subtle focus bracket ticks around the wordmark.
  const bracketSpread = 24 + defocus * 58;
  const bw = Math.min(width * 0.78, fontPx * 3.7) / 2 + bracketSpread;
  const bh = fontPx * 0.62 + bracketSpread * 0.45;
  const cx = width / 2;
  const cy = height / 2;
  const tick = 16;
  ctx.globalAlpha = 0.24 + focus * 0.52;
  ctx.strokeStyle = focus > 0.85 ? '#ffd58a' : 'rgba(246, 241, 231, 0.45)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - bw, cy - bh + tick); ctx.lineTo(cx - bw, cy - bh); ctx.lineTo(cx - bw + tick, cy - bh);
  ctx.moveTo(cx + bw - tick, cy - bh); ctx.lineTo(cx + bw, cy - bh); ctx.lineTo(cx + bw, cy - bh + tick);
  ctx.moveTo(cx - bw, cy + bh - tick); ctx.lineTo(cx - bw, cy + bh); ctx.lineTo(cx - bw + tick, cy + bh);
  ctx.moveTo(cx + bw - tick, cy + bh); ctx.lineTo(cx + bw, cy + bh); ctx.lineTo(cx + bw, cy + bh - tick);
  ctx.stroke();

  const fstop = 1.4 + focus * 6.6;
  fstopOut.textContent = `f/${fstop.toFixed(1)}`;
  lockOut.textContent = `${String(Math.round(focus * 100)).padStart(2, '0')}%`;
}

buildBokehSprites();
document.fonts.load('800 180px "Mona Sans Var"').then(() => {
  layout();
  new ResizeObserver(layout).observe(stage);
  render(0);
  const t0 = performance.now();
  const loop = (ms) => {
    render((ms - t0) / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
