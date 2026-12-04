/**
 * Gravity-driven display letters. The letters of a word launch upward, tumble under
 * gravity, bounce on the floor and spring cleanly into their stacked slots; clicking
 * anywhere re-drops the word. Physics integrates in fixed wall-clock sub-steps so the
 * motion is identical however slow the frame rate gets.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'GRAVITY';
const GRAVITY = 2400; // px/s²
const UP_MIN = 620; // slowest launch, px/s upward
const UP_MAX = 1150; // fastest launch, px/s upward
const SIDE_MAX = 430; // max sideways launch, px/s
const SPIN_MAX = 9; // max tumble rate, rad/s
const BOUNCE = 0.38; // share of speed kept by the floor bounce
const SETTLE_TIME = 0.36; // seconds of the final spring into the slot
const STAGGER = 0.05; // seconds between launches
const FLOOR_Y = 0.8; // floor line, share of stage height
const SUBSTEP = 1 / 60; // physics sub-step
// -----------------------------------------------------------------------------------------------

const INK = [25, 21, 16];
const FLASH = [212, 72, 46];
const SHADOW = 'rgba(25, 21, 16, 0.16)';
const DISPLAY = '"Mona Sans Var", "Inter Var", system-ui, sans-serif';

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let size = 100;
let floorY = 0;
let letters = [];
let clock = 0;
let lastNow = 0;

const easeOutBack = (k) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const q = k - 1;
  return 1 + c3 * q * q * q + c1 * q * q;
};
const wrapAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

function build() {
  ctx.font = `900 100px ${DISPLAY}`;
  const chars = WORD.split('');
  const widths100 = chars.map((ch) => ctx.measureText(ch).width);
  const gap100 = 12;
  const total100 = widths100.reduce((a, b) => a + b, 0) + gap100 * (chars.length - 1);
  size = Math.min(((w * 0.86) / total100) * 100, h * 0.3);
  const scale = size / 100;
  const gap = gap100 * scale;
  const widths = widths100.map((m) => m * scale);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  floorY = h * FLOOR_Y;
  let cursor = (w - total) / 2;
  letters = chars.map((ch, i) => {
    const sx = cursor + widths[i] / 2;
    const sy = floorY - (i % 3) * 2 - 1;
    const srot = ((i % 5) - 2) * 0.022;
    cursor += widths[i] + gap;
    return {
      ch,
      halfW: widths[i] / 2,
      sx,
      sy,
      srot,
      x: sx,
      y: sy,
      rot: srot,
      vx: 0,
      vy: 0,
      vr: 0,
      mode: 'rest',
      wait: 0,
      st: 0,
      cx: 0,
      cy: 0,
      cr: 0,
      settledAt: -9,
    };
  });
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  build(); // resize returns every letter to its slot, cleanly
}

function launch(letter, delay) {
  letter.mode = 'wait';
  letter.wait = delay;
}

function burst() {
  letters.forEach((letter, i) => launch(letter, i * STAGGER + 0.01));
}

function step(dt) {
  clock += dt;
  for (const letter of letters) {
    if (letter.mode === 'wait') {
      letter.wait -= dt;
      if (letter.wait <= 0) {
        letter.mode = 'fly';
        letter.vx = (Math.random() - 0.5) * 2 * SIDE_MAX;
        letter.vy = -(UP_MIN + Math.random() * (UP_MAX - UP_MIN));
        letter.vr = (Math.random() - 0.5) * 2 * SPIN_MAX;
      }
    } else if (letter.mode === 'fly') {
      letter.vy += GRAVITY * dt;
      letter.x += letter.vx * dt;
      letter.y += letter.vy * dt;
      letter.rot += letter.vr * dt;
      const margin = letter.halfW + 8;
      if (letter.x < margin) {
        letter.x = margin;
        letter.vx = Math.abs(letter.vx) * 0.55;
      }
      if (letter.x > w - margin) {
        letter.x = w - margin;
        letter.vx = -Math.abs(letter.vx) * 0.55;
      }
      const top = size * 0.75;
      if (letter.y < top) {
        letter.y = top;
        letter.vy = Math.abs(letter.vy) * 0.4;
      }
      if (letter.y > floorY && letter.vy > 0) {
        if (letter.vy > 480) {
          letter.y = floorY;
          letter.vy = -letter.vy * BOUNCE;
          letter.vr *= -0.65;
        } else {
          letter.mode = 'settle';
          letter.st = 0;
          letter.cx = letter.x;
          letter.cy = letter.y;
          letter.cr = wrapAngle(letter.rot);
        }
      }
    } else if (letter.mode === 'settle') {
      letter.st += dt / SETTLE_TIME;
      const k = easeOutBack(Math.min(1, letter.st));
      letter.x = letter.cx + (letter.sx - letter.cx) * k;
      letter.y = letter.cy + (letter.sy - letter.cy) * k;
      letter.rot = letter.cr + (letter.srot - letter.cr) * k;
      if (letter.st >= 1) {
        letter.mode = 'rest';
        letter.x = letter.sx;
        letter.y = letter.sy;
        letter.rot = letter.srot;
        letter.settledAt = clock;
      }
    }
  }
}

function render() {
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(212, 72, 46, 0.85)';
  ctx.fillRect(w * 0.06, floorY + 10, w * 0.88, 2);

  ctx.font = `900 ${Math.round(size)}px ${DISPLAY}`;
  let settled = 0;
  for (const letter of letters) {
    if (letter.mode === 'rest') settled++;
    ctx.fillStyle = SHADOW;
    ctx.fillText(letter.ch, letter.x + size * 0.022, letter.y + size * 0.03);
    let color;
    const flash = Math.max(0, 1 - (clock - letter.settledAt) / 0.55);
    if (flash > 0) {
      const mix = 1 - flash;
      color = `rgb(${Math.round(FLASH[0] + (INK[0] - FLASH[0]) * mix)}, ${Math.round(
        FLASH[1] + (INK[1] - FLASH[1]) * mix
      )}, ${Math.round(FLASH[2] + (INK[2] - FLASH[2]) * mix)})`;
    } else {
      color = `rgb(${INK[0]}, ${INK[1]}, ${INK[2]})`;
    }
    ctx.fillStyle = color;
    ctx.fillText(letter.ch, letter.x, letter.y);
  }
  readout.textContent = `stack ${settled} / ${letters.length} · t ${clock.toFixed(1)} s`;
}

function frame(now) {
  const dt = Math.min(0.5, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  let rest = dt;
  while (rest > 0) {
    const s = Math.min(SUBSTEP, rest);
    step(s);
    rest -= s;
  }
  render();
  requestAnimationFrame(frame);
}

hero.addEventListener('click', burst);
new ResizeObserver(() => layout()).observe(hero);
document.fonts.ready.then(() => {
  layout();
  render();
  requestAnimationFrame(frame);
});
