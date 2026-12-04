/**
 * Tower of Hanoi solved by recursion. The recursive algorithm runs once at build time and
 * records every legal move; a clock then plays the schedule back: each move lifts the disc
 * clear of its peg, carries it across and settles it onto the destination stack, glowing as
 * it flies. Stack contents are advanced lazily so the sequence can warm-start mid-solve,
 * hold on the finished tower and loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DISCS = 5; // discs; the recursion plays 2^DISCS - 1 moves
const MOVE = 1.05; // seconds one move takes
const HOLD = 2.6; // seconds the solved tower rests before the loop restarts
const FADE = 0.6; // seconds the fade to the next solve takes
const WARMUP = 7.4; // seconds into the solve when the page opens
const LIFT = 1.55; // fraction of peg height the flying disc rises above the stack
const GLOW = '#ffcf8a';
const DISC_COLORS = ['#f2b950', '#ef8f4e', '#e4654b', '#b44e68', '#6f5b9e', '#4f7ea8', '#5aa88a'];
const BOARD = '#1b2036';
const RAIL = '#8b93b8';
const PLINTH = '#2a3050';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const moveEl = document.querySelector('[data-move]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Record the recursive move order together with the departure height of each disc.
const moves = [];
{
  const stacks = [[], [], []];
  for (let d = DISCS - 1; d >= 0; d--) stacks[0].push(d);
  const rec = (k, from, to, via) => {
    if (k === 0) return;
    rec(k - 1, from, via, to);
    moves.push({ from, to, disc: k - 1, height: stacks[from].length - 1 });
    stacks[to].push(stacks[from].pop());
    rec(k - 1, via, to, from);
  };
  rec(DISCS, 0, 2, 1);
}
const MOVES_TIME = moves.length * MOVE;
const LOOP = MOVES_TIME + HOLD + FADE;

const stacks = [[], [], []];
for (let d = DISCS - 1; d >= 0; d--) stacks[0].push(d);
let applied = 0;
let lastLabel = '';

const stage = { x: 0, y: 0, w: 0, h: 0 };
let width = 1;
let height = 1;
let unit = 1;
let discH = 1;
let baseW = 1;
let stepW = 1;
let pegH = 1;

// Pre-rendered glow sprite: a radial gradient blit instead of per-frame shadowBlur.
const glowSprite = document.createElement('canvas');
glowSprite.width = 160;
glowSprite.height = 80;
{
  const g = glowSprite.getContext('2d');
  const grad = g.createRadialGradient(80, 40, 4, 80, 40, 78);
  grad.addColorStop(0, 'rgba(255, 207, 138, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 180, 100, 0.28)');
  grad.addColorStop(1, 'rgba(255, 180, 100, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 160, 80);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));
  stage.x = Math.round(width * 0.1);
  stage.w = Math.round(width * 0.8);
  stage.h = Math.round(height * 0.5);
  stage.y = height - stage.h - Math.round(height * 0.1);
  discH = Math.max(14, Math.min(30 * unit, stage.h / (DISCS + 3.4)));
  baseW = Math.min(stage.w * 0.14, 190 * unit);
  stepW = (baseW - 42 * unit) / (DISCS - 1);
  pegH = discH * (DISCS + 2.1);
}

const smooth = (t) => t * t * (3 - 2 * t);
const ease = (t) => 1 - Math.pow(1 - t, 2);

function discCenterY(level) {
  return stage.y + stage.h - 18 * unit - (level + 0.5) * discH;
}
function pegX(index) {
  return stage.x + stage.w * (0.5 + (index - 1) * 0.34);
}
function discWidth(size) {
  return baseW - (DISCS - 1 - size) * stepW;
}

function drawDisc(x, y, size, alpha) {
  const w = discWidth(size);
  const h = discH;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h * 0.42);
  ctx.fillStyle = DISC_COLORS[size % DISC_COLORS.length];
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 12, 22, 0.28)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y + h * 0.16, w, h * 0.34, h * 0.2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function draw(nowMs) {
  const tt = (nowMs / 1000 + WARMUP) % LOOP;
  const solved = tt >= MOVES_TIME;
  const idx = solved ? moves.length : Math.floor(tt / MOVE);
  const phase = solved ? 1 : (tt - idx * MOVE) / MOVE;

  // Advance the stack contents lazily; rebuild if the loop wrapped backwards.
  if (idx < applied) {
    for (const s of stacks) s.length = 0;
    for (let d = DISCS - 1; d >= 0; d--) stacks[0].push(d);
    applied = 0;
  }
  while (applied < idx) {
    const m = moves[applied];
    stacks[m.to].push(stacks[m.from].pop());
    applied++;
  }

  const label = solved ? 'solved \u00b7 31 / 31' : `${idx + 1} / ${moves.length}`;
  if (label !== lastLabel) {
    lastLabel = label;
    moveEl.textContent = solved ? '31 / 31' : `${String(idx + 1).padStart(2, '0')} / ${moves.length}`;
  }

  let alpha = 1;
  if (solved) alpha = Math.max(0.08, 1 - Math.max(0, tt - MOVES_TIME - HOLD) / FADE);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#141828';
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = alpha;

  // Plinth and pegs.
  ctx.fillStyle = PLINTH;
  ctx.beginPath();
  ctx.roundRect(stage.x + stage.w * 0.06, stage.y + stage.h - 18 * unit, stage.w * 0.88, 18 * unit, 6 * unit);
  ctx.fill();
  ctx.strokeStyle = RAIL;
  ctx.lineWidth = 3 * unit;
  ctx.lineCap = 'round';
  for (let p = 0; p < 3; p++) {
    const x = pegX(p);
    ctx.beginPath();
    ctx.moveTo(x, stage.y + stage.h - 16 * unit);
    ctx.lineTo(x, stage.y + stage.h - 16 * unit - pegH);
    ctx.stroke();
    ctx.fillStyle = RAIL;
    ctx.beginPath();
    ctx.arc(x, stage.y + stage.h - 16 * unit - pegH, 4 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  // Peg captions.
  ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
  ctx.fillStyle = '#6f7694';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const names = ['A \u00b7 source', 'B \u00b7 spare', 'C \u00b7 target'];
  for (let p = 0; p < 3; p++) ctx.fillText(names[p], pegX(p), stage.y + stage.h + 26 * unit);

  // Find each disc's resting place from the stacks.
  const place = new Array(DISCS);
  for (let p = 0; p < 3; p++) {
    for (let l = 0; l < stacks[p].length; l++) place[stacks[p][l]] = { peg: p, level: l };
  }
  const flying = solved ? -1 : moves[idx].disc;

  // The flying disc's path: lift, traverse, drop.
  let flyX = 0;
  let flyY = 0;
  let flyFrom = null;
  let flyTo = null;
  if (flying >= 0) {
    const m = moves[idx];
    const fromX = pegX(m.from);
    const toX = pegX(m.to);
    const fromY = discCenterY(m.height);
    const toY = discCenterY(stacks[m.to].length - 1);
    const clearY = stage.y + stage.h - 16 * unit - pegH - discH * LIFT;
    if (phase < 0.32) {
      const u = smooth(phase / 0.32);
      flyX = fromX;
      flyY = fromY + (clearY - fromY) * u;
    } else if (phase < 0.62) {
      const u = smooth((phase - 0.32) / 0.3);
      flyX = fromX + (toX - fromX) * u;
      flyY = clearY;
    } else {
      const u = smooth((phase - 0.62) / 0.38);
      flyX = toX;
      flyY = clearY + (toY - clearY) * ease(u);
    }
  }

  // Glow under the flying disc.
  if (flying >= 0) {
    const pulse = Math.sin(Math.PI * phase);
    ctx.globalAlpha = alpha * 0.9 * pulse;
    const gw = discWidth(flying) + 110 * unit;
    const gh = gw * 0.5;
    ctx.drawImage(glowSprite, flyX - gw / 2, flyY - gh / 2, gw, gh);
    ctx.globalAlpha = alpha;
  }

  // Resting discs.
  ctx.textBaseline = 'alphabetic';
  for (let d = 0; d < DISCS; d++) {
    if (d === flying) continue;
    const spot = place[d];
    drawDisc(pegX(spot.peg), discCenterY(spot.level), d, alpha);
  }
  if (flying >= 0) drawDisc(flyX, flyY, flying, alpha);

  // Move caption under the flying disc's target.
  if (flying >= 0) {
    const m = moves[idx];
    ctx.fillStyle = GLOW;
    ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
    ctx.textAlign = 'center';
    const names = ['A', 'B', 'C'];
    ctx.fillText(
      `move ${idx + 1}: disc ${m.disc + 1} \u00b7 ${names[m.from]}\u2192${names[m.to]}`,
      pegX(m.to),
      stage.y + stage.h - 16 * unit - pegH - discH * LIFT - 30 * unit
    );
  }

  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}

layout();
draw(0);
const ready = ['400 16px "Inter Var"', '500 11px "Inter Var"'].map((f) => document.fonts.load(f));
Promise.all(ready).then(() => {
  layout();
  draw(0);
});
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
