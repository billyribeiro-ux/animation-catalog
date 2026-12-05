/**
 * Genie smoke pour transition.
 *
 * Clicking the lamp rocks the brass and pours a bright coil of smoke from the spout. The
 * coil blooms into a rolling fog bank that sweeps across the view and thickens until it
 * veils the page; the views are exchanged beneath the veil, and the next room condenses
 * as the fog lifts and thins. The last wisp is gone well before the new view settles.
 *
 * The whole pour is deterministic: the puff schedule is fixed at click time and every
 * puff's position, size and alpha are analytic functions of its age, so the bank reads
 * the same even when the shared gate renders at a few frames per second.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POUR_STOP = 1;           // seconds the spout keeps pouring fresh smoke
const RATE = 330;              // puffs per second while pouring
const RISE = 300;              // px/s the coil rises off the spout
const BLOOM_AT = 0.4;          // puff age at which it leaves the coil and joins the bank
const DRIFT = 700;             // px/s the bank spreads as it rolls across the view
const PUFF_ALPHA = 0.42;       // peak opacity of a single puff (the veil is the stack)
const PLATEAU = 0.68;          // fraction of its life a puff holds near full opacity
const LIFE_MAX = 1.55;         // lifetime of a puff born at the very start of the pour
const LIFE_MIN = 0.75;         // lifetime of a puff born at POUR_STOP, so none outlives the veil
const JET_COUNT = 10;          // extra-bright puffs that keep the spout coil lit
const JET_LIFE = 1.3;          // seconds the spout coil stays lit
const SINK_AT = 0.55;          // second the old view starts sinking into the thickening veil
const CONDENSE_AT = 1;         // second the next view starts condensing out of the lifting fog
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('#haze');
const ctx = canvas.getContext('2d');
const bazaarView = document.querySelector('.view--bazaar');
const vaultView = document.querySelector('.view--vault');
const lampSvg = document.querySelector('.lamp-svg');
const lampGlow = document.querySelector('.lamp-glow');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let cssW = 1;
let cssH = 1;

function layout() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cssW * DPR);
  canvas.height = Math.round(cssH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

// One self-shaded sprite built once: bright core, a defined mid, a darker rim that ends
// crisply — soft enough to blend into the bank, hard enough that the mass edge keeps
// visible curl instead of dissolving into a blur.
const puffSprite = (() => {
  const s = document.createElement('canvas');
  s.width = 96;
  s.height = 96;
  const c = s.getContext('2d');
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, 'rgba(228, 237, 248, 0.95)');
  g.addColorStop(0.5, 'rgba(198, 212, 230, 0.62)');
  g.addColorStop(0.78, 'rgba(130, 150, 176, 0.3)');
  g.addColorStop(0.94, 'rgba(130, 150, 176, 0.08)');
  g.addColorStop(1, 'rgba(130, 150, 176, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return s;
})();

const TAU = Math.PI * 2;
const puffs = [];
let active = false;
let clickT = -1;

function spoutPoint() {
  const box = lampSvg.getBoundingClientRect();
  return {
    x: box.left + (box.width * 36) / 200,
    y: box.top + (box.height * 34) / 130,
  };
}

// The whole pour is scheduled the moment the lamp is rubbed: every puff that will ever
// exist gets its birth second and its permanent character up front. Lifetimes shrink with
// birth time so every puff dies by POUR_STOP + LIFE_MIN and the veil leaves no residue.
function schedulePour() {
  puffs.length = 0;
  const sp = spoutPoint();
  const total = Math.round(RATE * POUR_STOP);
  for (let i = 0; i < total; i++) {
    const born = (i + Math.random()) / RATE;
    const life = LIFE_MIN + (1 - born / POUR_STOP) * (LIFE_MAX - LIFE_MIN);
    puffs.push({
      tb: born,
      x0: sp.x + (Math.random() - 0.5) * 12,
      y0: sp.y + (Math.random() - 0.5) * 10,
      life,
      // The bloom fans mostly upward with some strands sinking, all of it drifting
      // left across the text column. Speeds split in two: a little under half streak
      // wide and carry the leading edge off the far corner, the rest cluster close and
      // build the dense core the veil is made of.
      th: Math.PI * (0.75 + Math.random() * 0.63),
      sp: Math.random() < 0.55
        ? DRIFT * (0.22 + Math.random() * 0.42)
        : DRIFT * (0.72 + Math.random() * 0.82),
      ph: Math.random() * TAU,
      s0: 55 + Math.random() * 55,
    });
  }
  // The jet: a handful of extra-bright small puffs that keep the coil at the spout
  // itself lit for the whole pour, so the source of the smoke never reads as ambiguous.
  for (let i = 0; i < JET_COUNT; i++) {
    puffs.push({
      tb: (i / JET_COUNT) * POUR_STOP * 0.6,
      x0: sp.x + (Math.random() - 0.5) * 8,
      y0: sp.y + (Math.random() - 0.5) * 8,
      life: JET_LIFE,
      th: Math.PI * (0.8 + Math.random() * 0.4),
      sp: DRIFT * 0.22,
      ph: Math.random() * TAU,
      s0: 26 + Math.random() * 22,
      jet: true,
    });
  }
}

function draw(now) {
  if (!active) return;
  const t = now - clickT;
  ctx.clearRect(0, 0, cssW, cssH);
  let alive = false;

  ctx.globalCompositeOperation = 'source-over';
  for (const p of puffs) {
    const a = t - p.tb;
    if (a >= p.life) continue;
    alive = true;
    if (a < 0) continue; // scheduled, not yet born
    const fade = puffFade(p, a);
    ctx.globalAlpha = Math.min(1, fade * PUFF_ALPHA * (p.jet ? 1.9 : 1));
    const pos = puffAt(p, a);
    const s = puffSize(p, a);
    ctx.drawImage(puffSprite, pos.x - s / 2, pos.y - s / 2, s, s);
  }

  ctx.globalAlpha = 1;
  if (!alive) {
    // Every scheduled puff has lived and died: retire the pour entirely.
    active = false;
    puffs.length = 0;
    ctx.clearRect(0, 0, cssW, cssH);
  }
}

// Position is an analytic function of age: a tight wobbling coil rising off the spout
// until BLOOM_AT, then a wide drift joining the rolling bank.
function puffAt(p, a) {
  if (a < BLOOM_AT) {
    return {
      x: p.x0 + Math.sin(a * 8 + p.ph) * (3 + 12 * a),
      y: p.y0 - RISE * a,
    };
  }
  const b = a - BLOOM_AT;
  const bx = p.x0 + Math.sin(BLOOM_AT * 8 + p.ph) * (3 + 12 * BLOOM_AT);
  const by = p.y0 - RISE * BLOOM_AT;
  // Rising strands climb at full buoyancy; sinking ones are damped, so the bank lifts
  // off the page as it rolls. Each puff also curls on its own axis as it travels —
  // that curl is what keeps the bank's edge reading as tendrils of smoke rather than
  // a soft blurred blob.
  const climb = Math.sin(p.th) < 0 ? 1 : 0.45;
  const curlX = Math.sin(b * 4.2 + p.ph * 3) * (10 + b * 52);
  const curlY = Math.cos(b * 3.1 + p.ph * 2) * (8 + b * 34);
  return {
    x: bx + Math.cos(p.th) * p.sp * b + curlX,
    y: by + Math.sin(p.th) * p.sp * climb * b - 26 * b + curlY,
  };
}

// A puff fades in fast, holds near full opacity through PLATEAU of its life — that is
// what keeps the bank dense while it rolls — then thins away.
function puffFade(p, a) {
  const f = a / p.life;
  if (f < PLATEAU) return Math.min(1, a / (p.life * 0.14));
  return Math.max(0, 1 - (f - PLATEAU) / (1 - PLATEAU));
}

function puffSize(p, a) {
  return p.s0 * (1 + a * (p.jet ? 1.2 : 2.6));
}

function frame(nowMs) {
  draw(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const tl = gsap.timeline({ paused: true });
tl.to(lampSvg, { rotation: -8, xPercent: -3, transformOrigin: '70% 85%', duration: 0.45, ease: 'power2.out' }, 0)
  .to(lampSvg, { rotation: 0, xPercent: 0, duration: 0.75, ease: 'elastic.out(1, 0.45)' }, 0.45)
  .fromTo(lampGlow, { opacity: 0.9, scale: 1.25 }, { opacity: 1, scale: 1.05, duration: 0.7, ease: 'power2.out' }, 0)
  // The old view sinks into the thickening veil.
  .to(bazaarView, { autoAlpha: 0, scale: 0.96, yPercent: 6, duration: 0.45, ease: 'power2.in' }, SINK_AT)
  // The next room condenses as the fog lifts.
  .fromTo(
    vaultView,
    { autoAlpha: 0, scale: 1.05, yPercent: -2 },
    { autoAlpha: 1, scale: 1, yPercent: 0, duration: 0.6, ease: 'power2.out', immediateRender: false },
    CONDENSE_AT
  );

function resetViews() {
  gsap.set(bazaarView, { autoAlpha: 1, scale: 1, yPercent: 0 });
  gsap.set(vaultView, { autoAlpha: 0, scale: 1.05, yPercent: -2 });
}

function rub() {
  if (tl.isActive()) return;
  active = true;
  clickT = performance.now() / 1000;
  schedulePour();
  resetViews();
  tl.restart();
}

document.querySelector('.rub-btn').addEventListener('click', rub);
