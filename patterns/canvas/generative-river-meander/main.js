/**
 * Braided river. Five channels meander across an alluvial plain as sums of slow
 * sine fields, drifting, pinching together and merging into one braid, then
 * letting go again. Wet margins, light mid-channel streaks and drifting current
 * ticks make the flow legible; the plain itself (sand grain, pale abandoned
 * channels, groves) is pre-rendered once. Pure canvas, a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHANNELS = 5;        // meandering channels across the plain
const SAMPLES = 56;        // x samples per channel edge
const FLOW_LINES = 11;     // drifting current ticks per channel
const FLOW_SPEED = 46;     // px/s of the current ticks
const SAND = '#dcc49b';
const WATER = '#517077';
const WATER_HI = '#9dbcba';
const WET = 'rgba(163, 138, 100, 0.5)';
const EDGE = 'rgba(58, 78, 82, 0.32)';
const SEED = 17;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let chans = [];
let texture = null;
let actShown = '';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildChannels() {
  chans = [];
  const unit = Math.max(0.75, Math.min(1.2, Math.min(width / 1280, height / 720)));
  for (let i = 0; i < CHANNELS; i++) {
    const f = CHANNELS === 1 ? 0.5 : i / (CHANNELS - 1);
    chans.push({
      base: 0.18 + 0.64 * f,
      ampC: (22 + ((i * 31) % 30)) * unit,  // very slow continental swing
      ampB: (34 + ((i * 37) % 46)) * unit,  // main meander
      ampA: (15 + ((i * 23) % 24)) * unit,  // chatter
      width: (24 + ((i * 29) % 22)) * unit,
      ph: i * 2.13,
    });
  }
}

function chanY(c, x, t) {
  const b = height * c.base + height * 0.055 * Math.sin(t * 0.1 + c.ph * 1.6);
  return (
    b +
    c.ampC * Math.sin(x * 0.0016 + t * 0.12 + c.ph * 2.1) +
    c.ampB * Math.sin(x * 0.0031 + t * 0.21 + c.ph) +
    c.ampA * Math.sin(x * 0.0086 - t * 0.29 + c.ph * 1.4)
  );
}

function halfW(c, x, t) {
  return c.width * (0.55 + 0.45 * Math.sin(x * 0.0062 + t * 0.34 + c.ph * 2.6));
}

// Filled band along a channel between y - half and y + half.
function bandPath(c, t, halfFn) {
  const step = width / SAMPLES;
  ctx.beginPath();
  for (let k = 0; k <= SAMPLES; k++) {
    const x = k * step;
    const y = chanY(c, x, t);
    const w = halfFn(c, x, t);
    if (k === 0) ctx.moveTo(x, y - w);
    else ctx.lineTo(x, y - w);
  }
  for (let k = SAMPLES; k >= 0; k--) {
    const x = k * step;
    ctx.lineTo(x, chanY(c, x, t) + halfFn(c, x, t));
  }
  ctx.closePath();
}

function buildTexture() {
  const rand = mulberry32(SEED);
  texture = document.createElement('canvas');
  texture.width = Math.max(2, Math.round(width));
  texture.height = Math.max(2, Math.round(height));
  const g = texture.getContext('2d');
  g.fillStyle = SAND;
  g.fillRect(0, 0, texture.width, texture.height);
  // sand grain
  for (let k = 0; k < 900; k++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(120, 96, 62, 0.09)' : 'rgba(250, 236, 205, 0.5)';
    g.fillRect(rand() * texture.width, rand() * texture.height, 1.8, 1.8);
  }
  // pale abandoned channels
  for (let p = 0; p < 3; p++) {
    g.strokeStyle = 'rgba(238, 222, 186, 0.6)';
    g.lineWidth = 24 + p * 8;
    g.lineCap = 'round';
    g.beginPath();
    for (let x = -30; x <= texture.width + 30; x += 30) {
      const y =
        texture.height * (0.24 + p * 0.26) +
        46 * Math.sin(x * 0.0032 + p * 2.4) +
        22 * Math.sin(x * 0.0071 + p * 5.1);
      if (x === -30) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // groves of vegetation in the dry margins
  for (let c = 0; c < 9; c++) {
    const top = rand() < 0.5;
    const cx = rand() * texture.width;
    const cy = top ? texture.height * (0.03 + rand() * 0.07) : texture.height * (0.9 + rand() * 0.07);
    for (let d = 0; d < 26; d++) {
      const a = rand() * Math.PI * 2;
      const r = rand() * 34;
      g.fillStyle = rand() < 0.7 ? 'rgba(117, 113, 74, 0.5)' : 'rgba(88, 96, 56, 0.55)';
      g.beginPath();
      g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, 1.4 + rand() * 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  // soft vignette
  const vg = g.createRadialGradient(
    texture.width / 2, texture.height / 2, Math.min(texture.width, texture.height) * 0.4,
    texture.width / 2, texture.height / 2, Math.hypot(texture.width, texture.height) * 0.6
  );
  vg.addColorStop(0, 'rgba(84, 62, 34, 0)');
  vg.addColorStop(1, 'rgba(84, 62, 34, 0.24)');
  g.fillStyle = vg;
  g.fillRect(0, 0, texture.width, texture.height);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildChannels();
  buildTexture();
}

function render(t) {
  ctx.drawImage(texture, 0, 0, width, height);

  // wet margins under every channel, then the water union
  ctx.fillStyle = WET;
  for (const c of chans) bandPath(c, t, (ch, x, tt) => halfW(ch, x, tt) + 16);
  for (const c of chans) {
    ctx.fill();
  }
  ctx.fillStyle = WATER;
  for (const c of chans) {
    bandPath(c, t, halfW);
    ctx.fill();
  }

  // light mid-channel water
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = WATER_HI;
  for (const c of chans) {
    bandPath(c, t, (ch, x, tt) => halfW(ch, x, tt) * 0.34);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // banks
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.6;
  const step = width / SAMPLES;
  for (const c of chans) {
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      for (let k = 0; k <= SAMPLES; k++) {
        const x = k * step;
        const y = chanY(c, x, t) + sign * halfW(c, x, t);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // drifting current ticks
  ctx.strokeStyle = WATER_HI;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.55;
  for (const c of chans) {
    ctx.beginPath();
    for (let j = 0; j < FLOW_LINES; j++) {
      const speed = FLOW_SPEED * (0.75 + (j % 3) * 0.25);
      const sx = (((t * speed + j * 260 + c.ph * 97) % (width + 80)) + width + 80) % (width + 80) - 40;
      const frac = (j + 0.5) / FLOW_LINES - 0.5;
      const w = halfW(c, sx, t);
      const y = chanY(c, sx, t) + frac * w * 1.1;
      const slope = (chanY(c, sx + 8, t) - chanY(c, sx - 8, t)) / 16;
      ctx.moveTo(sx - 8, y - slope * 8);
      ctx.lineTo(sx + 8, y + slope * 8);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const act = 0.5 + 0.28 * Math.sin(t * 0.33) + 0.14 * Math.sin(t * 0.71 + 1.3);
  const actText = act.toFixed(2);
  if (actText !== actShown) {
    actShown = actText;
    const el = document.querySelector('[data-act]');
    if (el) el.textContent = actText;
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
