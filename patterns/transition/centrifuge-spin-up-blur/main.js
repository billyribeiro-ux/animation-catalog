/**
 * Centrifuge spin-up blur. A lab rotor idles slowly; clicking the lid ramps the RPM up,
 * the rotor smears into a radial motion blur (many rotated ghost draws), the sample report
 * swaps while the screen is at speed, and the rotor coasts down to reveal the new batch.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_RPM = 14; // slow ambient turn while the page waits
const RPM_PEAK = 4200; // top speed of the cycle
const SPIN_UP = 0.9; // seconds to reach full speed
const HOLD = 1.6; // seconds held at speed before the coast down
const COAST = 1.9; // seconds to coast back down
const SWAP_AT = 1.15; // timeline second when the report swaps under the blur
const GHOSTS = 15; // extra rotated draws at full speed
const SPREAD = 0.6; // total radians the ghosts fan out at full speed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const lid = document.querySelector('[data-lid]');
const rpmEl = document.querySelector('[data-rpm]');
const statusEl = document.querySelector('[data-status]');
const reportA = document.querySelector('[data-report="a"]');
const reportB = document.querySelector('[data-report="b"]');
const replayBtn = document.querySelector('[data-replay]');
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const PALETTE_A = ['#0d7f8c', '#d98e2b', '#0d7f8c', '#b8452c', '#3c6e4f', '#7d5aa6'];
const PALETTE_B = ['#3c6e4f', '#0d7f8c', '#d98e2b', '#26578c', '#b8452c', '#0d7f8c'];
let palette = PALETTE_A;

const state = { rpm: IDLE_RPM };
let angle = 0;
let playing = false;
let cx = 0;
let cy = 0;
let R = 180;
let shownRpm = -1;
let shownStatus = '';

function layout() {
  canvas.width = Math.round(window.innerWidth * DPR);
  canvas.height = Math.round(window.innerHeight * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const r = stage.getBoundingClientRect();
  cx = r.left + r.width / 2;
  cy = r.top + r.height * 0.44;
  R = gsap.utils.clamp(120, 230, Math.min(r.width, r.height) * 0.36);
}

const spin = () => gsap.utils.clamp(0, 1, state.rpm / RPM_PEAK);

function drawRotor(alpha, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(27, 40, 48, 0.9)';
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.roundRect(R * 0.2, -8, R * 0.6, 16, 8);
    ctx.fillStyle = 'rgba(38, 55, 64, 0.95)';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(R * 0.78, -17, 30, 34, 8);
    ctx.fillStyle = '#f7fafb';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(27, 40, 48, 0.55)';
    ctx.stroke();
    // liquid pressed toward the rim as the rotor speeds up
    const out = Math.min(9, spin() * 13);
    ctx.beginPath();
    ctx.arc(R * 0.78 + 15 + out, 0, 10, 0, TAU);
    ctx.fillStyle = palette[i % palette.length];
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, R * 0.235, 0, TAU);
  ctx.fillStyle = '#1b2830';
  ctx.fill();
  ctx.restore();
}

function drawStreaks() {
  const s = spin();
  if (s <= 0.4) return;
  const glow = (s - 0.4) / 0.6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a0 = angle * (1.6 + i * 0.32) + i * 2.13;
    const len = 0.5 + 0.09 * ((i * 37) % 10);
    ctx.beginPath();
    ctx.arc(cx, cy, R * (0.9 + i * 0.055), a0, a0 + len);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(224, 90, 43, ${0.5 * glow * (0.45 + 0.14 * i)})`;
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 1.5);
  g.addColorStop(0, 'rgba(224, 90, 43, 0)');
  g.addColorStop(0.72, `rgba(224, 90, 43, ${0.13 * s})`);
  g.addColorStop(1, 'rgba(224, 90, 43, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);
  ctx.restore();
}

function frame(ms) {
  const dt = Math.min(0.05, (ms - (frame.last || ms)) / 1000);
  frame.last = ms;
  angle += (state.rpm / 60) * TAU * dt;

  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  drawRotor(0.92, angle);
  const s = spin();
  const ghosts = 1 + Math.round(s * GHOSTS);
  for (let i = 1; i < ghosts; i++) drawRotor(0.12, angle + (i / (ghosts - 1 || 1)) * SPREAD * s);
  drawStreaks();

  const shown = Math.round(state.rpm / 10) * 10;
  if (shown !== shownRpm) {
    shownRpm = shown;
    rpmEl.textContent = String(shown).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }
  const next =
    state.rpm < 60 ? 'idle' : state.rpm >= RPM_PEAK * 0.92 ? 'at speed' : state.rpm < 900 ? 'coasting' : 'spinning up';
  if (next !== shownStatus) {
    shownStatus = next;
    statusEl.textContent = next;
  }
  requestAnimationFrame(frame);
}

function swapReports() {
  palette = PALETTE_B;
  reportA.hidden = true;
  reportB.hidden = false;
  gsap.fromTo(
    reportB,
    { filter: 'blur(7px)', opacity: 0.35 },
    { filter: 'blur(0px)', opacity: 1, duration: 0.55, ease: 'power2.out', clearProps: 'filter,opacity' }
  );
}

function reset() {
  playing = false;
  tl.pause(0);
  state.rpm = IDLE_RPM;
  palette = PALETTE_A;
  reportB.hidden = true;
  reportA.hidden = false;
  lid.classList.remove('spinning');
  const label = lid.querySelector('.lid-label');
  if (label) label.textContent = 'CLOSE LID';
}

const tl = gsap.timeline({ paused: true });
tl.to(state, { rpm: RPM_PEAK, duration: SPIN_UP, ease: 'power2.in' }, 0)
  .call(swapReports, null, SWAP_AT)
  .to(state, { rpm: 260, duration: COAST, ease: 'power3.out' }, SPIN_UP + HOLD)
  .call(() => {
    playing = false;
    lid.classList.remove('spinning');
    const label = lid.querySelector('.lid-label');
    if (label) label.textContent = 'CLOSE LID';
  }, null, SPIN_UP + HOLD + COAST);

lid.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  lid.classList.add('spinning');
  const label = lid.querySelector('.lid-label');
  if (label) label.textContent = 'SPINNING';
  tl.restart();
});
replayBtn.addEventListener('click', reset);

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
