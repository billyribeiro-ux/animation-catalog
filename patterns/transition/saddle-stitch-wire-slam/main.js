/**
 * Saddle-stitch wire slam. The whole scene is one canvas: an open spread lies on the
 * stitcher table, a press arm straddles the gutter, and one click runs the cycle — the
 * head slams twice, a wire staple pops into the paper at each strike (crown, shine and
 * folding legs plus a paper dent and flying flecks), then the spread cracks open along
 * the spine, its halves squashing out to the sides of the reveal area to show the
 * incoming issue underneath while the head retracts. The state object S holds every
 * animated fraction and one timeline plays the cycle forward; RESTACK closes the spread
 * again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IMPACT1 = 0.48; // seconds — first staple fires
const IMPACT2 = 0.8; // seconds — second staple fires
const FOLD1 = 0.92; // seconds — first staple's legs start folding flat
const FOLD2 = 1.15; // seconds — second staple's legs start folding flat
const CRACK_AT = 1.15; // seconds — the spread cracks open
const CRACK_LEN = 0.7; // seconds the crack takes
const RETRACT_AT = 1.28; // seconds — the head retracts
const FLECKS = 12; // paper flecks per strike
const HEAD_PARK = 0.075; // head rest height as a fraction of the frame
const STRIKE1 = 0.335; // head height at the first staple line
const STRIKE2 = 0.575; // head height at the second staple line
// ---------------------------------------------------------------------------------------------

const cv = document.querySelector('[data-scene]');
const ctx = cv.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const goBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;

const S = { headF: HEAD_PARK, s1: 0, s2: 0, f1: 0, f2: 0, d1: 0, d2: 0, crack: 0, sfade: 0 };
let busy = false;

const SRC = { left: '/assets/abstract-03.jpg', right: '/assets/abstract-02.jpg', incoming: '/assets/abstract-08.jpg' };
const imgs = {};
for (const key in SRC) {
  const img = new Image();
  img.src = SRC[key];
  imgs[key] = img;
}
const ready = () => Object.values(imgs).every((img) => img.complete && img.naturalWidth);

const tonedCache = {};
function toned(key, filter) {
  const id = key + '|' + filter;
  if (tonedCache[id]) return tonedCache[id];
  const src = imgs[key];
  if (!src.complete || !src.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = src.naturalWidth;
  c.height = src.naturalHeight;
  const cctx = c.getContext('2d');
  cctx.filter = filter;
  cctx.drawImage(src, 0, 0);
  tonedCache[id] = c;
  return c;
}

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
  const sx0 = 0.4 * W;
  const sx1 = 0.965 * W;
  const half = (sx1 - sx0) / 2;
  const ty = 0.11 * H;
  const by = 0.86 * H;
  const ph = by - ty;
  return { sx0, sx1, half, gx: sx0 + half, ty, by, ph, s1y: ty + 0.3 * ph, s2y: ty + 0.62 * ph };
}

function cover(img, x, y, w, h) {
  if (!img || !img.width) return;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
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

function setWord(w) {
  readoutEl.textContent = w;
}

const flecks = [];
function spawnFlecks(which) {
  const g = geo();
  const y = which === 1 ? g.s1y : g.s2y;
  for (let i = 0; i < FLECKS; i++) {
    flecks.push({
      x: g.gx - 0.045 * W + (Math.random() - 0.5) * 30 * u,
      y,
      vx: (Math.random() - 0.5) * 240 * u,
      vy: -(80 + Math.random() * 230) * u,
      age: 0,
      life: 0.5 + Math.random() * 0.25,
    });
  }
}

const tl = gsap.timeline({
  paused: true,
  onComplete() {
    busy = false;
  },
});
tl.call(() => setWord('STITCHING'), null, 0);
tl.to(S, { headF: STRIKE1, duration: IMPACT1, ease: 'power2.in' }, 0)
  .to(S, { headF: STRIKE1 - 0.03, duration: 0.1, ease: 'power2.out' }, IMPACT1)
  .to(S, { headF: STRIKE2, duration: IMPACT2 - IMPACT1 - 0.1, ease: 'power2.in' }, IMPACT1 + 0.1)
  .to(S, { headF: STRIKE2 - 0.03, duration: 0.12, ease: 'power2.out' }, IMPACT2)
  .fromTo(S, { s1: 0 }, { s1: 1, duration: 0.1, ease: 'back.out(2.5)', onStart: () => spawnFlecks(1) }, IMPACT1 - 0.02)
  .fromTo(S, { s2: 0 }, { s2: 1, duration: 0.1, ease: 'back.out(2.5)', onStart: () => spawnFlecks(2) }, IMPACT2 - 0.02)
  .fromTo(S, { d1: 0 }, { d1: 1, duration: 0.07 }, IMPACT1 - 0.02)
  .to(S, { d1: 0.38, duration: 0.5 }, IMPACT1 + 0.12)
  .fromTo(S, { d2: 0 }, { d2: 1, duration: 0.07 }, IMPACT2 - 0.02)
  .to(S, { d2: 0.38, duration: 0.5 }, IMPACT2 + 0.12)
  .to(S, { f1: 1, duration: 0.42, ease: 'power2.inOut' }, FOLD1)
  .to(S, { f2: 1, duration: 0.42, ease: 'power2.inOut' }, FOLD2)
  .to(S, { headF: HEAD_PARK - 0.008, duration: 0.42, ease: 'power3.out' }, RETRACT_AT)
  .to(S, { crack: 1, duration: CRACK_LEN, ease: 'power3.in' }, CRACK_AT)
  .fromTo(S, { sfade: 0 }, { sfade: 1, duration: 0.3 }, CRACK_AT + 0.05);
tl.call(() => setWord('OPEN'), null, CRACK_AT);

const backTl = gsap.timeline({
  paused: true,
  onComplete() {
    busy = false;
    setWord('READY');
  },
});
backTl.to(S, { crack: 0, sfade: 0, s1: 0, s2: 0, f1: 0, f2: 0, d1: 0, d2: 0, headF: HEAD_PARK, duration: 0.5, ease: 'power2.inOut' });

goBtn.addEventListener('click', () => {
  if (busy || !ready()) return;
  busy = true;
  gsap.set(S, { s1: 0, s2: 0, f1: 0, f2: 0, d1: 0, d2: 0, crack: 0, sfade: 0, headF: HEAD_PARK });
  tl.restart();
});
backBtn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  backTl.restart();
});

function drawPageShade(halfW, ph, side) {
  // Curve the paper toward the gutter.
  const grad = ctx.createLinearGradient(side === 'left' ? halfW : 0, 0, side === 'left' ? halfW - 0.14 * halfW : 0.14 * halfW, 0);
  grad.addColorStop(0, 'rgba(60, 50, 30, 0.16)');
  grad.addColorStop(1, 'rgba(60, 50, 30, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(side === 'left' ? halfW - 0.16 * halfW : 0, 0, 0.16 * halfW, ph);
}

function drawOldLeft(g) {
  const hw = g.half;
  const m = 0.1 * hw;
  ctx.fillStyle = '#f3eee1';
  ctx.fillRect(0, 0, hw, g.ph);
  const top = ctx.createLinearGradient(0, 0, 0, 0.2 * g.ph);
  top.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  top.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, hw, 0.2 * g.ph);
  ctx.fillStyle = '#26221a';
  ctx.font = `700 ${Math.round(0.03 * H)}px "Mona Sans", sans-serif`;
  ctx.fillText('THE BINDERY BULLETIN', m, 0.08 * g.ph);
  ctx.fillStyle = 'rgba(38, 34, 26, 0.6)';
  ctx.fillRect(m, 0.1 * g.ph, hw - 2 * m, 2 * u);
  cover(toned('left', 'grayscale(1) contrast(1.06)'), m, 0.135 * g.ph, hw - 2 * m, 0.24 * g.ph);
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(m + 0.5, 0.135 * g.ph + 0.5, hw - 2 * m - 1, 0.24 * g.ph - 1);
  ctx.fillStyle = '#26221a';
  ctx.font = `italic 400 ${Math.round(0.042 * H)}px Lora, serif`;
  ctx.fillText('Staple, fold, bind.', m, 0.465 * g.ph);
  ctx.fillStyle = '#3a362c';
  ctx.font = `400 ${Math.round(12.5 * u)}px Inter, sans-serif`;
  wrapText(
    'Two strikes of nickel wire cross the throat at the gutter. The crown bites the face of the sheet, the legs punch through and fold flat against the back, and the folio is bound for good.',
    m,
    0.53 * g.ph,
    hw - 2 * m,
    18 * u,
    7
  );
  ctx.fillStyle = '#6f6857';
  ctx.font = `500 ${Math.round(11 * u)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('47', hw / 2, 0.955 * g.ph);
  ctx.textAlign = 'left';
  drawPageShade(hw, g.ph, 'left');
}

function drawOldRight(g) {
  const hw = g.half;
  const m = 0.1 * hw;
  ctx.fillStyle = '#f3eee1';
  ctx.fillRect(0, 0, hw, g.ph);
  ctx.fillStyle = '#26221a';
  ctx.font = `700 ${Math.round(0.022 * H)}px "Mona Sans", sans-serif`;
  ctx.fillText('FIELD NOTES', m, 0.075 * g.ph);
  ctx.font = `500 ${Math.round(10.5 * u)}px Inter, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('ISSUE 47', hw - m, 0.075 * g.ph);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(38, 34, 26, 0.6)';
  ctx.fillRect(m, 0.09 * g.ph, hw - 2 * m, 2 * u);
  ctx.fillStyle = '#3a362c';
  ctx.font = `400 ${Math.round(12 * u)}px Inter, sans-serif`;
  const colW = (hw - 2 * m - 18 * u) / 2;
  wrapText(
    'The saddle stitch is a magazine reduced to its argument: one fold, two stitches, no glue. It is why a newsstand title opens flat and why it comes apart exactly along the staples.',
    m,
    0.14 * g.ph,
    colW,
    17 * u,
    12
  );
  wrapText(
    'Operators listen for the second strike. The first says the wire fed; the second says the anvil took it. Between them the legs are already turning under the paper.',
    m + colW + 18 * u,
    0.14 * g.ph,
    colW,
    17 * u,
    12
  );
  cover(toned('right', 'grayscale(1) contrast(1.06)'), m, 0.62 * g.ph, hw - 2 * m, 0.24 * g.ph);
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(m + 0.5, 0.62 * g.ph + 0.5, hw - 2 * m - 1, 0.24 * g.ph - 1);
  ctx.fillStyle = '#6f6857';
  ctx.font = `500 ${Math.round(11 * u)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('48', hw / 2, 0.955 * g.ph);
  ctx.textAlign = 'left';
  drawPageShade(hw, g.ph, 'right');
}

function drawIncoming(g) {
  const w = g.sx1 - g.sx0;
  ctx.fillStyle = '#f6f1e2';
  ctx.fillRect(g.sx0, g.ty, w, g.ph);
  ctx.fillStyle = '#776a4f';
  ctx.font = `600 ${Math.round(11 * u)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('THE BINDERY BULLETIN — NEXT OFF THE PRESS', g.gx, g.ty + 0.05 * g.ph);
  ctx.fillStyle = '#26221a';
  ctx.font = `800 ${Math.round(0.08 * H)}px "Mona Sans", sans-serif`;
  ctx.fillText('ISSUE 48', g.gx, g.ty + 0.19 * g.ph);
  ctx.fillStyle = '#6b5e44';
  ctx.font = `italic 400 ${Math.round(0.026 * H)}px Lora, serif`;
  ctx.fillText('Printed overnight, stitched at the spine.', g.gx, g.ty + 0.25 * g.ph);
  ctx.textAlign = 'left';
  const pw = 0.56 * w;
  const px = g.gx - pw / 2;
  cover(toned('incoming', 'saturate(0.62) contrast(1.05)'), px, g.ty + 0.3 * g.ph, pw, 0.36 * g.ph);
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, g.ty + 0.3 * g.ph + 0.5, pw - 1, 0.36 * g.ph - 1);
  ctx.fillStyle = '#3a362c';
  ctx.font = `400 ${Math.round(13 * u)}px Inter, sans-serif`;
  wrapText(
    'The incoming issue settles under the open spread: same masthead, new argument. Turn past the staples and the edition begins.',
    px,
    g.ty + 0.73 * g.ph,
    pw,
    19 * u,
    4
  );
  ctx.fillStyle = '#6f6857';
  ctx.font = `500 ${Math.round(11 * u)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('49', g.gx, g.ty + 0.955 * g.ph);
  ctx.textAlign = 'left';
}

function staple(cx, cy, s, f, alpha) {
  if (s <= 0 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha * Math.min(1, s * 1.6);
  const cw = 42 * u;
  const chh = 9 * u;
  const grad = ctx.createLinearGradient(cx - cw / 2, cy, cx + cw / 2, cy);
  grad.addColorStop(0, '#d7dee6');
  grad.addColorStop(0.45, '#f2f6fa');
  grad.addColorStop(1, '#98a4b1');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(cx - cw / 2, cy - chh / 2, cw, chh, 3 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 45, 52, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const inset = 6 * u;
  const legLen = (1 - f) * 20 * u + 2.5 * u;
  const out = f * 17 * u;
  ctx.strokeStyle = '#aeb9c4';
  ctx.lineWidth = 4.5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - cw / 2 + inset, cy);
  ctx.lineTo(cx - cw / 2 + inset - out, cy + legLen);
  ctx.moveTo(cx + cw / 2 - inset, cy);
  ctx.lineTo(cx + cw / 2 - inset + out, cy + legLen);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(cx - cw * 0.3, cy - chh * 0.2);
  ctx.lineTo(cx - cw * 0.16, cy - chh * 0.2);
  ctx.stroke();
  ctx.restore();
}

function dent(cx, cy, a) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.32);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 62 * u);
  grad.addColorStop(0, `rgba(58, 50, 38, ${0.42 * a})`);
  grad.addColorStop(1, 'rgba(58, 50, 38, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 62 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = `rgba(60, 52, 40, ${0.55 * a})`;
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.arc(cx - 34 * u, cy, 12 * u, -0.9, 0.9);
  ctx.arc(cx + 34 * u, cy, 12 * u, Math.PI - 0.9, Math.PI + 0.9);
  ctx.stroke();
}

function drawStapler(g) {
  const hb = S.headF * H;
  const ax = g.gx;
  const aw = 0.055 * W;
  const arm = ctx.createLinearGradient(ax - aw / 2, 0, ax + aw / 2, 0);
  arm.addColorStop(0, '#6e675c');
  arm.addColorStop(0.5, '#45403a');
  arm.addColorStop(1, '#6e675c');
  ctx.fillStyle = arm;
  ctx.fillRect(ax - aw / 2, 0, aw, Math.max(0.05 * H, hb - 0.035 * H));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(ax - 6 * u, 0.075 * H, 12 * u, Math.max(10, hb - 0.11 * H));
  ctx.fillStyle = '#b13a26';
  ctx.fillRect(ax - aw / 2, 0, aw, 0.055 * H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(ax - aw / 2, 0.055 * H - 3 * u, aw, 2.5 * u);
  ctx.fillStyle = 'rgba(210, 200, 180, 0.28)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(ax - aw / 2 + 8 * u, (0.12 + i * 0.07) * H, 2.5 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  const fw = aw + 22 * u;
  const ffy = hb - 0.035 * H;
  ctx.fillStyle = '#2f2b25';
  ctx.beginPath();
  ctx.roundRect(ax - fw / 2, ffy, fw, 0.035 * H, 4 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
  ctx.fillRect(ax - fw / 2 + 4 * u, hb - 3.5 * u, fw - 8 * u, 2.5 * u);
}

let lastNow = 0;
function frame(now) {
  const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0.016;
  lastNow = now;
  for (let i = flecks.length - 1; i >= 0; i--) {
    const f = flecks[i];
    f.age += dt;
    if (f.age > f.life) {
      flecks.splice(i, 1);
      continue;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 880 * u * dt;
  }
  draw();
  requestAnimationFrame(frame);
}

function draw() {
  const g = geo();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#221f1a';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(g.gx, H * 0.32, 40, g.gx, H * 0.42, W * 0.6);
  glow.addColorStop(0, 'rgba(255, 238, 205, 0.1)');
  glow.addColorStop(1, 'rgba(255, 238, 205, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2c2822';
  ctx.fillRect(0, H * 0.865, W, H * 0.135);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(0, H * 0.862, W, 2 * u);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.fillRect(g.sx0 - 10 * u, g.by, g.sx1 - g.sx0 + 20 * u, 16 * u);

  const railX = g.gx - 0.1 * W;
  const railW = 0.2 * W;
  ctx.fillStyle = '#38332b';
  ctx.fillRect(railX, g.by + 0.012 * H, railW, 0.026 * H);
  ctx.fillStyle = 'rgba(255, 235, 200, 0.18)';
  ctx.fillRect(railX, g.by + 0.012 * H, railW, 2 * u);

  drawIncoming(g);

  const e = S.crack;
  const sx = 1 - 0.78 * e;
  ctx.save();
  ctx.translate(g.sx0, g.ty);
  ctx.scale(sx, 1);
  drawOldLeft(g);
  ctx.restore();
  ctx.save();
  ctx.translate(g.gx + (g.sx1 - g.gx) * (1 - sx), g.ty);
  ctx.scale(sx, 1);
  drawOldRight(g);
  ctx.restore();

  const spine = ctx.createLinearGradient(g.gx - 16 * u, 0, g.gx + 16 * u, 0);
  spine.addColorStop(0, 'rgba(0, 0, 0, 0)');
  spine.addColorStop(0.5, 'rgba(0, 0, 0, 0.22)');
  spine.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spine;
  ctx.fillRect(g.gx - 16 * u, g.ty, 32 * u, g.ph);

  const sa = 1 - S.sfade;
  const sxs = g.gx - 0.045 * W;
  if (sa > 0.01) {
    dent(sxs, g.s1y, S.d1 * sa);
    dent(sxs, g.s2y, S.d2 * sa);
    staple(sxs, g.s1y, S.s1, S.f1, sa);
    staple(sxs, g.s2y, S.s2, S.f2, sa);
  }

  drawStapler(g);

  ctx.fillStyle = '#efe8d6';
  for (const f of flecks) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
    ctx.fillRect(f.x, f.y, 2.5 * u, 3.5 * u);
  }
  ctx.globalAlpha = 1;
}

requestAnimationFrame(frame);
