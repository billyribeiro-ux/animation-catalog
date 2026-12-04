/**
 * Force-directed network graph. Nodes repel each other, springs hold the edges, a soft
 * pull keeps the cloud centred, and the force floor never reaches zero: a low ambient
 * strength plus a per-node sway keep the layout breathing long after it settles. A
 * highlight ring travels from hub to hub so the eye always has an anchor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODES = 64;        // nodes in the graph
const HUBS = 5;          // hub nodes, one per service
const CROSS_LINKS = 12;  // extra links added over the hub-and-spoke tree
const COOL = 1.7;        // seconds for the layout to relax to its ambient floor
const AMBIENT = 0.3;     // force floor once settled, keeps the graph alive
const REST_FRAC = 0.085; // spring rest length as a fraction of the smaller viewport side
const SWAY = 7;          // px/s^2 of ambient drift per node
const HUB_BEAT = 1.3;    // seconds the highlight ring spends on each hub
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = '"Inter Var", sans-serif';
const PAPER = '#f3efe6';
const INK = '#2a2620';
const ACCENT = '#cf4f1d';

let seed = 20260;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const N = NODES;
const px = new Float32Array(N);
const py = new Float32Array(N);
const vx = new Float32Array(N);
const vy = new Float32Array(N);
const ax = new Float32Array(N);
const ay = new Float32Array(N);
const deg = new Uint8Array(N);
const noder = new Float32Array(N);
const ph = new Float32Array(N);
const isHub = new Uint8Array(N);
const ea = [];
const eb = [];
const et = [];
const HUB_NAMES = ['AUTH', 'LEDGER', 'STREAM', 'EDGE', 'VAULT'];

(function build() {
  const dup = new Set();
  const add = (a, b) => {
    const key = a < b ? a * 1000 + b : b * 1000 + a;
    if (a === b || dup.has(key)) return;
    dup.add(key);
    ea.push(a);
    eb.push(b);
    et.push((isHub[a] ? 1 : 0) + (isHub[b] ? 1 : 0));
    deg[a]++;
    deg[b]++;
  };
  for (let h = 0; h < HUBS; h++) isHub[h] = 1;
  for (let i = HUBS; i < N; i++) add(i % HUBS, i);
  for (let k = 0; k < CROSS_LINKS; k++) add(Math.floor(rand() * N), Math.floor(rand() * N));
  for (let i = 0; i < N; i++) ph[i] = rand() * TAU;
})();

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, cx0 = 0, cy0 = 0, rest = 60, glowSprite = null;
let bx0 = 0, bx1 = 0, by0 = 0, by1 = 0;
let started = false;
let last = 0;
let energy = 0;

function makeGlow(rgb) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},0.42)`);
  grad.addColorStop(0.45, `rgba(${rgb},0.12)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx0 = W * 0.6;
  cy0 = H * 0.53;
  rest = Math.min(W, H) * REST_FRAC;
  bx0 = W * 0.31;
  bx1 = W - 56;
  by0 = 64;
  by1 = H - 76;
  glowSprite = makeGlow('207,79,29');
}

function start() {
  started = true;
  const R0 = Math.min(W, H) * 0.3;
  for (let h = 0; h < HUBS; h++) {
    const a = (h / HUBS) * TAU;
    px[h] = cx0 + Math.cos(a) * R0;
    py[h] = cy0 + Math.sin(a) * R0;
    noder[h] = 6.5 + deg[h] * 0.18;
  }
  for (let i = HUBS; i < N; i++) {
    const h = i % HUBS;
    px[i] = px[h] + (rand() - 0.5) * R0 * 1.5;
    py[i] = py[h] + (rand() - 0.5) * R0 * 1.5;
    noder[i] = 2.3 + rand() * 1.4 + Math.min(deg[i], 4) * 0.3;
  }
}

function step(dt, t) {
  const alpha = AMBIENT + (1 - AMBIENT) * Math.exp(-t / COOL);
  const KR = 150000 * alpha;
  const KS = 20 * alpha;
  const KC = 0.9 * alpha;
  ax.fill(0);
  ay.fill(0);
  for (let i = 0; i < N; i++) {
    ax[i] += (cx0 - px[i]) * KC + Math.sin(t * 0.8 + ph[i]) * SWAY + Math.cos(t * 0.61 + ph[i] * 1.7) * SWAY * 0.6;
    ay[i] += (cy0 - py[i]) * KC + Math.cos(t * 0.72 + ph[i] * 1.3) * SWAY * 0.8;
    if (px[i] < bx0 + 40) ax[i] += (bx0 + 40 - px[i]) * 6;
    if (px[i] > bx1 - 40) ax[i] -= (px[i] - bx1 + 40) * 6;
    if (py[i] < by0 + 40) ay[i] += (by0 + 40 - py[i]) * 6;
    if (py[i] > by1 - 40) ay[i] -= (py[i] - by1 + 40) * 6;
  }
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const dx = px[j] - px[i];
      const dy = py[j] - py[i];
      const d2 = dx * dx + dy * dy;
      if (d2 < 1) continue;
      const f = KR / (d2 + 400);
      const inv = f / Math.sqrt(d2);
      ax[i] -= dx * inv;
      ay[i] -= dy * inv;
      ax[j] += dx * inv;
      ay[j] += dy * inv;
    }
  }
  for (let e = 0; e < ea.length; e++) {
    const i = ea[e];
    const j = eb[e];
    const dx = px[j] - px[i];
    const dy = py[j] - py[i];
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const f = (d - rest) * KS;
    ax[i] += (dx / d) * f;
    ay[i] += (dy / d) * f;
    ax[j] -= (dx / d) * f;
    ay[j] -= (dy / d) * f;
  }
  const steps = dt > 0.025 ? 3 : 2;
  const h = dt / steps;
  const damp = Math.pow(0.88, h * 60);
  for (let s = 0; s < steps; s++) {
    let e2 = 0;
    for (let i = 0; i < N; i++) {
      let nvx = (vx[i] + ax[i] * h) * damp;
      let nvy = (vy[i] + ay[i] * h) * damp;
      const sp = Math.sqrt(nvx * nvx + nvy * nvy);
      if (sp > 160) {
        nvx = (nvx / sp) * 160;
        nvy = (nvy / sp) * 160;
      }
      vx[i] = nvx;
      vy[i] = nvy;
      px[i] += nvx * h;
      py[i] += nvy * h;
      e2 += nvx * nvx + nvy * nvy;
    }
    energy = e2 / N;
  }
}

function drawEdges() {
  ctx.lineCap = 'round';
  const styles = ['rgba(93,86,74,0.28)', 'rgba(93,86,74,0.45)', 'rgba(120,60,30,0.6)'];
  const widths = [1, 1.2, 1.6];
  for (let pass = 0; pass < 3; pass++) {
    ctx.beginPath();
    for (let e = 0; e < ea.length; e++) {
      if (et[e] !== pass) continue;
      ctx.moveTo(px[ea[e]], py[ea[e]]);
      ctx.lineTo(px[eb[e]], py[eb[e]]);
    }
    ctx.strokeStyle = styles[pass];
    ctx.lineWidth = widths[pass];
    ctx.stroke();
  }
}

function render(now) {
  const t = now / 1000;
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
  last = now;
  if (!started) start();
  if (dt > 0) step(dt, t);

  ctx.clearRect(0, 0, W, H);
  drawEdges();

  // Hub glows, then all nodes.
  for (let h = 0; h < HUBS; h++) {
    const size = noder[h] * 7 * (1 + 0.12 * Math.sin(t * 2.2 + h * 1.9));
    ctx.drawImage(glowSprite, px[h] - size / 2, py[h] - size / 2, size, size);
  }
  for (let i = 0; i < N; i++) {
    ctx.beginPath();
    ctx.arc(px[i], py[i], noder[i], 0, TAU);
    if (isHub[i]) {
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px[i], py[i], noder[i] * 0.32, 0, TAU);
      ctx.fillStyle = '#fff6ee';
      ctx.fill();
    } else {
      ctx.fillStyle = deg[i] > 1 ? '#33302a' : '#514c42';
      ctx.fill();
    }
  }

  // Travelling highlight ring on the active hub.
  const active = Math.floor(t / HUB_BEAT) % HUBS;
  const k = (t % HUB_BEAT) / HUB_BEAT;
  ctx.beginPath();
  ctx.arc(px[active], py[active], noder[active] + 6 + k * 30, 0, TAU);
  ctx.strokeStyle = `rgba(207,79,29,${(1 - k) * 0.6})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hub labels with a paper halo.
  ctx.font = `600 10px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = PAPER;
  ctx.fillStyle = '#6f6753';
  for (let h = 0; h < HUBS; h++) {
    ctx.strokeText(HUB_NAMES[h], px[h], py[h] - noder[h] - 14);
    ctx.fillStyle = h === active ? ACCENT : '#6f6753';
    ctx.fillText(HUB_NAMES[h], px[h], py[h] - noder[h] - 14);
  }

  // Telemetry.
  ctx.textAlign = 'right';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(90,82,66,0.85)';
  ctx.fillText(`${N} NODES · ${ea.length} EDGES · E ${energy.toFixed(3)}`, W - 44, H - 66);
  ctx.fillStyle = 'rgba(207,79,29,0.9)';
  ctx.fillText(alphaLabel(t), W - 44, H - 44);
  ctx.textAlign = 'left';
}

function alphaLabel(t) {
  const alpha = AMBIENT + (1 - AMBIENT) * Math.exp(-t / COOL);
  return alpha > 0.55 ? 'SETTLING' : 'AMBIENT SWAY';
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) document.fonts.load('600 10px "Inter Var"');

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
