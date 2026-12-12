/**
 * Thermal kiosk printer on one canvas, driven purely by the clock. The paper strip feeds out
 * of the slot with a gentle curl while items print line by line, the bold TOTAL lands, the
 * perforation snaps and the receipt flutters down while a stub drops and the next order
 * starts feeding. Every frame is a function of the loop time plus a small stateless fall.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.0; // seconds in one print-tear loop
const T_TEAR = 2.7; // when the perforation snaps
const T_STUB = 3.4; // when the stub appears at the slot and lets go
const T_NEW = 3.6; // when the next order starts feeding
const G_FALL = 1400; // px/s^2 the torn receipt falls
const G_STUB = 1400; // px/s^2 the stub falls
const PAPER_W = 236; // paper width in px at 720p
const LINE_H = 22; // px between printed lines at 720p
const CURL = 66; // px of sideways curl at 720p
const CURL_REF = 430; // strip length the curl is normalized against
const ITEMS = [
  { text: 'OAT LATTE', amt: '4.50', t: 0.3 },
  { text: 'FLAT WHITE', amt: '3.80', t: 0.48 },
  { text: 'CROISSANT', amt: '3.20', t: 0.66 },
  { text: 'ALMOND DANISH', amt: '4.10', t: 0.84 },
  { text: 'SPARKLING WATER', amt: '2.40', t: 1.02 },
  { text: 'LEMON TART', amt: '3.00', t: 1.2 },
  { text: 'CHAI LATTE', amt: '4.20', t: 1.32 },
];
const LINES = [
  { text: 'MERIDIAN KIOSK', t: -2, bold: true, center: true },
  { text: 'ORDER #214 \u00b7 12 DEC 14:02', t: -2, center: true },
  { text: '------------------------', t: -2 },
  ...ITEMS,
  { text: '------------------------', t: 1.42 },
  { text: 'GIFT BOX', amt: '3.00', t: 1.48 },
  { text: 'TOTAL', amt: '$25.20', t: 1.58, big: true },
  { text: 'CARD \u00b7\u00b7\u00b7\u00b7 7plt', t: 1.72 },
  { text: 'THANK YOU \u2014 SEE YOU SOON', t: 1.82, center: true },
];
const NEW_LINES = [
  { text: 'MERIDIAN KIOSK', t: 3.6, bold: true, center: true },
  { text: 'ORDER #215 \u00b7 TAKEAWAY', t: 3.9, center: true },
  { text: '------------------------', t: 4.2 },
  { text: 'FLAT WHITE', amt: '3.80', t: 4.55 },
  { text: 'CORTADO', amt: '3.10', t: 4.85 },
  { text: 'SESAME BAGEL', amt: '3.60', t: 5.15 },
  { text: 'HOT MATCHA', amt: '4.20', t: 5.45 },
];
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = 'Inter Var, system-ui, sans-serif';
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');

let w = 1;
let h = 1;
let u = 1;

function layout() {
  w = window.innerWidth;
  h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = h / 720;
}
layout();
window.addEventListener('resize', layout);

function geometry() {
  const counterY = h * 0.84;
  const bw = Math.min(400 * u, w * 0.3);
  const bh = 200 * u;
  const cx = w * 0.66;
  const boxX = cx - bw / 2;
  const boxY = counterY - bh - 26 * u;
  return { counterY, bw, bh, cx, boxX, boxY, sx: cx, sy: boxY + 30 * u };
}

function lineH(line) {
  return line.big ? LINE_H * 1.5 : LINE_H;
}

function stripLength(lines, now) {
  let len = 20 * u + 10 * u;
  for (const line of lines) {
    if (now >= line.t) len += lineH(line) * u;
  }
  return len;
}

function centerX(s, baseX, t) {
  const q = Math.min(1, s / (CURL_REF * u));
  return baseX + CURL * u * (q ** 1.8) + Math.sin(t * 0.8 + s * 0.012) * 2.5 * u * q;
}

function paperPath(baseX, sy, len, t) {
  const n = 22;
  const half = PAPER_W * u * 0.5;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const s = (len * i) / n;
    const x = centerX(s, baseX, t) - half;
    if (i === 0) ctx.moveTo(x, sy - s);
    else ctx.lineTo(x, sy - s);
  }
  for (let i = n; i >= 0; i--) {
    const s = (len * i) / n;
    ctx.lineTo(centerX(s, baseX, t) + half, sy - s);
  }
  ctx.closePath();
}

function drawPerforation(baseX, sy, s, t) {
  const half = PAPER_W * u * 0.5;
  const y = sy - s;
  ctx.beginPath();
  const teeth = 11;
  for (let i = 0; i <= teeth; i++) {
    const x = centerX(s, baseX, t) - half + ((2 * half) / teeth) * i;
    const yy = y + (i % 2 === 0 ? -3 * u : 3 * u);
    if (i === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.strokeStyle = 'rgba(90, 80, 62, 0.4)';
  ctx.lineWidth = 1.4 * u;
  ctx.stroke();
}

function drawStrip(baseX, sy, lines, now, t) {
  const len = stripLength(lines, now);
  paperPath(baseX, sy, len, t);
  ctx.fillStyle = '#fbf7ec';
  ctx.fill();
  ctx.save();
  paperPath(baseX, sy, len, t);
  ctx.clip();
  const half = PAPER_W * u * 0.5;
  const g = ctx.createLinearGradient(baseX - half, 0, baseX + half + CURL * u, 0);
  g.addColorStop(0, 'rgba(96, 84, 60, 0.16)');
  g.addColorStop(0.3, 'rgba(96, 84, 60, 0)');
  g.addColorStop(0.85, 'rgba(96, 84, 60, 0.08)');
  g.addColorStop(1, 'rgba(96, 84, 60, 0.2)');
  ctx.fillStyle = g;
  ctx.fillRect(baseX - half - 4, sy - len - 10, PAPER_W * u + CURL * u + 12, len + 20);
  ctx.restore();

  const printed = lines.filter((line) => now >= line.t);
  let below = 0;
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < printed.length; i++) {
    const line = printed[i];
    below += lineH(line) * u;
    const sMid = len - 12 * u - below + (lineH(line) * u) / 2;
    const y = sy - sMid;
    const x = centerX(sMid, baseX, t);
    const fresh = clamp01((now - line.t) / 0.12);
    if (line.big) {
      ctx.fillStyle = '#34302a';
      ctx.fillRect(x - half + 10 * u, y - 15 * u, PAPER_W * u - 20 * u, 21 * u);
      ctx.fillStyle = '#fbf7ec';
    } else {
      ctx.fillStyle = `rgba(52, 48, 44, ${0.55 + 0.33 * fresh})`;
    }
    ctx.font = line.big
      ? `700 ${Math.round(18 * u)}px ${SANS}`
      : `${line.bold ? 700 : 500} ${Math.round(12.5 * u)}px ${MONO}`;
    if (line.center) {
      ctx.textAlign = 'center';
      ctx.fillText(line.text, x, y);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(line.text, x - half + 12 * u, y);
      if (line.amt) {
        ctx.textAlign = 'right';
        ctx.fillText(line.amt, x + half - 12 * u, y);
      }
    }
  }
  drawPerforation(baseX, sy, len, t);
  return len;
}

function drawPrinter(geo, t) {
  const { counterY, bw, bh, cx, boxX, boxY } = geo;
  const g = ctx.createLinearGradient(0, 0, 0, counterY);
  g.addColorStop(0, '#f1ece2');
  g.addColorStop(0.7, '#eae3d4');
  g.addColorStop(1, '#e2dac9');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, counterY);
  const glow = ctx.createRadialGradient(w * 0.3, h * 0.05, 10, w * 0.3, h * 0.05, h);
  glow.addColorStop(0, 'rgba(255, 253, 246, 0.5)');
  glow.addColorStop(1, 'rgba(255, 253, 246, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, counterY);

  // dark tiled splashback behind the printer, so the growing strip reads against it
  const tileX = w * 0.44;
  const tileY = h * 0.06;
  const tile = ctx.createLinearGradient(0, tileY, 0, counterY);
  tile.addColorStop(0, '#4d5c62');
  tile.addColorStop(1, '#3a464b');
  ctx.fillStyle = tile;
  ctx.beginPath();
  ctx.roundRect(tileX, tileY, w * 0.44, counterY - tileY, 10 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 30, 34, 0.5)';
  ctx.lineWidth = 2 * u;
  for (let y = tileY + 44 * u; y < counterY; y += 44 * u) {
    ctx.beginPath();
    ctx.moveTo(tileX, y);
    ctx.lineTo(tileX + w * 0.44, y);
    ctx.stroke();
  }
  for (let x = tileX + 56 * u; x < tileX + w * 0.44; x += 56 * u) {
    ctx.beginPath();
    ctx.moveTo(x, tileY);
    ctx.lineTo(x, counterY);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(tileX, tileY, w * 0.44, counterY - tileY, 10 * u);
  ctx.stroke();

  const wood = ctx.createLinearGradient(0, counterY, 0, h);
  wood.addColorStop(0, '#8a6647');
  wood.addColorStop(0.08, '#6e5138');
  wood.addColorStop(1, '#4d3826');
  ctx.fillStyle = wood;
  ctx.fillRect(0, counterY, w, h - counterY);
  ctx.fillStyle = 'rgba(255, 232, 200, 0.35)';
  ctx.fillRect(0, counterY, w, 2);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, counterY + 14 * u, bw * 0.62, 12 * u, 0, 0, TAU);
  ctx.fill();

  const body = ctx.createLinearGradient(boxX, boxY, boxX + bw, boxY + bh);
  body.addColorStop(0, '#3a5e58');
  body.addColorStop(0.55, '#2e4a45');
  body.addColorStop(1, '#233a36');
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, bw, bh, 16 * u);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, bw, bh * 0.22, 16 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 28, 26, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // paper slot
  ctx.beginPath();
  ctx.roundRect(cx - bw * 0.36, boxY + 22 * u, bw * 0.72, 16 * u, 8 * u);
  ctx.fillStyle = '#12201d';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 247, 236, 0.85)';
  ctx.fillRect(cx - bw * 0.36, boxY + 20 * u, bw * 0.72, 2.5 * u);

  // panel: LED, buttons, brand
  const ledY = boxY + bh * 0.55;
  ctx.beginPath();
  ctx.arc(boxX + 26 * u, ledY, 5 * u, 0, TAU);
  ctx.fillStyle = `rgba(122, 232, 152, ${0.45 + 0.4 * Math.sin(t * 2.4)})`;
  ctx.fill();
  ctx.font = `500 ${Math.round(9 * u)}px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(226, 240, 234, 0.75)';
  ctx.fillText('READY', boxX + 38 * u, ledY);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(cx + 10 * u + i * 26 * u, ledY, 9 * u, 0, TAU);
    ctx.fillStyle = '#20302d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.stroke();
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(226, 240, 234, 0.5)';
  ctx.font = `500 ${Math.round(10 * u)}px ${MONO}`;
  ctx.fillText('MERIDIAN TP-80', boxX + bw - 16 * u, boxY + bh - 18 * u);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = 'rgba(14, 24, 22, 0.55)';
    ctx.fillRect(boxX + 18 * u + i * 9 * u, boxY + bh - 26 * u, 5 * u, 12 * u);
  }
}

function updateState(now) {
  let label;
  if (now < 1.55) label = 'Printing items';
  else if (now < T_TEAR) label = 'Total ready';
  else if (now < T_NEW) label = 'Torn \u2014 handing over';
  else label = 'Next order feeding';
  stateEl.textContent = label;
}

let start = null;
function frame(now) {
  if (start === null) start = now;
  const t = (now - start) / 1000;
  const tc = t % LOOP;
  const geo = geometry();

  drawPrinter(geo, t);

  if (tc < T_TEAR) {
    drawStrip(geo.sx, geo.sy, LINES, tc, t);
  } else {
    const ft = tc - T_TEAR;
    const tearLen = stripLength(LINES, 1e3);
    const dy = 0.5 * G_FALL * u * ft * ft;
    const dx = Math.sin(ft * 4.2) * 26 * u * ft;
    const rot = 0.14 + Math.sin(ft * 5.1) * 0.12;
    const px = geo.sx + CURL * u * 0.5;
    const py = geo.sy - tearLen * 0.45;
    ctx.save();
    ctx.translate(px + dx, py + dy);
    ctx.rotate(rot);
    ctx.translate(-px, -py);
    drawStrip(geo.sx, geo.sy, LINES, 1e3, t);
    ctx.restore();

    // stub appears at the slot and lets go at once
    if (tc >= T_STUB) {
      const fs = tc - T_STUB;
      const sdy = 0.5 * G_STUB * u * fs * fs;
      drawStub(geo, sdy, 1 - clamp01((sdy - 50 * u) / (180 * u)), t);
    }
  }
  if (tc >= T_NEW) drawStrip(geo.sx, geo.sy, NEW_LINES, tc, t);

  updateState(tc);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function drawStub(geo, dy, alpha, t) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const len = 30 * u;
  paperPath(geo.sx, geo.sy + dy, len, t);
  ctx.fillStyle = '#fbf7ec';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 80, 62, 0.35)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(geo.sx - PAPER_W * u * 0.4, geo.sy + dy - len * 0.4);
  ctx.lineTo(geo.sx + PAPER_W * u * 0.4, geo.sy + dy - len * 0.4);
  ctx.stroke();
  ctx.restore();
}
