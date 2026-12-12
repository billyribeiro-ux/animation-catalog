/**
 * Cave-painting headline. An oil lamp lights a textured rock wall; ochre is blown in soft
 * hazes that settle around two hand stencils; a charcoal stick then lays the headline in
 * heavy smudged strokes. Every frame is a pure function of the clock since the fonts are
 * ready, and once the mural is set it just lives in the flicker of the flame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FIRST MARKS'; // headline the charcoal lays
const WORD_FRAC = 0.165; // headline size as a share of viewport height
const BLOW_START = 0.65; // s in when the first ochre cloud leaves the mouth
const BLOW_FULL = 1.5; // s in when the stencils are fully blown
const CHAR_START = 1.55; // s in when charcoal touches the wall
const CHAR_END = 2.1; // s in when the headline is laid
const LAMP_XR = 0.74; // lamp position, share of width
const LAMP_YR = 0.84; // lamp position, share of height
const SEED = 11;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", sans-serif';

let W = 1, H = 1, U = 1;
let wall = null, pigment = null, softOchre = null;
let chars = [], wordSize = 60, wordBaseline = 0, wordW = 0;
let hands = [], haze = [];
let rng = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSoft(color) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, color);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  return c;
}

// A splayed hand: palm ellipse plus four finger capsules and a thumb.
function drawHand(g, hand, mode) {
  const s = hand.s;
  const fingers = [[-0.36, 0.66, -0.10], [-0.14, 0.82, -0.03], [0.08, 0.80, 0.03], [0.30, 0.62, 0.10]];
  g.save();
  g.translate(hand.x, hand.y);
  g.rotate(hand.rot);
  g.lineCap = 'round';
  if (mode === 'erase') {
    g.fillStyle = '#000';
    g.strokeStyle = '#000';
    g.beginPath(); g.ellipse(0, s * 0.30, s * 0.50, s * 0.58, 0, 0, Math.PI * 2); g.fill();
    for (const [fx, fl, lean] of fingers) {
      g.lineWidth = s * 0.155;
      g.beginPath();
      g.moveTo(fx * s, -s * 0.02);
      g.lineTo((fx + lean) * s, -s * (0.12 + fl));
      g.stroke();
    }
    g.lineWidth = s * 0.20;
    g.beginPath();
    g.moveTo(-s * 0.40, s * 0.26);
    g.lineTo(-s * 0.92, s * 0.02);
    g.stroke();
  } else {
    g.strokeStyle = 'rgba(240,176,106,0.5)';
    g.lineWidth = Math.max(1.5, s * 0.022);
    g.beginPath(); g.ellipse(0, s * 0.30, s * 0.50, s * 0.58, 0, 0, Math.PI * 2); g.stroke();
    for (const [fx, fl, lean] of fingers) {
      g.beginPath();
      g.moveTo(fx * s, -s * 0.02);
      g.lineTo((fx + lean) * s, -s * (0.12 + fl));
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-s * 0.40, s * 0.26);
    g.lineTo(-s * 0.92, s * 0.02);
    g.stroke();
  }
  g.restore();
}

function layout() {
  rng = mulberry(SEED);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.72, 1.25);
  softOchre = makeSoft('rgba(214,122,54,1)');

  hands = [
    { x: W * 0.205, y: H * 0.52, s: H * 0.155, rot: -0.16, r: H * 0.175 },
    { x: W * 0.72, y: H * 0.50, s: H * 0.115, rot: 0.20, r: H * 0.135 },
  ];

  // Rock wall: warm umber base, mineral blotches, a lit patch behind the headline,
  // speckle and cracks. Built once per size.
  wall = document.createElement('canvas');
  wall.width = W; wall.height = H;
  const g = wall.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#33241a');
  grad.addColorStop(0.55, '#3d2b1c');
  grad.addColorStop(1, '#241710');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 16; i++) {
    const x = rng() * W, y = rng() * H, r = (0.10 + rng() * 0.26) * Math.max(W, H) * 0.5;
    const lite = rng() < 0.45;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, lite ? 'rgba(122,92,62,0.30)' : 'rgba(18,10,6,0.34)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const px = W / 2, py = H * 0.22, pr = Math.max(W, H) * 0.42;
  const lp = g.createRadialGradient(px, py, 0, px, py, pr);
  lp.addColorStop(0, 'rgba(172,130,84,0.52)');
  lp.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = lp;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rng() < 0.5
      ? `rgba(0,0,0,${0.05 + rng() * 0.10})`
      : `rgba(196,160,118,${0.04 + rng() * 0.09})`;
    g.fillRect(rng() * W, rng() * H, 1 + rng() * 2, 1 + rng() * 2);
  }
  g.strokeStyle = 'rgba(12,7,4,0.55)';
  g.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) {
    let x = rng() * W, y = rng() * H * 0.58;
    g.beginPath(); g.moveTo(x, y);
    const segs = 5 + ((rng() * 5) | 0);
    for (let s2 = 0; s2 < segs; s2++) {
      x += (rng() - 0.4) * 90;
      y += 30 + rng() * 80;
      if (x < W * 0.5 && y > H * 0.64) break; // keep the cracks off the copy block
      g.lineTo(x, y);
    }
    g.stroke();
  }

  // Pigment layer: ochre spray clouds with the hands punched out as stencils.
  pigment = document.createElement('canvas');
  pigment.width = W; pigment.height = H;
  const p2 = pigment.getContext('2d');
  for (const hand of hands) {
    for (let i = 0; i < 120; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = hand.r * (0.3 + Math.pow(rng(), 0.65) * 0.7);
      const x = hand.x + Math.cos(ang) * dist;
      const y = hand.y + Math.sin(ang) * dist * 0.8;
      p2.fillStyle = `rgba(197,92,40,${0.05 + rng() * 0.12})`;
      p2.beginPath(); p2.arc(x, y, 9 + rng() * 24, 0, Math.PI * 2); p2.fill();
    }
    for (let i = 0; i < 80; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = hand.r * (0.95 + rng() * 0.35);
      const x = hand.x + Math.cos(ang) * dist;
      const y = hand.y + Math.sin(ang) * dist * 0.8;
      p2.fillStyle = `rgba(176,72,28,${0.10 + rng() * 0.16})`;
      p2.beginPath(); p2.arc(x, y, 5 + rng() * 13, 0, Math.PI * 2); p2.fill();
    }
    p2.globalCompositeOperation = 'destination-out';
    drawHand(p2, hand, 'erase');
    p2.globalCompositeOperation = 'source-over';
    drawHand(p2, hand, 'rim');
  }

  // Hanging haze blobs: kept below the headline and above the copy block.
  haze = [];
  for (const hand of hands) {
    for (let i = 0; i < 7; i++) {
      haze.push({
        x: hand.x + (rng() - 0.5) * hand.r * 2.2,
        y: hand.y - hand.r * 0.15 + rng() * hand.r * 0.7,
        r: 34 + rng() * 36,
        drift: 7 + rng() * 9,
        a: 0.07 + rng() * 0.10,
        ph: rng() * 6.283,
      });
    }
  }

  // Headline metrics.
  let size = WORD_FRAC * H;
  ctx.font = `900 ${size}px "Mona Sans Var"`;
  const maxW = W * 0.86;
  const m = ctx.measureText(WORD).width;
  if (m > maxW) size = size * (maxW / m);
  wordSize = Math.round(size);
  ctx.font = `900 ${wordSize}px "Mona Sans Var"`;
  wordW = ctx.measureText(WORD).width;
  wordBaseline = Math.round(H * 0.30);
  chars = [];
  let x = (W - wordW) / 2;
  for (const ch of WORD) {
    const w = ctx.measureText(ch).width;
    chars.push({ ch, x, w });
    x += w;
  }
}

function drawWord(carve) {
  if (carve <= 0) return;
  const n = chars.length;
  const charF = carve * n;
  ctx.font = `900 ${wordSize}px "Mona Sans Var"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let stickChar = null;
  for (let i = 0; i < n; i++) {
    const c = chars[i];
    if (c.ch === ' ') continue;
    const local = clamp(charF - i, 0, 1);
    if (local <= 0) { if (!stickChar) stickChar = c; continue; }
    const a = Math.min(1, local * 1.5);
    const jx = (1 - local) * 2.2 * Math.sin(i * 12.9);
    const jy = (1 - local) * 2.2 * Math.cos(i * 7.3);
    ctx.fillStyle = `rgba(255,206,148,${0.16 * a})`;
    ctx.fillText(c.ch, c.x + 3 + jx, wordBaseline + 4 + jy);
    ctx.save();
    ctx.shadowColor = 'rgba(8,5,2,0.85)';
    ctx.shadowBlur = 7;
    ctx.fillStyle = `rgba(22,15,9,${0.88 * a})`;
    ctx.fillText(c.ch, c.x + jx, wordBaseline + jy);
    ctx.restore();
    ctx.fillStyle = `rgba(14,9,5,${0.45 * a})`;
    ctx.fillText(c.ch, c.x - 1.5 + jx, wordBaseline + 1.5 + jy);
  }
  // The charcoal stick, tip pointing at the letter being laid.
  if (carve < 1 && stickChar) {
    ctx.save();
    ctx.translate(stickChar.x + stickChar.w * 0.5, wordBaseline - wordSize * 0.78);
    ctx.rotate(-2.28);
    ctx.fillStyle = 'rgba(20,13,8,0.95)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-wordSize * 0.5, -wordSize * 0.085, wordSize * 0.5, wordSize * 0.17, wordSize * 0.05);
    else ctx.rect(-wordSize * 0.5, -wordSize * 0.085, wordSize * 0.5, wordSize * 0.17);
    ctx.fill();
    ctx.fillStyle = 'rgba(52,38,24,0.95)';
    ctx.beginPath();
    ctx.moveTo(0, -wordSize * 0.085);
    ctx.lineTo(wordSize * 0.11, 0);
    ctx.lineTo(0, wordSize * 0.085);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawLamp(lx, ly, flick, fire, nowMs) {
  const s = U;
  ctx.fillStyle = '#241610';
  ctx.beginPath(); ctx.ellipse(lx, ly, 34 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2517';
  ctx.beginPath(); ctx.ellipse(lx, ly - 3 * s, 30 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,110,0.25)';
  ctx.beginPath(); ctx.ellipse(lx, ly - 5 * s, 18 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#120a06';
  ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(lx, ly - 6 * s); ctx.lineTo(lx + 2 * s, ly - 16 * s); ctx.stroke();
  const fh = (30 + 9 * flick + 6 * fire) * s;
  const fw = 9 * s;
  const lean = Math.sin(nowMs * 0.006) * 4 * s;
  const fg = ctx.createLinearGradient(lx, ly - 8 * s, lx + lean, ly - 8 * s - fh);
  fg.addColorStop(0, 'rgba(255,236,190,0.95)');
  fg.addColorStop(0.4, 'rgba(255,176,64,0.9)');
  fg.addColorStop(1, 'rgba(230,92,20,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(lx - fw, ly - 8 * s);
  ctx.quadraticCurveTo(lx - fw * 0.6, ly - 8 * s - fh * 0.55, lx + lean, ly - 8 * s - fh);
  ctx.quadraticCurveTo(lx + fw * 0.8, ly - 8 * s - fh * 0.5, lx + fw, ly - 8 * s);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const ph = (nowMs * 0.00045 + i * 0.37) % 1;
    const sy = ly - 20 * s - ph * 105 * s;
    const sx = lx + Math.sin(nowMs * 0.004 + i * 2.1) * (6 + ph * 14) * s;
    ctx.fillStyle = `rgba(255,196,110,${(1 - ph) * 0.5 * flick})`;
    ctx.beginPath(); ctx.arc(sx, sy, 1.4 * s, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    const ph = (nowMs * 0.00022 + i * 0.41) % 1;
    const mx = lx - 30 * U + ((i * 53) % 90) * U;
    const my = ly - 24 * U - ph * 120 * U;
    ctx.fillStyle = `rgba(255,214,150,${(1 - ph) * 0.16})`;
    ctx.fillRect(mx, my, 1.6 * U, 1.6 * U);
  }
}

function drawChip(pig, carve) {
  const w = 218 * U, h = 56 * U, x = W - w - 22 * U, y = 22 * U;
  ctx.fillStyle = 'rgba(14,8,4,0.62)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8 * U); else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,206,164,0.30)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 ${10 * U}px ${SANS}`;
  ctx.fillStyle = 'rgba(226,201,160,0.75)';
  ctx.fillText('PIGMENT LOG', x + 14 * U, y + 20 * U);
  let stage;
  if (carve >= 1) stage = 'SET · FIREFLIT';
  else if (carve > 0) stage = `CHARCOAL ${String(Math.round(carve * 100)).padStart(3, '0')}%`;
  else if (pig > 0) stage = `BLOWING OCHRE ${String(Math.round(pig * 100)).padStart(3, '0')}%`;
  else stage = 'SURVEYING THE WALL';
  ctx.font = `600 ${13 * U}px ${SANS}`;
  ctx.fillStyle = '#efdcb8';
  ctx.fillText(stage, x + 14 * U, y + 42 * U);
}

function render(t, nowMs) {
  const pig = smooth(BLOW_START, BLOW_FULL, t);
  const hazeA = smooth(0.7, 1.1, t) * (1 - 0.95 * smooth(1.7, 2.7, t));
  const carve = clamp((t - CHAR_START) / (CHAR_END - CHAR_START), 0, 1);
  const fire = smooth(CHAR_END - 0.05, CHAR_END + 0.5, t);
  const flick = 0.84 + 0.10 * Math.sin(nowMs * 0.013) + 0.06 * Math.sin(nowMs * 0.037 + 1.7);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(wall, 0, 0, W, H);

  const lx = W * LAMP_XR, ly = H * LAMP_YR;
  const gr = H * (0.34 + 0.14 * fire) * (0.92 + 0.10 * flick);
  const rg = ctx.createRadialGradient(lx, ly - 26, 0, lx, ly - 26, gr);
  rg.addColorStop(0, `rgba(255,170,76,${0.30 * flick + 0.10 * fire})`);
  rg.addColorStop(0.5, `rgba(210,108,44,${0.14 * flick})`);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  if (pig > 0) {
    ctx.globalAlpha = pig;
    ctx.drawImage(pigment, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  if (hazeA > 0.015) {
    for (const b of haze) {
      const y = b.y - (t - 0.7) * b.drift;
      ctx.globalAlpha = Math.max(0, b.a * hazeA * (0.7 + 0.3 * Math.sin(nowMs * 0.0011 + b.ph)));
      ctx.drawImage(softOchre, b.x - b.r, y - b.r, b.r * 2, b.r * 2);
    }
    ctx.globalAlpha = 1;
  }

  // The lamp is raised to the headline: a warm amber bed behind the strokes that
  // grows as the charcoal lays the word, then settles with the flame, so the
  // manganese black reads at once off the firelit stone.
  if (carve > 0 || fire > 0.01) {
    const raise = smooth(CHAR_START - 0.1, CHAR_END, t);
    const wx = W / 2, wy = wordBaseline - wordSize * 0.42;
    const wr = wordW * 0.66;
    const wa = (0.38 * raise + 0.12 * fire) * (0.85 + 0.15 * flick);
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(1, 0.6);
    const wg = ctx.createRadialGradient(0, 0, 0, 0, 0, wr);
    wg.addColorStop(0, `rgba(255,178,88,${wa})`);
    wg.addColorStop(0.6, `rgba(236,142,66,${wa * 0.7})`);
    wg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(-wr, -wr, wr * 2, wr * 2);
    ctx.restore();
  }

  drawWord(carve);

  // a last warm pass over the set strokes as the flame gathers
  if (fire > 0.01) {
    const wx = W / 2, wy = wordBaseline - wordSize * 0.42;
    const wg = ctx.createRadialGradient(wx, wy, 0, wx, wy, wordW * 0.7);
    wg.addColorStop(0, `rgba(255,150,60,${0.10 * fire * flick})`);
    wg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, W, H);
  }

  drawLamp(lx, ly, flick, fire, nowMs);
  drawChip(pig, carve);
}

async function start() {
  await Promise.all([
    document.fonts.load('900 120px "Mona Sans Var"'),
    document.fonts.load('600 14px "Inter Var"'),
  ]).catch(() => {});
  await document.fonts.ready;
  layout();
  let t0 = null;
  const frame = (nowMs) => {
    if (t0 === null) t0 = nowMs;
    render((nowMs - t0) / 1000, nowMs); // ms clock divided once, here
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
start();
window.addEventListener('resize', layout);
