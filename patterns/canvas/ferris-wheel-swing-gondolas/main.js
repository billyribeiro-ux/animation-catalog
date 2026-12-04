/**
 * Ferris wheel with free-swinging gondolas.
 *
 * The wheel turns at a steady rate and every cabin is a damped pendulum hung from the rim.
 * In a gondola's own frame, apparent gravity is real gravity plus the centrifugal push away
 * from the hub (and a kick while the wheel spins up), so the angle each cabin hangs at
 * sweeps around once per revolution. Each pendulum keeps its own phase, so the gondolas
 * sway out of step and settle again, exactly like a real wheel after the operator lets go.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WHEEL_SHARE = 0.3; // wheel radius, share of the smaller viewport side
const HUB = [0.62, 0.45]; // hub position, shares of width and height
const GONDOLAS = 10; // cabins on the wheel
const SPOKES = 12;
const OMEGA = 0.24; // radians per second of steady rotation
const SPIN_UP = 2.4; // seconds to reach full speed; the ramp kicks every gondola
const SWAY_PERIOD = 4.4; // seconds for one gondola's own pendulum swing
const PEND_DAMP = 0.3; // how quickly a swing settles
const TILT_BOOST = 1.3; // exaggerates the centrifugal tilt so the sway reads at this scale
const HANGER = 0.17; // hanger length, share of wheel radius
const WANDER = 0.05; // radians of slow per-cabin wind wander
const LIGHTS = 28; // bulbs on the rim
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const spinOut = document.querySelector('[data-spin]');
const tiltOut = document.querySelector('[data-tilt]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const CABIN_COLORS = ['#e4572e', '#f3a712', '#17a398', '#5b8bd0', '#c05d8e'];

let W = 1, H = 1, R = 100, hubX = 0, hubY = 0, groundY = 0, sky = null;
let stars = [];
const gondolas = [];
for (let i = 0; i < GONDOLAS; i++) {
  gondolas.push({ theta: 0, vel: 0, color: CABIN_COLORS[i % CABIN_COLORS.length] });
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = Math.min(W, H) * WHEEL_SHARE;
  hubX = W * HUB[0];
  hubY = H * HUB[1];
  groundY = Math.min(H * 0.84, hubY + R + Math.min(W, H) * 0.13);
  sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#080d20');
  sky.addColorStop(0.55, '#182243');
  sky.addColorStop(1, '#2e2749');
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  stars = [];
  const count = Math.round((W * H) / 9000);
  for (let i = 0; i < count; i++) {
    stars.push({ x: rnd() * W, y: rnd() * groundY * 0.88, r: 0.5 + rnd(), p: rnd() * TAU });
  }
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function tent(x, baseY, w, h) {
  ctx.fillStyle = '#0b101d';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.lineTo(x + w / 2, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0b101d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + w * 0.18, baseY - h - h * 0.24);
  ctx.stroke();
  ctx.fillStyle = 'rgba(243, 167, 18, 0.55)';
  ctx.beginPath();
  ctx.arc(x, baseY - h * 0.16, h * 0.09, 0, TAU);
  ctx.fill();
}

function lamp(x, baseY, h, t) {
  ctx.strokeStyle = '#0b101d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.stroke();
  const gx = x;
  const gy = baseY - h;
  ctx.fillStyle = 'rgba(255, 214, 150, 0.18)';
  ctx.beginPath();
  ctx.arc(gx, gy, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 1.6 + x);
  ctx.beginPath();
  ctx.arc(gx, gy, 2.4, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function draw(t, angle) {
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // stars
  ctx.fillStyle = '#dfe6ff';
  for (let i = 0; i < stars.length; i++) {
    const st = stars[i];
    ctx.globalAlpha = 0.18 + 0.42 * (0.5 + 0.5 * Math.sin(t * 0.9 + st.p));
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // moon
  const mx = W * 0.1;
  const my = H * 0.15;
  const mr = Math.min(W, H) * 0.045;
  ctx.fillStyle = 'rgba(255, 236, 200, 0.12)';
  ctx.beginPath();
  ctx.arc(mx, my, mr * 2.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffeccb';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(210, 184, 146, 0.5)';
  ctx.beginPath();
  ctx.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.16, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + mr * 0.28, my + mr * 0.3, mr * 0.1, 0, TAU);
  ctx.fill();

  // ground
  ctx.fillStyle = '#06080f';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(W * 0.22, groundY - H * 0.035, W * 0.46, groundY);
  ctx.quadraticCurveTo(W * 0.72, groundY + H * 0.02, W, groundY - H * 0.012);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  tent(W * 0.1, groundY + H * 0.015, W * 0.075, H * 0.075);
  tent(W * 0.19, groundY + H * 0.02, W * 0.05, H * 0.05);
  lamp(W * 0.88, groundY + H * 0.012, H * 0.06, t);
  lamp(W * 0.945, groundY - H * 0.002, H * 0.05, t + 2.1);

  // A-frame supports
  ctx.strokeStyle = '#1d2438';
  ctx.lineWidth = Math.max(6, R * 0.05);
  ctx.beginPath();
  ctx.moveTo(hubX, hubY);
  ctx.lineTo(hubX - R * 0.6, groundY);
  ctx.moveTo(hubX, hubY);
  ctx.lineTo(hubX + R * 0.6, groundY);
  ctx.stroke();
  ctx.strokeStyle = '#161c2e';
  ctx.lineWidth = Math.max(3, R * 0.02);
  const braceY = hubY + (groundY - hubY) * 0.52;
  ctx.beginPath();
  ctx.moveTo(hubX - R * 0.42, braceY);
  ctx.lineTo(hubX + R * 0.42, braceY);
  ctx.stroke();

  // rim
  ctx.strokeStyle = 'rgba(232, 226, 208, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(hubX, hubY, R, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hubX, hubY, R - Math.max(4, R * 0.03), 0, TAU);
  ctx.stroke();

  // spokes
  ctx.strokeStyle = 'rgba(232, 226, 208, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < SPOKES; i++) {
    const a = angle + (i * TAU) / SPOKES;
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(hubX + Math.cos(a) * R, hubY + Math.sin(a) * R);
  }
  ctx.stroke();

  // rim bulbs
  for (let i = 0; i < LIGHTS; i++) {
    const a = angle + (i * TAU) / LIGHTS;
    const lx = hubX + Math.cos(a) * R;
    const ly = hubY + Math.sin(a) * R;
    ctx.fillStyle = 'rgba(255, 214, 150, 0.16)';
    ctx.beginPath();
    ctx.arc(lx, ly, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2.3 + i * 1.7);
    ctx.beginPath();
    ctx.arc(lx, ly, 2.1, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // hub
  ctx.fillStyle = '#e8e2d0';
  ctx.beginPath();
  ctx.arc(hubX, hubY, Math.max(9, R * 0.055), 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#111627';
  ctx.beginPath();
  ctx.arc(hubX, hubY, Math.max(4, R * 0.022), 0, TAU);
  ctx.fill();

  // gondolas
  const Lh = R * HANGER;
  const cw = Math.max(24, R * 0.17);
  const ch = cw * 0.74;
  for (let i = 0; i < GONDOLAS; i++) {
    const g = gondolas[i];
    const phi = angle + (i * TAU) / GONDOLAS;
    const px = hubX + Math.cos(phi) * R;
    const py = hubY + Math.sin(phi) * R;
    const cx = px + Math.sin(g.theta) * Lh;
    const cy = py + Math.cos(g.theta) * Lh;
    ctx.strokeStyle = '#4a5470';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.fillStyle = '#4a5470';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(g.theta);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, ch * 0.66, cw * 0.55, ch * 0.14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = g.color;
    rr(-cw / 2, -ch / 2, cw, ch, Math.min(7, cw * 0.22));
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 244, 214, 0.32)';
    rr(-cw * 0.4, -ch * 0.26, cw * 0.8, ch * 0.34, 3);
    ctx.fill();
    ctx.fillStyle = '#191326';
    ctx.beginPath();
    ctx.arc(-cw * 0.16, -ch * 0.12, cw * 0.075, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cw * 0.16, -ch * 0.12, cw * 0.075, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(12, 10, 24, 0.55)';
    rr(-cw / 2 - 3, -ch / 2 - 7, cw + 6, 9, 4);
    ctx.fill();
    ctx.restore();
  }
}

let angle = 0;
let last = -1;

function frame(nowMs) {
  const t = nowMs / 1000;
  if (last < 0) last = t;
  const dt = Math.min(0.05, Math.max(0.0005, t - last));
  last = t;
  const spin = OMEGA * Math.min(1, t / SPIN_UP);
  const accel = t < SPIN_UP ? OMEGA / SPIN_UP : 0;
  angle += spin * dt;
  const Lh = R * HANGER;
  const wP = TAU / SWAY_PERIOD;
  const gBase = wP * wP * Lh;
  const sub = Math.max(1, Math.ceil(dt / (1 / 90)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (let i = 0; i < GONDOLAS; i++) {
      const g = gondolas[i];
      const phi = angle + (i * TAU) / GONDOLAS;
      const px = TILT_BOOST * (spin * spin * R * Math.cos(phi) + accel * R * Math.sin(phi));
      const py = gBase + TILT_BOOST * (spin * spin * R * Math.sin(phi) - accel * R * Math.cos(phi));
      const eq = Math.atan2(px, py);
      g.vel += (-wP * wP * Math.sin(g.theta - eq) - PEND_DAMP * g.vel) * h;
      g.vel += WANDER * wP * wP * Math.sin(t * 0.55 + i * 2.13) * h;
      g.theta += g.vel * h;
      if (g.theta > 0.7) g.theta = 0.7;
      else if (g.theta < -0.7) g.theta = -0.7;
    }
  }
  draw(t, angle);
  if (spinOut) spinOut.textContent = String(Math.round((((angle * 180) / Math.PI) % 360 + 360) % 360)).padStart(3, '0') + '°';
  if (tiltOut) tiltOut.textContent = ((gondolas[0].theta * 180) / Math.PI).toFixed(1) + '°';
  requestAnimationFrame(frame);
}

layout();
draw(0, 0);
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
