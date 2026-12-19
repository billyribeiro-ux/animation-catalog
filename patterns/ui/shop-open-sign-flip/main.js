/**
 * Shop sign flip. A hand-painted enamel sign hangs from a brass hook on a painted plank door.
 * At opening time it lifts off the hook, hesitates at the balance point, flops over and settles
 * with a pendulum wobble - CLOSED face to OPEN face - while a gloss reflection slides across
 * the enamel. Every frame is a pure function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_MS = 8800;        // length of one open-and-close day
const FLIP_AT = 1500;        // the morning flip starts
const CLOSE_AT = 5800;       // the sign flips back for the night
const WOBBLE_AMPLITUDE = 15; // degrees of the settling pendulum swing
const WOBBLE_SETTLE = 650;   // ms of decay in the pendulum swing
const PIVOT_X = 0.36;        // hook position, as a share of the frame
const PIVOT_Y = 0.222;
const SIGN_W = 480;          // sign size, in 720p units
const SIGN_H = 258;
const SWEEPS = [[700, 1150], [4100, 4500], [5150, 5550]]; // gloss windows across the enamel
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 0;
let H = 0;
let u = 1;
let bg = null;

const rnd = (s) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const easeOutCubic = (p) => 1 - (1 - p) ** 3;

function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.roundRect(x, y, w, h, rr);
}

// --- the door, drawn once into an offscreen buffer --------------------------------------------

function brassFill(g, x0, y0, x1, y1) {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, '#dcb26a');
  grad.addColorStop(0.5, '#c49a4e');
  grad.addColorStop(1, '#8a6425');
  return grad;
}

function drawRoom(g) {
  const jw = 64 * u;
  g.fillStyle = '#e6dabb';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(90,70,40,0.25)';
  g.fillRect(jw - 4, 0, 4, H);
  g.fillRect(W - jw, 0, 4, H);
  const dx0 = jw;
  const dw0 = W - 2 * jw;
  const planks = 6;
  for (let i = 0; i < planks; i++) {
    const px = dx0 + (dw0 / planks) * i;
    const pw = dw0 / planks;
    const tone = 0.94 + rnd(i * 9.3) * 0.14;
    g.fillStyle = `rgb(${Math.round(46 * tone)}, ${Math.round(74 * tone)}, ${Math.round(59 * tone)})`;
    g.fillRect(px, 0, pw + 1, H);
    g.lineWidth = 1.5;
    for (let k = 0; k < 7; k++) {
      const x0 = px + 10 * u + rnd(i * 31.7 + k * 7.3) * (pw - 20 * u);
      g.strokeStyle = k % 2 ? 'rgba(12,24,17,0.30)' : 'rgba(190,220,190,0.10)';
      g.beginPath();
      for (let y = 0; y <= H; y += 24) {
        const x = x0 + Math.sin(y * 0.012 + i * 3.1 + k * 1.7) * 6 + Math.sin(y * 0.004 + k * 2.1) * 11;
        if (y === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(8,16,11,0.5)';
    g.fillRect(px - 1.5, 0, 3, H);
  }
  // painted rails
  for (const ry of [0.3, 0.64]) {
    g.fillStyle = 'rgba(0,0,0,0.10)';
    g.fillRect(dx0, ry * H, dw0, 30 * u);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(dx0, ry * H + 30 * u, dw0, 3);
  }
  // hinges on the left
  for (const hy of [0.26, 0.66]) {
    g.fillStyle = brassFill(g, dx0 + 6 * u, hy * H - 13 * u, dx0 + 72 * u, hy * H + 13 * u);
    roundRectPath(g, dx0 + 6 * u, hy * H - 13 * u, 66 * u, 26 * u, 6 * u);
    g.fill();
    g.strokeStyle = 'rgba(70,50,15,0.6)';
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = '#6a4d1e';
    for (const sx of [0.18, 0.82]) {
      g.beginPath();
      g.arc(dx0 + 6 * u + 66 * u * sx, hy * H, 3.5 * u, 0, Math.PI * 2);
      g.fill();
    }
  }
  // handle on the right
  const hx = W - jw - 88 * u;
  const hyy = 0.38 * H;
  g.fillStyle = brassFill(g, hx, hyy - 58 * u, hx + 36 * u, hyy + 58 * u);
  roundRectPath(g, hx, hyy - 58 * u, 36 * u, 116 * u, 10 * u);
  g.fill();
  g.strokeStyle = 'rgba(70,50,15,0.6)';
  g.lineWidth = 1.5;
  g.stroke();
  const knobGrad = g.createRadialGradient(hx + 8 * u, hyy - 10 * u, 4, hx + 18 * u, hyy, 32 * u);
  knobGrad.addColorStop(0, '#e8c27c');
  knobGrad.addColorStop(1, '#967031');
  g.fillStyle = knobGrad;
  g.beginPath();
  g.arc(hx + 18 * u, hyy, 29 * u, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#6a4d1e';
  g.lineWidth = 2.5;
  g.stroke();
  // hook plate and rod
  const px = PIVOT_X * W;
  const py = PIVOT_Y * H;
  g.save();
  g.translate(px, py - 36 * u);
  g.rotate(Math.PI / 4);
  g.fillStyle = brassFill(g, -20 * u, -20 * u, 20 * u, 20 * u);
  g.fillRect(-20 * u, -20 * u, 40 * u, 40 * u);
  g.strokeStyle = 'rgba(70,50,15,0.6)';
  g.lineWidth = 1.5;
  g.strokeRect(-20 * u, -20 * u, 40 * u, 40 * u);
  g.fillStyle = '#6a4d1e';
  g.beginPath();
  g.arc(0, 0, 4 * u, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = 'rgba(5,12,8,0.3)';
  g.beginPath();
  g.ellipse(px + 10 * u, py + 16 * u, 60 * u, 10 * u, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = brassFill(g, px - 48 * u, py - 6 * u, px + 48 * u, py + 6 * u);
  roundRectPath(g, px - 48 * u, py - 6 * u, 96 * u, 12 * u, 6 * u);
  g.fill();
  g.fillStyle = 'rgba(255,240,200,0.55)';
  g.fillRect(px - 42 * u, py - 4 * u, 84 * u, 2.5 * u);
  // light and vignette
  const light = g.createLinearGradient(0, 0, W * 0.8, H);
  light.addColorStop(0, 'rgba(255,246,214,0.14)');
  light.addColorStop(0.5, 'rgba(255,246,214,0)');
  g.fillStyle = light;
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W * 0.4, H * 0.35, H * 0.35, W * 0.5, H * 0.5, H);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(5,12,8,0.42)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

// --- the flip ---------------------------------------------------------------------------------

const FLIGHT = 950; // lift + balance + flop, in ms

function shape(s) {
  if (s < 100) return 62 * easeOutCubic(s / 100);
  if (s < 350) return 62 + 16 * ((s - 100) / 250);
  if (s < 650) return 78 + 17 * ((s - 350) / 300);
  if (s < FLIGHT) {
    const p = (s - 650) / (FLIGHT - 650);
    return 95 + 100 * p * p;
  }
  const q = s - FLIGHT;
  return 180 + WOBBLE_AMPLITUDE * Math.exp(-q / WOBBLE_SETTLE) * Math.cos((q / WOBBLE_SETTLE) * 4.2);
}

function flipAngle(t) {
  if (t < FLIP_AT) return 0;
  if (t < CLOSE_AT) return t - FLIP_AT < FLIGHT + 2600 ? shape(t - FLIP_AT) : 180;
  const s = t - CLOSE_AT;
  return s < FLIGHT + 2600 ? 180 + shape(s) : 360;
}

function signFace(openFace, w, h, top, t) {
  const grad = ctx.createLinearGradient(0, top, 0, top + h);
  grad.addColorStop(0, '#f6ecd8');
  grad.addColorStop(1, '#e6d8ba');
  ctx.fillStyle = grad;
  roundRectPath(ctx, -w / 2, top, w, h, 18 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#b2372c';
  ctx.lineWidth = Math.max(3, 6 * u);
  roundRectPath(ctx, -w / 2 + 12 * u, top + 12 * u, w - 24 * u, h - 24 * u, 14 * u);
  ctx.stroke();
  ctx.strokeStyle = '#2e4a66';
  ctx.lineWidth = Math.max(1.5, 2.5 * u);
  roundRectPath(ctx, -w / 2 + 24 * u, top + 24 * u, w - 48 * u, h - 48 * u, 10 * u);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, top + h * 0.5);
  ctx.rotate(-0.02);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = openFace ? '#b2372c' : '#263845';
  ctx.font = `italic 700 ${Math.round(80 * u)}px Lora, Georgia, serif`;
  ctx.fillText(openFace ? 'OPEN' : 'CLOSED', 0, h * 0.04);
  ctx.font = `600 ${Math.round(18 * u)}px Inter, sans-serif`;
  ctx.fillStyle = openFace ? 'rgba(178,55,44,0.75)' : 'rgba(38,56,69,0.7)';
  ctx.fillText(openFace ? 'C O M E   O N   I N' : 'B A C K   A T   N I N E', 0, h * 0.28);
  ctx.restore();
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = sx * (w / 2 - 32 * u);
    const cy = top + h / 2 + sy * (h / 2 - 32 * u);
    ctx.fillStyle = '#a9853e';
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,10,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 4 * u, cy - 2 * u);
    ctx.lineTo(cx + 4 * u, cy + 2 * u);
    ctx.stroke();
  }
  for (const [a, b] of SWEEPS) {
    if (t >= a && t <= b) {
      const q = (t - a) / (b - a);
      ctx.save();
      roundRectPath(ctx, -w / 2, top, w, h, 18 * u);
      ctx.clip();
      ctx.save();
      ctx.translate(-w * 0.7 + q * w * 1.4, top + h / 2);
      ctx.rotate(-0.5);
      const band = ctx.createLinearGradient(-70 * u, 0, 70 * u, 0);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(0.5, 'rgba(255,255,255,0.34)');
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(-70 * u, -h, 140 * u, h * 2);
      ctx.restore();
      ctx.restore();
    }
  }
}

// The sign tumbles over the hook: it foreshortens to edge-on at 90 degrees, then grows back
// below the pivot with the far face toward the viewer. It always hangs below the hook.
function normDeg(d) {
  return ((d % 360) + 360) % 360;
}

function tiltFor(deg) {
  const w = normDeg(deg);
  if (w > 90 && w < 270) return (Math.max(-25, Math.min(25, w - 180)) * Math.PI) / 180;
  if (w <= 90) return (w * 0.25 * Math.PI) / 180;
  return ((360 - w) * 0.25 * Math.PI) / 180;
}

function drawSignBody(px, py, w, h, top, deg, alpha, t) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const openFace = normDeg(deg) > 90 && normDeg(deg) < 270;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(tiltFor(deg));
  ctx.scale(1 + 0.1 * Math.abs(Math.sin(rad)), Math.max(0.002, Math.abs(c)));
  ctx.globalAlpha = alpha;
  signFace(openFace, w, h, top, t);
  ctx.restore();
}

function drawSignShadow(px, py, w, h, top, c, tilt) {
  const a = 0.3 * (0.35 + 0.65 * Math.abs(c));
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(tilt * 0.6);
  ctx.scale(1 + 0.14 * Math.abs(Math.sin(tilt * 2.2)), Math.max(0.15, Math.abs(c)));
  ctx.fillStyle = `rgba(5,14,9,${a})`;
  roundRectPath(ctx, -w / 2 + 16 * u, top + 20 * u, w, h, 18 * u);
  ctx.fill();
  ctx.restore();
}

function drawEdgeSlab(px, py, w, c) {
  const th = (8 + 14 * (1 - Math.min(1, Math.abs(c) / 0.3))) * u;
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = '#d9cba7';
  roundRectPath(ctx, -w / 2, 4 * u, w, th, 8 * u);
  ctx.fill();
  ctx.fillStyle = '#b2372c';
  ctx.fillRect(-w / 2 + 10 * u, 4 * u, w - 20 * u, Math.max(1.5, 3 * u));
  ctx.fillRect(-w / 2 + 10 * u, 4 * u + th - Math.max(1.5, 3 * u), w - 20 * u, Math.max(1.5, 3 * u));
  ctx.restore();
}

function drawRing(px, py) {
  ctx.save();
  ctx.translate(px, py);
  ctx.lineWidth = Math.max(4, 9 * u);
  ctx.strokeStyle = '#8a6425';
  ctx.beginPath();
  ctx.arc(0, 2 * u, 20 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e6bd72';
  ctx.lineWidth = Math.max(1.5, 3 * u);
  ctx.beginPath();
  ctx.arc(0, 2 * u, 23 * u, -2.2, -0.6);
  ctx.stroke();
  ctx.restore();
}

function drawSign(t) {
  const deg = flipAngle(t);
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const px = PIVOT_X * W;
  const py = PIVOT_Y * H;
  const w = SIGN_W * u;
  const h = SIGN_H * u;
  const top = 26 * u;
  const speed = Math.abs(deg - flipAngle(t - 50));
  const tilt = tiltFor(deg);
  drawSignShadow(px, py, w, h, top, c, tilt);
  if (speed > 2.6) {
    drawSignBody(px, py, w, h, top, deg - 14, 0.09, t);
    drawSignBody(px, py, w, h, top, deg - 7, 0.18, t);
  }
  drawSignBody(px, py, w, h, top, deg, 1, t);
  if (Math.abs(c) < 0.3) drawEdgeSlab(px, py, w, c);
  drawRing(px, py);
}

// --- the loop ---------------------------------------------------------------------------------

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  drawSign(t);
}

function layout() {
  W = Math.max(360, stage.clientWidth);
  H = Math.max(280, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(W / 1280, H / 720);
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawRoom(g);
}

let start = null;
function frame(now) {
  if (start === null) start = now;
  render((now - start) % LOOP_MS);
  requestAnimationFrame(frame);
}

layout();
render(0);
document.fonts.ready.then(() => {
  start = null;
  requestAnimationFrame(frame);
});
new ResizeObserver(() => {
  layout();
  if (start !== null) render((performance.now() - start) % LOOP_MS);
  else render(0);
}).observe(stage);
