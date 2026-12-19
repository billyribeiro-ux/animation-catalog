/**
 * Snowploughs clear a snowed-in street grid, scrubbed by scroll.
 *
 * A top-down night map: three ploughs run eight streets, the tram avenue first. Behind
 * each blade a black lane opens that widens to full asphalt as the scroll advances, kerb
 * drifts shrink, lamps warm from cold discs to lit pools, the reopened avenue carries a
 * tram to its stop, and the last stop shows the whole district wet and steaming. Every
 * mark and every readout is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAP_X0 = 540; // left edge of the map grid
const SW = 54; // street width, px
const LANE_MIN = 26; // blade width of the first pass
const WIDEN = [0.3, 0.8]; // progress window over which lanes widen to full width
const TONNE_PER_STREET = 148; // snow moved per fully carved street
const ROUTES = [
  // v: index into VS (vertical streets), h: index into HS (horizontal streets)
  { axis: 'v', v: 0, from: 54, to: 700, t0: 0.06, t1: 0.42, truck: 0, side: 1 },
  { axis: 'v', v: 1, from: 54, to: 700, t0: 0.48, t1: 0.72, truck: 0, side: -1 },
  { axis: 'v', v: 2, from: 54, to: 700, t0: 0.78, t1: 1.0, truck: 0, side: 1 },
  { axis: 'v', v: 3, from: 700, to: 54, t0: 0.5, t1: 0.78, truck: 2, side: -1 },
  { axis: 'h', h: 0, from: 1266, to: 560, t0: 0.1, t1: 0.34, truck: 1, side: 1 },
  { axis: 'h', h: 1, from: 1266, to: 560, t0: 0.42, t1: 0.66, truck: 1, side: -1 },
  { axis: 'h', h: 2, from: 1266, to: 560, t0: 0.72, t1: 0.97, truck: 1, side: 1 },
  { axis: 'h', h: 3, from: 560, to: 1266, t0: 0.14, t1: 0.4, truck: 2, side: 1 },
];
// ---------------------------------------------------------------------------------------------

const DW = 1280;
const DH = 720;
const VS = [600, 790, 980, 1170];
const HS = [120, 300, 480, 660];
const V_SPAN = 688; // 34 .. 722
const H_SPAN = DW - MAP_X0; // 540 .. 1280
const TAU = Math.PI * 2;
const STEAM = [
  [600, 220],
  [600, 560],
  [790, 300],
  [980, 150],
  [1170, 620],
  [860, 480],
];

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const outCarved = document.querySelector('[data-carved]');
const outTram = document.querySelector('[data-tram]');
const outTonnage = document.querySelector('[data-tonnage]');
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
const laneW = (p) => LANE_MIN + (SW - LANE_MIN) * smooth(WIDEN[0], WIDEN[1], p);
const frac = (r, p) => clamp01((p - r.t0) / (r.t1 - r.t0));

// City blocks between the streets, laid out once
const BLOCKS = [];
{
  let s = 21;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const xs = [
    [MAP_X0, VS[0] - SW / 2],
    [VS[0] + SW / 2, VS[1] - SW / 2],
    [VS[1] + SW / 2, VS[2] - SW / 2],
    [VS[2] + SW / 2, VS[3] - SW / 2],
    [VS[3] + SW / 2, DW],
  ];
  const ys = [
    [34, HS[0] - SW / 2],
    [HS[0] + SW / 2, HS[1] - SW / 2],
    [HS[1] + SW / 2, HS[2] - SW / 2],
    [HS[2] + SW / 2, HS[3] - SW / 2],
    [HS[3] + SW / 2, 722],
  ];
  for (const [x0, x1] of xs) {
    for (const [y0, y1] of ys) {
      const pad = 5 + rnd() * 6;
      const w = x1 - x0 - pad * 2;
      const h = y1 - y0 - pad * 2;
      if (w < 12 || h < 12) continue;
      BLOCKS.push({ x: x0 + pad, y: y0 + pad, w, h, roof: rnd() > 0.35, snow: rnd() > 0.5 });
    }
  }
}

function drawDrift(x, y, r) {
  if (r < 1.2) return;
  ctx.fillStyle = 'rgba(178, 194, 210, 0.75)';
  ctx.beginPath();
  ctx.arc(x + r * 0.35, y + r * 0.4, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f4f7fa';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function driftPoint(r, d, side) {
  const off = side * (SW / 2 - 5);
  if (r.axis === 'v') {
    const y = r.from < r.to ? 40 + d : 716 - d;
    return [VS[r.v] + off, y];
  }
  const x = r.from < r.to ? MAP_X0 + 6 + d : DW - 6 - d;
  return [x, HS[r.h] + off];
}

function drawTruck(r, p) {
  const f = frac(r, p);
  const along = r.from + (r.to - r.from) * f;
  const dir = r.to > r.from ? 1 : -1;
  const x = r.axis === 'v' ? VS[r.v] : along;
  const y = r.axis === 'v' ? along : HS[r.h];
  ctx.strokeStyle = '#f07436';
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (r.axis === 'v') {
    ctx.moveTo(x - 20, y + dir * 26);
    ctx.lineTo(x + 20, y + dir * 26);
  } else {
    ctx.moveTo(x + dir * 26, y - 20);
    ctx.lineTo(x + dir * 26, y + 20);
  }
  ctx.stroke();
  ctx.fillStyle = '#ef7440';
  if (r.axis === 'v') ctx.fillRect(x - 10, y - 17, 20, 34);
  else ctx.fillRect(x - 17, y - 10, 34, 20);
  ctx.fillStyle = '#262e3a';
  if (r.axis === 'v') ctx.fillRect(x - 7, y - 13, 14, 10);
  else ctx.fillRect(x - 13, y - 7, 10, 14);
  ctx.fillStyle = '#ffd47c';
  ctx.beginPath();
  ctx.arc(x, y + dir * 8, 3.5, 0, TAU);
  ctx.fill();
  if (f > 0.03 && f < 0.97) {
    ctx.fillStyle = '#b9c8d8';
    for (let k = 0; k < 7; k++) {
      let px;
      let py;
      if (r.axis === 'v') {
        px = x + r.side * (10 + k * 8);
        py = y - dir * (12 + k * 9);
      } else {
        px = x - dir * (12 + k * 9);
        py = y + r.side * (10 + k * 8);
      }
      ctx.beginPath();
      ctx.arc(px, py, 2 + k * 0.4, 0, TAU);
      ctx.fill();
    }
  }
}

function draw(p) {
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);

  // Grounds: page margin, then the map sheet
  ctx.fillStyle = '#10141d';
  ctx.fillRect(-4, -4, DW + 8, DH + 8);
  ctx.fillStyle = '#161c28';
  ctx.fillRect(MAP_X0, -4, H_SPAN + 8, DH + 8);

  // City blocks
  for (const b of BLOCKS) {
    ctx.fillStyle = '#1e2736';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(96, 110, 138, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    if (b.roof) {
      ctx.fillStyle = 'rgba(48, 62, 88, 0.85)';
      ctx.fillRect(b.x + 8, b.y + 8, Math.max(8, b.w - 16), Math.max(8, b.h - 16));
    }
    if (b.snow) {
      ctx.fillStyle = 'rgba(226, 233, 240, 0.3)';
      ctx.fillRect(b.x, b.y, b.w, 3);
    }
  }

  // Snowed-in streets
  ctx.fillStyle = '#e6ebf2';
  for (const v of VS) ctx.fillRect(v - SW / 2, 34, SW, V_SPAN);
  for (const h of HS) ctx.fillRect(MAP_X0, h - SW / 2, H_SPAN, SW);
  ctx.strokeStyle = 'rgba(160, 174, 194, 0.55)';
  ctx.lineWidth = 2;
  for (const v of VS) {
    for (const off of [-SW / 2, SW / 2]) {
      ctx.beginPath();
      ctx.moveTo(v + off, 34);
      ctx.lineTo(v + off, 722);
      ctx.stroke();
    }
  }
  for (const h of HS) {
    for (const off of [-SW / 2, SW / 2]) {
      ctx.beginPath();
      ctx.moveTo(MAP_X0, h + off);
      ctx.lineTo(DW, h + off);
      ctx.stroke();
    }
  }

  // Cleared asphalt behind each blade, widening as the scroll advances
  const lw = laneW(p);
  for (const r of ROUTES) {
    const f = frac(r, p);
    if (f <= 0) continue;
    ctx.fillStyle = '#10141c';
    if (r.axis === 'v') {
      const top = r.from < r.to ? 34 : 722 - f * V_SPAN;
      ctx.fillRect(VS[r.v] - lw / 2, top, lw, f * V_SPAN);
    } else {
      const left = r.from < r.to ? MAP_X0 : DW - f * H_SPAN;
      ctx.fillRect(left, HS[r.h] - lw / 2, f * H_SPAN, lw);
    }
  }

  // Wet sheen on finished streets
  if (lw > SW - 2) {
    ctx.fillStyle = 'rgba(64, 80, 110, 0.5)';
    for (const r of ROUTES) {
      if (frac(r, p) < 1) continue;
      if (r.axis === 'v') ctx.fillRect(VS[r.v] - 5, 34, 10, V_SPAN);
      else ctx.fillRect(MAP_X0, HS[r.h] - 5, H_SPAN, 10);
    }
  }

  // Tram rails on the avenue, exposed as it clears
  const avenue = frac(ROUTES[0], p);
  if (avenue > 0) {
    const span = avenue * V_SPAN;
    ctx.strokeStyle = '#262f42';
    ctx.lineWidth = 2.5;
    for (const off of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(VS[0] + off, 36);
      ctx.lineTo(VS[0] + off, 36 + span);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(190, 202, 216, 0.4)';
    ctx.lineWidth = 1.5;
    for (let y = 60; y < 36 + span; y += 36) {
      ctx.beginPath();
      ctx.moveTo(VS[0] - 12, y);
      ctx.lineTo(VS[0] + 12, y);
      ctx.stroke();
    }
  }

  // Kerb drifts: ridges beside cleared lanes, heavy mounds where snow remains
  const melt = 1 - smooth(0.92, 1, p);
  for (const r of ROUTES) {
    const f = frac(r, p);
    const total = r.axis === 'v' ? 676 : 728;
    const len = f * total;
    const edgeR = (3 + 7 * (1 - lw / SW)) * melt;
    if (f > 0) {
      for (let d = 12; d < len; d += 26) {
        for (const side of [-1, 1]) {
          const [x, y] = driftPoint(r, d, side);
          drawDrift(x, y, edgeR);
        }
      }
    }
    if (f < 1) {
      for (let d = (f > 0 ? len + 16 : 12); d < total; d += 30) {
        for (const side of [-1, 1]) {
          const [x, y] = driftPoint(r, d, side);
          drawDrift(x, y, 10 + 4 * ((d / 30) % 2));
        }
      }
    }
  }

  // Intersection lamps: cold discs while snowbound, warm pools as streets open
  for (let vi = 0; vi < 4; vi++) {
    for (let hi = 0; hi < 4; hi++) {
      const avg = (frac(ROUTES[vi], p) + frac(ROUTES[4 + hi], p)) / 2;
      const x = VS[vi];
      const y = HS[hi];
      ctx.fillStyle = `rgba(255, 183, 99, ${0.08 + 0.2 * avg})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 30, 13, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = avg < 0.5 ? '#aebccd' : '#ffbf6e';
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, TAU);
      ctx.fill();
      if (avg >= 0.5) {
        ctx.strokeStyle = 'rgba(255, 191, 110, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 9.5, 0, TAU);
        ctx.stroke();
        const arms = [
          [0, -1, ROUTES[vi]],
          [0, 1, ROUTES[vi]],
          [-1, 0, ROUTES[4 + hi]],
          [1, 0, ROUTES[4 + hi]],
        ];
        ctx.strokeStyle = 'rgba(255, 183, 99, 0.5)';
        for (const [dx, dy, route] of arms) {
          if (frac(route, p) < 0.95) continue;
          for (let k = 1; k <= 3; k++) {
            const d = k * 14 + 6;
            ctx.lineWidth = 3.5 - k * 0.6;
            ctx.beginPath();
            ctx.moveTo(x + dx * d, y + dy * d);
            ctx.lineTo(x + dx * (d + 10), y + dy * (d + 10));
            ctx.stroke();
          }
        }
      }
    }
  }

  // Steam off the wet asphalt in the last stretch
  const age = smooth(0.78, 1, p);
  if (age > 0.03) {
    for (const [sx, sy] of STEAM) {
      for (let k = 0; k < 3; k++) {
        const yy = sy - 6 - k * (9 + 10 * age);
        ctx.strokeStyle = `rgba(195, 207, 219, ${0.4 + 0.25 * age})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx + k * 3, yy, Math.max(2, 8 - k * 2), 0, TAU);
        ctx.stroke();
        ctx.fillStyle = `rgba(214, 224, 234, ${0.55 + 0.25 * age})`;
        ctx.beginPath();
        ctx.arc(sx + k * 3, yy, 3, 0, TAU);
        ctx.fill();
      }
    }
  }

  // The tram runs the reopened avenue, then holds at its stop
  if (p > 0.46) {
    const ty = 62 + 338 * smooth(0.46, 0.74, p);
    ctx.fillStyle = '#2fa39a';
    ctx.beginPath();
    ctx.roundRect(587, ty, 26, 72, 7);
    ctx.fill();
    ctx.strokeStyle = '#19655f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd98c';
    for (let k = 0; k < 4; k++) ctx.fillRect(592, ty + 8 + k * 16, 16, 9);
  }

  for (const r of ROUTES) drawTruck(r, p);

  ctx.restore();
  updateDom(p);
}

const cache = { carved: '', tram: '', tonnage: '', state: '' };
function updateDom(p) {
  let carved = 0;
  let work = 0;
  for (const r of ROUTES) {
    const f = frac(r, p);
    if (f >= 0.999) carved++;
    work += f;
  }
  const tonnage = String(Math.round(work * TONNE_PER_STREET));
  const tram = frac(ROUTES[0], p) >= 0.999 ? 'Open' : 'Closed';
  const state = p < 0.18 ? 'Snowbound' : p < 0.9 ? 'Carving' : 'All clear';
  const c = String(carved);
  if (c !== cache.carved) {
    outCarved.textContent = c;
    cache.carved = c;
  }
  if (tram !== cache.tram) {
    outTram.textContent = tram;
    cache.tram = tram;
  }
  if (tonnage !== cache.tonnage) {
    outTonnage.textContent = tonnage;
    cache.tonnage = tonnage;
  }
  if (state !== cache.state) {
    outState.textContent = state;
    cache.state = state;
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
