/**
 * Key-cutting transition. One wall clock runs the whole pass: the machine arm comes down,
 * a probe rides the clamped original's bitting while the spinning cutter mirrors it into a
 * brass blank through a spray of filings, a wire brush deburrs the fresh key, and turning
 * the key in its escutcheon parts the page in two like a vault door over the new view.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TEETH = [12, 7, 16, 9, 18, 6, 14, 10]; // bitting depths lifted from the original, px at 720
const KEY_X = { x0: 0.665, len: 0.21 }; // keys' span, fractions of width
const ORIG_Y = 0.45; // original key centre, fraction of height
const BLANK_Y = 0.55; // blank key centre, fraction of height
const BENCH_Y = 0.72; // bench top, fraction of height
const LOWER_AT = 0.2; // seconds after the click when the arm comes down
const TRACE_AT = 0.4; // seconds when the cut begins
const TRACE_TIME = 0.95; // seconds the cutter takes to travel the key
const DEBURR_AT = 0.75; // seconds when the wire brush starts trailing the cutter
const SEAM_AT = 1.5; // seconds when the vault seam appears
const FLY_AT = 1.62; // seconds when the fresh key flies to the escutcheon
const TURN_AT = 1.86; // seconds when the key turns
const FADE_AT = 1.92; // seconds when the machine scene starts dimming
const PART_AT = 2.0; // seconds when the page parts
const LOCK_POS = { x: 0.6, y: 0.5 }; // escutcheon centre, viewport fractions
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-pass]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const cutBtn = document.querySelector('.cut-btn');
const lockBtn = document.querySelector('.lock-btn');
const leafTop = document.querySelector('.leaf-top');
const leafBot = document.querySelector('.leaf-bottom');

// The door leaves each carry their own copy of the old page, with the trigger removed so
// the gate always presses the real button.
const faceProto = viewA.cloneNode(true);
faceProto.querySelectorAll('.cut-btn').forEach((el) => el.remove());
document.querySelectorAll('.leaf-face').forEach((face) => face.appendChild(faceProto.cloneNode(true)));

let W = 1;
let H = 1;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
function size() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
size();
window.addEventListener('resize', size);

const clock = { start: -1 };
let shownB = false;
let parted = false;
let passFade = 1;
const ga = (a) => {
  ctx.globalAlpha = Math.max(0, a * passFade);
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, u) => a + (b - a) * u;
const outCubic = (u) => 1 - (1 - u) ** 3;
const inOut = (u) => (u < 0.5 ? 2 * u * u : 1 - (2 * (1 - u)) ** 2 / 2);

function geo() {
  return {
    kx0: KEY_X.x0 * W,
    klen: KEY_X.len * W,
    kx1: (KEY_X.x0 + KEY_X.len) * W,
    origY: ORIG_Y * H,
    blankY: BLANK_Y * H,
    benchY: BENCH_Y * H,
    ex: LOCK_POS.x * W,
    ey: LOCK_POS.y * H,
  };
}
const headAt = (t, g) => lerp(g.kx0, g.kx1, clamp01((t - TRACE_AT) / TRACE_TIME));
const railAt = (t, g) => lerp(g.origY - 0.26 * H, g.origY - 0.155 * H, outCubic(clamp01((t - LOWER_AT) / 0.22)));

function prof(x) {
  const g = geo();
  const s = (x - g.kx0) / g.klen;
  if (s < 0 || s >= 1) return 0;
  const slot = Math.min(TEETH.length - 1, Math.floor(s * TEETH.length));
  const local = s * TEETH.length - slot;
  const d = TEETH[slot] * (H / 720);
  return local < 0.2 ? d * (local / 0.2) : local < 0.8 ? d : d * (1 - (local - 0.8) / 0.2);
}

function drawHooks() {
  const x0 = 0.66 * W;
  ga(0.6);
  ctx.strokeStyle = '#4a525e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, 0.075 * H);
  ctx.lineTo(x0 + 0.14 * W, 0.075 * H);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const x = x0 + 0.02 * W + i * 0.045 * W;
    const y = 0.075 * H + 14 + i * 12;
    ctx.beginPath();
    ctx.moveTo(x, 0.075 * H);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + 9, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + 18);
    ctx.lineTo(x, y + 44);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + 36);
    ctx.lineTo(x + 7, y + 36);
    ctx.moveTo(x, y + 43);
    ctx.lineTo(x + 6, y + 43);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawVise(g) {
  ga(1);
  ctx.fillStyle = '#2f3641';
  ctx.fillRect(g.kx0 - 30, g.origY - 0.16 * H, 18, g.benchY - (g.origY - 0.16 * H));
  ctx.fillStyle = '#3d4653';
  ctx.fillRect(g.kx0 - 34, g.origY - 19, 30, 38);
  ctx.fillRect(g.kx0 - 34, g.blankY - 19, 30, 38);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(g.kx0 - 34, g.origY - 19, 30, 3);
  ctx.fillRect(g.kx0 - 34, g.blankY - 19, 30, 3);
}

function drawKeys(t, g, headX) {
  // the clamped original, notched on its top edge
  ga(1);
  ctx.beginPath();
  ctx.moveTo(g.kx0, g.origY - 13 + prof(g.kx0));
  for (let x = g.kx0; x <= g.kx1; x += 4) ctx.lineTo(x, g.origY - 13 + prof(x));
  ctx.lineTo(g.kx1, g.origY + 13);
  ctx.lineTo(g.kx0, g.origY + 13);
  ctx.closePath();
  ctx.fillStyle = '#78808c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 36, 44, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(g.kx1 - 2, g.origY - 15, 24, 30, 7);
  ctx.fillStyle = '#5f6773';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(g.kx1 + 10, g.origY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#e9e6de';
  ctx.fill();

  // the blank, cut behind the travelling cutter, polished behind the passing brush
  const polish = clamp01((t - DEBURR_AT) / (TRACE_AT + TRACE_TIME - DEBURR_AT));
  const rr = Math.round(lerp(201, 236, polish));
  const gg = Math.round(lerp(151, 198, polish));
  const bb = Math.round(lerp(52, 104, polish));
  ctx.beginPath();
  ctx.moveTo(g.kx0, g.blankY - 13);
  for (let x = g.kx0; x <= g.kx1; x += 4) ctx.lineTo(x, g.blankY - 13 + (x <= headX ? prof(x) * 0.9 : 0));
  ctx.lineTo(g.kx1, g.blankY + 13);
  ctx.lineTo(g.kx0, g.blankY + 13);
  ctx.closePath();
  ctx.fillStyle = `rgb(${rr}, ${gg}, ${bb})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 62, 12, 0.65)';
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(g.kx1 - 2, g.blankY - 15, 24, 30, 7);
  ctx.fillStyle = `rgb(${Math.max(0, rr - 24)}, ${Math.max(0, gg - 30)}, ${Math.max(0, bb - 18)})`;
  ctx.fill();
}

function drawMachine(t, g, headX, railY) {
  const postX = 0.905 * W;
  ga(1);
  ctx.fillStyle = '#39414d';
  ctx.fillRect(postX - 13, 0.14 * H, 26, g.benchY - 0.14 * H);
  ctx.fillStyle = '#454e5a';
  ctx.fillRect(g.kx0 - 60, railY - 7, postX - (g.kx0 - 60), 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(g.kx0 - 60, railY - 7, postX - (g.kx0 - 60), 2.5);
  ctx.beginPath();
  ctx.roundRect(headX - 24, railY - 16, 48, 32, 6);
  ctx.fillStyle = '#2e3540';
  ctx.fill();
  const off = prof(headX) * 0.9;
  ctx.fillStyle = '#39414d';
  ctx.fillRect(headX - 7, railY + 14, 14, Math.max(0, g.origY - 20 - (railY + 14)));
  ctx.fillRect(headX - 4, g.origY - 44 + off, 8, 26);
  ctx.beginPath();
  ctx.arc(headX, g.origY - 13 + off, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#232a33';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX, g.origY - 13 + off, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#9aa3ae';
  ctx.fill();
  const cutY = g.blankY - 13 + off - 13;
  ctx.beginPath();
  ctx.arc(headX, cutY, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#d3dae2';
  ctx.fill();
  ctx.strokeStyle = '#5a636e';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const spin = t * 38;
  ctx.strokeStyle = '#8b95a1';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(headX + Math.cos(a) * 4, cutY + Math.sin(a) * 4);
    ctx.lineTo(headX + Math.cos(a) * 13, cutY + Math.sin(a) * 13);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(headX, cutY, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#39414d';
  ctx.fill();
}

const FILING_COUNT = 140;
const FILING_LIFE = 0.8; // seconds a filing stays in the air
const FILINGS = Array.from({ length: FILING_COUNT }, (_, i) => ({
  at: TRACE_AT + 0.05 + (i / (FILING_COUNT - 1)) * (TRACE_TIME - 0.05), // emitted along the whole cut
  s1: ((i * 53) % 23) / 23,
  s2: ((i * 29) % 19) / 19,
  curl: i % 3 === 0, // every third one curls instead of streaking
}));

function drawFilings(t, g) {
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (const f of FILINGS) {
    const dt = t - f.at;
    if (dt <= 0 || dt >= FILING_LIFE) continue;
    const x0 = g.kx0 + clamp01((f.at - TRACE_AT) / TRACE_TIME) * g.klen;
    const dir = f.s1 > 0.3 ? 1 : -0.5;
    const vx = (80 + f.s2 * 170) * dir;
    const vy = -(190 + f.s1 * 290) + 680 * dt;
    const x = x0 + 6 + vx * dt;
    const y = g.blankY - 16 - (190 + f.s1 * 290) * dt + 340 * dt * dt;
    if (y > g.benchY) continue;
    const hold = FILING_LIFE * 0.55; // burn bright for most of the flight, then fade fast
    ga(dt < hold ? 1 : 1 - ((dt - hold) / (FILING_LIFE - hold)) ** 1.2);
    ctx.strokeStyle = f.s1 > 0.5 ? '#c8922a' : '#a06d0e';
    ctx.beginPath();
    if (f.curl) {
      const a0 = f.s2 * 6.3;
      ctx.arc(x, y, 3.2 + f.s2 * 3.2, a0, a0 + 4.6);
    } else {
      const m = Math.hypot(vx, vy) || 1;
      const len = 7 + f.s2 * 7;
      ctx.moveTo(x, y);
      ctx.lineTo(x - (vx / m) * len, y - (vy / m) * len);
    }
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.globalAlpha = 1;
}

function drawBrush(t, g) {
  // the wire brush trails the cutter, sweeping the filings off the fresh-cut edge
  const u = clamp01((t - DEBURR_AT) / (TRACE_AT + TRACE_TIME - DEBURR_AT));
  if (u <= 0) return;
  const fade = u < 0.9 ? 1 : 1 - (u - 0.9) / 0.1;
  if (fade <= 0) return;
  const x = lerp(g.kx0, g.kx1, u);
  const y = g.blankY - 13 + prof(x) * 0.9 + 2;
  ga(fade);
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#6a7078';
  ctx.fill();
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const a = t * 46 + (i * Math.PI * 2) / 9;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
    ctx.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSeam(t, g) {
  const a = clamp01((t - SEAM_AT) / 0.12);
  if (a <= 0) return;
  ga(a * 0.9);
  ctx.fillStyle = '#0f1319';
  ctx.fillRect(0.52 * W, g.ey - 0.025 * H, W - 0.52 * W, 0.05 * H);
  ga(a * 0.7);
  ctx.fillStyle = '#b98c3c';
  ctx.fillRect(0.52 * W, g.ey - 0.025 * H, W - 0.52 * W, 2);
  ctx.fillRect(0.52 * W, g.ey + 0.025 * H - 2, W - 0.52 * W, 2);
}

function drawLockAndKey(t, g) {
  const a = clamp01((t - SEAM_AT) / 0.12);
  if (a <= 0) return;
  const ang = -(Math.PI / 2) * inOut(clamp01((t - TURN_AT) / 0.14));
  ga(a);
  const r = 0.052 * H;
  const brass = ctx.createRadialGradient(g.ex - r * 0.3, g.ey - r * 0.3, r * 0.15, g.ex, g.ey, r);
  brass.addColorStop(0, '#e3b964');
  brass.addColorStop(1, '#8a6420');
  ctx.beginPath();
  ctx.arc(g.ex, g.ey, r, 0, Math.PI * 2);
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.strokeStyle = '#6e4e16';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#6e4e16';
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(g.ex + sx * r * 0.72, g.ey + sy * r * 0.72, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.save();
  ctx.translate(g.ex, g.ey);
  ctx.rotate(ang);
  ctx.fillStyle = '#171208';
  ctx.beginPath();
  ctx.roundRect(-6, -0.026 * H, 12, 0.052 * H, 6);
  ctx.fill();
  const fly = clamp01((t - FLY_AT) / 0.16);
  const kx = fly <= 0 ? 0.78 * W - g.ex : lerp(0.78 * W - g.ex, 0, outCubic(fly));
  const ky = fly <= 0 ? g.blankY - g.ey : lerp(g.blankY - g.ey, 0, outCubic(fly)) - Math.sin(Math.PI * fly) * 0.05 * H;
  ctx.translate(kx, ky);
  ctx.fillStyle = '#ecc668';
  ctx.strokeStyle = '#a5762a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-52, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-52, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#171208';
  ctx.fill();
  ctx.fillStyle = '#ecc668';
  ctx.beginPath();
  ctx.roundRect(-40, -4.5, 54, 9, 4);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(-4 + i * 10, 4.5, 7, [5, 8, 4, 7][i]);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function frame(now) {
  const t = clock.start < 0 ? -1 : (now - clock.start) / 1000;
  ctx.clearRect(0, 0, W, H);
  passFade = t < FADE_AT ? 1 : Math.max(0, 1 - clamp01((t - FADE_AT) / 0.1));
  if (passFade > 0) {
    const g = geo();
    const headX = headAt(t, g);
    const railY = railAt(t, g);
    drawHooks();
    drawVise(g);
    drawKeys(t, g, headX);
    drawMachine(t, g, headX, railY);
    drawFilings(t, g);
    drawBrush(t, g);
    drawSeam(t, g);
    drawLockAndKey(t, g);
  }
  if (t >= PART_AT - 0.1 && !shownB) {
    viewB.style.visibility = 'visible';
    shownB = true;
  }
  const dp = clamp01((t - PART_AT) / 0.16);
  if (dp > 0 && !parted) {
    parted = true;
    viewA.style.visibility = 'hidden';
    leafTop.style.visibility = 'visible';
    leafBot.style.visibility = 'visible';
  }
  if (parted) {
    const e = dp * dp;
    leafTop.style.transform = `translate3d(0, ${(-118 * e).toFixed(2)}%, 0) rotate(${(-2.5 * e).toFixed(2)}deg)`;
    leafBot.style.transform = `translate3d(0, ${(118 * e).toFixed(2)}%, 0) rotate(${(2.5 * e).toFixed(2)}deg)`;
    if (dp >= 1) {
      leafTop.style.visibility = 'hidden';
      leafBot.style.visibility = 'hidden';
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

cutBtn.addEventListener('click', () => {
  if (clock.start >= 0) return;
  clock.start = performance.now();
});
lockBtn.addEventListener('click', () => {
  clock.start = -1;
  shownB = false;
  parted = false;
  viewA.style.visibility = 'visible';
  leafTop.style.visibility = 'hidden';
  leafBot.style.visibility = 'hidden';
  leafTop.style.transform = 'none';
  leafBot.style.transform = 'none';
  viewB.style.visibility = 'hidden';
});
