/**
 * Ring chronology. Scroll progress maps to a year between 1841 and now; the sawn
 * oak section is drawn as a pure function of that year: one wobbled ring per year,
 * drought years pinched into narrow dark bands, the 1871 fire scar charred from
 * its own ring outward, the last years drawn as rough bark. Faint guide rings hold the
 * finished section so the youngest state still reads as a technical drawing.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the drawing lags behind the scroll
const FIRST_YEAR = 1841;
const LAST_YEAR = 2026;
const FIRE_YEAR = 1871; // year whose scar begins to char the section
const DROUGHT_YEARS = new Set([1846, 1854, 1863, 1878, 1885, 1893, 1904, 1911, 1921, 1934, 1947, 1956, 1964, 1976, 1985, 1998, 2006, 2011, 2019]);
const HEARTWOOD_SHARE = 0.55; // inner share of the final radius that darkens to heartwood
const BARK_YEARS = 12; // outermost years drawn as rough bark
const GUIDE_ALPHA = 0.12; // strength of the not-yet-grown guide rings
const POINTER_ANGLE = -0.34; // radians; the chronology needle points up and right
const TICK_ANGLE = 2.38; // radians; fifty-year ticks hug the finished bark, lower left
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const yearEl = document.querySelector('[data-year]');
const ringEl = document.querySelector('[data-ring]');
const ageEl = document.querySelector('[data-age]');
const fillEl = document.querySelector('[data-fill]');
const chip = document.querySelector('[data-chip]');

const YEARS = LAST_YEAR - FIRST_YEAR + 1;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PAPER = '#f2e9d5';

let W = 1;
let H = 1;
let CX = 0;
let CY = 0;
let R = 0;

let seed = 1841;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// One entry per year: normalized radius, wobble, colour tone.
const rings = [];
{
  const widths = [];
  let total = 0;
  for (let i = 0; i < YEARS; i++) {
    let w = 0.8 + rnd() * 0.7;
    if (DROUGHT_YEARS.has(FIRST_YEAR + i)) w = 0.2 + rnd() * 0.12;
    widths.push(w);
    total += w;
  }
  let r = 7;
  for (let i = 0; i < YEARS; i++) {
    r += (widths[i] / total) * 300;
    const bark = i >= YEARS - BARK_YEARS;
    rings.push({
      r,
      year: FIRST_YEAR + i,
      drought: DROUGHT_YEARS.has(FIRST_YEAR + i),
      bark,
      a1: bark ? 0.02 + rnd() * 0.02 : 0.008 + rnd() * 0.012,
      f1: 2 + Math.floor(rnd() * 3),
      p1: rnd() * Math.PI * 2,
      a2: 0.004 + rnd() * 0.008,
      f2: 5 + Math.floor(rnd() * 4),
      p2: rnd() * Math.PI * 2,
      dx: (rnd() - 0.5) * 0.012,
      dy: (rnd() - 0.5) * 0.012,
      tone: rnd(),
    });
  }
  const max = r;
  rings.forEach((ring) => {
    ring.r /= max;
  });
}
const SCAR = Array.from({ length: 64 }, () => rnd() - 0.5);

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (W >= 900) {
    CX = Math.round(W * 0.62);
    CY = Math.round(H * 0.52);
    R = Math.min(H * 0.44, W * 0.3);
  } else {
    CX = Math.round(W * 0.6);
    CY = Math.round(H * 0.66);
    R = Math.min(H * 0.28, W * 0.4);
  }
}

function ringPath(ring) {
  const rr = ring.r * R;
  const cx = CX + ring.dx * R;
  const cy = CY + ring.dy * R;
  ctx.beginPath();
  for (let k = 0; k <= 84; k++) {
    const t = (k / 84) * Math.PI * 2;
    const w = 1 + ring.a1 * Math.sin(ring.f1 * t + ring.p1) + ring.a2 * Math.sin(ring.f2 * t + ring.p2);
    const x = cx + Math.cos(t) * rr * w;
    const y = cy + Math.sin(t) * rr * w;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function ringColor(ring, grown) {
  if (!grown) {
    const decade = (ring.year - FIRST_YEAR) % 10 === 0;
    return `rgba(84, 60, 26, ${decade ? GUIDE_ALPHA * 2 : GUIDE_ALPHA})`;
  }
  if (ring.drought) return 'rgba(88, 58, 20, 0.95)';
  if (ring.bark) {
    const c = mix([96, 64, 28], [128, 90, 44], ring.tone);
    return `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.95)`;
  }
  if (ring.r < HEARTWOOD_SHARE) {
    const c = mix([116, 70, 20], [152, 98, 34], ring.r / HEARTWOOD_SHARE);
    return `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.9)`;
  }
  const c = mix([198, 144, 64], [232, 188, 112], (ring.r - HEARTWOOD_SHARE) / (1 - HEARTWOOD_SHARE));
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.9)`;
}

function drawScar(innerR, outerR) {
  const a0 = -2.42;
  const a1 = -1.9;
  const outer = Math.max(outerR, innerR + 4);
  ctx.beginPath();
  ctx.moveTo(CX + Math.cos(a0) * innerR, CY + Math.sin(a0) * innerR);
  for (let k = 0; k <= 14; k++) {
    const ang = a0 + ((a1 - a0) * k) / 14;
    const rr = Math.max(innerR + 1, outer * (0.985 + 0.03 * SCAR[k]));
    ctx.lineTo(CX + Math.cos(ang) * rr, CY + Math.sin(ang) * rr);
  }
  for (let k = 14; k >= 0; k--) {
    const ang = a0 + ((a1 - a0) * k) / 14;
    const rr = innerR + 2 + 3 * Math.abs(SCAR[k + 20]);
    ctx.lineTo(CX + Math.cos(ang) * rr, CY + Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(24, 16, 9, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 70, 38, 0.8)';
  ctx.lineWidth = 1;
  for (const ang of [-2.3, -2.16, -2.02]) {
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(ang) * innerR, CY + Math.sin(ang) * innerR);
    ctx.lineTo(CX + Math.cos(ang) * outer * 0.96, CY + Math.sin(ang) * outer * 0.96);
    ctx.stroke();
  }
  const tipAng = (a0 + a1) / 2;
  const ex = CX + Math.cos(tipAng) * (outer + 64);
  const ey = CY + Math.sin(tipAng) * (outer + 64);
  ctx.strokeStyle = 'rgba(44, 36, 22, 0.7)';
  ctx.beginPath();
  ctx.moveTo(CX + Math.cos(tipAng) * (outer * 1.04), CY + Math.sin(tipAng) * (outer * 1.04));
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.font = 'italic 500 13px "Lora Var", Georgia, serif';
  ctx.fillStyle = 'rgba(44, 36, 22, 0.9)';
  ctx.fillText('fire, 1871', ex + 8, ey + 4);
}

function drawTicks() {
  ctx.font = '500 11px "Inter Var", system-ui, sans-serif';
  const c = Math.cos(TICK_ANGLE);
  const s = Math.sin(TICK_ANGLE);
  for (let year = 1850; year <= 2020; year += 10) {
    const major = year % 50 === 0;
    const rr = rings[year - FIRST_YEAR].r * R;
    const len = major ? 16 : 7;
    ctx.strokeStyle = `rgba(44, 36, 22, ${major ? 0.75 : 0.4})`;
    ctx.lineWidth = major ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(CX + c * (rr + 3), CY + s * (rr + 3));
    ctx.lineTo(CX + c * (rr + 3 + len), CY + s * (rr + 3 + len));
    ctx.stroke();
    if (major) {
      const label = String(year);
      const tx = CX + c * (rr + 3 + len + 13);
      const ty = CY + s * (rr + 3 + len + 13);
      ctx.lineWidth = 4;
      ctx.strokeStyle = PAPER;
      ctx.strokeText(label, tx - ctx.measureText(label).width / 2, ty + 4);
      ctx.fillStyle = 'rgba(44, 36, 22, 0.85)';
      ctx.fillText(label, tx - ctx.measureText(label).width / 2, ty + 4);
    }
  }
}

function drawPointer(grownR, year) {
  const c = Math.cos(POINTER_ANGLE);
  const s = Math.sin(POINTER_ANGLE);
  const x = CX + c * (grownR + 26);
  const y = CY + s * (grownR + 26);
  ctx.strokeStyle = 'rgba(44, 36, 22, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(CX + c * 6, CY + s * 6);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.fillStyle = '#2c2416';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
  chip.textContent = String(year);
  chip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -135%)`;
}

function draw(p) {
  const grown = Math.max(1, Math.min(YEARS, Math.floor(p * (YEARS - 1)) + 1));
  const year = FIRST_YEAR + grown - 1;
  const grownR = rings[grown - 1].r * R;
  ctx.clearRect(0, 0, W, H);

  // the finished section, held faint so the young disc still reads as a drawing
  ctx.lineWidth = 1;
  for (const ring of rings) {
    ringPath(ring);
    ctx.strokeStyle = ringColor(ring, false);
    ctx.stroke();
  }

  // grown body: sapwood tint over heartwood tint
  ctx.beginPath();
  ctx.arc(CX, CY, grownR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(230, 184, 104, 0.22)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, Math.min(grownR, HEARTWOOD_SHARE * R), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(120, 74, 24, 0.14)';
  ctx.fill();

  for (let i = 0; i < grown; i++) {
    const ring = rings[i];
    ringPath(ring);
    ctx.lineWidth = ring.bark ? 2 : ring.drought ? 1 : 1.3;
    ctx.strokeStyle = ringColor(ring, true);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(70, 44, 16, 0.95)';
  ctx.beginPath();
  ctx.arc(CX, CY, 4, 0, Math.PI * 2);
  ctx.fill();

  if (year >= FIRE_YEAR) drawScar(rings[FIRE_YEAR - FIRST_YEAR].r * R, grownR);
  drawTicks();
  drawPointer(grownR, year);
}

function hud(p) {
  const grown = Math.max(1, Math.min(YEARS, Math.floor(p * (YEARS - 1)) + 1));
  const year = FIRST_YEAR + grown - 1;
  yearEl.textContent = String(year);
  ringEl.textContent = String(grown).padStart(3, '0');
  const age = year - FIRST_YEAR;
  ageEl.textContent = age === 0 ? 'the pith year' : year >= LAST_YEAR ? 'felled this winter' : `${age} years of growth`;
  gsap.set(fillEl, { scaleX: p });
}

const move = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-scroll-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    draw(move.p);
    hud(move.p);
  },
});
timeline.to(move, { p: 1, ease: 'none' }, 0);

layout();
draw(0);
hud(0);

window.addEventListener('resize', () => {
  layout();
  draw(move.p);
  hud(move.p);
});
document.fonts.ready.then(() => {
  draw(move.p);
});
