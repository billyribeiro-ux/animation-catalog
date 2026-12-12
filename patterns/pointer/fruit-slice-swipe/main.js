/**
 * Fruit slice swipe. Melons, cantaloupes and dragonfruit lob across a washi-paper
 * counter on their own arcs. A fast pointer swipe becomes a blade: any fruit caught on
 * the swipe parts clean in two, the halves tumble apart under gravity, and juice
 * droplets splash and leave permanent stains on the sheet.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 980;      // px/s² for lobs, halves and juice
const LOB_PERIOD = 0.85;  // seconds between lobs
const FLIGHT_MIN = 1.5;   // shortest flight across the frame
const FLIGHT_MAX = 2.1;   // longest flight
const SWIPE_SPEED = 430;  // px/s before the pointer trail shows a blade
const CUT_SPEED = 540;    // px/s before the blade parts fruit
const TRAIL_LIFE = 1.15;  // seconds the blade flash stays visible
const CUT_KICK = 170;     // px/s the two halves separate
const MAX_WHOLE = 5;      // whole fruit in the air at once
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

let W = 2;
let H = 2;
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const TYPES = {
  melon: { R: 60, juice: '#e8455e', stain: 'rgba(214,52,84,0.5)' },
  cantaloupe: { R: 52, juice: '#f2a24b', stain: 'rgba(224,140,60,0.5)' },
  dragonfruit: { R: 56, juice: '#e23a8c', stain: 'rgba(226,58,140,0.45)' },
};

let items = [];
let drops = [];
let trail = [];
let paper = null;
let stainCanvas = null;
let stainCtx = null;
const FRUITS = {};
let lobTimer = 0.5;
let lobCount = 0;

function makeSprite(size, draw) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  draw(g);
  return c;
}

function cutLine(g, R) {
  g.fillStyle = 'rgba(110,48,36,0.28)';
  g.fillRect(-1.5, -R, 3, 2 * R);
}

function buildSprites() {
  for (const name of Object.keys(TYPES)) {
    const t = TYPES[name];
    const S = Math.ceil(t.R * 3);
    const R = t.R;
    let whole;
    let face;
    if (name === 'melon') {
      whole = makeSprite(S, (g) => {
        g.beginPath();
        g.ellipse(0, 0, R, R * 0.84, 0, 0, TAU);
        const grad = g.createLinearGradient(0, -R, 0, R);
        grad.addColorStop(0, '#4cb26b');
        grad.addColorStop(1, '#1e7d3a');
        g.fillStyle = grad;
        g.fill();
        g.save();
        g.clip();
        g.strokeStyle = 'rgba(18,84,46,0.85)';
        g.lineWidth = 9;
        for (let i = 0; i < 6; i++) {
          const x = -R + ((i + 0.5) * (2 * R)) / 6;
          g.beginPath();
          g.moveTo(x + 6, -R);
          g.quadraticCurveTo(x - 7, 0, x + 6, R);
          g.stroke();
        }
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.beginPath();
        g.ellipse(-R * 0.35, -R * 0.4, R * 0.4, R * 0.2, -0.5, 0, TAU);
        g.fill();
        g.restore();
        g.strokeStyle = '#6b4a2a';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(0, -R * 0.84);
        g.quadraticCurveTo(6, -R * 0.84 - 12, 14, -R * 0.84 - 8);
        g.stroke();
      });
      face = makeSprite(S, (g) => {
        g.beginPath();
        g.arc(0, 0, R, 0, TAU);
        g.fillStyle = '#1e7d3a';
        g.fill();
        g.beginPath();
        g.arc(0, 0, R * 0.9, 0, TAU);
        g.fillStyle = '#f4efdd';
        g.fill();
        const rg = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.82);
        rg.addColorStop(0, '#ff8a93');
        rg.addColorStop(1, '#f2556a');
        g.beginPath();
        g.arc(0, 0, R * 0.82, 0, TAU);
        g.fillStyle = rg;
        g.fill();
        for (let i = 0; i < 9; i++) {
          const ang = rnd() * TAU;
          const rad = R * (0.15 + rnd() * 0.45);
          g.save();
          g.translate(Math.cos(ang) * rad, Math.sin(ang) * rad);
          g.rotate(ang + Math.PI / 2);
          g.fillStyle = '#26201a';
          g.beginPath();
          g.ellipse(0, 0, 2.6, 4.6, 0, 0, TAU);
          g.fill();
          g.restore();
        }
        g.fillStyle = 'rgba(255,255,255,0.4)';
        g.beginPath();
        g.arc(0, 0, R * 0.1, 0, TAU);
        g.fill();
        cutLine(g, R);
      });
    } else if (name === 'cantaloupe') {
      whole = makeSprite(S, (g) => {
        g.beginPath();
        g.ellipse(0, 0, R, R * 0.86, 0, 0, TAU);
        const grad = g.createLinearGradient(0, -R, 0, R);
        grad.addColorStop(0, '#e2b071');
        grad.addColorStop(1, '#c9964f');
        g.fillStyle = grad;
        g.fill();
        g.save();
        g.clip();
        g.strokeStyle = 'rgba(246,232,200,0.5)';
        g.lineWidth = 1.1;
        for (let i = 0; i < 26; i++) {
          const x0 = (rnd() - 0.5) * 2 * R;
          const y0 = (rnd() - 0.5) * 1.7 * R;
          g.beginPath();
          g.moveTo(x0, y0);
          g.quadraticCurveTo(x0 + (rnd() - 0.5) * 60, y0 + (rnd() - 0.5) * 60, x0 + (rnd() - 0.5) * 90, y0 + (rnd() - 0.5) * 70);
          g.stroke();
        }
        g.fillStyle = 'rgba(120,90,40,0.12)';
        for (let i = 0; i < 40; i++) {
          g.beginPath();
          g.arc((rnd() - 0.5) * 2 * R, (rnd() - 0.5) * 1.7 * R, 1, 0, TAU);
          g.fill();
        }
        g.restore();
        g.strokeStyle = '#6b4a2a';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(0, -R * 0.86);
        g.lineTo(3, -R * 0.86 - 10);
        g.stroke();
      });
      face = makeSprite(S, (g) => {
        g.beginPath();
        g.arc(0, 0, R, 0, TAU);
        g.fillStyle = '#cfa057';
        g.fill();
        const rg = g.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 0.9);
        rg.addColorStop(0, '#f7b969');
        rg.addColorStop(1, '#ee9c3f');
        g.beginPath();
        g.arc(0, 0, R * 0.9, 0, TAU);
        g.fillStyle = rg;
        g.fill();
        g.beginPath();
        g.ellipse(0, 0, R * 0.42, R * 0.32, 0, 0, TAU);
        g.fillStyle = '#f6e8cd';
        g.fill();
        g.strokeStyle = 'rgba(150,110,60,0.45)';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = '#8a6435';
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * TAU + 0.3;
          g.beginPath();
          g.ellipse(Math.cos(ang) * R * 0.42, Math.sin(ang) * R * 0.32, 2.2, 3.6, ang, 0, TAU);
          g.fill();
        }
        cutLine(g, R);
      });
    } else {
      whole = makeSprite(S, (g) => {
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * TAU + 0.2;
          const sx = Math.cos(ang) * R * 0.88;
          const sy = Math.sin(ang) * R * 0.98;
          g.beginPath();
          g.moveTo(sx + Math.cos(ang + 0.28) * R * 0.16, sy + Math.sin(ang + 0.28) * R * 0.16);
          g.lineTo(sx + Math.cos(ang) * R * 0.36, sy + Math.sin(ang) * R * 0.4);
          g.lineTo(sx + Math.cos(ang - 0.28) * R * 0.16, sy + Math.sin(ang - 0.28) * R * 0.16);
          g.closePath();
          g.fillStyle = '#4aa86a';
          g.fill();
          g.strokeStyle = '#35804f';
          g.lineWidth = 1.5;
          g.stroke();
        }
        const rg = g.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
        rg.addColorStop(0, '#f0559f');
        rg.addColorStop(1, '#d92a80');
        g.beginPath();
        g.ellipse(0, 0, R * 0.9, R, 0, 0, TAU);
        g.fillStyle = rg;
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.1)';
        for (let i = 0; i < 30; i++) {
          g.beginPath();
          g.arc((rnd() - 0.5) * R * 1.6, (rnd() - 0.5) * R * 1.8, 1, 0, TAU);
          g.fill();
        }
      });
      face = makeSprite(S, (g) => {
        g.beginPath();
        g.arc(0, 0, R, 0, TAU);
        g.fillStyle = '#d92a80';
        g.fill();
        g.beginPath();
        g.arc(0, 0, R * 0.9, 0, TAU);
        g.fillStyle = '#fef9f0';
        g.fill();
        g.fillStyle = '#241d18';
        for (let i = 0; i < 46; i++) {
          const ang = rnd() * TAU;
          const rad = R * 0.72 * Math.sqrt(rnd());
          g.beginPath();
          g.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, 1.3, 0, TAU);
          g.fill();
        }
        g.fillStyle = 'rgba(240,85,159,0.1)';
        g.beginPath();
        g.arc(0, 0, R * 0.3, 0, TAU);
        g.fill();
        cutLine(g, R);
      });
    }
    const sideL = document.createElement('canvas');
    sideL.width = S;
    sideL.height = S;
    const gl = sideL.getContext('2d');
    gl.drawImage(face, 0, 0);
    gl.globalCompositeOperation = 'destination-in';
    gl.beginPath();
    gl.rect(0, 0, S / 2, S);
    gl.fill();
    const sideR = document.createElement('canvas');
    sideR.width = S;
    sideR.height = S;
    const gr = sideR.getContext('2d');
    gr.drawImage(face, 0, 0);
    gr.globalCompositeOperation = 'destination-in';
    gr.beginPath();
    gr.rect(S / 2, 0, S / 2, S);
    gr.fill();
    FRUITS[name] = { whole, sideL, sideR, size: S, R: t.R, juice: t.juice, stain: t.stain };
  }
}

function buildPaper() {
  seed = 7;
  paper = document.createElement('canvas');
  paper.width = Math.round(W * DPR);
  paper.height = Math.round(H * DPR);
  const g = paper.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#f2e9d6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(110,80,45,0.02)';
  for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 1);
  g.strokeStyle = 'rgba(150,120,80,0.07)';
  g.lineWidth = 1;
  for (let i = 0; i < 480; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const a = rnd() * TAU;
    const l = 5 + rnd() * 12;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.fillStyle = 'rgba(120,90,50,0.09)';
  for (let i = 0; i < 90; i++) {
    g.beginPath();
    g.arc(rnd() * W, rnd() * H, 0.8 + rnd() * 1.2, 0, TAU);
    g.fill();
  }
  const edge = 26;
  const edges = [
    [0, 0, 0, edge, 0, 0, W, edge],
    [0, H, 0, H - edge, 0, H - edge, W, edge],
    [0, 0, edge, 0, 0, 0, edge, H],
    [W, 0, W - edge, 0, W - edge, 0, edge, H],
  ];
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of edges) {
    const eg = g.createLinearGradient(x0, y0, x1, y1);
    eg.addColorStop(0, 'rgba(120,90,50,0.14)');
    eg.addColorStop(1, 'rgba(120,90,50,0)');
    g.fillStyle = eg;
    g.fillRect(rx, ry, rw, rh);
  }
  stainCanvas = document.createElement('canvas');
  stainCanvas.width = W;
  stainCanvas.height = H;
  stainCtx = stainCanvas.getContext('2d');
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildPaper();
}

function init() {
  buildSprites();
  layout();
  // Three fruit already in flight so the frame is never an empty counter.
  items.push({ kind: 'whole', type: 'melon', x: W * 0.52, y: H * 0.42, vx: 140, vy: -420, rot: 0.4, vrot: 0.5, R: 60, dead: false });
  items.push({ kind: 'whole', type: 'dragonfruit', x: W * 0.72, y: H * 0.35, vx: -220, vy: -80, rot: 2.2, vrot: -0.4, R: 56, dead: false });
  items.push({ kind: 'whole', type: 'cantaloupe', x: W * 0.38, y: H + 60, vx: 60, vy: -900, rot: 1.2, vrot: 0.6, R: 52, dead: false });
}

new ResizeObserver(layout).observe(stage);
init();

window.addEventListener('pointermove', (e) => {
  const now = performance.now() / 1000;
  const last = trail[trail.length - 1];
  const dt = last ? Math.max(0.008, now - last.t) : 0.016;
  const d = last ? Math.hypot(e.clientX - last.x, e.clientY - last.y) : 0;
  trail.push({ x: e.clientX, y: e.clientY, t: now, speed: d / dt });
  if (trail.length > 60) trail.shift();
});

function spawnLob() {
  lobCount++;
  const names = Object.keys(TYPES);
  const type = names[Math.floor(Math.random() * names.length)];
  let x0, y0, x1, y1, T;
  const roll = lobCount % 3;
  if (roll === 0) {
    // Tossed up from below the counter: it hangs in the middle of the frame.
    x0 = W * (0.15 + Math.random() * 0.7);
    y0 = H + 60;
    x1 = clamp(x0 + (Math.random() - 0.5) * W * 0.5, W * 0.1, W * 0.9);
    y1 = y0;
    T = 1.9 + Math.random() * 0.3;
  } else if (roll === 1) {
    // Aimed through the lower-left band a swipe tends to cross.
    x0 = W + 80;
    y0 = H * (0.6 + Math.random() * 0.15);
    x1 = W * (0.02 + Math.random() * 0.2);
    y1 = H * (0.66 + Math.random() * 0.2);
    T = FLIGHT_MIN + Math.random() * (FLIGHT_MAX - FLIGHT_MIN);
  } else {
    const fromLeft = Math.random() > 0.5;
    x0 = fromLeft ? -80 : W + 80;
    x1 = fromLeft ? W * (0.3 + Math.random() * 0.65) : W * (0.05 + Math.random() * 0.65);
    y0 = H * (0.62 + Math.random() * 0.22);
    y1 = H * (0.62 + Math.random() * 0.22);
    T = FLIGHT_MIN + Math.random() * (FLIGHT_MAX - FLIGHT_MIN);
  }
  items.push({
    kind: 'whole',
    type,
    x: x0,
    y: y0,
    vx: (x1 - x0) / T,
    vy: (y1 - y0 - 0.5 * GRAVITY * T * T) / T,
    rot: Math.random() * TAU,
    vrot: (Math.random() - 0.5) * 1.6,
    R: TYPES[type].R,
    dead: false,
  });
}

function distToSeg(px, py, a, b) {
  const bx = b.x - a.x;
  const by = b.y - a.y;
  const l2 = bx * bx + by * by + 1;
  let t = ((px - a.x) * bx + (py - a.y) * by) / l2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (a.x + bx * t), py - (a.y + by * t));
}

function stampStain(x, y, stain, r) {
  const g = stainCtx;
  x = clamp(x, 8, W - 8);
  y = clamp(y, 8, H - 8);
  g.fillStyle = stain;
  g.globalAlpha = 0.75;
  g.beginPath();
  g.ellipse(x, y, r * 2.1, r * 1.4, Math.random() * 3, 0, TAU);
  g.fill();
  g.globalAlpha = 0.5;
  for (let i = 0; i < 2; i++) {
    g.beginPath();
    g.arc(x + (Math.random() - 0.5) * r * 6, y + (Math.random() - 0.5) * r * 5, r * (0.4 + Math.random() * 0.5), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

function cutFruit(it, angle) {
  it.dead = true;
  const def = FRUITS[it.type];
  const px = -Math.sin(angle);
  const py = Math.cos(angle);
  const kick = CUT_KICK * (0.8 + Math.random() * 0.5);
  const rot = angle - Math.PI / 2;
  items.push({
    kind: 'half', type: it.type, side: 'L',
    x: it.x - px * 10, y: it.y - py * 10,
    vx: it.vx * 0.55 - px * kick, vy: it.vy * 0.55 - py * kick - 130,
    rot, vrot: -(2.2 + Math.random() * 2.4), R: it.R, dead: false,
  });
  items.push({
    kind: 'half', type: it.type, side: 'R',
    x: it.x + px * 10, y: it.y + py * 10,
    vx: it.vx * 0.55 + px * kick, vy: it.vy * 0.55 + py * kick - 130,
    rot, vrot: 2.2 + Math.random() * 2.4, R: it.R, dead: false,
  });
  // Two streak stains right on the cut, then the droplet burst.
  stampStain(it.x + px * 26, it.y + py * 26, def.stain, 4);
  stampStain(it.x - px * 30, it.y - py * 30, def.stain, 3.4);
  const n = 12 + Math.floor(Math.random() * 5);
  for (let i = 0; i < n; i++) {
    const along = (Math.random() - 0.5) * 60;
    drops.push({
      x: it.x + px * along * 0.4,
      y: it.y + py * along * 0.4,
      vx: px * (Math.random() - 0.5) * 2 * 260 + (Math.random() - 0.5) * 160,
      vy: -Math.random() * 300 - 60,
      r: 2.5 + Math.random() * 4,
      age: 0,
      life: 0.55 + Math.random() * 0.5,
      stain: def.stain,
      juice: def.juice,
    });
  }
}

function update(dt, nowS) {
  lobTimer -= dt;
  if (lobTimer <= 0) {
    lobTimer = LOB_PERIOD * (0.8 + Math.random() * 0.5);
    if (items.filter((i) => i.kind === 'whole').length < MAX_WHOLE) spawnLob();
  }

  while (trail.length > 1 && nowS - trail[1].t > TRAIL_LIFE) trail.shift();

  for (const it of items) {
    it.vy += GRAVITY * dt;
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.rot += it.vrot * dt;
    if (it.x < -200 || it.x > W + 200 || it.y > H + 200) it.dead = true;
  }
  // The blade: any fast-enough trail segment parts the fruit it crosses.
  for (const it of items) {
    if (it.kind !== 'whole' || it.dead) continue;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      if (b.speed < CUT_SPEED) continue;
      if (nowS - b.t > TRAIL_LIFE) continue;
      if (distToSeg(it.x, it.y, a, b) < it.R * 0.9) {
        cutFruit(it, Math.atan2(b.y - a.y, b.x - a.x));
        break;
      }
    }
  }
  items = items.filter((i) => !i.dead);

  for (const d of drops) {
    d.age += dt;
    d.vy += GRAVITY * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.age >= d.life || d.y > H + 10 || d.x < -10 || d.x > W + 10) {
      stampStain(d.x, Math.min(d.y, H - 10), d.stain, d.r);
      d.dead = true;
    }
  }
  drops = drops.filter((d) => !d.dead);
}

function render(nowS) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(paper, 0, 0, W, H);
  ctx.drawImage(stainCanvas, 0, 0, W, H);

  for (const it of items) {
    const def = FRUITS[it.type];
    const spr = it.kind === 'whole' ? def.whole : it.side === 'L' ? def.sideL : def.sideR;
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.rot);
    ctx.drawImage(spr, -def.size / 2, -def.size / 2);
    ctx.restore();
  }

  for (const d of drops) {
    ctx.globalAlpha = Math.max(0, 1 - d.age / d.life);
    ctx.fillStyle = d.juice;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The blade flash along the recent fast pointer path.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const age = nowS - b.t;
    if (age > TRAIL_LIFE || b.speed < SWIPE_SPEED) continue;
    const k = (1 - age / TRAIL_LIFE) * Math.min(1, (b.speed - SWIPE_SPEED) / 500 + 0.35);
    const passes = [
      ['rgba(214,236,255,0.22)', 18],
      ['rgba(236,247,255,0.55)', 7],
      ['rgba(255,255,255,1)', 3.2],
    ];
    for (const [color, lw] of passes) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = k;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000));
  last = now;
  update(dt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
