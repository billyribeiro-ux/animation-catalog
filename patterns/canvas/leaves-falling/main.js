/**
 * Autumn leaves falling. Three leaf shapes (a maple, an oak and a pointed beech leaf) are drawn
 * once in four colours. Each falling leaf is stamped through a rotation and a vertical squash,
 * so it tumbles end over end as it drops, swinging on its own phase while a slow gust leans the
 * fall. A drift of settled leaves along the bottom edge is rendered once to a static layer, and
 * falling leaves disappear behind it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 150; // leaves in the air
const COLORS = ['#e8702a', '#c7401f', '#e9a832', '#9a5b2a'];
const FALL = [34, 84]; // px/s a small leaf and a large one fall
const SWAY = [22, 58]; // px of sideways swing, smallest to largest
const GUST = 36; // px/s strength of the slow wind that leans the fall
const SPIN = [-1.4, 1.4]; // rad/s range of each leaf's turn
const FLIP = [0.8, 2.2]; // rad/s range of each leaf's tumble
const PILE = 90; // settled leaves along the bottom edge
const HUSH = 0.3; // alpha leaves fade to while they pass behind the copy
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const copy = document.querySelector('.copy');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let seed = 13;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const darken = (hex, amount) => {
  const value = parseInt(hex.slice(1), 16);
  return `rgb(${(((value >> 16) & 255) * amount) | 0}, ${(((value >> 8) & 255) * amount) | 0}, ${((value & 255) * amount) | 0})`;
};

// One leaf, centred in a 96px square with its tip up. kind 0 is a maple, 1 an oak, 2 a beech.
function leaf(kind, color) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  const g = sprite.getContext('2d');
  const cx = 48;
  const cy = 44;
  const wash = g.createLinearGradient(0, 8, 0, 80);
  wash.addColorStop(0, color);
  wash.addColorStop(1, darken(color, 0.8));
  g.fillStyle = wash;
  g.beginPath();
  if (kind === 0) {
    // Five pointed lobes with sinuses between them.
    for (let k = 0; k < 10; k++) {
      const angle = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 === 0 ? 34 : 15.5;
      const x = cx + Math.cos(angle) * r * 1.12;
      const y = cy + Math.sin(angle) * r * 0.94 + 2;
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
  } else {
    // An outline walked around once: the oak waves ten times, the beech comes to points.
    for (let t = 0; t <= TAU + 0.01; t += TAU / 72) {
      const wave = Math.cos(t * 10);
      const x =
        kind === 1 ? cx + Math.sin(t) * 21 * (0.78 + 0.22 * wave) : cx + Math.sin(t) * 20 * Math.abs(Math.sin(t)) ** 0.4;
      const y = cy + 2 - Math.cos(t) * (kind === 1 ? 34 * (1 - 0.07 * wave) : 34);
      if (t) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
  }
  g.closePath();
  g.fill();

  // Veins, then the stem.
  g.strokeStyle = darken(color, 0.55);
  g.globalAlpha = 0.55;
  g.lineWidth = 1.2;
  g.beginPath();
  if (kind === 0) {
    for (let k = 0; k < 10; k += 2) {
      const angle = -Math.PI / 2 + (k * Math.PI) / 5;
      g.moveTo(cx, cy + 2);
      g.lineTo(cx + Math.cos(angle) * 30 * 1.12, cy + Math.sin(angle) * 30 * 0.94 + 2);
    }
  } else {
    g.moveTo(cx, cy - 30);
    g.lineTo(cx, cy + 34);
    for (const side of [-1, 1]) {
      for (const at of [0.25, 0.5, 0.75]) {
        g.moveTo(cx, cy - 34 + 68 * at);
        g.lineTo(cx + side * 14, cy - 34 + 68 * at + 9);
      }
    }
  }
  g.stroke();
  g.globalAlpha = 1;
  g.strokeStyle = '#5a3418';
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx, cy + (kind === 0 ? 16 : 34));
  g.lineTo(cx, cy + (kind === 0 ? 46 : 43));
  g.stroke();
  return sprite;
}
const SPRITES = [0, 1, 2].map((kind) => COLORS.map((color) => leaf(kind, color)));

// The static layer holds the drift of settled leaves along the bottom edge.
const layer = document.createElement('canvas');
const still = layer.getContext('2d');

// Every falling leaf lives in flat arrays. kind and tint index SPRITES.
const x = new Float32Array(COUNT);
const y = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const amp = new Float32Array(COUNT);
const freq = new Float32Array(COUNT);
const ph = new Float32Array(COUNT);
const rot = new Float32Array(COUNT);
const spin = new Float32Array(COUNT);
const flip = new Float32Array(COUNT);
const pace = new Float32Array(COUNT);
const lift = new Float32Array(COUNT);
const size = new Float32Array(COUNT);
const kind = new Uint8Array(COUNT);
const tint = new Uint8Array(COUNT);

let width = 0;
let height = 0;
let unit = 1;
let placed = false;
const copyBox = { left: 0, top: 0, right: 0, bottom: 0 };

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = layer.width = Math.round(width * DPR);
  canvas.height = layer.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  still.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(height / 720, width / 1280));
  const box = copy.getBoundingClientRect();
  const bounds = hero.getBoundingClientRect();
  copyBox.left = box.left - bounds.left - 14;
  copyBox.top = box.top - bounds.top - 14;
  copyBox.right = box.right - bounds.left + 14;
  copyBox.bottom = box.bottom - bounds.top + 14;

  seed = 21; // the same drift after every resize
  still.clearRect(0, 0, width, height);
  const band = still.createLinearGradient(0, height - 80 * unit, 0, height);
  band.addColorStop(0, 'rgba(9, 5, 2, 0)');
  band.addColorStop(1, 'rgba(9, 5, 2, 0.5)');
  still.fillStyle = band;
  still.fillRect(0, height - 80 * unit, width, 80 * unit);
  for (let i = 0; i < PILE; i++) {
    const s = (15 + random() * 17) * unit;
    still.save();
    still.translate(random() * (width + 40) - 20, height - 3 - random() * random() * 20 * unit);
    still.rotate((random() < 0.5 ? 1 : -1) * (Math.PI / 2) + (random() - 0.5) * 1.3);
    still.globalAlpha = 0.8 + random() * 0.2;
    still.drawImage(SPRITES[(random() * 3) | 0][(random() * COLORS.length) | 0], -s / 2, -s / 2, s, s);
    still.restore();
  }

  if (!placed) {
    seed = 13;
    for (let i = 0; i < COUNT; i++) {
      const scale = random();
      vy[i] = (FALL[0] + (FALL[1] - FALL[0]) * scale) * unit;
      amp[i] = (SWAY[0] + random() * (SWAY[1] - SWAY[0])) * unit;
      freq[i] = 0.45 + random() * 0.8;
      ph[i] = random() * TAU;
      rot[i] = random() * TAU;
      spin[i] = SPIN[0] + random() * (SPIN[1] - SPIN[0]);
      flip[i] = random() * TAU;
      pace[i] = FLIP[0] + random() * (FLIP[1] - FLIP[0]);
      lift[i] = 0.5 + random();
      size[i] = (24 + scale * 36) * unit;
      kind[i] = (random() * 3) | 0;
      tint[i] = (random() * COLORS.length) | 0;
      x[i] = -40 + random() * (width + 80); // the air is already full on frame one
      y[i] = -40 + random() * (height + 40);
    }
    placed = true;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  ctx.clearRect(0, 0, width, height);

  const gust = GUST * unit * (Math.sin(time * 0.3) * 0.7 + Math.sin(time * 0.83 + 1.4) * 0.3);
  for (let i = 0; i < COUNT; i++) {
    const swing = Math.cos(time * freq[i] + ph[i]);
    y[i] += (vy[i] + swing * 12 * unit) * dt;
    x[i] += (gust * lift[i] + swing * amp[i] * freq[i]) * dt;
    // A leaf turns faster while it shows its face and coasts while it is edge-on.
    rot[i] += spin[i] * (0.3 + 0.7 * Math.abs(Math.cos(flip[i]))) * dt;
    flip[i] += pace[i] * dt;
    if (y[i] > height + 50) {
      y[i] = -50 - random() * 80;
      x[i] = random() * width * 1.2 - width * 0.1;
    }
    if (x[i] < -60) x[i] += width + 120;
    else if (x[i] > width + 60) x[i] -= width + 120;

    // Leaves behind the copy step back so the type stays readable.
    const dx = Math.max(copyBox.left - x[i], 0, x[i] - copyBox.right);
    const dy = Math.max(copyBox.top - y[i], 0, y[i] - copyBox.bottom);
    ctx.globalAlpha = HUSH + (1 - HUSH) * Math.min(1, Math.hypot(dx, dy) / (60 * unit));

    // Rotation, then a squash across the leaf: the end-over-end tumble.
    const f = Math.cos(flip[i]);
    const c = Math.cos(rot[i]);
    const s = Math.sin(rot[i]);
    ctx.setTransform(DPR * c, DPR * s, -DPR * s * f, DPR * c * f, x[i] * DPR, y[i] * DPR);
    ctx.drawImage(SPRITES[kind[i]][tint[i]], -size[i] / 2, -size[i] / 2, size[i], size[i]);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(layer, 0, 0, width, height); // the drift lies over anything that reaches it
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
