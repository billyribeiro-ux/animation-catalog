/**
 * Dollhouse cross-section that lights room by room on scroll.
 *
 * One scrubbed ScrollTrigger maps the page scroll to a single progress value; every pixel of
 * the scene (dusk, furniture rise, lamp glow, light bleeding onto the facade) is a pure
 * function of that progress, so each captured stop is a settled, finished picture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROOMS = [
  { warm: [-0.2, -0.1], furn: 'crib' },   // nursery: already lit at the top of the page
  { warm: [0.221, 0.351], furn: 'desk' }, // studio: lamp at 2/7 of the scroll
  { warm: [0.364, 0.494], furn: 'shelf' },// library: 3/7
  { warm: [0.506, 0.636], furn: 'tub' },  // bath: 4/7
  { warm: [0.649, 0.779], furn: 'stove' },// kitchen: 5/7
  { warm: [0.792, 0.922], furn: 'sofa' }, // living: 6/7
];
const DUSK = [0.30, 0.90];    // progress window in which evening falls into night
const GLOW_UP = [0.55, 0.85]; // final phase: every lamp burns harder against the dark
const RISE = 30;              // px of travel as furniture rises into place
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const litEl = document.querySelector('[data-lit]');
const timeEl = document.querySelector('[data-time]');
const barEl = document.querySelector('[data-bar]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (c1, c2, t) => `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
const amber = (a) => `rgba(255, 176, 96, ${a})`;

const SKY_T0 = [36, 43, 68], SKY_T1 = [4, 6, 14];
const SKY_B0 = [88, 66, 88], SKY_B1 = [12, 10, 20];
const ROOM_DARK = [20, 26, 40], ROOM_WARM = [104, 58, 24];
const WALL = [45, 53, 74], SLAB = [58, 67, 92];

function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function furniture(kind, x0, x1, y0, y1, w) {
  const mid = (x0 + x1) / 2;
  ctx.fillStyle = 'rgba(9, 12, 20, 0.92)';
  ctx.strokeStyle = 'rgba(9, 12, 20, 0.92)';
  ctx.lineWidth = 2;
  if (kind === 'crib') {
    rr(x0 + 16, y1 - 30, 46, 24, 3); ctx.fill();
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x0 + 22 + i * 11, y1 - 28); ctx.lineTo(x0 + 22 + i * 11, y1 - 9); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(mid + 26, y0); ctx.lineTo(mid + 26, y0 + 16); ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(mid + 16 + i * 10, y0 + 22 + (i % 2) * 4, 3, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === 'desk') {
    ctx.fillRect(x0 + 12, y1 - 30, 56, 5);
    ctx.fillRect(x0 + 16, y1 - 25, 4, 25); ctx.fillRect(x0 + 60, y1 - 25, 4, 25);
    ctx.beginPath(); ctx.arc(x1 - 26, y1 - 34, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = amber(0.85 * w); ctx.beginPath(); ctx.arc(x1 - 26, y1 - 34, 12 + 8 * w, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'shelf') {
    ctx.fillRect(x1 - 62, y1 - 56, 46, 56);
    ctx.fillStyle = amber(0.35 + 0.4 * w);
    for (let s = 0; s < 3; s++) for (let b = 0; b < 5; b++) ctx.fillRect(x1 - 58 + b * 8, y1 - 52 + s * 18, 5, 12 - rand(s * 5 + b) * 4);
  } else if (kind === 'tub') {
    rr(x0 + 14, y1 - 26, 62, 22, 11); ctx.fill();
    ctx.fillRect(x1 - 20, y1 - 40, 4, 16);
    ctx.fillStyle = amber(0.3 * w); rr(x0 + 19, y1 - 23, 52, 10, 5); ctx.fill();
  } else if (kind === 'stove') {
    ctx.fillRect(x0 + 10, y1 - 34, 68, 34);
    ctx.fillStyle = amber(0.5 * w); ctx.fillRect(x0 + 10, y1 - 34, 68, 4);
    ctx.strokeStyle = 'rgba(9, 12, 20, 0.92)';
    for (let i = 0; i < 2; i++) { const px = mid - 8 + i * 22; ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + 18 + i * 6); ctx.stroke(); ctx.beginPath(); ctx.arc(px, y0 + 24 + i * 6, 6, 0, Math.PI * 2); ctx.fill(); }
  } else {
    rr(x1 - 88, y1 - 26, 72, 24, 6); ctx.fill();
    rr(x1 - 82, y1 - 44, 60, 22, 6); ctx.fill();
    ctx.fillRect(x0 + 26, y1 - 56, 3, 56);
    ctx.beginPath(); ctx.moveTo(x0 + 17, y1 - 56); ctx.lineTo(x0 + 39, y1 - 56); ctx.lineTo(x0 + 33, y1 - 44); ctx.lineTo(x0 + 23, y1 - 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = amber(0.8 * w); ctx.beginPath(); ctx.arc(x0 + 28, y1 - 42, 14 + 8 * w, 0, Math.PI * 2); ctx.fill();
  }
}

function draw(p) {
  const W = window.innerWidth, H = window.innerHeight;
  const dusk = smooth(DUSK[0], DUSK[1], p);

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix(SKY_T0, SKY_T1, dusk));
  sky.addColorStop(1, mix(SKY_B0, SKY_B1, dusk));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = `rgba(226, 229, 240, ${(0.12 + 0.5 * rand(i)) * (0.25 + 0.75 * dusk)})`;
    ctx.fillRect(rand(i * 3.1) * W, rand(i * 7.7 + 2) * H * 0.62, 2, 2);
  }
  ctx.fillStyle = `rgba(232, 228, 212, ${0.55 + 0.4 * dusk})`;
  ctx.beginPath(); ctx.arc(W * 0.82, H * 0.15, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = mix(SKY_T0, SKY_T1, dusk);
  ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.arc(W * 0.82 - 12, H * 0.15 - 6, 21, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;

  // Ground and house geometry
  const cx = W * 0.62;
  const yB = H * 0.9;
  const roofH = H * 0.17;
  const bodyH = H * 0.48;
  const yT = yB - bodyH;
  const HW = Math.min(W * 0.215, bodyH * 0.62);
  const fh = bodyH / 3;
  const wallT = 14, slabT = 12, partyW = 12;

  ctx.fillStyle = mix([18, 28, 22], [8, 13, 10], dusk);
  ctx.fillRect(0, yB, W, H - yB);
  ctx.strokeStyle = 'rgba(58, 78, 62, 0.5)';
  for (let i = 0; i < 26; i++) { const gx = rand(i * 13) * W, gy = yB + 6 + rand(i * 5 + 1) * (H - yB - 10); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 5); ctx.stroke(); }

  // Roof and shell
  ctx.fillStyle = '#262e44';
  ctx.beginPath();
  ctx.moveTo(cx - HW - 20, yT + 4); ctx.lineTo(cx + HW + 20, yT + 4); ctx.lineTo(cx, yT - roofH); ctx.closePath(); ctx.fill();
  ctx.fillStyle = WALL ? mix(WALL, [30, 36, 52], 0.25) : '#2b3348';
  ctx.fillRect(cx - HW, yT, HW * 2, bodyH);
  ctx.fillStyle = '#39435c';
  ctx.fillRect(cx + HW * 0.42, yT - roofH * 0.52, 16, roofH * 0.52 + 8);
  const smokeA = smooth(0.62, 0.78, p);
  if (smokeA > 0.01) {
    const chx = cx + HW * 0.42 + 8, chy = yT - roofH * 0.52;
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = `rgba(148, 156, 174, ${smokeA * 0.22 * (1 - k * 0.24)})`;
      ctx.beginPath();
      ctx.ellipse(chx + Math.sin(k * 2.1 + p * 6) * 10 + k * 5, chy - 14 - k * 24, 10 + k * 7, 7 + k * 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rooms, furniture, lamps, windows
  const warmV = [], furnP = [];
  ROOMS.forEach((r) => { warmV.push(smooth(r.warm[0], r.warm[1], p)); furnP.push(smooth(r.warm[0] - 0.05, r.warm[1] + 0.02, p)); });

  for (let f = 0; f < 3; f++) {
    const y0 = yT + f * fh, y1 = yT + (f + 1) * fh - slabT;
    for (let s = 0; s < 2; s++) {
      const idx = f * 2 + s;
      const w = warmV[idx];
      const x0 = s === 0 ? cx - HW + wallT : cx + partyW / 2;
      const x1 = s === 0 ? cx - partyW / 2 : cx + HW - wallT;
      ctx.fillStyle = mix(ROOM_DARK, ROOM_WARM, w * 0.8);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      const lx = x0 + (x1 - x0) * 0.42, ly = y1 - fh * 0.32;
      const lamp = ctx.createRadialGradient(lx, ly, 4, lx, ly, (x1 - x0) * (0.85 + 0.3 * dusk));
      lamp.addColorStop(0, amber(Math.min(1, 0.72 * w * (0.75 + 0.45 * dusk)))); lamp.addColorStop(1, amber(0));
      ctx.fillStyle = lamp; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

      ctx.save();
      ctx.globalAlpha = furnP[idx];
      ctx.translate(0, (1 - furnP[idx]) * RISE);
      furniture(ROOMS[idx].furn, x0, x1, y0, y1, w);
      ctx.restore();

      const wx = s === 0 ? x0 + 12 : x1 - 40;
      const wy = y0 + fh * 0.3;
      ctx.fillStyle = mix([24, 30, 46], [255, 186, 110], w);
      ctx.fillRect(wx, wy, 28, 36);
      ctx.strokeStyle = '#1a2133'; ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, 28, 36);
      ctx.beginPath(); ctx.moveTo(wx + 14, wy); ctx.lineTo(wx + 14, wy + 36); ctx.stroke();
      ctx.fillStyle = amber(0.5 * w * smooth(GLOW_UP[0], GLOW_UP[1], p));
      ctx.fillRect(wx, wy, 28, 36);
      warmV[idx] = w; // keep for bleed pass
      ROOMS[idx]._wx = s === 0 ? cx - HW - 2 : cx + HW + 2;
      ROOMS[idx]._wy = wy + 18;
      ROOMS[idx]._ground = f === 2;
    }
    ctx.fillStyle = mix(SLAB, SLAB.map((c) => c * 0.55), dusk * 0.5);
    ctx.fillRect(cx - HW, yT + (f + 1) * fh - slabT, HW * 2, slabT);
  }
  ctx.fillStyle = '#39435c';
  ctx.fillRect(cx - HW, yT, wallT, bodyH);
  ctx.fillRect(cx + HW - wallT, yT, wallT, bodyH);
  ctx.fillRect(cx - partyW / 2, yT, partyW, bodyH);

  // Lamplight bleeding onto the facade and lawn
  ctx.globalCompositeOperation = 'lighter';
  ROOMS.forEach((r, i) => {
    const w = warmV[i];
    if (w < 0.04) return;
    const g = ctx.createRadialGradient(r._wx, r._wy, 4, r._wx, r._wy, (65 + 45 * w) * (0.5 + 0.35 * dusk));
    g.addColorStop(0, amber(Math.min(0.8, 0.34 * w * (0.6 + 0.9 * dusk)))); g.addColorStop(1, amber(0));
    ctx.fillStyle = g;
    ctx.fillRect(r._wx - 180, r._wy - 180, 360, 360);
    if (r._ground) {
      const pool = ctx.createRadialGradient(r._wx, yB + 12, 4, r._wx, yB + 12, 130);
      pool.addColorStop(0, amber(0.22 * w)); pool.addColorStop(1, amber(0));
      ctx.fillStyle = pool;
      ctx.fillRect(r._wx - 140, yB, 280, H - yB);
    }
  });
  ctx.globalCompositeOperation = 'source-over';

  const vig = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(6, 9, 16, 0)'); vig.addColorStop(1, 'rgba(6, 9, 16, 0.6)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);

  return warmV;
}

const state = { p: 0 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  updateHud(draw(state.p));
}

function updateHud(warmV) {
  const lit = warmV.filter((w) => w > 0.55).length;
  litEl.textContent = `0${lit} / 06`;
  const t = lerp(18.1, 21.4, state.p);
  timeEl.textContent = `${Math.floor(t)}:${String(Math.floor((t % 1) * 60)).padStart(2, '0')}`;
  barEl.style.transform = `scaleX(${state.p})`;
}

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, {
  p: 1, ease: 'none', duration: 1,
  onUpdate: () => updateHud(draw(state.p)),
}, 0);

window.addEventListener('resize', resize);
resize();
