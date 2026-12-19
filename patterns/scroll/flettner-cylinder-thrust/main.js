/**
 * A rotor ship casts off and sails on spinning Flettner cylinders, scrubbed by scroll.
 *
 * Harbour state: rotors still with seam lines, pennants drooping, a stone jetty and a
 * mooring line. As scroll advances the rotors spin up (seams give way to wrapped bands
 * and circulation arrows), the apparent wind bends around the cylinders in drawn
 * streamlines, the pennants stream aft, the jetty slides astern and a wake builds.
 * Every mark is a pure function of scroll progress, so each stop is a settled state.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RPM_MAX = 165; // rotor speed at the last stop
const WIND_MAX = 18; // apparent wind at the last stop, knots
const SOG_MAX = 9.8; // speed over ground at the last stop, knots
const SHIFT = 760; // px the harbour slides astern across the scroll
const SPIN_TURNS = 26; // rotor turns shown across the whole scroll
// ---------------------------------------------------------------------------------------------

const DW = 1280;
const DH = 720;
const HORIZON = 300;
const ROTOR_TOP = 158;
const DECK = 402;
const TAU = Math.PI * 2;
const ROTORS = [700, 810, 920];

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const outRpm = document.querySelector('[data-rpm]');
const outWind = document.querySelector('[data-wind]');
const outSog = document.querySelector('[data-sog]');
const outState = document.querySelector('[data-state]');

let view = { s: 1, ox: 0, oy: 0 };

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = Math.max(w / DW, h / DH);
  view = { s, ox: (w - DW * s) / 2, oy: (h - DH * s) / 2 };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rpmOf = (p) => Math.round(RPM_MAX * smooth(0.06, 0.55, p));
const windOf = (p) => WIND_MAX * smooth(0.15, 0.6, p);
const sogOf = (p) => SOG_MAX * smooth(0.3, 0.95, p);

let seed = 5;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const SEA = [];
for (let i = 0; i < 90; i++) SEA.push([rand() * 1400, 310 + rand() * 400, 16 + rand() * 44, rand() > 0.5]);
const WAKE = [];
for (let i = 0; i < 12; i++) WAKE.push(rand());

function hullPath() {
  ctx.beginPath();
  ctx.moveTo(640, 402);
  ctx.lineTo(1120, 402);
  ctx.lineTo(1162, 470);
  ctx.lineTo(1120, 540);
  ctx.lineTo(700, 540);
  ctx.lineTo(664, 470);
  ctx.closePath();
}

function cloudShape(x, y, r) {
  ctx.fillStyle = 'rgba(251, 251, 247, 0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - r * 0.5, y + 7, r * 0.5, r * 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + r * 0.55, y + 6, r * 0.45, r * 0.18, 0, 0, TAU);
  ctx.fill();
}

function pennant(ax, ay, w, len, wobble) {
  const ang = ((90 + 88 * w) * Math.PI) / 180;
  const dist = len * (0.5 + 0.5 * w);
  const tx = ax + Math.cos(ang) * dist;
  const ty = ay + Math.sin(ang) * dist;
  const mx = ax + Math.cos(ang) * dist * 0.5;
  const my = ay + Math.sin(ang) * dist * 0.5 + (1 - w) * 12 + Math.sin(wobble + w * 9) * 4;
  ctx.strokeStyle = '#d4562a';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx + Math.sin(wobble * 3) * 5, my, tx, ty);
  ctx.stroke();
}

function rotor(cx, phase, s) {
  ctx.fillStyle = '#d8d1c3';
  ctx.beginPath();
  ctx.roundRect(cx - 32, ROTOR_TOP, 64, DECK - ROTOR_TOP, 7);
  ctx.fill();
  if (s < 0.03) {
    ctx.strokeStyle = 'rgba(96, 90, 76, 0.5)';
    ctx.lineWidth = 2;
    for (const off of [-21, -7, 7, 21]) {
      ctx.beginPath();
      ctx.moveTo(cx + off, ROTOR_TOP + 8);
      ctx.lineTo(cx + off, DECK - 6);
      ctx.stroke();
    }
  } else {
    for (let k = 0; k < 8; k++) {
      const c = Math.cos(phase + (k * TAU) / 8);
      const bx = cx + 27 * c;
      ctx.fillStyle =
        c > 0
          ? `rgba(96, 90, 76, ${0.1 + 0.3 * c})`
          : `rgba(255, 250, 240, ${0.1 - 0.12 * c})`;
      ctx.fillRect(bx - 2.5, ROTOR_TOP + 4, 5, DECK - ROTOR_TOP - 8);
    }
  }
  if (s > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.55 * s})`;
    for (let k = 0; k < 3; k++) {
      const sy = 222 + k * 66;
      const sx = cx - 22 + ((phase * 12 + k * 17) % 34);
      ctx.fillRect(sx, sy, 13, 3);
    }
  }
  ctx.fillStyle = 'rgba(30, 30, 26, 0.12)';
  ctx.fillRect(cx - 32, ROTOR_TOP, 8, DECK - ROTOR_TOP);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(cx + 24, ROTOR_TOP, 8, DECK - ROTOR_TOP);
  ctx.fillStyle = '#e6e0d3';
  ctx.beginPath();
  ctx.ellipse(cx, ROTOR_TOP, 32, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#8f887a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#5a544a';
  ctx.beginPath();
  ctx.arc(cx, ROTOR_TOP, 3.5, 0, TAU);
  ctx.fill();
  const a0 = phase * 0.5;
  if (s >= 0.05) {
    ctx.strokeStyle = `rgba(51, 65, 60, ${0.15 + 0.5 * s})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, 300, 52, 15, 0, a0, a0 + 1.7);
    ctx.stroke();
    const ae = a0 + 1.7;
    const hx = cx + 52 * Math.cos(ae);
    const hy = 300 + 15 * Math.sin(ae);
    const tang = Math.atan2(15 * Math.cos(ae), -52 * Math.sin(ae));
    ctx.fillStyle = `rgba(51, 65, 60, ${0.2 + 0.6 * s})`;
  ctx.beginPath();
    ctx.moveTo(hx + Math.cos(tang) * 9, hy + Math.sin(tang) * 9);
    ctx.lineTo(hx + Math.cos(tang + 2.5) * 7, hy + Math.sin(tang + 2.5) * 7);
    ctx.lineTo(hx + Math.cos(tang - 2.5) * 7, hy + Math.sin(tang - 2.5) * 7);
    ctx.closePath();
    ctx.fill();
  }
}

function flow(w) {
  if (w < 0.05) return;
  for (let k = 0; k < 5; k++) {
    const y0 = 214 + k * 34;
    const bend = w * (k % 2 === 0 ? 30 : 18);
    const ye = y0 + bend * 0.5;
    ctx.strokeStyle = `rgba(51, 65, 60, ${0.16 + 0.26 * w})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1292, y0);
    ctx.bezierCurveTo(1020, y0, 810, y0 + bend, 560, ye);
    ctx.stroke();
    ctx.fillStyle = `rgba(51, 65, 60, ${0.25 + 0.3 * w})`;
    ctx.beginPath();
    ctx.moveTo(552, ye);
    ctx.lineTo(566, ye - 5);
    ctx.lineTo(566, ye + 5);
    ctx.closePath();
    ctx.fill();
  }
}

function wake(p) {
  const len = 430 * smooth(0.35, 0.95, p);
  if (len < 4) return;
  ctx.strokeStyle = 'rgba(240, 245, 246, 0.9)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 12; i++) {
    const y = 552 + i * 4.8;
    const l = len * (0.45 + 0.55 * WAKE[i]);
    ctx.beginPath();
    ctx.moveTo(662 - i * 7, y);
    ctx.lineTo(662 - i * 7 - l, y);
    ctx.stroke();
  }
}

function bowWave(p) {
  const k = smooth(0.4, 0.8, p);
  if (k < 0.04) return;
  ctx.fillStyle = 'rgba(240, 245, 246, 0.85)';
  ctx.beginPath();
  ctx.ellipse(1168, 536, 26 + 16 * k, 12 + 8 * k, -0.3, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1196, 548, 16 + 12 * k, 8 + 6 * k, -0.3, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(1136 + i * 17, 560 + (i % 2) * 7, 2.5 + (i % 3), 0, TAU);
    ctx.fill();
  }
}

function draw(p) {
  seed = 5;
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);

  const shift = SHIFT * smooth(0.15, 0.8, p);

  // Sky and clouds
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#d3dbdd');
  sky.addColorStop(1, '#eef0e9');
  ctx.fillStyle = sky;
  ctx.fillRect(-4, -4, DW + 8, HORIZON + 8);
  cloudShape(930 - shift * 0.2, 116, 105);
  cloudShape(1160 - shift * 0.2, 78, 80);
  ctx.fillStyle = 'rgba(244, 244, 238, 0.85)';
  ctx.fillRect(-4, HORIZON - 8, DW + 8, 12);

  // Sea and its dashes, drifting astern
  const sea = ctx.createLinearGradient(0, HORIZON, 0, DH);
  sea.addColorStop(0, '#516a7c');
  sea.addColorStop(1, '#3a5162');
  ctx.fillStyle = sea;
  ctx.fillRect(-4, HORIZON, DW + 8, DH - HORIZON + 8);
  ctx.lineWidth = 2;
  for (const [x, y, len, light] of SEA) {
    const xo = ((((x - shift * 0.55) % 1400) + 1400) % 1400) - 60;
    ctx.strokeStyle = light ? 'rgba(158, 178, 192, 0.35)' : 'rgba(38, 56, 70, 0.5)';
    ctx.beginPath();
    ctx.moveTo(xo, y);
    ctx.lineTo(xo + len, y);
    ctx.stroke();
  }

  // Harbour: jetty, bollards, mooring line
  if (shift < 500) {
    const jx = -shift;
    ctx.fillStyle = '#5e675f';
    ctx.beginPath();
    ctx.moveTo(-60 + jx, 566);
    ctx.lineTo(300 + jx, 566);
    ctx.lineTo(322 + jx, 602);
    ctx.lineTo(-60 + jx, 602);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6e776d';
    ctx.fillRect(-60 + jx, 566, 360, 10);
    ctx.fillStyle = '#333d36';
    for (const bx of [40, 150, 255]) ctx.fillRect(bx + jx, 546, 10, 22);
  }
  const moorAlpha = 1 - smooth(0.06, 0.14, p);
  if (moorAlpha > 0.01) {
    ctx.globalAlpha = moorAlpha;
    ctx.strokeStyle = '#2c3630';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(700, 505);
    ctx.quadraticCurveTo(480, 558, 260, 552);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  wake(p);
  bowWave(p);

  // Hull, boot-top, portholes
  hullPath();
  ctx.fillStyle = '#22322b';
  ctx.fill();
  ctx.save();
  hullPath();
  ctx.clip();
  ctx.fillStyle = '#d9d3c5';
  ctx.fillRect(600, 522, 640, 16);
  ctx.restore();
  ctx.strokeStyle = '#17211c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(640, 402);
  ctx.lineTo(1120, 402);
  ctx.stroke();
  ctx.fillStyle = 'rgba(207, 216, 210, 0.75)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(716 + i * 56, 452, 5, 0, TAU);
    ctx.fill();
  }

  // Superstructure and mast
  ctx.fillStyle = '#2a3a33';
  ctx.fillRect(960, 326, 130, 76);
  ctx.fillStyle = '#27423e';
  for (let i = 0; i < 3; i++) ctx.fillRect(976 + i * 38, 342, 26, 18);
  ctx.strokeStyle = '#2a3833';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1105, 402);
  ctx.lineTo(1105, 200);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1078, 214);
  ctx.lineTo(1132, 214);
  ctx.stroke();

  // Apparent wind bending around the rotors, then pennants, then rotors
  const wN = windOf(p) / WIND_MAX;
  flow(wN);
  pennant(ROTORS[0], ROTOR_TOP, wN, 150, 1.7);
  pennant(ROTORS[1], ROTOR_TOP, wN, 150, 4.2);
  pennant(ROTORS[2], ROTOR_TOP, wN, 150, 7.9);
  pennant(1105, 200, wN, 100, 11.3);
  const phase = p * SPIN_TURNS * TAU;
  const s = smooth(0.06, 0.55, p);
  for (const cx of ROTORS) rotor(cx, phase, s);

  // Seat the hull in the water
  ctx.strokeStyle = 'rgba(120, 144, 160, 0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    const x = 690 + i * 90 + ((i * 37) % 40);
    const y = 540 + (i % 3) * 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26, y);
    ctx.stroke();
  }

  ctx.restore();
  updateDom(p);
}

const cache = { rpm: '', wind: '', sog: '', state: '' };
function updateDom(p) {
  const r = String(rpmOf(p));
  const w = String(Math.round(windOf(p)));
  const g = sogOf(p).toFixed(1);
  const st = p < 0.18 ? 'Moored' : p < 0.45 ? 'Casting off' : 'Under way';
  if (r !== cache.rpm) {
    outRpm.textContent = r;
    cache.rpm = r;
  }
  if (w !== cache.wind) {
    outWind.textContent = w;
    cache.wind = w;
  }
  if (g !== cache.sog) {
    outSog.textContent = g;
    cache.sog = g;
  }
  if (st !== cache.state) {
    outState.textContent = st;
    cache.state = st;
  }
}

const move = { p: 0 };
gsap
  .timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
  })
  .to(move, { p: 1, ease: 'none', duration: 1 }, 0);

function frame() {
  draw(clamp01(move.p));
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
draw(0);
requestAnimationFrame(frame);
