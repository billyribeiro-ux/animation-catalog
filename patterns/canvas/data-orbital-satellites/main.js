/**
 * Orbital tracking board. A rotating wireframe Earth is projected orthographically onto
 * 2D canvas; satellites ride inclined circular orbits, disappear behind the planet, and
 * drop expanding ground pings that stay glued to the rotating surface. A telemetry panel
 * cycles its target and a ping counter keeps the frame changing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPIN = 0.055;       // earth rotation, rad/s
const SATS = 7;
const PING_EVERY = 1.5;   // seconds between one satellite's ground pings
const PING_LIFE = 1.8;    // seconds a ping ring expands for
const ORBIT_R = [1.3, 1.38, 1.47, 1.58, 1.7, 1.84, 2.0]; // orbit radii, earth radii
const INCL = [0.3, 0.92, 1.1, 0.55, 1.35, 0.75, 1.6];    // inclinations, rad
const ASCEND = [0.4, 1.7, 2.9, 4.1, 5.3, 0.9, 2.2];      // orbit node angles, rad
const PHASE = [0, 0.9, 2.1, 3.3, 4.4, 5.5, 1.4];         // starting angles, rad
const SPEED = [0.34, 0.3, 0.27, 0.24, 0.21, 0.19, 0.16]; // angular speed, rad/s
const TARGET_BEAT = 2.4;  // seconds per telemetry target
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = '"Inter Var", sans-serif';

const STATIONS = [
  [0.916, 0.234, 'BERLIN'],
  [-0.583, -1.232, 'SANTIAGO'],
  [0.024, 1.812, 'SINGAPORE'],
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, cx = 0, cy = 0, ER = 0, cosT = 1, sinT = 0;
let earthGrad = null, glowSprite = null, bg = null;
const lastPing = new Float32Array(SATS).fill(-10);
const PING_MAX = 16;
const pingLat = new Float32Array(PING_MAX);
const pingLon = new Float32Array(PING_MAX);
const pingBorn = new Float32Array(PING_MAX).fill(-10);
let pingHead = 0;
let pingsTotal = 0;

function makeGlow(rgb) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},0.5)`);
  grad.addColorStop(0.4, `rgba(${rgb},0.14)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

// Orthographic projection scratch: gx, gy, gz are set by the two helpers.
let gx = 0, gy = 0, gz = 0;

function earthPoint(lat, lon, spin) {
  const cl = Math.cos(lat);
  const sl = Math.sin(lat);
  const lonR = lon + spin;
  const x0 = cl * Math.sin(lonR);
  const y0 = sl;
  const z0 = cl * Math.cos(lonR);
  gx = x0;
  gy = y0 * cosT - z0 * sinT;
  gz = y0 * sinT + z0 * cosT;
}

function orbitPoint(a, incl, node) {
  const ci = Math.cos(incl);
  const si = Math.sin(incl);
  const cn = Math.cos(node);
  const sn = Math.sin(node);
  const x1 = Math.cos(a);
  const y1 = Math.sin(a) * ci;
  const z1 = Math.sin(a) * si;
  gx = x1 * cn + z1 * sn;
  gy = y1;
  gz = -x1 * sn + z1 * cn;
}

function occluded() {
  if (gz >= 0) return false;
  const dx = gx * ER;
  const dy = gy * ER;
  return dx * dx + dy * dy < ER * ER;
}

function makeBackground() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#04070f');
  sky.addColorStop(1, '#0a1626');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  let seed = 99;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 240; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    g.globalAlpha = 0.2 + rnd() * 0.6;
    g.fillStyle = '#cfe2ee';
    const r = 0.5 + rnd() * 1.1;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  const mx = W * 0.87;
  const my = H * 0.16;
  const sprite = makeGlow('190,215,230');
  g.drawImage(sprite, mx - 90, my - 90, 180, 180);
  g.beginPath();
  g.arc(mx, my, 20, 0, TAU);
  g.fillStyle = '#dce8ee';
  g.fill();
  g.fillStyle = 'rgba(9,14,24,0.12)';
  g.beginPath();
  g.arc(mx - 6, my - 4, 5, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(mx + 7, my + 6, 3.5, 0, TAU);
  g.fill();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * 0.55;
  cy = H * 0.55;
  ER = Math.min(W, H) * 0.27;
  cosT = Math.cos(0.41);
  sinT = Math.sin(0.41);
  earthGrad = ctx.createRadialGradient(cx - ER * 0.35, cy - ER * 0.4, ER * 0.1, cx, cy, ER * 1.15);
  earthGrad.addColorStop(0, '#133a54');
  earthGrad.addColorStop(0.6, '#0c2740');
  earthGrad.addColorStop(1, '#071a2c');
  glowSprite = makeGlow('110,190,220');
  makeBackground();
}

function strokeWireframe(alpha, zMin, spin) {
  ctx.beginPath();
  for (let latDeg = -60; latDeg <= 60; latDeg += 30) {
    const lat = (latDeg * Math.PI) / 180;
    let pen = true;
    for (let s = 0; s <= 64; s++) {
      earthPoint(lat, (s / 64) * TAU, spin);
      if (gz > zMin && !occluded()) {
        const x = cx + gx * ER;
        const y = cy - gy * ER;
        if (pen) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        pen = false;
      } else pen = true;
    }
  }
  for (let lonDeg = 0; lonDeg < 360; lonDeg += 20) {
    const lon = (lonDeg * Math.PI) / 180;
    let pen = true;
    for (let s = 0; s <= 40; s++) {
      const lat = (s / 40) * Math.PI - Math.PI / 2;
      earthPoint(lat, lon, spin);
      if (gz > zMin && !occluded()) {
        const x = cx + gx * ER;
        const y = cy - gy * ER;
        if (pen) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        pen = false;
      } else pen = true;
    }
  }
  ctx.strokeStyle = `rgba(130,200,220,${alpha})`;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function render(now) {
  const t = now / 1000;
  const spin = t * SPIN;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // Atmosphere glow, planet body, wireframe in two depth passes.
  const gs = ER * 3.4;
  ctx.globalAlpha = 0.55;
  ctx.drawImage(glowSprite, cx - gs / 2, cy - gs / 2, gs, gs);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, ER, 0, TAU);
  ctx.fillStyle = earthGrad;
  ctx.fill();
  strokeWireframe(0.2, 0, spin);
  strokeWireframe(0.38, 0.55, spin);

  // Orbit tracks, back half then front half.
  for (let s = 0; s < SATS; s++) {
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      let pen = true;
      for (let k = 0; k <= 88; k++) {
        orbitPoint((k / 88) * TAU, INCL[s], ASCEND[s]);
        const front = gz > 0;
        if ((pass === 0) === front && !occluded()) {
          const x = cx + gx * ER * ORBIT_R[s];
          const y = cy - gy * ER * ORBIT_R[s];
          if (pen) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          pen = false;
        } else pen = true;
      }
      ctx.strokeStyle = `rgba(150,205,225,${pass === 0 ? 0.09 : 0.26})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Ground stations turn with the planet.
  ctx.font = `500 9px ${MONO}`;
  ctx.textAlign = 'left';
  for (const [lat, lon, name] of STATIONS) {
    earthPoint(lat, lon, spin);
    if (gz <= 0.05) continue;
    const x = cx + gx * ER;
    const y = cy - gy * ER;
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 4.5, y + 3);
    ctx.lineTo(x - 4.5, y + 3);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,180,84,0.9)';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,180,84,0.7)';
    ctx.fillText(name, x + 9, y + 3);
  }

  // Spawn pings on the front hemisphere.
  for (let s = 0; s < SATS; s++) {
    if (t - lastPing[s] < PING_EVERY) continue;
    orbitPoint(PHASE[s] + t * SPEED[s], INCL[s], ASCEND[s]);
    if (gz > 0.15) {
      const idx = pingHead % PING_MAX;
      pingLat[idx] = Math.asin(gy);
      pingLon[idx] = Math.atan2(gx, gz) - spin;
      pingBorn[idx] = t;
      pingHead++;
      pingsTotal++;
      lastPing[s] = t;
    }
  }

  // Draw pings: rings glued to the surface, foreshortened by the local normal.
  for (let i = 0; i < PING_MAX; i++) {
    const age = t - pingBorn[i];
    if (age < 0 || age > PING_LIFE) continue;
    earthPoint(pingLat[i], pingLon[i], spin);
    if (gz <= 0.05) continue;
    const x = cx + gx * ER;
    const y = cy - gy * ER;
    const r = 4 + age * 46;
    const alpha = (1 - age / PING_LIFE) * 0.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * Math.max(0.18, gz), Math.atan2(-gy, gx), 0, TAU);
    ctx.strokeStyle = `rgba(148,220,238,${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (age < 0.3) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, TAU);
      ctx.fillStyle = '#ffe2b0';
      ctx.fill();
    }
  }

  // Satellites with trails.
  const target = Math.floor(t / TARGET_BEAT) % SATS;
  ctx.font = `500 10px ${MONO}`;
  for (let s = 0; s < SATS; s++) {
    const a = PHASE[s] + t * SPEED[s];
    for (let k = 7; k >= 1; k--) {
      orbitPoint(a - k * 0.035, INCL[s], ASCEND[s]);
      if (occluded()) continue;
      const x = cx + gx * ER * ORBIT_R[s];
      const y = cy - gy * ER * ORBIT_R[s];
      ctx.fillStyle = `rgba(127,208,232,${(1 - k / 8) * 0.3})`;
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    orbitPoint(a, INCL[s], ASCEND[s]);
    if (occluded()) continue;
    const x = cx + gx * ER * ORBIT_R[s];
    const y = cy - gy * ER * ORBIT_R[s];
    ctx.drawImage(glowSprite, x - 12, y - 12, 24, 24);
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, TAU);
    ctx.fillStyle = s === target ? '#ffb454' : '#d8f2fa';
    ctx.fill();
    if (s === target) {
      ctx.fillStyle = 'rgba(255,180,84,0.9)';
      ctx.fillText(`SAT-0${s + 1}`, x + 9, y - 7);
    }
  }

  // Telemetry panel.
  const px0 = W - 268;
  const py0 = 40;
  ctx.beginPath();
  ctx.roundRect(px0, py0, 232, 106, 8);
  ctx.fillStyle = 'rgba(8,14,26,0.74)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,208,232,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  const linkBars = 3 + (Math.sin(t * 0.9) > 0 ? 1 : 0);
  ctx.textAlign = 'left';
  ctx.font = `600 10px ${SANS}`;
  ctx.fillStyle = '#6f95a3';
  ctx.fillText(`TELEMETRY — SAT-0${target + 1}`, px0 + 14, py0 + 22);
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = '#c4e4ef';
  ctx.fillText(`INC ${((INCL[target] * 180) / Math.PI).toFixed(1)}°  ALT ${Math.round((ORBIT_R[target] - 1) * 6371)} KM`, px0 + 14, py0 + 44);
  ctx.fillText(`VEL ${(7.71 / Math.sqrt(ORBIT_R[target])).toFixed(2)} KM/S  T+${mm}:${ss}`, px0 + 14, py0 + 66);
  ctx.fillStyle = '#7fd0e8';
  ctx.fillText(`PINGS ${String(pingsTotal).padStart(3, '0')}  LINK ${'#'.repeat(linkBars)}${'-'.repeat(4 - linkBars)}`, px0 + 14, py0 + 88);
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) document.fonts.load('600 10px "Inter Var"');

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
