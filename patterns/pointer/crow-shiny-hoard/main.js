const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const statusText = document.getElementById('statusText');
const statusDot = document.getElementById('dot');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR_CAP = 1.5;

const PATROL_SPEED = 290;
const PICKUP_RADIUS = 64;
const DEPOSIT_HOLD_SEC = 0.85;

let W = 1280;
let H = 720;
let dpr = 1;
let bgCanvas = document.createElement('canvas');

// Deterministic PRNG for stone layout and starter hoard positions
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS = ['goldCoin', 'silverCoin', 'ring', 'capRed', 'capGold', 'capBlue', 'key'];
const KIND_LABEL = {
  goldCoin: 'gold coin',
  silverCoin: 'silver coin',
  ring: 'ring',
  capRed: 'bottle cap',
  capGold: 'bottle cap',
  capBlue: 'bottle cap',
  key: 'brass key',
};

function hoardAnchor() {
  return { x: W * 0.81, y: H * 0.78 };
}

// State
let time = 0;
let lastTs = 0;
let pointer = { x: 0.48, y: 0.36, active: false };
let moveStep = 0; // 0 = initial flight, 1 = deposit beat, 2 = grown hoard bank, 3 = free patrol
let moveTimer = 0;
let firstHoverAt = -1;
let firstHoverPos = { x: 0.5, y: 0.5 };
let secondHoverAt = -1;

const crow = {
  x: 0.48,
  y: 0.36,
  vx: 140,
  vy: 42,
  facing: 1,
  bank: 0.12,
  flapPhase: 0.3,
  wingLift: 0.35,
  beakOpen: 0,
  tailSpread: 0.25,
  talonsOut: 0,
  carrying: { kind: 'ring', rot: -0.25 },
  state: 'carry', // 'patrol' | 'carry' | 'deposit' | 'grownBank'
  depositTimer: 0,
  fallingLoot: null,
};

let groundTrinkets = [];
let hoardItems = [];
let sparkles = [];
let feathers = [];
let ripples = [];

function createInitialGround() {
  const layout = [
    [0.14, 0.56, 'goldCoin', 0.2],
    [0.21, 0.73, 'capBlue', -0.4],
    [0.28, 0.46, 'silverCoin', 0.5],
    [0.32, 0.65, 'capRed', 0.15],
    [0.39, 0.78, 'key', -0.55],
    [0.44, 0.55, 'goldCoin', 0.1],
    [0.52, 0.68, 'ring', 0.35],
    [0.56, 0.45, 'capGold', -0.3],
    [0.62, 0.62, 'silverCoin', 0.8],
    [0.22, 0.86, 'goldCoin', -0.15],
    [0.49, 0.84, 'capRed', 0.6],
    [0.65, 0.31, 'goldCoin', 0.25],
    [0.74, 0.28, 'silverCoin', -0.2],
    [0.86, 0.34, 'capGold', 0.4],
  ];
  groundTrinkets = layout.map(([nx, ny, kind, rot]) => ({
    nx,
    ny,
    kind,
    rot,
    shimmer: Math.random() * Math.PI * 2,
  }));
}

function makeHoardItem(idx, totalHint = 28) {
  const rng = mulberry32(9001 + idx * 733);
  const tier = Math.min(1, idx / totalHint);
  // Stack outward and upward in a convincing heaped mound inside the nest rim
  const angle = (rng() - 0.5) * Math.PI * 1.45;
  const spread = Math.sqrt(rng()) * (0.28 + tier * 0.88);
  const dx = Math.cos(angle) * spread * 128;
  const dy = -Math.abs(Math.sin(angle)) * spread * 46 + (rng() - 0.5) * 18 - tier * Math.max(0, 1 - Math.abs(dx) / 115) * 34;
  const kinds = ['goldCoin', 'silverCoin', 'capRed', 'goldCoin', 'ring', 'capGold', 'silverCoin', 'capBlue', 'key', 'goldCoin'];
  return {
    dx,
    dy: Math.min(34, dy),
    kind: kinds[idx % kinds.length],
    rot: (rng() - 0.5) * 1.8,
    scale: 0.92 + rng() * 0.24,
    phase: rng() * Math.PI * 2,
  };
}

function resetScene() {
  createInitialGround();
  hoardItems = [];
  for (let i = 0; i < 5; i++) hoardItems.push(makeHoardItem(i, 26));
  crow.x = 0.47;
  crow.y = 0.35;
  crow.vx = 180;
  crow.vy = 48;
  crow.facing = 1;
  crow.bank = 0.14;
  crow.flapPhase = 0.55;
  crow.wingLift = 0.65;
  crow.beakOpen = 0;
  crow.tailSpread = 0.25;
  crow.talonsOut = 0;
  crow.carrying = { kind: 'ring', rot: -0.18 };
  crow.state = 'carry';
  crow.fallingLoot = null;
  sparkles = [];
  feathers = [];
  ripples = [];
  moveStep = 0;
  moveTimer = 0;
  updateHud('Carrying ring');
}

function updateHud(label) {
  const count = String(hoardItems.length).padStart(2, '0');
  statusText.textContent = `Hoard ${count} · ${label}`;
  statusDot.style.background = crow.state === 'deposit' ? '#ffd977' : crow.carrying?.kind === 'capRed' ? '#eb5a4f' : '#f0b94b';
}

function spawnSparkles(x, y, count = 8, color = '#ffe59c', speed = 90) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.35 + Math.random() * 0.85);
    sparkles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 28,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.55,
      size: 2.5 + Math.random() * 4.5,
      color,
    });
  }
}

function spawnFeathers(x, y, count = 3) {
  for (let i = 0; i < count; i++) {
    feathers.push({
      x: x + (Math.random() - 0.5) * 32,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 55,
      vy: 18 + Math.random() * 34,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 3.5,
      life: 0,
      maxLife: 1.4 + Math.random() * 0.9,
      size: 9 + Math.random() * 8,
    });
  }
}

function drawBackground() {
  bgCanvas.width = Math.max(1, Math.round(W * dpr));
  bgCanvas.height = Math.max(1, Math.round(H * dpr));
  const b = bgCanvas.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Damp slate courtyard base
  const base = b.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#18212e');
  base.addColorStop(0.45, '#222d3c');
  base.addColorStop(1, '#151a22');
  b.fillStyle = base;
  b.fillRect(0, 0, W, H);

  // Cool skylight diagonal wash so the oil-black crow pops clearly against the stones
  const sky = b.createRadialGradient(W * 0.34, H * 0.28, 12, W * 0.38, H * 0.34, W * 0.62);
  sky.addColorStop(0, 'rgba(116, 150, 188, 0.26)');
  sky.addColorStop(0.55, 'rgba(66, 90, 122, 0.12)');
  sky.addColorStop(1, 'rgba(20, 27, 38, 0)');
  b.fillStyle = sky;
  b.fillRect(0, 0, W, H);

  // Flagstone grid with slight perspective variance
  const rng = mulberry32(421);
  const rows = 9;
  const rowH = H / rows;
  b.lineWidth = 1.4;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const cols = 7 + (r % 2);
    let x = r % 2 ? -rowH * 0.55 : 0;
    while (x < W + 40) {
      const cw = (W / cols) * (0.82 + rng() * 0.36);
      const tone = Math.floor(rng() * 14);
      const alpha = 0.1 + rng() * 0.12;
      b.fillStyle = `rgba(${42 + tone}, ${54 + tone}, ${70 + tone}, ${alpha})`;
      b.fillRect(x + 2, y0 + 2, cw - 4, rowH - 4);
      // subtle top wet bevel
      b.fillStyle = `rgba(170, 200, 232, ${0.035 + rng() * 0.04})`;
      b.fillRect(x + 3, y0 + 3, cw - 6, 3);
      // mortar groove
      b.strokeStyle = 'rgba(7, 10, 15, 0.45)';
      b.strokeRect(x + 1, y0 + 1, cw - 2, rowH - 2);
      x += cw;
    }
  }

  // Wet puddle reflections catching moonlight
  const puddles = [
    [W * 0.28, H * 0.52, W * 0.13, H * 0.06],
    [W * 0.56, H * 0.42, W * 0.11, H * 0.045],
    [W * 0.42, H * 0.78, W * 0.15, H * 0.055],
  ];
  for (const [px, py, rx, ry] of puddles) {
    const pg = b.createRadialGradient(px, py, 2, px, py, rx);
    pg.addColorStop(0, 'rgba(138, 174, 212, 0.18)');
    pg.addColorStop(0.65, 'rgba(92, 128, 168, 0.09)');
    pg.addColorStop(1, 'rgba(20, 28, 38, 0)');
    b.save();
    b.translate(px, py);
    b.scale(1, ry / rx);
    b.fillStyle = pg;
    b.beginPath();
    b.arc(0, 0, rx, 0, Math.PI * 2);
    b.fill();
    b.restore();
  }

  // Architectural courtyard corner curb framing the hoard nook
  const hx = W * 0.81;
  const hy = H * 0.78;
  const warm = b.createRadialGradient(hx, hy - 18, 18, hx, hy, W * 0.31);
  warm.addColorStop(0, 'rgba(244, 182, 74, 0.32)');
  warm.addColorStop(0.42, 'rgba(182, 118, 42, 0.14)');
  warm.addColorStop(1, 'rgba(20, 16, 12, 0)');
  b.fillStyle = warm;
  b.fillRect(0, 0, W, H);

  // Subtle corner wall cornice lines behind hoard
  b.strokeStyle = 'rgba(218, 198, 152, 0.14)';
  b.lineWidth = 1.5;
  b.beginPath();
  b.moveTo(W * 0.65, H);
  b.quadraticCurveTo(W * 0.74, H * 0.62, W, H * 0.54);
  b.stroke();

  // Woven stone/twig nest bowl base in the lower-right corner
  b.save();
  b.translate(hx, hy + 18);
  b.fillStyle = 'rgba(9, 10, 14, 0.62)';
  b.beginPath();
  b.ellipse(0, 10, 142, 52, 0, 0, Math.PI * 2);
  b.fill();

  // Dark twigs rim
  const twigRng = mulberry32(888);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const rad = 114 + twigRng() * 20;
    const tx = Math.cos(a) * rad;
    const ty = Math.sin(a) * 38;
    b.save();
    b.translate(tx, ty);
    b.rotate(a + Math.PI * 0.5 + (twigRng() - 0.5) * 0.32);
    b.strokeStyle = i % 2 ? '#3d332c' : '#26201c';
    b.lineWidth = 3 + twigRng() * 2.5;
    b.lineCap = 'round';
    b.beginPath();
    b.moveTo(-24, 0);
    b.lineTo(24, (twigRng() - 0.5) * 5);
    b.stroke();
    b.restore();
  }
  // Soft inner shadow depression
  const bowl = b.createRadialGradient(0, 0, 10, 0, 0, 118);
  bowl.addColorStop(0, 'rgba(18, 16, 14, 0.85)');
  bowl.addColorStop(1, 'rgba(32, 26, 22, 0.1)');
  b.fillStyle = bowl;
  b.beginPath();
  b.ellipse(0, 2, 118, 42, 0, 0, Math.PI * 2);
  b.fill();
  b.restore();

  // Subtle vignette
  const vig = b.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6, 9, 14, 0.48)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
}

function drawTrinket(c, kind, x, y, rot, scale = 1, shimmer = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(scale, scale);

  // Soft contact shadow
  c.fillStyle = 'rgba(0, 0, 0, 0.36)';
  c.beginPath();
  c.ellipse(1, 5, 11, 5, 0, 0, Math.PI * 2);
  c.fill();

  if (kind === 'goldCoin' || kind === 'silverCoin') {
    const isGold = kind === 'goldCoin';
    c.fillStyle = isGold ? '#9c6b17' : '#657384';
    c.beginPath();
    c.ellipse(0, 2.2, 11, 7.2, 0, 0, Math.PI * 2);
    c.fill();

    const g = c.createLinearGradient(-10, -7, 10, 7);
    if (isGold) {
      g.addColorStop(0, '#fff2b2');
      g.addColorStop(0.45, '#e8b138');
      g.addColorStop(1, '#a9741a');
    } else {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.48, '#c6d2e0');
      g.addColorStop(1, '#6f7e90');
    }
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, 11, 7.2, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = isGold ? 'rgba(255,244,196,0.75)' : 'rgba(255,255,255,0.75)';
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(0, 0, 7.5, 4.7, 0, 0, Math.PI * 2);
    c.stroke();
  } else if (kind === 'ring') {
    // Gold band
    c.strokeStyle = '#996414';
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(0, 3, 10.5, 7, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#f8d269';
    c.lineWidth = 3.2;
    c.beginPath();
    c.ellipse(0, 1.5, 10.5, 7, 0, 0, Math.PI * 2);
    c.stroke();
    // Diamond crown
    c.save();
    c.translate(0, -6);
    c.fillStyle = '#d8f6ff';
    c.beginPath();
    c.moveTo(0, -7.5);
    c.lineTo(7, -1);
    c.lineTo(4.2, 4.2);
    c.lineTo(-4.2, 4.2);
    c.lineTo(-7, -1);
    c.closePath();
    c.fill();
    c.strokeStyle = '#6ec8ea';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(3, -1);
    c.lineTo(0, 1.5);
    c.lineTo(-3, -1);
    c.closePath();
    c.fill();
    c.restore();
  } else if (kind === 'capRed' || kind === 'capGold' || kind === 'capBlue') {
    const palette =
      kind === 'capRed'
        ? ['#a42420', '#e14238', '#ff9f94']
        : kind === 'capGold'
          ? ['#8d6418', '#e2b23d', '#fff0a8']
          : ['#1c4d84', '#317fd0', '#a9d8ff'];
    // Scalloped crimped edge
    c.fillStyle = palette[0];
    c.beginPath();
    const teeth = 14;
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? 12.2 : 9.8;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.72 + 1.5;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();

    // Enamel dome
    const cg = c.createRadialGradient(-3, -3, 1, 0, 0, 10);
    cg.addColorStop(0, palette[2]);
    cg.addColorStop(0.55, palette[1]);
    cg.addColorStop(1, palette[0]);
    c.fillStyle = cg;
    c.beginPath();
    c.ellipse(0, 0, 9.2, 6.4, 0, 0, Math.PI * 2);
    c.fill();

    // Highlight stripe
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath();
    c.ellipse(-2.5, -2.2, 3.8, 1.5, -0.3, 0, Math.PI * 2);
    c.fill();
  } else if (kind === 'key') {
    c.strokeStyle = '#6c4912';
    c.lineWidth = 4.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-10, 0);
    c.lineTo(14, 0);
    c.moveTo(9, 0);
    c.lineTo(9, 5.5);
    c.moveTo(13, 0);
    c.lineTo(13, 4);
    c.stroke();
    c.strokeStyle = '#e7bd58';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-10, 0);
    c.lineTo(14, 0);
    c.moveTo(9, 0);
    c.lineTo(9, 5.5);
    c.moveTo(13, 0);
    c.lineTo(13, 4);
    c.stroke();
    // Bow ring
    c.fillStyle = '#e7bd58';
    c.beginPath();
    c.arc(-13, 0, 6.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1b222c';
    c.beginPath();
    c.arc(-13, 0, 3, 0, Math.PI * 2);
    c.fill();
  }

  // Glint star
  const glint = Math.pow(Math.max(0, Math.sin(shimmer)), 8);
  if (glint > 0.12) {
    const r = 4 + glint * 9;
    c.save();
    c.translate(-2, -3);
    c.fillStyle = `rgba(255, 250, 224, ${0.4 + glint * 0.6})`;
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(r * 0.22, -r * 0.22);
    c.lineTo(r, 0);
    c.lineTo(r * 0.22, r * 0.22);
    c.lineTo(0, r);
    c.lineTo(-r * 0.22, r * 0.22);
    c.lineTo(-r, 0);
    c.lineTo(-r * 0.22, -r * 0.22);
    c.closePath();
    c.fill();
    c.restore();
  }

  c.restore();
}

function drawWing(c, side, lift, sheenShift, flare = 0) {
  c.save();
  // side: -1 back wing, +1 front wing
  // Wing root sits cleanly on the crow's upper back/shoulder so wings soar UPWARD & OUTWARD
  const shoulderX = side === 1 ? -4 : 10;
  const shoulderY = side === 1 ? -14 : -18;
  c.translate(shoulderX, shoulderY);

  // lift in [-0.3 .. +1.0]: positive raises wing sharply upward, negative brings it level
  const sweep = side === 1 ? -0.18 - lift * 0.62 - flare * 0.34 : -0.46 - lift * 0.56 - flare * 0.28;
  const wingScaleY = side === 1 ? 0.92 + Math.abs(lift) * 0.2 : 0.8 + Math.abs(lift) * 0.16;
  c.rotate(sweep);
  c.scale(1, wingScaleY);

  // Oil-black iridescent wing gradient (rich obsidian with peacock-teal and violet sheen)
  const wg = c.createLinearGradient(0, -10, -120, -95);
  if (side === 1) {
    wg.addColorStop(0, '#070a10');
    wg.addColorStop(Math.max(0.2, Math.min(0.58, 0.34 + sheenShift * 0.1)), '#1b5870');
    wg.addColorStop(Math.max(0.4, Math.min(0.8, 0.58 + sheenShift * 0.1)), '#43307a');
    wg.addColorStop(1, '#080b12');
  } else {
    wg.addColorStop(0, '#06080d');
    wg.addColorStop(0.45, '#133a4e');
    wg.addColorStop(0.76, '#28204c');
    wg.addColorStop(1, '#07090e');
  }

  // Sweeping upper-edge airfoil silhouette rising cleanly above the back
  c.fillStyle = wg;
  c.beginPath();
  c.moveTo(18, 6);
  c.quadraticCurveTo(-18, -56, -112, -96);
  c.quadraticCurveTo(-124, -78, -96, -48);
  c.quadraticCurveTo(-76, -16, -34, 8);
  c.closePath();
  c.fill();

  // Articulated primary flight feathers fanning cleanly outward & upward
  const featherCount = 6;
  for (let i = 0; i < featherCount; i++) {
    const t = i / (featherCount - 1);
    const fx = -70 - t * 44;
    const fy = -68 + t * 28;
    const ang = -0.35 + t * 0.52 - flare * 0.14;
    c.save();
    c.translate(fx * 0.78, fy * 0.78);
    c.rotate(ang);
    const fg = c.createLinearGradient(0, 0, -48, -10);
    fg.addColorStop(0, side === 1 ? '#18425c' : '#10293d');
    fg.addColorStop(0.55, i % 2 === 0 ? '#0b0f17' : '#2d2457');
    fg.addColorStop(1, '#05070b');
    c.fillStyle = fg;
    c.beginPath();
    c.moveTo(8, -5);
    c.quadraticCurveTo(-24, -14, -56, -6);
    c.quadraticCurveTo(-24, 6, 8, 6);
    c.closePath();
    c.fill();

    c.strokeStyle = side === 1 ? `rgba(128, 214, 232, ${0.28 + (1 - t) * 0.28})` : 'rgba(84, 152, 190, 0.16)';
    c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(2, -2);
    c.quadraticCurveTo(-24, -8, -48, -5);
    c.stroke();
    c.restore();
  }

  // Glossy oil-sheen covert highlight arcs
  if (side === 1) {
    c.strokeStyle = 'rgba(136, 228, 238, 0.42)';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(4, -10);
    c.quadraticCurveTo(-28, -42, -74, -54);
    c.stroke();
    c.strokeStyle = 'rgba(176, 134, 244, 0.32)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-8, -2);
    c.quadraticCurveTo(-36, -28, -78, -36);
    c.stroke();
  }

  c.restore();
}

function drawCrow(c) {
  const px = crow.x * W;
  const py = crow.y * H;
  const scale = Math.min(1.12, Math.max(0.76, W / 1180));
  const sheenShift = Math.sin(time * 2.2);
  const flare = crow.state === 'deposit' ? 1 : 0;

  // Soft cast ground shadow under the flying crow
  const groundOffset = crow.state === 'deposit' ? 88 : 112;
  c.save();
  c.translate(px + 10, Math.min(H - 28, py + groundOffset));
  c.scale(1.15 - flare * 0.12, 0.32);
  const sh = c.createRadialGradient(0, 0, 10, 0, 0, 74 * scale);
  sh.addColorStop(0, 'rgba(5, 7, 12, 0.42)');
  sh.addColorStop(1, 'rgba(5, 7, 12, 0)');
  c.fillStyle = sh;
  c.beginPath();
  c.arc(0, 0, 74 * scale, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.save();
  c.translate(px, py);
  c.scale(crow.facing * scale, scale);
  c.rotate(crow.bank);

  // Far wing behind body
  drawWing(c, -1, crow.wingLift * 0.92, -sheenShift, flare);

  // Fanned tail feathers
  c.save();
  c.translate(-44, 8);
  c.rotate(-0.18 + flare * 0.28);
  const fanCount = 5;
  for (let i = 0; i < fanCount; i++) {
    const f = i / (fanCount - 1) - 0.5;
    c.save();
    c.rotate(f * (0.28 + crow.tailSpread * 0.72));
    const tg = c.createLinearGradient(0, 0, -56, 0);
    tg.addColorStop(0, '#0a0d14');
    tg.addColorStop(0.55, i % 2 ? '#233c5d' : '#352557');
    tg.addColorStop(1, '#07090e');
    c.fillStyle = tg;
    c.beginPath();
    c.moveTo(4, -5);
    c.lineTo(-54, -9);
    c.quadraticCurveTo(-60, 0, -54, 9);
    c.lineTo(4, 5);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();

  // Legs & sharp talons
  c.save();
  const legAng = 0.22 + crow.talonsOut * 0.95;
  c.strokeStyle = '#181a20';
  c.lineWidth = 4;
  c.lineCap = 'round';
  for (const off of [-6, 4]) {
    c.beginPath();
    c.moveTo(-12 + off, 16);
    const kneeX = -12 + off - Math.cos(legAng) * 20;
    const kneeY = 16 + Math.sin(legAng) * 24;
    c.lineTo(kneeX, kneeY);
    c.lineTo(kneeX + 9, kneeY + 11);
    c.stroke();
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(kneeX + 9, kneeY + 11);
    c.lineTo(kneeX + 20, kneeY + 13);
    c.moveTo(kneeX + 9, kneeY + 11);
    c.lineTo(kneeX + 16, kneeY + 18);
    c.moveTo(kneeX + 9, kneeY + 11);
    c.lineTo(kneeX - 1, kneeY + 16);
    c.stroke();
    c.lineWidth = 4;
  }
  c.restore();

  // Glossy oil-black torso
  const bg = c.createLinearGradient(-46, -24, 38, 28);
  bg.addColorStop(0, '#070a10');
  bg.addColorStop(0.32, '#17293c');
  bg.addColorStop(0.58, '#2d244d');
  bg.addColorStop(0.84, '#0c1018');
  bg.addColorStop(1, '#06080c');
  c.fillStyle = bg;
  c.beginPath();
  c.moveTo(-48, 8);
  c.quadraticCurveTo(-18, -28, 34, -18);
  c.quadraticCurveTo(54, -12, 56, 2);
  c.quadraticCurveTo(42, 24, 4, 24);
  c.quadraticCurveTo(-28, 24, -48, 8);
  c.closePath();
  c.fill();

  // Oil-sheen breast highlight
  c.strokeStyle = 'rgba(132, 210, 224, 0.34)';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-26, -10);
  c.quadraticCurveTo(10, -24, 44, -14);
  c.stroke();

  // Neck & head
  const hg = c.createRadialGradient(54, -16, 4, 52, -10, 28);
  hg.addColorStop(0, '#305e78');
  hg.addColorStop(0.45, '#191d2b');
  hg.addColorStop(1, '#07090d');
  c.fillStyle = hg;
  c.beginPath();
  c.ellipse(50, -10, 22, 18, -0.18, 0, Math.PI * 2);
  c.fill();

  // Curved beak (upper and lower mandible open smoothly when depositing)
  const jaw = crow.beakOpen * 0.42;
  // Upper mandible
  c.save();
  c.translate(65, -12);
  c.rotate(-jaw * 0.55);
  const bkg = c.createLinearGradient(0, -6, 36, 4);
  bkg.addColorStop(0, '#2e3542');
  bkg.addColorStop(0.55, '#14171f');
  bkg.addColorStop(1, '#090b0f');
  c.fillStyle = bkg;
  c.beginPath();
  c.moveTo(0, -7);
  c.quadraticCurveTo(22, -8, 38, 3);
  c.lineTo(0, 2);
  c.closePath();
  c.fill();
  // Beak specular ridge
  c.strokeStyle = 'rgba(205, 226, 245, 0.55)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(2, -5);
  c.quadraticCurveTo(19, -5.5, 32, 0.5);
  c.stroke();
  c.restore();

  // Lower mandible
  c.save();
  c.translate(64, -8);
  c.rotate(jaw);
  c.fillStyle = '#0d1016';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(31, 4);
  c.quadraticCurveTo(12, 9, 0, 6);
  c.closePath();
  c.fill();
  c.restore();

  // Trinket clamped in the beak
  if (crow.carrying) {
    drawTrinket(c, crow.carrying.kind, 88, -6 + (crow.beakOpen * 6), crow.carrying.rot, 1.38, time * 5.2);
  }

  // Glossy eye with crisp catchlight
  c.fillStyle = '#384654';
  c.beginPath();
  c.arc(57, -14, 4.7, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#050608';
  c.beginPath();
  c.arc(57.4, -14, 3.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#eef8ff';
  c.beginPath();
  c.arc(58.5, -15.2, 1.3, 0, Math.PI * 2);
  c.fill();

  // Front near wing overlapping body
  drawWing(c, 1, crow.wingLift, sheenShift, flare);

  c.restore();
}

function stepSimulation(dt) {
  time += dt;
  const h = hoardAnchor();

  // Scripted welcome choreography matched smoothly to pointer entry & second jump
  if (moveStep === 0) {
    // Gentle confident swoop carrying the gleaming diamond ring toward the hoard
    const wobble = REDUCED ? 0 : Math.sin(time * 2.2) * 0.012;
    crow.x = Math.min(0.57, 0.44 + time * 0.055);
    crow.y = 0.34 + Math.sin(time * 1.4) * 0.03 + wobble;
    crow.facing = 1;
    crow.bank = 0.08 + Math.sin(time * 2.2) * 0.06;
    crow.flapPhase += dt * 7.2;
    crow.wingLift = 0.35 + Math.sin(crow.flapPhase) * 0.65;
    crow.beakOpen = 0;
    crow.tailSpread = 0.25;
    crow.talonsOut = 0;
    crow.state = 'carry';
  } else if (moveStep === 1) {
    // Unmistakable deposit flare directly above the corner hoard nest
    const elapsed = time - firstHoverAt;
    const tx = 0.745;
    const ty = 0.50;
    const ease = 1 - Math.exp(-dt * 8.5);
    crow.x += (tx - crow.x) * ease;
    crow.y += (ty - crow.y) * ease;
    crow.facing = 1;
    crow.bank += (-0.22 - crow.bank) * ease;
    crow.flapPhase += dt * 11;
    crow.wingLift = 0.92 + Math.sin(crow.flapPhase) * 0.1;
    crow.tailSpread = 1;
    crow.talonsOut = 1;
    crow.beakOpen = 0.95;
    crow.state = 'deposit';

    // Release the ring into a dramatic visible drop arc clearly beneath the open beak
    if (!crow.fallingLoot && crow.carrying) {
      crow.fallingLoot = {
        kind: crow.carrying.kind,
        x: h.x - 4,
        y: h.y - 148,
        startY: h.y - 148,
        endY: h.y - 12,
        t: 0,
      };
      crow.carrying = null;
      ripples.push({ x: h.x, y: h.y + 4, r: 16, life: 0, maxLife: 0.95 });
      spawnSparkles(h.x - 4, h.y - 84, 14, '#ffe9a6', 115);
      spawnFeathers(tx * W - 18, ty * H - 10, 4);
      updateHud('Depositing ring');
    }

    if (crow.fallingLoot) {
      const cyc = (elapsed * 0.9) % 1;
      const dropProgress = Math.min(0.76, 0.34 + cyc * 0.5);
      crow.fallingLoot.x = h.x - 2;
      crow.fallingLoot.y = crow.fallingLoot.startY + (crow.fallingLoot.endY - crow.fallingLoot.startY) * dropProgress;
      if (Math.random() < dt * 8) {
        spawnSparkles(crow.fallingLoot.x, crow.fallingLoot.y, 1, '#fff0b8', 35);
      }
    }

    if (elapsed > 3.2) {
      hoardItems.push(makeHoardItem(hoardItems.length, 26));
      crow.fallingLoot = null;
      moveStep = 3;
      updateHud('Patrolling');
    }
  } else if (moveStep === 2) {
    // Pile visibly grown! Crow banks left toward pointer carrying a crimson bottle cap
    const elapsed = time - secondHoverAt;
    const tx = 0.34;
    const ty = 0.56;
    const ease = 1 - Math.exp(-dt * 6.5);
    crow.x += (tx - crow.x) * ease;
    crow.y += (ty - crow.y) * ease;
    crow.facing = -1;
    crow.bank += (-0.18 - crow.bank) * ease;
    crow.flapPhase += dt * 7.8;
    crow.wingLift = 0.4 + Math.sin(crow.flapPhase) * 0.62;
    crow.tailSpread = 0.42;
    crow.talonsOut = 0.1;
    crow.beakOpen = 0;
    crow.state = 'carry';
    if (elapsed > 2.6) {
      moveStep = 3;
      updateHud('Patrolling');
    }
  } else {
    // Full free interactive patrol: follow pointer, loot nearby shiny trinkets, deliver to hoard
    let targetX = pointer.x * W;
    let targetY = pointer.y * H;

    if (crow.state === 'carry') {
      targetX = h.x - 16;
      targetY = h.y - 118;
      if (Math.hypot(crow.x * W - targetX, crow.y * H - targetY) < 34) {
        crow.state = 'deposit';
        crow.depositTimer = DEPOSIT_HOLD_SEC;
        crow.beakOpen = 0.95;
        crow.tailSpread = 1;
        crow.talonsOut = 1;
        if (crow.carrying) {
          crow.fallingLoot = {
            kind: crow.carrying.kind,
            x: crow.x * W + crow.facing * 64,
            y: crow.y * H - 4,
            startY: crow.y * H - 4,
            endY: h.y - 6,
            t: 0,
          };
          spawnSparkles(h.x, h.y - 44, 12, '#ffe9a8', 110);
          spawnFeathers(crow.x * W, crow.y * H, 3);
          ripples.push({ x: h.x, y: h.y + 4, r: 14, life: 0, maxLife: 0.85 });
          updateHud(`Depositing ${KIND_LABEL[crow.carrying.kind]}`);
          crow.carrying = null;
        }
      }
    } else if (crow.state === 'deposit') {
      crow.depositTimer -= dt;
      crow.flapPhase += dt * 11;
      crow.wingLift = 0.82 + Math.sin(crow.flapPhase) * 0.16;
      crow.bank *= Math.exp(-dt * 6);
      if (crow.fallingLoot) {
        crow.fallingLoot.t = Math.min(1, crow.fallingLoot.t + dt * 2.1);
        const u = crow.fallingLoot.t;
        crow.fallingLoot.y = crow.fallingLoot.startY + (crow.fallingLoot.endY - crow.fallingLoot.startY) * (u * u);
      }
      if (crow.depositTimer <= 0) {
        if (crow.fallingLoot) {
          hoardItems.push(makeHoardItem(hoardItems.length, 28));
          crow.fallingLoot = null;
        }
        crow.beakOpen = 0;
        crow.tailSpread = 0.28;
        crow.talonsOut = 0;
        crow.state = 'patrol';
        updateHud('Patrolling');
      }
      targetX = h.x - 16;
      targetY = h.y - 122;
    } else {
      // Check for nearby trinket pickup
      for (let i = 0; i < groundTrinkets.length; i++) {
        const g = groundTrinkets[i];
        const gx = g.nx * W;
        const gy = g.ny * H;
        if (Math.hypot(crow.x * W - gx, crow.y * H - gy) < PICKUP_RADIUS) {
          crow.carrying = { kind: g.kind, rot: g.rot };
          crow.state = 'carry';
          spawnSparkles(gx, gy, 10, '#fff2c2', 85);
          groundTrinkets.splice(i, 1);
          updateHud(`Carrying ${KIND_LABEL[crow.carrying.kind]}`);
          break;
        }
      }
    }

    const cx = crow.x * W;
    const cy = crow.y * H;
    const dx = targetX - cx;
    const dy = targetY - cy;
    const dist = Math.hypot(dx, dy);
    if (crow.state !== 'deposit' && dist > 6) {
      const spd = Math.min(PATROL_SPEED, dist * 3.1);
      const ease = 1 - Math.exp(-dt * 5.2);
      crow.vx += ((dx / dist) * spd - crow.vx) * ease;
      crow.vy += ((dy / dist) * spd - crow.vy) * ease;
      crow.x = Math.max(0.08, Math.min(0.92, (cx + crow.vx * dt) / W));
      crow.y = Math.max(0.14, Math.min(0.86, (cy + crow.vy * dt) / H));
      if (Math.abs(crow.vx) > 22) crow.facing = crow.vx > 0 ? 1 : -1;
      const targetBank = Math.max(-0.34, Math.min(0.34, (crow.vy / 260) * 0.45 * crow.facing));
      crow.bank += (targetBank - crow.bank) * ease;
      crow.flapPhase += dt * (6.8 + (spd / PATROL_SPEED) * 3.2);
      crow.wingLift = 0.28 + Math.sin(crow.flapPhase) * 0.68;
    } else if (crow.state !== 'deposit') {
      crow.flapPhase += dt * 4.5;
      crow.wingLift = 0.35 + Math.sin(crow.flapPhase) * 0.32;
    }
  }

  // Particles
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const s = sparkles[i];
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 120 * dt;
    if (s.life >= s.maxLife) sparkles.splice(i, 1);
  }
  for (let i = feathers.length - 1; i >= 0; i--) {
    const f = feathers[i];
    f.life += dt;
    f.x += f.vx * dt + Math.sin(time * 4 + i) * 18 * dt;
    f.y += f.vy * dt;
    f.rot += f.vrot * dt;
    if (f.life >= f.maxLife) feathers.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.life += dt;
    r.r += 165 * dt;
    if (r.life >= r.maxLife) ripples.splice(i, 1);
  }
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0, W, H);

  const h = hoardAnchor();

  // Warm hoard aura reflecting the grown pile size
  const pileBoost = Math.min(1, hoardItems.length / 24);
  const glow = ctx.createRadialGradient(h.x, h.y - 12, 16, h.x, h.y - 6, 130 + pileBoost * 110);
  glow.addColorStop(0, `rgba(255, 206, 98, ${0.14 + pileBoost * 0.24})`);
  glow.addColorStop(0.55, `rgba(232, 152, 54, ${0.05 + pileBoost * 0.1})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(h.x, h.y - 6, 130 + pileBoost * 110, 0, Math.PI * 2);
  ctx.fill();

  // Deposit impact ripples
  for (const r of ripples) {
    const a = 1 - r.life / r.maxLife;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.scale(1, 0.36);
    ctx.strokeStyle = `rgba(255, 224, 138, ${a * 0.78})`;
    ctx.lineWidth = 2.6 * a;
    ctx.beginPath();
    ctx.arc(0, 0, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Scattered ground trinkets
  for (const g of groundTrinkets) {
    drawTrinket(ctx, g.kind, g.nx * W, g.ny * H, g.rot, 1.05, time * 2.8 + g.shimmer);
  }

  // Corner hoard pile (sorted roughly back-to-front by dy for convincing depth)
  const sortedHoard = [...hoardItems].sort((a, b) => a.dy - b.dy);
  for (const item of sortedHoard) {
    drawTrinket(ctx, item.kind, h.x + item.dx, h.y + item.dy, item.rot, item.scale * 1.18, time * 3.1 + item.phase);
  }

  // Falling loot mid-deposit
  if (crow.fallingLoot) {
    // Crisp golden drop-streak trail
    const grad = ctx.createLinearGradient(crow.fallingLoot.x, crow.fallingLoot.startY, crow.fallingLoot.x, crow.fallingLoot.y);
    grad.addColorStop(0, 'rgba(255, 232, 160, 0)');
    grad.addColorStop(1, 'rgba(255, 232, 160, 0.72)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(crow.fallingLoot.x, crow.fallingLoot.startY);
    ctx.lineTo(crow.fallingLoot.x, crow.fallingLoot.y);
    ctx.stroke();
    ctx.setLineDash([]);

    drawTrinket(ctx, crow.fallingLoot.kind, crow.fallingLoot.x, crow.fallingLoot.y, -0.3 + time * 1.6, 1.48, time * 8);
  }

  // Faint drifting feathers
  for (const f of feathers) {
    const a = 1 - f.life / f.maxLife;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.fillStyle = `rgba(14, 22, 34, ${a * 0.9})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, f.size, f.size * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hero articulated crow
  drawCrow(ctx);

  // Specular sparkles
  for (const s of sparkles) {
    const a = 1 - s.life / s.maxLife;
    const r = s.size * a;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.8);
    ctx.lineTo(r * 0.35, -r * 0.35);
    ctx.lineTo(r * 1.8, 0);
    ctx.lineTo(r * 0.35, r * 0.35);
    ctx.lineTo(0, r * 1.8);
    ctx.lineTo(-r * 0.35, r * 0.35);
    ctx.lineTo(-r * 1.8, 0);
    ctx.lineTo(-r * 0.35, -r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function resize() {
  dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(200, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  drawBackground();
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const ny = (e.clientY - rect.top) / rect.height;
  pointer.x = nx;
  pointer.y = ny;
  pointer.active = true;

  if (moveStep === 0 && time > 0.35) {
    moveStep = 1;
    firstHoverAt = time;
    firstHoverPos = { x: nx, y: ny };
    updateHud('Depositing ring');
  } else if (moveStep === 1 && time - firstHoverAt > 0.55) {
    const movedFromFirst = Math.hypot(nx - firstHoverPos.x, ny - firstHoverPos.y);
    if (movedFromFirst > 0.14) {
      moveStep = 2;
      secondHoverAt = time;
      crow.fallingLoot = null;
      // Grow the corner hoard dramatically to show the accumulated loot!
      while (hoardItems.length < 28) hoardItems.push(makeHoardItem(hoardItems.length, 28));
      crow.carrying = { kind: 'capRed', rot: 0.25 };
      const h = hoardAnchor();
      spawnSparkles(h.x, h.y - 24, 20, '#ffe08a', 120);
      groundTrinkets = groundTrinkets.filter((_, idx) => idx % 3 !== 1);
      updateHud('Pile grown');
    }
  }
});

stage.addEventListener('click', (e) => {
  const rect = stage.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const ny = (e.clientY - rect.top) / rect.height;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
    const r = 0.04 + Math.random() * 0.05;
    groundTrinkets.push({
      nx: Math.max(0.08, Math.min(0.88, nx + Math.cos(a) * r)),
      ny: Math.max(0.24, Math.min(0.88, ny + Math.sin(a) * r)),
      kind: KINDS[Math.floor(Math.random() * KINDS.length)],
      rot: (Math.random() - 0.5) * 1.4,
      shimmer: Math.random() * Math.PI * 2,
    });
  }
  spawnSparkles(e.clientX - rect.left, e.clientY - rect.top, 10, '#fff2b8', 95);
});

window.addEventListener('resize', resize);
resize();
resetScene();

function frame(ts) {
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  stepSimulation(REDUCED ? dt * 0.25 : dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
