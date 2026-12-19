/**
 * Tidal causeway safe window.
 *
 * Scroll scrubs one tide cycle over a stone causeway. The scene is a pure function of
 * scroll progress: at the top of the page the road lies under green water with the
 * queue waiting on the shingle, at half tide the water has fallen and the stones
 * surface under foam, and at the end the crossing runs between the marker poles over
 * wet slabs before the sea turns.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WATERLINE = [0.80, 0.475, 0.30]; // waterline y (fraction of height) at scroll 0 / 50 / 100%
const DEPTH_TOP_M = 1.8; // metres of water over the slab at the first stop
const HORIZON = 0.30; // horizon line, fraction of height
const WALK_FROM = 0.30; // progress where the first islander steps onto the road
const WALK_GAP = 0.05; // progress stagger between islanders
const WALK_SPAN = 0.70; // progress an islander takes to walk the road
const COAT = ['#2e3a4c', '#7a4030', '#3d5a4e', '#54425e', '#8a6a3c', '#37474f'];
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const depthEl = document.querySelector('[data-depth]');
const subEl = document.querySelector('[data-sub]');

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const stopAt = (stops, p) => {
  const scaled = p * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(scaled));
  return lerp(stops[i], stops[i + 1], scaled - i);
};

let W = 2;
let H = 2;
function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Road geometry: near edge at the shingle, far end at the island on the horizon.
const ROAD_NEAR_Y = 0.885;
const ROAD_FAR_Y = 0.32;
function roadEdge(s, side) {
  const nearX = side < 0 ? 0.16 : 0.84;
  const farX = side < 0 ? 0.50 : 0.58;
  return [lerp(nearX, farX, s) * W, lerp(ROAD_NEAR_Y, ROAD_FAR_Y, s) * H];
}

const POLE_S = [0.07, 0.22, 0.37, 0.52, 0.67, 0.82];
const STONES = [
  [0.17, -0.34], [0.24, 0.30], [0.31, -0.12], [0.38, 0.36], [0.45, -0.30],
  [0.53, 0.14], [0.60, -0.36], [0.68, 0.26], [0.76, -0.10], [0.84, 0.32],
];
const LANES = [-0.36, -0.12, 0.10, 0.32, -0.24, 0.20];
const QUEUE_X = [0.245, 0.30, 0.355, 0.41, 0.475, 0.535];

function foamLine(y, amp) {
  ctx.strokeStyle = 'rgba(248, 252, 248, 0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x < W; x += 36) ctx.quadraticCurveTo(x + 18, y + ((x / 36) % 2 === 0 ? -amp : amp), x + 36, y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(248, 252, 248, 0.4)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, y + 9);
  for (let x = 0; x < W; x += 44) ctx.quadraticCurveTo(x + 22, y + 9 + ((x / 44) % 2 === 0 ? -amp : amp), x + 44, y + 9);
  ctx.stroke();
}

function drawFigure(i, p) {
  const walk = clamp01((p - WALK_FROM - i * WALK_GAP) / WALK_SPAN);
  let x, y, hgt, off;
  if (walk <= 0) {
    x = QUEUE_X[i] * W;
    y = 0.945 * H;
    hgt = 0.125 * H;
    off = hgt * 0.05;
  } else {
    const [lx] = roadEdge(walk, -1);
    const [rx] = roadEdge(walk, 1);
    x = lerp(lx, rx, 0.5 + LANES[i] * 0.36);
    y = lerp(ROAD_NEAR_Y, ROAD_FAR_Y, walk) * H - 2;
    hgt = lerp(0.125, 0.048, walk) * H;
    off = hgt * 0.17;
  }
  const hipY = y - hgt * 0.46;
  ctx.strokeStyle = '#26221c';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, hgt * 0.09);
  line(x - off * 0.55, hipY, x - off, y);
  line(x + off * 0.55, hipY, x + off, y);
  ctx.strokeStyle = COAT[i];
  ctx.lineWidth = hgt * 0.22;
  line(x, hipY + hgt * 0.02, x + hgt * 0.015, hipY - hgt * 0.26);
  ctx.fillStyle = '#c8a183';
  ctx.beginPath();
  ctx.arc(x + hgt * 0.02, hipY - hgt * 0.37, Math.max(2, hgt * 0.085), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2620';
  ctx.beginPath();
  ctx.arc(x + hgt * 0.02, hipY - hgt * 0.39, Math.max(2, hgt * 0.085), Math.PI, Math.PI * 2);
  ctx.fill();
  if (i < 2) {
    ctx.fillStyle = '#b23a2a';
    ctx.fillRect(x - hgt * 0.06, hipY - hgt * 0.31, hgt * 0.17, hgt * 0.05);
  }
}

function draw(p) {
  const wlY = stopAt(WATERLINE, p) * H;
  const horizonY = HORIZON * H;
  const tideOut = clamp01((0.8 * H - wlY) / (0.5 * H));

  // Sky, low sun, cloud streaks.
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#c9dde6');
  sky.addColorStop(0.72, '#e9e3cd');
  sky.addColorStop(1, '#f6e3c2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY + 1);
  const sunX = 0.8 * W;
  const sunY = 0.13 * H;
  const sunR = 0.042 * W;
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.2);
  halo.addColorStop(0, 'rgba(255, 238, 200, 0.85)');
  halo.addColorStop(1, 'rgba(255, 238, 200, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - sunR * 3.2, sunY - sunR * 3.2, sunR * 6.4, sunR * 6.4);
  ctx.fillStyle = '#fff2cf';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (const [cx, cy, cw, ch] of [[-0.02, 0.06, 0.3, 0.018], [0.45, 0.1, 0.26, 0.014], [0.62, 0.045, 0.2, 0.012]]) {
    ctx.beginPath();
    ctx.ellipse((cx + cw / 2) * W, cy * H, (cw * W) / 2, ch * H, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Island the road runs to, and the far sea band.
  ctx.fillStyle = '#3e5a4c';
  ctx.beginPath();
  ctx.moveTo(0.4 * W, horizonY);
  ctx.quadraticCurveTo(0.5 * W, horizonY - 0.075 * H, 0.585 * W, horizonY - 0.02 * H);
  ctx.quadraticCurveTo(0.66 * W, horizonY - 0.05 * H, 0.74 * W, horizonY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#33586b';
  ctx.fillRect(0, horizonY, W, 0.016 * H);

  // Wet flats either side of the road (under water until the tide falls).
  ctx.fillStyle = '#7d7466';
  ctx.fillRect(0, horizonY + 0.016 * H, W, H);

  // The stone causeway with its slab joints.
  const nl = roadEdge(0, -1);
  const nr = roadEdge(0, 1);
  const fl = roadEdge(1, -1);
  const fr = roadEdge(1, 1);
  ctx.fillStyle = '#8d8577';
  ctx.beginPath();
  ctx.moveTo(nl[0], nl[1]);
  ctx.lineTo(fl[0], fl[1]);
  ctx.lineTo(fr[0], fr[1]);
  ctx.lineTo(nr[0], nr[1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 64, 54, 0.32)';
  ctx.lineWidth = 2;
  for (const lat of [0.25, 0.5, 0.75]) {
    const a = [lerp(nl[0], nr[0], lat), lerp(nl[1], nr[1], lat)];
    const b = [lerp(fl[0], fr[0], lat), lerp(fl[1], fr[1], lat)];
    line(a[0], a[1], b[0], b[1]);
  }
  for (const s of [0.08, 0.2, 0.33, 0.46, 0.59, 0.72]) {
    const a = roadEdge(s, -1);
    const b = roadEdge(s, 1);
    line(a[0], a[1], b[0], b[1]);
  }

  // The sea over everything above the waterline.
  const wTop = horizonY + 0.016 * H;
  if (wlY > wTop + 2) {
    const sea = ctx.createLinearGradient(0, wTop, 0, wlY);
    sea.addColorStop(0, 'rgba(48, 96, 92, 0.92)');
    sea.addColorStop(1, 'rgba(64, 122, 108, 0.88)');
    ctx.fillStyle = sea;
    ctx.fillRect(0, wTop, W, wlY - wTop);
    ctx.strokeStyle = 'rgba(225, 240, 230, 0.15)';
    ctx.lineWidth = 2;
    for (const [sy, frac] of [[0.38, 0.5], [0.52, 0.62], [0.65, 0.44], [0.74, 0.56]]) {
      const y0 = sy * H;
      if (y0 > wlY - 12) continue;
      const x0 = (0.5 - frac / 2) * W;
      const x1 = (0.5 + frac / 2) * W;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(lerp(x0, x1, 0.5), y0 + 3);
      ctx.lineTo(x1, y0);
      ctx.stroke();
    }
    foamLine(wlY, 4);
  }

  // Stones: exposed ones sit wet on the slab, near-surface ones wear a foam collar.
  for (const [s, o] of STONES) {
    const [lx, ly] = roadEdge(s, -1);
    const [rx] = roadEdge(s, 1);
    const x = lerp(lx, rx, 0.5 + o * 0.42);
    const y = ly;
    const r = Math.max(5, lerp(0.024, 0.009, s) * W);
    if (y > wlY + r) {
      ctx.fillStyle = '#9a9080';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 245, 225, 0.5)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.2, y - r * 0.22, r * 0.6, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(40, 50, 45, 0.4)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.34, r * 1.05, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#56605a';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (wlY - y < 0.1 * H) {
        ctx.strokeStyle = 'rgba(250, 253, 250, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(x, wlY, r * 1.9, r * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Marker poles rise out of the water at every tide.
  for (const s of POLE_S) {
    for (const side of [-1, 1]) {
      const [ex, ey] = roadEdge(s, side);
      const bx = ex + side * lerp(8, 2, s);
      const topY = ey - lerp(0.17, 0.055, s) * H;
      const pw = Math.max(2, lerp(5, 2, s));
      ctx.strokeStyle = '#4b4234';
      ctx.lineWidth = pw;
      line(bx, ey + 2, bx, topY);
      ctx.fillStyle = '#c2402a';
      const span = ey - topY;
      for (let b = 0; b < 3; b++) ctx.fillRect(bx - pw, topY + span * (0.16 + b * 0.3), pw * 2, span * 0.14);
    }
  }

  // Pools and margin foam as the sea falls away.
  if (tideOut > 0.55) {
    const poolA = clamp01((tideOut - 0.55) / 0.35);
    for (const [px, py, prx, pry] of [[0.06, 0.52, 0.1, 0.03], [0.905, 0.6, 0.075, 0.026], [0.075, 0.78, 0.12, 0.034], [0.9, 0.83, 0.06, 0.02]]) {
      ctx.globalAlpha = poolA * 0.9;
      ctx.fillStyle = '#35505a';
      ctx.beginPath();
      ctx.ellipse(px * W, py * H, prx * W, pry * H, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = poolA * 0.55;
      ctx.fillStyle = '#d7e4e4';
      ctx.beginPath();
      ctx.ellipse(px * W, py * H - pry * H * 0.25, prx * W * 0.6, pry * H * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = poolA;
      ctx.strokeStyle = 'rgba(250, 253, 250, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(px * W, py * H + pry * H * 0.45, prx * W * 0.9, pry * H * 0.4, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Shingle embankment in the foreground.
  ctx.fillStyle = '#7e8558';
  ctx.fillRect(0, ROAD_NEAR_Y * H, W, H - ROAD_NEAR_Y * H);
  ctx.fillStyle = 'rgba(58, 66, 40, 0.5)';
  ctx.fillRect(0, ROAD_NEAR_Y * H, W, 5);
  ctx.fillStyle = '#6d7350';
  for (const [px, py, pr] of [[0.1, 0.95, 9], [0.18, 0.975, 6], [0.64, 0.955, 8], [0.7, 0.98, 5], [0.9, 0.945, 7]]) {
    ctx.beginPath();
    ctx.ellipse(px * W, py * H, pr, pr * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The party: waiting on the shingle, then strung out along the crossing.
  for (let i = 0; i < 6; i++) drawFigure(i, p);
}

function updateDOM(p) {
  const wl = stopAt(WATERLINE, p);
  const tideOut = clamp01((0.8 - wl) / 0.5);
  const depth = DEPTH_TOP_M * (1 - tideOut);
  stateEl.textContent = tideOut < 0.12 ? 'COVERED' : tideOut < 0.92 ? 'FALLING' : 'WINDOW OPEN';
  depthEl.textContent = `${depth.toFixed(1)} m over the slab`;
  subEl.textContent = tideOut < 0.12
    ? 'the road is shut — six wait on the shingle'
    : tideOut < 0.92
      ? 'stones surfacing mid-causeway'
      : 'slab dry — cross between the poles';
}

function progress() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || document.documentElement.scrollTop || 0) / max);
}

let lastP = -1;
function frame() {
  const p = progress();
  if (p !== lastP) {
    lastP = p;
    draw(p);
    updateDOM(p);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  layout();
  lastP = -1;
});
layout();
requestAnimationFrame(frame);
