/**
 * Sprung floor elastic rebound. Clicking DROP THE ENSEMBLE sends five dancers down in
 * unison; they land together, the whole page dips as the sprung deck sags, props bounce
 * and rock, and the deck rebounds to stillness carrying the new page. The dip is a value
 * shared by the world wrapper and the canvas, so copy, poster, deck, dancers and props all
 * sink and spring as one. A reset button clears the floor again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FALL_AT = 0.1;     // seconds after the click that the dancers drop
const LAND_AT = 0.62;    // seconds they land in unison
const DIP = 40;          // px the whole page sinks at full sag (at 720p scale)
const BOW = 22;          // extra sag of the deck line under the dancers
const HOLD_DIP = 1.28;   // seconds the deck stays at full sag before it rebounds
const SETTLE_END = 2.0;  // seconds the rebound is fully still
// ---------------------------------------------------------------------------------------------

const hall = document.querySelector('.hall');
const world = document.querySelector('.world');
const box = document.querySelector('.hall');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const dipEl = document.querySelector('[data-dip]');
const goBtn = document.querySelector('[data-go]');
const resetBtn = document.querySelector('[data-reset]');
const bandK = document.querySelector('[data-band-k]');
const bandS = document.querySelector('[data-band-s]');

let W = 2;
let H = 2;
let unit = 1;
function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, box.clientWidth);
  H = Math.max(2, box.clientHeight);
  unit = H / 720;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const INK = '#161009';
const FRONT = [
  { x: 0.46, feet: 645, h: 278, skirt: true },
  { x: 0.64, feet: 652, h: 286, skirt: false },
  { x: 0.82, feet: 640, h: 268, skirt: true },
];
const BACK = [
  { x: 0.55, feet: 560, h: 212, skirt: false },
  { x: 0.75, feet: 568, h: 218, skirt: true },
];

function dancer(d, drop, crouch, arm) {
  const x = d.x * W;
  const feet = d.feet * unit - (1 - drop) * (d.feet * unit + 90 * unit);
  const h = d.h * unit;
  const c = crouch;
  const hipY = feet - h * (0.5 - 0.15 * c);
  const shY = hipY - h * (0.3 - 0.08 * c);
  const headR = h * 0.064;
  const headY = shY - h * (0.085 + 0.02 * c);
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (d.skirt) {
    const kneeY = (hipY + feet) / 2 + h * 0.03 * c;
    ctx.beginPath();
    ctx.moveTo(x - h * 0.11, hipY - h * 0.02);
    ctx.lineTo(x - h * (0.15 + 0.02 * c), kneeY + h * 0.06);
    ctx.lineTo(x + h * (0.15 + 0.02 * c), kneeY + h * 0.06);
    ctx.lineTo(x + h * 0.11, hipY - h * 0.02);
    ctx.closePath();
    ctx.fill();
  }
  ctx.lineWidth = h * 0.07;
  for (const s of [-1, 1]) {
    const footX = x + s * h * 0.1;
    const kneeX = x + s * h * (0.055 + 0.05 * c);
    const kneeY = (hipY + feet) / 2 + h * 0.035 * c;
    ctx.beginPath();
    ctx.moveTo(x + s * h * 0.025, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, feet);
    ctx.stroke();
  }
  ctx.lineWidth = h * 0.17;
  ctx.beginPath();
  ctx.moveTo(x, hipY - h * 0.01);
  ctx.lineTo(x, shY);
  ctx.stroke();
  ctx.lineWidth = h * 0.062;
  for (const s of [-1, 1]) {
    const handX = x + s * h * (0.16 + 0.17 * arm);
    const handY = shY - h * (0.02 + 0.3 * arm);
    const elbowX = x + s * h * (0.13 + 0.03 * arm);
    const elbowY = shY + h * (0.03 - 0.08 * arm);
    ctx.beginPath();
    ctx.moveTo(x + s * h * 0.06, shY + h * 0.01);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(handX, handY);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, headY, headR, 0, Math.PI * 2);
  ctx.fill();
}

function drawHat(x, base, up, tilt) {
  const y = base - up * 52 * unit;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 0, 36 * unit, 7 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-23 * unit, -52 * unit, 46 * unit, 54 * unit, 6 * unit);
  ctx.fill();
  ctx.fillStyle = '#8a4a1e';
  ctx.fillRect(-23 * unit, -16 * unit, 46 * unit, 8 * unit);
  ctx.restore();
}

function drawDrum(x, base, angle) {
  const r = 42 * unit;
  ctx.save();
  ctx.translate(x, base - r * 0.62);
  ctx.rotate(angle);
  ctx.fillStyle = '#d9c9a4';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a24';
  ctx.lineWidth = 6 * unit;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(35, 20, 8, 0.55)';
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8a5a24';
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    ctx.fillRect(Math.cos(a) * r - 4 * unit, Math.sin(a) * r - 4 * unit, 8 * unit, 8 * unit);
  }
  ctx.restore();
}

function drawCello(x, base, angle) {
  ctx.save();
  ctx.translate(x, base);
  ctx.rotate(angle);
  ctx.fillStyle = '#241509';
  ctx.beginPath();
  ctx.ellipse(0, -70 * unit, 30 * unit, 72 * unit, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#241509';
  ctx.lineWidth = 6 * unit;
  ctx.beginPath();
  ctx.moveTo(-4 * unit, -138 * unit);
  ctx.lineTo(-20 * unit, -236 * unit);
  ctx.stroke();
  ctx.fillStyle = '#241509';
  ctx.beginPath();
  ctx.arc(-22 * unit, -240 * unit, 7 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 205, 140, 0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, -70 * unit, 30 * unit, 72 * unit, -0.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawFloor(bow) {
  const jBase = H * 0.56;
  const bell = (x) => Math.exp(-(((x / W - 0.55) / 0.17) ** 2));
  const j = (x) => jBase + bow * bell(x);
  const wood = ctx.createLinearGradient(0, jBase, 0, H);
  wood.addColorStop(0, '#a5713d');
  wood.addColorStop(0.5, '#7c4f26');
  wood.addColorStop(1, '#573719');
  ctx.beginPath();
  ctx.moveTo(0, j(0));
  for (let x = 32; x <= W + 32; x += 32) ctx.lineTo(Math.min(x, W), j(Math.min(x, W)));
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 10, 3, 0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, j(0));
  for (let x = 32; x <= W + 32; x += 32) ctx.lineTo(Math.min(x, W), j(Math.min(x, W)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(43, 24, 8, 0.5)';
  ctx.lineWidth = 2;
  for (let k = 1; k <= 6; k++) {
    const off = Math.pow(k / 6, 1.5) * (H - jBase);
    ctx.beginPath();
    ctx.moveTo(0, j(0) + off);
    for (let x = 32; x <= W + 32; x += 32) ctx.lineTo(Math.min(x, W), j(Math.min(x, W)) + off);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
  for (let x = 90; x < W; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, j(x) + 10);
    ctx.lineTo(x + (x - W / 2) * 0.06, H);
    ctx.stroke();
  }
  const sheen = ctx.createRadialGradient(W * 0.5, H * 0.72, 20, W * 0.5, H * 0.72, W * 0.45);
  sheen.addColorStop(0, 'rgba(255, 214, 150, 0.13)');
  sheen.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, jBase, W, H - jBase);
}

function render() {
  const dip = state.dip;
  const bow = state.bow;
  ctx.clearRect(0, 0, W, H);
  drawFloor(bow);
  for (const d of BACK) dancer(d, state.drop, state.crouch, state.arm);
  drawCello(W * 0.955, 655 * unit + dip, -0.06 + state.rockAng);
  drawDrum(W * 0.885, 640 * unit + dip, state.drumAng);
  for (const d of FRONT) dancer(d, state.drop, state.crouch, state.arm);
  drawHat(W * 0.55, 660 * unit + dip, state.hatU, -0.38 * state.hatU + 0.1 * state.hatRest);
  dipEl.textContent = String(Math.round(dip / unit));
}

// rockAng and drumAng are decaying wobbles seeded at the landing.
const state = {
  dip: 0, bow: 0, drop: 0, crouch: 0.35, arm: 1,
  hatU: 0, hatRest: 0, rock: 1, rockAng: 0, drumAng: 0,
};

const tl = gsap.timeline({
  paused: true,
  onUpdate: render,
});
tl.to(state, { drop: 1, duration: LAND_AT - FALL_AT, ease: 'power2.in' }, FALL_AT);
tl.set(state, { crouch: 1 }, LAND_AT);
tl.to(state, { crouch: 0.14, arm: 0.16, duration: 0.85, ease: 'power2.out' }, 0.95);
tl.fromTo(state, { rockAng: 0.05 }, { rockAng: -0.02, duration: 1.15, ease: 'power2.out', immediateRender: false }, LAND_AT);
tl.fromTo(state, { drumAng: 0.16 }, { drumAng: -0.05, duration: 1.2, ease: 'elastic.out(1, 0.45)', immediateRender: false }, LAND_AT);
tl.to(state, { dip: DIP * unit, bow: BOW * unit, duration: 0.44, ease: 'power3.out' }, LAND_AT);
tl.to(state, { dip: 0, bow: 0, duration: SETTLE_END - HOLD_DIP, ease: 'elastic.out(1, 0.55)' }, HOLD_DIP);
tl.to(state, { hatU: 1, duration: 0.26, ease: 'power2.out' }, LAND_AT + 0.02);
tl.to(state, { hatU: 0, duration: 0.3, ease: 'power2.in' }, 0.92);
tl.to(state, { hatU: 0.28, duration: 0.16, ease: 'power2.out' }, 1.24);
tl.to(state, { hatU: 0, duration: 0.2, ease: 'power2.in' }, 1.4);
tl.to(state, { hatRest: 1, duration: 0.3 }, 1.62);
tl.to('.copy-a', { autoAlpha: 0, y: -14, duration: 0.28, ease: 'power2.in' }, 0.72);
tl.fromTo('.copy-b', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0.9);
tl.to('.ph-a', { autoAlpha: 0, duration: 0.35, ease: 'power1.inOut' }, 0.55);
tl.to('.ph-b', { autoAlpha: 1, duration: 0.4, ease: 'power1.inOut' }, 0.6);
tl.call(() => {
  bandK.textContent = 'Tonight · sold out';
  bandS.textContent = 'Showcase, begun';
}, null, 0.8);
tl.call(() => {
  hall.dataset.state = 'b';
  goBtn.disabled = false;
}, null, SETTLE_END + 0.02);

function reset() {
  tl.pause(0);
  hall.dataset.state = 'a';
  bandK.textContent = 'Season poster';
  bandS.textContent = 'Winter programme';
  gsap.set('.copy-a', { clearProps: 'opacity,visibility,transform' });
  gsap.set('.copy-b', { autoAlpha: 0, y: 16 });
  gsap.set('.ph-a', { clearProps: 'opacity' });
  gsap.set('.ph-b', { autoAlpha: 0 });
  gsap.set(world, { clearProps: 'y' });
  Object.assign(state, {
    dip: 0, bow: 0, drop: 0, crouch: 0.35, arm: 1,
    hatU: 0, hatRest: 0, rock: 1, rockAng: 0, drumAng: 0,
  });
  render();
  goBtn.disabled = false;
}

goBtn.addEventListener('click', () => {
  reset();
  goBtn.disabled = true;
  tl.restart();
});
resetBtn.addEventListener('click', reset);

// The whole page shares the deck's dip, so the wrapper sinks with the canvas.
tl.to(world, { y: DIP * unit, duration: 0.44, ease: 'power3.out' }, LAND_AT);
tl.to(world, { y: 0, duration: SETTLE_END - HOLD_DIP, ease: 'elastic.out(1, 0.55)' }, HOLD_DIP);

window.addEventListener('resize', () => {
  sizeCanvas();
  render();
});
sizeCanvas();
render();
