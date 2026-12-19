/**
 * Latte-art pour that spells. A steel pitcher slides in over a cup of espresso seen from
 * above; while it pours, its wrist sweeps across the crema and the white stream lays down
 * the letters of the word itself; a thin tool then drags one line through the foam to sign
 * the word off. Every frame is a pure function of a clock that starts when the fonts are
 * ready, so the gate's captures land on dark crema, mid-pour, and the finished latte word.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD_TEXT = 'crema'; // the word the stream spells
const LOOP = 10.9; // seconds, pour to reset
const IN_START = 0.45; // pitcher starts sliding in
const IN_END = 1.25; // pitcher poised over the crema
const POUR_START = 2.0; // the stream opens
const POUR_END = 3.7; // the word is fully poured, pitcher lifts
const LIFT_END = 3.9; // pitcher settled at its rest pose
const DRAG_START = 3.9; // the signing drag enters
const DRAG_END = 4.1; // the drag through the foam completes
const TOOL_OUT = 4.2; // the tool has lifted away
const HOLD_END = 10.2; // the finished latte holds until here
const FADE_END = 10.9; // the foam fades out, then the loop restarts
const CUP_CX = 0.72; // cup centre, share of width
const CUP_CY = 0.52; // cup centre, share of height
const CUP_R = 0.3; // cup outer radius, share of height
const TIP_REST = [0.84, 0.28]; // pitcher resting spout tip, shares of w/h
const TIP_OFF = [1.08, -0.18]; // off-screen start, shares of w/h
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 0;
let rim = 0;
let saucer = 0;
let f = 90;
let wordW = 300;
let W0 = 0;
let W1 = 0;
let baseY = 0;
let impactY = 0;
let tipY0 = 200;
let blotches = [];
let foamSpecks = [];

function seedRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * CUP_CX;
  cy = H * CUP_CY;
  R = H * CUP_R;
  rim = R - 26;
  saucer = R + 46;
  impactY = cy - 26;
  tipY0 = cy - R + 44;
  ctx.font = 'italic 600 100px Lora, serif';
  const probe = ctx.measureText(WORD_TEXT).width;
  f = Math.max(30, (100 * (rim * 2 * 0.85)) / Math.max(1, probe));
  ctx.font = `italic 600 ${f.toFixed(1)}px Lora, serif`;
  wordW = ctx.measureText(WORD_TEXT).width;
  W0 = cx - wordW / 2;
  W1 = cx + wordW / 2;
  baseY = cy + f * 0.36;
  const rnd = seedRand(11);
  blotches = [];
  for (let i = 0; i < 170; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * (rim - 10);
    blotches.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      r: 3 + rnd() * 9,
      dark: rnd() > 0.5,
      al: 0.04 + rnd() * 0.07,
    });
  }
  foamSpecks = [];
  for (let i = 0; i < 110; i++) {
    foamSpecks.push({
      x: -wordW / 2 + rnd() * wordW,
      y: -f * 0.72 + rnd() * f * 0.85,
      r: 1 + rnd() * 2.6,
    });
  }
}

function mix(a, b, u) {
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), tilt: lerp(a.tilt, b.tilt, u) };
}

// The pitcher's spout-tip pose over time: off-screen, poised, writing sweep, rest, exit.
function pose(t) {
  const off = { x: W * TIP_OFF[0], y: H * TIP_OFF[1], tilt: -0.5 };
  const start = { x: W0, y: tipY0, tilt: -0.62 };
  const restP = { x: W * TIP_REST[0], y: H * TIP_REST[1], tilt: -0.3 };
  if (t <= IN_START) return off;
  if (t < IN_END) return mix(off, start, smooth((t - IN_START) / (IN_END - IN_START)));
  if (t < POUR_START) return start;
  if (t < POUR_END) {
    const pT = (t - POUR_START) / (POUR_END - POUR_START);
    return {
      x: lerp(W0, W1, pT) + 8 * Math.sin(pT * Math.PI * 3),
      y: tipY0 + 20 * Math.sin(pT * Math.PI * 4),
      tilt: -0.62 - 0.1 * Math.sin(pT * Math.PI * 3),
    };
  }
  if (t < LIFT_END) return mix({ x: W1, y: tipY0, tilt: -0.62 }, restP, smooth((t - POUR_END) / (LIFT_END - POUR_END)));
  if (t < HOLD_END + 0.2) return restP;
  const u = clamp01((t - HOLD_END - 0.2) / 0.5);
  return { x: restP.x + 280 * u, y: restP.y - 320 * u, tilt: lerp(-0.3, -0.5, u) };
}

function drawCup() {
  let g = ctx.createRadialGradient(cx + 14, cy + 24, R * 0.4, cx + 14, cy + 24, saucer + 46);
  g.addColorStop(0, 'rgba(96, 62, 28, 0.26)');
  g.addColorStop(1, 'rgba(96, 62, 28, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx + 14, cy + 24, saucer + 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e1cf';
  ctx.beginPath();
  ctx.arc(cx, cy, saucer, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1ebdc';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efeadd';
  ctx.beginPath();
  ctx.roundRect(cx + R - 10, cy - 17, 64, 34, 15);
  ctx.fill();
  ctx.strokeStyle = '#d5cdba';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f5f2ea';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8d0bd';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(196, 185, 160, 0.5)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, rim + 12, 0, Math.PI * 2);
  ctx.stroke();
  const cg = ctx.createRadialGradient(cx - rim * 0.25, cy - rim * 0.3, rim * 0.1, cx, cy, rim);
  cg.addColorStop(0, '#cf9a5e');
  cg.addColorStop(0.55, '#a96c35');
  cg.addColorStop(1, '#7a4a1e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, rim, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(78, 45, 15, 0.6)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(cx, cy, rim - 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rim - 8, 0, Math.PI * 2);
  ctx.clip();
  for (const b of blotches) {
    ctx.fillStyle = b.dark ? `rgba(90, 52, 18, ${b.al})` : `rgba(226, 180, 120, ${b.al})`;
    ctx.beginPath();
    ctx.arc(cx + b.x, cy + b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const hg = ctx.createRadialGradient(cx - rim * 0.3, cy - rim * 0.35, 0, cx - rim * 0.3, cy - rim * 0.35, rim);
  hg.addColorStop(0, 'rgba(255, 232, 196, 0.12)');
  hg.addColorStop(1, 'rgba(255, 232, 196, 0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(cx, cy, rim, 0, Math.PI * 2);
  ctx.fill();
}

function drawWord(alpha, edgeX) {
  if (alpha <= 0 || edgeX <= W0 - 14) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(W0 - 16, baseY - f * 1.02, Math.max(0, edgeX - (W0 - 16)), f * 1.42);
  ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.font = `italic 600 ${f.toFixed(1)}px Lora, serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(250, 243, 226, 0.85)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#f8f2e4';
  ctx.fillText(WORD_TEXT, W0, baseY);
  ctx.shadowBlur = 0;
  ctx.fillText(WORD_TEXT, W0, baseY);
  ctx.fillStyle = 'rgba(150, 96, 48, 0.16)';
  for (const s of foamSpecks) {
    if (W0 + s.x > edgeX) continue;
    ctx.beginPath();
    ctx.arc(W0 + s.x, baseY + s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// The signature drag: one quadratic swoosh pulled through the foam under the word.
function dragPoint(u) {
  const p0 = { x: W0 + 2, y: baseY + 40 };
  const c = { x: cx, y: baseY + 66 };
  const p1 = { x: W1 - 2, y: baseY - 4 };
  const ax = lerp(p0.x, c.x, u);
  const bx = lerp(c.x, p1.x, u);
  const ay = lerp(p0.y, c.y, u);
  const by = lerp(c.y, p1.y, u);
  return { x: lerp(ax, bx, u), y: lerp(ay, by, u) };
}

function drawDrag(alpha, u) {
  if (u <= 0 || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const steps = 26;
  const end = Math.max(1, Math.round(steps * u));
  for (let i = 0; i <= end; i++) {
    const p = dragPoint(i / steps);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = 'rgba(146, 92, 44, 0.5)';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122, 72, 30, 0.85)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawTool(t, alpha) {
  const u = clamp01((t - DRAG_START) / (DRAG_END - DRAG_START));
  const p = dragPoint(u);
  const enter = clamp01((t - (DRAG_START - 0.1)) / 0.1);
  const exit = clamp01((t - DRAG_END) / (TOOL_OUT - DRAG_END));
  const a = alpha * enter * (1 - exit);
  if (a <= 0) return;
  const tip = { x: p.x + 6, y: p.y - 6 - 26 * exit };
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = '#aeb3b8';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tip.x + 90, -20);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = '#8f959b';
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawStream(alpha, tip) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(250, 244, 228, 0.8)';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#f8f2e4';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tip.x - 2, tip.y + 6);
  ctx.quadraticCurveTo(tip.x + 9, (tip.y + impactY) / 2, tip.x + 3, impactY - 8);
  ctx.stroke();
  ctx.shadowBlur = 0;
  const g = ctx.createRadialGradient(tip.x + 3, impactY, 2, tip.x + 3, impactY, 22);
  g.addColorStop(0, 'rgba(252, 247, 235, 0.98)');
  g.addColorStop(0.55, 'rgba(250, 243, 228, 0.85)');
  g.addColorStop(1, 'rgba(248, 240, 220, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(tip.x + 3, impactY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPitcher(p) {
  const cosT = Math.cos(p.tilt);
  const sinT = Math.sin(p.tilt);
  // Spout tip is local (-52, 8); body centre local (0, -48).
  const bx = p.x + 52 * cosT + 50 * sinT;
  const by = p.y + 52 * sinT - 50 * cosT;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(p.tilt);
  ctx.fillStyle = '#b6bcc1';
  ctx.beginPath();
  ctx.roundRect(28, -88, 18, 54, 9);
  ctx.fill();
  const g = ctx.createLinearGradient(-40, 0, 40, 0);
  g.addColorStop(0, '#eef1f3');
  g.addColorStop(0.45, '#c7cdd2');
  g.addColorStop(1, '#949ba1');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-40, -96, 80, 96, [10, 12, 14, 6]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.roundRect(-32, -88, 11, 78, 6);
  ctx.fill();
  ctx.fillStyle = '#dfe3e7';
  ctx.beginPath();
  ctx.roundRect(-44, -104, 88, 14, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 96, 102, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#c3c9ce';
  ctx.beginPath();
  ctx.moveTo(-40, -6);
  ctx.lineTo(-62, 8);
  ctx.lineTo(-34, 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function render(t) {
  ctx.fillStyle = '#f3ecdf';
  ctx.fillRect(0, 0, W, H);
  drawCup();
  const fade = 1 - clamp01((t - HOLD_END) / (FADE_END - HOLD_END));
  if (t >= POUR_START) {
    const edge = t <= POUR_END ? pose(t).x + 6 : W1 + 16;
    drawWord(fade, Math.max(W0 - 14, edge));
  }
  drawDrag(fade, clamp01((t - DRAG_START) / (DRAG_END - DRAG_START)));
  if (t > DRAG_START - 0.1 && t < TOOL_OUT) drawTool(t, fade);
  const sA = t < POUR_START ? 0 : t < POUR_END ? clamp01((t - POUR_START) * 6) : Math.max(0, 1 - (t - POUR_END) * 9);
  if (sA > 0) drawStream(sA, pose(t));
  drawPitcher(pose(t));
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  render(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}

// The clock latches when the fonts are ready, matching the gate's capture clock.
document.fonts.ready.then(() => {
  layout();
  render(0);
  requestAnimationFrame(frame);
});
