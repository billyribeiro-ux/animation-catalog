/**
 * Galaxy. Five thousand dots sit on circular orbits with a flat rotation curve, so the inner
 * ones keep lapping the outer ones. The arms are a density wave: a pair of logarithmic spirals
 * that turns as one rigid body and that every dot brightens as it passes through, which is why
 * the arms never wind up. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STARS = 5000; // dots in the whole galaxy
const BULGE = 0.2; // share of the dots in the central bulge
const HALO = 0.1; // share of the dots in the sparse halo
const ARMS = 2; // spiral arms
const WIND = 3.4; // how tightly the arms wind: radians per e-fold of the radius
const SPREAD = 0.34; // radians of scatter around an arm's centre line
const SPEED = 36; // px/s orbital speed of the disk, the same at every radius
const CORE = 42; // px inside which the rotation curve bends back to zero speed
const PATTERN = 0.055; // rad/s: how fast the arms themselves turn
const FLATTEN = 0.58; // squash of the disk: the galaxy is seen at an angle
const AXIS = -0.42; // radians: direction of the long side of the disk
const COLORS = ['#6f7fa8', '#cfe0ff', '#ffe2b8']; // halo, disk, bulge
const PALETTE = { bg: '#04060f' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const turnOut = document.querySelector('[data-turn]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 29;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const scatter = () => random() + random() + random() - 1.5;

// Dots are stored in kind order (bulge, disk, halo) so the fill colour changes only twice.
const BULGE_COUNT = Math.round(STARS * BULGE);
const DISK_COUNT = STARS - BULGE_COUNT - Math.round(STARS * HALO);
const reach = new Float32Array(STARS); // orbit radius, as a share of the galaxy's radius
const phase = new Float32Array(STARS); // starting angle
const size = new Float32Array(STARS);
const shine = new Float32Array(STARS);
for (let index = 0; index < STARS; index++) {
  if (index < BULGE_COUNT) {
    reach[index] = random() ** 1.5 * 0.2;
    phase[index] = random() * TAU;
    size[index] = 1.5 + random() * 0.8;
    shine[index] = 0.55 + random() * 0.45;
  } else if (index < BULGE_COUNT + DISK_COUNT) {
    // Disk dots start on one of the arms; from then on their orbit is all that matters.
    reach[index] = 0.1 + random() ** 0.5 * 0.92;
    phase[index] = WIND * Math.log(reach[index]) + (Math.floor(random() * ARMS) * TAU) / ARMS + scatter() * SPREAD;
    size[index] = 1.4 + random() * 0.9;
    shine[index] = 0.75 + random() * 0.25;
  } else {
    reach[index] = 0.14 + random() ** 0.8;
    phase[index] = random() * TAU;
    size[index] = 1.3 + random() * 0.5;
    shine[index] = 0.5 + random() * 0.5;
  }
}

let width = 1;
let height = 1;
let unit = 1;
let centreX = 0;
let centreY = 0;
let radius = 300;
let haze = null;
let nucleus = null;
let shownTurn = -1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, Math.min(width / 1280, height / 720)));
  const stacked = width < 900;
  radius = Math.min(height * (stacked ? 0.28 : 0.46), width * 0.25);
  centreX = width * (stacked ? 0.5 : 0.69);
  centreY = height * (stacked ? 0.64 : 0.5);
  haze = ctx.createRadialGradient(centreX, centreY, 0, centreX, centreY, radius * 1.08);
  haze.addColorStop(0, 'rgba(84, 116, 210, 0.16)');
  haze.addColorStop(1, 'rgba(84, 116, 210, 0)');
  nucleus = ctx.createRadialGradient(centreX, centreY, 0, centreX, centreY, radius * 0.3);
  nucleus.addColorStop(0, 'rgba(255, 226, 180, 0.6)');
  nucleus.addColorStop(0.4, 'rgba(255, 200, 150, 0.16)');
  nucleus.addColorStop(1, 'rgba(255, 190, 140, 0)');
}

function render(now) {
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = nucleus;
  ctx.fillRect(centreX - radius * 0.3, centreY - radius * 0.3, radius * 0.6, radius * 0.6);
  ctx.globalCompositeOperation = 'source-over';

  const cosAxis = Math.cos(AXIS);
  const sinAxis = Math.sin(AXIS);
  const core = CORE * unit;
  const sweep = PATTERN * now;
  ctx.fillStyle = COLORS[2];
  for (let index = 0; index < STARS; index++) {
    if (index === BULGE_COUNT) ctx.fillStyle = COLORS[1];
    else if (index === BULGE_COUNT + DISK_COUNT) ctx.fillStyle = COLORS[0];
    const reachPx = reach[index] * radius;
    const theta = phase[index] + (SPEED * unit * now) / (reachPx + core);
    // A flat disk seen at an angle: squash one way, then turn the whole figure.
    const along = Math.cos(theta) * reachPx;
    const across = Math.sin(theta) * reachPx * FLATTEN;
    const x = centreX + along * cosAxis - across * sinAxis;
    const y = centreY + along * sinAxis + across * cosAxis;
    let alpha = shine[index];
    if (index >= BULGE_COUNT && index < BULGE_COUNT + DISK_COUNT) {
      // The density wave: bright inside an arm, dim between arms.
      const wave = 0.5 + 0.5 * Math.cos(ARMS * (theta - WIND * Math.log(reach[index]) - sweep));
      alpha *= 0.16 + 0.84 * wave * wave * wave;
    }
    ctx.globalAlpha = alpha;
    const dot = size[index] * unit;
    ctx.fillRect(x, y, dot, dot);
  }
  ctx.globalAlpha = 1;

  const turn = Math.floor(((sweep / TAU) * 360) % 360);
  if (turn !== shownTurn) {
    shownTurn = turn;
    turnOut.textContent = `${String(turn).padStart(3, '0')}°`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
