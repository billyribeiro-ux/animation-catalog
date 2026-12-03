/**
 * Layered aurora ribbon strands drifting horizontally with additive blending.
 *
 * Each ribbon is an undulating vertical curtain driven by multi-harmonic travelling sine waves.
 * Vertical curtain gradients and star positions are allocated only on layout so the frame loop
 * stays allocation-free and smooth even under software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COUNT = 6; // number of stacked translucent aurora ribbons
const SEGMENTS = 72; // horizontal sample points along each ribbon
const DRIFT_SPEED = 0.72; // horizontal wave speed in radians per second
const WAVE_AMPLITUDE = 0.085; // vertical undulation share of viewport height
const CURTAIN_HEIGHT = 0.34; // average vertical curtain span as share of height
const STRAND_DENSITY = 54; // luminous vertical shimmer rays per primary curtain
const STAR_COUNT = 110; // background starfield points
const PALETTE = [
  ['rgba(26, 245, 178, 0)', 'rgba(34, 242, 168, 0.34)', 'rgba(18, 198, 214, 0.22)', 'rgba(122, 76, 255, 0.09)', 'rgba(122, 76, 255, 0)'],
  ['rgba(38, 232, 216, 0)', 'rgba(42, 236, 198, 0.30)', 'rgba(56, 176, 245, 0.20)', 'rgba(154, 88, 255, 0.11)', 'rgba(154, 88, 255, 0)'],
  ['rgba(78, 252, 162, 0)', 'rgba(54, 238, 152, 0.28)', 'rgba(26, 214, 192, 0.18)', 'rgba(104, 86, 245, 0.08)', 'rgba(104, 86, 245, 0)'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let skyGrad = null;
let horizonGrad = null;
const ribbons = [];
const stars = [];
const topY = new Float32Array(SEGMENTS + 1);
const botY = new Float32Array(SEGMENTS + 1);

let seed = 419;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

for (let i = 0; i < STAR_COUNT; i++) {
  stars.push({
    nx: rand(),
    ny: rand() * 0.72,
    r: 0.6 + rand() * 1.3,
    phase: rand() * Math.PI * 2,
    base: 0.25 + rand() * 0.55,
  });
}

for (let i = 0; i < RIBBON_COUNT; i++) {
  const t = i / (RIBBON_COUNT - 1);
  ribbons.push({
    baseY: 0.24 + t * 0.28,
    heightFactor: CURTAIN_HEIGHT * (0.72 + (i % 3) * 0.22),
    freq1: 1.5 + i * 0.42,
    freq2: 3.1 + i * 0.65,
    speed1: DRIFT_SPEED * (0.85 + i * 0.17) * (i % 2 === 0 ? 1 : -0.82),
    speed2: DRIFT_SPEED * (1.35 + i * 0.19),
    phase: i * 1.45,
    tilt: (t - 0.5) * 0.12,
    stops: PALETTE[i % PALETTE.length],
    grad: null,
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#03060f');
  skyGrad.addColorStop(0.55, '#071222');
  skyGrad.addColorStop(1, '#050b16');

  horizonGrad = ctx.createRadialGradient(
    width * 0.62,
    height * 0.85,
    0,
    width * 0.62,
    height * 0.85,
    width * 0.7
  );
  horizonGrad.addColorStop(0, 'rgba(30, 145, 138, 0.14)');
  horizonGrad.addColorStop(1, 'rgba(4, 8, 18, 0)');

  for (let i = 0; i < ribbons.length; i++) {
    const r = ribbons[i];
    const yCenter = r.baseY * height;
    const span = r.heightFactor * height;
    const g = ctx.createLinearGradient(0, yCenter - span * 0.85, 0, yCenter + span * 0.65);
    g.addColorStop(0, r.stops[4]);
    g.addColorStop(0.24, r.stops[3]);
    g.addColorStop(0.58, r.stops[2]);
    g.addColorStop(0.84, r.stops[1]);
    g.addColorStop(1, r.stops[0]);
    r.grad = g;
  }
}

function render(now) {
  const t = now + 3.4;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = horizonGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle twinkling Arctic stars.
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.globalAlpha = s.base * (0.72 + 0.28 * Math.sin(t * 1.4 + s.phase));
    ctx.fillStyle = '#d7eef7';
    ctx.fillRect(s.nx * width, s.ny * height, s.r, s.r);
  }

  // Additive layered aurora ribbons and vertical magnetic striations.
  ctx.globalCompositeOperation = 'lighter';
  const amp = height * WAVE_AMPLITUDE;
  const dx = width / SEGMENTS;

  for (let i = 0; i < ribbons.length; i++) {
    const r = ribbons[i];
    const span = r.heightFactor * height;

    for (let s = 0; s <= SEGMENTS; s++) {
      const u = s / SEGMENTS;
      const waveA = Math.sin(u * Math.PI * 2 * r.freq1 + t * r.speed1 + r.phase);
      const waveB = Math.sin(u * Math.PI * 2 * r.freq2 - t * r.speed2 + r.phase * 1.7);
      const waveC = Math.cos(u * Math.PI * 2 * (r.freq1 * 0.55) + t * 0.45 + i);
      const ridge =
        (r.baseY + (u - 0.5) * r.tilt) * height +
        amp * (0.58 * waveA + 0.28 * waveB + 0.14 * waveC);
      const thick = span * (0.68 + 0.34 * Math.sin(u * Math.PI * 3 + t * 0.9 + r.phase));
      botY[s] = ridge;
      topY[s] = ridge - thick;
    }

    // Translucent ribbon body.
    ctx.beginPath();
    ctx.moveTo(0, botY[0]);
    for (let s = 1; s <= SEGMENTS; s++) {
      ctx.lineTo(s * dx, botY[s]);
    }
    for (let s = SEGMENTS; s >= 0; s--) {
      ctx.lineTo(s * dx, topY[s]);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = r.grad;
    ctx.fill();

    // Bright lower emission edge (oxygen 557.7 nm line).
    ctx.beginPath();
    ctx.moveTo(0, botY[0]);
    for (let s = 1; s <= SEGMENTS; s++) {
      ctx.lineTo(s * dx, botY[s]);
    }
    ctx.globalAlpha = i < 3 ? 0.42 : 0.24;
    ctx.strokeStyle = i % 2 === 0 ? '#52ffd0' : '#4de2ff';
    ctx.lineWidth = i < 2 ? 2.2 : 1.3;
    ctx.stroke();

    // Delicate vertical curtain strands on the foremost ribbons.
    if (i < 3) {
      ctx.lineWidth = 1.4;
      for (let k = 0; k < STRAND_DENSITY; k++) {
        const u = ((k / STRAND_DENSITY) + t * (0.045 + i * 0.014)) % 1;
        const idx = Math.min(SEGMENTS - 1, Math.floor(u * SEGMENTS));
        const frac = u * SEGMENTS - idx;
        const x = u * width;
        const y0 = botY[idx] + (botY[idx + 1] - botY[idx]) * frac;
        const y1 = topY[idx] + (topY[idx + 1] - topY[idx]) * frac;
        const shimmer = 0.5 + 0.5 * Math.sin(k * 2.3 + t * 2.6 + i);
        ctx.globalAlpha = 0.05 + shimmer * 0.14;
        ctx.strokeStyle = shimmer > 0.65 ? '#84ffe0' : '#4fd6ff';
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x + (y1 - y0) * 0.04, y0 + (y1 - y0) * (0.45 + 0.45 * shimmer));
        ctx.stroke();
      }
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
