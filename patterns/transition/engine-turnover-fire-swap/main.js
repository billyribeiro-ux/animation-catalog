/**
 * Engine-turnover page swap. A cutaway inline-three is drawn on a 2D canvas: pistons,
 * con-rods, crank webs, flywheel and a live tach. On the click the starter pinion engages
 * and the crank chugs over, the revs build through the middle of the pass, the flywheel
 * catches with a backfire flash from the exhaust, the tach sweeps into the red and the
 * engine panel drives off left while the new page arrives underneath. A back button rolls
 * the whole sequence in reverse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_RPM = 9; // crank speed before the starter engages
const CATCH_RPM = 780; // revs once the flywheel catches
const REDLINE = 7.2; // where the tach sweep ends, in thousands
const CATCH_AT = 1.05; // timeline position of the backfire
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-engine]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const shade = document.querySelector('[data-shade]');
const bench = document.querySelector('[data-bench]');
const flash = document.querySelector('[data-flash]');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const tachNum = document.querySelector('[data-tach-num]');
const tachBar = document.querySelector('[data-tach-bar]');
const goBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');
const bCopy = viewB.querySelectorAll('[data-rise]');

const state = { theta: 0.6, rpm: IDLE_RPM, starter: 0, burst: 0, tach: 0 };

let W = 1;
let H = 1;
let vignette = null;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, wrap.clientWidth);
  H = Math.max(1, wrap.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  vignette = ctx.createRadialGradient(W * 0.45, H * 0.34, 80, W * 0.5, H * 0.52, H * 0.9);
  vignette.addColorStop(0, 'rgba(74, 62, 46, 0.42)');
  vignette.addColorStop(1, 'rgba(6, 4, 3, 0.05)');
}
layout();
window.addEventListener('resize', layout);

const line = (x1, y1, x2, y2) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};
const dot = (x, y, r, fill) => {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

function drawTach() {
  const gx = W - 118;
  const gy = H - 112;
  const gr = 78;
  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  dot(gx, gy, gr, '#100e0b');
  ctx.strokeStyle = '#57503f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#b3402a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(gx, gy, gr - 14, a0 + (6 / 8) * (a1 - a0), a1);
  ctx.stroke();
  ctx.strokeStyle = '#9a8f7c';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#9a8f7c';
  ctx.font = '11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let k = 0; k <= 8; k++) {
    const a = a0 + (k / 8) * (a1 - a0);
    const c = Math.cos(a);
    const s = Math.sin(a);
    line(gx + c * (gr - 24), gy + s * (gr - 24), gx + c * (gr - 8), gy + s * (gr - 8));
    ctx.fillText(String(k), gx + Math.cos(a) * (gr - 36), gy + Math.sin(a) * (gr - 36));
  }
  const na = a0 + (Math.min(8, Math.max(0, state.tach)) / 8) * (a1 - a0);
  ctx.strokeStyle = '#e8dcc8';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  line(gx - Math.cos(na) * 14, gy - Math.sin(na) * 14, gx + Math.cos(na) * (gr - 20), gy + Math.sin(na) * (gr - 20));
  dot(gx, gy, 8, '#57503f');
  ctx.font = '10px ui-monospace, Menlo, monospace';
  ctx.fillText('RPM x1000', gx, gy + 32);
}

function draw() {
  const crankY = H * 0.64;
  const cx = W * 0.4;
  const gap = Math.min(148, W / 5.2);
  const r = Math.min(44, H * 0.065);
  const L = r * 3.3;
  const bore = Math.min(94, gap * 0.64);
  const deckTop = crankY - L - r - 46;
  const deckBottom = crankY - L + r + 36;
  const fx = cx + gap * 2.05;
  const R = Math.min(126, H * 0.21);

  ctx.fillStyle = '#171411';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  const amp = state.starter > 0.05 ? 4 : Math.min(6, state.rpm / 110);
  ctx.save();
  ctx.translate((Math.random() - 0.5) * 2 * amp, (Math.random() - 0.5) * 2 * amp);

  ctx.strokeStyle = '#3a332c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  line(cx - gap, crankY, fx, crankY);

  ctx.fillStyle = '#211d18';
  ctx.beginPath();
  ctx.roundRect(cx - gap * 1.35, crankY - 52, fx - cx + gap * 1.5, 118, 18);
  ctx.fill();
  ctx.strokeStyle = '#39322a';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.translate(fx, crankY);
  ctx.rotate(state.theta);
  dot(0, 0, R, '#26221d');
  ctx.strokeStyle = '#6a625a';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(0, 0, R - 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#8a7f72';
  ctx.lineWidth = 4;
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    line(Math.cos(a) * (R + 1), Math.sin(a) * (R + 1), Math.cos(a) * (R + 9), Math.sin(a) * (R + 9));
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    dot(Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58, R * 0.15, '#14110e');
  }
  ctx.restore();
  dot(fx, crankY, 12, '#57503f');

  if (state.starter > 0.01) {
    const px = fx - R - 24 - 36 * (1 - state.starter);
    ctx.save();
    ctx.translate(px, crankY - 4);
    ctx.rotate(state.theta * 4.5);
    dot(0, 0, 19, '#9a8f7c');
    ctx.strokeStyle = '#57503f';
    ctx.lineWidth = 5;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      line(Math.cos(a) * 18, Math.sin(a) * 18, Math.cos(a) * 27, Math.sin(a) * 27);
    }
    ctx.restore();
    dot(px, crankY - 4, 6, '#3a332c');
  }

  ctx.fillStyle = '#4d4436';
  ctx.fillRect(cx + gap + bore / 2 + 2, deckTop - 16, fx - R - (cx + gap + bore / 2) - 26, 13);

  if (state.burst > 0.01) {
    const bx = fx - R - 30;
    const by = deckTop - 10;
    for (let k = 0; k < 4; k++) {
      const p = Math.max(0, Math.min(1, state.burst * 1.7 - k * 0.2));
      if (p <= 0) continue;
      const alpha = (1 - p) * 0.65;
      ctx.fillStyle = k < 2 ? `rgba(255, 176, 84, ${alpha})` : `rgba(150, 132, 112, ${alpha})`;
      ctx.beginPath();
      ctx.arc(bx + p * 130, by - p * 36 - k * 9, 9 + p * 26, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.burst < 0.28) {
      const fa = (0.28 - state.burst) / 0.28;
      const fg = ctx.createRadialGradient(bx, by, 2, bx, by, 90);
      fg.addColorStop(0, `rgba(255, 236, 190, ${(0.9 * fa).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(bx, by, 90, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 3; i++) {
    const sx = cx + (i - 1) * gap;
    const th = state.theta + (i * Math.PI * 2) / 3;
    const off = r * Math.cos(th);
    const py = crankY + r * Math.sin(th);
    const qy = py - Math.sqrt(L * L - off * off);
    ctx.fillStyle = 'rgba(10, 8, 6, 0.5)';
    ctx.fillRect(sx - bore / 2 + 6, deckTop, bore - 12, deckBottom - deckTop);
    ctx.strokeStyle = '#57503f';
    ctx.lineWidth = 5;
    line(sx - bore / 2, deckTop - 4, sx - bore / 2, deckBottom);
    line(sx + bore / 2, deckTop - 4, sx + bore / 2, deckBottom);
    ctx.fillStyle = '#3a332a';
    ctx.fillRect(sx - bore / 2 - 8, deckTop - 20, bore + 16, 20);
    ctx.fillStyle = '#8a7f72';
    ctx.fillRect(sx - 3, deckTop - 36, 6, 16);
    ctx.fillStyle = '#d8d2c4';
    ctx.fillRect(sx - bore / 2 + 8, qy - 30, bore - 16, 60);
    ctx.fillStyle = '#9a8f7c';
    for (let k = 0; k < 3; k++) ctx.fillRect(sx - bore / 2 + 8, qy - 21 + k * 7, bore - 16, 2);
    ctx.strokeStyle = '#9a8f7c';
    ctx.lineWidth = 9;
    line(sx + off, py, sx, qy);
    const a = Math.atan2(py - crankY, off);
    ctx.strokeStyle = '#4d4436';
    ctx.lineWidth = 13;
    line(sx, crankY, sx + off, py);
    ctx.fillStyle = '#4d4436';
    ctx.beginPath();
    ctx.moveTo(sx, crankY);
    ctx.arc(sx, crankY, 40, a + Math.PI - 0.8, a + Math.PI + 0.8);
    ctx.closePath();
    ctx.fill();
    dot(sx + off, py, 10, '#57503f');
    dot(sx, qy, 5, '#6a6156');
  }

  ctx.restore();
  drawTach();
}

function drawTachDom() {
  tachNum.textContent = String(Math.round(Math.max(0, state.tach) * 1000)).padStart(4, '0');
  gsap.set(tachBar, { scaleX: Math.max(0, Math.min(1, state.tach / 8)) });
}
drawTachDom();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.theta += ((state.rpm * Math.PI * 2) / 60) * dt;
  state.theta %= Math.PI * 2;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

let tl = null;
let busy = false;

function openPass() {
  if (busy) return;
  busy = true;

  state.burst = 0;
  state.tach = 0;
  state.starter = 0;
  drawTachDom();
  gsap.set(flash, { opacity: 0 });
  gsap.set(wrap, { xPercent: 0, autoAlpha: 1 });
  gsap.set(bCopy, { autoAlpha: 0, y: 22 });

  tl = gsap.timeline();
  tl.eventCallback('onReverseComplete', () => {
    busy = false;
    tl = null;
  });
  tl.to(shade, { opacity: 0.06, duration: 0.24, ease: 'power1.out' }, 0)
    .to(bench, { opacity: 1, duration: 0.34, ease: 'power1.out' }, 0.04)
    .to(state, { starter: 1, duration: 0.12, ease: 'power2.out' }, 0)
    .to(state, { rpm: 150, duration: 0.3, ease: 'sine.inOut' }, 0.02)
    .to(state, { starter: 0, duration: 0.1, ease: 'power1.in' }, 0.32)
    .to(state, { rpm: 540, duration: 0.7, ease: 'power2.in' }, 0.34)
    .to(state, { rpm: CATCH_RPM, duration: 0.16, ease: 'power3.out' }, 1.02)
    .to(state, { burst: 1, duration: 0.55, ease: 'power2.out' }, CATCH_AT)
    .to(flash, { opacity: 0.95, duration: 0.06, ease: 'power1.in' }, CATCH_AT)
    .to(flash, { opacity: 0, duration: 0.35, ease: 'power2.out' }, CATCH_AT + 0.3)
    .to(state, { tach: REDLINE, duration: 0.55, ease: 'power3.in', onUpdate: drawTachDom }, CATCH_AT + 0.05)
    .set(viewA, { autoAlpha: 0 }, 1.3)
    .set(viewB, { autoAlpha: 1 }, 1.3)
    .to(wrap, { xPercent: -46, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, 1.3)
    .to(bCopy, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.07, ease: 'power2.out' }, 1.55);
}

goBtn.addEventListener('click', openPass);
backBtn.addEventListener('click', () => {
  if (tl && !tl.isActive()) tl.reverse();
});
