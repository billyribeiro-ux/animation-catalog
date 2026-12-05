/**
 * Ball-bounce squash letters. A ball drops onto the first letter of the headline and hops
 * letter to letter; every landing squashes that letter (which elastically recovers while the
 * ball is in the air to the next one) and flashes it toward the accent colour. The whole run
 * is a pure function of a looping clock, so it warms up, loops and never settles.
 */
// --- Tunables ---------------------------------------------------------------------------------
const HOP = 0.3;          // seconds between landings
const DROP_T = 0.34;      // seconds of the opening drop onto the first letter
const TAIL = 1.15;        // seconds the ball idles on the last letter before the loop restarts
const SQUASH_IN = 0.08;   // seconds to reach full squash
const SQUASH_BACK = 0.62; // seconds of elastic recovery
const SQUASH = 0.52;      // scaleY at full squash
const HOP_HEIGHT = 0.72;  // hop height, in headline font-size units
const FLASH = 0.38;       // seconds the landing colour flash lasts
const BALL_R = 0.15;      // ball radius, in headline font-size units
const REST = [242, 234, 216]; // letter colour at rest
const HOT = [255, 181, 69];   // letter colour at the flash peak
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const h1 = document.querySelector('[data-word]');
const ball = document.querySelector('[data-ball]');
const ballShadow = document.querySelector('[data-ballshadow]');
const groundLine = document.querySelector('[data-ground]');
const readout = document.querySelector('[data-readout]');

const word = h1.textContent.trim();
h1.textContent = '';
const letters = [];
for (const ch of word) {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = ch;
  h1.appendChild(span);
  letters.push(span);
}

let centers = [];
let ground = 0;
let radius = 20;

function measure() {
  const box = field.getBoundingClientRect();
  ground = h1.getBoundingClientRect().bottom - box.top;
  centers = letters.map((el) => {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2 - box.left;
  });
  const fs = parseFloat(getComputedStyle(h1).fontSize);
  radius = fs * BALL_R;
  ball.style.width = ball.style.height = radius * 2 + 'px';
  ballShadow.style.height = radius * 0.6 + 'px';
  groundLine.style.top = ground + 'px';
  groundLine.style.left = '-6%';
  groundLine.style.right = '-6%';
}

const elastic = (t) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const LOOP = DROP_T + (word.length - 1) * HOP + TAIL;
const DROP_H = HOP_HEIGHT * 1.9;
let lastReadout = '';

function render(t) {
  const n = word.length;
  const hopH = HOP_HEIGHT * radius / BALL_R; // hop height in px, from the font size
  let x;
  let h;

  if (t < DROP_T) {
    // Opening drop onto the first letter, accelerating like a falling ball.
    const f = t / DROP_T;
    x = centers[0];
    h = hopH * DROP_H * (1 - f * f);
  } else if (t < DROP_T + (n - 1) * HOP) {
    // Parabolic hops from letter to letter.
    const j = Math.floor((t - DROP_T) / HOP);
    const f = (t - DROP_T - j * HOP) / HOP;
    x = centers[j] + (centers[j + 1] - centers[j]) * f;
    h = hopH * 4 * f * (1 - f);
  } else {
    // Idle: two decaying bounces on the last letter, then the ball fades before the restart.
    const s = t - (DROP_T + (n - 1) * HOP);
    x = centers[n - 1];
    h = hopH * 0.3 * Math.abs(Math.sin((s * Math.PI) / 0.34)) * Math.exp(-s * 1.6);
  }

  const fadeTail = TAIL - (t - (DROP_T + (n - 1) * HOP));
  const alpha = t < DROP_T + (n - 1) * HOP ? 1 : clamp01(fadeTail / 0.22);
  ball.style.opacity = alpha;
  ballShadow.style.opacity = alpha * 0.9;

  // Squash the ball around its landings.
  const nearestLand = DROP_T + Math.round((t - DROP_T) / HOP) * HOP;
  const near = Math.abs(t - nearestLand);
  const ballSy = near < 0.05 ? 1 - 0.3 * (1 - near / 0.05) : 1;
  const y = ground - radius - h;
  ball.style.transform =
    'translate(' + (x - radius) + 'px, ' + (y - radius * 0.2) + 'px) scaleY(' + ballSy + ')';

  const hover = Math.min(1, h / hopH);
  const sw = radius * 2.2 * (1 - 0.5 * hover);
  ballShadow.style.width = sw + 'px';
  ballShadow.style.left = x - sw / 2 + 'px';
  ballShadow.style.top = ground - radius * 0.28 + 'px';

  letters.forEach((el, i) => {
    const land = DROP_T + i * HOP;
    const s = t - land;
    let sy;
    if (s <= 0) sy = 1;
    else if (s < SQUASH_IN) sy = 1 - (1 - SQUASH) * (s / SQUASH_IN);
    else if (s < SQUASH_IN + SQUASH_BACK) sy = SQUASH + (1 - SQUASH) * elastic((s - SQUASH_IN) / SQUASH_BACK);
    else sy = 1;
    const sx = 1 + (1 - sy) * 0.68;
    el.style.transform = 'scaleY(' + sy.toFixed(4) + ') scaleX(' + sx.toFixed(4) + ')';
    const flash = s < 0 || s > FLASH ? 0 : 1 - s / FLASH;
    const mixColor = REST.map((c, k) => Math.round(c + (HOT[k] - c) * flash));
    el.style.color = 'rgb(' + mixColor[0] + ',' + mixColor[1] + ',' + mixColor[2] + ')';
  });

  const hopIndex = Math.min(n, Math.max(1, Math.round((t - DROP_T) / HOP) + 1));
  const label = 'HOP ' + String(hopIndex).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
  if (label !== lastReadout) {
    readout.textContent = label;
    lastReadout = label;
  }
}

document.fonts.ready.then(() => {
  measure();
  const frame = (now) => {
    render((now / 1000) % LOOP);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});

window.addEventListener('resize', measure);
