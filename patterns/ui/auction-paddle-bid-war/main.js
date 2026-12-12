/**
 * A live auction runs hot on one canvas, a pure function of the clock. Numbered paddles snap
 * up from the floor one after another, each raise flips the board's split-flap price upward
 * and sends bid slips into the air, then the gavel swings, strikes the velvet podium and a
 * SOLD stamp lands with a shockwave and a drift of paper slips before the room resets.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 5.8; // seconds in one lot cycle
const PRICES = [1200, 1500, 2000, 2750, 3500];
const BIDS = [ // paddle index, time of the raise, resulting price index
  { paddle: 1, t: 0.8, price: 1 },
  { paddle: 2, t: 1.25, price: 2 },
  { paddle: 0, t: 1.7, price: 3 },
  { paddle: 3, t: 2.15, price: 4 },
];
const T_ANTIC = 2.45; // gavel lifts back
const T_SWING = 2.6; // gavel swings in
const T_STRIKE = 2.78; // gavel hits the podium
const T_SOLD = 2.84; // SOLD stamp lands
const T_LOWER = 3.35; // paddles start lowering
const T_RESET = 4.7; // board wipes for the next lot
const PADDLE_NOS = [4, 12, 27, 33, 41, 58];
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = 'Inter Var, system-ui, sans-serif';
const SERIF = 'Lora Var, Georgia, serif';
const WIDE = 'Mona Sans Var, Inter Var, system-ui, sans-serif';
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ph = (t, t0, d) => clamp01((t - t0) / d);
const outCubic = (x) => 1 - (1 - x) ** 3;
const outBack = (x) => {
  const s = 1.9;
  const q = x - 1;
  return 1 + (s + 1) * (q ** 3) + s * (q ** 2);
};
const rand = (s) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const pound = (n) => '\u00a3' + Math.floor(n / 1000) + ',' + String(n % 1000).padStart(3, '0');

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bidEl = document.querySelector('[data-bid]');

const GAVEL = { rest: 2.42, lift: 2.18, hit: 2.86 };
let w = 1;
let h = 1;
let u = 1;
let slipsBuilt = false;
const SLIPS = [];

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

function boardBox() {
  return { bx: w * 0.36, by: h * 0.08, bw: w * 0.38, bh: h * 0.44 };
}
function gavelPivot() {
  return { px: w * 0.97, py: h * 0.4, len: w * 0.22 };
}
function strikePoint() {
  const { px, py, len } = gavelPivot();
  return { x: px + len * Math.cos(GAVEL.hit), y: py + len * Math.sin(GAVEL.hit) + 26 * u };
}

function priceIndex(tc) {
  let idx = 0;
  let at = -1;
  for (const b of BIDS) {
    if (tc >= b.t) {
      idx = b.price;
      at = Math.max(at, b.t);
    }
  }
  return { idx, at };
}

function gavelAngle(tc) {
  if (tc < T_ANTIC) return GAVEL.rest;
  if (tc < T_SWING) return GAVEL.rest + (GAVEL.lift - GAVEL.rest) * ph(tc, T_ANTIC, T_SWING - T_ANTIC);
  if (tc < T_STRIKE) return GAVEL.lift + (GAVEL.hit - GAVEL.lift) * ph(tc, T_SWING, T_STRIKE - T_SWING) ** 2;
  const q = (tc - T_STRIKE) / 0.55;
  return GAVEL.rest + (GAVEL.hit - GAVEL.rest) * Math.exp(-5 * q) * Math.cos(q * 16);
}

function buildSlips() {
  const { bx, by, bw, bh } = boardBox();
  const sp = strikePoint();
  SLIPS.length = 0;
  BIDS.forEach((b, bi) => {
    for (let k = 0; k < 4; k++) {
      const r1 = rand(bi * 7 + k * 13 + 1);
      const r2 = rand(bi * 11 + k * 17 + 2);
      SLIPS.push({
        s: r1 * 10,
        spawn: b.t + 0.08 + k * 0.1,
        x0: bx + r1 * bw,
        y0: by + bh * 0.75,
        vx: (r2 - 0.5) * 180,
        vy: -40 - r2 * 90,
      });
    }
  });
  for (let k = 0; k < 24; k++) {
    const r1 = rand(k * 5 + 41);
    const r2 = rand(k * 9 + 87);
    SLIPS.push({
      s: r1 * 10,
      spawn: T_SOLD + (k % 6) * 0.05,
      x0: sp.x + (r1 - 0.5) * 180 * u,
      y0: sp.y - 10 * u,
      vx: (r2 - 0.5) * 320,
      vy: -150 - r2 * 170,
    });
  }
  slipsBuilt = true;
}

function drawRoom() {
  const curtain = ctx.createLinearGradient(0, 0, 0, h * 0.8);
  curtain.addColorStop(0, '#5d1e22');
  curtain.addColorStop(1, '#381014');
  ctx.fillStyle = curtain;
  ctx.fillRect(0, 0, w, h * 0.8);
  for (let i = 0; i < 14; i++) {
    const a = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(i * 1.7));
    ctx.fillStyle = `rgba(12, 2, 4, ${a})`;
    ctx.fillRect((w / 14) * i, 0, w / 28, h * 0.8);
    ctx.fillStyle = `rgba(255, 190, 150, 0.05)`;
    ctx.fillRect((w / 14) * i + w / 28, 0, w / 56, h * 0.8);
  }
  ctx.fillStyle = 'rgba(212, 175, 116, 0.35)';
  ctx.fillRect(0, h * 0.8 - 3, w, 3);
  const floor = ctx.createLinearGradient(0, h * 0.8, 0, h);
  floor.addColorStop(0, '#1e130c');
  floor.addColorStop(1, '#0e0906');
  ctx.fillStyle = floor;
  ctx.fillRect(0, h * 0.8, w, h * 0.2);
  ctx.fillStyle = 'rgba(255, 213, 150, 0.05)';
  ctx.beginPath();
  ctx.ellipse(w * 0.6, h * 0.9, w * 0.3, h * 0.07, 0, 0, TAU);
  ctx.fill();
}

function drawBoard(tc) {
  const { bx, by, bw, bh } = boardBox();
  // brass frame + board
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.roundRect(bx + 8 * u, by + 10 * u, bw, bh, 10 * u);
  ctx.fill();
  const frame = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  frame.addColorStop(0, '#e8c47e');
  frame.addColorStop(0.5, '#a5793c');
  frame.addColorStop(1, '#6d4f22');
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 10 * u);
  ctx.fillStyle = frame;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(bx + 12 * u, by + 12 * u, bw - 24 * u, bh - 24 * u, 6 * u);
  ctx.fillStyle = '#1d3328';
  ctx.fill();

  const fade = 1 - ph(tc, T_RESET, 0.35);
  const next = ph(tc, T_RESET + 0.3, 0.35);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#d4af74';
  ctx.font = `italic 600 ${Math.round(22 * u)}px ${SERIF}`;
  ctx.fillText('Lot 47', bx + 30 * u, by + 52 * u);
  ctx.fillStyle = 'rgba(226, 236, 224, 0.85)';
  ctx.font = `600 ${Math.round(14 * u)}px ${SANS}`;
  ctx.fillText('P A I R   O F   B R O N Z E   H E R O N S', bx + 30 * u, by + 84 * u);

  // split-flap price
  const { idx, at } = priceIndex(tc);
  const digits = String(PRICES[idx]).padStart(4, '0');
  const prevIdx = Math.max(0, idx - 1);
  const prevDigits = String(PRICES[prevIdx]).padStart(4, '0');
  const cw = 54 * u;
  const ch = 76 * u;
  const total = cw * 4 + 3 * 4 * u + 48 * u;
  const x0 = bx + bw / 2 - total / 2 + 48 * u;
  const cy = by + bh * 0.52;
  ctx.fillStyle = '#d4af74';
  ctx.font = `600 ${Math.round(36 * u)}px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText('\u00a3', x0 - 48 * u, cy + 26 * u);
  for (let i = 0; i < 4; i++) {
    const q = ph(tc, at + i * 0.03, 0.16);
    const shown = q < 0.5 ? prevDigits[i] : digits[i];
    const x = x0 + i * (cw + 4 * u);
    ctx.beginPath();
    ctx.roundRect(x, cy - ch / 2, cw, ch, 6 * u);
    ctx.fillStyle = q > 0 && q < 1 ? '#54401f' : '#262019';
    ctx.fill();
    ctx.strokeStyle = '#4a3826';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.fillStyle = '#f2e6c8';
    ctx.font = `700 ${Math.round(44 * u)}px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shown, x + cw / 2, cy + 2);
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(x + cw, cy);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    if (q > 0 && q < 1) {
      ctx.beginPath();
      ctx.moveTo(x, cy - ch / 2 + q * ch);
      ctx.lineTo(x + cw, cy - ch / 2 + q * ch);
      ctx.strokeStyle = `rgba(255, 226, 170, ${0.55 * (1 - Math.abs(q - 0.5) * 2)})`;
      ctx.lineWidth = 2.5 * u;
      ctx.stroke();
    }
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(226, 236, 224, 0.6)';
  ctx.font = `500 ${Math.round(13 * u)}px ${MONO}`;
  const lastBid = BIDS.filter((b) => tc >= b.t).pop();
  ctx.fillText(
    lastBid ? `BIDS ${lastBid.price} \u00b7 PADDLE ${PADDLE_NOS[lastBid.paddle]}` : 'OPENING \u2014 \u00a31,200',
    bx + 30 * u,
    by + bh - 40 * u,
  );
  ctx.restore();

  if (next > 0.01) {
    ctx.globalAlpha = next;
    ctx.fillStyle = 'rgba(226, 236, 224, 0.7)';
    ctx.font = `600 ${Math.round(22 * u)}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('N E X T   \u2014   L O T   4 8', bx + bw / 2, by + bh / 2);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  // SOLD stamp
  const q = ph(tc, T_SOLD, 0.18);
  if (q > 0) {
    ctx.save();
    ctx.translate(bx + bw * 0.56, by + 64 * u);
    ctx.rotate(-0.12);
    const sc = 0.72 * (1.45 - 0.45 * outCubic(q));
    ctx.scale(sc, sc);
    ctx.globalAlpha = q;
    ctx.fillStyle = 'rgba(21, 39, 30, 0.9)';
    ctx.beginPath();
    ctx.roundRect(-160 * u, -53 * u, 320 * u, 106 * u, 12 * u);
    ctx.fill();
    ctx.strokeStyle = '#d24a34';
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.roundRect(-160 * u, -53 * u, 320 * u, 106 * u, 12 * u);
    ctx.stroke();
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.roundRect(-150 * u, -43 * u, 300 * u, 86 * u, 9 * u);
    ctx.stroke();
    ctx.fillStyle = '#d24a34';
    ctx.font = `800 ${Math.round(68 * u)}px ${WIDE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLD', 0, 4 * u);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

function drawPodium() {
  const x0 = w * 0.58;
  const x1 = w * 0.94;
  const topY = h * 0.54;
  const bottomY = h * 0.88;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse((x0 + x1) / 2, bottomY + 8 * u, (x1 - x0) * 0.55, 12 * u, 0, 0, TAU);
  ctx.fill();
  const face = ctx.createLinearGradient(0, topY, 0, bottomY);
  face.addColorStop(0, '#7d2a2e');
  face.addColorStop(1, '#43121a');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(x0, topY, x1 - x0, bottomY - topY, 8 * u);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const x = x0 + ((x1 - x0) / 9) * i;
    ctx.fillStyle = `rgba(12, 2, 4, ${0.1 + 0.12 * (0.5 + 0.5 * Math.sin(i * 2.2))})`;
    ctx.fillRect(x, topY, (x1 - x0) / 20, bottomY - topY);
  }
  ctx.beginPath();
  ctx.moveTo(x0, topY);
  ctx.lineTo(x1, topY);
  ctx.lineTo(x1 + 20 * u, topY + 16 * u);
  ctx.lineTo(x0 - 20 * u, topY + 16 * u);
  ctx.closePath();
  ctx.fillStyle = '#8a3038';
  ctx.fill();
  // brass rail
  const rail = ctx.createLinearGradient(0, topY - 26 * u, 0, topY - 12 * u);
  rail.addColorStop(0, '#f0d7a0');
  rail.addColorStop(1, '#8a6a35');
  ctx.fillStyle = rail;
  ctx.fillRect(x0 + 10 * u, topY - 22 * u, x1 - x0 - 20 * u, 7 * u);
  for (const px of [x0 + 30 * u, (x0 + x1) / 2, x1 - 30 * u]) {
    ctx.fillStyle = rail;
    ctx.fillRect(px - 3 * u, topY - 22 * u, 6 * u, 22 * u);
  }
}

function drawGavel(tc) {
  const { px, py, len } = gavelPivot();
  const ang = gavelAngle(tc);
  // brass pivot mount on the wall
  const mount = ctx.createLinearGradient(px - 30 * u, 0, px + 30 * u, 0);
  mount.addColorStop(0, '#8a6a35');
  mount.addColorStop(0.5, '#e8c47e');
  mount.addColorStop(1, '#6d4f22');
  ctx.fillStyle = mount;
  ctx.beginPath();
  ctx.roundRect(px - 26 * u, py - 64 * u, 52 * u, 128 * u, 10 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 26, 10, 0.7)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.roundRect(0, -6 * u, len, 12 * u, 6 * u);
  const wood = ctx.createLinearGradient(0, -6 * u, 0, 6 * u);
  wood.addColorStop(0, '#8a5e38');
  wood.addColorStop(1, '#54371e');
  ctx.fillStyle = wood;
  ctx.fill();
  const brass = ctx.createLinearGradient(0, -26 * u, 0, 26 * u);
  brass.addColorStop(0, '#f3ddab');
  brass.addColorStop(0.5, '#c99c55');
  brass.addColorStop(1, '#7d5a26');
  ctx.beginPath();
  ctx.roundRect(len - 18 * u, -26 * u, 36 * u, 52 * u, 10 * u);
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 48, 18, 0.7)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.restore();
  // shockwave rings on strike
  const q = ph(tc, T_STRIKE, 0.5);
  if (q > 0 && q < 1) {
    const sp = strikePoint();
    for (const [mul, lw] of [[1, 3.5], [0.6, 2]]) {
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, (20 + 260 * outCubic(q)) * u * mul, (20 + 260 * outCubic(q)) * u * 0.35 * mul, 0, 0, TAU);
      ctx.strokeStyle = `rgba(255, 217, 160, ${0.5 * (1 - q)})`;
      ctx.lineWidth = lw * u;
      ctx.stroke();
    }
  }
}

function drawPaddles(tc) {
  for (let i = 0; i < 6; i++) {
    const bid = BIDS.find((b) => b.paddle === i);
    const x = w * (0.1 + (0.8 * i) / 5);
    const baseY = h * 1.0;
    const UP = 0.1;
    const DOWN = 1.32;
    let ang = DOWN;
    if (bid && tc >= bid.t && tc < T_LOWER + i * 0.12) {
      const p = ph(tc, bid.t, 0.45);
      ang = DOWN + (UP - DOWN) * outBack(p) + Math.sin(p * 14) * 0.06 * (1 - p);
    } else if (tc >= T_LOWER + i * 0.12) {
      const p = ph(tc, T_LOWER + i * 0.12, 0.5);
      ang = UP + (DOWN - UP) * outCubic(p);
    }
    const stickLen = 210 * u;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.rotate(ang);
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.roundRect(-5 * u, -stickLen, 10 * u, stickLen, 4 * u);
    ctx.fill();
    const headY = -stickLen - 38 * u;
    const raised = bid && tc >= bid.t;
    if (raised) {
      const halo = ctx.createRadialGradient(0, headY, 10, 0, headY, 140 * u);
      halo.addColorStop(0, 'rgba(255, 205, 130, 0.3)');
      halo.addColorStop(1, 'rgba(255, 205, 130, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, headY, 140 * u, 0, TAU);
      ctx.fill();
    }
    const cream = i % 2 === 0;
    // Paddles that never raised lie face-up: keep head and number level.
    const faceUp = !bid;
    if (faceUp) {
      ctx.save();
      ctx.translate(0, headY);
      ctx.rotate(-ang);
    }
    ctx.beginPath();
    ctx.roundRect(-55 * u, faceUp ? -38 * u : headY - 38 * u, 110 * u, 76 * u, 12 * u);
    ctx.fillStyle = cream ? '#f2e9d4' : '#24384f';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 14, 8, 0.35)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.fillStyle = cream ? '#3a2c22' : '#f2e9d4';
    ctx.font = `800 ${Math.round(34 * u)}px ${WIDE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(PADDLE_NOS[i]), 0, faceUp ? 1 : headY + 1);
    if (faceUp) ctx.restore();
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawSlips(tc) {
  if (!slipsBuilt) buildSlips();
  const floorY = h * 0.87;
  for (const s of SLIPS) {
    const ft = tc - s.spawn;
    if (ft < 0 || ft > 3) continue;
    const x = s.x0 + s.vx * ft + Math.sin(ft * 3 + s.s) * 10 * u;
    const yRaw = s.y0 + s.vy * ft + 700 * ft * ft;
    const y = Math.min(yRaw, floorY);
    const alpha = 0.92 * (1 - ph(ft, 1.8, 0.9));
    if (alpha <= 0.03) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(s.s + Math.sin(ft * 4 + s.s) * 0.7);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#f2ead8';
    ctx.fillRect(-8 * u, -10 * u, 16 * u, 21 * u);
    ctx.strokeStyle = 'rgba(90, 80, 62, 0.4)';
    ctx.lineWidth = 1 * u;
    ctx.beginPath();
    ctx.moveTo(-8 * u, -3 * u);
    ctx.lineTo(8 * u, -3 * u);
    ctx.stroke();
    ctx.restore();
  }
}

function updateReadout(tc) {
  const { idx } = priceIndex(tc);
  let label;
  if (tc >= T_SOLD) label = `SOLD \u00b7 No ${PADDLE_NOS[BIDS[BIDS.length - 1].paddle]}`;
  else if (idx > 0) {
    const lastBid = BIDS.filter((b) => tc >= b.t).pop();
    label = `${pound(PRICES[idx])} \u00b7 No ${PADDLE_NOS[lastBid.paddle]}`;
  } else label = `${pound(PRICES[0])} \u00b7 open`;
  bidEl.textContent = label;
}

let t0 = null;
function frame(now) {
  if (t0 === null) {
    t0 = now;
    buildSlips();
  }
  const t = (now - t0) / 1000;
  const tc = t % LOOP;

  drawRoom();
  drawBoard(tc);
  drawPodium();
  drawGavel(tc);
  drawPaddles(tc);
  drawSlips(tc);
  const spot = ctx.createRadialGradient(w * 0.45, 0, 10, w * 0.45, 0, h);
  spot.addColorStop(0, 'rgba(255, 224, 180, 0.1)');
  spot.addColorStop(1, 'rgba(255, 224, 180, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);

  updateReadout(tc);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
