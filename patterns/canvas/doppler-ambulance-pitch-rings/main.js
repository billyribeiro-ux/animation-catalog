/**
 * The Doppler effect with a passing ambulance. The siren emits a wavefront every half
 * second; each ring expands at the speed of sound from the point where it was emitted, so
 * rings bunch up ahead of the moving source and stretch out behind it. A listener at the
 * curb receives a pitch computed from the radial velocity, drawn live next to them and as a
 * full predicted curve along the bottom. The night backdrop is pre-rendered once per
 * resize; the frame loop draws rings, the ambulance and the readouts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11;         // seconds for one left-to-right pass
const EMIT = 0.5;        // seconds between wavefronts
const C_PX = 355;        // px/s, the speed of sound in scene units
const F0 = 740;          // siren frequency, Hz
const F_MIN = 480;       // bottom of the pitch graph, Hz
const F_MAX = 1300;      // top of the pitch graph, Hz
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const RING_SLOTS = 48;
const rings = Array.from({ length: RING_SLOTS }, () => ({ t0: -1, x0: 0 }));
let ringPtr = 0;
let lastEmit = -1;

let W = 1;
let H = 1;
let roadY = 0;
let listenerX = 0;
let listenerY = 0;
let backdrop = null;
let glowRed = null;
let glowBlue = null;

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function sourceX(t) {
  return -150 + (W + 300) * (t % LOOP) / LOOP;
}

function receivedPitch(t) {
  const sx = sourceX(t);
  const sy = roadY - 30;
  const dx = listenerX - sx;
  const dy = listenerY - sy;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const v = (W + 300) / LOOP;
  const vr = (v * dx) / dist; // positive while the source approaches
  return (F0 * C_PX) / (C_PX - vr);
}

function makeGlow(color) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  rg.addColorStop(0, color);
  rg.addColorStop(1, 'rgba(11, 16, 32, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
  return c;
}

function buildBackdrop() {
  backdrop = document.createElement('canvas');
  backdrop.width = Math.round(W * DPR);
  backdrop.height = Math.round(H * DPR);
  const g = backdrop.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b1020');
  sky.addColorStop(0.5, '#141d36');
  sky.addColorStop(1, '#1a2440');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // moon
  g.beginPath();
  g.arc(W * 0.82, H * 0.14, 26, 0, Math.PI * 2);
  g.fillStyle = '#e6ecf8';
  g.fill();
  g.globalAlpha = 0.5;
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(230, 236, 248, ' + (0.2 + 0.5 * hash(i * 3.3)).toFixed(2) + ')';
    g.fillRect(hash(i) * W, hash(i + 99) * H * 0.4, 1.6, 1.6);
  }
  g.globalAlpha = 1;

  // building silhouettes with lit windows
  g.fillStyle = '#10172c';
  let bx = -20;
  let i = 0;
  while (bx < W + 40) {
    const bw = 70 + hash(i) * 110;
    const bh = 90 + hash(i + 7) * 170;
    const by = roadY - 60 - bh;
    g.fillRect(bx, by, bw, bh + 60);
    for (let wy = 0; wy < bh - 24; wy += 26) {
      for (let wx = 8; wx < bw - 12; wx += 20) {
        if (hash(i * 31 + wy + wx) > 0.72) {
          g.fillStyle = 'rgba(255, 205, 120, ' + (0.35 + 0.4 * hash(wx * wy + i)).toFixed(2) + ')';
          g.fillRect(bx + wx, by + 10 + wy, 7, 9);
          g.fillStyle = '#10172c';
        }
      }
    }
    bx += bw + 14 + hash(i + 3) * 30;
    i++;
  }

  // road
  g.fillStyle = '#151a22';
  g.fillRect(0, roadY, W, 62);
  g.fillStyle = '#20262f';
  g.fillRect(0, roadY, W, 3);
  g.fillRect(0, roadY + 59, W, 3);
  g.fillStyle = 'rgba(230, 236, 248, 0.28)';
  for (let lx = 20; lx < W; lx += 90) {
    g.fillRect(lx, roadY + 30, 42, 3);
  }
  // sidewalk
  g.fillStyle = '#1d2430';
  g.fillRect(0, roadY + 62, W, H - roadY - 62);

  // street lamps with pools of warm light
  for (const lx of [W * 0.22, W * 0.62, W * 0.9]) {
    g.strokeStyle = '#2a3242';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(lx, roadY + 62);
    g.lineTo(lx, roadY - 86);
    g.lineTo(lx + 26, roadY - 86);
    g.stroke();
    g.beginPath();
    g.arc(lx + 26, roadY - 82, 6, 0, Math.PI * 2);
    g.fillStyle = '#ffd9a0';
    g.fill();
    const pool = g.createRadialGradient(lx + 26, roadY + 26, 6, lx + 26, roadY + 26, 120);
    pool.addColorStop(0, 'rgba(255, 210, 140, 0.22)');
    pool.addColorStop(1, 'rgba(255, 210, 140, 0)');
    g.fillStyle = pool;
    g.beginPath();
    g.ellipse(lx + 26, roadY + 28, 130, 34, 0, 0, Math.PI * 2);
    g.fill();
  }

  // listener at the curb
  g.strokeStyle = '#c9d3e8';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(listenerX, listenerY - 44, 7, 0, Math.PI * 2);
  g.moveTo(listenerX, listenerY - 37);
  g.lineTo(listenerX, listenerY - 14);
  g.moveTo(listenerX, listenerY - 14);
  g.lineTo(listenerX - 6, listenerY);
  g.moveTo(listenerX, listenerY - 14);
  g.lineTo(listenerX + 6, listenerY);
  g.stroke();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  roadY = H * 0.64;
  listenerX = W * 0.55;
  listenerY = roadY + 96;
  buildBackdrop();
  glowRed = makeGlow('rgba(255, 70, 60, 0.85)');
  glowBlue = makeGlow('rgba(80, 140, 255, 0.85)');
}

function drawAmbulance(t, sx) {
  const sy = roadY - 26;
  const flash = Math.floor(t * 2) % 2; // alternates every 0.5 s

  ctx.globalAlpha = 0.85;
  ctx.drawImage(flash === 0 ? glowRed : glowBlue, sx - 64, sy - 62, 96, 96);
  ctx.globalAlpha = 1;

  // light bar
  ctx.fillStyle = '#242a33';
  ctx.beginPath();
  ctx.roundRect(sx - 26, sy - 32, 44, 9, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx - 15, sy - 27, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = flash === 0 ? '#ff5348' : '#7c2a26';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx + 7, sy - 27, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = flash === 1 ? '#6ea8ff' : '#26355c';
  ctx.fill();

  // body
  ctx.fillStyle = '#e8ecef';
  ctx.beginPath();
  ctx.roundRect(sx - 48, sy - 24, 96, 40, 7);
  ctx.fill();
  ctx.fillStyle = '#c8332e';
  ctx.fillRect(sx - 48, sy + 2, 96, 7);
  ctx.fillStyle = '#2c3742';
  ctx.beginPath();
  ctx.roundRect(sx + 16, sy - 19, 22, 13, 3);
  ctx.fill();
  // red cross on the box
  ctx.fillStyle = '#c8332e';
  ctx.fillRect(sx - 36, sy - 15, 4, 12);
  ctx.fillRect(sx - 40, sy - 11, 12, 4);

  // wheels
  const spin = sx / 9;
  for (const wx of [sx - 28, sx + 28]) {
    ctx.beginPath();
    ctx.arc(wx, sy + 18, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = '#11151b';
    ctx.fill();
    ctx.strokeStyle = '#3a4148';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#565e66';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(spin) * 7, sy + 18 + Math.sin(spin) * 7);
    ctx.lineTo(wx - Math.cos(spin) * 7, sy + 18 - Math.sin(spin) * 7);
    ctx.moveTo(wx + Math.cos(spin + 1.57) * 7, sy + 18 + Math.sin(spin + 1.57) * 7);
    ctx.lineTo(wx - Math.cos(spin + 1.57) * 7, sy + 18 - Math.sin(spin + 1.57) * 7);
    ctx.stroke();
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(backdrop, 0, 0, W, H);

  const sx = sourceX(t);
  const sy = roadY - 26;

  // sight line from source to listener
  ctx.strokeStyle = 'rgba(201, 211, 232, 0.13)';
  ctx.setLineDash([3, 6]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, sy + 8);
  ctx.lineTo(listenerX, listenerY - 30);
  ctx.stroke();
  ctx.setLineDash([]);

  // wavefront rings, each expanding from where it was emitted
  const k = Math.floor(t / EMIT);
  if (k !== lastEmit) {
    lastEmit = k;
    const te = k * EMIT;
    if (sourceX(te) > -140 && sourceX(te) < W - 40) {
      const slot = rings[ringPtr % RING_SLOTS];
      ringPtr++;
      slot.t0 = te;
      slot.x0 = sourceX(te);
    }
  }
  ctx.lineWidth = 1.4;
  for (let i = 0; i < RING_SLOTS; i++) {
    const ring = rings[i];
    if (ring.t0 < 0) continue;
    const r = (t - ring.t0) * C_PX;
    if (r > 680 || r < 3) continue;
    const alpha = (1 - r / 680) * 0.5;
    ctx.strokeStyle = 'rgba(190, 210, 255, ' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(ring.x0, sy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawAmbulance(t, sx);

  // live pitch at the listener
  const f = receivedPitch(t);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 17px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#e8ecf8';
  ctx.fillText(Math.round(f) + ' Hz', listenerX, listenerY + 26);
  ctx.font = '500 9px "Inter Var"';
  ctx.fillStyle = '#7688ad';
  ctx.fillText('HEARD AT THE CURB', listenerX, listenerY + 42);

  // predicted pitch curve for the whole pass
  const gx0 = W * 0.58;
  const gw = W * 0.36;
  const gy0 = H * 0.82;
  const gh = H * 0.13;
  ctx.fillStyle = 'rgba(16, 23, 44, 0.72)';
  ctx.beginPath();
  ctx.roundRect(gx0 - 18, gy0 - 26, gw + 36, gh + 44, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 211, 232, 0.25)';
  ctx.setLineDash([2, 5]);
  const f0y = gy0 + gh - ((F0 - F_MIN) / (F_MAX - F_MIN)) * gh;
  ctx.beginPath();
  ctx.moveTo(gx0, f0y);
  ctx.lineTo(gx0 + gw, f0y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 139, 139, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let s = 0; s <= 120; s++) {
    const tp = (s / 120) * LOOP;
    const y = gy0 + gh - ((receivedPitch(tp) - F_MIN) / (F_MAX - F_MIN)) * gh;
    if (s === 0) ctx.moveTo(gx0 + (s / 120) * gw, y);
    else ctx.lineTo(gx0 + (s / 120) * gw, y);
  }
  ctx.stroke();
  const dotY = gy0 + gh - ((f - F_MIN) / (F_MAX - F_MIN)) * gh;
  ctx.beginPath();
  ctx.arc(gx0 + ((t % LOOP) / LOOP) * gw, dotY, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#ff8b8b';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '500 9px "Inter Var"';
  ctx.fillStyle = '#7688ad';
  ctx.fillText('RECEIVED PITCH OVER ONE PASS', gx0, gy0 - 8);
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([
    document.fonts.load('600 17px ui-monospace, Menlo, monospace'),
    document.fonts.load('500 9px "Inter Var"'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
