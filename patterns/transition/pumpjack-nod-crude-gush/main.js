/**
 * Pumpjack crude gush. The click sets the crank spinning: the beam nods the horsehead, the
 * counterweight rocks through the middle still, then the well blows — a black crude column
 * gushes off the top of the frame while a petroleum flood rises with a wave edge and the new
 * view surfaces in its amber-on-crude palette. The flood never drains by itself; the back
 * button drills it away.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NOD_SPEED = 2.3; // crank revolutions per second while pumping
const BEAM_SWING = 9; // degrees the beam rides the crank
const REST_PHI = -0.95; // crank angle at rest, radians
const GUSH_AT = 0.85; // seconds after the click when the well blows
const GUSH_RISE = 0.5; // seconds for the column to reach full height
const FLOOD_AT = 1.05; // seconds after the click when the flood starts rising
const FLOOD_RISE = 0.73; // seconds for the flood to cover the frame
// ---------------------------------------------------------------------------------------------

const beamG = document.querySelector('[data-beam]');
const crankG = document.querySelector('[data-crank]');
const pin = document.querySelector('[data-pin]');
const pitman = document.querySelector('[data-pitman]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const viewB = document.querySelector('[data-viewb]');
const goBtn = document.querySelector('[data-go]');
const copyA = gsap.utils.toArray('[data-ac]');
const copyB = gsap.utils.toArray('[data-bk]');

const JACK = { right: 0.03, bottom: 0.09, w: 0.42, h: 0.58 };
const st = { phi: REST_PHI, gush: 0, flood: 0 };
let pumping = false;
let active = false;
let raf = 0;
let prev = 0;
let lastT = 0;
let W = 1;
let H = 1;
let sx = 1;
let sy = 1;
let WELL = [0, 0];
let PIVOT = [0, 0];
let CRANK = [0, 0];
let floodGrad = null;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sx = (JACK.w * W) / 600;
  sy = (JACK.h * H) / 520;
  const jx = W - (JACK.right + JACK.w) * W;
  const jy = H - (JACK.bottom + JACK.h) * H;
  const toWorld = (lx, ly) => [jx + lx * sx, jy + ly * sy];
  WELL = toWorld(111, 238);
  PIVOT = toWorld(330, 140);
  CRANK = toWorld(505, 400);
  floodGrad = ctx.createLinearGradient(0, H * 0.45, 0, H);
  floodGrad.addColorStop(0, '#161a20');
  floodGrad.addColorStop(1, '#0b0d10');
  if (!active) draw(lastT);
}

// One crank variable drives the whole linkage: the pin rides the crank, the pitman follows,
// and the beam angle swings with it, so the horsehead nods and the counterweight rocks.
function pose() {
  const theta = 4 - BEAM_SWING * Math.sin(st.phi);
  const tr = (theta * Math.PI) / 180;
  const pinX = 505 + 55 * Math.cos(st.phi);
  const pinY = 400 + 55 * Math.sin(st.phi);
  const tailX = 330 + 175 * Math.cos(tr) - 7 * Math.sin(tr);
  const tailY = 140 + 175 * Math.sin(tr) + 7 * Math.cos(tr);
  beamG.setAttribute('transform', 'rotate(' + theta.toFixed(2) + ' 330 140)');
  crankG.setAttribute('transform', 'rotate(' + ((st.phi * 180) / Math.PI).toFixed(2) + ' 505 400)');
  pin.setAttribute('cx', pinX.toFixed(1));
  pin.setAttribute('cy', pinY.toFixed(1));
  pitman.setAttribute('x1', tailX.toFixed(1));
  pitman.setAttribute('y1', tailY.toFixed(1));
  pitman.setAttribute('x2', pinX.toFixed(1));
  pitman.setAttribute('y2', pinY.toFixed(1));
}

const wob = (y, t) => Math.sin(y * 0.05 + t * 6) * 8;

function draw(t) {
  lastT = t;
  ctx.clearRect(0, 0, W, H);
  const [wx, wy] = WELL;
  if (st.gush > 0.001) {
    const colW = 90 * sx;
    const topY = wy - st.gush * (wy + 60);
    ctx.fillStyle = 'rgba(10, 12, 14, 0.96)';
    ctx.beginPath();
    ctx.moveTo(wx, wy + 10);
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const y = wy + (topY - wy) * (i / steps);
      const half = (colW / 2) * (1 - 0.22 * (i / steps)) + wob(y, t);
      ctx.lineTo(wx - half, y);
    }
    for (let i = steps; i >= 0; i--) {
      const y = wy + (topY - wy) * (i / steps);
      const half = (colW / 2) * (1 - 0.22 * (i / steps)) + wob(y + 40, t * 1.2);
      ctx.lineTo(wx + half, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(wx + wob(topY, t * 1.3), Math.max(topY, -40), 52 + 16 * Math.sin(t * 7), 20, 0, 0, Math.PI * 2);
    ctx.fill();
    if (st.flood < 0.9) {
      for (let i = 0; i < 12; i++) {
        const ph = (t * 0.8 + i / 12) % 1;
        const dir = i % 2 ? 1 : -1;
        ctx.beginPath();
        ctx.arc(wx + dir * (26 + ph * 190), topY + 30 + ph * ph * 300 - ph * 140, 4.5 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (st.flood > 0.001) {
    const edge = H * (1 - st.flood * 1.04);
    const edgeY = (x) => edge + Math.sin(x * 0.011 + t * 2.1) * 12 + Math.sin(x * 0.023 - t * 1.4) * 7;
    ctx.fillStyle = floodGrad;
    ctx.beginPath();
    ctx.moveTo(0, edgeY(0));
    for (let x = 32; x <= W + 32; x += 32) ctx.lineTo(x, edgeY(x));
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 170, 64, 0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, edgeY(0));
    for (let x = 32; x <= W + 32; x += 32) ctx.lineTo(x, edgeY(x));
    ctx.stroke();
  }
}

function frame(now) {
  if (!active) return;
  const t = now / 1000;
  let dt = prev ? Math.min(0.25, t - prev) : 0.016;
  prev = t;
  if (pumping) {
    const step = 1 / 120;
    let acc = dt;
    while (acc > 0) {
      st.phi += (NOD_SPEED * Math.PI * 2 * Math.min(step, acc));
      acc -= step;
    }
  }
  pose();
  draw(t);
  if (st.flood >= 0.995) {
    active = false;
    return;
  }
  raf = requestAnimationFrame(frame);
}

function startLoop() {
  if (active) return;
  active = true;
  prev = 0;
  raf = requestAnimationFrame(frame);
}

function stopPumping() {
  pumping = false;
  const full = Math.PI * 2;
  const laps = Math.ceil((st.phi - REST_PHI) / full);
  gsap.to(st, { phi: REST_PHI + laps * full, duration: 0.5, ease: 'power2.out' });
}

gsap.set(viewB, { autoAlpha: 0 });
gsap.set(copyB, { autoAlpha: 0, y: 26 });
pose();
layout();

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
tl.add(() => {
  pumping = true;
  startLoop();
}, 0);
tl.to(goBtn, { autoAlpha: 0, duration: 0.2 }, 0);
tl.to(copyA, { autoAlpha: 0, y: -18, duration: 0.35, stagger: 0.05, ease: 'power1.in' }, 0.02);
tl.add(stopPumping, 0.98);
tl.to(st, { gush: 1, duration: GUSH_RISE, ease: 'power2.out' }, GUSH_AT);
tl.to(st, { flood: 1, duration: FLOOD_RISE, ease: 'power1.inOut' }, FLOOD_AT);
tl.to(viewB, { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, 1.45);
tl.to(copyB, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.045, ease: 'power2.out' }, 1.48);

document.querySelector('[data-go]').addEventListener('click', () => {
  tl.timeScale(1);
  tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  startLoop();
  gsap.to(st, { flood: 0, duration: 0.85, ease: 'power2.in' });
  gsap.to(st, { gush: 0, duration: 0.3, ease: 'power1.out' });
  gsap.to(viewB, { autoAlpha: 0, duration: 0.35, ease: 'power1.in' });
  gsap.to(copyB, { autoAlpha: 0, y: 20, duration: 0.3, stagger: 0.04, ease: 'power1.in' });
  gsap.to(copyA, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.05, ease: 'power2.out', delay: 0.45 });
  gsap.to(goBtn, { autoAlpha: 1, duration: 0.4, delay: 0.55 });
});

window.addEventListener('resize', layout);
