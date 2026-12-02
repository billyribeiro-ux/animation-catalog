/**
 * Spiral type. Glyphs are set along an Archimedean spiral with a leading that grows with the
 * radius, so the line expands as it turns. The string advances one slot at a time while every
 * glyph slides on to the next slot, which makes the words flow outward along the curve.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SENTENCE = 'Motion is a *language* · read it in *time* · '; // *word* takes the accent colour
const TURNS = 5.5; // turns of the spiral
const HOLE = 0.12; // radius of the empty centre, as a share of the outer radius
const LEADING = 0.64; // glyph advance as a share of its font size
const SIZE = [0.34, 0.8]; // font size at the centre and at the rim, as a multiple of the turn gap
const STEP_SECONDS = 0.4; // seconds for the text to advance by one glyph
const SPIN = 4; // degrees per second the whole spiral turns
const FADE = [0.07, 0.02]; // share of the curve a glyph takes to appear at the centre, then vanish at the rim
const WEIGHT = 600; // font weight of the glyphs
const PALETTE = { ink: '#17150f', accent: '#d9481c', guide: 'rgba(23, 21, 15, 0.15)' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Split the sentence into glyphs; words between asterisks are set in the accent colour.
const chars = [];
const accent = [];
let marked = false;
for (const ch of SENTENCE) {
  if (ch === '*') {
    marked = !marked;
    continue;
  }
  chars.push(ch);
  accent.push(marked);
}
const LENGTH = chars.length;

// One slot per glyph: angle, font size, distance along the curve and the advance to the next slot.
const MAX = 900;
const slotTheta = new Float32Array(MAX);
const slotSize = new Float32Array(MAX);
const slotArc = new Float32Array(MAX);
const slotAdv = new Float32Array(MAX);
let count = 0;
let total = 1;
let hole = 1;
let pitch = 1;
let centreX = 0;
let centreY = 0;
let minPx = 1;
let fonts = [];

function layout() {
  const width = Math.max(1, hero.clientWidth);
  const height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const outer = Math.min(height * (width < 900 ? 0.3 : 0.44), width * 0.28);
  centreX = width * (width < 900 ? 0.5 : 0.69);
  centreY = height * (width < 900 ? 0.64 : 0.5);
  hole = HOLE * outer;
  pitch = (outer - hole) / (TURNS * TAU);
  const gap = pitch * TAU;
  const span = TURNS * TAU;

  // Walk the curve and drop a slot every leading; the leading follows the local font size.
  count = 0;
  let arc = 0;
  let next = LEADING * gap * SIZE[0] * 0.5;
  for (let theta = 0; theta <= span && count < MAX; theta += 0.004) {
    arc += Math.hypot(hole + pitch * theta, pitch) * 0.004;
    if (arc < next) continue;
    const size = gap * (SIZE[0] + (SIZE[1] - SIZE[0]) * (theta / span));
    slotTheta[count] = theta;
    slotSize[count] = size;
    slotArc[count] = arc;
    slotAdv[count] = LEADING * size;
    count++;
    next = arc + LEADING * size;
  }
  total = arc;
  slotAdv[count - 1] = slotAdv[0]; // the last slot wraps around to the first at the first slot's pace

  // Canvas text needs the webfont loaded before it is asked for; cache one string per size.
  minPx = Math.floor(gap * SIZE[0]);
  fonts = [];
  for (let px = minPx; px <= Math.ceil(gap * SIZE[1]); px++) fonts.push(`${WEIGHT} ${px}px "Lora Var", Georgia, serif`);
}

function render(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const spin = (now * SPIN * Math.PI) / 180;
  const flow = now / STEP_SECONDS;
  const offset = Math.floor(flow);
  const frac = flow - offset;
  const last = count - 1;

  // A hairline guide under the type.
  ctx.strokeStyle = PALETTE.guide;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let theta = 0; theta <= TURNS * TAU + 0.05; theta += 0.05) {
    const r = hole + pitch * theta;
    const x = centreX + Math.cos(theta + spin) * r;
    const y = centreY + Math.sin(theta + spin) * r;
    if (theta === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let lastFont = '';
  let lastColor = '';
  const start = slotArc[0];
  for (let slot = 0; slot < count; slot++) {
    const shift = frac * slotAdv[slot];
    const wrap = slot === last;
    const theta = wrap ? shift / Math.hypot(hole, pitch) : slotTheta[slot] + shift / Math.hypot(hole + pitch * slotTheta[slot], pitch);
    const size = slotSize[slot] + frac * ((wrap ? minPx : slotSize[slot + 1]) - slotSize[slot]);
    const along = (slotArc[slot] - start + shift) / (total - start);
    const alpha = Math.max(0, Math.min(1, along / FADE[0], (1 - along) / FADE[1]));
    const index = (slot + offset) % LENGTH;
    if (alpha <= 0.01 || chars[index] === ' ') continue;

    const r = hole + pitch * theta;
    const angle = theta + spin;
    // The glyph stands on the tangent, top pointing away from the centre.
    const psi = Math.atan2(pitch * Math.sin(theta) + r * Math.cos(theta), pitch * Math.cos(theta) - r * Math.sin(theta)) + spin;
    const cos = Math.cos(psi);
    const sin = Math.sin(psi);
    ctx.setTransform(DPR * cos, DPR * sin, -DPR * sin, DPR * cos, DPR * (centreX + Math.cos(angle) * r), DPR * (centreY + Math.sin(angle) * r));
    const font = fonts[Math.round(size) - minPx];
    if (font !== lastFont) {
      ctx.font = font;
      lastFont = font;
    }
    const color = accent[index] ? PALETTE.accent : PALETTE.ink;
    if (color !== lastColor) {
      ctx.fillStyle = color;
      lastColor = color;
    }
    ctx.globalAlpha = alpha;
    ctx.fillText(chars[index], 0, 0);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
document.fonts.load(`${WEIGHT} 40px "Lora Var"`).then(
  () => document.fonts.ready.then(() => requestAnimationFrame(frame)),
  () => requestAnimationFrame(frame),
);
