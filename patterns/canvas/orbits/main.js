/**
 * Orrery. Planets, moons and a comet move on true Kepler ellipses: the clock advances a mean
 * anomaly, a few Newton steps solve it for the eccentric anomaly, and the position follows.
 * Because any moment can be evaluated directly, each trail is drawn by sampling the same orbit
 * slightly further back in time, and the scene keeps no simulation state at all.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BODIES = [
  // name, semi-major axis, eccentricity, mean anomaly at t = 0 (radians), radius in px, colour, tilt of the orbit (radians), moons
  ['Mercury', 0.085, 0.21, 0.4, 3.5, '#c9c1b4', 0.6, 0],
  ['Venus', 0.13, 0.01, 2.2, 6, '#f0c98a', 2.1, 0],
  ['Earth', 0.185, 0.02, 3.6, 6.5, '#62aef2', 4.0, 1],
  ['Mars', 0.245, 0.09, 5.1, 5, '#e8663f', 1.2, 0],
  ['Jupiter', 0.33, 0.05, 1.1, 13, '#e3b98a', 3.3, 2],
  ['Saturn', 0.41, 0.25, 4.4, 11, '#f0d9a4', 5.2, 0],
];
const COMET = [0.36, 0.92, 11.9, 3.6, 2.1]; // semi-major axis, eccentricity, period in seconds, seconds until perihelion at t = 0, tilt of the orbit
const YEAR = 6; // seconds one orbit of the third planet takes; every other period follows from Kepler's third law
const TRAIL = 24; // samples in each planet's trail
const TRAIL_SECONDS = 1.7; // seconds of travel each trail covers
const BELT = 420; // asteroids between the fourth and fifth planet
const STARS = 140; // background stars
const MOONS = [14, 1.2, 20, 0.9, 27, 1.6]; // radius in px and period in seconds of each moon, in pairs
const SCALE = 720; // px that a semi-major axis of 1 would measure at the reference size
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PALETTE = { bg: '#070b18', orbit: 'rgba(207, 214, 234, 0.14)', belt: 'rgba(207, 214, 234, 0.55)', label: '#cfd6ea', sun: '#ffe7b3', comet: '#bfe3ff' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SLICES = 6; // each trail is stroked in this many slices of fading opacity
const PER = TRAIL / SLICES;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const yearsOut = document.querySelector('[data-years]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PLANETS = BODIES.length;

let seed = 17;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Orbital elements in typed arrays; the comet is the last entry.
const COUNT = PLANETS + 1;
const axis = new Float64Array(COUNT);
const ecc = new Float64Array(COUNT);
const mean = new Float64Array(COUNT);
const rate = new Float64Array(COUNT);
const tiltCos = new Float64Array(COUNT);
const tiltSin = new Float64Array(COUNT);
const radius = new Float32Array(PLANETS);
const moonCount = new Uint8Array(PLANETS);
const moonStart = new Uint8Array(PLANETS);
const color = [];
const name = [];
BODIES.forEach((body, index) => {
  name.push(body[0]);
  axis[index] = body[1];
  ecc[index] = body[2];
  mean[index] = body[3];
  rate[index] = TAU / (YEAR * (body[1] / BODIES[2][1]) ** 1.5);
  radius[index] = body[4];
  color.push(body[5]);
  tiltCos[index] = Math.cos(body[6]);
  tiltSin[index] = Math.sin(body[6]);
  moonCount[index] = body[7];
  moonStart[index] = index ? moonStart[index - 1] + moonCount[index - 1] : 0;
});
axis[PLANETS] = COMET[0];
ecc[PLANETS] = COMET[1];
rate[PLANETS] = TAU / COMET[2];
mean[PLANETS] = -rate[PLANETS] * COMET[3];
tiltCos[PLANETS] = Math.cos(COMET[4]);
tiltSin[PLANETS] = Math.sin(COMET[4]);

const beltReach = new Float32Array(BELT);
const beltAngle = new Float32Array(BELT);
const beltRate = new Float32Array(BELT);
for (let index = 0; index < BELT; index++) {
  beltReach[index] = 0.282 + random() * 0.034;
  beltAngle[index] = random() * TAU;
  beltRate[index] = TAU / (YEAR * (beltReach[index] / BODIES[2][1]) ** 1.5);
}
const starX = new Float32Array(STARS);
const starY = new Float32Array(STARS);
const starPhase = new Float32Array(STARS);
const starSpeed = new Float32Array(STARS);
for (let index = 0; index < STARS; index++) {
  starX[index] = random();
  starY[index] = random();
  starPhase[index] = random() * TAU;
  starSpeed[index] = 0.5 + random() * 1.6;
}
const trailX = new Float32Array(TRAIL);
const trailY = new Float32Array(TRAIL);

let width = 1;
let height = 1;
let unit = 1;
let scale = SCALE;
let sunX = 0;
let sunY = 0;
let glow = null;
let glowRadius = 1;
let posX = 0;
let posY = 0;
let shownHundredth = -1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const stacked = width < 900;
  unit = Math.max(0.6, Math.min(1.3, stacked ? width / 1160 : Math.min(width / 1280, height / 720)));
  scale = SCALE * unit;
  sunX = width * (stacked ? 0.5 : 0.66);
  sunY = height * (stacked ? 0.64 : 0.5);
  glowRadius = 130 * unit;
  glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, glowRadius);
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.8)');
  glow.addColorStop(0.25, 'rgba(255, 170, 80, 0.3)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
}

// Mean anomaly to position: Newton's method on Kepler's equation, then the ellipse about its focus.
function place(index, time) {
  const anomaly = rate[index] * time + mean[index];
  let solve = anomaly;
  for (let pass = 0; pass < 6; pass++) solve -= (solve - ecc[index] * Math.sin(solve) - anomaly) / (1 - ecc[index] * Math.cos(solve));
  const along = axis[index] * (Math.cos(solve) - ecc[index]);
  const across = axis[index] * Math.sqrt(1 - ecc[index] * ecc[index]) * Math.sin(solve);
  posX = sunX + (along * tiltCos[index] - across * tiltSin[index]) * scale;
  posY = sunY + (along * tiltSin[index] + across * tiltCos[index]) * scale;
}

function render(now) {
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#f4f1ea';
  for (let index = 0; index < STARS; index++) {
    ctx.globalAlpha = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(now * starSpeed[index] + starPhase[index]));
    ctx.fillRect(starX[index] * width, starY[index] * height, 1.4 * unit, 1.4 * unit);
  }
  ctx.globalAlpha = 1;

  // The tracks themselves, drawn from the same elements.
  ctx.strokeStyle = PALETTE.orbit;
  ctx.lineWidth = 1;
  for (let index = 0; index < PLANETS; index++) {
    ctx.beginPath();
    for (let step = 0; step <= 90; step++) {
      const solve = (step / 90) * TAU;
      const along = axis[index] * (Math.cos(solve) - ecc[index]);
      const across = axis[index] * Math.sqrt(1 - ecc[index] * ecc[index]) * Math.sin(solve);
      const x = sunX + (along * tiltCos[index] - across * tiltSin[index]) * scale;
      const y = sunY + (along * tiltSin[index] + across * tiltCos[index]) * scale;
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Asteroid belt: each one on its own circular track at its own Keplerian pace.
  ctx.fillStyle = PALETTE.belt;
  for (let index = 0; index < BELT; index++) {
    const angle = beltAngle[index] + beltRate[index] * now;
    const reach = beltReach[index] * scale;
    ctx.fillRect(sunX + Math.cos(angle) * reach, sunY + Math.sin(angle) * reach, 1.3 * unit, 1.3 * unit);
  }

  // Planets: the trail is the same orbit sampled a little further back in time.
  const back = TRAIL_SECONDS / (TRAIL - 1);
  ctx.lineCap = 'round';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `500 ${Math.round(10 * unit)}px ${MONO}`;
  for (let index = 0; index < PLANETS; index++) {
    for (let sample = 0; sample < TRAIL; sample++) {
      place(index, now - sample * back);
      trailX[sample] = posX;
      trailY[sample] = posY;
    }
    ctx.strokeStyle = color[index];
    ctx.lineWidth = 2 * unit;
    for (let slice = 0; slice < SLICES; slice++) {
      ctx.globalAlpha = 0.9 * (1 - slice / SLICES) ** 2;
      ctx.beginPath();
      ctx.moveTo(trailX[slice * PER], trailY[slice * PER]);
      for (let sample = slice * PER + 1; sample <= slice * PER + PER; sample++) ctx.lineTo(trailX[sample], trailY[sample]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    place(index, now);
    const x = posX;
    const y = posY;
    const r = radius[index] * unit;
    ctx.fillStyle = color[index];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    // The night side: the half turned away from the sun.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    ctx.fillStyle = 'rgba(4, 7, 18, 0.55)';
    ctx.beginPath();
    ctx.arc(x + ((x - sunX) / (Math.hypot(x - sunX, y - sunY) || 1)) * r * 0.9, y + ((y - sunY) / (Math.hypot(x - sunX, y - sunY) || 1)) * r * 0.9, r, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (index === PLANETS - 1) {
      ctx.strokeStyle = 'rgba(240, 217, 164, 0.75)';
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.ellipse(x, y, 20 * unit, 7 * unit, -0.35, 0, TAU);
      ctx.stroke();
    }
    for (let moon = 0; moon < moonCount[index]; moon++) {
      const pair = (moonStart[index] + moon) * 2;
      const angle = (TAU * now) / MOONS[pair + 1] + pair;
      ctx.fillStyle = '#d8dcea';
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * MOONS[pair] * unit, y + Math.sin(angle) * MOONS[pair] * unit, 2 * unit, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = PALETTE.label;
    ctx.fillText(name[index], x + r + 10 * unit, y - r - 6 * unit);
    ctx.globalAlpha = 1;
  }

  // The comet: a tail that points away from the sun and stretches as it falls inward.
  place(PLANETS, now);
  const awayX = posX - sunX;
  const awayY = posY - sunY;
  const distance = Math.hypot(awayX, awayY) || 1;
  const tail = Math.min(240 * unit, (22 * scale) / distance);
  ctx.strokeStyle = PALETTE.comet;
  for (let layer = 0; layer < 3; layer++) {
    ctx.lineWidth = [9, 5, 2][layer] * unit;
    ctx.globalAlpha = [0.14, 0.28, 0.8][layer];
    ctx.beginPath();
    ctx.moveTo(posX, posY);
    ctx.lineTo(posX + (awayX / distance) * tail, posY + (awayY / distance) * tail);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(posX, posY, 3 * unit, 0, TAU);
  ctx.fill();

  // Sun.
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - glowRadius, sunY - glowRadius, glowRadius * 2, glowRadius * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 15 * unit * (1 + 0.03 * Math.sin(now * 1.3)), 0, TAU);
  ctx.fill();

  const hundredth = Math.floor(now * 100);
  if (hundredth !== shownHundredth) {
    shownHundredth = hundredth;
    yearsOut.textContent = `+${(hundredth / 100 / YEAR).toFixed(2).padStart(5, '0')} y`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
