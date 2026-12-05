/**
 * Cherry petals drifting. Each petal is a pre-drawn sprite, a notched teardrop with a paler
 * base, stamped through a rotation and a horizontal squash so it seems to turn over in the
 * air. A bough with blossom clusters is rendered once to a static layer; the petals fall past
 * it on a shared breeze, swinging as they go and re-entering from the top right.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 300; // petals in the air
const TINTS = ['#ff8fae', '#f96890', '#ffb7cb']; // petal colours
const FALL = [36, 84]; // px/s a small petal and a large one fall
const SWAY = [18, 52]; // px of sideways swing, smallest to largest
const BREEZE = 22; // px/s the wind pushes every petal to the left
const SPIN = [-1.6, 1.6]; // rad/s range of each petal's turn
const FLIP = [0.7, 1.9]; // rad/s range of each petal's flip
const BARK = '#4b2a35'; // colour of the bough
// Bough and twigs in the design frame (1280×720), anchored to the top-right corner.
const BOUGH = [
  [[1320, 30], [1180, 78], [1040, 130], [900, 152], [770, 204], [640, 222], [590, 230]],
  [[1120, 96], [1176, 190], [1168, 288]],
  [[1000, 144], [948, 232], [884, 298]],
  [[892, 152], [838, 96], [752, 64]],
  [[772, 204], [722, 300], [744, 390]],
  [[648, 222], [612, 306], [632, 380]],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let seed = 3;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// A petal: narrow at the base, two soft lobes and a notch at the tip, paler where it joins the
// flower. Drawn once per tint and stamped for every petal.
const petal = (tint, pale) => {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 48;
  const g = sprite.getContext('2d');
  const wash = g.createLinearGradient(0, 44, 0, 2);
  wash.addColorStop(0, pale);
  wash.addColorStop(1, tint);
  g.fillStyle = wash;
  g.beginPath();
  g.moveTo(24, 43);
  g.bezierCurveTo(9, 38, 2, 19, 16, 4);
  g.bezierCurveTo(19, 1, 23, 3, 24, 10);
  g.bezierCurveTo(25, 3, 29, 1, 32, 4);
  g.bezierCurveTo(46, 19, 39, 38, 24, 43);
  g.fill();
  g.strokeStyle = 'rgba(186, 48, 92, 0.45)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(24, 40);
  g.quadraticCurveTo(22, 26, 24, 12);
  g.stroke();
  return sprite;
};
const SPRITES = TINTS.map((tint) => petal(tint, '#ffdbe4'));

// A blossom: five petals around a ring of stamens.
const blossom = () => {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 40;
  const g = sprite.getContext('2d');
  for (let i = 0; i < 5; i++) {
    g.save();
    g.translate(20, 20);
    g.rotate((i * TAU) / 5);
    const wash = g.createRadialGradient(0, 4, 1, 0, -7, 9);
    wash.addColorStop(0, '#ff8fae');
    wash.addColorStop(1, '#fff4f6');
    g.fillStyle = wash;
    g.beginPath();
    g.ellipse(0, -7, 5.2, 7.6, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#d9386a';
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8;
    g.beginPath();
    g.arc(20 + Math.cos(angle) * 2.6, 20 + Math.sin(angle) * 2.6, 1, 0, TAU);
    g.fill();
  }
  return sprite;
};
const FLOWERS = [blossom(), blossom()];

// The static layer holds the bough and its blossom clusters.
const layer = document.createElement('canvas');
const still = layer.getContext('2d');
let width = 0;
let height = 0;
let unit = 1;
const px = (x) => width + (x - 1280) * unit; // the bough is anchored to the top-right corner
const py = (y) => y * unit;

// Smooth a line of design points with a Catmull-Rom spline and stroke it with a taper.
function limb(points, from, to) {
  const smooth = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < 12; s++) {
      const t = s / 12;
      const m = (axis) =>
        0.5 *
        (2 * p1[axis] + (-p0[axis] + p2[axis]) * t + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t * t * t);
      smooth.push([px(m(0)), py(m(1))]);
    }
  }
  const tip = points[points.length - 1];
  smooth.push([px(tip[0]), py(tip[1])]);
  still.strokeStyle = BARK;
  still.lineCap = 'round';
  smooth.forEach((point, i) => {
    if (!i) return;
    still.lineWidth = Math.max(1, (from + (to - from) * (i / (smooth.length - 1))) * unit);
    still.beginPath();
    still.moveTo(smooth[i - 1][0], smooth[i - 1][1]);
    still.lineTo(point[0], point[1]);
    still.stroke();
  });
  return smooth;
}

function cluster(x, y, count) {
  for (let i = 0; i < count; i++) {
    const reach = random() * 30 * unit;
    const angle = random() * TAU;
    const sprite = FLOWERS[random() < 0.6 ? 0 : 1];
    const size = 40 * unit * (0.42 + random() * 0.3);
    still.save();
    still.translate(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    still.rotate(random() * TAU);
    still.drawImage(sprite, -size / 2, -size / 2, size, size);
    still.restore();
  }
  still.fillStyle = '#e2567d';
  for (let i = 0; i < 3; i++) {
    const reach = random() * 34 * unit;
    const angle = random() * TAU;
    still.beginPath();
    still.arc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 2.6 * unit, 0, TAU);
    still.fill();
  }
}

// Every petal lives in flat arrays. tint indexes SPRITES.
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
const size = new Float32Array(COUNT);
const tone = new Float32Array(COUNT);
const tint = new Uint8Array(COUNT);

let placed = false;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = layer.width = Math.round(width * DPR);
  canvas.height = layer.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  still.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(height / 720, width / 1280));
  still.clearRect(0, 0, width, height);

  seed = 9; // the same bough after every resize
  BOUGH.forEach((points, index) => {
    const smooth = limb(points, index ? 5 : 15, index ? 1.2 : 4);
    cluster(smooth[smooth.length - 1][0], smooth[smooth.length - 1][1], index ? 7 : 4);
    if (index) cluster(smooth[Math.floor(smooth.length * 0.55)][0], smooth[Math.floor(smooth.length * 0.55)][1], 4);
  });

  if (!placed) {
    seed = 3;
    for (let i = 0; i < COUNT; i++) {
      const scale = random();
      vy[i] = (FALL[0] + (FALL[1] - FALL[0]) * scale) * unit;
      amp[i] = (SWAY[0] + random() * (SWAY[1] - SWAY[0])) * unit;
      freq[i] = 0.5 + random() * 0.9;
      ph[i] = random() * TAU;
      rot[i] = random() * TAU;
      spin[i] = SPIN[0] + random() * (SPIN[1] - SPIN[0]);
      flip[i] = random() * TAU;
      pace[i] = FLIP[0] + random() * (FLIP[1] - FLIP[0]);
      size[i] = (14 + scale * 12) * unit;
      tone[i] = 0.72 + random() * 0.28;
      tint[i] = (random() * TINTS.length) | 0;
      x[i] = -40 + random() * (width + 80); // the air is already full on frame one
      y[i] = -30 + random() * (height + 30);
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
  ctx.drawImage(layer, 0, 0, width, height);

  // One breeze for everyone, breathing in and out.
  const breeze = -BREEZE * unit * (0.7 + 0.3 * Math.sin(time * 0.4));
  for (let i = 0; i < COUNT; i++) {
    y[i] += vy[i] * dt;
    x[i] += (breeze + Math.cos(time * freq[i] + ph[i]) * amp[i] * freq[i]) * dt;
    // A petal turns faster while it shows its face, and coasts while it is edge-on.
    rot[i] += spin[i] * (0.35 + 0.65 * Math.abs(Math.cos(flip[i]))) * dt;
    flip[i] += pace[i] * dt;
    if (y[i] > height + 30) {
      y[i] = -30 - random() * 40;
      x[i] = width * (0.25 + random() * 0.85);
    }
    if (x[i] < -40) x[i] = width + 30;

    // Rotation, then a squash along the petal's own axis: the turn in the air.
    const f = Math.cos(flip[i]);
    const c = Math.cos(rot[i]);
    const s = Math.sin(rot[i]);
    ctx.globalAlpha = tone[i] * (0.72 + 0.28 * Math.abs(f));
    ctx.setTransform(DPR * c * f, DPR * s * f, -DPR * s, DPR * c, x[i] * DPR, y[i] * DPR);
    ctx.drawImage(SPRITES[tint[i]], -size[i] / 2, -size[i] / 2, size[i], size[i]);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
