/**
 * Parcel Progress Docket — an order's journey stamps itself onto manila card.
 *
 * PACKED, SHIPPED and OUT FOR DELIVERY slam down as eroded red rubber-stamp ink while a van
 * marker drives the rail between stops; the run closes on a large DELIVERED rosette seal and
 * a hand signature. Every frame is a pure function of a clock that starts when the fonts are
 * ready, so the three captured stops land on: order placed, two stamps and the van mid-rail,
 * and the delivered seal.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STOPS = ['ORDER PLACED', 'PACKED', 'SHIPPED', 'OUT FOR DELIVERY', 'DELIVERED'];
const STOP_TIMES = ['08:02', '08:12', '08:31', '08:47', '09:05'];
const SLAM = [1.15, 2.25, 3.45];  // s, when each of the three rail stamps lands
const SEAL_AT = 4.2;              // s, when the DELIVERED seal slams
const SIG_AT = 4.4;               // s, the signature starts
const SIG_SPAN = 0.25;            // s, the signature takes
const DRIVE = [[1.5, 2.2], [2.6, 3.35], [3.85, 4.2]]; // van legs between stops
const RAIL_Y = 470;
const STOP_X = [100, 370, 640, 910, 1180];
const INK = '#b3202a';
const NAVY = '#1e2a4a';
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

let W = 1, H = 1, u = 1, ox = 0, oy = 0;
let t0 = null;
let stamps = [], seal = null;
const sigPts = [];

// Signature scribble, sampled once.
(() => {
  const p = [
    [935, 604], [955, 588], [968, 612], [984, 590], [1000, 610], [1016, 592],
    [1030, 608], [1052, 600], [1068, 592], [1088, 606], [1108, 596], [1130, 602], [1160, 600],
  ];
  for (let i = 0; i < p.length - 1; i++) {
    for (let k = 0; k < 5; k++) {
      const s = k / 5;
      sigPts.push([
        p[i][0] + (p[i + 1][0] - p[i][0]) * s + Math.sin(i * 3 + k) * 3,
        p[i][1] + (p[i + 1][1] - p[i][1]) * s + Math.cos(i * 5 + k) * 4,
      ]);
    }
  }
  sigPts.push(p[p.length - 1]);
})();

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  u = Math.min(W / 1280, H / 720);
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
}

const T = (s, x, y, f, c, al = 'left') => {
  ctx.font = f;
  ctx.fillStyle = c;
  ctx.textAlign = al;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
};

const rule = (x, y, w) => {
  ctx.fillStyle = '#57503c';
  ctx.fillRect(x, y, w, 2);
};

function makeStamp(text, fs) {
  ctx.font = `800 ${fs}px "Mona Sans","Inter",sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 46;
  const h = fs + 34;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 6); g.stroke();
  g.lineWidth = 1.8;
  g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 4); g.stroke();
  g.font = `800 ${fs}px "Mona Sans","Inter",sans-serif`;
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.letterSpacing = '3px';
  g.fillText(text, w / 2, h / 2 + 1);
  g.letterSpacing = '0px';
  const r = rand(text.length * 77 + 5);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 130; i++) {
    g.globalAlpha = 0.35 + r() * 0.5;
    g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 1.8, 0, Math.PI * 2); g.fill();
  }
  return cv;
}

function arcText(g, str, r) {
  g.font = '600 11px "Mona Sans","Inter",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const widths = [...str].map((c) => g.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) / r;
  let a = -Math.PI / 2 - total / 2;
  for (let i = 0; i < str.length; i++) {
    const mid = a + widths[i] / 2 / r;
    g.save();
    g.translate(Math.cos(mid) * r, Math.sin(mid) * r);
    g.rotate(mid + Math.PI / 2);
    g.fillText(str[i], 0, 0);
    g.restore();
    a += widths[i] / r;
  }
}

function makeSeal() {
  const S = 216;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d');
  g.translate(S / 2, S / 2);
  g.fillStyle = 'rgba(179,32,42,0.13)';
  g.beginPath();
  const N = 26;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = 100 * (i % 2 ? 0.93 : 1);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.beginPath(); g.arc(0, 0, 96, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.6;
  g.beginPath(); g.arc(0, 0, 88, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.2;
  g.beginPath(); g.arc(0, 0, 66, 0, Math.PI * 2); g.stroke();
  g.fillStyle = INK;
  arcText(g, 'SWIFTPOST PARCEL NETWORK', 78);
  g.font = '800 27px "Mona Sans","Inter",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.letterSpacing = '2px';
  g.fillText('DELIVERED', 0, 2);
  g.letterSpacing = '1px';
  g.font = '600 12px ui-monospace,Menlo,monospace';
  g.fillText('09:05 · SIGNED FOR', 0, 26);
  for (const s of [-1, 1]) {
    g.save();
    g.translate(18 * s, -52);
    g.rotate(Math.PI / 4);
    g.fillRect(-4, -4, 8, 8);
    g.restore();
  }
  const r = rand(404);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 170; i++) {
    g.globalAlpha = 0.3 + r() * 0.45;
    g.beginPath(); g.arc((r() - 0.5) * S, (r() - 0.5) * S, 0.6 + r() * 1.7, 0, Math.PI * 2); g.fill();
  }
  return cv;
}

function buildSprites() {
  stamps = [makeStamp('PACKED', 27), makeStamp('SHIPPED', 27), makeStamp('OUT FOR DELIVERY', 25)];
  seal = makeSeal();
}

function slamState(t, at) {
  if (t < at) return null;
  const k = clamp((t - at) / 0.34, 0, 1);
  const e = 1 - Math.pow(1 - k, 3);
  return { s: 1.7 - 0.7 * e, a: Math.min(1, k * 3), e };
}

function drawStamped(cv, cx, cy, rot0, at, big) {
  const st = slamState(t0 === null ? 0 : (performance.now() - t0) / 1000, at);
  if (!st) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(((rot0 + (1 - st.e) * 4) * Math.PI) / 180);
  const sc = big ? st.s * 1.12 : st.s;
  ctx.scale(sc, sc);
  ctx.globalAlpha = st.a;
  ctx.shadowColor = 'rgba(60,30,10,0.28)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(cv, -cv.width / 2, -cv.height / 2);
  ctx.restore();
}

function vanState(t) {
  let i = 0;
  while (i < DRIVE.length && t > DRIVE[i][1]) i++;
  if (i >= DRIVE.length) return { x: STOP_X[4], driving: false };
  const [a, b] = DRIVE[i];
  if (t < a) return { x: STOP_X[i], driving: false };
  const k = (t - a) / (b - a);
  const e = k * k * (3 - 2 * k);
  return { x: STOP_X[i] + (STOP_X[i + 1] - STOP_X[i]) * e, driving: true };
}

function drawVan(t) {
  const st = vanState(t);
  const bob = st.driving ? Math.abs(Math.sin(t * 26)) * 2.4 : Math.sin(t * 2.2) * 0.7;
  ctx.save();
  ctx.translate(st.x, 441 - bob);
  ctx.fillStyle = 'rgba(60,40,10,0.16)';
  ctx.beginPath(); ctx.ellipse(27, 33, 32, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.beginPath(); ctx.roundRect(0, 4, 40, 22, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(40, 12, 14, 14, 2); ctx.fill();
  ctx.fillStyle = '#c9d2e4';
  ctx.beginPath(); ctx.roundRect(44, 15, 8, 7, 1.5); ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(0, 18, 40, 3);
  ctx.font = '800 9px "Inter",sans-serif';
  ctx.fillStyle = '#f2ede0';
  ctx.textAlign = 'left';
  ctx.fillText('SP', 8, 16);
  for (const wx of [11, 44]) {
    ctx.fillStyle = '#14161c';
    ctx.beginPath(); ctx.arc(wx, 30, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9cbd2';
    ctx.beginPath(); ctx.arc(wx, 30, 2.8, 0, Math.PI * 2); ctx.fill();
    if (st.driving) {
      const a = t * 14;
      ctx.strokeStyle = '#8a8f9a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(a) * 5.4, 30 + Math.sin(a) * 5.4);
      ctx.lineTo(wx - Math.cos(a) * 5.4, 30 - Math.sin(a) * 5.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function reachedCount(t) {
  let n = 1;
  for (const s of SLAM) if (t >= s) n++;
  if (t >= SEAL_AT) n++;
  return n;
}

function barcode(x, y, w, h) {
  const r = rand(91);
  let bx = x;
  ctx.fillStyle = NAVY;
  while (bx < x + w - 4) {
    const bw = 2 + r() * 4.5;
    ctx.fillRect(bx, y, bw, h);
    bx += bw + 1.6 + r() * 3;
  }
  T('SP·4482·UKM', x + w / 2, y + h + 16, '500 10px ui-monospace,Menlo,monospace', '#6b5f45', 'center');
}

function render(nowMs) {
  if (t0 === null) return;
  const t = (nowMs - t0) / 1000;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#e9dcb4';
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(u * DPR, 0, 0, u * DPR, ox * DPR, oy * DPR);

  // paper tone: punched holes and darkened edges
  for (const hx of [600, 680]) {
    ctx.fillStyle = '#d7c69c';
    ctx.beginPath(); ctx.arc(hx, 26, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,20,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(hx, 26, 8, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(90,60,20,0.06)';
  ctx.fillRect(0, 0, 1280, 10);
  ctx.fillRect(0, 710, 1280, 10);
  ctx.fillRect(0, 0, 10, 720);
  ctx.fillRect(1270, 0, 10, 720);

  // masthead
  ctx.fillStyle = NAVY;
  ctx.beginPath(); ctx.roundRect(64, 56, 158, 44, 6); ctx.fill();
  T('SWIFTPOST', 143, 85, '800 20px "Mona Sans","Inter",sans-serif', '#f2ede0', 'center');
  T('Progress Docket', 246, 98, '800 56px "Mona Sans","Inter",sans-serif', '#26211a');
  T('Swiftpost parcel network · ceramic glaze study, edition of 30', 248, 126, '400 15px ui-monospace,Menlo,monospace', '#6b5f45');
  T('DOCKET SP-4482', 1216, 76, '600 15px ui-monospace,Menlo,monospace', '#26211a', 'right');
  T('C.O.D. PAID · 3 ITEMS', 1216, 98, '400 13px ui-monospace,Menlo,monospace', '#6b5f45', 'right');
  barcode(950, 110, 230, 36);
  rule(64, 172, 1152);

  // addresses
  ctx.letterSpacing = '2px';
  T('FROM', 64, 208, '600 12px "Mona Sans","Inter",sans-serif', '#8a7a54');
  T('TO', 620, 208, '600 12px "Mona Sans","Inter",sans-serif', '#8a7a54');
  ctx.letterSpacing = '0px';
  T('Kiln & Co. Ceramics', 64, 236, '600 20px "Inter",sans-serif', '#26211a');
  T('Stoke Wharf, N.4', 64, 262, '400 16px "Inter",sans-serif', '#4a4132');
  T('B. Alvarez', 620, 236, '600 20px "Inter",sans-serif', '#26211a');
  T('14 Aldermist Row', 620, 262, '400 16px "Inter",sans-serif', '#4a4132');

  // rail
  ctx.strokeStyle = '#57503c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(100, RAIL_Y); ctx.lineTo(1180, RAIL_Y); ctx.stroke();
  const n = reachedCount(t);
  for (let i = 0; i < 5; i++) {
    const reached = i < n;
    const x = STOP_X[i];
    ctx.strokeStyle = '#57503c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, RAIL_Y, 12, 0, Math.PI * 2); ctx.stroke();
    if (reached) {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(x, RAIL_Y, 7.5, 0, Math.PI * 2); ctx.fill();
    }
    const fillAt = i === 0 ? 0 : i < 4 ? SLAM[i - 1] : SEAL_AT;
    const d = t - fillAt;
    if (d > 0 && d < 0.5) {
      ctx.strokeStyle = `rgba(179,32,42,${0.6 * (1 - d / 0.5)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x, RAIL_Y, 12 + d * 44, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.letterSpacing = '1.5px';
    T(STOPS[i], x, 508, '600 12.5px "Mona Sans","Inter",sans-serif', reached ? '#4a4132' : '#a3946e', 'center');
    ctx.letterSpacing = '0px';
    T(reached ? STOP_TIMES[i] : '— —', x, 530, '500 14px ui-monospace,Menlo,monospace', reached ? INK : '#a3946e', 'center');
  }

  // stamps above the rail
  drawStamped(stamps[0], 370, 392, -7, SLAM[0], false);
  drawStamped(stamps[1], 640, 392, 5, SLAM[1], false);
  drawStamped(stamps[2], 910, 392, -4, SLAM[2], false);
  // delivered seal
  if (t >= SEAL_AT) {
    const st = slamState(t, SEAL_AT);
    ctx.save();
    ctx.translate(1112, 282);
    ctx.rotate(((-9 + (1 - st.e) * 6) * Math.PI) / 180);
    ctx.scale(st.s * 1.05, st.s * 1.05);
    ctx.globalAlpha = st.a;
    ctx.shadowColor = 'rgba(60,30,10,0.3)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    ctx.drawImage(seal, -108, -108);
    ctx.restore();
  }

  drawVan(t);

  // signature
  ctx.letterSpacing = '2px';
  T('SIGNED FOR BY', 935, 564, '600 11px "Mona Sans","Inter",sans-serif', '#8a7a54');
  ctx.letterSpacing = '0px';
  const sk = clamp((t - SIG_AT) / SIG_SPAN, 0, 1);
  if (sk > 0) {
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    const total = Math.floor(sk * sigPts.length);
    for (let i = 0; i < total; i++) {
      const [px, py] = sigPts[i];
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }

  // footer
  const last = STOPS[n - 1];
  T(`LAST SCAN ${STOP_TIMES[n - 1]} · ${last}`, 64, 622, '500 13px ui-monospace,Menlo,monospace', '#8a7a54');
  rule(64, 636, 1152);
  T('CERAMIC GLAZE STUDY · WOOL THROW · OAK TRAY', 64, 670, '500 14px "Inter",sans-serif', '#4a4132');
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(1088, 648, 58, 26, 4); ctx.fill();
  T('PAID', 1117, 666, '800 14px "Mona Sans","Inter",sans-serif', '#f2ede0', 'center');
  T('£84.00', 1216, 670, '800 22px "Mona Sans","Inter",sans-serif', NAVY, 'right');
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
document.fonts.ready.then(() => {
  layout();
  buildSprites();
  t0 = performance.now();
  render(t0);
  requestAnimationFrame(frame);
});
