/**
 * Slack run-in. A freight consist is drawn in side view on a canvas; scroll progress is the
 * throttle. Each coupler's slack is taken up when a travelling wave reaches it, so the gaps
 * between cars stretch one after another until the train runs taut and the rear pair stands
 * compressed. Ties, wheels, smoke and the milepost all read off the same progress, so the
 * page settles the instant the scroll does.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const NOSE_X = 64; // left edge of the locomotive
const LOCO_LEN = 230;
const CARS = 6;
const CAR_LEN = 132;
const CAR_TOP = 398;
const CAR_BOT = 568;
const RAIL_Y = 646;
const GAP_MIN = 8; // bunched coupler gap, px
const GAP_MAX = 24; // stretched coupler gap, px
const REAR_GAP = 3; // the braked rear pair compresses to this
const WAVE_STEP = 0.13; // progress between successive couplers taking slack
const WAVE_RISE = 0.26; // progress one coupler takes to run out
const SPIN = 9; // wheel radians across the full scroll
const TIE_RUN = 240; // px the ties travel across the full scroll
const TIE_SPACE = 46;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const beats = [...document.querySelectorAll('[data-beat]')];
let W = 2;
let H = 2;
let dpr = 1;

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};
const hash = (x) => {
  const s = Math.sin(x * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

function wheel(x, y, r, rot) {
  ctx.fillStyle = '#0a0d14';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#454b59';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 4; k++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r + 3);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#454b59';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawLoco(x, p) {
  ctx.fillStyle = '#0d1017';
  ctx.fillRect(x + 10, 556, 212, 22);
  ctx.fillStyle = '#12151d';
  ctx.beginPath();
  ctx.roundRect(x + 28, 392, 168, 164, 22);
  ctx.fill();
  ctx.fillStyle = '#161a24';
  ctx.beginPath();
  ctx.roundRect(x + 168, 396, 62, 160, 16);
  ctx.fill();
  ctx.strokeStyle = '#2e3542';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + 216, 470, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#10141d';
  ctx.beginPath();
  ctx.moveTo(x + 186, 392);
  ctx.lineTo(x + 190, 352);
  ctx.lineTo(x + 210, 352);
  ctx.lineTo(x + 214, 392);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x + 182, 344, 32, 10);
  ctx.fillStyle = '#171b26';
  ctx.beginPath();
  ctx.ellipse(x + 120, 394, 16, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#12151d';
  ctx.fillRect(x + 12, 340, 76, 220);
  ctx.fillStyle = '#1a2030';
  ctx.fillRect(x + 6, 332, 88, 10);
  ctx.fillStyle = 'rgba(244, 180, 94, 0.9)';
  ctx.fillRect(x + 26, 358, 44, 44);
  ctx.strokeStyle = 'rgba(200, 205, 220, 0.14)';
  ctx.lineWidth = 1.5;
  for (const bx of [70, 110, 150]) {
    ctx.beginPath();
    ctx.moveTo(x + bx, 396);
    ctx.lineTo(x + bx, 552);
    ctx.stroke();
  }
  ctx.fillStyle = '#1a1f2b';
  ctx.fillRect(x + 222, 374, 24, 22);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(x + 244, 385, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#04060b';
  ctx.fillRect(x + 8, 576, 12, 16);
  ctx.fillRect(x + 236, 576, 12, 16);
  ctx.strokeStyle = 'rgba(226, 138, 84, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 6, 333);
  ctx.lineTo(x + 94, 333);
  ctx.stroke();
  wheel(x + 70, 618, 28, p * SPIN);
  wheel(x + 160, 618, 28, p * SPIN + 0.4);
  wheel(x + 216, 630, 16, p * SPIN * 1.4);
}

function drawCar(x, i, p) {
  ctx.fillStyle = '#10131d';
  ctx.fillRect(x, CAR_TOP, CAR_LEN, CAR_BOT - CAR_TOP);
  ctx.fillStyle = '#1a2030';
  ctx.fillRect(x - 4, CAR_TOP - 8, CAR_LEN + 8, 10);
  ctx.strokeStyle = 'rgba(226, 138, 84, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, CAR_TOP + 1);
  ctx.lineTo(x + CAR_LEN, CAR_TOP + 1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200, 205, 220, 0.1)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(x + 6, CAR_TOP + k * 40);
    ctx.lineTo(x + CAR_LEN - 6, CAR_TOP + k * 40);
    ctx.stroke();
  }
  if (i % 2 === 0) {
    ctx.fillStyle = '#0a0d15';
    ctx.fillRect(x + 44, CAR_TOP + 14, 44, 132);
    ctx.fillStyle = 'rgba(244, 180, 94, 0.85)';
    ctx.fillRect(x + 60, CAR_TOP + 26, 12, 108);
  } else {
    ctx.fillStyle = 'rgba(244, 180, 94, 0.7)';
    ctx.fillRect(x + 20, CAR_TOP + 24, 16, 20);
    ctx.fillRect(x + CAR_LEN - 36, CAR_TOP + 24, 16, 20);
  }
  wheel(x + 33, 627, 17, p * SPIN * (1 + i * 0.12) + i * 0.8);
  wheel(x + 99, 627, 17, p * SPIN * (1 + i * 0.12) + i * 0.8 + 0.5);
}

function draw(p) {
  const ws = [];
  const gaps = [];
  for (let i = 0; i < CARS; i++) {
    const w = smooth((p - i * WAVE_STEP) / WAVE_RISE);
    ws.push(w);
    gaps.push(i === CARS - 1 ? lerp(GAP_MIN, REAR_GAP, w) : lerp(GAP_MIN, GAP_MAX, w));
  }
  const taut = ws.filter((w) => w > 0.97).length;

  const ux = [NOSE_X];
  let x = NOSE_X + LOCO_LEN;
  for (let i = 0; i < CARS; i++) {
    ux.push(x + gaps[i]);
    x = ux[i + 1] + CAR_LEN;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = Math.min(W / 1280, H / 720);
  const ox = (W - 1280 * s) / 2;
  const oy = (H - 720 * s) / 2;
  ctx.fillStyle = '#10121d';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  // Dusk sky and ground.
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#141828');
  sky.addColorStop(0.42, '#312b45');
  sky.addColorStop(0.72, '#6e4038');
  sky.addColorStop(1, '#c97a40');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, 1320, 582);
  const glow = ctx.createLinearGradient(0, 470, 0, 560);
  glow.addColorStop(0, 'rgba(255, 170, 90, 0)');
  glow.addColorStop(1, 'rgba(255, 170, 90, 0.34)');
  ctx.fillStyle = glow;
  ctx.fillRect(-20, 470, 1320, 92);
  for (let i = 0; i < 46; i++) {
    ctx.globalAlpha = 0.25 + hash(i * 5.3) * 0.4;
    ctx.fillStyle = '#dfe3ee';
    ctx.fillRect(hash(i * 3.7) * 1280, hash(i * 9.1) * 240, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#241f30';
  ctx.beginPath();
  ctx.moveTo(-20, 560);
  for (let px = 0; px <= 1280; px += 64) ctx.lineTo(px, 512 + hash(px) * 26);
  ctx.lineTo(1300, 560);
  ctx.closePath();
  ctx.fill();
  const gr = ctx.createLinearGradient(0, 560, 0, 720);
  gr.addColorStop(0, '#2a2334');
  gr.addColorStop(1, '#10121a');
  ctx.fillStyle = gr;
  ctx.fillRect(-20, 560, 1320, 162);
  const off = (p * TIE_RUN) % TIE_SPACE;
  ctx.fillStyle = '#2e2740';
  for (let tx = -TIE_SPACE; tx < 1320; tx += TIE_SPACE) ctx.fillRect(tx - off, 650, 26, 7);
  ctx.fillStyle = 'rgba(214, 140, 88, 0.75)';
  ctx.fillRect(-20, 644, 1320, 4);
  ctx.fillStyle = 'rgba(120, 90, 70, 0.35)';
  ctx.fillRect(-20, 656, 1320, 2);
  for (let k = 0; k < 3; k++) {
    const px = ((((k * 520 - p * 880) % 1560) + 1560) % 1560) - 140;
    if (px > -30 && px < 1310) {
      ctx.strokeStyle = '#0d1019';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, 350);
      ctx.lineTo(px, 560);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px - 26, 366);
      ctx.lineTo(px + 26, 366);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 20, 384);
      ctx.lineTo(px + 20, 384);
      ctx.stroke();
    }
  }
  const mx = 1180 - p * 1060;
  if (mx > 70 && mx < 1210) {
    ctx.fillStyle = '#cfc4ae';
    ctx.fillRect(mx - 7, 596, 14, 48);
    ctx.fillStyle = '#b04a2e';
    ctx.fillRect(mx - 7, 596, 14, 12);
  }

  // Headlamp beam ahead of the locomotive.
  const bx = NOSE_X + LOCO_LEN + 16;
  const beam = ctx.createLinearGradient(bx, 380, bx + 260, 640);
  beam.addColorStop(0, 'rgba(255, 205, 140, 0.32)');
  beam.addColorStop(1, 'rgba(255, 205, 140, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(bx, 380);
  ctx.lineTo(bx + 260, 640);
  ctx.lineTo(bx + 260, 520);
  ctx.lineTo(bx, 396);
  ctx.closePath();
  ctx.fill();

  // Exhaust, trailing back over the roofs (held cores so each puff reads).
  for (let j = 0; j < 26; j++) {
    const birth = -0.12 + j * 0.045;
    if (p > birth) {
      const age = Math.min(4, (p - birth) * 3);
      const px = 264 - age * 46;
      const py = Math.max(128, 348 - age * 56);
      const r = 7 + age * 3.6;
      const a = (1 - age / 4) * 0.55;
      ctx.fillStyle = `rgba(186, 190, 204, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(214, 217, 228, ${(a * 0.75).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px - r * 0.2, py - r * 0.2, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The consist: coupler bar first, then each car.
  drawLoco(NOSE_X, p);
  for (let i = 0; i < CARS; i++) {
    const pr = i === 0 ? NOSE_X + LOCO_LEN : ux[i] + CAR_LEN;
    const nl = ux[i + 1];
    ctx.fillStyle = '#04060b';
    ctx.fillRect(pr - 2, 588, nl - pr + 4, 6);
    ctx.fillRect(pr - 2, 576, 12, 16);
    ctx.fillRect(nl - 10, 576, 12, 16);
    drawCar(nl, i, p);
  }

  // The coupler currently taking its slack.
  const wi = ws.findIndex((w, i) => i < CARS - 1 && w > 0.03 && w < 0.97);
  if (wi >= 0) {
    const mid = ((wi === 0 ? NOSE_X + LOCO_LEN : ux[wi] + CAR_LEN) + ux[wi + 1]) / 2;
    ctx.strokeStyle = '#ffb37a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mid, 614, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mid, 625);
    ctx.lineTo(mid, 638);
    ctx.stroke();
  }

  ctx.restore();
  return { taut };
}

function render(p) {
  const { taut } = draw(p);
  chip.textContent = taut + '/6';
  const active = p < 0.28 ? 0 : p < 0.72 ? 1 : 2;
  beats.forEach((el, i) => el.classList.toggle('on', i === active));
}

let current = 0;
ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    current = self.progress;
    render(current);
  },
});
layout();
render(0);
window.addEventListener('resize', () => {
  layout();
  render(current);
});
document.fonts.ready.then(() => render(current));
