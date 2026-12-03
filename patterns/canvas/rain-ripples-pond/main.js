/**
 * Gentle falling raindrops spawn expanding concentric water ripples that intersect and fade
 * across a dark midnight pond surface. Pure function of wall-clock time so every frame is crisp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_COUNT = 16; // simultaneous raindrop / ripple lifecycles
const CYCLE_MIN = 2.6; // shortest ripple lifetime in seconds
const CYCLE_MAX = 4.4; // longest ripple lifetime in seconds
const MAX_RADIUS = 190; // maximum ripple expansion radius in px
const RINGS = 3; // concentric rings per raindrop impact
const PERSPECTIVE_Y = 0.62; // vertical foreshortening for pond perspective
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const channels = [];
for (let i = 0; i < DROP_COUNT; i++) {
  channels.push({
    period: CYCLE_MIN + hash(i * 3.1) * (CYCLE_MAX - CYCLE_MIN),
    offset: hash(i * 7.7) * 10,
    fallShare: 0.14 + hash(i * 5.3) * 0.06,
  });
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  // Deep midnight pond gradient.
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#050910');
  bg.addColorStop(1, '#09131f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < channels.length; i++) {
    const ch = channels[i];
    const localT = now + ch.offset;
    const cycleIdx = Math.floor(localT / ch.period);
    const phase = (localT % ch.period) / ch.period;

    // Deterministic impact position per cycle, biased slightly right of the headline.
    const seed = i * 97 + cycleIdx * 31;
    const rx = (0.12 + hash(seed + 1) * 0.82) * width;
    const ry = (0.14 + hash(seed + 2) * 0.76) * height;
    const maxR = MAX_RADIUS * (0.65 + hash(seed + 3) * 0.55);

    if (phase < ch.fallShare) {
      // Falling raindrop streak heading toward (rx, ry).
      const f = phase / ch.fallShare;
      const startY = ry - height * 0.42;
      const currY = startY + (ry - startY) * f;
      const tailLen = 22 + 16 * f;
      ctx.strokeStyle = `rgba(170, 220, 248, ${0.15 + 0.55 * f})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx, currY - tailLen);
      ctx.lineTo(rx, currY);
      ctx.stroke();
    } else {
      // Expanding concentric ripples.
      const rp = (phase - ch.fallShare) / (1 - ch.fallShare);
      // Brief splash crown right at impact.
      if (rp < 0.08) {
        const sp = 1 - rp / 0.08;
        ctx.fillStyle = `rgba(195, 234, 255, ${sp * 0.75})`;
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5 + rp * 20, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let k = 0; k < RINGS; k++) {
        const ringP = rp - k * 0.11;
        if (ringP <= 0 || ringP >= 1) continue;
        const ease = 1 - Math.pow(1 - ringP, 2.1);
        const radius = ease * maxR;
        const alpha = Math.pow(1 - ringP, 1.55) * (0.58 - k * 0.14);

        ctx.strokeStyle = `rgba(145, 210, 245, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.6, 1.9 * (1 - ringP));
        ctx.beginPath();
        ctx.ellipse(rx, ry, radius, radius * PERSPECTIVE_Y, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
