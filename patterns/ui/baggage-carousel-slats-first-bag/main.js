/**
 * Baggage carousel start-up, drawn in three-quarter top view on a 2D canvas.
 *
 * The belt is an elliptical ring of rubberised slats. Belt travel is a pure function of the
 * loop clock (a precomputed cumulative integral of the speed curve), so the gate's three
 * captures land exactly on the brief's stills: the dead belt, the slats flexing round the
 * bend at speed, and the first case tumbling through the flap curtain while the others ride.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_MS = 650; // capture 1: dead belt on standby
const STEP_MS = 2900; // capture 2: slats rolling · capture 3: first case breaking the flap
const LOOP_S = 11.4; // standby -> spin-up -> three cases -> shutdown -> standby
const STANDBY_END = 1.3; // dead belt until here, amber lamp
const RUN_AT = 2.7; // full belt speed from here
const SHUT_AT = 9.8; // shutdown eases the belt down
const STOP_AT = 10.8; // belt stopped, lamp back to amber
const SPEED_PX = 260; // full belt speed, px per second (shown as 0.62 m/s)
const SPEED_MS = 0.0024; // px/s -> m/s scale for the readout
const FLAP_S = 0.398; // flap curtain position on the ring (emergence, lower-left of the ring)
const START_S = 0.475; // cases wait behind the housing throat here
const PITCH = 24; // px of ring path per slat
// -----------------------------------------------------------------------------------------------

const easeIO = (u) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function speedAt(t) {
  if (t < STANDBY_END) return 0;
  if (t < RUN_AT) return SPEED_PX * easeIO((t - STANDBY_END) / (RUN_AT - STANDBY_END));
  if (t < SHUT_AT) return SPEED_PX;
  if (t < STOP_AT) return SPEED_PX * (1 - easeIO((t - SHUT_AT) / (STOP_AT - SHUT_AT)));
  return 0;
}

// Cumulative distance table: belt travel is a pure function of loop time.
const DT = 0.02;
const TN = Math.ceil(LOOP_S / DT) + 2;
const CUM = new Float64Array(TN);
for (let i = 1; i < TN; i++) CUM[i] = CUM[i - 1] + speedAt((i - 0.5) * DT) * DT;
function distAt(t) {
  const x = Math.max(0, Math.min(LOOP_S, t)) / DT;
  const i = Math.min(TN - 2, Math.floor(x));
  const f = x - i;
  return CUM[i] + (CUM[i + 1] - CUM[i]) * f;
}

// Ring path length (Ramanujan) for the layout ellipse, rescaled at layout time.
function ringLen(rx, ry) {
  const h = ((rx - ry) * (rx - ry)) / ((rx + ry) * (rx + ry));
  return Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}

const BAGS = [
  { start: 3.65, w: 220, h: 138, base: '#2b4a6f', top: '#3d628f', edge: '#1d3450', hard: true },
  { start: 4.62, w: 196, h: 132, base: '#a5703f', top: '#c08a4e', edge: '#7c5028', hard: false },
  { start: 5.53, w: 184, h: 130, base: '#2f8d80', top: '#48a89a', edge: '#20665c', hard: true },
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const speedEl = document.querySelector('[data-speed]');
const casesEl = document.querySelector('[data-cases]');
const dotEl = document.querySelector('[data-dot]');

const M = {};
let W = 1;
let H = 1;
let U = 1;
let PATH = 1;

function layout() {
  const box = canvas.parentElement.getBoundingClientRect();
  W = Math.max(400, box.width);
  H = Math.max(300, box.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.max(0.75, Math.min(1.25, H / 720));
  M.cx = W * 0.545;
  M.cy = H * 0.736;
  M.rx = W * 0.395;
  M.ry = H * 0.219;
  M.bw = Math.max(40, 65 * U);
  PATH = ringLen(M.rx, M.ry);
  M.wallL = W * 0.066;
  M.wallLr = W * 0.153;
  M.wallR = W * 0.934;
  M.wallT = H * 0.525; // wall tops below the lede's last line: openings clear the copy block and the chips
  M.wallB = H * 0.9;
  M.fan = { x: W * 0.098, y: H * 0.815, r: 24 * U };
}

function bagS(bag, t) {
  return START_S - (distAt(t) - distAt(bag.start)) / PATH;
}

// Time each case crosses the flap strips, found once from the table.
BAGS.forEach((bag) => {
  bag.tCross = bag.start;
  for (let t = bag.start; t < LOOP_S; t += 0.01) {
    if (bagS(bag, t) <= FLAP_S + 0.002) {
      bag.tCross = t;
      break;
    }
  }
});

function drawBag(bag, t, dist) {
  const s = bagS(bag, t);
  if (s > START_S + 0.001 || s < 0.015) return;
  const alpha = clamp01((START_S - s) / 0.012) * clamp01((s - 0.02) / 0.02);
  if (alpha <= 0) return;
  const phi = Math.PI * 2 * s;
  const px = M.cx + M.rx * Math.cos(phi);
  const py = M.cy + M.ry * Math.sin(phi);
  const heading = Math.atan2(M.ry * Math.cos(phi), -M.rx * Math.sin(phi)) + Math.PI;
  const tilt = t < bag.tCross ? 0 : -0.38 * Math.exp(-(t - bag.tCross) / 0.3);
  const dip = t < bag.tCross ? 0 : -6 * U * Math.exp(-(t - bag.tCross) / 0.22);
  const w = bag.w * U;
  const h = bag.h * U;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px, py + dip);
  ctx.rotate(heading + tilt);
  // shadow on the steel under the base
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2 * U, w * 0.52, 9 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  // spinner wheels peeking under the base
  const wheelRot = dist / (13 * U);
  for (const wx of [-w * 0.3, w * 0.3]) {
    ctx.fillStyle = '#0d1014';
    ctx.beginPath();
    ctx.arc(wx, 4 * U, 6.5 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#39424e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#7d8794';
    ctx.beginPath();
    ctx.arc(wx + Math.cos(wheelRot) * 3.4 * U, 4 * U + Math.sin(wheelRot) * 3.4 * U, 1.7 * U, 0, Math.PI * 2);
    ctx.fill();
  }
  // case body standing on the belt: base on the slats, height rising up-screen
  ctx.fillStyle = bag.base;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h, w, h, 9 * U);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = bag.top;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h, w, h * 0.42, { tl: 9 * U, tr: 9 * U, bl: 0, br: 0 });
  ctx.fill();
  ctx.fillStyle = bag.edge;
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillRect(-w / 2 + 2, -10 * U, w - 4, 8 * U);
  ctx.globalAlpha = alpha;
  if (bag.hard) {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    for (const rx2 of [-w * 0.15, w * 0.15]) {
      ctx.beginPath();
      ctx.moveTo(rx2, -h + 6 * U);
      ctx.lineTo(rx2, -12 * U);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = bag.edge;
    ctx.lineWidth = 3 * U;
    for (const hx of [-w * 0.16, w * 0.16]) {
      ctx.beginPath();
      ctx.arc(hx, -h + 4 * U, 7 * U, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function draw(t) {
  const v = speedAt(t);
  const dist = distAt(t);
  const frac = v / SPEED_PX;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#10151c';
  ctx.fillRect(0, 0, W, H);

  // back wall: warm light bar spanning the hall behind the carousel
  const ledY = H * 0.415;
  const bar = ctx.createLinearGradient(0, ledY - 26, 0, ledY + 26);
  bar.addColorStop(0, 'rgba(232,195,65,0)');
  bar.addColorStop(0.5, 'rgba(232,195,65,0.13)');
  bar.addColorStop(1, 'rgba(232,195,65,0)');
  ctx.fillStyle = bar;
  ctx.fillRect(W * 0.355, ledY - 26, W * 0.645, 52);
  ctx.fillStyle = 'rgba(240,206,96,0.4)';
  ctx.fillRect(W * 0.355, ledY - 1, W * 0.645, 2);

  // hall pillars standing behind the carousel
  for (const pxl of [0.4, 0.62, 0.87]) {
    const x = W * pxl;
    const top = H * 0.055;
    const base = H * 0.545;
    ctx.fillStyle = '#161b23';
    ctx.beginPath();
    ctx.roundRect(x - 13, top, 26, base - top, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.055)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(205,220,240,0.07)';
    ctx.fillRect(x - 10.5, top + 8, 2.5, base - top - 16);
    ctx.fillStyle = '#12171f';
    ctx.beginPath();
    ctx.roundRect(x - 19, base - 10, 38, 10, 3);
    ctx.fill();
  }

  // lit floor: pool of spill light around the carousel
  const pool = ctx.createRadialGradient(M.cx, M.cy + M.ry * 0.3, M.rx * 0.3, M.cx, M.cy + M.ry * 0.3, M.rx * 1.35);
  pool.addColorStop(0, 'rgba(150,172,202,0.10)');
  pool.addColorStop(0.55, 'rgba(150,172,202,0.045)');
  pool.addColorStop(1, 'rgba(150,172,202,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, H * 0.36, W, H * 0.64);

  // floor
  ctx.fillStyle = '#0c1016';
  ctx.fillRect(0, H * 0.955, W, H * 0.045);

  const { cx, cy, rx, ry, bw } = M;

  // belt band: outer ellipse, hole, edges (dark gaps so the lit slats read as steel)
  ctx.fillStyle = '#12161d';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + bw, ry + bw, 0, 0, Math.PI * 2);
  ctx.ellipse(cx, cy, rx - bw, ry - bw, 0, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.strokeStyle = '#3b4759';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + bw, ry + bw, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - bw, ry - bw, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0d1117';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - bw - 1, ry - bw - 1, 0, 0, Math.PI * 2);
  ctx.fill();
  // painted lane marking on the deck inside the loop
  ctx.setLineDash([14, 24]);
  ctx.strokeStyle = 'rgba(232,195,65,0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // slats: flex round the bends, straight on the runs
  const n = Math.max(40, Math.round(PATH / PITCH));
  const off = (((-dist / PATH) % 1) + 1) % 1;
  for (let i = 0; i < n; i++) {
    const s = (i / n + off) % 1;
    const phi = Math.PI * 2 * s;
    const sinp = Math.sin(phi);
    const cosp = Math.cos(phi);
    // curvature of the ellipse at this slat, normalised: flex lives at the bends
    const den = rx * rx * sinp * sinp + ry * ry * cosp * cosp;
    const kap = (rx * ry) / Math.pow(Math.max(1, den), 1.5);
    const bow = 9 * U * frac * Math.min(1, kap / 0.012);
    const lean = 0.085 * frac;
    ctx.lineCap = 'round';
    // at speed each slat trails two bright ghosts: the rolling must read in a single still
    const passes =
      frac > 0.25
        ? [
            [0.014, 0.2, '#4e5f7c', '#5d7192', 10],
            [0.007, 0.42, '#465575', '#576a8b', 9],
            [0, 1, '#3c4a61', '#52657f', 8],
          ]
        : [[0, 1, '#3c4a61', '#52657f', 8]];
    for (const [dS, aMul, far, near, lw] of passes) {
      const ph2 = phi + Math.PI * 2 * dS;
      const sin2 = Math.sin(ph2);
      const cos2 = Math.cos(ph2);
      const ix = cx + (rx - bw) * cos2;
      const iy = cy + (ry - bw) * sin2;
      const op = ph2 + lean;
      const ox = cx + (rx + bw) * Math.cos(op);
      const oy = cy + (ry + bw) * Math.sin(op);
      const mx = cx + rx * Math.cos(ph2 + lean * 0.5) + cos2 * bow;
      const my = cy + ry * Math.sin(ph2 + lean * 0.5) + sin2 * bow;
      ctx.strokeStyle = sin2 < 0 ? far : near;
      ctx.globalAlpha = aMul;
      ctx.lineWidth = lw * U;
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.quadraticCurveTo(mx, my, ox, oy);
      ctx.stroke();
      if (dS === 0) {
        // lit top face of the steel, a step brighter than the slat body
        ctx.strokeStyle = sin2 < 0 ? 'rgba(190,208,232,0.5)' : 'rgba(212,227,246,0.6)';
        ctx.lineWidth = 2.4 * U;
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.quadraticCurveTo(mx, my, ox, oy);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // speed streaks just off the belt while it runs
  if (frac > 0.6) {
    ctx.strokeStyle = '#aebccf';
    ctx.lineWidth = 2.8 * U;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.6;
    for (const ss of [0.05, 0.14, 0.24, 0.33, 0.44, 0.52, 0.6, 0.69, 0.78, 0.87, 0.95]) {
      const phi = Math.PI * 2 * ss;
      const sinp = Math.sin(phi);
      const cosp = Math.cos(phi);
      const bx2 = cx + (rx + bw + 15 * U) * cosp;
      const by2 = cy + (ry + bw + 15 * U) * sinp;
      const tang = Math.atan2(ry * cosp, -rx * sinp); // trail side of the travel
      const ln = 46 * U;
      ctx.beginPath();
      ctx.moveTo(bx2, by2);
      ctx.lineTo(bx2 + Math.cos(tang) * ln, by2 + Math.sin(tang) * ln);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // cases
  let cases = 0;
  for (const bag of BAGS) {
    const s = bagS(bag, t);
    if (s < FLAP_S && s > 0.02) cases++;
    drawBag(bag, t, dist);
  }

  // flap curtain strips at the wall opening
  for (let k = 0; k < 5; k++) {
    const sk = FLAP_S + 0.004 + k * 0.006;
    const phi = Math.PI * 2 * sk;
    let lean = 0;
    for (const bag of BAGS) {
      const bs = bagS(bag, t);
      const prox = Math.max(0, 1 - Math.abs(bs - sk) / 0.02);
      lean = Math.max(lean, 0.012 * prox);
    }
    const ix = cx + (rx - bw) * Math.cos(phi);
    const iy = cy + (ry - bw) * Math.sin(phi);
    const op = phi + lean;
    const ox = cx + (rx + bw) * Math.cos(op);
    const oy = cy + (ry + bw) * Math.sin(op);
    ctx.strokeStyle = '#262d38';
    ctx.lineWidth = 7 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.quadraticCurveTo((ix + ox) / 2, (iy + oy) / 2 - 3 * U, ox, oy);
    ctx.stroke();
    ctx.fillStyle = '#3b4450';
    ctx.beginPath();
    ctx.arc(ox, oy, 3 * U, 0, Math.PI * 2);
    ctx.fill();
  }

  // equipment walls: cases emerge from behind the left wall, leave behind the right
  for (const seg of [[M.wallL, M.wallLr], [M.wallR, W]]) {
    ctx.fillStyle = '#171c24';
    ctx.beginPath();
    ctx.roundRect(seg[0], M.wallT, seg[1] - seg[0], M.wallB - M.wallT, 8);
    ctx.fill();
    ctx.strokeStyle = '#2e3641';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(seg[0] + 4, M.wallT + 4, seg[1] - seg[0] - 8, 3);
  }
  // housing throat where the belt leaves the left wall: the curtain hangs at its mouth
  ctx.fillStyle = '#171c24';
  ctx.beginPath();
  ctx.roundRect(M.wallLr - 2, M.cy - M.ry * 0.92, 50 * U + 4, M.ry * 1.65, 6);
  ctx.fill();
  ctx.strokeStyle = '#2e3641';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(M.wallLr + 2, M.cy - M.ry * 0.92 + 4, 50 * U, 3);
  // slot lips where the belt passes through
  ctx.strokeStyle = 'rgba(150,160,175,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M.wallLr + 50 * U, cy - ry * 0.73);
  ctx.lineTo(M.wallLr + 50 * U, cy + ry * 0.73);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(M.wallR, cy - ry * 0.69);
  ctx.lineTo(M.wallR, cy + ry * 0.69);
  ctx.stroke();

  // drive unit on the left wall: fan spins up with the belt
  const f = M.fan;
  ctx.fillStyle = '#10141a';
  ctx.beginPath();
  ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#39424e';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = '#5c6878';
  ctx.lineWidth = 3 * U;
  const fa = dist / (30 * U);
  for (let k = 0; k < 3; k++) {
    const a = fa + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + Math.cos(a) * (f.r - 5), f.y + Math.sin(a) * (f.r - 5));
    ctx.stroke();
  }

  // signal tower: amber standby, green running
  const lampX = M.wallLr - 24 * U;
  const lampY0 = M.wallB - 92 * U;
  const amber = t < STANDBY_END || t > (SHUT_AT + STOP_AT) / 2;
  const green = !amber;
  const lamps = [
    [lampY0, '#e8a13d', amber],
    [lampY0 + 34 * U, '#58d68d', green],
  ];
  for (const [ly, col, on] of lamps) {
    ctx.save();
    if (on) {
      ctx.shadowColor = col;
      ctx.shadowBlur = 24;
    }
    ctx.fillStyle = on ? col : '#1c222b';
    ctx.beginPath();
    ctx.arc(lampX, ly, 11 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = on ? col : '#39424e';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // --- Readouts follow the same clock ---------------------------------------------------------
  const word = t < STANDBY_END ? 'STANDBY' : t < RUN_AT ? 'STARTING' : t < SHUT_AT ? 'RUNNING' : t < STOP_AT + 0.1 ? 'STOPPING' : 'STANDBY';
  const spd = `${(v * SPEED_MS).toFixed(2)} m/s`;
  if (stateEl.textContent !== word) stateEl.textContent = word;
  if (speedEl.textContent !== spd) speedEl.textContent = spd;
  if (casesEl.textContent !== String(cases)) casesEl.textContent = String(cases);
  dotEl.classList.toggle('run', word === 'RUNNING' || word === 'STARTING');
}

new ResizeObserver(layout).observe(canvas.parentElement);
layout();
draw(0);

let clock0 = null;
document.fonts.ready.then(() => {
  clock0 = performance.now();
});

function frame(now) {
  const t = clock0 === null ? 0 : ((now - clock0) / 1000) % LOOP_S;
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
