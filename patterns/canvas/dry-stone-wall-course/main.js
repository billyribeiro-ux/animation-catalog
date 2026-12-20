/**
 * Dry-stone wall course. A wall climbs without mortar: footing stones are laid, each course
 * keys into the last with hearting fill showing on the course top, through stones bind the
 * two faces, and cock-and-hen copes close the wall. A mason's string rises with each course.
 * Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOOT_T = 0.7;       // seconds for the footing stones
const FIRST_COURSE = 1.15; // seconds when course 1 begins (capture 1 lands on the laid footings)
const COURSE_TIME = 1.3;  // seconds per course: four placements, then hearting fill
const PLACE = 0.24;       // seconds between stone placements
const FLIGHT = 0.22;      // seconds a stone spends in the air
const COPE_PLACE = 0.24;  // seconds between cope stones
const HOLD = 4.0;         // seconds the finished wall holds before the replay
const FADE = 0.5;         // seconds of the replay fade
// ----------------------------------------------------------------------------------------------

const COPE_START = FIRST_COURSE + 5 * COURSE_TIME;
const END = COPE_START + 5 * COPE_PLACE + FLIGHT;
const LOOP = END + HOLD + FADE;

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const inset = document.querySelector('[data-inset]');
const ictx = inset.getContext('2d');
const chipStatus = document.querySelector('[data-status]');
const chipCourse = document.querySelector('[data-course]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1, H = 1, u = 1, t0 = -1, statusShown = '', courseShown = -1;
const G = {};
const TONES = ['#8f8778', '#77705f', '#a49a86', '#655f52', '#948c7a', '#b0a68f'];
const THRU = '#7c8378';
const INK = 'rgba(35, 30, 22, 0.45)';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let s = Math.imul(a ^ (a >>> 15), 1 | a);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.42, Math.min(1.15, Math.min(W / 1280, H / 720)));
  const box = copy.getBoundingClientRect();
  const narrow = W < 880;
  G.wallX0 = 30 * u;
  G.wallX1 = narrow ? W - 20 * u : Math.max(200 * u, box.left - 40 * u);
  G.groundY = H - Math.max(64, 108 * u);
  G.footH = Math.max(48, 84 * u);
  G.courseH = Math.max(42, 72 * u);
  G.stripH = Math.max(7, 13 * u);
  G.copeH = Math.max(32, 52 * u);
  G.dropH = 130 * u;

  const footTop = G.groundY - G.footH;
  G.footTop = footTop;
  const footX0 = G.wallX0 + 36 * u;
  const footX1 = G.wallX1 - 6 * u;
  G.courseTop = [];
  G.copeTop = footTop - G.stripH - 5 * (G.courseH + G.stripH) - G.copeH;

  const rng = mulberry32(20261219);
  const stones = [];
  const strips = [];
  const mkPoly = (x0, x1, y0, y1) => {
    const mx = (x0 + x1) / 2;
    const j = () => (rng() - 0.5) * 9 * u;
    return [
      [x0 + 3 * u + rng() * 4 * u, y0 + j()],
      [mx + (rng() - 0.5) * 30 * u, y0 + j() * 0.6],
      [x1 - 3 * u - rng() * 4 * u, y0 + j()],
      [x1 - 2 * u - rng() * 3 * u, y1 - j()],
      [mx + (rng() - 0.5) * 30 * u, y1 - j() * 0.6],
      [x0 + 2 * u + rng() * 3 * u, y1 - j()],
    ];
  };
  const mkStone = (x0, x1, y0, y1, tFlight, through, cope, tilt, fly) => {
    const tone = through ? THRU : cope ? TONES[3 + (rng() < 0.5 ? 0 : 2)] : TONES[Math.floor(rng() * TONES.length)];
    stones.push({ x0, x1, y0, y1, tFlight, fly: fly || FLIGHT, through, cope, tilt: tilt || 0, tone, poly: mkPoly(x0, x1, y0, y1), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
  };
  const mkStrip = (x0, x1, y0, base, n, t0, dt) => {
    const pebbles = [];
    for (let i = 0; i < n; i++) {
      pebbles.push({
        x: x0 + 10 * u + rng() * Math.max(6, x1 - x0 - 26 * u),
        y: y0 + 2 * u + rng() * Math.max(2, G.stripH - 5 * u),
        w: (10 + rng() * 16) * u,
        h: Math.max(3, (G.stripH - 4 * u) * (0.6 + rng() * 0.4)),
        t: t0 + i * dt,
        tone: TONES[Math.floor(rng() * TONES.length)],
      });
    }
    strips.push({ x0: x0 - 4 * u, x1: x1 + 4 * u, y0, x1, base, pebbles });
  };

  // footings
  for (let i = 0; i < 4; i++) {
    const e0 = Math.max(0, Math.min(1, i / 4 + (rng() - 0.5) * 0.05));
    const e1 = Math.max(0, Math.min(1, (i + 1) / 4 + (rng() - 0.5) * 0.05));
    mkStone(footX0 + (footX1 - footX0) * e0, footX0 + (footX1 - footX0) * e1, footTop, G.groundY, i * 0.16, false, false, 0);
  }
  mkStrip(footX0, footX1, footTop - G.stripH, 0, 7, 0.12, 0.07);

  // courses 1..5
  for (let k = 1; k <= 5; k++) {
    const insetX = (k - 1) * 10 * u;
    const xL = footX0 + 30 * u + insetX;
    const xR = footX1 - 30 * u - insetX;
    const bottom = footTop - G.stripH - (k - 1) * (G.courseH + G.stripH);
    const top = bottom - G.courseH;
    G.courseTop[k] = top;
    const base = FIRST_COURSE + (k - 1) * COURSE_TIME;
    const stag = k % 2 ? 0.04 : -0.03;
    const j1 = 0.22 + rng() * 0.07 + stag;
    const j2 = 0.5 + rng() * 0.06;
    const j3 = 0.77 + rng() * 0.06 - stag;
    const edges = [0, j1, j2, j3, 1];
    const through = k === 2 || k === 4;
    for (let i = 0; i < 4; i++) {
      // the heavy through stone is lowered first, gently, ahead of the course's other stones
      const isThrough = through && i === 1;
      const tFlight = isThrough ? base + 0.02 : base + 0.30 + (i === 0 ? 0 : i - 1) * PLACE;
      mkStone(xL + (xR - xL) * edges[i], xL + (xR - xL) * edges[i + 1], top, bottom, tFlight, isThrough, false, 0, isThrough ? 0.5 : FLIGHT);
    }
    mkStrip(xL, xR, top - G.stripH, base, 7, base + 1.02, 0.04);
  }

  // cock-and-hen coping
  const c5L = footX0 + 30 * u + 40 * u;
  const c5R = footX1 - 30 * u - 40 * u;
  const cxL = c5L - 6 * u;
  const cxR = c5R + 6 * u;
  const cTop = G.copeTop;
  const wBig = (cxR - cxL) * 0.185;
  const wSml = (cxR - cxL) * 0.095;
  let cx = cxL;
  for (let i = 0; i < 6; i++) {
    const w = i % 2 ? wSml : wBig;
    mkStone(cx, cx + w, cTop + (i % 2 ? 6 * u : 0), cTop + G.copeH, COPE_START + i * COPE_PLACE, false, true, i % 2 ? 0.09 : -0.11);
    cx += w + (cxR - cxL) * 0.028;
  }
  G.stones = stones;
  G.strips = strips;

  // inset cross-section
  const iw = inset.clientWidth || 0;
  if (iw > 0) {
    const ih = Math.round(iw * 0.62);
    inset.width = Math.round(iw * DPR);
    inset.height = Math.round(ih * DPR);
    ictx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const irng = mulberry32(424242);
    const rubble = [];
    for (let i = 0; i < 30; i++) {
      rubble.push({ p: irng(), q: irng(), w: (7 + irng() * 13), h: (4 + irng() * 5), band: Math.floor(irng() * 6), tone: TONES[Math.floor(irng() * TONES.length)] });
    }
    G.inset = { w: iw, h: ih, rubble };
  }
}

function courseAt(t) {
  if (t < FIRST_COURSE) return 0;
  if (t < COPE_START) return Math.min(5, 1 + Math.floor((t - FIRST_COURSE) / COURSE_TIME));
  return 6;
}

function lineY(t) {
  if (t < FIRST_COURSE) return G.footTop;
  if (t < COPE_START) return G.courseTop[courseAt(t)] || G.footTop;
  return G.copeTop;
}

function drawStone(st, dx, dy, rot) {
  ctx.save();
  ctx.translate(dx, dy);
  if (rot) {
    ctx.translate(st.cx, st.cy);
    ctx.rotate(rot);
    ctx.translate(-st.cx, -st.cy);
  }
  ctx.beginPath();
  const p = st.poly;
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
  ctx.closePath();
  ctx.fillStyle = st.tone;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p[2][0], p[2][1]);
  ctx.lineTo(p[1][0], p[1][1]);
  ctx.lineTo(p[0][0], p[0][1]);
  ctx.stroke();
  ctx.restore();
}

function drawGround() {
  ctx.fillStyle = '#d9d3c0';
  ctx.fillRect(0, G.groundY, W, H - G.groundY);
  ctx.fillStyle = 'rgba(35, 30, 22, 0.12)';
  ctx.fillRect(0, G.groundY, W, Math.max(2, 4 * u));
  ctx.strokeStyle = 'rgba(122, 112, 88, 0.5)';
  ctx.lineWidth = 1.5;
  const span = Math.max(60, G.wallX1 - G.wallX0 + 60);
  for (let i = 0; i < 30; i++) {
    const x = G.wallX0 - 20 + ((i * 53) % span);
    const y = G.groundY + 12 + ((i * 29) % Math.max(16, H - G.groundY - 18));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 12 * u, y + 7 * u);
    ctx.stroke();
  }
}

function drawPosts(t) {
  const top = G.copeTop - 14 * u;
  for (const px of [G.wallX0 + 28 * u, G.wallX1 + 2 * u]) {
    ctx.fillStyle = '#8a6f4e';
    ctx.fillRect(px - 4 * u, top, 8 * u, G.groundY - top);
    ctx.fillRect(px - 13 * u, top, 26 * u, 5 * u);
    ctx.strokeStyle = 'rgba(35, 30, 22, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - 4 * u, top, 8 * u, G.groundY - top);
  }
  const ly = lineY(t);
  ctx.strokeStyle = '#b8451a';
  ctx.lineWidth = Math.max(1.5, 2.5 * u);
  ctx.beginPath();
  ctx.moveTo(G.wallX0 + 28 * u + 6 * u, ly);
  ctx.lineTo(G.wallX1 + 2 * u - 6 * u, ly);
  ctx.stroke();
  ctx.fillStyle = '#b8451a';
  for (const px of [G.wallX0 + 28 * u + 6 * u, G.wallX1 + 2 * u - 6 * u]) {
    ctx.beginPath();
    ctx.arc(px, ly, Math.max(2, 3.5 * u), 0, Math.PI * 2);
    ctx.fill();
  }
}

function render(t) {
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  const sky = G.sky || (G.sky = (() => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f2f3ea');
    g.addColorStop(1, '#e9ecdf');
    return g;
  })());
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const fade = t > LOOP - FADE ? Math.max(0, (LOOP - t) / FADE) : 1;
  if (fade < 1) ctx.globalAlpha = fade;
  drawGround();
  drawPosts(t);
  let flying = null;
  for (const st of G.stones) {
    const p = (t - st.tFlight) / st.fly;
    if (p >= 1) {
      drawStone(st, 0, 0, 0);
    } else if (p >= 0) {
      const dy = -G.dropH * (1 - p) * (1 - p);
      flying = { st, dy, rot: (st.cope ? st.tilt : 0) + 0.14 * (1 - p) };
    } else if (t > st.tFlight - 0.4) {
      ctx.beginPath();
      const pp = st.poly;
      ctx.moveTo(pp[0][0], pp[0][1]);
      for (let i = 1; i < pp.length; i++) ctx.lineTo(pp[i][0], pp[i][1]);
      ctx.closePath();
      ctx.fillStyle = 'rgba(35, 30, 22, 0.1)';
      ctx.fill();
    }
  }
  for (const strip of G.strips) {
    if (t < strip.base + 0.06) continue;
    ctx.fillStyle = '#6f6a5e';
    ctx.fillRect(strip.x0, strip.y0, strip.x1 - strip.x0, G.stripH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(strip.x0, strip.y0, strip.x1 - strip.x0, Math.max(1, 2 * u));
    for (const peb of strip.pebbles) {
      const q = (t - peb.t) / 0.14;
      if (q <= 0) continue;
      const s = Math.min(1, q);
      ctx.fillStyle = peb.tone;
      ctx.beginPath();
      ctx.roundRect(peb.x, peb.y + (1 - s) * 4 * u, peb.w * s, peb.h * s, 2 * u);
      ctx.fill();
    }
  }
  if (flying) drawStone(flying.st, 0, flying.dy, flying.rot);
  ctx.globalAlpha = 1;
  renderInset(t);
  const course = courseAt(t);
  const status = t < FIRST_COURSE ? 'FOOTINGS' : t < COPE_START ? 'KEYING' : t < END ? 'COPING' : 'COMPLETE';
  if (status !== statusShown || course !== courseShown) {
    statusShown = status;
    courseShown = course;
    chipStatus.textContent = status;
    chipCourse.textContent = String(course);
  }
}

function renderInset(t) {
  if (!G.inset || !G.inset.w) return;
  const c = ictx;
  const w = G.inset.w;
  const h = G.inset.h;
  c.clearRect(0, 0, w, h);
  const cx = w / 2;
  const base = h - 26;
  const top = 22;
  const bandH = (base - top) / 7;
  const halfAt = (y) => 62 * (w / 354) * (0.65 + 0.35 * ((base - y) / (base - top)));
  const built = courseAt(t);
  const frac = t < FIRST_COURSE
    ? Math.min(1, t / FOOT_T)
    : t < COPE_START
      ? (courseAt(t) - 1) + Math.min(1, ((t - FIRST_COURSE) % COURSE_TIME) / COURSE_TIME) * 0.9
      : 6;
  // ground
  c.strokeStyle = 'rgba(35, 30, 22, 0.55)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(10, base + 8);
  c.lineTo(w - 10, base + 8);
  c.stroke();
  c.strokeStyle = 'rgba(122, 112, 88, 0.5)';
  c.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const x = 12 + ((i * 37) % (w - 24));
    c.beginPath();
    c.moveTo(x, base + 12);
    c.lineTo(x + 8, base + 18);
    c.stroke();
  }
  // batter faces + joints up to the built height
  const yTop = base - frac * (base - top);
  c.strokeStyle = 'rgba(35, 30, 22, 0.8)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(cx - 62 * (w / 354), base);
  c.lineTo(cx - halfAt(yTop), Math.max(top, yTop));
  c.moveTo(cx + 62 * (w / 354), base);
  c.lineTo(cx + halfAt(yTop), Math.max(top, yTop));
  c.stroke();
  c.lineWidth = 1;
  for (let b = 1; b <= 6; b++) {
    const y = base - b * bandH;
    if (y <= yTop) {
      c.strokeStyle = 'rgba(35, 30, 22, 0.5)';
      c.beginPath();
      c.moveTo(cx - halfAt(y), y);
      c.lineTo(cx + halfAt(y), y);
      c.stroke();
    }
  }
  // hearting rubble
  for (const peb of G.inset.rubble) {
    const y = base - (peb.band + peb.q * 0.85 + 0.1) * bandH;
    if (y < yTop + 2) continue;
    const appear = FIRST_COURSE + peb.band * COURSE_TIME + 1.05 + peb.p * 0.15;
    if (t < appear) continue;
    const hx = halfAt(y) - 8;
    c.fillStyle = peb.tone;
    c.strokeStyle = 'rgba(35, 30, 22, 0.3)';
    c.beginPath();
    c.roundRect(cx - hx + peb.p * 2 * hx - peb.w, y, peb.w, peb.h, 2);
    c.fill();
    c.stroke();
  }
  // through stones crossing the section
  for (const band of [2, 4]) {
    const y = base - (band + 0.5) * bandH;
    const appear = FIRST_COURSE + (band - 1) * COURSE_TIME + 1.1;
    if (t < appear || y < yTop + 4) continue;
    c.fillStyle = THRU;
    c.strokeStyle = 'rgba(35, 30, 22, 0.55)';
    c.beginPath();
    c.roundRect(cx - halfAt(y) - 10, y - 4, halfAt(y) * 2 + 20, 9, 2);
    c.fill();
    c.stroke();
    if (t > END - 0.05) {
      c.fillStyle = 'rgba(35, 30, 22, 0.72)';
      c.font = '500 10px "Inter Var"';
      c.letterSpacing = '1.4px';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('THROUGH', cx + halfAt(y) + 16, y);
      c.strokeStyle = 'rgba(35, 30, 22, 0.5)';
      c.beginPath();
      c.moveTo(cx + halfAt(y) + 2, y);
      c.lineTo(cx + halfAt(y) + 12, y);
      c.stroke();
      c.letterSpacing = '0px';
    }
  }
  // coping
  if (t >= COPE_START + 0.1) {
    c.fillStyle = '#77705f';
    c.strokeStyle = 'rgba(35, 30, 22, 0.55)';
    const wCope = (halfAt(top + 6) - 8) * 2;
    c.beginPath();
    c.moveTo(cx - wCope / 2, top + 2);
    c.lineTo(cx - wCope / 2 + wCope * 0.42, top - 8);
    c.lineTo(cx - wCope / 2 + wCope * 0.46, top - 8);
    c.lineTo(cx - wCope / 2 + wCope * 0.5, top + 2);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(cx + wCope / 2, top + 2);
    c.lineTo(cx + wCope / 2 - wCope * 0.42, top - 8);
    c.lineTo(cx + wCope / 2 - wCope * 0.46, top - 8);
    c.lineTo(cx + wCope / 2 - wCope * 0.5, top + 2);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // hearting label once the fill exists
  if (frac > 2.1) {
    const y = base - bandH * 1.6;
    c.fillStyle = 'rgba(35, 30, 22, 0.72)';
    c.font = '500 10px "Inter Var"';
    c.letterSpacing = '1.4px';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText('HEARTING', 12, y - 14);
    c.strokeStyle = 'rgba(35, 30, 22, 0.5)';
    c.beginPath();
    c.moveTo(40, y - 10);
    c.lineTo(cx - halfAt(y) + 10, y);
    c.stroke();
    c.letterSpacing = '0px';
  }
  c.fillStyle = 'rgba(35, 30, 22, 0.55)';
  c.font = '500 10px "Inter Var"';
  c.letterSpacing = '1.4px';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillText('WALL SECTION', cx, h - 6);
  c.letterSpacing = '0px';
}

function frame(now) {
  if (t0 < 0) t0 = now;
  const t = Math.max(0, (now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0);
Promise.all([
  document.fonts.load('500 12px "Inter Var"'),
  document.fonts.load('400 16px "Inter Var"'),
  document.fonts.load('600 80px "Mona Sans Var"'),
]).catch(() => {}).then(() => {
  t0 = -1;
  requestAnimationFrame(frame);
});
