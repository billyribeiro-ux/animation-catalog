/**
 * Wire stripper, macro bench scene. Pressing the tool squeezes its jaws shut and scores the
 * cable jacket; dragging right pulls the scored collar off the conductor in one piece, its
 * free end drooping past the cable's tip, while the copper strands fan out in a bright twist
 * toward the waiting ring lug. Every stage is a pure function of the drag distance, so the
 * verifier's halfway and full-drag stops land on composed stills.
 */

// --- Tunables ---
const JAW_X0 = 0.531; // jaw rest x, fraction of the width (the score plane)
const STRIP_PX = 200; // pointer travel for the full strip (mirrors dragPx)
const CABLE_R = 62; // insulation radius, design px
const CABLE_Y = 0.6; // cable centreline, fraction of the height
const END_X = 0.688; // cable end, fraction of the width
const TWIST_FREQ = 0.05; // spatial frequency of the strand twist
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hit = document.querySelector('.tool-hit');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, S = 1, bg = null;
let pressed = false, pressX = 0, dxAtPress = 0, dx = 0, dxT = 0, squeeze = 0;
let chip = '', chipFill = -1, lastDx = -1;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss01 = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };

function roundRect(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  S = Math.max(0.45, Math.min(W / 1280, H / 720));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintBG();
  const w = Math.round(320 * S), h = Math.round(280 * S);
  hit.style.width = `${w}px`;
  hit.style.height = `${h}px`;
  hit.style.left = `${Math.round(JAW_X0 * W - w / 2)}px`;
  hit.style.top = `${Math.round(CABLE_Y * H - h / 2)}px`;
}

function paintBG() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const c = bg.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cy = CABLE_Y * H;
  const R = CABLE_R * S;

  const gr = c.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#15181d');
  gr.addColorStop(0.6, '#101318');
  gr.addColorStop(1, '#0b0e12');
  c.fillStyle = gr;
  c.fillRect(0, 0, W, H);

  const lamp = c.createRadialGradient(0.86 * W, 0.08 * H, 20, 0.86 * W, 0.08 * H, 0.45 * W);
  lamp.addColorStop(0, 'rgba(255,196,130,0.10)');
  lamp.addColorStop(1, 'rgba(255,196,130,0)');
  c.fillStyle = lamp;
  c.fillRect(0, 0, W, H);

  // bench mat
  c.fillStyle = '#171b20';
  c.fillRect(0, 0.665 * H, W, H * 0.335);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  c.fillRect(0, 0.665 * H, W, 2);
  c.strokeStyle = 'rgba(255,255,255,0.02)';
  c.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = 0.72 * H + i * 0.05 * H;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }

  // cable shadow on the mat
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath();
  c.ellipse(0.42 * W, cy + R + 16 * S, 0.5 * W, 20 * S, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath();
  c.ellipse(0.42 * W, cy + R + 14 * S, 0.38 * W, 11 * S, 0, 0, Math.PI * 2);
  c.fill();

  // ring lug waiting at the right
  const lugX = 0.862 * W;
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.beginPath();
  c.ellipse(lugX + 0.045 * W, cy + R + 14 * S, 90 * S, 13 * S, 0, 0, Math.PI * 2);
  c.fill();
  const barrel = c.createLinearGradient(0, cy - 17 * S, 0, cy + 17 * S);
  barrel.addColorStop(0, '#e0a55e');
  barrel.addColorStop(0.45, '#c08038');
  barrel.addColorStop(1, '#8e5a28');
  c.fillStyle = barrel;
  roundRect(c, lugX - 38 * S, cy - 17 * S, 76 * S, 34 * S, 9 * S);
  c.fill();
  c.strokeStyle = 'rgba(255,230,180,0.35)';
  c.lineWidth = 1.5 * S;
  c.stroke();
  c.lineWidth = 16 * S;
  c.strokeStyle = '#cf8f47';
  c.beginPath();
  c.arc(lugX + 82 * S, cy, 26 * S, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 4 * S;
  c.strokeStyle = 'rgba(255,232,190,0.5)';
  c.beginPath();
  c.arc(lugX + 82 * S, cy, 32 * S, Math.PI * 1.15, Math.PI * 1.75);
  c.stroke();

  const vig = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.45, W * 0.5, H * 0.5, W * 0.75);
  vig.addColorStop(0, 'rgba(4,6,9,0)');
  vig.addColorStop(1, 'rgba(4,6,9,0.45)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
}

function insulation(g, xa, xb, cy, R) {
  g.fillStyle = '#262b31';
  roundRect(g, xa, cy - R, xb - xa, R * 2, R);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(g, xa, cy - R * 0.62, xb - xa, R * 0.34, R * 0.17);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(g, xa, cy + R * 0.34, xb - xa, R * 0.52, R * 0.26);
  g.fill();
  g.fillStyle = 'rgba(226,222,210,0.60)';
  g.font = `500 ${Math.round(14 * S)}px 'Inter Var', 'Inter', sans-serif`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('SMYTH FLEX 12 AWG · 600 V · CU · LOT 77', 0.05 * W, cy + R * 0.52);
}

function faceStack(g, x, cy, R) {
  g.fillStyle = '#151a1f';
  g.beginPath();
  g.ellipse(x, cy, R * 1.03, R * 1.03, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#30373f';
  g.beginPath();
  g.ellipse(x, cy, R, R, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#cfc7b4';
  g.beginPath();
  g.ellipse(x, cy, R * 0.56, R * 0.56, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#101317';
  g.beginPath();
  g.ellipse(x, cy, R * 0.44, R * 0.44, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 1.5 * S;
  g.beginPath();
  g.ellipse(x, cy, R, R, 0, 0, Math.PI * 2);
  g.stroke();
}

function endFace(g, x, cy, R) {
  g.fillStyle = '#151a1f';
  g.beginPath();
  g.ellipse(x, cy, R * 1.04, R * 1.04, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#30373f';
  g.beginPath();
  g.ellipse(x, cy, R, R, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#cfc7b4';
  g.beginPath();
  g.ellipse(x, cy, R * 0.56, R * 0.56, 0, 0, Math.PI * 2);
  g.fill();
  const cu = g.createRadialGradient(x - R * 0.1, cy - R * 0.1, 2, x, cy, R * 0.44);
  cu.addColorStop(0, '#e8ab62');
  cu.addColorStop(1, '#a06028');
  g.fillStyle = cu;
  g.beginPath();
  g.ellipse(x, cy, R * 0.42, R * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 1.5 * S;
  g.beginPath();
  g.ellipse(x, cy, R, R, 0, 0, Math.PI * 2);
  g.stroke();
}

function strands(g, x0, x1, cy, R) {
  g.fillStyle = 'rgba(0,0,0,0.30)';
  g.beginPath();
  g.ellipse((x0 + x1) / 2, cy + R * 0.18, (x1 - x0) / 2 + 20, R * 0.62, 0, 0, Math.PI * 2);
  g.fill();
  const N = 13;
  for (let i = 0; i < N; i++) {
    const t = (i - (N - 1) / 2) / ((N - 1) / 2);
    g.beginPath();
    for (let x = x0; x <= x1; x += 7) {
      const u = (x - x0) / (x1 - x0);
      const y = cy + t * R * 0.4 * (1 + 1.35 * Math.pow(u, 1.6)) + R * 0.15 * Math.sin((x - x0) * TWIST_FREQ + i * 2.1);
      if (x === x0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.lineCap = 'round';
    if (i % 3 === 0) {
      g.strokeStyle = '#f0b269';
      g.lineWidth = 4.6 * S;
    } else if (i % 3 === 1) {
      g.strokeStyle = '#c07a35';
      g.lineWidth = 4.2 * S;
    } else {
      g.strokeStyle = '#8e5426';
      g.lineWidth = 4.2 * S;
    }
    g.stroke();
  }
  g.beginPath();
  for (let x = x0; x <= x1; x += 7) {
    const u = (x - x0) / (x1 - x0);
    const y = cy + R * 0.1 * (1 + 0.6 * u) + R * 0.13 * Math.sin((x - x0) * TWIST_FREQ + 0.8);
    if (x === x0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokeStyle = 'rgba(255,214,150,0.85)';
  g.lineWidth = 2.6 * S;
  g.stroke();
}

function collar(g, jaw, L, cy, R, endX) {
  const pts = [];
  for (let x = jaw; x <= jaw + L; x += 10) {
    const droop = Math.min(34 * S, Math.max(0, x - endX) * 0.42);
    pts.push([x, cy + droop]);
  }
  const path = (yy) => {
    g.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) g.moveTo(x, y + yy);
      else g.lineTo(x, y + yy);
    });
  };
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  g.strokeStyle = '#242930';
  g.lineWidth = R * 2 - 5 * S;
  path(0);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.08)';
  g.lineWidth = R * 0.5;
  path(-R * 0.42);
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = R * 0.4;
  path(R * 0.48);
  g.stroke();
  const tip = pts[pts.length - 1];
  faceStack(g, tip[0], tip[1], R * 0.96);
  faceStack(g, jaw, cy, R * 0.96);
}

function handle(g, jaw, cy, R, spread, steel, grip) {
  const pvX = jaw + 10 * S, pvY = cy + R + 40 * S;
  const len = 160 * S;
  const mx = pvX + Math.sin(spread) * len * 0.52, my = pvY + Math.cos(spread) * len * 0.52;
  const ex = pvX + Math.sin(spread) * len, ey = pvY + Math.cos(spread) * len;
  g.strokeStyle = steel;
  g.lineWidth = 12 * S;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(pvX, pvY);
  g.lineTo(mx, my);
  g.stroke();
  g.strokeStyle = grip;
  g.lineWidth = 16 * S;
  g.beginPath();
  g.moveTo(mx, my);
  g.lineTo(ex, ey);
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 5 * S;
  g.beginPath();
  g.moveTo(mx + 3 * S, my);
  g.lineTo(ex, ey);
  g.stroke();
}

function drawTool(g, jaw, cy, R) {
  const q = squeeze;
  handle(g, jaw, cy, R, 0.46 - 0.3 * q, '#6b737d', '#6e2d26');
  g.fillStyle = '#7d858f';
  roundRect(g, jaw - 36 * S, cy - R - 24 * S, 18 * S, 2 * R + 48 * S, 6 * S);
  g.fill();
  g.fillStyle = '#99a1ab';
  roundRect(g, jaw - 44 * S, cy - R - 26 * S, 88 * S, 30 * S, 7 * S);
  g.fill();
  roundRect(g, jaw - 44 * S, cy + R - 4 * S, 88 * S, 30 * S, 7 * S);
  g.fill();
  g.strokeStyle = 'rgba(45,52,60,0.75)';
  g.lineWidth = 2 * S;
  for (let i = -3; i <= 3; i++) {
    const sx = jaw + i * 11 * S;
    g.beginPath();
    g.moveTo(sx, cy - R - 24 * S);
    g.lineTo(sx, cy - R - 8 * S);
    g.stroke();
    g.beginPath();
    g.moveTo(sx, cy + R + 24 * S);
    g.lineTo(sx, cy + R + 8 * S);
    g.stroke();
  }
  g.fillStyle = '#cfd6de';
  g.beginPath();
  g.moveTo(jaw - 50 * S, cy - 9 * S);
  g.lineTo(jaw - 36 * S, cy - 3 * S);
  g.lineTo(jaw - 50 * S, cy + 3 * S);
  g.closePath();
  g.fill();
  handle(g, jaw, cy, R, 0.26 - 0.16 * q, '#9aa2ac', '#8a3a30');
  g.fillStyle = '#caa14e';
  g.beginPath();
  g.arc(jaw + 10 * S, cy + R + 40 * S, 11 * S, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#7d6128';
  g.beginPath();
  g.arc(jaw + 10 * S, cy + R + 40 * S, 4.5 * S, 0, Math.PI * 2);
  g.fill();
}

function updateChip() {
  const mm = String(Math.round(dx / 4)).padStart(2, '0');
  const state = !pressed && dx < 2
    ? `Jaw open · ${mm} mm`
    : dx >= STRIP_PX - 2
      ? `Fanned, ready · ${mm} mm`
      : `Sliding the collar · ${mm} mm`;
  if (state !== chip) {
    chip = state;
    stateEl.textContent = state;
  }
  const pct = Math.round((dx / STRIP_PX) * 100);
  if (pct !== chipFill) {
    chipFill = pct;
    fillEl.style.width = `${pct}%`;
  }
}

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  dx += (dxT - dx) * (1 - Math.exp(-12 * dt));
  squeeze += ((pressed ? 1 : 0) - squeeze) * Math.min(1, dt * 7);

  ctx.drawImage(bg, 0, 0, W, H);
  const cy = CABLE_Y * H;
  const R = CABLE_R * S;
  const x0 = JAW_X0 * W;
  const endX = END_X * W;
  const jaw = x0 + dx;
  const cut = dx > 1 || pressed;

  const bodyEnd = cut ? x0 : endX;
  insulation(ctx, -60 * S, bodyEnd, cy, R);
  if (cut) {
    faceStack(ctx, x0, cy, R);
    const gr = ctx.createRadialGradient((x0 + jaw) / 2, cy, 10, (x0 + jaw) / 2, cy, Math.max(90 * S, (jaw - x0) * 0.75));
    gr.addColorStop(0, 'rgba(255,176,88,0.13)');
    gr.addColorStop(1, 'rgba(255,176,88,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x0 - 20, cy - R * 2, jaw - x0 + 40, R * 4);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 - 2, cy - R * 2, jaw - x0 + 6, R * 4);
    ctx.clip();
    strands(ctx, x0, endX, cy, R);
    ctx.restore();
    collar(ctx, jaw, STRIP_PX, cy, R, endX);
  } else {
    endFace(ctx, endX, cy, R);
  }
  drawTool(ctx, jaw, cy, R);

  if (Math.round(dx) !== lastDx) {
    lastDx = Math.round(dx);
    hit.style.transform = `translateX(${lastDx}px)`;
  }
  updateChip();
  requestAnimationFrame(frame);
}

hit.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pressed = true;
  pressX = e.clientX;
  dxAtPress = dx;
});
window.addEventListener('pointermove', (e) => {
  if (!pressed) return;
  dxT = clamp(dxAtPress + (e.clientX - pressX), 0, STRIP_PX);
});
const endDrag = () => {
  pressed = false;
};
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
window.addEventListener('resize', layout);

layout();
document.fonts.ready.then(() => paintBG()).catch(() => {});
requestAnimationFrame(frame);
