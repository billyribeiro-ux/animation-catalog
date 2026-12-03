/**
 * Nested broken circular arc gauges rotating at prime-ratio angular velocities.
 *
 * Eleven concentric orbital rings counter-rotate at distinct prime speed ratios so their radial
 * alignment never repeats trivially, framed with graduated degree ticks and live HUD reticles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_OMEGA = 0.058; // base angular speed multiplier (rad/s per prime unit)
const RING_COUNT = 11; // nested concentric telemetry arc rings
const PRIMES = [31, 29, 23, 19, 17, 13, 11, 7, 5, 3, 2]; // inner-to-outer prime speed ratios
const PALETTE = {
  bg: '#0b0d11',
  ivory: '#f0ece1',
  muted: 'rgba(240, 236, 225, 0.2)',
  faint: 'rgba(240, 236, 225, 0.08)',
  accent: '#ff6230',
  cyan: '#5eead4',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseOut = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Build deterministic geometry for each concentric orbital ring.
const rings = Array.from({ length: RING_COUNT }, (_, i) => {
  const frac = (i + 1.35) / (RING_COUNT + 0.8);
  const prime = PRIMES[i % PRIMES.length];
  const dir = i % 2 === 0 ? 1 : -1;
  const segments = 2 + (i % 4);
  const arcSpan = (Math.PI * 2) / segments;
  const duty = 0.42 + ((i * 19) % 34) / 100;
  const weight = i === 3 || i === 8 ? 5.5 : i % 3 === 0 ? 3.2 : 1.5;
  const tone = i === 3 || i === 9 ? 'accent' : i === 6 ? 'cyan' : i % 2 === 0 ? 'ivory' : 'muted';
  const dashed = i === 4 || i === 10;
  const ticks = i === 2 || i === 7 ? 36 : 0;
  const phase0 = i * 1.13 + 0.4;
  return { frac, prime, dir, segments, arcSpan, duty, weight, tone, dashed, ticks, phase0 };
});

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const TWO_PI = Math.PI * 2;
  const cx = width * 0.64;
  const cy = height * 0.5;
  const maxR = Math.min(width * 0.34, height * 0.44);

  const deg = (((now * BASE_OMEGA * 19 * 180) / Math.PI) % 360 + 360) % 360;
  phaseOut.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural crosshairs and static outer degree compass.
  ctx.strokeStyle = PALETTE.faint;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - maxR * 1.14, cy);
  ctx.lineTo(cx + maxR * 1.14, cy);
  ctx.moveTo(cx, cy - maxR * 1.14);
  ctx.lineTo(cx, cy + maxR * 1.14);
  ctx.stroke();

  // Outer static 72-tick degree bezel.
  const bezelR = maxR * 1.05;
  ctx.strokeStyle = 'rgba(240, 236, 225, 0.22)';
  ctx.beginPath();
  for (let t = 0; t < 72; t++) {
    const a = (t / 72) * TWO_PI;
    const major = t % 6 === 0;
    const r0 = bezelR;
    const r1 = bezelR + (major ? 10 : 4.5);
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  ctx.stroke();

  // Cardinal reference numerals around the bezel.
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(240, 236, 225, 0.45)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labels = ['000°', '090°', '180°', '270°'];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 - Math.PI / 2;
    ctx.fillText(labels[k], cx + Math.cos(a) * (bezelR + 22), cy + Math.sin(a) * (bezelR + 22));
  }

  // Draw all 11 nested prime-ratio rotating arc gauges.
  ctx.lineCap = 'butt';
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const radius = maxR * r.frac;
    const angle = r.phase0 + now * BASE_OMEGA * r.prime * r.dir;

    // Hairline track guide beneath segmented ring.
    ctx.strokeStyle = PALETTE.faint;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TWO_PI);
    ctx.stroke();

    // Optional rotating radial graduation ticks on select gauges.
    if (r.ticks > 0) {
      ctx.strokeStyle = 'rgba(240, 236, 225, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let t = 0; t < r.ticks; t++) {
        const a = angle + (t / r.ticks) * TWO_PI;
        const len = t % 3 === 0 ? 7 : 3.5;
        ctx.moveTo(cx + Math.cos(a) * (radius - len), cy + Math.sin(a) * (radius - len));
        ctx.lineTo(cx + Math.cos(a) * (radius + 1), cy + Math.sin(a) * (radius + 1));
      }
      ctx.stroke();
    }

    // Primary broken circular arcs.
    ctx.strokeStyle = PALETTE[r.tone];
    ctx.lineWidth = r.weight;
    if (r.dashed) ctx.setLineDash([6, 5]);
    else ctx.setLineDash([]);

    for (let s = 0; s < r.segments; s++) {
      const a0 = angle + s * r.arcSpan;
      const a1 = a0 + r.arcSpan * r.duty;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, a0, a1);
      ctx.stroke();

      // Leading cap dot on accent & cyan gauges.
      if (r.tone === 'accent' || r.tone === 'cyan') {
        const ex = cx + Math.cos(a1) * radius;
        const ey = cy + Math.sin(a1) * radius;
        ctx.fillStyle = PALETTE[r.tone];
        ctx.beginPath();
        ctx.arc(ex, ey, 3.2, 0, TWO_PI);
        ctx.fill();
      }
    }
  }
  ctx.setLineDash([]);

  // Sweeping orbital reference pointer needle.
  const needleAngle = -Math.PI / 2 + now * BASE_OMEGA * 13;
  ctx.strokeStyle = 'rgba(255, 98, 48, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(needleAngle) * (maxR * 0.14), cy + Math.sin(needleAngle) * (maxR * 0.14));
  ctx.lineTo(cx + Math.cos(needleAngle) * (bezelR - 2), cy + Math.sin(needleAngle) * (bezelR - 2));
  ctx.stroke();

  // Central telemetry hub readout.
  const hubR = maxR * 0.125;
  ctx.fillStyle = '#11141c';
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, hubR, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, TWO_PI);
  ctx.fill();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
