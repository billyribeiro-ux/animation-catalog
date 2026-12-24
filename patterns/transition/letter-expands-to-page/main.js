/**
 * Letter expands to page. The O of the nav label "Work" grows from the menu until it fills
 * the viewport — a vermilion letter whose counter closes like a camera iris over the old
 * page — and the Work index settles inside it, the label risen into its headline. The letter
 * is drawn as real ellipse geometry on a canvas (never a scaled glyph), so it stays crisp at
 * any size; the whole pass is a pure function of the time since the click.
 */

// --- Tunables --------------------------------------------------------------------------------
const GROW = [160, 1380]; // ms window in which the letter grows to the viewport
const IRIS_AT = 0.45; // share of the growth at which the counter starts closing
const COUNTER = 0.58; // counter radius as a share of the letter's outer radius
const FULL_MARGIN = 1.06; // grow this far past the farthest viewport corner
const SHEET = [1420, 1920]; // ms window in which the ivory page settles
const DOT = [1240, 1640]; // the iris point that ends the closing
const IN_HEAD = [1560, 1900];
const IN_LEDE = [1540, 1780];
const CARDS = { at: 1560, dur: 260, step: 60 };
const BACK_SHEET = [0, 430]; // replay: the page slides out
const BACK_GROW = [400, 1560]; // …the iris reopens and the letter returns to the nav
const VERMILION = '#d9411e';
const INK = '#201a12';
// ----------------------------------------------------------------------------------------------

const veil = document.querySelector('[data-veil]');
const ctx = veil.getContext('2d');
const homeView = document.querySelector('.view-home');
const workView = document.querySelector('.view-work');
const oSpan = document.querySelector('.nav-work .o');
const workHead = document.querySelector('.w-head');
const workLede = document.querySelector('.w-lede');
const backLink = document.querySelector('.back-link');
const cards = [...document.querySelectorAll('.project')];

const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const win = (t, a, b) => clamp01((t - a) / (b - a));
const easeInOut = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const easeOut = (u) => 1 - (1 - u) ** 3;
const easeIn = (u) => u ** 3;

let W = 1;
let H = 1;
let box = null; // the nav O's ellipse: {cx, cy, rx, ry, full}
const run = { mode: 'idle', at: 0 }; // idle | fwd | done | rev

// How far the letter must grow so its ellipse covers every corner of the viewport.
function fullScale(b) {
  let need = 1;
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) {
    const dx = x - b.cx;
    const dy = y - b.cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;
    const r1 = (b.rx * b.ry) / Math.hypot(b.ry * (dx / dist), b.rx * (dy / dist));
    need = Math.max(need, dist / r1);
  }
  return need * FULL_MARGIN;
}

function measure() {
  const r = oSpan.getBoundingClientRect();
  box = {
    cx: r.left + r.width / 2,
    cy: r.top + r.height / 2,
    rx: r.width / 2 + 1.5,
    ry: r.height / 2 + 1.5,
    full: 0,
  };
  box.full = fullScale(box);
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  veil.width = Math.round(W * dpr);
  veil.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (box && run.mode === 'fwd') {
    const r = oSpan.getBoundingClientRect();
    box.cx = r.left + r.width / 2;
    box.cy = r.top + r.height / 2;
    box.full = fullScale(box);
  }
}

function drawLetter(t, rt) {
  ctx.clearRect(0, 0, W, H);
  if (!box) return;
  let s;
  let holeK;
  let dot = 0;
  if (rt >= 0) {
    const u = clamp01((rt - BACK_GROW[0]) / (BACK_GROW[1] - BACK_GROW[0]));
    s = box.full + (1 - box.full) * easeInOut(u);
    holeK = clamp01(u / 0.45);
  } else {
    const u = clamp01((t - GROW[0]) / (GROW[1] - GROW[0]));
    if (u <= 0) return;
    s = 1 + (box.full - 1) * easeInOut(u);
    holeK = u <= IRIS_AT ? 1 : Math.max(0, 1 - (u - IRIS_AT) / (1 - IRIS_AT));
    if (t >= DOT[0]) {
      dot = Math.min(win(t, DOT[0], DOT[0] + 130), 1 - win(t, DOT[1] - 180, DOT[1]));
    }
  }
  const rx = box.rx * s;
  const ry = box.ry * s;
  const lw = Math.min(30, 2.2 + 0.145 * s);
  const crx = rx * COUNTER * holeK;
  const cry = ry * COUNTER * holeK;
  ctx.beginPath();
  ctx.ellipse(box.cx, box.cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.ellipse(box.cx, box.cy, crx, cry, 0, 0, Math.PI * 2, true);
  ctx.fillStyle = VERMILION;
  ctx.fill('evenodd');
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(box.cx, box.cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (holeK > 0.02) {
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath();
    ctx.ellipse(box.cx, box.cy, crx, cry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (dot > 0) {
    ctx.globalAlpha = dot;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(box.cx, box.cy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function setContentFwd(t) {
  const sp = win(t, SHEET[0], SHEET[1]);
  if (sp > 0) workView.style.visibility = 'visible';
  workView.style.transform = `translateY(${(1 - easeOut(sp)) * 103}%)`;
  const kh = win(t, IN_HEAD[0], IN_HEAD[1]);
  workHead.style.opacity = String(kh);
  workHead.style.transform = `translateY(${(1 - easeOut(kh)) * 34}px)`;
  const kl = win(t, IN_LEDE[0], IN_LEDE[1]);
  workLede.style.opacity = String(kl);
  workLede.style.transform = `translateY(${(1 - easeOut(kl)) * 24}px)`;
  backLink.style.opacity = String(kl);
  cards.forEach((card, i) => {
    const a = CARDS.at + i * CARDS.step;
    const kc = win(t, a, a + CARDS.dur);
    card.style.opacity = String(kc);
    card.style.transform = `translateY(${(1 - easeOut(kc)) * 26}px)`;
  });
}

function setContentRev(rt) {
  const sp = win(rt, BACK_SHEET[0], BACK_SHEET[1]);
  workView.style.transform = `translateY(${easeIn(sp) * 103}%)`;
  if (sp >= 1) workView.style.visibility = 'hidden';
  const out = String(1 - clamp01(rt / 220));
  [workHead, workLede, backLink, ...cards].forEach((el) => {
    el.style.opacity = out;
  });
}

function frame(now) {
  const t = run.mode === 'fwd' || run.mode === 'done' ? now - run.at : -1;
  const rt = run.mode === 'rev' ? now - run.at : -1;
  if (run.mode === 'fwd') {
    drawLetter(t, -1);
    setContentFwd(t);
    if (t >= SHEET[1] + 40) {
      run.mode = 'done';
      ctx.clearRect(0, 0, W, H);
      homeView.style.visibility = 'hidden';
    }
  } else if (run.mode === 'rev') {
    drawLetter(-1, rt);
    setContentRev(rt);
    if (rt >= BACK_GROW[1] + 60) {
      run.mode = 'idle';
      box = null;
      ctx.clearRect(0, 0, W, H);
    }
  }
  requestAnimationFrame(frame);
}

document.querySelector('.nav-work').addEventListener('click', () => {
  if (run.mode !== 'idle') return;
  if (REDUCE) {
    run.mode = 'done';
    run.at = performance.now();
    workView.style.visibility = 'visible';
    workView.style.transform = 'translateY(0)';
    setContentFwd(SHEET[1] + 100);
    homeView.style.visibility = 'hidden';
    return;
  }
  measure();
  run.mode = 'fwd';
  run.at = performance.now();
});

document.querySelector('.back-link').addEventListener('click', () => {
  if (run.mode !== 'done') return;
  if (REDUCE) {
    run.mode = 'idle';
    box = null;
    workView.style.visibility = 'hidden';
    workView.style.transform = 'translateY(103%)';
    homeView.style.visibility = 'visible';
    return;
  }
  homeView.style.visibility = 'visible';
  run.mode = 'rev';
  run.at = performance.now();
});

window.addEventListener('resize', layout);
layout();
setContentFwd(0); // park the incoming page's content at its hidden start state
requestAnimationFrame(frame);
