/**
 * The solar butterfly diagram, assembled by scroll.
 *
 * Scroll progress reads as a year between FIRST_YEAR and END_YEAR. The sunspot groups are laid
 * out once, deterministically: each group is born somewhere inside its eleven-year cycle at
 * high latitude, drifts equatorward for a few years, then stays on the record at the latitude
 * where it died — which is exactly how the classic butterfly plot builds up. Every frame is a
 * pure function of the year, so the page settles instantly at each scroll stop.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_YEARS = 11; // length of one solar cycle
const START_YEAR = 1900; // the first cycle begins here
const END_YEAR = 2021; // the record ends here, eleven full cycles later
const FIRST_YEAR = 1920; // the year shown at scroll 0: two cycles already on the record
const DOTS_PER_CYCLE = 118; // spot groups recorded per cycle
const DRIFT = 0.38; // share of its birth latitude a group gives up over its life
const TRACK_VH = 620; // scroll track height, in viewport heights
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.panel');
const track = document.querySelector('[data-track]');
const yearEl = document.querySelector('[data-year]');
const cycleEl = document.querySelector('[data-cycle]');
const recordedEl = document.querySelector('[data-recorded]');
const activeEl = document.querySelector('[data-active]');

track.style.height = `${TRACK_VH}vh`;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const CYCLES = Math.round((END_YEAR - START_YEAR) / CYCLE_YEARS);
const SANS = 'Inter Var, system-ui, sans-serif';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The record: every spot group that ever appears, with its birth year, birth latitude and life.
// Seeded, so the butterfly is the same picture on every load and at every captured stop.
const rand = mulberry32(19001109);
const groups = [];
for (let cycle = 0; cycle < CYCLES; cycle++) {
  const base = START_YEAR + cycle * CYCLE_YEARS;
  let made = 0;
  let guard = 0;
  while (made < DOTS_PER_CYCLE && guard++ < 6000) {
    const u = rand();
    const envelope = Math.sin(Math.PI * u) ** 1.15;
    if (rand() > envelope) continue;
    const hemisphere = rand() < 0.52 ? 1 : -1;
    const amp = 34 - 21 * u + (rand() - 0.5) * 6.4;
    const birth = base + u * CYCLE_YEARS + (rand() - 0.5) * 0.5;
    groups.push({
      birth: Math.min(birth, END_YEAR - 0.2),
      lat0: amp * hemisphere,
      life: 2.2 + rand() * 2.8,
      drift: DRIFT * (0.8 + rand() * 0.4),
      size: 0.8 + rand() * 0.6,
      cycle,
    });
    made++;
  }
}

const state = { progress: 0 };
let W = 0;
let H = 0;
let unit = 1;
const diagram = { x0: 0, x1: 0, y0: 0, y1: 0 };

function layout() {
  W = Math.max(360, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  const box = panel.getBoundingClientRect();
  diagram.x0 = Math.max(box.right + 46 * unit, W * 0.4);
  diagram.x1 = W - 54 * unit;
  diagram.y0 = Math.round(H * 0.14);
  diagram.y1 = H - Math.round(H * 0.12);
}

const yearX = (year) =>
  diagram.x0 + ((year - START_YEAR) / (END_YEAR - START_YEAR)) * (diagram.x1 - diagram.x0);
const latY = (lat) =>
  (diagram.y0 + diagram.y1) / 2 - (lat / 42) * ((diagram.y1 - diagram.y0) / 2);

function flag(text, x, y) {
  ctx.font = `600 ${Math.round(11 * unit)}px ${SANS}`;
  const w = ctx.measureText(text).width + 18 * unit;
  const left = Math.max(diagram.x0, Math.min(x - w / 2, diagram.x1 - w));
  ctx.fillStyle = '#20140a';
  ctx.strokeStyle = 'rgba(255, 150, 60, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(left, y, w, 22 * unit, 4 * unit);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffcf9e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, left + w / 2, y + 11 * unit + 0.5);
}

function render(year) {
  const { x0, x1, y0, y1 } = diagram;
  const midY = (y0 + y1) / 2;
  const nowX = yearX(year);

  ctx.fillStyle = '#0a0704';
  ctx.fillRect(0, 0, W, H);

  // solar warmth behind the wing that is forming
  const glow = ctx.createRadialGradient(nowX, midY, 0, nowX, midY, 260 * unit);
  glow.addColorStop(0, 'rgba(255, 110, 30, 0.12)');
  glow.addColorStop(1, 'rgba(255, 110, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x0 - 40, y0 - 40, x1 - x0 + 80, y1 - y0 + 80);

  // faint latitude lines
  ctx.font = `500 ${Math.round(10 * unit)}px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  for (const lat of [-40, -30, -20, -10, 10, 20, 30, 40]) {
    const y = latY(lat);
    ctx.strokeStyle = 'rgba(255, 205, 160, 0.09)';
    ctx.beginPath();
    ctx.moveTo(x0, y + 0.5);
    ctx.lineTo(x1, y + 0.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 205, 160, 0.48)';
    ctx.fillText(`${lat > 0 ? '+' : '\u2212'}${Math.abs(lat)}\u00b0`, x0 - 12, y);
  }

  // equator
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = 'rgba(255, 205, 160, 0.3)';
  ctx.beginPath();
  ctx.moveTo(x0, midY + 0.5);
  ctx.lineTo(x1, midY + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 205, 160, 0.55)';
  ctx.fillText('EQUATOR', x1 - 6, midY - 11);

  // year axis: one tick per cycle
  ctx.strokeStyle = 'rgba(255, 205, 160, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, y1 + 0.5);
  ctx.lineTo(x1, y1 + 0.5);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(185, 141, 95, 0.9)';
  ctx.font = `500 ${Math.round(10 * unit)}px ${SANS}`;
  for (let k = 0; k <= CYCLES; k++) {
    const cycYear = START_YEAR + k * CYCLE_YEARS;
    const x = yearX(cycYear);
    ctx.strokeStyle = 'rgba(255, 205, 160, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y1);
    ctx.lineTo(x + 0.5, y1 + 7 * unit);
    ctx.stroke();
    ctx.fillText(String(cycYear), x, y1 + 12 * unit);
  }

  // the spot groups: born high, drifting equatorward, then fixed on the record
  let recorded = 0;
  let active = 0;
  for (const g of groups) {
    if (g.birth > year) continue;
    recorded += 1;
    const age = year - g.birth;
    const alive = age < g.life;
    if (alive) active += 1;
    const k = Math.min(1, age / g.life);
    const lat = g.lat0 * (1 - g.drift * k);
    const x = yearX(g.birth);
    const y = latY(lat);
    const dim = alive ? 1 : 0.7 - 0.2 * (g.cycle / (CYCLES - 1));
    if (alive && age > 0.12 && age < 1) {
      ctx.strokeStyle = `rgba(255, 150, 60, ${0.32 * dim})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, latY(g.lat0));
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, (alive ? 3.4 : 2.6) * g.size * unit, 0, TAU);
    ctx.fillStyle = alive
      ? `rgba(255, 172, 92, ${0.95 * dim})`
      : `rgba(226, 134, 58, ${dim})`;
    ctx.fill();
  }

  // the now line and its year flag
  ctx.strokeStyle = 'rgba(255, 138, 46, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(nowX + 0.5, y0 - 6);
  ctx.lineTo(nowX + 0.5, y1);
  ctx.stroke();
  flag(String(Math.round(year)), nowX, y0 - 34 * unit);

  // readouts come from the same numbers the drawing used
  yearEl.textContent = String(Math.round(year));
  cycleEl.textContent = String(
    Math.min(CYCLES, Math.floor((year - START_YEAR) / CYCLE_YEARS) + 1),
  ).padStart(2, '0');
  recordedEl.textContent = recorded.toLocaleString('en-US');
  activeEl.textContent = String(active);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.progress = self.progress;
  },
});

function frame() {
  render(FIRST_YEAR + state.progress * (END_YEAR - FIRST_YEAR));
  requestAnimationFrame(frame);
}

layout();
document.fonts.ready.then(layout);
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
