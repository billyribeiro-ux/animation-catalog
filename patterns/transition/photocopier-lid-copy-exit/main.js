/**
 * Photocopier lid copy exit. One canvas draws the whole repro room: an office copier
 * with the original lying open on the platen. MAKE COPY runs the job — the lid slams
 * down over the document, the scan carriage sweeps an indicator strip of green light,
 * a warm copy slides up out of the output tray, then detaches and rises into a full
 * settled view of the new page while the machine recedes behind a light veil. The state
 * object S carries every animated fraction; one timeline plays the job, NEW ORIGINAL
 * re-opens the lid for the next run.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LID_LEN = 0.4; // seconds the lid slam takes
const SCAN_AT = 0.5; // seconds when the carriage starts sweeping
const SCAN_LEN = 0.75; // seconds the sweep takes
const FEED_AT = 0.85; // seconds when the copy starts leaving the tray
const FEED_LEN = 0.65; // seconds the copy takes to slide fully out
const LIFT_AT = 1.52; // seconds when the copy detaches and rises
const LIFT_LEN = 0.42; // seconds the rise into the settled view takes
// ---------------------------------------------------------------------------------------------

const cv = document.querySelector('[data-scene]');
const ctx = cv.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const trayEl = document.querySelector('[data-tray]');
const goBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let machineWord = 'READY';

const S = { lid: 0, bump: 0, scan: 0, feed: 0, lift: 0, veil: 0 };
let busy = false;

const IMG_DOC = new Image();
IMG_DOC.src = '/assets/abstract-02.jpg';
const IMG_COPY = new Image();
IMG_COPY.src = '/assets/abstract-07.jpg';
const ready = () => IMG_DOC.complete && IMG_COPY.complete && IMG_DOC.naturalWidth && IMG_COPY.naturalWidth;

function resize() {
  W = Math.max(640, window.innerWidth);
  H = Math.max(400, window.innerHeight);
  u = Math.max(0.7, Math.min(1.4, W / 1280));
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();

function geo() {
  return {
    housing: { x: 0.4 * W, y: 0.12 * H, w: 0.55 * W, h: 0.255 * H },
    glass: { x: 0.44 * W, y: 0.175 * H, w: 0.34 * W, h: 0.14 * H },
    strip: { x: 0.44 * W, y: 0.34 * H, w: 0.34 * W, h: 0.028 * H },
    body: { x: 0.4 * W, y: 0.375 * H, w: 0.55 * W, h: 0.525 * H },
    panel: { x: 0.72 * W, y: 0.41 * H, w: 0.2 * W, h: 0.08 * H },
    slotY: 0.615 * H,
    slot: { x: 0.47 * W, w: 0.38 * W },
    page: { x: 0.5 * W, w: 0.3 * W, h: 0.24 * H },
    card: { x: 0.41 * W, y: 0.18 * H, w: 0.5 * W, h: 0.64 * H },
  };
}

function setWord(w) {
  machineWord = w;
  readoutEl.textContent = w;
}
function setTray(t) {
  trayEl.textContent = t;
}

const tl = gsap.timeline({
  paused: true,
  onComplete() {
    busy = false;
  },
});
tl.call(() => setWord('BUSY'), null, 0);
tl.to(S, { lid: 1, duration: LID_LEN, ease: 'power2.in' }, 0)
  .to(S, { bump: 1, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.out' }, LID_LEN)
  .to(S, { scan: 1, duration: SCAN_LEN, ease: 'none' }, SCAN_AT)
  .to(S, { feed: 1, duration: FEED_LEN, ease: 'power2.inOut' }, FEED_AT)
  .to(S, { lift: 1, duration: LIFT_LEN, ease: 'power3.inOut' }, LIFT_AT)
  .to(S, { veil: 1, duration: 0.3, ease: 'power2.out' }, LIFT_AT + 0.1);
tl.call(() => setWord('SCANNING'), null, SCAN_AT);
tl.call(() => {
  setWord('PRINTING');
  setTray('FEEDING');
}, null, FEED_AT);
tl.call(() => {
  setWord('COPY READY');
  setTray('COPY OUT');
}, null, LIFT_AT + LIFT_LEN);

const backTl = gsap.timeline({
  paused: true,
  onComplete() {
    busy = false;
    setWord('READY');
    setTray('EMPTY');
  },
});
backTl.to(S, { lid: 0, bump: 0, scan: 0, feed: 0, lift: 0, veil: 0, duration: 0.45, ease: 'power2.inOut' });

goBtn.addEventListener('click', () => {
  if (busy || !ready()) return;
  busy = true;
  gsap.set(S, { lid: 0, bump: 0, scan: 0, feed: 0, lift: 0, veil: 0 });
  tl.restart();
});
backBtn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  backTl.restart();
});

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(1, r));
}

function cover(img, x, y, w, h) {
  if (!img.complete || !img.naturalWidth) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function wrapText(text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  let line = '';
  let yy = y;
  let lines = 0;
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      yy += lh;
      lines++;
      if (lines >= maxLines) return yy;
      line = wd;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, yy);
  return yy + lh;
}

function drawDoc(gl) {
  const m = 6 * u;
  const x = gl.x + m;
  const y = gl.y + m;
  const w = gl.w - 2 * m;
  const h = gl.h - 2 * m;
  ctx.fillStyle = '#f6f1e0';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#262019';
  ctx.font = `700 ${Math.round(Math.max(11, 0.02 * H))}px "Mona Sans", sans-serif`;
  ctx.fillText('MEMO — Q3 REVIEW', x + 8 * u, y + 0.2 * h);
  ctx.fillStyle = 'rgba(38, 32, 25, 0.5)';
  ctx.fillRect(x + 8 * u, y + 0.26 * h, w - 16 * u, 1.5 * u);
  cover(IMG_DOC, x + 8 * u, y + 0.32 * h, w - 16 * u, 0.38 * h);
  ctx.fillStyle = '#4a4237';
  ctx.font = `400 ${Math.round(Math.max(8, 11 * u))}px Inter, sans-serif`;
  wrapText('Circulation numbers attached. Print run settles Friday.', x + 8 * u, y + 0.82 * h, w - 16 * u, 13 * u, 2);
}

function drawLid() {
  const l = S.lid;
  const bump = S.bump * 0.01 * H;
  const open = { a: [0.465, 0.018], b: [0.895, 0.018], c: [0.935, 0.12], d: [0.425, 0.12] };
  const closed = { a: [0.425, 0.155], b: [0.935, 0.155], c: [0.935, 0.325], d: [0.425, 0.325] };
  const p = {};
  for (const k of ['a', 'b', 'c', 'd']) {
    p[k] = [(open[k][0] + (closed[k][0] - open[k][0]) * l) * W, (open[k][1] + (closed[k][1] - open[k][1]) * l) * H];
  }
  p.c[1] += bump;
  p.d[1] += bump;
  const top = Math.min(p.a[1], p.b[1]);
  const bot = Math.max(p.c[1], p.d[1]);
  const grad = ctx.createLinearGradient(0, top, 0, bot);
  grad.addColorStop(0, '#ddd6c6');
  grad.addColorStop(1, '#b3aa97');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(p.a[0], p.a[1]);
  ctx.lineTo(p.b[0], p.b[1]);
  ctx.lineTo(p.c[0], p.c[1]);
  ctx.lineTo(p.d[0], p.d[1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 50, 35, 0.35)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60, 50, 35, 0.5)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(p.d[0], p.d[1]);
  ctx.lineTo(p.c[0], p.c[1]);
  ctx.stroke();
  if (l > 0.9) {
    // Shadow the closed lid casts on the housing below its front edge.
    ctx.fillStyle = 'rgba(40, 34, 24, 0.16)';
    ctx.fillRect(p.d[0] + 3 * u, p.d[1] + 3 * u, p.c[0] - p.d[0] - 6 * u, 8 * u);
  }
  if (l > 0.92) {
    const cy = (p.c[1] + p.d[1]) / 2;
    const cx = (p.c[0] + p.d[0]) / 2;
    ctx.fillStyle = 'rgba(40, 34, 24, 0.2)';
    rr(cx - 34 * u, cy - 5 * u, 68 * u, 10 * u, 5 * u);
    ctx.fill();
  }
}

function drawPaperPage(x, y, w, h, shadow) {
  ctx.save();
  if (shadow > 0) {
    ctx.shadowColor = `rgba(25, 20, 12, ${0.5 * shadow})`;
    ctx.shadowBlur = 36 * u * shadow;
    ctx.shadowOffsetY = 14 * u * shadow;
  }
  rr(x, y, w, h, 4 * u);
  ctx.fillStyle = '#f7f1de';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(90, 75, 50, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const pad = 0.07 * w;
  ctx.fillStyle = '#8a7c62';
  ctx.font = `600 ${Math.max(8, 0.03 * h)}px Inter, sans-serif`;
  ctx.fillText('REPRO DEPT — A4', x + pad, y + 0.07 * h);
  ctx.fillStyle = '#262019';
  ctx.font = `750 ${0.125 * h}px "Mona Sans", sans-serif`;
  ctx.fillText('PRESS RUN', x + pad, y + 0.2 * h);
  ctx.fillStyle = '#d8611e';
  ctx.fillRect(x + pad, y + 0.235 * h, 0.3 * w, 3 * u);
  ctx.fillStyle = '#6b5f4c';
  ctx.font = `500 ${Math.max(8, 0.032 * h)}px Inter, sans-serif`;
  ctx.fillText('OFF FINAL — COPY 1 OF 1', x + pad, y + 0.29 * h);
  cover(IMG_COPY, x + pad, y + 0.33 * h, w - 2 * pad, 0.3 * h);
  ctx.fillStyle = 'rgba(255, 180, 90, 0.1)';
  ctx.fillRect(x + pad, y + 0.33 * h, w - 2 * pad, 0.3 * h);
  ctx.strokeStyle = 'rgba(90, 75, 50, 0.35)';
  ctx.strokeRect(x + pad + 0.5, y + 0.33 * h + 0.5, w - 2 * pad - 1, 0.3 * h - 1);
  ctx.fillStyle = '#43392c';
  ctx.font = `400 ${Math.max(8, 0.042 * h)}px Inter, sans-serif`;
  wrapText(
    'Twenty-six reams, collated and jogged. The green bar reads the original once and the drum does the rest.',
    x + pad,
    y + 0.71 * h,
    w - 2 * pad,
    0.062 * h,
    3
  );
  ctx.fillStyle = '#8a7c62';
  ctx.font = `500 ${Math.max(7, 0.026 * h)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('WARM FROM THE FUSER', x + w / 2, y + 0.95 * h);
  ctx.textAlign = 'left';
  ctx.restore();
}

let lastNow = 0;
function frame(now) {
  lastNow = now;
  draw();
  requestAnimationFrame(frame);
}

function draw() {
  const g = geo();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Room
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#ddd7c9');
  wall.addColorStop(1, '#cfc8b8');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b7b0a0';
  ctx.fillRect(0, H * 0.88, W, H * 0.02);
  ctx.fillStyle = '#c6bfae';
  ctx.fillRect(0, H * 0.9, W, H * 0.1);

  // Machine wall shadow
  ctx.fillStyle = 'rgba(60, 48, 30, 0.12)';
  rr(g.body.x + 10 * u, g.housing.y + 14 * u, g.body.w, g.housing.h + g.body.h, 16 * u);
  ctx.fill();

  // Body
  const bodyGrad = ctx.createLinearGradient(0, g.body.y, 0, g.body.y + g.body.h);
  bodyGrad.addColorStop(0, '#cfc8b8');
  bodyGrad.addColorStop(1, '#bcb4a2');
  ctx.fillStyle = bodyGrad;
  rr(g.body.x, g.body.y, g.body.w, g.body.h, 14 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 50, 35, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#4a443a';
  ctx.fillRect(g.body.x - 6 * u, g.body.y + g.body.h, g.body.w + 12 * u, 0.03 * H);
  ctx.fillStyle = '#8f8776';
  ctx.font = `600 ${Math.round(11 * u)}px Inter, sans-serif`;
  ctx.fillText('KYO-MATIC 2200', g.body.x + 14 * u, g.body.y + 0.035 * H);
  for (let i = 0; i < 2; i++) {
    const hy = g.body.y + (0.34 + i * 0.12) * g.body.h;
    ctx.fillStyle = 'rgba(60, 50, 35, 0.25)';
    rr(g.body.x + 0.06 * g.body.w, hy, 0.3 * g.body.w, 7 * u, 4 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    rr(g.body.x + 0.06 * g.body.w, hy, 0.3 * g.body.w, 2.5 * u, 2 * u);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let i = 0; i < 5; i++) {
    rr(g.body.x + 0.05 * g.body.w, g.body.y + (0.52 + i * 0.045) * g.body.h, 0.16 * g.body.w, 6 * u, 3 * u);
    ctx.fill();
  }

  // Scanner housing
  const houseGrad = ctx.createLinearGradient(0, g.housing.y, 0, g.housing.y + g.housing.h);
  houseGrad.addColorStop(0, '#d9d2c2');
  houseGrad.addColorStop(1, '#c6bfae');
  ctx.fillStyle = houseGrad;
  rr(g.housing.x, g.housing.y, g.housing.w, g.housing.h + 0.02 * H, 12 * u);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillRect(g.housing.x + 6 * u, g.housing.y + 3 * u, g.housing.w - 12 * u, 2.5 * u);

  // Glass + original
  const gl = g.glass;
  ctx.fillStyle = '#2a3230';
  rr(gl.x, gl.y, gl.w, gl.h, 6 * u);
  ctx.fill();
  const sheen = ctx.createLinearGradient(gl.x, gl.y, gl.x + gl.w, gl.y + gl.h);
  sheen.addColorStop(0.2, 'rgba(255, 255, 255, 0.12)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(0.8, 'rgba(255, 255, 255, 0.09)');
  ctx.fillStyle = sheen;
  rr(gl.x, gl.y, gl.w, gl.h, 6 * u);
  ctx.fill();
  drawDoc(gl);
  ctx.strokeStyle = 'rgba(20, 25, 23, 0.6)';
  ctx.lineWidth = 2 * u;
  rr(gl.x, gl.y, gl.w, gl.h, 6 * u);
  ctx.stroke();

  // Scan indicator strip + green carriage bar
  const st = g.strip;
  ctx.fillStyle = '#1d2422';
  rr(st.x, st.y, st.w, st.h, 3 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 25, 23, 0.55)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  if (S.scan > 0 && S.scan < 1) {
    const bx = st.x + st.w * S.scan;
    ctx.fillStyle = 'rgba(118, 255, 170, 0.22)';
    ctx.fillRect(bx - 0.02 * W, st.y - 0.008 * H, 0.04 * W, st.h + 0.016 * H);
    ctx.fillStyle = '#8dffbe';
    ctx.fillRect(bx - 1.5 * u, st.y + 1 * u, 3 * u, st.h - 2 * u);
  }

  // Lid
  drawLid();

  // Control panel
  const pn = g.panel;
  ctx.fillStyle = '#2b2a26';
  rr(pn.x, pn.y, pn.w, pn.h, 8 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 18, 14, 0.5)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  ctx.fillStyle = '#17251c';
  rr(pn.x + 10 * u, pn.y + 8 * u, pn.w - 20 * u, 0.026 * H, 3 * u);
  ctx.fill();
  ctx.fillStyle = '#9dffb4';
  ctx.font = `600 ${Math.round(Math.max(10, 0.016 * H))}px ui-monospace, Menlo, monospace`;
  ctx.fillText(machineWord, pn.x + 16 * u, pn.y + 8 * u + 0.019 * H);
  const bs = 0.014 * H;
  const busyLed = machineWord !== 'READY' && machineWord !== 'COPY READY';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 0 ? '#d8611e' : '#4a4842';
    rr(pn.x + 10 * u + i * (bs + 8 * u), pn.y + 0.042 * H, bs, bs, 3 * u);
    ctx.fill();
  }
  ctx.fillStyle = busyLed ? '#e8a13c' : '#59d97a';
  ctx.beginPath();
  ctx.arc(pn.x + pn.w - 20 * u, pn.y + 0.048 * H, 5 * u, 0, Math.PI * 2);
  ctx.fill();

  // Output tray: recess, copy, lip. The lip sits behind the risen card but in front
  // of the page while it is still feeding out of the slot.
  ctx.fillStyle = '#26221c';
  rr(g.slot.x, g.slotY - 0.014 * H, g.slot.w, 0.024 * H, 4 * u);
  ctx.fill();
  const drawLip = () => {
    const lip = ctx.createLinearGradient(0, g.slotY + 0.008 * H, 0, g.slotY + 0.038 * H);
    lip.addColorStop(0, '#b9b19f');
    lip.addColorStop(1, '#a79e8b');
    ctx.fillStyle = lip;
    rr(g.slot.x - 10 * u, g.slotY + 0.008 * H, g.slot.w + 20 * u, 0.03 * H, 6 * u);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 50, 35, 0.3)';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
  };
  drawLip();
  const bottom = g.slotY;
  const ph2 = g.page.h;
  if (S.lift > 0) {
    const t = S.lift;
    const fx = g.page.x;
    const fy = bottom - ph2;
    const rw = g.page.w + (g.card.w - g.page.w) * t;
    const rh = ph2 + (g.card.h - ph2) * t;
    const rx = fx + (g.card.x - fx) * t;
    const ry = fy + (g.card.y - fy) * t;
    drawPaperPage(rx, ry, rw, rh, t * t);
  } else if (S.feed > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.page.x - 8 * u, g.housing.y, g.page.w + 16 * u, bottom - g.housing.y);
    ctx.clip();
    drawPaperPage(g.page.x, bottom - ph2 * S.feed, g.page.w, ph2, 0);
    ctx.restore();
    drawLip();
  }

  // Veil recedes the machine behind the settled view
  if (S.veil > 0) {
    ctx.fillStyle = `rgba(30, 27, 22, ${0.3 * S.veil})`;
    ctx.fillRect(0.375 * W, 0.05 * H, 0.6 * W, 0.9 * H);
  }
}

requestAnimationFrame(frame);
