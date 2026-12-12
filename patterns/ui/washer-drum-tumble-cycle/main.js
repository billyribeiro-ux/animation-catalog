/**
 * A front-load washing machine porthole on a full cycle, drawn on one canvas. The laundry is
 * a set of small verlet cloth patches tumbling inside the drum: gravity pulls them down, the
 * rotating drum drags whatever touches the wall. At wash speed they topple over each other in
 * the suds; as the drum spins up, contact grip wins and the patches pin to the glass with
 * motion streaks; on spin-down they drop while the cycle dial clicks back to RINSE.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.4; // seconds in one full cycle
const T_SPINUP = 2.2; // drum starts spinning up
const T_SPIN = 3.0; // full speed reached, laundry pinned
const T_SPINDOWN = 3.5; // drum starts winding down
const T_SETTLE = 5.1; // drum nearly stopped
const T_DIAL = 3.85; // the cycle dial clicks over to RINSE
const OMEGA_WASH = 1.4; // rad/s while washing
const OMEGA_SPIN = 16; // rad/s at full spin
const GARMENTS = 7; // cloth patches in the drum
const G = 2600; // px/s^2 gravity on the cloth
const DT = 1 / 120; // physics substep
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = 'Inter Var, system-ui, sans-serif';
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ph = (t, t0, d) => clamp01((t - t0) / d);
const smooth = (x) => x * x * (3 - 2 * x);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rpmEl = document.querySelector('[data-rpm]');

let w = 1;
let h = 1;
let u = 1;
let drumAng = 0;
const garments = [];

function omega(tc) {
  if (tc < T_SPINUP) return OMEGA_WASH;
  if (tc < T_SPIN) return OMEGA_WASH + (OMEGA_SPIN - OMEGA_WASH) * smooth(ph(tc, T_SPINUP, T_SPIN - T_SPINUP));
  if (tc < T_SPINDOWN) return OMEGA_SPIN;
  if (tc < T_SETTLE) return OMEGA_SPIN + (0.8 - OMEGA_SPIN) * smooth(ph(tc, T_SPINDOWN, T_SETTLE - T_SPINDOWN));
  return 0.8;
}

function machine() {
  const bw = Math.min(w * 0.44, 580 * u);
  const bh = h * 0.84;
  const bx = w * 0.67 - bw / 2;
  const by = h * 0.905 - bh;
  const D = { x: bx + bw / 2, y: by + bh * 0.56 };
  const R = bw * 0.35;
  return { bw, bh, bx, by, D, R };
}

function buildGarments() {
  const { D, R } = machine();
  garments.length = 0;
  const side = R * 0.5;
  const cols = ['#d97a52', '#4f8d92', '#f0e0c0', '#a05a78', '#e8b355', '#5f7aa8', '#c05848'];
  for (let g = 0; g < GARMENTS; g++) {
    const a = Math.PI * (0.3 + 0.4 * (g / (GARMENTS - 1)));
    const cx = D.x + Math.cos(a) * R * 0.6;
    const cy = D.y + Math.sin(a) * R * 0.6;
    const p = [];
    for (const o of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.push({ x: cx + o[0] * side * 0.5, y: cy + o[1] * side * 0.5, ox: cx + o[0] * side * 0.5, oy: cy + o[1] * side * 0.5 });
    }
    garments.push({ p, side, color: cols[g % cols.length] });
  }
}

function layout() {
  w = window.innerWidth;
  h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = h / 720;
  buildGarments();
}
layout();
window.addEventListener('resize', layout);

function step(dt, om) {
  const { D, R } = machine();
  const Rin = R * 0.9;
  for (const g of garments) {
    for (const p of g.p) {
      const vx = (p.x - p.ox) * 0.99;
      const vy = (p.y - p.oy) * 0.99;
      p.ox = p.x;
      p.oy = p.y;
      p.x += vx;
      p.y += vy + G * dt * dt;
    }
    const rest = g.side;
    for (let it = 0; it < 2; it++) {
      const pairs = [[0, 1, rest], [1, 2, rest], [2, 3, rest], [3, 0, rest], [0, 2, rest * 1.414], [1, 3, rest * 1.414]];
      for (const [ia, ib, r] of pairs) {
        const a = g.p[ia];
        const b = g.p[ib];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = ((d - r) / d) * 0.5;
        const ox = dx * diff;
        const oy = dy * diff;
        a.x += ox;
        a.y += oy;
        b.x -= ox;
        b.y -= oy;
      }
    }
    for (const p of g.p) {
      const dx = p.x - D.x;
      const dy = p.y - D.y;
      const d = Math.hypot(dx, dy);
      if (d > Rin) {
        const nx = dx / d;
        const ny = dy / d;
        p.x = D.x + nx * Rin;
        p.y = D.y + ny * Rin;
        let vx = p.x - p.ox;
        let vy = p.y - p.oy;
        const tx = -ny;
        const ty = nx;
        const vt = vx * tx + vy * ty;
        const vs = om * Rin * dt;
        const grip = om > 6 ? 0.4 : 0.14;
        vx += tx * ((vs - vt) * grip);
        vy += ty * ((vs - vt) * grip);
        const vr = vx * nx + vy * ny;
        if (vr > 0) {
          vx -= nx * vr;
          vy -= ny * vr;
        }
        p.ox = p.x - vx;
        p.oy = p.y - vy;
      }
    }
  }
  // keep the patches from collapsing into one pile
  for (let gi = 0; gi < garments.length; gi++) {
    for (let gj = gi + 1; gj < garments.length; gj++) {
      const A = garments[gi].p;
      const B = garments[gj].p;
      const ax = (A[0].x + A[2].x) / 2;
      const ay = (A[0].y + A[2].y) / 2;
      const bx = (B[0].x + B[2].x) / 2;
      const by = (B[0].y + B[2].y) / 2;
      const dx = bx - ax;
      const dy = by - ay;
      const d = Math.hypot(dx, dy);
      const minD = (garments[gi].side + garments[gj].side) * 0.55;
      if (d > 0.001 && d < minD) {
        const push = ((minD - d) / d) * 0.08;
        const ox = dx * push;
        const oy = dy * push;
        for (const p of A) {
          p.x -= ox;
          p.y -= oy;
        }
        for (const p of B) {
          p.x += ox;
          p.y += oy;
        }
      }
    }
  }
}

function drawGarment(g, ox, oy, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  const p = g.p.map((pt) => ({ x: pt.x + ox, y: pt.y + oy }));
  ctx.moveTo((p[3].x + p[0].x) / 2, (p[3].y + p[0].y) / 2);
  for (let i = 0; i < 4; i++) {
    const a = p[i];
    const b = p[(i + 1) % 4];
    ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  ctx.closePath();
  ctx.fillStyle = g.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.restore();
}

function knobAngle(tc) {
  const click = (q) => {
    if (q < 0.4) return 1 - (1 - q / 0.4) ** 3;
    if (q < 0.55) return 1;
    return 2 - (1 - (q - 0.55) / 0.45) ** 3;
  };
  const WASH = -60;
  const RINSE = 30;
  const SPIN = 120;
  if (tc < T_SPINUP) return WASH;
  if (tc < T_SPINUP + 0.5) return WASH + (SPIN - WASH) * 0.5 * click(ph(tc, T_SPINUP, 0.5));
  if (tc < T_DIAL) return SPIN;
  if (tc < T_DIAL + 0.5) return SPIN + (RINSE - SPIN) * 0.5 * click(ph(tc, T_DIAL, 0.5));
  return RINSE;
}

function draw(tc, t) {
  const om = omega(tc);
  const { bw, bh, bx, by, D, R } = machine();

  // wall and floor
  const wall = ctx.createLinearGradient(0, 0, 0, h * 0.905);
  wall.addColorStop(0, '#f0eee8');
  wall.addColorStop(1, '#ddd9d0');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h * 0.905);
  const light = ctx.createRadialGradient(w * 0.25, h * 0.02, 10, w * 0.25, h * 0.02, h);
  light.addColorStop(0, 'rgba(255, 255, 252, 0.55)');
  light.addColorStop(1, 'rgba(255, 255, 252, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h * 0.905);
  ctx.fillStyle = '#d6d2c9';
  ctx.fillRect(0, h * 0.905, w, h * 0.095);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, h * 0.905, w, 2);
  for (let i = 0; i < 16; i++) {
    ctx.fillRect((w / 16) * i, h * 0.905, 1.5, h * 0.095);
  }

  // body shadow and feet
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(bx + bw / 2, h * 0.915, bw * 0.56, 14 * u, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a3733';
  for (const fx of [bx + 30 * u, bx + bw - 66 * u]) {
    ctx.beginPath();
    ctx.roundRect(fx, by + bh - 8 * u, 36 * u, 20 * u, 4 * u);
    ctx.fill();
  }

  // enamel body
  const body = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  body.addColorStop(0, '#f9f7f3');
  body.addColorStop(0.7, '#eae7e1');
  body.addColorStop(1, '#d8d4cc');
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 22 * u);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#c2beb5';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // control band
  ctx.beginPath();
  ctx.roundRect(bx + 14 * u, by + 14 * u, bw - 28 * u, 100 * u, 14 * u);
  ctx.fillStyle = '#f1efe9';
  ctx.fill();
  ctx.strokeStyle = '#d8d4cc';
  ctx.stroke();
  ctx.fillStyle = '#8b867a';
  ctx.font = `600 ${Math.round(11 * u)}px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('AURORA \u00b7 WA-9', bx + 30 * u, by + 34 * u);
  const phaseName = tc < T_SPINUP ? 'WASH' : tc < T_DIAL ? 'SPIN' : 'RINSE';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(bx + 40 * u + i * 30 * u, by + 78 * u, 9 * u, 0, TAU);
    ctx.fillStyle = i === 1 ? '#7de09a' : '#dcd8d0';
    ctx.fill();
    ctx.strokeStyle = '#c2beb5';
    ctx.stroke();
  }
  // display window
  ctx.beginPath();
  ctx.roundRect(bx + bw * 0.42, by + 32 * u, 150 * u, 64 * u, 8 * u);
  ctx.fillStyle = '#1d2226';
  ctx.fill();
  const remaining = Math.max(0, T_SETTLE + 0.6 - tc);
  const mm = String(Math.floor(remaining / 60));
  const ss = String(Math.floor(remaining % 60)).padStart(2, '0');
  ctx.fillStyle = '#ffcf8a';
  ctx.font = `600 ${Math.round(15 * u)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(phaseName, bx + bw * 0.42 + 14 * u, by + 70 * u);
  ctx.textAlign = 'right';
  ctx.fillText(`${mm}:${ss}`, bx + bw * 0.42 + 136 * u, by + 70 * u);

  // cycle dial
  const dx0 = bx + bw - 96 * u;
  const dy0 = by + 64 * u;
  const dr = 40 * u;
  ctx.beginPath();
  ctx.arc(dx0, dy0, dr, 0, TAU);
  ctx.fillStyle = '#e7e4dd';
  ctx.fill();
  ctx.strokeStyle = '#c2beb5';
  ctx.stroke();
  const marks = [['OFF', -150], ['WASH', -60], ['RINSE', 30], ['SPIN', 120]];
  ctx.font = `600 ${Math.round(9 * u)}px ${SANS}`;
  ctx.textAlign = 'center';
  for (const [label, deg] of marks) {
    const a = (deg * Math.PI) / 180;
    ctx.strokeStyle = '#6b665c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dx0 + Math.cos(a) * (dr - 6 * u), dy0 + Math.sin(a) * (dr - 6 * u));
    ctx.lineTo(dx0 + Math.cos(a) * (dr + 5 * u), dy0 + Math.sin(a) * (dr + 5 * u));
    ctx.stroke();
    ctx.fillStyle = '#6b665c';
    ctx.fillText(label, dx0 + Math.cos(a) * (dr + 17 * u), dy0 + Math.sin(a) * (dr + 17 * u) + 2);
  }
  const ka = (knobAngle(tc) * Math.PI) / 180;
  ctx.strokeStyle = '#29261f';
  ctx.lineWidth = 5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(dx0, dy0);
  ctx.lineTo(dx0 + Math.cos(ka) * dr * 0.8, dy0 + Math.sin(ka) * dr * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dx0, dy0, 6 * u, 0, TAU);
  ctx.fillStyle = '#29261f';
  ctx.fill();

  // detergent drawer
  ctx.beginPath();
  ctx.roundRect(bx + 26 * u, by + 132 * u, bw * 0.3, 24 * u, 6 * u);
  ctx.fillStyle = '#e2ded6';
  ctx.fill();
  ctx.strokeStyle = '#c2beb5';
  ctx.stroke();
  ctx.fillStyle = '#b4b0a7';
  ctx.fillRect(bx + bw * 0.3 - 10 * u, by + 138 * u, 26 * u, 12 * u);

  // door recess
  ctx.beginPath();
  ctx.arc(D.x, D.y, R + 34 * u, 0, TAU);
  ctx.fillStyle = '#e6e3dc';
  ctx.fill();
  ctx.strokeStyle = '#cbc7be';
  ctx.stroke();

  // drum interior (clipped)
  ctx.save();
  ctx.beginPath();
  ctx.arc(D.x, D.y, R, 0, TAU);
  ctx.clip();
  const back = ctx.createRadialGradient(D.x, D.y, R * 0.1, D.x, D.y, R);
  back.addColorStop(0, '#5d7076');
  back.addColorStop(1, '#3c4b50');
  ctx.fillStyle = back;
  ctx.fillRect(D.x - R, D.y - R, R * 2, R * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2 * u;
  for (let i = 0; i < 12; i++) {
    const a = drumAng + (i * TAU) / 12;
    ctx.beginPath();
    ctx.moveTo(D.x + Math.cos(a) * R * 0.16, D.y + Math.sin(a) * R * 0.16);
    ctx.lineTo(D.x + Math.cos(a) * R * 0.92, D.y + Math.sin(a) * R * 0.92);
    ctx.stroke();
  }

  const washA = clamp01(1 - (om - 2) / 4);
  const spinA = clamp01((om - 5) / 6);
  if (washA > 0.03) {
    for (let i = 0; i < 26; i++) {
      const x = D.x + (i - 13) * ((R * 1.5) / 26);
      const rim = D.y + Math.sqrt(Math.max(0, (R * 0.88) ** 2 - (x - D.x) ** 2));
      const yy = rim - 8 * u - Math.sin(t * 2.6 + i * 1.7) * 3 * u;
      ctx.beginPath();
      ctx.arc(x, yy, (5 + (i % 3) * 3) * u, 0, TAU);
      ctx.fillStyle = `rgba(238, 246, 248, ${0.55 * washA})`;
      ctx.fill();
    }
  }
  if (spinA > 0.03) {
    ctx.strokeStyle = `rgba(230, 242, 246, ${0.35 * spinA})`;
    ctx.lineWidth = 2.5 * u;
    for (let i = 0; i < 16; i++) {
      const rr = R * (0.7 + 0.22 * ((i * 0.61) % 1));
      const a = drumAng + (i * TAU) / 16;
      ctx.beginPath();
      ctx.arc(D.x, D.y, rr, a, a + 0.55);
      ctx.stroke();
    }
  }

  for (const g of garments) {
    if (spinA > 0.03) {
      const cxg = (g.p[0].x + g.p[2].x) / 2;
      const cyg = (g.p[0].y + g.p[2].y) / 2;
      const ddx = cxg - D.x;
      const ddy = cyg - D.y;
      const d = Math.hypot(ddx, ddy) || 1;
      const bxv = (-ddy / d) * 9 * u * Math.sign(om || 1);
      const byv = (ddx / d) * 9 * u * Math.sign(om || 1);
      drawGarment(g, bxv * 2, byv * 2, 0.12 * spinA);
      drawGarment(g, bxv, byv, 0.24 * spinA);
    }
    drawGarment(g, 0, 0, 1);
  }

  // glass and condensation
  const glass = ctx.createRadialGradient(D.x - R * 0.25, D.y - R * 0.3, R * 0.2, D.x, D.y, R);
  glass.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  glass.addColorStop(0.75, 'rgba(10, 18, 20, 0.08)');
  glass.addColorStop(1, 'rgba(10, 18, 20, 0.5)');
  ctx.fillStyle = glass;
  ctx.fillRect(D.x - R, D.y - R, R * 2, R * 2);
  ctx.save();
  ctx.translate(D.x, D.y);
  ctx.rotate(-0.55);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(-R * 1.5, -R * 1.25, R * 0.45, R * 2.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(-R * 0.7, -R * 1.25, R * 0.26, R * 2.5);
  ctx.restore();
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399;
    const rr = R * (0.82 + ((i * 7) % 10) * 0.016);
    ctx.beginPath();
    ctx.arc(D.x + Math.cos(a) * rr, D.y + Math.sin(a) * rr, (1.4 + (i % 4) * 0.7) * u, 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fill();
  }
  ctx.restore();

  // chrome rim
  ctx.beginPath();
  ctx.arc(D.x, D.y, R - 2 * u, 0, TAU);
  ctx.strokeStyle = '#20262a';
  ctx.lineWidth = 9 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(D.x, D.y, R + 10 * u, -2.6, 0.4);
  ctx.strokeStyle = 'rgba(244, 246, 248, 0.95)';
  ctx.lineWidth = 15 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(D.x, D.y, R + 10 * u, 0.7, 2.3);
  ctx.strokeStyle = '#6d747b';
  ctx.lineWidth = 15 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(D.x, D.y, R + 19 * u, 0, TAU);
  ctx.strokeStyle = '#2e3338';
  ctx.lineWidth = 3 * u;
  ctx.stroke();

  return om;
}

let last = null;
let t0 = null;
function frame(now) {
  if (t0 === null) {
    t0 = now;
    last = now;
  }
  const t = (now - t0) / 1000;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const tc = t % LOOP;
  const om = omega(tc);
  const sub = Math.min(8, Math.max(1, Math.round(dt / DT)));
  const sdt = dt / sub;
  for (let i = 0; i < sub; i++) step(sdt, om);
  drumAng += om * dt;
  const rpm = Math.round(((om / OMEGA_SPIN) * 1400) / 10) * 10;
  rpmEl.textContent = `${rpm} rpm`;
  draw(tc, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
