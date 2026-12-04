/**
 * Conveyor letters. A closed belt path (two straight runs joined by rollers) runs forever;
 * the word TYPEWORKS is printed evenly along it and every glyph rides the loop, tangent to
 * the belt: upright on the top run, rotating over the rollers, inverted and dimmed on the
 * return. Seams and roller spokes move with the same travel, so the whole machine reads as
 * one mechanism.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'TYPEWORKS·';
const SPEED = 120; // px per second of belt travel
const ROLLER_R = 40; // corner radius of the belt path and roller radius
const RUN_LEN = 430; // half length of the straight runs, clamped to the stage
const BAND_W = 46; // belt band thickness
const SEAMS = 24; // seam marks drawn on the moving band
const LETTER_SIZE = 30; // printed glyph size
const GLYPH_GAP = 80; // px between glyphs along the belt
const BELT = '#262a31';
const EDGE = '#343a44';
const GLYPH = '#e9e4da';
const AMBER = '#f5a524';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let hl = RUN_LEN;
let perimeter = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx = width / 2;
  cy = height * 0.62;
  hl = Math.max(180, Math.min(RUN_LEN, (width * 0.74) / 2 - ROLLER_R - 12));
  perimeter = 4 * hl + 2 * Math.PI * ROLLER_R;
}

// A point on the belt centreline, plus its tangent angle and how lit it is.
function pointAt(u) {
  const R = ROLLER_R;
  u = ((u % perimeter) + perimeter) % perimeter;
  if (u < 2 * hl) return { x: cx - hl + u, y: cy - R, a: 0, alpha: 1 };
  u -= 2 * hl;
  if (u < Math.PI * R) {
    const t = -Math.PI / 2 + u / R;
    return {
      x: cx + hl + Math.cos(t) * R,
      y: cy + Math.sin(t) * R,
      a: t + Math.PI / 2,
      alpha: 1 - 0.62 * (u / (Math.PI * R)),
    };
  }
  u -= Math.PI * R;
  if (u < 2 * hl) return { x: cx + hl - u, y: cy + R, a: Math.PI, alpha: 0.38 };
  u -= 2 * hl;
  const t = Math.PI / 2 + u / R;
  return {
    x: cx - hl + Math.cos(t) * R,
    y: cy + Math.sin(t) * R,
    a: t + Math.PI / 2,
    alpha: 0.38 + 0.62 * (u / (Math.PI * R)),
  };
}

function beltPath() {
  ctx.beginPath();
  ctx.roundRect(cx - hl - ROLLER_R, cy - ROLLER_R, 2 * (hl + ROLLER_R), 2 * ROLLER_R, ROLLER_R);
}

function render(now) {
  const travel = SPEED * now;
  ctx.clearRect(0, 0, width, height);

  // Legs and feet.
  ctx.fillStyle = '#1a1d22';
  for (const side of [-1, 1]) {
    const lx = cx + side * hl * 0.55;
    ctx.fillRect(lx - 6, cy + ROLLER_R + BAND_W / 2, 12, height * 0.88 - cy - ROLLER_R);
    ctx.fillRect(lx - 20, height * 0.88, 40, 6);
  }

  // Band, then moving seams.
  beltPath();
  ctx.lineWidth = BAND_W;
  ctx.strokeStyle = BELT;
  ctx.stroke();
  beltPath();
  ctx.lineWidth = 1;
  ctx.strokeStyle = EDGE;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(233, 228, 218, 0.1)';
  ctx.lineWidth = 2;
  const seamGap = perimeter / SEAMS;
  for (let k = 0; k < SEAMS; k++) {
    const p = pointAt(k * seamGap + travel);
    const nx = Math.cos(p.a + Math.PI / 2);
    const ny = Math.sin(p.a + Math.PI / 2);
    const half = BAND_W / 2 - 4;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * half, p.y + ny * half);
    ctx.lineTo(p.x - nx * half, p.y - ny * half);
    ctx.stroke();
  }

  // Rollers with rotating spokes.
  const spin = travel / ROLLER_R;
  for (const side of [-1, 1]) {
    const rx = cx + side * hl;
    ctx.beginPath();
    ctx.arc(rx, cy, ROLLER_R - 2, 0, Math.PI * 2);
    ctx.fillStyle = '#171a20';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3a404b';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(233, 228, 218, 0.22)';
    for (let k = 0; k < 6; k++) {
      const a = spin + (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(rx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
      ctx.lineTo(rx + Math.cos(a) * (ROLLER_R - 8), cy + Math.sin(a) * (ROLLER_R - 8));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(rx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = AMBER;
    ctx.fill();
  }

  // Glyphs printed on the band, evenly spaced, repeating around the loop, tangent to the belt.
  ctx.font = `800 ${LETTER_SIZE}px 'Mona Sans Var'`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const count = Math.ceil(perimeter / GLYPH_GAP);
  for (let i = 0; i < count; i++) {
    const ch = WORD[i % WORD.length];
    const p = pointAt(i * GLYPH_GAP + travel);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    ctx.globalAlpha = 0.95 * p.alpha;
    ctx.fillStyle = ch === '·' ? AMBER : GLYPH;
    ctx.fillText(ch, 0, 1);
    ctx.restore();
  }

  // Machine readout.
  const loops = String(Math.floor(travel / perimeter)).padStart(3, '0');
  ctx.font = `500 12px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#6b7178';
  ctx.fillText(`BELT 01 · ${SPEED} px/s · loop ${loops}`, width - Math.max(24, width * 0.04), height * 0.945);
}

new ResizeObserver(layout).observe(hero);
layout();

Promise.all([
  document.fonts.load(`800 ${LETTER_SIZE}px 'Mona Sans Var'`),
  document.fonts.load('500 12px "Inter Var"'),
]).then(() => {
  render(0);
  const frame = (ms) => {
    render(ms / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
