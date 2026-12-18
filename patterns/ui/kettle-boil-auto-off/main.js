/**
 * Glass kettle from fill to click-off, drawn on canvas. A clock-driven loop: the jug fills
 * with bubbles rising, the element ramps (blue LED ring, climbing readout), the surface
 * rolls at a full boil, then the thermostat trips — the switch flicks up, the LED dies and
 * steam curls from the spout while condensation beads the glass. Every frame is a pure
 * function of loop time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.4; // seconds in one full cycle
const FILL_END = 2.0; // filling done, element ramps
const HEAT_END = 2.9; // full boil begins
const BOIL_END = 4.9; // thermostat trips, LED off
const STEAM_END = 7.4; // steam fully faded
const RESET_END = 8.6; // water back to the start level
const LEVEL_MIN = 0.14; // water level when empty
const LEVEL_MAX = 0.82; // water level after filling
const TEMP_COLD = 21; // readout at the start
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('.copy');
const tempEl = document.querySelector('[data-temp]');
const pills = [...document.querySelectorAll('[data-pill]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const rad = (d) => (d * Math.PI) / 180;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

let W = 1;
let H = 1;
let u = 1;
let kx = 0;

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const BUBBLES = Array.from({ length: 30 }, () => ({
  u: rnd(),
  r: 2 + rnd() * 4.5,
  sp: 0.45 + rnd() * 0.7,
  o: rnd(),
  w: 1 + rnd() * 2,
}));
// [dx, dy, r, run] — beads on the glass above the waterline; run > 0 grows a trickle.
const COND = [
  [-76, 288, 1.6, 0], [-64, 297, 2.1, 0], [-82, 303, 1.4, 0], [-70, 311, 1.9, 15],
  [-58, 291, 1.3, 0], [-79, 295, 2.4, 24], [-52, 306, 1.2, 0],
  [64, 289, 1.8, 0], [78, 298, 1.5, 0], [58, 305, 2.2, 0], [70, 313, 1.7, 18],
  [81, 292, 1.3, 0], [54, 295, 1.1, 0], [76, 307, 2.5, 26],
  // a band of finer beads across the middle of the glass, so the whole window looks steamed
  [-40, 292, 1.5, 0], [-26, 301, 2.0, 8], [-12, 289, 1.3, 0], [2, 296, 1.8, 0], [18, 303, 1.4, 6],
  [34, 293, 2.1, 0], [-34, 314, 1.7, 0], [-6, 315, 2.3, 0], [24, 317, 1.5, 0], [44, 310, 1.9, 0],
];

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  kx = Math.round(W * 0.685);
}

function stateAt(t) {
  const boiling = t >= HEAT_END && t < BOIL_END;
  const heating = t >= FILL_END && t < BOIL_END;
  const fillP = clamp01(t / FILL_END);
  const level = t < FILL_END
    ? lerp(LEVEL_MIN, LEVEL_MAX, easeInOut(fillP))
    : t > 7.6
      ? lerp(LEVEL_MAX, LEVEL_MIN, easeInOut(clamp01((t - 7.6) / (RESET_END - 7.6))))
      : LEVEL_MAX;
  const heatI = boiling ? 1 : heating ? 0.45 : fillP < 0.95 ? 0.22 : 0;
  const temp = t < FILL_END
    ? TEMP_COLD
    : t < HEAT_END
      ? lerp(TEMP_COLD, 98, easeInOut((t - FILL_END) / (HEAT_END - FILL_END)))
      : t < BOIL_END
        ? lerp(98, 100, easeOutCubic(clamp01((t - HEAT_END) / 0.6)))
        : t < 6.6
          ? 100
          : t < 8.2
            ? lerp(100, 93, clamp01((t - 6.6) / 1.6))
            : lerp(93, TEMP_COLD, clamp01((t - 8.2) / 0.6));
  const ramp = t < HEAT_END ? 0 : clamp01((t - HEAT_END) / 1.3);
  const decay = t < BOIL_END ? 1 : 1 - clamp01((t - BOIL_END - 0.3) / 1.7);
  const steam = Math.min(ramp, decay);
  // Condensation: beads form as the glass steams during the boil, heavier after the trip.
  const condGrow = clamp01((t - HEAT_END) / 1.4);
  const cond = (0.5 + 0.5 * condGrow) * (t > 7.7 ? 1 - clamp01((t - 7.7) / 0.9) : 1);
  const clickP = clamp01((t - BOIL_END) / 0.16);
  const phase = t < FILL_END ? 'fill' : t < HEAT_END ? 'heat' : t < BOIL_END ? 'boil' : 'done';
  return { level, heatI, temp, steam, cond, clickP, boiling, heating, phase, led: heating };
}

function bodyPath(inset) {
  const yB = 560 * u;
  const yT = 252 * u;
  const wB = 124 * u - inset;
  const wM = 104 * u - inset;
  const wT = 96 * u - inset;
  const yM = 396 * u;
  ctx.beginPath();
  ctx.moveTo(kx - wB, yB);
  ctx.bezierCurveTo(kx - wB, yB - 6 * u, kx - wM - 8 * u, yM + 8 * u, kx - wT, yT + 26 * u);
  ctx.quadraticCurveTo(kx - wT, yT, kx - wT + 24 * u, yT);
  ctx.lineTo(kx + wT - 24 * u, yT);
  ctx.quadraticCurveTo(kx + wT, yT, kx + wT, yT + 26 * u);
  ctx.bezierCurveTo(kx + wM + 8 * u, yM + 8 * u, kx + wB, yB - 6 * u, kx + wB, yB);
  ctx.closePath();
}

function render(s, t) {
  // Kitchen wall and counter.
  const wall = ctx.createLinearGradient(0, 0, 0, 600 * u);
  wall.addColorStop(0, '#e8ecef');
  wall.addColorStop(1, '#c9d1d8');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, 600 * u);
  const light = ctx.createRadialGradient(kx, 300 * u, 40 * u, kx, 300 * u, 420 * u);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, 600 * u);
  const counter = ctx.createLinearGradient(0, 600 * u, 0, H);
  counter.addColorStop(0, '#272c31');
  counter.addColorStop(1, '#1c2125');
  ctx.fillStyle = counter;
  ctx.fillRect(0, 600 * u, W, H - 600 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(0, 600 * u, W, 1.5);

  // Shadow on the counter.
  const sh = ctx.createRadialGradient(kx, 606 * u, 20 * u, kx, 606 * u, 170 * u);
  sh.addColorStop(0, 'rgba(12, 15, 18, 0.38)');
  sh.addColorStop(1, 'rgba(12, 15, 18, 0)');
  ctx.save();
  ctx.translate(kx, 606 * u);
  ctx.scale(1, 0.16);
  ctx.translate(-kx, -606 * u);
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(kx, 606 * u, 170 * u, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Spout (behind the body).
  ctx.beginPath();
  ctx.moveTo(kx - 96 * u, 415 * u);
  ctx.quadraticCurveTo(kx - 170 * u, 380 * u, kx - 156 * u, 276 * u);
  ctx.lineTo(kx - 138 * u, 276 * u);
  ctx.quadraticCurveTo(kx - 142 * u, 370 * u, kx - 58 * u, 408 * u);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226, 238, 246, 0.5)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Water, clipped inside the glass.
  ctx.save();
  bodyPath(7 * u);
  ctx.clip();
  const innerB = 552 * u;
  const innerT = 272 * u;
  const wy = innerB - s.level * (innerB - innerT);
  const water = ctx.createLinearGradient(0, wy, 0, innerB);
  water.addColorStop(0, 'rgba(126, 196, 236, 0.58)');
  water.addColorStop(1, 'rgba(38, 110, 170, 0.8)');
  ctx.fillStyle = water;
  ctx.fillRect(kx - 130 * u, wy, 260 * u, innerB - wy + 4 * u);

  // Rolling surface.
  const amp = (2.2 + (s.boiling ? 5 : s.heatI * 1.4) + (s.heating ? 0 : 0.4)) * u;
  const spd = 3 + (s.boiling ? 7 : 2);
  ctx.beginPath();
  ctx.moveTo(kx - 124 * u, wy);
  for (let i = 0; i <= 16; i++) {
    const x = kx - 124 * u + (248 * u * i) / 16;
    const y = wy + Math.sin((x / u) * 0.045 + t * spd) * amp + (s.boiling ? Math.sin((x / u) * 0.11 - t * 11) * 2 * u : 0);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(kx + 124 * u, wy);
  ctx.strokeStyle = 'rgba(215, 242, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (s.boiling) {
    for (let i = 0; i < 5; i++) {
      const fx = kx - 90 * u + (45 * u * (i + Math.sin(t * 3 + i) * 0.4));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.ellipse(fx, wy + 3 * u, (16 + (i % 3) * 8) * u, 4.5 * u, 0, 0, TAU);
      ctx.fill();
    }
  }

  // Bubbles.
  const bA = t < FILL_END ? 0.55 : s.heatI;
  if (bA > 0.03) {
    for (const b of BUBBLES) {
      const frac = (t * b.sp + b.o) % 1;
      const y = innerB - 6 * u - frac * (innerB - 6 * u - (wy + 10 * u));
      if (y < wy + 5 * u) continue;
      const x = kx + (b.u * 2 - 1) * 96 * u + Math.sin(t * b.w + b.o * 7) * 6 * u;
      const r = b.r * u * (0.5 + s.heatI * 0.9) * (0.7 + 0.6 * frac);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 * bA})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * bA})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Condensation beads and runs on the glass above the waterline.
  if (s.cond > 0.03) {
    ctx.lineCap = 'round';
    COND.forEach(([dx, dy, r, run], i) => {
      const a = s.cond * clamp01((s.cond - i * 0.03) * 3);
      if (a <= 0.03) return;
      const x = kx + dx * u;
      const y = dy * u;
      const rr = r * u * (0.8 + 0.35 * s.cond);
      if (run > 0) {
        const runA = clamp01((s.cond - 0.5) / 0.5);
        if (runA > 0.04) {
          const len = run * u * (0.45 + 0.55 * runA);
          ctx.beginPath();
          ctx.moveTo(x, y + rr);
          ctx.quadraticCurveTo(x - 1.5 * u, y + rr + len * 0.5, x - 0.5 * u, y + rr + len);
          ctx.strokeStyle = `rgba(214, 238, 250, ${0.6 * runA})`;
          ctx.lineWidth = 1.6 * u;
          ctx.stroke();
        }
      }
      ctx.beginPath();
      // The under-shadow carries the bead on the near-white glass; lighter ones vanished at full size.
      ctx.arc(x + 0.7 * u, y + 1.1 * u, rr, 0, TAU);
      ctx.fillStyle = `rgba(84, 118, 148, ${0.62 * a})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, TAU);
      ctx.fillStyle = `rgba(228, 245, 253, ${0.8 * a})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * a})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  }
  ctx.restore();

  // Glass body over the water.
  bodyPath(0);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  bodyPath(10 * u);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.roundRect(kx - 92 * u, 300 * u, 14 * u, 210 * u, 7 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(kx + 58 * u, 310 * u, 8 * u, 190 * u, 4 * u);
  ctx.fill();

  // Lid and knob.
  const lid = ctx.createLinearGradient(0, 238 * u, 0, 266 * u);
  lid.addColorStop(0, '#f0f3f5');
  lid.addColorStop(0.5, '#b9c3ca');
  lid.addColorStop(1, '#8d989f');
  ctx.beginPath();
  ctx.ellipse(kx, 252 * u, 96 * u, 15 * u, 0, 0, TAU);
  ctx.fillStyle = lid;
  ctx.fill();
  ctx.strokeStyle = '#6d767d';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(kx - 15 * u, 218 * u, 30 * u, 24 * u, 8 * u);
  ctx.fillStyle = '#14171a';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.roundRect(kx - 10 * u, 221 * u, 20 * u, 6 * u, 3 * u);
  ctx.fill();

  // Handle.
  ctx.beginPath();
  ctx.moveTo(kx + 108 * u, 292 * u);
  ctx.bezierCurveTo(kx + 172 * u, 306 * u, kx + 176 * u, 452 * u, kx + 104 * u, 486 * u);
  ctx.strokeStyle = '#17191c';
  ctx.lineWidth = 15 * u;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 5 * u;
  ctx.stroke();

  // Base with LED ring and trip switch.
  const base = ctx.createLinearGradient(0, 556 * u, 0, 602 * u);
  base.addColorStop(0, '#2b3034');
  base.addColorStop(1, '#101316');
  ctx.beginPath();
  ctx.roundRect(kx - 118 * u, 556 * u, 236 * u, 46 * u, 10 * u);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(kx - 106 * u, 558 * u, 212 * u, 1.5);
  ctx.beginPath();
  ctx.ellipse(kx, 566 * u, 92 * u, 9 * u, 0, 0, TAU);
  if (s.led) {
    const pulse = 0.75 + 0.25 * Math.sin(t * 6);
    ctx.strokeStyle = `rgba(96, 190, 255, ${0.14 * pulse})`;
    ctx.lineWidth = 14 * u;
    ctx.stroke();
    ctx.strokeStyle = `rgba(96, 190, 255, ${0.35 * pulse})`;
    ctx.lineWidth = 8 * u;
    ctx.stroke();
    ctx.strokeStyle = `rgba(150, 214, 255, ${0.95 * pulse})`;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(64, 76, 86, 0.9)';
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
  }
  // Trip switch: a light lever in a recess — pressed in while heating, flicks up at the trip.
  ctx.save();
  ctx.translate(kx + 64 * u, 581 * u);
  ctx.beginPath();
  ctx.roundRect(-20 * u, -9 * u, 40 * u, 18 * u, 6 * u);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fill();
  const trip = easeOutCubic(s.clickP);
  ctx.translate(0, -2.5 * u * trip);
  ctx.rotate(t < BOIL_END ? rad(15) : lerp(rad(15), rad(-22), trip));
  const lev = ctx.createLinearGradient(0, -7 * u, 0, 7 * u);
  lev.addColorStop(0, '#f2f5f7');
  lev.addColorStop(1, '#aeb8c0');
  ctx.beginPath();
  ctx.roundRect(-17 * u, -7 * u, 34 * u, 14 * u, 6 * u);
  ctx.fillStyle = lev;
  ctx.fill();
  ctx.strokeStyle = '#12161a';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24, 30, 36, 0.55)';
  ctx.lineWidth = 1.4;
  for (let g = -1; g <= 1; g++) {
    ctx.beginPath();
    ctx.moveTo(g * 7 * u, -4 * u);
    ctx.lineTo(g * 7 * u, 4 * u);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(-10.5 * u, 0, 3 * u, 0, TAU);
  if (s.led) {
    ctx.fillStyle = '#58b6ff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 216, 255, 0.9)';
  } else {
    ctx.fillStyle = '#39424a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  }
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Steam curls from the spout.
  if (s.steam > 0.03) {
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const p = (t * 0.14 + k * 0.33) % 1;
      const a = s.steam * Math.sin(Math.PI * p) * [1, 0.8, 0.65][k];
      if (a < 0.04) continue;
      const bx = kx - 147 * u + (k - 1) * 11 * u;
      const sway = Math.sin(t * 1.2 + k * 2) * 16 * u * (0.4 + p);
      const yy = 268 * u - p * 150 * u;
      ctx.beginPath();
      ctx.moveTo(bx, 268 * u);
      ctx.quadraticCurveTo(bx + sway * 0.5, 268 * u - 55 * u, bx + sway, yy);
      ctx.strokeStyle = `rgba(96, 116, 132, ${0.26 * a})`;
      ctx.lineWidth = 9 * u;
      ctx.stroke();
      ctx.strokeStyle = `rgba(96, 116, 132, ${0.72 * a})`;
      ctx.lineWidth = 3.2 * u;
      ctx.stroke();
    }
  }
}

let lastTemp = -1;
let lastPhase = '';
function syncDOM(s) {
  const temp = Math.round(s.temp);
  if (temp !== lastTemp) {
    lastTemp = temp;
    tempEl.textContent = String(temp);
  }
  if (s.phase !== lastPhase) {
    lastPhase = s.phase;
    copy.dataset.phase = s.phase;
  }
}

function frame(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const s = stateAt(t);
  render(s, t);
  syncDOM(s);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
