/**
 * Chorus kickline leg sweep. A line of top-hatted silhouettes crosses the frame in unison;
 * on every beat of the line one horizontal band of the outgoing page is carried off to the
 * right on the kick, revealing the next view underneath. All clock math is in seconds.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = 7;            // horizontal bands the outgoing page is sliced into
const LINE_DELAY = 0.25;    // seconds after the click when the line enters
const LINE_TIME = 1.6;      // seconds the line takes to cross the frame
const FIRST_BAND = 0.34;    // seconds after the click when the bottom band lifts
const BAND_STAGGER = 0.105; // seconds between one band lifting and the next
const BAND_TIME = 0.62;     // seconds a band takes to leave
const KICK_PERIOD = 0.62;   // seconds per unison kick
const BAND_LIFT = -46;      // px a band rises as it is carried off
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-viewa]');
const bandsEl = document.querySelector('[data-bands]');
const goBtn = document.querySelector('.go');
const backBtn = document.querySelector('.back');
const canvas = document.querySelector('[data-kick]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let SPACING = 146;
let START_X = -1240;
let END_X = 1370;
const state = { lineX: START_X, beat: 0, show: 0 };

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  SPACING = Math.max(96, W / 8.75);
  START_X = -(SPACING * 7 + 130);
  END_X = W + 90;
}
layout();
window.addEventListener('resize', layout);

// The bands are clones of the outgoing view, built once and parked under it (viewA sits on
// top and covers them until the pass starts).
function buildBands() {
  bandsEl.innerHTML = '';
  const bh = H / BANDS;
  for (let i = 0; i < BANDS; i++) {
    const band = document.createElement('div');
    band.className = 'band';
    band.style.top = `${i * bh - 1}px`;
    band.style.height = `${bh + 2}px`;
    const slice = viewA.cloneNode(true);
    slice.removeAttribute('data-viewa');
    slice.style.position = 'absolute';
    slice.style.top = `${1 - i * bh}px`;
    slice.style.left = '0';
    band.appendChild(slice);
    bandsEl.appendChild(band);
  }
}
buildBands();

function kickLift(p) {
  if (p < 0.16) {
    const t = p / 0.16;
    return t * t * (3 - 2 * t);
  }
  if (p < 0.42) return 1;
  if (p < 0.64) {
    const t = (p - 0.42) / 0.22;
    return 1 - t * t;
  }
  return 0;
}

function drawFigure(c, x, footY, h, phase, nextX) {
  const lift = kickLift(phase);
  const a = 0.14 + lift * 2.42; // kicking leg angle from straight down, toward +x
  const lw = h * 0.072;
  const hip = { x, y: footY - h * 0.47 };
  const sh = { x: x - lift * h * 0.055, y: footY - h * 0.79 };
  const headR = h * 0.07;
  const head = { x: sh.x + h * 0.012, y: sh.y - h * 0.085 - headR };
  const seg = (p, ang, len) => ({ x: p.x + Math.sin(ang) * len, y: p.y + Math.cos(ang) * len });
  const pk = seg(hip, -0.16, h * 0.24);
  const pf = seg(pk, -0.04, h * 0.24);
  const kk = seg(hip, a * 0.85, h * 0.25);
  const kf = seg(kk, a, h * 0.26);
  const rim = 'rgba(243,238,226,0.9)';
  const ink = '#15121b';

  // Legs and the linked arm to the next dancer share one pass: rim, then ink.
  const path = () => {
    c.beginPath();
    c.moveTo(hip.x, hip.y);
    c.lineTo(pk.x, pk.y);
    c.lineTo(pf.x, pf.y);
    c.moveTo(hip.x, hip.y);
    c.lineTo(kk.x, kk.y);
    c.lineTo(kf.x, kf.y);
    if (nextX !== null) {
      c.moveTo(sh.x, sh.y);
      c.lineTo(nextX + h * 0.01, sh.y + h * 0.02);
    } else {
      c.moveTo(sh.x, sh.y);
      c.lineTo(sh.x - h * 0.06, sh.y + h * 0.17);
    }
  };
  c.lineCap = 'round';
  c.lineJoin = 'round';
  path();
  c.strokeStyle = rim;
  c.lineWidth = lw + 4;
  c.stroke();
  path();
  c.strokeStyle = ink;
  c.lineWidth = lw;
  c.stroke();

  // Torso, thicker than the limbs so the body reads as a body.
  c.beginPath();
  c.moveTo(hip.x, hip.y);
  c.lineTo(sh.x, sh.y);
  c.strokeStyle = rim;
  c.lineWidth = lw * 1.9 + 4;
  c.stroke();
  c.beginPath();
  c.moveTo(hip.x, hip.y);
  c.lineTo(sh.x, sh.y);
  c.strokeStyle = ink;
  c.lineWidth = lw * 1.9;
  c.stroke();

  c.fillStyle = rim;
  c.beginPath();
  c.arc(pf.x, pf.y, lw * 0.95 + 3, 0, 7);
  c.arc(kf.x, kf.y, lw * 0.95 + 3, 0, 7);
  c.fill();
  c.fillStyle = ink;
  c.beginPath();
  c.arc(pf.x, pf.y, lw * 0.95, 0, 7);
  c.arc(kf.x, kf.y, lw * 0.95, 0, 7);
  c.fill();

  c.beginPath();
  c.arc(head.x, head.y, headR + 2.5, 0, 7);
  c.fillStyle = rim;
  c.fill();
  c.beginPath();
  c.arc(head.x, head.y, headR, 0, 7);
  c.fillStyle = ink;
  c.fill();
  const hatW = headR * 1.05;
  const hatH = headR * 1.25;
  const brimY = head.y - headR * 0.5;
  c.beginPath();
  c.roundRect(head.x - hatW * 0.62 - 3, brimY - hatH - 3, hatW * 1.24 + 6, hatH + 6, 4);
  c.fillStyle = rim;
  c.fill();
  c.beginPath();
  c.roundRect(head.x - hatW * 0.62, brimY - hatH, hatW * 1.24, hatH, 3);
  c.fillStyle = ink;
  c.fill();
  c.beginPath();
  c.moveTo(head.x - hatW - 3, brimY);
  c.lineTo(head.x + hatW + 3, brimY);
  c.strokeStyle = rim;
  c.lineWidth = lw * 0.42 + 5;
  c.stroke();
  c.beginPath();
  c.moveTo(head.x - hatW, brimY);
  c.lineTo(head.x + hatW, brimY);
  c.strokeStyle = ink;
  c.lineWidth = lw * 0.42;
  c.stroke();
}

const tl = gsap.timeline({
  paused: true,
  onStart() {
    viewA.style.visibility = 'hidden';
  },
  onReverseComplete() {
    viewA.style.visibility = 'visible';
  },
});
tl.set(state, { show: 1 }, 0);
tl.to('.go', { autoAlpha: 0, duration: 0.22, ease: 'power1.out' }, 0.02);
tl.to(state, { lineX: END_X, duration: LINE_TIME, ease: 'none' }, LINE_DELAY);
tl.to(state, { beat: LINE_TIME, duration: LINE_TIME, ease: 'none' }, LINE_DELAY);
[...bandsEl.children].forEach((band, i) => {
  tl.to(band, { xPercent: 124, y: BAND_LIFT, duration: BAND_TIME, ease: 'power2.in' }, FIRST_BAND + i * BAND_STAGGER);
});
tl.to('.back', { autoAlpha: 1, duration: 0.25, ease: 'power1.out' }, 1.55);

goBtn.addEventListener('click', () => {
  if (tl.progress() === 0) tl.play(0);
});
backBtn.addEventListener('click', () => {
  if (tl.progress() === 1) tl.reverse();
});

function frame() {
  ctx.clearRect(0, 0, W, H);
  if (state.show > 0.5) {
    const footY = H * 0.865;
    const h = H * 0.44;
    const phase = (state.beat % KICK_PERIOD) / KICK_PERIOD;
    for (let i = 0; i < 8; i++) {
      const x = state.lineX + i * SPACING;
      drawFigure(ctx, x, footY, h, phase, i < 7 ? x + SPACING : null);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
