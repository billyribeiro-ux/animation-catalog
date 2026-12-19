/**
 * Hawk-eye line call overturn transition.
 *
 * A click on "Review the mark" drops the ball onto the baseline: it lands kicking chalk
 * dust, the bounce mark blooms on the line, then a projected tracking replay slides in,
 * traces the flight, stamps OUT and the page settles on the overturned call. The whole
 * pass is a pure function of the time since the click, so it can be replayed or reset.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_MS = 0.55;     // seconds the ball takes to fall to the baseline
const BOUNCE_T = 0.42;    // seconds the bounce after landing takes
const BLOOM_MS = 1.0;     // seconds the chalk mark takes to bloom from the impact
const DUST_T = 1.15;      // seconds the chalk dust hangs in the air
const PANEL_AT = 1.25;    // seconds after the click when the replay projects
const PANEL_MS = 0.35;    // seconds the projection takes to arrive
const TRAJECTORY_AT = 1.35; // seconds when the tracked flight starts drawing
const TRAJECTORY_MS = 0.35; // seconds the tracked flight takes
const STAMP_AT = 1.68;    // seconds after the click when the OUT stamp lands
const STAMP_MS = 0.14;    // seconds the stamp takes to slam down
const COPY_AT = 1.55;     // seconds after the click when the page copy turns
const COPY_MS = 0.35;     // seconds the copy turn takes (old copy holds under the new)
const OUT_MM = 4;         // millimetres the mark sits past the paint
const IMPACT = DROP_MS;
const PASS_END = COPY_AT + COPY_MS; // the overturn is fully settled here
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const copyA = document.querySelector('[data-copy-a]');
const copyB = document.querySelector('[data-copy-b]');
const chipEl = document.querySelector('[data-chip]');
const CHIP_PRE = 'SET 2 \u00b7 5\u20134 \u00b7 CALL: IN \u00b7 CHALLENGED';
const CHIP_POST = 'SET 2 \u00b7 5\u20134 \u00b7 CALL OVERTURNED \u00b7 OUT';

let W = 2;
let H = 2;
let U = 1;
let baseY = 0;
let chipState = '';
let copyPointerOn = null;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.55, Math.min(W / 1280, H / 720));
  baseY = 470 * U;
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const hash = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43754.5453;
  return x - Math.floor(x);
};

function ballAt(t) {
  if (t < 0) return null;
  if (t < DROP_MS) {
    const k = t / DROP_MS;
    const e = k * k;
    return {
      x: 660 * U + 40 * U * e,
      y: -60 * U + (baseY - 13 * U + 60 * U) * e,
      falling: true,
    };
  }
  const tb = t - DROP_MS;
  if (tb < BOUNCE_T) {
    const k = tb / BOUNCE_T;
    return {
      x: 700 * U + 44 * U * k,
      y: baseY - 13 * U - Math.sin(Math.PI * k) * 80 * U + 10 * U * k,
    };
  }
  return { x: 744 * U, y: baseY - 3 * U };
}

function drawCourt() {
  const u = U;
  const sw = 88 * u;
  for (let x = 0, i = 0; x < W; x += sw, i++) {
    ctx.fillStyle = i % 2 ? '#3b9050' : '#2f7d40';
    ctx.fillRect(x, 0, sw + 1, H);
  }
  const vg = ctx.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(8, 30, 14, 0.25)');
  vg.addColorStop(0.5, 'rgba(8, 30, 14, 0)');
  vg.addColorStop(1, 'rgba(8, 30, 14, 0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10, 26, 12, 0.14)';
  ctx.fillRect(0, baseY + 6 * u, W, H);

  ctx.strokeStyle = 'rgba(248, 246, 238, 0.95)';
  ctx.lineWidth = 11 * u;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  ctx.lineTo(W, baseY);
  ctx.stroke();
  ctx.lineWidth = 9 * u;
  ctx.beginPath();
  ctx.moveTo(150 * u, baseY);
  ctx.lineTo(150 * u, H);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1120 * u, baseY);
  ctx.lineTo(1120 * u, H);
  ctx.stroke();
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(640 * u, baseY);
  ctx.lineTo(640 * u, baseY + 30 * u);
  ctx.stroke();
}

function drawMark(t) {
  if (t < IMPACT) return;
  const g = easeOut(clamp01((t - IMPACT) / BLOOM_MS));
  if (g <= 0) return;
  const u = U;
  const cx = 704 * u;
  const cy = baseY + 9 * u;
  const rx = 34 * u * g;
  const ry = 14 * u * g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.12, ry * 1.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 32, 16, 0.22)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240, 234, 216, 0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.9, cy - 2 * u, rx * 0.55, ry * 0.4, 0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240, 234, 216, 0.5)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx - 2 * u, cy, rx * 0.35, ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(190, 182, 158, 0.8)';
  ctx.fill();
}

function drawDust(t) {
  const u = U;
  for (let i = 0; i < 14; i++) {
    const a = IMPACT + hash(i) * 0.07;
    const age = t - a;
    if (age < 0 || age > DUST_T) continue;
    const k = age / DUST_T;
    const vx = (hash(i + 40) - 0.5) * 300 * u;
    const vy = -(40 + hash(i + 80) * 190) * u;
    const x = 700 * u + vx * age;
    const y = baseY - 8 * u + vy * age + 190 * u * age * age;
    const r = (3 + 8 * (1 - Math.pow(1 - k, 2))) * u;
    ctx.globalAlpha = (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8) * 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#f6f3e8';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBall(t) {
  const b = ballAt(t);
  if (!b) return;
  const u = U;
  const shadowA = t < DROP_MS ? 0.3 * (t / DROP_MS) : 0.3;
  ctx.globalAlpha = shadowA;
  ctx.beginPath();
  ctx.ellipse(b.x, baseY + 9 * u, 16 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 26, 12, 1)';
  ctx.fill();
  ctx.globalAlpha = 1;

  if (b.falling) {
    for (let i = 1; i <= 4; i++) {
      const g = ballAt(t - i * 0.035);
      if (g && g.y > 0) {
        ctx.globalAlpha = 0.16 - i * 0.03;
        ctx.beginPath();
        ctx.arc(g.x, g.y, 12 * u, 0, Math.PI * 2);
        ctx.fillStyle = '#d9ef46';
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  let sy = 1;
  if (t >= DROP_MS && t < DROP_MS + 0.09) sy = 0.78 + 0.22 * clamp01((t - DROP_MS) / 0.09);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(1, sy);
  ctx.beginPath();
  ctx.arc(0, 0, 13 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#d9ef46';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 110, 16, 0.55)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(0, 2 * u, 9 * u, -0.6, 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-4 * u, -5 * u, 3 * u, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fill();
  ctx.restore();
}

function drawCallChip(t) {
  if (t < 0 || t > 1.65) return;
  const u = U;
  ctx.globalAlpha = t < 1.5 ? 1 : Math.max(0, 1 - (t - 1.5) / 0.15);
  ctx.setLineDash([5 * u, 6 * u]);
  ctx.strokeStyle = 'rgba(248, 246, 238, 0.9)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(792 * u, 522 * u);
  ctx.lineTo(716 * u, 488 * u);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(710 * u, 486 * u, 4 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#f8f6ee';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(792 * u, 504 * u, 150 * u, 34 * u, 8 * u);
  ctx.fillStyle = 'rgba(250, 248, 240, 0.96)';
  ctx.fill();
  ctx.fillStyle = '#1d4d2b';
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.font = `700 ${13 * u}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('LINE CALL \u2014 IN', 868 * u, 526 * u);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function drawPanel(t) {
  const p = clamp01((t - PANEL_AT) / PANEL_MS);
  if (p <= 0) return;
  const e = easeOut(p);
  const u = U;
  const px = 700 * u;
  const py = 96 * u;
  const pw = 520 * u;
  const ph = 340 * u;
  const cx = px + pw / 2;
  const cy = py + ph / 2;

  ctx.save();
  ctx.globalAlpha = e;
  ctx.translate(cx, cy);
  ctx.scale(0.72 + 0.28 * e, 0.72 + 0.28 * e);
  ctx.translate(-cx, -cy);

  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 14 * u);
  ctx.fillStyle = 'rgba(10, 18, 26, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();

  ctx.letterSpacing = `${2.5 * u}px`;
  ctx.font = `600 ${14 * u}px Inter, sans-serif`;
  ctx.fillStyle = '#dfe8ee';
  ctx.fillText('TRACKING REPLAY', px + 28 * u, py + 40 * u);
  ctx.letterSpacing = '0px';

  const mx = px + 40 * u;
  const my = py + 62 * u;
  const mw = pw - 80 * u;
  const mh = ph - 108 * u;
  ctx.fillStyle = '#2e6f3c';
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 6 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 246, 238, 0.9)';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(mx, my + mh * 0.74);
  ctx.lineTo(mx + mw, my + mh * 0.74);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx, my + mh * 0.28);
  ctx.lineTo(mx + mw, my + mh * 0.28);
  ctx.stroke();
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(mx + mw / 2, my + mh * 0.28);
  ctx.lineTo(mx + mw / 2, my + mh * 0.74);
  ctx.stroke();

  const lx = mx + mw * 0.64;
  const ly = my + mh * 0.74 + 10 * u;
  ctx.beginPath();
  ctx.ellipse(lx, ly + 9 * u, 15 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fill();

  const tp = clamp01((t - TRAJECTORY_AT) / TRAJECTORY_MS);
  const N = 11;
  const x0 = mx + mw * 0.08;
  const y0 = my + 4 * u;
  const xc = mx + mw * 0.55;
  const yc = my - 26 * u;
  for (let i = 0; i < N; i++) {
    const kk = i / (N - 1);
    if (kk > tp) break;
    const om = 1 - kk;
    const qx = om * om * x0 + 2 * om * kk * xc + kk * kk * lx;
    const qy = om * om * y0 + 2 * om * kk * yc + kk * kk * ly;
    ctx.globalAlpha = e * (0.3 + 0.7 * kk);
    ctx.beginPath();
    ctx.arc(qx, qy, (2.5 + 2.5 * kk) * u, 0, Math.PI * 2);
    ctx.fillStyle = '#d9ef46';
    ctx.fill();
  }
  ctx.globalAlpha = e;

  ctx.beginPath();
  ctx.arc(lx, ly, 6 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#d9ef46';
  ctx.fill();
  ctx.strokeStyle = '#e2483d';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(lx - 9 * u, ly - 9 * u);
  ctx.lineTo(lx + 9 * u, ly + 9 * u);
  ctx.moveTo(lx + 9 * u, ly - 9 * u);
  ctx.lineTo(lx - 9 * u, ly + 9 * u);
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(lx - 88 * u, ly + 16 * u, 176 * u, 26 * u, 6 * u);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fill();
  ctx.fillStyle = '#ffb3a8';
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.font = `700 ${12.5 * u}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`OUT BY ${OUT_MM} MM`, lx, ly + 34 * u);
  ctx.letterSpacing = '0px';

  ctx.textAlign = 'left';
  ctx.font = `600 ${12.5 * u}px Inter, sans-serif`;
  ctx.fillStyle = 'rgba(223, 232, 238, 0.7)';
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.fillText('SIM 240 FPS \u00b7 MARK RESOLUTION 2 MM', px + 28 * u, py + ph - 22 * u);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function drawStamp(t) {
  const k = clamp01((t - STAMP_AT) / STAMP_MS);
  if (k <= 0) return;
  const e = easeOut(k);
  const u = U;
  const sc = 1.55 - 0.55 * e;
  ctx.save();
  ctx.translate(300 * u, 590 * u);
  ctx.rotate(-0.1);
  ctx.scale(sc, sc);
  ctx.globalAlpha = e;
  ctx.strokeStyle = '#e2483d';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.roundRect(-140 * u, -56 * u, 280 * u, 112 * u, 12 * u);
  ctx.stroke();
  ctx.fillStyle = '#e2483d';
  ctx.letterSpacing = `${8 * u}px`;
  ctx.font = `900 ${62 * u}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('OUT', 4 * u, -2 * u);
  ctx.letterSpacing = `${3 * u}px`;
  ctx.font = `700 ${15 * u}px Inter, sans-serif`;
  ctx.fillText('CALL OVERTURNED', 1.5 * u, 32 * u);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
  ctx.restore();
}

function syncDom(t) {
  const m = clamp01((t - COPY_AT) / COPY_MS);
  copyA.style.opacity = String(1 - clamp01(m / 0.62));
  copyB.style.opacity = String(clamp01((m - 0.38) / 0.62));
  // The stacked incoming copy must never sit hit-testable over the review button.
  const on = m > 0.5;
  if (on !== copyPointerOn) {
    copyPointerOn = on;
    copyB.style.pointerEvents = on ? 'auto' : 'none';
    copyA.style.pointerEvents = on ? 'none' : 'auto';
  }
  const want = t > STAMP_AT + STAMP_MS ? 'post' : 'pre';
  if (want !== chipState) {
    chipState = want;
    chipEl.textContent = want === 'pre' ? CHIP_PRE : CHIP_POST;
  }
}

function render(now) {
  const t = clickAt === null ? -1 : (now - clickAt) / 1000;
  drawCourt();
  const pv = clamp01((t - PANEL_AT) / PANEL_MS);
  if (pv > 0) {
    ctx.fillStyle = `rgba(6, 14, 9, ${0.34 * easeOut(pv)})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawMark(t);
  drawDust(t);
  drawBall(t);
  drawCallChip(t);
  drawPanel(t);
  drawStamp(t);
  syncDom(t);
}

let clickAt = null;
document.querySelector('[data-review]').addEventListener('click', () => {
  clickAt = performance.now();
});
document.querySelectorAll('[data-reset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    clickAt = null;
    chipState = '';
    chipEl.textContent = CHIP_PRE;
  });
});

window.addEventListener('resize', layout);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
