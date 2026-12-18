/**
 * MICR check reader — a self-running back-office hero. Every frame is a pure function of
 * the loop clock: the check feeds out of the feeder through the reader slot, the E-13B
 * routing line illuminates character by character while the display counts the verify and
 * the speaker pulses the read chirp, a PAID stamp falls, and the cleared check drops
 * through the gate into the accept tray with its amount posted.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.4;       // seconds for the full feed, verify, stamp and deliver cycle
const FEED_END = 3.0;   // second the check is seated at the read head
const SCAN_START = 3.0; // second the MICR scan begins
const SCAN_END = 4.6;   // second the last MICR character lights
const STAMP_AT = 4.75;  // second the PAID stamp starts falling
const STAMP_LAND = 5.3; // second the stamp is seated
const DROP_AT = 5.55;   // second the gate opens and the check drops
const DROP_END = 6.05;  // second the check settles in the tray
const FADE_OUT = 9.0;   // second the check fades for the next pass
const AMOUNT = '$1,240.00';
const ROUTE = '021000021';
const ACCOUNT = '1040247';
const ITEM = '000247';
// ----------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = '"Inter Var", Inter, sans-serif';
const SERIF = '"Lora Var", Georgia, serif';

// E-13B-style block glyphs: bar segments on a 4x7 grid, "S" is the transit symbol.
const GLYPHS = {
  '0': [[0, 0, 4, 1], [0, 6, 4, 1], [0, 1, 1, 5], [3, 1, 1, 5]],
  '1': [[1, 0, 2, 1], [2, 1, 1, 5], [1, 6, 3, 1]],
  '2': [[0, 0, 4, 1], [3, 1, 1, 2], [0, 3, 4, 1], [0, 4, 1, 2], [0, 6, 4, 1]],
  '3': [[0, 0, 4, 1], [3, 1, 1, 5], [1, 3, 3, 1], [0, 6, 4, 1]],
  '4': [[0, 0, 1, 3], [0, 3, 4, 1], [3, 0, 1, 7]],
  '5': [[0, 0, 4, 1], [0, 1, 1, 2], [0, 3, 4, 1], [3, 4, 1, 2], [0, 6, 4, 1]],
  '6': [[0, 0, 4, 1], [0, 1, 1, 5], [0, 3, 4, 1], [3, 4, 1, 2], [0, 6, 4, 1]],
  '7': [[0, 0, 4, 1], [3, 1, 1, 6]],
  '8': [[0, 0, 4, 1], [0, 3, 4, 1], [0, 6, 4, 1], [0, 1, 1, 5], [3, 1, 1, 5]],
  '9': [[0, 0, 4, 1], [0, 3, 4, 1], [0, 6, 4, 1], [0, 1, 1, 2], [3, 1, 1, 5]],
  'S': [[0, 0, 4, 1], [0, 1, 1, 2], [3, 1, 1, 2], [0, 3, 4, 1], [1, 4, 2, 1]],
};
const BAND = ['S', ...ROUTE.split(''), 'S', ...ACCOUNT.split('')];
const GLYPH_N = BAND.length;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInQuad = (t) => t * t;

const G = {};
function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = Math.max(0.7, Math.min(1.25, Math.min(w / 1280, h / 720)));
  G.u = u; G.w = w; G.h = h;
  G.machine = { x0: 0.36 * w, x1: 0.945 * w, y0: 0.14 * h, y1: 0.66 * h };
  G.disp = { x0: G.machine.x0 + 26 * u, x1: G.machine.x1 - 26 * u, y0: 0.165 * h, y1: 0.267 * h };
  G.slot = { x0: 0.365 * w, x1: 0.885 * w, yC: 0.43 * h, half: 118 * u };
  G.gate = { x0: 0.52 * w, x1: 0.655 * w };
  G.feeder = { x0: 0.88 * w, x1: 0.961 * w, y0: 0.25 * h, y1: 0.61 * h };
  G.tray = { x0: 0.367 * w, x1: 0.938 * w, y0: 0.665 * h, y1: 0.885 * h };
  G.seatX = 0.585 * w;
  G.startX = 0.75 * w;
  G.landY = 0.755 * h;
  G.cw = 520 * u;
  G.ch = 220 * u;
  G.bg = ctx.createLinearGradient(0, 0, 0, h);
  G.bg.addColorStop(0, '#131820');
  G.bg.addColorStop(1, '#0a0d11');
  G.spot = ctx.createRadialGradient(0.66 * w, 0.4 * h, 0, 0.66 * w, 0.4 * h, 0.55 * w);
  G.spot.addColorStop(0, 'rgba(44, 56, 72, 0.5)');
  G.spot.addColorStop(1, 'rgba(44, 56, 72, 0)');
}

function drawMachine() {
  const u = G.u, m = G.machine;
  ctx.beginPath();
  ctx.roundRect(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0, 14 * u);
  ctx.fillStyle = '#161b23';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.fillRect(m.x0 + 14 * u, m.y0 + 6 * u, m.x1 - m.x0 - 28 * u, 2);
  ctx.fillStyle = '#0e1116';
  ctx.fillRect(m.x0 + 40 * u, m.y1, 30 * u, 10 * u);
  ctx.fillRect(m.x1 - 70 * u, m.y1, 30 * u, 10 * u);
  ctx.fillStyle = '#55606e';
  ctx.font = `500 ${9 * u}px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('CF-500 · DOC READER', m.x1 - 18 * u, m.y1 - 12 * u);
  ctx.textAlign = 'left';
}

function drawDisplay(t, litAbs, nowS) {
  const u = G.u, d = G.disp;
  ctx.beginPath();
  ctx.roundRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0, 8 * u);
  ctx.fillStyle = '#0a0f0d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  let l1 = 'FEEDING';
  const scanning = t >= SCAN_START && t < SCAN_END;
  if (scanning) {
    l1 = `VERIFY SEG ${String(Math.min(GLYPH_N, Math.ceil(litAbs))).padStart(2, '0')}/${GLYPH_N}`;
  } else if (t >= SCAN_END && t < STAMP_LAND + 0.2) {
    l1 = 'MATCH · POSTING';
  } else if (t >= STAMP_LAND + 0.2) {
    l1 = `POSTED ${AMOUNT}`;
  }

  ctx.font = `700 ${15 * u}px ${MONO}`;
  ctx.fillStyle = '#ffd27d';
  ctx.textBaseline = 'alphabetic';
  const tx = d.x0 + 18 * u;
  const ty = d.y0 + 32 * u;
  ctx.fillText(l1, tx, ty);
  if (scanning && Math.floor(nowS * 2.6) % 2 === 0) {
    ctx.fillRect(tx + ctx.measureText(l1).width + 6 * u, ty - 13 * u, 8 * u, 14 * u);
  }
  ctx.font = `500 ${10.5 * u}px ${MONO}`;
  ctx.fillStyle = '#5f8a6a';
  ctx.fillText('NIGHT BATCH · ITEM 000247 · E-13B', tx, d.y0 + 56 * u);

  const ledY = d.y0 + 26 * u;
  const leds = [
    [d.x1 - 78 * u, '#5eea7a', 1],
    [d.x1 - 52 * u, '#ffc247', scanning ? (Math.sin(nowS * 14) > 0 ? 1 : 0.25) : 0.18],
    [d.x1 - 26 * u, '#5eea7a', t >= DROP_END ? 1 : 0.15],
  ];
  for (const [lx, col, a] of leds) {
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(lx, ledY, 5 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const sx = d.x1 - 26 * u;
  const sy = d.y0 + 58 * u;
  ctx.fillStyle = '#3d4a41';
  ctx.beginPath();
  ctx.moveTo(sx - 8 * u, sy - 3 * u);
  ctx.lineTo(sx - 3 * u, sy - 3 * u);
  ctx.lineTo(sx + 2 * u, sy - 8 * u);
  ctx.lineTo(sx + 2 * u, sy + 8 * u);
  ctx.lineTo(sx - 3 * u, sy + 3 * u);
  ctx.lineTo(sx - 8 * u, sy + 3 * u);
  ctx.closePath();
  ctx.fill();
  if (scanning) {
    const pulse = Math.pow(1 - (litAbs % 1), 2);
    ctx.strokeStyle = '#ffc247';
    for (let i = 1; i <= 2; i++) {
      ctx.globalAlpha = (0.3 + 0.7 * pulse) * (1 - (i - 1) * 0.45);
      ctx.lineWidth = 1.6 * u;
      ctx.beginPath();
      ctx.arc(sx + 2 * u, sy, (5 + i * 5) * u, -Math.PI / 3, Math.PI / 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawSlotOpen() {
  const u = G.u, s = G.slot;
  ctx.fillStyle = '#04060a';
  ctx.fillRect(s.x0, s.yC - s.half, s.x1 - s.x0, s.half * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(s.x0, s.yC - s.half, s.x1 - s.x0, 10 * u);
  ctx.fillRect(s.x0, s.yC + s.half - 10 * u, s.x1 - s.x0, 10 * u);
}

function drawGateFlap(t) {
  const a = 1 - clamp01((t - (DROP_AT - 0.08)) / 0.16);
  if (a <= 0) return;
  const u = G.u;
  ctx.globalAlpha = a;
  ctx.fillStyle = '#232b37';
  ctx.fillRect(G.gate.x0, G.slot.yC + G.slot.half - 12 * u, G.gate.x1 - G.gate.x0, 12 * u);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let x = G.gate.x0 + 8 * u; x < G.gate.x1; x += 14 * u) {
    ctx.beginPath();
    ctx.moveTo(x, G.slot.yC + G.slot.half - 12 * u);
    ctx.lineTo(x + 6 * u, G.slot.yC + G.slot.half);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawScanGlow(scanning, pulse) {
  if (!scanning) return;
  const u = G.u;
  const g = ctx.createRadialGradient(G.seatX, G.slot.yC, 0, G.seatX, G.slot.yC, 280 * u);
  g.addColorStop(0, `rgba(255, 178, 71, ${0.1 + 0.08 * pulse})`);
  g.addColorStop(1, 'rgba(255, 178, 71, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(G.slot.x0, G.slot.yC - G.slot.half, G.slot.x1 - G.slot.x0, G.slot.half * 2);
}

function drawTrayBack() {
  const u = G.u, r = G.tray;
  ctx.beginPath();
  ctx.roundRect(r.x0, r.y0, r.x1 - r.x0, (r.y1 - r.y0) * 0.58, 10 * u);
  ctx.fillStyle = '#10141a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const slabs = [[-0.025, '#e2dbc4'], [0.02, '#efe8d4'], [-0.05, '#d8d0b8']];
  slabs.forEach(([ro, col], i) => {
    ctx.save();
    ctx.translate(r.x1 - 128 * u + i * 5 * u, r.y0 + (r.y1 - r.y0) * 0.42 - i * 7 * u);
    ctx.rotate(ro);
    ctx.beginPath();
    ctx.roundRect(-95 * u, -6 * u, 190 * u, 12 * u, 3 * u);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.stroke();
    ctx.restore();
  });
}

function drawTrayFront() {
  const u = G.u, r = G.tray;
  const y0 = r.y0 + (r.y1 - r.y0) * 0.62;
  ctx.beginPath();
  ctx.roundRect(r.x0, y0, r.x1 - r.x0, r.y1 - y0, [0, 0, 10 * u, 10 * u]);
  ctx.fillStyle = '#1c232d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#6b7684';
  ctx.font = `500 ${9.5 * u}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = `${3 * u}px`;
  ctx.fillText('ACCEPT', (r.x0 + r.x1) / 2, y0 + (r.y1 - y0) * 0.5);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawLips() {
  const u = G.u, s = G.slot;
  ctx.fillStyle = '#1e2530';
  ctx.beginPath();
  ctx.roundRect(s.x0, s.yC - s.half - 7 * u, s.x1 - s.x0, 14 * u, 7 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(s.x0, s.yC + s.half - 7 * u, G.gate.x0 - s.x0, 14 * u, 7 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(G.gate.x1, s.yC + s.half - 7 * u, s.x1 - G.gate.x1, 14 * u, 7 * u);
  ctx.fill();
}

function drawFeeder() {
  const u = G.u, f = G.feeder;
  ctx.beginPath();
  ctx.roundRect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, 10 * u);
  ctx.fillStyle = '#171d26';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#04060a';
  ctx.fillRect(f.x0, G.slot.yC - G.slot.half + 4 * u, 16 * u, G.slot.half * 2 - 8 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(f.x0 + 40 * u, f.y0 + 28 * u + i * 22 * u, f.x1 - f.x0 - 60 * u, 4 * u);
  }
  ctx.fillStyle = '#55606e';
  ctx.font = `500 ${9 * u}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = `${2 * u}px`;
  ctx.fillText('FEED', (f.x0 + f.x1) / 2, f.y1 - 12 * u);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawCheck(t, litAbs, alpha) {
  const u = G.u, cw = G.cw, ch = G.ch;
  let cx = G.seatX;
  let cy = G.slot.yC;
  let rot = 0;
  let sy = 1;
  let stampD = 0;
  if (t < FEED_END) cx = lerp(G.startX, G.seatX, easeInOutCubic(t / FEED_END));
  if (t >= STAMP_AT) stampD = clamp01((t - STAMP_AT) / (STAMP_LAND - STAMP_AT));
  if (t >= DROP_AT) {
    const q = clamp01((t - DROP_AT) / (DROP_END - DROP_AT));
    const e = easeInOutCubic(q);
    cy = lerp(G.slot.yC, G.landY, e);
    if (q >= 0.45) sy = lerp(1, 0.62, clamp01((q - 0.45) / 0.4));
    rot = 0.045 * e;
    if (t > DROP_END && t < 6.25) {
      const b = clamp01((t - DROP_END) / 0.18);
      cy -= Math.sin(b * Math.PI) * 5 * u * (1 - b);
    }
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(1, sy);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 26 * u;
  ctx.shadowOffsetY = 12 * u;
  ctx.beginPath();
  ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 9 * u);
  ctx.fillStyle = '#f6f0df';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#cfc7ae';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-cw / 2 + 0.5, -ch / 2 + 0.5, cw - 1, ch - 1, 9 * u);
  ctx.stroke();

  const L = -cw / 2 + 24 * u;
  const R = cw / 2 - 24 * u;
  const T = -ch / 2;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#26221a';
  ctx.font = `700 ${13 * u}px ${SANS}`;
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.fillText('COMMUNITY FIRST BANK', L, T + 30 * u);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#8d8571';
  ctx.font = `500 ${9.5 * u}px ${SANS}`;
  ctx.fillText('MAIN & LAUREL · SPRINGFIELD', L, T + 46 * u);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#26221a';
  ctx.font = `600 ${13 * u}px ${MONO}`;
  ctx.fillText(ITEM, R, T + 30 * u);
  ctx.strokeStyle = '#b9b099';
  ctx.strokeRect(R - 74 * u, T + 40 * u, 74 * u, 26 * u);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4b4636';
  ctx.font = `500 ${11 * u}px ${MONO}`;
  ctx.fillText('12 / 18', R - 37 * u, T + 57 * u);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8d8571';
  ctx.font = `600 ${8.5 * u}px ${SANS}`;
  ctx.fillText('PAY TO THE ORDER OF', L, T + 66 * u);
  ctx.fillStyle = '#26221a';
  ctx.font = `italic 500 ${19 * u}px ${SERIF}`;
  ctx.fillText('Harborworks Print Co.', L, T + 92 * u);
  ctx.strokeStyle = '#9a917b';
  ctx.beginPath();
  ctx.moveTo(L, T + 100 * u);
  ctx.lineTo(L + 268 * u, T + 100 * u);
  ctx.stroke();
  ctx.strokeStyle = '#9a917b';
  ctx.strokeRect(cw / 2 - 122 * u, T + 58 * u, 98 * u, 34 * u);
  ctx.fillStyle = '#26221a';
  ctx.font = `600 ${14 * u}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(AMOUNT, cw / 2 - 73 * u, T + 80 * u);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#4b4636';
  ctx.font = `italic 400 ${11 * u}px ${SERIF}`;
  ctx.fillText('One thousand two hundred forty and 00/100', L, T + 120 * u);
  ctx.fillStyle = '#8d8571';
  ctx.font = `600 ${8.5 * u}px ${SANS}`;
  ctx.fillText('MEMO', L, ch / 2 - 72 * u);
  ctx.font = `italic 400 ${11 * u}px ${SERIF}`;
  ctx.fillText('invoice 88', L + 4 * u, ch / 2 - 56 * u);
  ctx.strokeStyle = '#b9b099';
  ctx.beginPath();
  ctx.moveTo(L, ch / 2 - 52 * u);
  ctx.lineTo(L + 170 * u, ch / 2 - 52 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.8)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(cw / 2 - 200 * u, ch / 2 - 56 * u);
  ctx.bezierCurveTo(cw / 2 - 172 * u, ch / 2 - 76 * u, cw / 2 - 152 * u, ch / 2 - 32 * u, cw / 2 - 122 * u, ch / 2 - 54 * u);
  ctx.bezierCurveTo(cw / 2 - 102 * u, ch / 2 - 68 * u, cw / 2 - 92 * u, ch / 2 - 42 * u, cw / 2 - 64 * u, ch / 2 - 50 * u);
  ctx.stroke();

  const bandTop = ch / 2 - 46 * u;
  const cellW = 22 * u;
  const cellH = 32 * u;
  const bandX0 = -232 * u;
  for (let gi = 0; gi < BAND.length; gi++) {
    const lit = clamp01(litAbs - gi);
    const segs = GLYPHS[BAND[gi]];
    const litCount = lit * segs.length;
    for (let j = 0; j < segs.length; j++) {
      const s = segs[j];
      const on = j < litCount;
      if (on) {
        ctx.shadowColor = '#ffb247';
        ctx.shadowBlur = 9 * u;
        ctx.fillStyle = litCount - j < 1 ? '#ffe2a8' : '#d97f1f';
      } else {
        ctx.fillStyle = '#b0a892';
      }
      ctx.fillRect(
        bandX0 + gi * (cellW + 4 * u) + s[0] * (cellW / 4),
        bandTop + s[1] * (cellH / 7),
        s[2] * (cellW / 4) + 0.6,
        s[3] * (cellH / 7) + 0.6
      );
      if (on) ctx.shadowBlur = 0;
    }
  }
  if (t >= SCAN_START && t < SCAN_END) {
    const hx = bandX0 + (litAbs / GLYPH_N) * (BAND.length * (cellW + 4 * u) - 4 * u);
    const hy = bandTop + cellH + 4 * u;
    ctx.fillStyle = '#ffb247';
    ctx.beginPath();
    ctx.moveTo(hx - 5 * u, hy);
    ctx.lineTo(hx + 5 * u, hy);
    ctx.lineTo(hx, hy + 7 * u);
    ctx.closePath();
    ctx.fill();
  }

  if (stampD > 0) {
    const fall = easeInQuad(stampD);
    const ink = clamp01((stampD - 0.72) / 0.28);
    const squash = stampD >= 0.86 ? 1 + ((1 - stampD) / 0.14) * 0.08 : 1;
    ctx.save();
    ctx.translate(-80 * u, -6 * u - (1 - fall) * 170 * u);
    ctx.rotate(-0.12);
    ctx.scale(squash, squash);
    ctx.globalAlpha = alpha * ink * 0.88;
    ctx.strokeStyle = '#c8402e';
    ctx.lineWidth = 3.5 * u;
    ctx.beginPath();
    ctx.arc(0, 0, 58 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.arc(0, 0, 49 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c8402e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${26 * u}px ${SANS}`;
    ctx.fillText('PAID', 0, -6 * u);
    ctx.font = `600 ${9 * u}px ${MONO}`;
    ctx.fillText('DEC 18 2026', 0, 16 * u);
    ctx.restore();
  }

  ctx.restore();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const nowS = nowMs / 1000;
  ctx.clearRect(0, 0, G.w, G.h);
  ctx.fillStyle = G.bg;
  ctx.fillRect(0, 0, G.w, G.h);
  ctx.fillStyle = G.spot;
  ctx.fillRect(0, 0, G.w, G.h);

  const scanning = t >= SCAN_START && t < SCAN_END;
  const litAbs = t < SCAN_START ? 0 : t >= SCAN_END ? GLYPH_N : clamp01((t - SCAN_START) / (SCAN_END - SCAN_START)) * GLYPH_N;
  const pulse = scanning ? Math.pow(1 - (litAbs % 1), 2) : 0;

  drawMachine();
  drawDisplay(t, litAbs, nowS);
  drawSlotOpen();
  drawGateFlap(t);
  drawTrayBack();
  drawScanGlow(scanning, pulse);
  const alpha = Math.min(clamp01(t / 0.35), 1 - clamp01((t - FADE_OUT) / 0.35));
  if (alpha > 0.01) drawCheck(t, litAbs, alpha);
  drawLips();
  drawFeeder();
  drawTrayFront();
}

layout();
render(performance.now());
window.addEventListener('resize', layout);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
