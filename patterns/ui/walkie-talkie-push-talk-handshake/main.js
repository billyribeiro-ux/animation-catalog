/**
 * Push-to-talk handshake. Two chunky walkie-talkies stand on a workshop bench. A click on the
 * TALK button plays the whole exchange from a timestamp: the home set's red TX lamp lights over
 * fidgeting squelch ticks, the release drops the button, one beat of static hatch crosses both
 * displays, then the far unit's green RX lamp answers with rising bars and reply arcs.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TX_MS = 1150;    // how long the press holds before the release
const TX_FADE = 100;   // the TX lamp fades out over this long after release
const HATCH_AT = 1150; // the static hatch crosses both displays
const HATCH_TILL = 1450;
const HATCH_FADE = 300;
const RX_AT = 1250;    // the far unit's RX lamp answers
const RX_TILL = 2950;  // the reply holds until here, then settles to idle
const ARC_MS = 850;    // length of one expanding arc
const BODY_W = 280;    // radio body, in 720p units
const BODY_H = 384;
const BENCH_AT = 0.86; // bench top edge, as a share of the frame height
const UNIT_A_X = 0.56; // home set centre, as a share of the frame width
const UNIT_B_X = 0.82; // far set centre
const TILT = 0.026;    // the two sets lean toward each other
const CH_TEXT = 'CH 04';
const TX_COLOR = '#ff4030';
const RX_COLOR = '#4ad058';
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const btn = document.querySelector('.talk-btn');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 0;
let H = 0;
let u = 1;
let bg = null;

const unitA = { x: 0, y: 0, tilt: -TILT, side: 1 };
const unitB = { x: 0, y: 0, tilt: TILT, side: -1 };

const rnd = (s) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.roundRect(x, y, w, h, rr);
}

// --- the workshop, drawn once into an offscreen buffer ----------------------------------------

function drawRoom(g) {
  g.fillStyle = '#a8845a';
  g.fillRect(0, 0, W, H);
  const light = g.createLinearGradient(0, 0, W * 0.7, H);
  light.addColorStop(0, 'rgba(255,236,200,0.22)');
  light.addColorStop(1, 'rgba(60,36,16,0.18)');
  g.fillStyle = light;
  g.fillRect(0, 0, W, H);
  // pegboard holes
  g.fillStyle = 'rgba(70,46,22,0.32)';
  const sp = 36 * u;
  const by = BENCH_AT * H;
  for (let y = sp; y < by - sp; y += sp) {
    for (let x = sp; x < W - sp * 0.5; x += sp) {
      g.beginPath();
      g.arc(x + ((Math.round(y / sp) % 2) * sp) / 2, y, Math.max(2, 3.4 * u), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = 'rgba(70,46,22,0.28)';
  g.fillRect(0, by - 26 * u, W, 4);
  drawHammer(g, 0.63 * W, 0.155 * H);
  drawLevel(g, 0.965 * W, 0.16 * H);
  // bench
  g.fillStyle = '#b58a54';
  g.fillRect(0, by, W, 16 * u);
  g.fillStyle = 'rgba(255,240,210,0.3)';
  g.fillRect(0, by, W, 4);
  const front = g.createLinearGradient(0, by + 16 * u, 0, H);
  front.addColorStop(0, '#7e5c39');
  front.addColorStop(1, '#553c23');
  g.fillStyle = front;
  g.fillRect(0, by + 16 * u, W, H - by - 16 * u);
  g.fillStyle = 'rgba(40,24,10,0.5)';
  for (let i = 1; i < 4; i++) g.fillRect((W / 4) * i - 1.5, by + 16 * u, 3, H - by - 16 * u);
  const v = g.createRadialGradient(W * 0.45, H * 0.35, H * 0.35, W * 0.5, H * 0.5, H * 1.05);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(30,16,6,0.36)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

function drawHammer(g, x, y) {
  g.save();
  g.translate(x, y);
  g.rotate(0.25);
  g.fillStyle = '#54412a';
  roundRectPath(g, -7 * u, 0, 14 * u, 120 * u, 6 * u);
  g.fill();
  g.fillStyle = '#3e3020';
  roundRectPath(g, -34 * u, -26 * u, 68 * u, 26 * u, 8 * u);
  g.fill();
  g.fillStyle = '#20180e';
  g.beginPath();
  g.arc(0, -34 * u, 5 * u, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawLevel(g, x, y) {
  g.save();
  g.translate(x, y);
  g.rotate(0.06);
  g.fillStyle = '#d9cfb4';
  roundRectPath(g, -15 * u, 0, 30 * u, 150 * u, 8 * u);
  g.fill();
  g.fillStyle = '#3e5a3a';
  roundRectPath(g, -9 * u, 26 * u, 18 * u, 44 * u, 9 * u);
  g.fill();
  g.fillStyle = '#d9e8c8';
  g.beginPath();
  g.arc(0, 48 * u, 6.5 * u, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3e3020';
  g.beginPath();
  g.arc(0, -6 * u, 4.5 * u, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// --- the radios -------------------------------------------------------------------------------

const SEG_W = [16, 12.5, 9.5];
const SEG_H = [56, 50, 44];

function antennaTip(o) {
  const bw = BODY_W * u;
  const bh = BODY_H * u;
  let ax = o.side * bw * 0.3;
  let ay = -bh + 6 * u;
  let ang = o.side * 0.1;
  for (let i = 0; i < 3; i++) {
    ang += o.side * 0.16;
    ax += Math.sin(ang) * SEG_H[i] * u;
    ay -= Math.cos(ang) * SEG_H[i] * u;
  }
  const cosT = Math.cos(o.tilt);
  const sinT = Math.sin(o.tilt);
  return { x: o.x + ax * cosT - ay * sinT, y: o.y + ax * sinT + ay * cosT };
}

function drawAntenna(o) {
  const bw = BODY_W * u;
  const bh = BODY_H * u;
  let ax = o.side * bw * 0.3;
  let ay = -bh + 6 * u;
  let ang = o.side * 0.1;
  for (let i = 0; i < 3; i++) {
    ang += o.side * 0.16;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#211f1f';
    roundRectPath(ctx, (-SEG_W[i] * u) / 2, -SEG_H[i] * u, SEG_W[i] * u, SEG_H[i] * u, (SEG_W[i] * u) / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo((-SEG_W[i] * u * 0.22), -SEG_H[i] * u + 6 * u);
    ctx.lineTo((-SEG_W[i] * u * 0.22), -6 * u);
    ctx.stroke();
    ctx.restore();
    ax += Math.sin(ang) * SEG_H[i] * u;
    ay -= Math.cos(ang) * SEG_H[i] * u;
  }
}

function drawRadio(o, s, t) {
  const bw = BODY_W * u;
  const bh = BODY_H * u;
  ctx.save();
  ctx.translate(o.x + 10 * u, o.y + 8 * u);
  ctx.scale(1, 0.13);
  ctx.beginPath();
  ctx.arc(0, 0, bw * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(24,14,6,0.42)';
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.tilt);
  const shell = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  shell.addColorStop(0, '#c4601a');
  shell.addColorStop(0.18, '#ef8d42');
  shell.addColorStop(0.72, '#e2762c');
  shell.addColorStop(1, '#b5540f');
  ctx.fillStyle = shell;
  roundRectPath(ctx, -bw / 2, -bh, bw, bh, 30 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,26,4,0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(60,26,4,0.3)';
  roundRectPath(ctx, -bw / 2 + 6 * u, -bh, bw - 12 * u, 26 * u, 20 * u);
  ctx.fill();
  ctx.fillStyle = '#262220';
  roundRectPath(ctx, -bw * 0.415, -bh + 38 * u, bw * 0.83, bh * 0.76, 16 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // power dot and the named lamp
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(90,200,120,0.85)';
  ctx.beginPath();
  ctx.arc(-bw * 0.3, -bh + 60 * u, Math.max(3, 5 * u), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(230,220,200,0.45)';
  ctx.font = `600 ${Math.max(7, 10 * u)}px Inter, sans-serif`;
  ctx.fillText('PWR', -bw * 0.3, -bh + 84 * u);
  const lx = bw * 0.28;
  const ly = -bh + 60 * u;
  if (s.lamp > 0.02) {
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46 * u);
    glow.addColorStop(0, hexA(s.lampColor, 0.5 * s.lamp));
    glow.addColorStop(1, hexA(s.lampColor, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 46 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#161210';
  ctx.beginPath();
  ctx.arc(lx, ly, 14 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = s.lamp > 0.02 ? hexA(s.lampColor, 0.3 + 0.7 * s.lamp) : '#3a2a24';
  ctx.beginPath();
  ctx.arc(lx, ly, Math.max(4, 9 * u), 0, Math.PI * 2);
  ctx.fill();
  if (s.lamp > 0.02) {
    ctx.fillStyle = `rgba(255,255,255,${0.7 * s.lamp})`;
    ctx.beginPath();
    ctx.arc(lx - 3 * u, ly - 3 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(230,220,200,0.5)';
  ctx.font = `600 ${Math.max(7, 10 * u)}px Inter, sans-serif`;
  ctx.fillText(s.lampLabel, lx, -bh + 84 * u);

  // LCD
  const lx0 = -bw * 0.345;
  const ly0 = -bh + 96 * u;
  const lw0 = bw * 0.69;
  const lh0 = 72 * u;
  ctx.save();
  roundRectPath(ctx, lx0, ly0, lw0, lh0, 8 * u);
  ctx.clip();
  ctx.fillStyle = '#93a67c';
  ctx.fillRect(lx0, ly0, lw0, lh0);
  const shade = ctx.createLinearGradient(0, ly0, 0, ly0 + 12 * u);
  shade.addColorStop(0, 'rgba(20,30,12,0.35)');
  shade.addColorStop(1, 'rgba(20,30,12,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(lx0, ly0, lw0, 12 * u);
  ctx.fillStyle = '#1d2a14';
  ctx.font = `700 ${Math.max(12, 30 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(s.lcd, lx0 + 14 * u, ly0 + lh0 * 0.7);
  if (s.bars > 0) {
    for (let i = 0; i < 5; i++) {
      const bx = lx0 + lw0 - 76 * u + i * 13 * u;
      const bhh = 12 * u + i * 7 * u;
      const filled = i < Math.floor(s.bars) || (i === Math.floor(s.bars) && s.bars % 1 > 0.4);
      ctx.fillStyle = filled ? '#1d2a14' : 'rgba(29,42,20,0.16)';
      ctx.fillRect(bx, ly0 + lh0 - 10 * u - bhh, Math.max(3, 9 * u), bhh);
    }
  }
  if (s.hatch > 0.02) {
    const seed = Math.floor(t / 70);
    for (let i = 0; i < 7; i++) {
      const hy = ly0 + 6 * u + ((i * (lh0 - 12 * u)) / 7) + (rnd(i * 31.7 + seed) - 0.5) * 5 * u;
      ctx.fillStyle = `rgba(29,42,20,${(0.25 + rnd(i * 17.3 + seed) * 0.45) * s.hatch})`;
      ctx.fillRect(lx0 + 4 * u, hy, lw0 - 8 * u, Math.max(2, 4 * u));
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, lx0, ly0, lw0, lh0, 8 * u);
  ctx.stroke();

  // squelch ticks
  if (s.ticks) {
    const seed = Math.floor(t / 110);
    for (let i = 0; i < 7; i++) {
      const a = 0.3 + rnd(i * 7.9 + seed) * 0.65;
      const th0 = (7 + rnd(i * 3.3 + seed) * 11) * u;
      ctx.fillStyle = `rgba(245,181,68,${a})`;
      ctx.fillRect(-60 * u + i * 20 * u, -bh + 190 * u - th0, Math.max(2, 3.5 * u), th0);
    }
  }

  // speaker grille
  ctx.fillStyle = '#161311';
  for (let i = 0; i < 5; i++) {
    roundRectPath(ctx, -84 * u, -bh + 202 * u + i * 14 * u, 168 * u, 8 * u, 4 * u);
    ctx.fill();
  }

  // knobs / grip
  const knobXs = s.well ? [58] : [-58, 58];
  for (const kx of knobXs) {
    const ky = -96 * u;
    const kg = ctx.createRadialGradient(kx - 6 * u, ky - 8 * u, 3, kx, ky, 24 * u);
    kg.addColorStop(0, '#3a3531');
    kg.addColorStop(1, '#17130f');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(kx * u, ky, 22 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0d0b0a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,220,190,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const pa = -1.1 + rnd(o.side * 5 + kx) * 2.2;
    ctx.moveTo(kx * u + Math.cos(pa) * 6 * u, ky + Math.sin(pa) * 6 * u);
    ctx.lineTo(kx * u + Math.cos(pa) * 17 * u, ky + Math.sin(pa) * 17 * u);
    ctx.stroke();
  }
  if (s.well) {
    ctx.fillStyle = '#1c1712';
    roundRectPath(ctx, -121 * u, -77 * u, 114 * u, 62 * u, 12 * u);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(60,26,4,0.35)';
    for (let i = 0; i < 3; i++) roundRectPath(ctx, -100 * u, -46 * u + i * 14 * u, 200 * u, 6 * u, 3 * u), ctx.fill();
  }
  drawAntenna(o);
  ctx.restore();
}

function drawArcs(tip, t, tStart, n, color) {
  if (t <= tStart) return;
  for (let k = 0; k < n; k++) {
    const p = (((t - tStart) / ARC_MS + k / n) % 1 + 1) % 1;
    ctx.strokeStyle = color.replace('A', (0.85 * (1 - p)).toFixed(3));
    ctx.lineWidth = Math.max(2.5, 5.5 * u);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, (26 + 118 * p) * u, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- the handshake ----------------------------------------------------------------------------

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  const hatchA = t === null ? 0 : t < HATCH_TILL ? 1 : Math.max(0, 1 - (t - HATCH_TILL) / HATCH_FADE);
  const txLamp = t === null ? 0 : t < TX_MS ? 1 : Math.max(0, 1 - (t - TX_MS) / TX_FADE);
  const rxLamp =
    t === null || t < RX_AT ? 0 : t > RX_TILL ? Math.max(0, 1 - (t - RX_TILL) / 220) : Math.min(1, (t - RX_AT) / 110);
  const txBars = t === null || t >= TX_MS ? 0 : Math.min(5, (t / 420) * 5);
  const rxBars = t === null || t < RX_AT ? 0 : Math.min(5, ((t - RX_AT) / 420) * 5);
  drawRadio(
    unitA,
    {
      lamp: txLamp,
      lampColor: TX_COLOR,
      lampLabel: 'TX',
      lcd: t !== null && t < TX_MS ? 'TX 04' : CH_TEXT,
      bars: txBars,
      ticks: t !== null && t < TX_MS + 200,
      hatch: hatchA,
      well: true,
    },
    t === null ? 0 : t
  );
  drawRadio(
    unitB,
    {
      lamp: rxLamp,
      lampColor: RX_COLOR,
      lampLabel: 'RX',
      lcd: t !== null && t >= RX_AT ? 'RX 04' : CH_TEXT,
      bars: rxBars,
      ticks: t !== null && t >= HATCH_AT - 60 && t < RX_AT + 260,
      hatch: hatchA,
      well: false,
    },
    t === null ? 0 : t
  );
  const tipA = antennaTip(unitA);
  const tipB = antennaTip(unitB);
  if (t !== null && t < TX_MS + 60) drawArcs(tipA, t, 160, 2, 'rgba(255,214,150,A)');
  if (t !== null && t < RX_TILL + 200) drawArcs(tipB, t, RX_AT + 80, 3, 'rgba(140,238,164,A)');
  btn.style.transform = `rotate(${unitA.tilt}rad) translateY(${t !== null && t < TX_MS ? 3 : 0}px)`;
}

function placeButton() {
  const bw = 104 * u;
  const bh = 56 * u;
  const lx = -64 * u;
  const ly = -46 * u;
  const cosT = Math.cos(unitA.tilt);
  const sinT = Math.sin(unitA.tilt);
  const gx = unitA.x + lx * cosT - ly * sinT;
  const gy = unitA.y + lx * sinT + ly * cosT;
  btn.style.left = Math.round(gx - bw / 2) + 'px';
  btn.style.top = Math.round(gy - bh / 2) + 'px';
  btn.style.width = Math.round(bw) + 'px';
  btn.style.height = Math.round(bh) + 'px';
}

function layout() {
  W = Math.max(360, stage.clientWidth);
  H = Math.max(280, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(W / 1280, H / 720);
  unitA.x = UNIT_A_X * W;
  unitB.x = UNIT_B_X * W;
  unitA.y = BENCH_AT * H + 12 * u;
  unitB.y = unitA.y;
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawRoom(g);
  placeButton();
}

let t0 = null;
function frame() {
  render(t0 === null ? null : performance.now() - t0);
  requestAnimationFrame(frame);
}

layout();
render(null);
btn.addEventListener('click', () => {
  t0 = performance.now();
});
document.fonts.ready.then(() => {
  requestAnimationFrame(frame);
});
new ResizeObserver(() => {
  layout();
  render(t0 === null ? null : performance.now() - t0);
}).observe(stage);
