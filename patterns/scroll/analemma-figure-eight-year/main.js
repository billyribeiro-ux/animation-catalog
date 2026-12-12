/**
 * Analemma, week by week. Scroll advances one year; every seventh day the plate is exposed
 * again and an amber sun disc stays where the sun stood at that clock time. Disc positions
 * come from declination plus the equation of time, so the figure-eight draws itself: winter
 * low lobe first, the crossing near the equinox, the summer high last. Everything is a pure
 * function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8;    // seconds the sky lags behind the scroll
const DAYS = 364;     // length of the traced year
const WEEK = 7;       // days between exposures
const CX = 0.6;       // analemma centre, fraction of the stage width
const CY = 0.42;      // analemma centre, fraction of the stage height
const LOBE_W = 0.085; // half width of the figure, fraction of the stage width
const LOBE_H = 0.26;  // half height of the figure, fraction of the stage height
const DISC_R = 0.011; // current sun disc radius, fraction of the stage height
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MLEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function dateLabel(doy) {
  let d = Math.floor(doy) % 365;
  for (let m = 0; m < 12; m++) {
    if (d < MLEN[m]) return `${MONTHS[m]} ${d + 1}`;
    d -= MLEN[m];
  }
  return 'Dec 31';
}

// Sun position for day d of the traced year (day 0 = Dec 22), in stage fractions.
function sunPos(d) {
  const doy = (355 + d) % 365;
  const B = (2 * Math.PI * (doy - 81)) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // minutes
  const dec = 23.44 * Math.cos((2 * Math.PI * (doy - 172)) / 365.25); // degrees
  return { x: CX + (eot / 16.5) * LOBE_W, y: CY - (dec / 23.44) * LOBE_H, dec, doy };
}

let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const stars = Array.from({ length: 110 }, () => ({ u: rnd(), v: rnd() * 0.6, a: 0.12 + rnd() * 0.5, r: 0.5 + rnd() * 1.1 }));
const skyline = [];
for (let i = 0; i < 22; i++) {
  const b = { u: i / 22 + rnd() * 0.01, w: 0.02 + rnd() * 0.045, h: 0.08 + rnd() * 0.08, ant: rnd() < 0.3, win: [] };
  const cols = 2 + Math.floor(rnd() * 4);
  const rows = 3 + Math.floor(rnd() * 7);
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++)
      if (rnd() < 0.1) b.win.push([(c + 0.5) / cols, (r + 0.5) / rows]);
  skyline.push(b);
}
const TICK_DOYS = [355, 81, 172, 263];
const TICK_LABEL = { 81: 'MAR 20', 172: 'JUN 21', 263: 'SEP 22', 355: 'DEC 21' };
// Label anchors per tick, in px at a 720-high stage (scaled by H/720 at draw time). Each
// label stands outside the loop it names with its dash, clear of the discs and of the sun:
// MAR/SEP beside the narrow crossing; JUN left of the small loop's top; DEC left of the big
// loop's bottom, above the skyline.
const TICK_ANCHOR = {
  81: { d0: -13, d1: -5, lx: -16 },   // MAR 20
  172: { d0: -40, d1: -26, lx: -44 }, // JUN 21
  263: { d0: -13, d1: -5, lx: -16 },  // SEP 22
  355: { d0: -71, d1: -53, lx: -75 }, // DEC 21
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const weekEl = document.querySelector('[data-week]');
const dateEl = document.querySelector('[data-date]');
const declEl = document.querySelector('[data-decl]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
const state = { progress: 0 };

function draw(p) {
  p = clamp(p, 0, 1);
  const d = p * DAYS;
  const week = Math.min(51, Math.floor(d / WEEK));

  // Dusk sky.
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#10142c');
  g.addColorStop(0.34, '#1d2444');
  g.addColorStop(0.62, '#3d3655');
  g.addColorStop(0.8, '#8a5754');
  g.addColorStop(0.9, '#cf8a5c');
  g.addColorStop(1, '#171428');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Stars.
  for (const s of stars) {
    ctx.globalAlpha = s.a * (1 - smooth(0.3, 0.6, s.v));
    ctx.fillStyle = '#dfe6ff';
    ctx.fillRect(s.u * W, s.v * H, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // Faint guide curve of the whole year plus date ticks.
  ctx.fillStyle = 'rgba(232, 178, 120, 0.16)';
  for (let dd = 0; dd < DAYS; dd += 3) {
    const pos = sunPos(dd);
    ctx.beginPath();
    ctx.arc(pos.x * W, pos.y * H, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  const u = H / 720;
  for (const doy of TICK_DOYS) {
    const dd = (doy - 355 + 365) % 365;
    const pos = sunPos(dd);
    const x = pos.x * W;
    const y = pos.y * H;
    const a = TICK_ANCHOR[doy];
    ctx.strokeStyle = 'rgba(232, 190, 150, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + a.d0 * u, y);
    ctx.lineTo(x + a.d1 * u, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(236, 196, 156, 0.5)';
    ctx.fillText(TICK_LABEL[doy], x + a.lx * u, y + 3);
  }

  // Ambient glow where the sun stands right now.
  const cur = sunPos(d);
  const curX = cur.x * W;
  const curY = cur.y * H;
  g = ctx.createRadialGradient(curX, curY, 0, curX, curY, 0.3 * H);
  g.addColorStop(0, 'rgba(255, 158, 84, 0.22)');
  g.addColorStop(1, 'rgba(255, 158, 84, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(curX - 0.3 * H, curY - 0.3 * H, 0.6 * H, 0.6 * H);

  // Weekly exposures: amber long-exposure discs.
  for (let w = 0; w <= week; w++) {
    const pos = sunPos(w * WEEK);
    const x = pos.x * W;
    const y = pos.y * H;
    const isCur = w === week;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, isCur ? 0.05 * H : 0.022 * H);
    glow.addColorStop(0, isCur ? 'rgba(255, 196, 120, 0.55)' : 'rgba(250, 170, 100, 0.3)');
    glow.addColorStop(1, 'rgba(250, 170, 100, 0)');
    ctx.fillStyle = glow;
    const gr = (isCur ? 0.05 : 0.022) * H;
    ctx.fillRect(x - gr, y - gr, gr * 2, gr * 2);
    ctx.fillStyle = isCur ? '#ffdca6' : '#eda55f';
    ctx.beginPath();
    ctx.arc(x, y, (isCur ? DISC_R : DISC_R * 0.6) * H, 0, Math.PI * 2);
    ctx.fill();
    if (isCur) {
      ctx.strokeStyle = 'rgba(255, 226, 180, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 0.026 * H, y);
      ctx.lineTo(x + 0.026 * H, y);
      ctx.moveTo(x, y - 0.026 * H);
      ctx.lineTo(x, y + 0.026 * H);
      ctx.stroke();
    }
  }

  // Skyline and street level, in front of the low winter lobe.
  for (const b of skyline) {
    const x = b.u * W;
    const w = b.w * W;
    const top = H * 0.88 - b.h * H;
    ctx.fillStyle = '#111226';
    ctx.fillRect(x, top, w, H - top + 4);
    if (b.ant) ctx.fillRect(x + w / 2 - 0.5, top - 0.02 * H, 1, 0.02 * H);
    ctx.fillStyle = 'rgba(244, 189, 130, 0.75)';
    for (const [fu, fv] of b.win) ctx.fillRect(x + fu * w - 1, top + fv * b.h * H, 2, 2.5);
  }
  ctx.fillStyle = '#0d0e1e';
  ctx.fillRect(0, H * 0.88, W, H * 0.12);

  if (weekEl) weekEl.textContent = `W${String(week + 1).padStart(2, '0')} / 52`;
  if (dateEl) dateEl.textContent = dateLabel(cur.doy);
  if (declEl) declEl.textContent = `δ ${cur.dec >= 0 ? '+' : '−'}${Math.abs(cur.dec).toFixed(1)}°`;
  if (fill) gsap.set(fill, { scaleX: p });
}

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(state.progress);
}
window.addEventListener('resize', resize);
resize();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    draw(clamp(state.progress, 0, 1));
  },
});
timeline.to(state, { progress: 1, ease: 'none' }, 0);
