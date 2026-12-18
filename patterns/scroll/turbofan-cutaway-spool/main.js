/**
 * Turbofan cutaway, spooled by scroll.
 *
 * A fixed canvas stage sits behind a tall spacer track. Every frame is a pure function of
 * scroll progress, so the gate's 0 / 50 / 100% stops land on three settled states: the cold
 * fan at rest, the spool-up (compressor stages blurring, combustor lit orange) and full
 * thrust with an exhaust cone in heat shimmer. The bypass duct is coded cyan, the core gas
 * path amber, and callout labels sit beside the parts they measure.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 600; // scroll track height, in viewport heights
const SPOOL_START = 0.14; // scroll progress where the spool-up begins
const SPOOL_END = 0.86; // scroll progress where full thrust is reached
const FAN_TURNS = 2.6; // fan revolutions across the whole scroll
const BLADES = 16; // blades on the front fan disk
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(stage);
layout();

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const n1El = document.querySelector('[data-n1]');
const egtEl = document.querySelector('[data-egt]');
const thrEl = document.querySelector('[data-thrust]');
const fillEl = document.querySelector('[data-fill]');
const stageRows = [...document.querySelectorAll('[data-stage]')];

const LABEL_FONT = '500 12px "Inter Var", Inter, system-ui, sans-serif';

function readProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 1 ? clamp01(window.scrollY / max) : 0;
}

function callout(text, lx, ly, tx, ty) {
  ctx.font = LABEL_FONT;
  const w = ctx.measureText(text).width;
  ctx.strokeStyle = 'rgba(203, 216, 229, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = 'rgba(203, 216, 229, 0.9)';
  ctx.beginPath();
  ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(12, 16, 21, 0.72)';
  ctx.beginPath();
  ctx.roundRect(lx - 8, ly - 11, w + 16, 22, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.stroke();
  ctx.fillStyle = '#c9d3de';
  ctx.fillText(text, lx, ly + 4);
}

function chevron(x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x - s, y - s * 0.6);
  ctx.lineTo(x + s * 0.45, y);
  ctx.lineTo(x - s, y + s * 0.6);
  ctx.stroke();
}

function draw(p) {
  const s = smooth(SPOOL_START, SPOOL_END, p);
  const thrust = smooth(0.7, 1, p);
  const ax = H * 0.47;
  const x0 = W * 0.43;
  const xN = W * 0.885;
  const L = xN - x0;
  const rn = H * 0.265;
  const fanX = W * 0.48;
  const rHub = H * 0.034;
  const innerWall = (x) => H * (0.175 - 0.1 * clamp01((x - x0) / L));
  const coreWall = (x) => H * (0.1 - 0.048 * clamp01((x - fanX) / (xN - fanX)));
  const rFan = innerWall(fanX);
  const groundY = H * 0.88;

  // background, warm glow, blueprint grid
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0e12');
  bg.addColorStop(0.55, '#10151b');
  bg.addColorStop(1, '#0a0d10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(x0 + L * 0.4, ax, 0, x0 + L * 0.4, ax, H * 0.8);
  glow.addColorStop(0, `rgba(255, 122, 40, ${0.05 + 0.1 * s})`);
  glow.addColorStop(1, 'rgba(255, 122, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(148, 170, 196, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 64; gx < W; gx += 64) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
  }
  for (let gy = 64; gy < H; gy += 64) {
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
  }
  ctx.stroke();

  // ground rail and test stand
  ctx.strokeStyle = 'rgba(203, 216, 229, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W * 0.4, groundY);
  ctx.lineTo(W * 0.985, groundY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(203, 216, 229, 0.14)';
  ctx.beginPath();
  for (let gx = W * 0.43; gx < W * 0.97; gx += W * 0.055) {
    ctx.moveTo(gx, groundY);
    ctx.lineTo(gx + 10, groundY + 7);
  }
  ctx.stroke();
  ctx.strokeStyle = '#2c353f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(W * 0.55, ax + rn * 0.98);
  ctx.lineTo(W * 0.525, groundY);
  ctx.moveTo(W * 0.76, ax + rn * 0.46);
  ctx.lineTo(W * 0.78, groundY);
  ctx.stroke();
  ctx.fillStyle = '#2c353f';
  ctx.fillRect(W * 0.505, groundY - 5, W * 0.045, 5);
  ctx.fillRect(W * 0.762, groundY - 5, W * 0.045, 5);

  // nacelle shell
  const shell = ctx.createLinearGradient(0, ax - rn, 0, ax + rn);
  shell.addColorStop(0, '#1d242c');
  shell.addColorStop(0.5, '#27303a');
  shell.addColorStop(1, '#171d24');
  ctx.beginPath();
  ctx.moveTo(x0, ax - rn * 0.86);
  ctx.bezierCurveTo(x0 + L * 0.16, ax - rn * 1.05, x0 + L * 0.42, ax - rn * 1.04, x0 + L * 0.62, ax - rn * 0.78);
  ctx.quadraticCurveTo(x0 + L * 0.82, ax - rn * 0.55, xN, ax - rn * 0.46);
  ctx.lineTo(xN, ax + rn * 0.46);
  ctx.quadraticCurveTo(x0 + L * 0.82, ax + rn * 0.55, x0 + L * 0.62, ax + rn * 0.78);
  ctx.bezierCurveTo(x0 + L * 0.42, ax + rn * 1.04, x0 + L * 0.16, ax + rn * 1.05, x0, ax + rn * 0.86);
  ctx.closePath();
  ctx.fillStyle = shell;
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 228, 240, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // cut interior
  ctx.beginPath();
  ctx.moveTo(x0 + 4, ax - innerWall(x0 + 4));
  ctx.lineTo(xN - 4, ax - innerWall(xN - 4));
  ctx.lineTo(xN - 4, ax + innerWall(xN - 4));
  ctx.lineTo(x0 + 4, ax + innerWall(x0 + 4));
  ctx.closePath();
  ctx.fillStyle = '#0b0f14';
  ctx.fill();

  // intake ahead of the fan
  ctx.fillStyle = 'rgba(92, 207, 236, 0.06)';
  ctx.fillRect(x0 + 4, ax - rFan, fanX - x0 - 4, rFan * 2);

  // bypass duct tint, top and bottom
  for (const e of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(fanX, ax + e * innerWall(fanX));
    ctx.lineTo(xN - 4, ax + e * innerWall(xN - 4));
    ctx.lineTo(xN - 4, ax + e * coreWall(xN - 4));
    ctx.lineTo(fanX, ax + e * coreWall(fanX));
    ctx.closePath();
    ctx.fillStyle = 'rgba(92, 207, 236, 0.1)';
    ctx.fill();
  }

  // core gas path tint
  ctx.beginPath();
  ctx.moveTo(fanX, ax + coreWall(fanX));
  ctx.lineTo(xN, ax + coreWall(xN));
  ctx.lineTo(xN, ax - coreWall(xN));
  ctx.lineTo(fanX, ax - coreWall(fanX));
  ctx.closePath();
  ctx.fillStyle = `rgba(255, 150, 70, ${0.05 + 0.09 * s})`;
  ctx.fill();

  // shaft
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = 'rgba(160, 175, 190, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(fanX, ax);
  ctx.lineTo(W * 0.775, ax);
  ctx.stroke();
  ctx.setLineDash([]);

  // fan disk: case ring, blur annulus, blades with motion-blur ghosts
  const spin = p * FAN_TURNS * Math.PI * 2;
  ctx.save();
  ctx.translate(fanX, ax);
  if (s > 0.02) {
    ctx.fillStyle = `rgba(196, 218, 236, ${0.05 + 0.1 * s})`;
    ctx.beginPath();
    ctx.arc(0, 0, rFan, 0, Math.PI * 2);
    ctx.arc(0, 0, rHub, 0, Math.PI * 2, true);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(8, 11, 15, 0.85)';
  ctx.lineWidth = H * 0.016;
  ctx.beginPath();
  ctx.arc(0, 0, rFan, 0, Math.PI * 2);
  ctx.stroke();
  const ghosts = 1 + Math.round(5 * s);
  ctx.lineCap = 'round';
  for (let g = ghosts - 1; g >= 0; g--) {
    const ga = spin + (g - (ghosts - 1) / 2) * 0.14 * (0.4 + s);
    ctx.strokeStyle = g === 0 ? 'rgba(216, 230, 242, 0.92)' : `rgba(216, 230, 242, ${0.07 + 0.05 * s})`;
    ctx.lineWidth = H * 0.01;
    ctx.beginPath();
    for (let i = 0; i < BLADES; i++) {
      const a = ga + (i * Math.PI * 2) / BLADES;
      const sw = 0.42;
      ctx.moveTo(Math.cos(a) * rHub, Math.sin(a) * rHub);
      ctx.quadraticCurveTo(Math.cos(a + sw * 0.5) * rFan * 0.6, Math.sin(a + sw * 0.5) * rFan * 0.6, Math.cos(a + sw) * rFan * 0.985, Math.sin(a + sw) * rFan * 0.985);
    }
    ctx.stroke();
  }
  ctx.restore();

  // spinner cone with a rotating spiral mark
  const coneBase = H * 0.055;
  const conePath = () => {
    ctx.beginPath();
    ctx.moveTo(x0 - H * 0.012, ax);
    ctx.lineTo(fanX + H * 0.006, ax - coneBase);
    ctx.lineTo(fanX + H * 0.006, ax + coneBase);
    ctx.closePath();
  };
  conePath();
  ctx.fillStyle = '#2e3842';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 228, 240, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const mx = x0 + (fanX - x0) * 0.45;
  ctx.save();
  conePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(230, 240, 248, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx + Math.cos(spin) * H * 0.02, ax - coneBase);
  ctx.lineTo(mx + Math.cos(spin + Math.PI) * H * 0.02, ax + coneBase);
  ctx.stroke();
  ctx.restore();

  // compressor and turbine blade rows (rotor + stator), with blur ghosts when spooled
  function bladeRow(x, tilt, color, blur, width) {
    for (const e of [1, -1]) {
      const wallR = coreWall(x);
      const top = ax + e * (wallR - H * 0.006);
      const bot = ax + e * (rHub + H * 0.012);
      const copies = 1 + Math.round(2 * blur);
      for (let c = 0; c < copies; c++) {
        ctx.globalAlpha = c === 0 ? 1 : 0.25;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        const off = (c - (copies - 1) / 2) * H * 0.012 * blur;
        ctx.beginPath();
        ctx.moveTo(x + off, top);
        ctx.lineTo(x + off + tilt * H * 0.02 * (0.5 + blur), bot);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  const compN = 7;
  const compX0 = fanX + W * 0.018;
  const compX1 = W * 0.605;
  for (let i = 0; i < compN; i++) {
    const x = compX0 + ((compX1 - compX0) * i) / (compN - 1);
    bladeRow(x, 1, 'rgba(214, 228, 240, 0.75)', s, H * 0.006);
    bladeRow(x + W * 0.006, -0.55, 'rgba(150, 166, 182, 0.42)', 0, H * 0.004);
  }
  bladeRow(W * 0.695, -1, 'rgba(255, 176, 116, 0.85)', s, H * 0.006);
  bladeRow(W * 0.73, 0.6, 'rgba(255, 150, 90, 0.5)', s, H * 0.005);
  bladeRow(W * 0.765, -0.9, 'rgba(255, 176, 116, 0.7)', s, H * 0.006);

  // combustor annulus with glow and injectors
  const cbX = W * 0.615;
  const cbW = W * 0.058;
  const cbR1 = H * 0.056;
  const cbR2 = H * 0.096;
  for (const e of [1, -1]) {
    const grad = ctx.createLinearGradient(0, ax, 0, ax + e * cbR2);
    grad.addColorStop(0, `rgba(255, 108, 40, ${0.22 + 0.55 * s})`);
    grad.addColorStop(1, 'rgba(56, 30, 18, 0.9)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(cbX, Math.min(ax + e * cbR1, ax + e * cbR2), cbW, cbR2 - cbR1, H * 0.014);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 160, 90, ${0.35 + 0.4 * s})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  if (s > 0.03) {
    const fg = ctx.createRadialGradient(cbX + cbW * 0.5, ax, 2, cbX + cbW * 0.5, ax, H * 0.1);
    fg.addColorStop(0, `rgba(255, 208, 150, ${0.5 * s})`);
    fg.addColorStop(0.5, `rgba(255, 122, 48, ${0.22 * s})`);
    fg.addColorStop(1, 'rgba(255, 122, 48, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(cbX - H * 0.06, ax - H * 0.11, cbW + H * 0.12, H * 0.22);
  }
  ctx.fillStyle = `rgba(255, 200, 150, ${0.4 + 0.4 * s})`;
  for (const e of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(cbX + cbW * (0.18 + 0.21 * i), ax + e * (cbR2 + 3), 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // tail cone and nozzle ring
  ctx.beginPath();
  ctx.moveTo(W * 0.775, ax - H * 0.038);
  ctx.lineTo(W * 0.775, ax + H * 0.038);
  ctx.lineTo(xN + W * 0.004, ax);
  ctx.closePath();
  ctx.fillStyle = '#252e38';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 228, 240, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 170, 110, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(xN, ax, W * 0.004, coreWall(xN), 0, 0, Math.PI * 2);
  ctx.stroke();

  // exhaust plume with shimmering wavy edges and mach diamonds
  if (thrust > 0.01) {
    const pl = W * 0.995 - xN;
    const steps = 16;
    const edge = (t) => coreWall(xN) * (1 + 1.9 * t * thrust) + Math.sin(t * 26 - p * 18) * H * 0.008 * thrust * t;
    const grad = ctx.createLinearGradient(xN, 0, xN + pl, 0);
    grad.addColorStop(0, `rgba(255, 190, 120, ${0.62 * thrust})`);
    grad.addColorStop(0.45, `rgba(255, 132, 56, ${0.3 * thrust})`);
    grad.addColorStop(1, 'rgba(255, 132, 56, 0)');
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      ctx.lineTo(xN + pl * t, ax - edge(t));
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      ctx.lineTo(xN + pl * t, ax + edge(t));
    }
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      ctx.lineTo(xN + pl * t, ax - edge(t) * 0.45);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      ctx.lineTo(xN + pl * t, ax + edge(t) * 0.45);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 236, 200, ${0.28 * thrust})`;
    ctx.fill();
    ctx.fillStyle = `rgba(255, 226, 180, ${0.5 * thrust})`;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(xN + pl * (0.14 + i * 0.2), ax, pl * 0.02, coreWall(xN) * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // flow chevrons: cyan in the bypass duct, amber down the core
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(92, 207, 236, ${0.5 + 0.3 * s})`;
  for (const e of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      const lane = i % 2;
      const fr = (i * 0.19 + p * 0.9 + lane * 0.5) % 1;
      const x = fanX + (xN - 6 - fanX) * fr;
      const y = ax + e * (coreWall(x) + (innerWall(x) - coreWall(x)) * (0.32 + 0.34 * lane));
      chevron(x, y, 7);
    }
  }
  ctx.strokeStyle = `rgba(255, 162, 87, ${0.45 + 0.35 * s})`;
  for (let i = 0; i < 5; i++) {
    const fr = (i * 0.22 + p * 0.7 + 0.1) % 1;
    const x = fanX + W * 0.02 + (xN - fanX - W * 0.03) * fr;
    const y = ax + (i % 2 === 0 ? -1 : 1) * H * 0.02;
    chevron(x, y, 6);
  }

  // colour-code legend
  function legend(x, y, color, text) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y - 5, 16, 10, 3);
    ctx.fill();
    ctx.font = LABEL_FONT;
    ctx.fillStyle = '#aeb8c4';
    ctx.fillText(text, x + 24, y + 4);
  }
  legend(W * 0.845, H * 0.052, 'rgba(92, 207, 236, 0.8)', 'BYPASS AIR');
  legend(W * 0.845, H * 0.088, 'rgba(255, 162, 87, 0.85)', 'CORE FLOW');

  // callouts beside the parts they measure
  callout('Fan · 16 blades', W * 0.52, H * 0.12, fanX, ax - rFan);
  callout('Bypass duct', W * 0.6, H * 0.085, W * 0.6, ax - innerWall(W * 0.6));
  callout('HP compressor', W * 0.545, H * 0.185, W * 0.552, ax - coreWall(W * 0.552));
  callout('Combustor', W * 0.64, H * 0.845, W * 0.644, ax + H * 0.096);
  callout('Turbine', W * 0.755, H * 0.165, W * 0.72, ax - H * 0.058);
  callout('Exhaust cone', W * 0.845, H * 0.84, W * 0.83, ax + H * 0.02);

  // readouts
  n1El.textContent = `${Math.round(s * 100)}%`;
  egtEl.textContent = `${Math.round(15 + 715 * s * s)}°C`;
  thrEl.textContent = `${Math.round(120 * Math.pow(s, 1.6))} kN`;
  const active = s < 0.04 ? 0 : s < 0.9 ? 1 : 2;
  stageRows.forEach((row, i) => row.classList.toggle('on', i === active));
  fillEl.style.transform = `scaleX(${p})`;
}

function frame() {
  draw(readProgress());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
