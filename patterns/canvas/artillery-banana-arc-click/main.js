/**
 * Artillery bananas. Drag back like a slingshot to set angle and power, release to fire; a
 * quick click fires the sweeping idle aim. The banana flies a ballistic arc (gravity plus
 * wind) traced by dots that are computed once at fire time, and impact carves a crater with
 * debris and smoke. Every flight position is a closed-form function of the clock, so slow
 * shared rendering cannot bend the arcs.
 */
// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 800; // px/s²
const WIND_MAX = 60; // px/s² of horizontal drift, randomised per shot
const POW_MIN = 320; // launch speed at zero power
const POW_MAX = 720; // launch speed at full power
const SWEEP_ANGLE = [42, 12, 0.45]; // base angle, swing amplitude, rad/s of the idle aim
const SWEEP_POWER = [0.6, 0.16, 0.31, 2]; // base power, swing, rad/s, phase of the idle aim
const CRATER_R = 46; // px radius of an impact crater
const COLS = 140; // terrain heightmap columns
const DEBRIS_N = 26; // dirt chunks per detonation
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hitsEl = document.querySelector('[data-hits]');
const shotsEl = document.querySelector('[data-shots]');
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1280;
let H = 720;
let terrain = new Float32Array(COLS);
let grass = null;
let fontsReady = false;
document.fonts.load('600 13px "Inter Var"').then(() => {
  fontsReady = true;
});

const gauss = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
function buildTerrain() {
  for (let i = 0; i < COLS; i++) {
    const x = (i / (COLS - 1)) * W;
    terrain[i] =
      H * 0.8 - gauss(x, W * 0.16, W * 0.1) * H * 0.3 - gauss(x, W * 0.84, W * 0.11) * H * 0.33 - Math.sin(x * 0.02) * 5;
  }
}
function surfaceY(x) {
  const fx = Math.max(0, Math.min(W, x)) / W * (COLS - 1);
  const i = Math.min(COLS - 2, Math.floor(fx));
  const t = fx - i;
  return terrain[i] * (1 - t) + terrain[i + 1] * t;
}

let sky = null;
const clouds = [
  { x: 0.2, y: 0.18, s: 1 },
  { x: 0.62, y: 0.32, s: 0.7 },
  { x: 0.86, y: 0.14, s: 0.85 },
];
function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#bfd8e2');
  sky.addColorStop(0.7, '#e9e4d2');
  sky.addColorStop(1, '#f2e9d0');
  grass = ctx.createLinearGradient(0, H * 0.4, 0, H);
  grass.addColorStop(0, '#8b9c55');
  grass.addColorStop(1, '#55663a');
  buildTerrain();
}
window.addEventListener('resize', layout);
layout();

let now = 0;
let banana = null;
let trail = []; // flat x,y dots recorded at fire time
let trailEnd = -10;
let boom = null;
let debris = [];
let smoke = [];
let wind = 0;
let hits = 0;
let shots = 0;
let knockAt = -10;
let resetAt = -10;
let fireAt = -10;
const g1 = { x: 0, y: 0 };
const g2 = { x: 0, y: 0 };
function placeGorillas() {
  g1.x = W * 0.15;
  g1.y = surfaceY(g1.x);
  g2.x = W * 0.85;
  g2.y = surfaceY(g2.x);
}
placeGorillas();

function fire(vx, vy) {
  const x0 = g1.x + 12;
  const y0 = g1.y - 60;
  wind = (Math.random() - 0.5) * 2 * WIND_MAX;
  trail.length = 0;
  let t = 0;
  let px = x0;
  let py = y0;
  let T = 4;
  let ix = W;
  let iy = H;
  for (let step = 0; step < 900; step++) {
    t += 1 / 60;
    px = x0 + vx * t + 0.5 * wind * t * t;
    py = y0 + vy * t + 0.5 * GRAVITY * t * t;
    if (step % 3 === 0 && trail.length < 400) trail.push(px, py);
    if (py >= surfaceY(px) || px < -40 || px > W + 40) {
      T = t;
      ix = px;
      iy = Math.min(py, surfaceY(px));
      break;
    }
  }
  banana = { x0, y0, vx, vy, t0: now, T, ix, iy, hit: Math.abs(ix - g2.x) < 36 && Math.abs(iy - g2.y + 24) < 58 };
  shots++;
  fireAt = now;
  shotsEl.textContent = String(shots);
}
function sweepAim() {
  const angleDeg = SWEEP_ANGLE[0] + SWEEP_ANGLE[1] * Math.sin(now * SWEEP_ANGLE[2]);
  const power = SWEEP_POWER[0] + SWEEP_POWER[1] * Math.sin(now * SWEEP_POWER[2] + SWEEP_POWER[3]);
  const a = angleDeg * Math.PI / 180;
  const v = POW_MIN + (POW_MAX - POW_MIN) * power;
  return [Math.cos(a) * v, -Math.sin(a) * v];
}
function explode() {
  const ix = banana.ix;
  const iy = banana.iy;
  for (let i = 0; i < COLS; i++) {
    const cx = (i / (COLS - 1)) * W;
    const dx = cx - ix;
    if (Math.abs(dx) < CRATER_R) terrain[i] = Math.min(H - 4, terrain[i] + Math.sqrt(CRATER_R * CRATER_R - dx * dx) * 0.75);
  }
  placeGorillas();
  for (let i = 0; i < DEBRIS_N; i++) {
    debris.push({
      x0: ix,
      y0: iy - 6,
      vx: (Math.random() - 0.5) * 280,
      vy: -110 - Math.random() * 260,
      t0: now,
      life: 1.1 + Math.random() * 0.9,
      size: 4 + Math.random() * 5,
      settled: false,
      sx: 0,
      sy: 0,
      st: 0,
    });
  }
  for (let i = 0; i < 6; i++) smoke.push({ x: ix + (i - 2.5) * 9, y: iy - 8, t0: now + i * 0.07, dur: 1.4 });
  boom = { x: ix, y: iy, at: now };
  trailEnd = now;
  if (banana.hit) {
    hits++;
    hitsEl.textContent = String(hits);
    knockAt = now;
    resetAt = now + 1.9;
  }
  banana = null;
}

let dragStart = null;
let preview = [];
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  dragStart = [e.clientX, e.clientY];
  preview.length = 0;
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragStart) return;
  const lvx = dragStart[0] - e.clientX;
  const lvy = dragStart[1] - e.clientY;
  preview.length = 0;
  const len = Math.hypot(lvx, lvy);
  if (len < 14) return;
  const v = Math.min(1, len / 280);
  const speed = POW_MIN + (POW_MAX - POW_MIN) * v;
  const vx = (lvx / len) * speed;
  const vy = (lvy / len) * speed;
  const x0 = g1.x + 12;
  const y0 = g1.y - 60;
  let px = x0;
  let py = y0;
  for (let step = 0; step < 420; step++) {
    const t = step / 60;
    px = x0 + vx * t;
    py = y0 + vy * t + 0.5 * GRAVITY * t * t;
    if (step % 3 === 0) preview.push(px, py);
    if (py >= surfaceY(px) || px > W + 40 || px < -40) break;
  }
});
window.addEventListener('pointerup', (e) => {
  if (!dragStart) return;
  const lvx = dragStart[0] - e.clientX;
  const lvy = dragStart[1] - e.clientY;
  const len = Math.hypot(lvx, lvy);
  dragStart = null;
  preview.length = 0;
  if (len < 14) {
    const aim = sweepAim();
    fire(aim[0], aim[1]);
    return;
  }
  const v = Math.min(1, len / 280);
  const speed = POW_MIN + (POW_MAX - POW_MIN) * v;
  fire((lvx / len) * speed, (lvy / len) * speed);
});

function drawGorilla(x, y, knockDir) {
  ctx.save();
  ctx.translate(x, y);
  if (knockDir) {
    const p = Math.min(1, (now - knockAt) / 0.5);
    ctx.rotate(knockDir * p * Math.PI * 0.48);
  }
  ctx.beginPath();
  ctx.roundRect(-16, -44, 32, 44, 10);
  ctx.fillStyle = '#4a4038';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -22, 9, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#6b5c4e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -54, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#4a4038';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-11, -62, 4.5, 0, Math.PI * 2);
  ctx.arc(11, -62, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-4.5, -55, 1.7, 0, Math.PI * 2);
  ctx.arc(4.5, -55, 1.7, 0, Math.PI * 2);
  ctx.fillStyle = '#f2e9d0';
  ctx.fill();
  ctx.restore();
}

function render() {
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // sun + clouds
  ctx.beginPath();
  ctx.arc(W * 0.1, H * 0.14, 46, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 236, 190, 0.85)';
  ctx.fill();
  for (const c of clouds) {
    const cx = ((c.x + now * 0.02 * c.s) % 1.3) * (W + 300) - 150;
    const cy = c.y * H;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 60 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * c.s, cy + 4, 40 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36 * c.s, cy + 5, 36 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // terrain
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let i = 0; i < COLS; i++) ctx.lineTo((i / (COLS - 1)) * W, terrain[i]);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = grass;
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const px = (i / (COLS - 1)) * W;
    if (i === 0) ctx.moveTo(px, terrain[i]);
    else ctx.lineTo(px, terrain[i]);
  }
  ctx.strokeStyle = '#a9b96a';
  ctx.lineWidth = 3;
  ctx.stroke();

  // aim gauge at the throwing gorilla
  let needle = SWEEP_ANGLE[0] + SWEEP_ANGLE[1] * Math.sin(now * SWEEP_ANGLE[2]);
  if (dragStart && preview.length) {
    // needle shown from preview direction below
    needle = null;
  }
  ctx.strokeStyle = 'rgba(47, 52, 38, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(g1.x, g1.y - 60, 42, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();
  if (needle !== null) {
    const a = needle * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(g1.x, g1.y - 60);
    ctx.lineTo(g1.x + Math.cos(a) * 48, g1.y - 60 - Math.sin(a) * 48);
    ctx.strokeStyle = '#b8862e';
    ctx.stroke();
  }

  // preview dots while dragging
  if (preview.length) {
    ctx.fillStyle = 'rgba(184, 134, 46, 0.7)';
    for (let i = 0; i < preview.length; i += 2) {
      ctx.beginPath();
      ctx.arc(preview[i], preview[i + 1], 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const a = Math.atan2(-(preview[1] - (g1.y - 60)), preview[0] - (g1.x + 12));
    ctx.strokeStyle = '#b8862e';
    ctx.beginPath();
    ctx.moveTo(g1.x, g1.y - 60);
    ctx.lineTo(g1.x + Math.cos(a) * 48, g1.y - 60 - Math.sin(a) * 48);
    ctx.stroke();
  }

  // gorillas
  const knockDir = now - knockAt < 2.4 && now - knockAt > 0 ? 1 : 0;
  drawGorilla(g1.x, g1.y, 0);
  drawGorilla(g2.x, g2.y, knockDir);
  if (now - fireAt < 0.35) {
    ctx.beginPath();
    ctx.arc(g1.x + 14, g1.y - 62, 8 + (now - fireAt) * 30, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 214, 130,' + (0.5 * (1 - (now - fireAt) / 0.35)).toFixed(3) + ')';
    ctx.fill();
  }

  // dotted flight trail
  const trailAlpha = banana ? 0.75 : Math.max(0, 1 - (now - trailEnd) / 0.9) * 0.75;
  if (trailAlpha > 0.02) {
    ctx.fillStyle = 'rgba(47, 52, 38, ' + trailAlpha.toFixed(3) + ')';
    for (let i = 0; i < trail.length; i += 2) {
      ctx.beginPath();
      ctx.arc(trail[i], trail[i + 1], 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // the banana
  if (banana) {
    const p = now - banana.t0;
    if (p >= banana.T) {
      explode();
    } else {
      const bx = banana.x0 + banana.vx * p + 0.5 * wind * p * p;
      const by = banana.y0 + banana.vy * p + 0.5 * GRAVITY * p * p;
      const bvx = banana.vx + wind * p;
      const bvy = banana.vy + GRAVITY * p;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.atan2(bvy, bvx) + p * 9);
      ctx.strokeStyle = '#e2b23c';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0.25 * Math.PI, 1.25 * Math.PI);
      ctx.stroke();
      ctx.restore();
      ctx.lineCap = 'butt';
    }
  }

  // detonation flash
  if (boom) {
    const age = now - boom.at;
    if (age < 0.4) {
      ctx.beginPath();
      ctx.arc(boom.x, boom.y, 12 + age * 280, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 180, 84,' + (0.75 * (1 - age / 0.4)).toFixed(3) + ')';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(boom.x, boom.y, 6 + age * 120, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 244, 214,' + (0.9 * (1 - age / 0.4)).toFixed(3) + ')';
      ctx.fill();
    } else if (age > 1.4) {
      boom = null;
    }
  }
  // smoke
  let w = 0;
  for (let i = 0; i < smoke.length; i++) {
    const s = smoke[i];
    const age = now - s.t0;
    if (age < 0 || age > s.dur) continue;
    ctx.beginPath();
    ctx.arc(s.x, s.y - age * 36, 7 + age * 24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(120, 112, 96,' + (0.4 * (1 - age / s.dur)).toFixed(3) + ')';
    ctx.fill();
    smoke[w++] = s;
  }
  smoke.length = w;
  // debris
  w = 0;
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i];
    const age = now - d.t0;
    if (age > d.life) continue;
    let px;
    let py;
    if (d.settled) {
      px = d.sx;
      py = d.sy;
      ctx.globalAlpha = Math.max(0, 1 - (now - d.st) / 0.8);
    } else {
      px = d.x0 + d.vx * age;
      py = d.y0 + d.vy * age + 0.5 * GRAVITY * age * age;
      const sy = surfaceY(px);
      if (py >= sy) {
        d.settled = true;
        d.sx = px;
        d.sy = sy;
        d.st = now;
        px = d.sx;
        py = d.sy;
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 1;
      }
    }
    ctx.fillStyle = '#6b5636';
    ctx.fillRect(px - d.size / 2, py - d.size / 2, d.size, d.size);
    ctx.globalAlpha = 1;
    debris[w++] = d;
  }
  debris.length = w;

  // wind gauge, top right
  if (fontsReady) {
    const cx = W - 130;
    const cy = 54;
    ctx.strokeStyle = 'rgba(47, 52, 38, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 60, cy);
    ctx.lineTo(cx + 60, cy);
    ctx.stroke();
    const dir = Math.sign(wind) || 1;
    const mag = Math.abs(wind) / WIND_MAX;
    ctx.strokeStyle = '#b8862e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dir * mag * 56, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + dir * mag * 56, cy);
    ctx.lineTo(cx + dir * mag * 56 - dir * 8, cy - 5);
    ctx.lineTo(cx + dir * mag * 56 - dir * 8, cy + 5);
    ctx.closePath();
    ctx.fillStyle = '#b8862e';
    ctx.fill();
    ctx.font = '600 13px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(47, 52, 38, 0.8)';
    ctx.fillText('wind ' + Math.abs(wind).toFixed(0), cx, cy + 22);
    ctx.textAlign = 'left';
  }

  // reset the duel after a hit
  if (resetAt > 0 && now >= resetAt) {
    resetAt = -10;
    knockAt = -10;
    buildTerrain();
    placeGorillas();
  }
}

let lastMs = 0;
function frame(ms) {
  const dt = lastMs ? Math.min(0.1, Math.max(0.001, (ms - lastMs) / 1000)) : 0.016;
  lastMs = ms;
  now = ms / 1000;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
