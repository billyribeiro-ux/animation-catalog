/**
 * A jet crosses the sound barrier over a dusk city. Its Mach number ramps from 0.62 to 1.8
 * and the position is integrated from Mach once at load, so the flight path is a pure
 * function of time. Pressure rings are emitted along the path and expand at the speed of
 * sound, bunching ahead of the jet on their own; past Mach 1 they cannot outrun it and a
 * Mach cone is drawn with half-angle asin(1/M). The crossing fires a shockwave ring, and
 * when the cone reaches the ground an elliptical boom wave sweeps the city. The dusk
 * backdrop is pre-rendered once per resize.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 10;         // seconds per pass, then the jet re-enters
const C_PX = 110;        // px/s, the speed of sound in scene units
const X0_FRAC = 0.06;    // where the jet enters, as a fraction of the width
const MACH0 = 0.62;      // Mach number at the start of the ramp
const MACH1 = 1.8;       // Mach number at the end of the ramp
const RAMP0 = 0.4;       // seconds into the pass when the ramp begins
const RAMP1 = 3.2;       // seconds into the pass when the ramp ends
const EMIT = 0.14;       // seconds between pressure rings
const CONE_LEN = 320;    // px of drawn cone edge at unit scale
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const STEPS = 480;
const machArr = new Float32Array(STEPS + 1);
const posArr = new Float32Array(STEPS + 1);
let tCross = 0;

const RING_SLOTS = 64;
const rings = Array.from({ length: RING_SLOTS }, () => ({ t0: -1, x0: 0 }));
let ringPtr = 0;
let lastEmit = -1;

let W = 1;
let H = 1;
let unit = 1;
let jetY = 0;
let groundY = 0;
let backdrop = null;

const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// Pre-integrate Mach over one pass: position is a pure function of time afterwards.
(function precompute() {
  const dt = LOOP / STEPS;
  for (let i = 0; i <= STEPS; i++) {
    const tp = i * dt;
    machArr[i] = MACH0 + (MACH1 - MACH0) * smooth(RAMP0, RAMP1, tp);
    if (i > 0) posArr[i] = posArr[i - 1] + machArr[i - 1] * dt;
    if (tCross === 0 && machArr[i] >= 1) tCross = tp;
  }
})();

function machAt(t) {
  const tp = t % LOOP;
  const f = Math.min(STEPS - 1, Math.floor((tp / LOOP) * STEPS));
  const frac = (tp / LOOP) * STEPS - f;
  return machArr[f] + (machArr[f + 1] - machArr[f]) * frac;
}

function jetX(t) {
  const tp = t % LOOP;
  const f = Math.min(STEPS - 1, Math.floor((tp / LOOP) * STEPS));
  const frac = (tp / LOOP) * STEPS - f;
  return W * X0_FRAC + (posArr[f] + (posArr[f + 1] - posArr[f]) * frac) * C_PX;
}

function buildBackdrop() {
  backdrop = document.createElement('canvas');
  backdrop.width = Math.round(W * DPR);
  backdrop.height = Math.round(H * DPR);
  const g = backdrop.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  const sky = g.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#141b33');
  sky.addColorStop(0.42, '#33294a');
  sky.addColorStop(0.6, '#6e4050');
  sky.addColorStop(0.76, '#c4703f');
  sky.addColorStop(0.92, '#e8a355');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, groundY);

  // sun sinking at the horizon
  const sun = g.createRadialGradient(W * 0.76, groundY - 16, 8, W * 0.76, groundY - 16, 240);
  sun.addColorStop(0, 'rgba(255, 205, 140, 0.75)');
  sun.addColorStop(0.4, 'rgba(255, 160, 90, 0.28)');
  sun.addColorStop(1, 'rgba(255, 160, 90, 0)');
  g.fillStyle = sun;
  g.fillRect(W * 0.76 - 240, groundY - 256, 480, 480);

  // stars and thin clouds
  for (let i = 0; i < 46; i++) {
    g.fillStyle = 'rgba(240, 240, 250, ' + (0.15 + 0.45 * ((i * 37) % 10) / 10).toFixed(2) + ')';
    g.fillRect(((i * 173) % W), ((i * 97) % Math.max(1, H * 0.32)), 1.6, 1.6);
  }
  g.fillStyle = 'rgba(30, 24, 44, 0.5)';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.ellipse(W * (0.18 + i * 0.3), H * (0.16 + i * 0.09), 190 - i * 40, 16, 0, 0, Math.PI * 2);
    g.fill();
  }

  // distant city on the horizon
  g.fillStyle = '#191420';
  g.fillRect(0, groundY - 52, W, 52);
  for (let i = 0; i < 160; i++) {
    const wx = (i * 131) % W;
    const wy = groundY - 46 + ((i * 53) % 40);
    if ((i * 17) % 5 < 2) {
      g.fillStyle = 'rgba(255, 190, 110, ' + (0.2 + 0.4 * ((i * 29) % 10) / 10).toFixed(2) + ')';
      g.fillRect(wx, wy, 2.5, 2.5);
    }
  }

  // ground
  const ground = g.createLinearGradient(0, groundY, 0, H);
  ground.addColorStop(0, '#1a1410');
  ground.addColorStop(1, '#0d0a08');
  g.fillStyle = ground;
  g.fillRect(0, groundY, W, H - groundY);
  g.strokeStyle = 'rgba(255, 190, 120, 0.3)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, groundY + 0.5);
  g.lineTo(W, groundY + 0.5);
  g.stroke();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  jetY = H * 0.38;
  groundY = H * 0.8;
  buildBackdrop();
}

function drawJet(x, alpha, m) {
  ctx.save();
  ctx.translate(x - 54 * unit, jetY);
  const s = 1.6 * unit;
  ctx.scale(s, s);
  ctx.globalAlpha = alpha;

  // engine streaks grow with speed
  if (m > 0.85) {
    const streak = Math.min(46, 8 + (m - 0.85) * 34);
    ctx.strokeStyle = 'rgba(255, 196, 130, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-36, -2);
    ctx.lineTo(-36 - streak, -2);
    ctx.moveTo(-36, 2);
    ctx.lineTo(-36 - streak, 2);
    ctx.stroke();
  }

  ctx.beginPath();
  const pts = [
    [34, 0], [18, -5], [6, -8], [-4, -8], [-10, -4], [-26, -4],
    [-24, -16], [-30, -16], [-33, -3], [-33, 2], [-26, 2], [-8, 7], [4, 8], [20, 4],
  ];
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = '#1c2334';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 206, 150, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(backdrop, 0, 0, W, H);

  const loopIndex = Math.floor(t / LOOP);
  const tt = t - loopIndex * LOOP;
  const m = machAt(t);
  const x = jetX(t);
  const alpha = smooth(0.1, 0.7, tt) * (1 - smooth(W - 140, W - 40, x));
  const noseX = x;

  // pressure rings emitted along the path, expanding at the speed of sound
  const k = Math.floor(t / EMIT);
  if (k !== lastEmit) {
    lastEmit = k;
    const te = k * EMIT;
    const ex = jetX(te);
    if (te % LOOP > 0.2 && ex < W + 10) {
      const slot = rings[ringPtr % RING_SLOTS];
      ringPtr++;
      slot.t0 = te;
      slot.x0 = ex;
    }
  }
  ctx.lineWidth = 1.5;
  for (let i = 0; i < RING_SLOTS; i++) {
    const ring = rings[i];
    if (ring.t0 < 0) continue;
    const r = (t - ring.t0) * C_PX;
    if (r > 520 || r < 3) continue;
    const fade = (1 - r / 520) * 0.6;
    ctx.strokeStyle = 'rgba(255, 235, 210, ' + fade.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(ring.x0, jetY, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Mach cone once supersonic: half-angle asin(1/M)
  if (m > 1 && alpha > 0.05) {
    const mu = Math.asin(1 / m);
    const len = CONE_LEN * unit;
    const dx = Math.cos(mu) * len;
    const dy = Math.sin(mu) * len;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.moveTo(noseX, jetY);
    ctx.lineTo(noseX - dx, jetY - dy);
    ctx.lineTo(noseX - dx, jetY + dy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 226, 190, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(noseX, jetY);
    ctx.lineTo(noseX - dx, jetY - dy);
    ctx.moveTo(noseX, jetY);
    ctx.lineTo(noseX - dx, jetY + dy);
    ctx.stroke();
  }

  drawJet(x, alpha, m);

  // the crossing: a shockwave ring bursting from the jet position at Mach 1
  const since = tt - tCross;
  if (since > 0 && since < 1.4) {
    const burstX = jetX(loopIndex * LOOP + tCross);
    for (const [scale, share] of [[1, 0.8], [0.66, 0.5]]) {
      const r = since * C_PX * 1.5 * scale;
      const a = Math.max(0, 1 - r / 560) * share;
      if (a <= 0.01) continue;
      ctx.strokeStyle = 'rgba(255, 244, 230, ' + a.toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(burstX, jetY, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // elliptical boom wave sweeping the ground
    const br = since * C_PX * 1.35;
    const ba = Math.max(0, 1 - br / 760) * 0.7;
    if (ba > 0.01) {
      ctx.strokeStyle = 'rgba(255, 190, 120, ' + ba.toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(burstX, groundY + 2, br, br * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // readouts
  const rx = W - 6 * unit * 8;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 15px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#f4ede2';
  ctx.fillText('MACH ' + m.toFixed(2), rx, H * 0.12);
  ctx.fillStyle = m > 1 ? '#ffb35c' : '#b3a795';
  ctx.fillText(m > 1 ? 'CONE ' + ((Math.asin(1 / m) * 180) / Math.PI).toFixed(1) + '\u00B0' : 'CONE \u2014\u2014', rx, H * 0.12 + 22);
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillStyle = m < 0.98 ? '#8d94a8' : m < 1.02 ? '#ffb35c' : '#ff7a5c';
  ctx.fillText(m < 0.98 ? 'SUBSONIC' : m < 1.02 ? 'TRANSONIC' : 'SUPERSONIC', rx, H * 0.12 + 44);
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([document.fonts.load('600 15px ui-monospace, Menlo, monospace')]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
