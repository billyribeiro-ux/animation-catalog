/**
 * Mutoscope crank riffle swap. Clicking the brass button spins the hand crank; the card pad
 * riffles past the viewing aperture as a canvas-drawn flicker of cream cards while the card
 * counter races to the incoming number, then the new reel's card lands with a short
 * mechanical clamp and holds. A rewind button restores the first reel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CARD_START = 142;   // number stamped on the first reel's card
const CARD_END = 311;     // number stamped on the incoming card
const FLIPS = 46;         // card flips across the riffle
const RIFFLE_AT = 0.12;   // seconds after the click that the riffle starts
const RIFFLE_END = 1.58;  // seconds the riffle finishes and the card lands
const LAND_END = 1.9;     // seconds the clamp settle is done
const CRANK_TURNS = 4.2;  // crank revolutions
const CRANK_END = 1.7;    // seconds the crank takes to stop
// ---------------------------------------------------------------------------------------------

const machine = document.querySelector('.machine');
const aperture = document.querySelector('.aperture');
const canvas = document.querySelector('[data-riffle]');
const ctx = canvas.getContext('2d');
const rotor = document.querySelector('[data-rotor]');
const countEl = document.querySelector('[data-count]');
const reelEl = document.querySelector('[data-reel]');
const goBtn = document.querySelector('[data-go]');
const resetBtn = document.querySelector('[data-reset]');

const imgB = new Image();
imgB.src = '/assets/abstract-02.jpg';

let W = 2;
let H = 2;
function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, aperture.clientWidth);
  H = Math.max(2, aperture.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const frac = (v) => v - Math.floor(v);
const smooth = (t) => t * t * (3 - 2 * t);

function drawRiffle(p) {
  ctx.clearRect(0, 0, W, H);
  if (p <= 0.001 || p >= 1.1) return;
  const t = Math.min(p, 1);
  const fade = p <= 0.94 ? 1 : Math.max(0, 1 - (p - 0.94) / 0.1);
  const ga = (v) => {
    ctx.globalAlpha = fade * v;
  };

  // lamp-lit felt behind the pad
  ga(1);
  const felt = ctx.createRadialGradient(W * 0.5, H * 0.36, H * 0.1, W * 0.5, H * 0.5, H);
  felt.addColorStop(0, 'rgba(99, 64, 31, 0.6)');
  felt.addColorStop(1, 'rgba(10, 6, 3, 0.82)');
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, W, H);

  // the incoming card surfaces behind the riffle as it approaches
  const reveal = smooth(Math.max(0, (t - 0.5) / 0.5));
  if (reveal > 0 && imgB.complete && imgB.naturalWidth) {
    ga(0.3 + 0.5 * reveal);
    const s = Math.max(W / imgB.naturalWidth, H / imgB.naturalHeight);
    const dw = imgB.naturalWidth * s;
    const dh = imgB.naturalHeight * s;
    ctx.drawImage(imgB, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  // the riffle: a fan of cards flipping right-to-left past the spine
  ga(1);
  const spine = W * 0.5;
  const span = W * 0.46;
  for (let k = 0; k < 5; k++) {
    const phase = frac(t * FLIPS + k / 5);
    const c = Math.cos(Math.PI * phase);
    const wCard = Math.abs(span * c);
    if (wCard < 4) continue;
    const x0 = Math.min(spine, spine + span * c);
    const y0 = H * 0.06;
    const hCard = H * 0.88;
    const shade = 1 - Math.abs(c);
    ctx.fillStyle = phase < 0.5 ? '#f2e6cb' : '#e4d2aa';
    ctx.beginPath();
    ctx.roundRect(x0, y0, wCard, hCard, Math.min(8, wCard * 0.3));
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 62, 24, 0.85)';
    const edgeX = c > 0 ? x0 + wCard - 3 : x0;
    ctx.fillRect(edgeX - 1, y0 + 4, 3, hCard - 8);
    ctx.fillStyle = `rgba(22, 11, 4, ${0.6 * shade})`;
    ctx.beginPath();
    ctx.roundRect(x0, y0, wCard, hCard, Math.min(8, wCard * 0.3));
    ctx.fill();
  }

  // loose cards tumbling across the aperture
  for (let k = 0; k < 4; k++) {
    const u = frac(t * 3.2 + k * 0.27);
    const x = W * (1.05 - 1.1 * u);
    const y = H * (0.16 + 0.5 * frac(k * 0.41 + t * 0.8));
    const a = (frac(k * 0.63) - 0.5) * 1.6 + u * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ga(0.92);
    ctx.fillStyle = 'rgba(238, 222, 188, 0.92)';
    ctx.beginPath();
    ctx.roundRect(-34, -24, 68, 48, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 62, 24, 0.8)';
    ctx.fillRect(-34, -24, 68, 4);
    ctx.restore();
  }

  // speed streaks
  ga(1);
  ctx.strokeStyle = 'rgba(255, 226, 170, 0.18)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 5; k++) {
    const u = frac(t * 2.4 + k * 0.2);
    const y = H * (0.14 + 0.72 * frac(k * 0.37));
    const x = W * (1.1 - 1.3 * u);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + W * 0.22, y);
    ctx.stroke();
  }

  // flicker flash
  ga(0.05 + 0.06 * Math.abs(Math.sin(t * FLIPS * Math.PI)));
  ctx.fillStyle = 'rgb(255, 232, 190)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

const pad = (n) => String(Math.round(n)).padStart(4, '0');
const pass = { p: 0, count: CARD_START };

const tl = gsap.timeline({
  paused: true,
  onUpdate: () => {
    countEl.textContent = pad(pass.count);
    drawRiffle(pass.p);
  },
  onComplete: () => {
    goBtn.disabled = false;
  },
});

tl.to(pass, { p: 1, duration: RIFFLE_END - RIFFLE_AT, ease: 'none' }, RIFFLE_AT);
tl.to(pass, { p: 1.09, duration: LAND_END - RIFFLE_END, ease: 'power2.out' }, RIFFLE_END);
tl.to(pass, { count: CARD_END, duration: 1.35, ease: 'power1.out' }, RIFFLE_AT);
tl.to(rotor, { rotation: CRANK_TURNS * 360, svgOrigin: '158 120', duration: CRANK_END, ease: 'power3.out' }, 0.04);
tl.call(() => {
  machine.dataset.state = 'b';
  reelEl.textContent = '02';
}, null, RIFFLE_END);
tl.fromTo('.card-b', { scale: 0.985, y: 7 }, { scale: 1, y: 0, duration: 0.3, ease: 'power2.out' }, RIFFLE_END - 0.02);

function reset() {
  tl.pause(0);
  machine.dataset.state = 'a';
  reelEl.textContent = '01';
  pass.count = CARD_START;
  countEl.textContent = pad(pass.count);
  gsap.set('.card-b', { clearProps: 'transform' });
  drawRiffle(0);
  goBtn.disabled = false;
}

goBtn.addEventListener('click', () => {
  reset();
  goBtn.disabled = true;
  tl.restart();
});
resetBtn.addEventListener('click', reset);

window.addEventListener('resize', () => {
  sizeCanvas();
  drawRiffle(pass.p);
});
sizeCanvas();
drawRiffle(0);
