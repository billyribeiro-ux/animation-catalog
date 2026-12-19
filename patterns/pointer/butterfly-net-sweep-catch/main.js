/**
 * Butterfly-net sweep. The net head chases the pointer with exponential smoothing; any
 * specimen the bag sweeps across is caught, flutters inside the mesh for a moment, then
 * drops to the specimen drawer below where it pins itself and takes its label. Butterflies
 * near a fast swoop that are not caught startle away. The whole scene is one canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 9;            // smoothing rate of the net head toward the pointer
const BAG_RADIUS = 125;      // px, catch radius of the bag
const SCATTER_SPEED = 1500;  // px/s of net speed that startles nearby butterflies
const SCATTER_RADIUS = 250;  // px, startle radius around a fast-moving net
const CARRY_TIME = 0.5;      // s a catch flutters inside the mesh before it drops
const DROP_TIME = 0.34;      // s the fall to the drawer takes
const SLOTS = 6;             // specimen slots across the drawer
const DRAWER_H = 152;        // px height of the drawer strip
const HOOP_R = 62;           // px radius of the net hoop
const HANDLE_LEN = 300;      // px length of the bamboo handle
const REST = [0.72, 0.56];   // where the net rests before the first pointer move
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const canvas = document.querySelector('.stage');
const ctx = canvas.getContext('2d');
const chipNum = document.querySelector('[data-chip-num]');
const chipSub = document.querySelector('[data-chip-sub]');

const SPECIES = [
  { common: 'Meadow brown',       latin: 'Maniola jurtina',       wing: '#c98a3c', edge: '#7a5220', spot: '#463214' },
  { common: 'Small copper',       latin: 'Lycaena phlaeas',       wing: '#d96a2b', edge: '#8a3c16', spot: '#3c2410' },
  { common: 'Common blue',        latin: 'Polyommatus icarus',    wing: '#7d90d8', edge: '#3e4f8e', spot: '#28335e' },
  { common: 'Green-veined white', latin: 'Pieris napi',           wing: '#eee4cb', edge: '#857a5c', spot: '#5e5a44' },
  { common: 'Gatekeeper',         latin: 'Pyronia tithonus',      wing: '#d98e3f', edge: '#7a5220', spot: '#3c2a10' },
  { common: 'Ringlet',            latin: 'Aphantopus hyperantus', wing: '#8a7355', edge: '#4c3d28', spot: '#2e2415' },
];

// Wander homes as page fractions; the first two sit near the gate's first hover stop
// (viewport centre) and the next two near its second stop (30% across, 70% down).
const HOME_F = [
  [0.50, 0.47], [0.535, 0.545], [0.30, 0.63], [0.35, 0.67],
  [0.16, 0.28], [0.80, 0.26], [0.88, 0.50], [0.66, 0.22],
  [0.22, 0.48], [0.60, 0.30], [0.78, 0.60], [0.44, 0.66],
];

const butterflies = HOME_F.map((f, i) => ({
  sp: i % SPECIES.length,
  homeF: f,
  // The pair at the gate's second hover stop wanders tightly so the swoop always reaches it.
  close: i === 2 || i === 3 ? 0.55 : 1,
  ax: (60 + ((i * 37) % 50)) * (i === 2 || i === 3 ? 0.55 : 1),
  ay: (34 + ((i * 23) % 30)) * (i === 2 || i === 3 ? 0.55 : 1),
  s1: 0.24 + (i % 5) * 0.045,
  s2: 0.19 + (i % 4) * 0.05,
  ph: i * 1.7,
  size: 27 + ((i * 13) % 10),
  flapRate: 5 + (i % 3),
  state: 'free',
  slot: -1,
  carryT: 0,
  dropT: 0,
  pinT: 0,
  ox: 0,
  oy: 0,
  ivx: 0,
  ivy: 0,
  streak: 0,
  bagOx: 0,
  bagOy: 0,
  dropFrom: null,
}));

const slotTaken = new Array(SLOTS).fill(false);
let pointer = null;
const net = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, speed: 0, inited: false };
const bagTip = { x: 0, y: 0 };
const trail = [];

const BLADES = [];
for (let i = 0; i < 120; i++) {
  BLADES.push({ fx: Math.random(), len: 46 + Math.random() * 74, lean: (Math.random() - 0.5) * 36, ph: Math.random() * TAU, w: 1.6 + Math.random() * 1.6, tone: i % 3 });
}
const SEEDS = [];
for (let i = 0; i < 16; i++) SEEDS.push({ fx: Math.random(), len: 70 + Math.random() * 60, ph: Math.random() * 6 });

let W = 1;
let H = 1;

function layout() {
  W = Math.max(320, canvas.clientWidth || window.innerWidth);
  H = Math.max(240, canvas.clientHeight || window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!net.inited) {
    net.x = net.px = REST[0] * W;
    net.y = net.py = REST[1] * H;
    bagTip.x = net.x;
    bagTip.y = net.y + 118;
    net.inited = true;
  }
}

function slotCenter(i) {
  const slotW = (W - 52 - (SLOTS - 1) * 18) / SLOTS;
  return { x: 26 + slotW * (i + 0.5), y: H - DRAWER_H + 56 };
}

function segDist(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy;
  let u = len2 > 0 ? ((px - x1) * vx + (py - y1) * vy) / len2 : 0;
  u = Math.max(0, Math.min(1, u));
  return Math.hypot(px - (x1 + vx * u), py - (y1 + vy * u));
}

function bpos(b, t) {
  const hx = b.homeF[0] * W;
  const hy = b.homeF[1] * H;
  if (b.state === 'free') {
    return {
      x: hx + Math.cos(t * b.s1 + b.ph) * b.ax + b.ox,
      y: hy + Math.sin(t * b.s2 + b.ph * 1.7) * b.ay + b.oy,
    };
  }
  if (b.state === 'carried') {
    const hangX = (net.x + bagTip.x) / 2;
    const hangY = (net.y + bagTip.y) / 2 + 6;
    return {
      x: hangX + b.bagOx + Math.sin(t * 13 + b.ph) * 3.5,
      y: hangY + b.bagOy + Math.cos(t * 11 + b.ph) * 3.5,
    };
  }
  if (b.state === 'dropping') {
    const s = slotCenter(b.slot);
    const k = Math.min(1, b.dropT / DROP_TIME);
    const e = k * k;
    return { x: b.dropFrom.x + (s.x - b.dropFrom.x) * e, y: b.dropFrom.y + (s.y - b.dropFrom.y) * e };
  }
  return slotCenter(b.slot);
}

function aloftCount() {
  let n = 0;
  for (const b of butterflies) if (b.state === 'free') n++;
  return n;
}

function updateChip() {
  let pinned = 0;
  let bag = 0;
  for (const b of butterflies) {
    if (b.state === 'pinned') pinned++;
    else if (b.state === 'carried' || b.state === 'dropping') bag++;
  }
  chipNum.textContent = String(pinned);
  chipSub.textContent = `caught ${bag} · aloft ${aloftCount()}`;
}

function update(dt, t) {
  const tx = pointer ? pointer.x : REST[0] * W;
  const ty = pointer ? pointer.y : REST[1] * H;
  const k = 1 - Math.exp(-FOLLOW * dt);
  net.px = net.x;
  net.py = net.y;
  net.x += (tx - net.x) * k;
  net.y += (ty - net.y) * k;
  if (dt > 0) {
    net.vx = (net.x - net.px) / dt;
    net.vy = (net.y - net.py) / dt;
  }
  net.speed = Math.hypot(net.vx, net.vy);
  const bk = 1 - Math.exp(-6 * dt);
  bagTip.x += (net.x - bagTip.x) * bk;
  bagTip.y += (net.y + 118 - bagTip.y) * bk;
  trail.push({ x: net.x, y: net.y, t, fast: net.speed > 620 });
  while (trail.length && t - trail[0].t > 1.0) trail.shift();

  for (const b of butterflies) {
    if (b.state === 'free') {
      const dec = Math.exp(-2.2 * dt);
      b.ivx *= dec;
      b.ivy *= dec;
      b.ox += b.ivx * dt;
      b.oy += b.ivy * dt;
      // Startled specimens stay fully inside the meadow: never over the copy, the drawer
      // or off a frame edge.
      const hx2 = b.homeF[0] * W;
      const hy2 = b.homeF[1] * H;
      b.ox = Math.max(52 - (hx2 - b.ax), Math.min(W - 52 - (hx2 + b.ax), b.ox));
      b.oy = Math.max(52 - (hy2 - b.ay), Math.min(H - DRAWER_H - 52 - (hy2 + b.ay), b.oy));
      b.streak = Math.hypot(b.ivx, b.ivy) > 260 ? 1 : Math.max(0, b.streak - dt * 2);
      const p = bpos(b, t);
      // The parked net catches nothing; only a moved net sweeps specimens up.
      if (pointer) {
        const dSeg = segDist(p.x, p.y, net.px, net.py, net.x, net.y);
        if (Math.min(dSeg, Math.hypot(p.x - net.x, p.y - net.y)) < BAG_RADIUS) {
          const slot = slotTaken.indexOf(false);
          if (slot >= 0) {
            slotTaken[slot] = true;
            b.state = 'carried';
            b.slot = slot;
            b.carryT = 0;
            const a = Math.random() * TAU;
            const r = 12 + Math.random() * 26;
            b.bagOx = Math.cos(a) * r;
            b.bagOy = 10 + Math.sin(a) * r * 0.6;
            b.ivx = 0;
            b.ivy = 0;
          }
        } else if (net.speed > SCATTER_SPEED) {
          const d = Math.hypot(p.x - net.x, p.y - net.y);
          if (d < SCATTER_RADIUS) {
            const inv = 1 / (d || 1);
            // Flee sideways away from the swoop and downward: the meadow has a ceiling.
            b.ivx = (p.x - net.x) * inv * (520 + Math.random() * 260) + (Math.random() - 0.5) * 160;
            b.ivy = 140 + Math.random() * 180;
            b.streak = 1;
          }
        }
      }
    } else if (b.state === 'carried') {
      b.carryT += dt;
      if (b.carryT >= CARRY_TIME) {
        const c = bpos(b, t);
        b.dropFrom = { x: c.x, y: c.y };
        b.state = 'dropping';
        b.dropT = 0;
      }
    } else if (b.state === 'dropping') {
      b.dropT += dt;
      if (b.dropT >= DROP_TIME) {
        b.state = 'pinned';
        b.pinT = 0;
      }
    } else {
      b.pinT += dt;
    }
  }
  updateChip();
}

function drawButterfly(b, x, y, t, spread) {
  const sp = SPECIES[b.sp];
  const flap = spread ? 1 : 0.2 + 0.8 * Math.abs(Math.cos(t * b.flapRate + b.ph));
  const R = b.size;
  ctx.save();
  ctx.translate(x, y);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s * Math.max(0.16, flap), 1);
    ctx.beginPath();
    ctx.moveTo(2, -3);
    ctx.bezierCurveTo(R * 0.55, -R * 1.02, R * 1.32, -R * 0.62, R * 1.08, R * 0.02);
    ctx.bezierCurveTo(R * 0.85, R * 0.4, R * 0.3, R * 0.28, 2, 2);
    ctx.closePath();
    ctx.fillStyle = sp.wing;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = sp.edge;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(R * 0.62, -R * 0.34, R * 0.16, 0, TAU);
    ctx.fillStyle = sp.spot;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.bezierCurveTo(R * 0.6, R * 0.3, R * 0.78, R * 0.85, R * 0.28, R * 0.86);
    ctx.bezierCurveTo(R * 0.02, R * 0.82, -R * 0.06, R * 0.36, 1, 3);
    ctx.closePath();
    ctx.fillStyle = sp.wing;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.4, R * 0.5, 0, 0, TAU);
  ctx.fillStyle = '#3a2c18';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -R * 0.52, 3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -R * 0.55);
  ctx.quadraticCurveTo(4, -R * 0.85, 8, -R * 0.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -R * 0.55);
  ctx.quadraticCurveTo(-4, -R * 0.85, -8, -R * 0.95);
  ctx.stroke();
  ctx.restore();
}

function drawGrass(t) {
  const baseY = H - DRAWER_H + 26;
  for (const bl of BLADES) {
    const x = bl.fx * W;
    const sway = Math.sin(t * 1.2 + bl.ph) * 5 + Math.sin(t * 0.4 + bl.ph * 2) * 3;
    ctx.strokeStyle = ['#87a054', '#77904a', '#9db06a'][bl.tone];
    ctx.lineWidth = bl.w;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + bl.lean * 0.4 + sway * 0.5, baseY - bl.len * 0.6, x + bl.lean + sway, baseY - bl.len);
    ctx.stroke();
  }
  for (const s of SEEDS) {
    const x = s.fx * W;
    const sway = Math.sin(t * 1.1 + s.ph) * 6;
    ctx.strokeStyle = '#a89a62';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, H - DRAWER_H + 20);
    ctx.quadraticCurveTo(x + sway * 0.4, H - DRAWER_H + 20 - s.len * 0.6, x + sway, H - DRAWER_H + 20 - s.len);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + sway, H - DRAWER_H + 20 - s.len, 3.4, 8, 0, 0, TAU);
    ctx.fillStyle = '#d9c98a';
    ctx.fill();
  }
}

function drawDrawer() {
  const y0 = H - DRAWER_H;
  ctx.fillStyle = '#e8ddc2';
  ctx.fillRect(0, y0, W, DRAWER_H);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(0, y0, W, 2);
  ctx.fillStyle = 'rgba(122,96,58,0.35)';
  ctx.fillRect(0, y0 + 2, W, 3);
  ctx.strokeStyle = '#a8815a';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, y0 + 1, W - 2, DRAWER_H - 2);
  const slotW = (W - 52 - (SLOTS - 1) * 18) / SLOTS;
  for (let i = 0; i < SLOTS; i++) {
    const x = 26 + slotW * i;
    ctx.beginPath();
    ctx.roundRect(x + 6, y0 + 22, slotW - 12, 76, 8);
    ctx.fillStyle = 'rgba(255,252,242,0.5)';
    ctx.fill();
    ctx.strokeStyle = '#c3b088';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.font = `600 10px 'Inter Var', system-ui, sans-serif`;
  ctx.fillStyle = '#8a7754';
  ctx.fillText('FIELD DRAWER — MEADOW № 7', 28, H - 12);
  ctx.textAlign = 'right';
  ctx.fillText(`${String(aloftCount()).padStart(2, '0')} ALOFT`, W - 28, H - 12);
  ctx.textAlign = 'left';
}

function drawPinned() {
  for (const b of butterflies) {
    if (b.state !== 'pinned') continue;
    const s = slotCenter(b.slot);
    const sp = SPECIES[b.sp];
    const a = Math.min(1, b.pinT / 0.3);
    ctx.save();
    ctx.globalAlpha = a;
    drawButterfly(b, s.x, s.y, 0, true);
    ctx.strokeStyle = '#4c3a22';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 4);
    ctx.lineTo(s.x, s.y - 28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s.x, s.y - 30, 2.4, 0, TAU);
    ctx.fillStyle = '#4c3a22';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b5a3e';
    ctx.font = `italic 12px 'Lora Var', Georgia, serif`;
    ctx.fillText(sp.latin, s.x, H - DRAWER_H + 118 + (1 - a) * 6);
    ctx.fillStyle = '#8a7754';
    ctx.font = `500 10px 'Inter Var', system-ui, sans-serif`;
    ctx.fillText(sp.common.toUpperCase(), s.x, H - DRAWER_H + 133 + (1 - a) * 6);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

function bagPath() {
  ctx.beginPath();
  ctx.moveTo(net.x - HOOP_R * 0.9, net.y + 4);
  ctx.bezierCurveTo(net.x - HOOP_R * 0.55, net.y + 62, bagTip.x - 20, bagTip.y - 8, bagTip.x, bagTip.y);
  ctx.bezierCurveTo(bagTip.x + 20, bagTip.y - 8, net.x + HOOP_R * 0.55, net.y + 62, net.x + HOOP_R * 0.9, net.y + 4);
  ctx.closePath();
}

function drawNet(t) {
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    if (!a.fast || !b.fast) continue;
    const age = 1 - Math.min(1, (t - b.t) / 1.0);
    ctx.strokeStyle = `rgba(150,124,76,${0.3 * age})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const px = net.x;
  const py = net.y;
  bagPath();
  ctx.fillStyle = 'rgba(248,242,226,0.55)';
  ctx.fill();
  ctx.save();
  bagPath();
  ctx.clip();
  for (const b of butterflies) {
    if (b.state !== 'carried') continue;
    const p = bpos(b, t);
    drawButterfly(b, p.x, p.y, t, false);
  }
  ctx.strokeStyle = 'rgba(122,100,60,0.42)';
  ctx.lineWidth = 1;
  const step = 12;
  const minX = Math.min(px - HOOP_R, bagTip.x) - 30;
  const maxX = Math.max(px + HOOP_R, bagTip.x) + 30;
  const minY = py - 20;
  const maxY = Math.max(py + HOOP_R, bagTip.y) + 30;
  const span = maxY - minY;
  for (let x = Math.floor(minX / step) * step; x < maxX; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, minY);
    ctx.lineTo(x + span, maxY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, minY);
    ctx.lineTo(x - span, maxY);
    ctx.stroke();
  }
  ctx.restore();
  bagPath();
  ctx.strokeStyle = 'rgba(110,90,50,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Handle: angles are clamped so the bamboo never leaves the frame.
  const tilt = Math.max(-0.22, Math.min(0.22, -net.vx * 0.00022));
  const maxA = Math.asin(Math.max(0.05, Math.min(0.93, (H - 26 - py) / HANDLE_LEN)));
  const dirA = Math.min(0.92 + tilt, maxA);
  const flip = px > W - 330 ? -1 : 1;
  const dx = flip * Math.cos(dirA);
  const dy = Math.sin(dirA);
  const hx0 = px + dx * HOOP_R * 0.85;
  const hy0 = py + dy * HOOP_R * 0.85;
  const hx1 = px + dx * (HOOP_R + HANDLE_LEN);
  const hy1 = py + dy * (HOOP_R + HANDLE_LEN);
  ctx.strokeStyle = '#c9a35f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(hx0, hy0);
  ctx.lineTo(hx1, hy1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,100,40,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(hx0 + dy * 2.4, hy0 - dx * 2.4);
  ctx.lineTo(hx1 + dy * 2.4, hy1 - dx * 2.4);
  ctx.stroke();
  const gx = px + dx * (HOOP_R + 230);
  const gy = py + dy * (HOOP_R + 230);
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 10.5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(hx1, hy1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,42,20,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= 5; i++) {
    const wx = gx + dx * (i * 14);
    const wy = gy + dy * (i * 14);
    ctx.beginPath();
    ctx.moveTo(wx - dy * 6, wy + dx * 6);
    ctx.lineTo(wx + dy * 6, wy - dx * 6);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(px, py, HOOP_R, 0, TAU);
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#82868e';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, HOOP_R - 3.5, -2.4, -0.6);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.stroke();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H - DRAWER_H);
  sky.addColorStop(0, '#f8f2e2');
  sky.addColorStop(1, '#efe4c4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const sx = W * 0.72;
  const sy = H * 0.12;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 300);
  glow.addColorStop(0, 'rgba(255,246,210,0.85)');
  glow.addColorStop(1, 'rgba(255,246,210,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 300, sy - 300, 600, 600);
  ctx.beginPath();
  ctx.arc(sx, sy, 44, 0, TAU);
  ctx.fillStyle = 'rgba(252,240,196,0.95)';
  ctx.fill();
  const band = ctx.createLinearGradient(0, H - DRAWER_H - 170, 0, H - DRAWER_H + 10);
  band.addColorStop(0, 'rgba(154,168,107,0)');
  band.addColorStop(1, 'rgba(140,155,92,0.4)');
  ctx.fillStyle = band;
  ctx.fillRect(0, H - DRAWER_H - 170, W, 182);

  for (const b of butterflies) {
    if (b.state !== 'free') continue;
    const p = bpos(b, t);
    if (b.streak > 0) {
      const spd = Math.hypot(b.ivx, b.ivy);
      if (spd > 60) {
        ctx.strokeStyle = `rgba(90,74,44,${0.3 * b.streak})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - b.ivx * 0.045, p.y - b.ivy * 0.045);
        ctx.lineTo(p.x - b.ivx * 0.02, p.y - b.ivy * 0.02);
        ctx.stroke();
      }
    }
    drawButterfly(b, p.x, p.y, t, false);
  }
  drawGrass(t);
  drawDrawer();
  drawPinned();
  for (const b of butterflies) {
    if (b.state !== 'dropping') continue;
    const p = bpos(b, t);
    drawButterfly(b, p.x, p.y, t, false);
  }
  drawNet(t);
}

window.addEventListener('resize', layout);
window.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY };
});

layout();
draw(performance.now() / 1000);
let last = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
  last = now;
  update(dt, t);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
