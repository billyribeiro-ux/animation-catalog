/**
 * Spiral-vending gumball machine. One vend cycle is a pure function of the loop clock:
 * a coin slides into the slot, the knob turns its quarter, a gumball takes the chrome
 * helix — a click at each of the five gates — and pings into the glass base to join the
 * pool before the newest ball rolls out through the delivery port. Pressing the big knob
 * on a live page starts a vend at once instead of waiting for the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11.2;      // s, one full vend cycle
const COIN_T0 = 0.1;    // s, the coin starts its arc into the slot
const COIN_T1 = 1.9;    // s, the coin is in
const KNOB_T0 = 2.2;    // s, the knob starts its quarter turn
const KNOB_T1 = 4.8;    // s, the turn is done
const KNOB_BACK = 5.2;  // s, the knob has sprung back
const SP_T0 = 2.97;     // s, the ratchet releases the gumball into the spiral
const SP_T1 = 6.0;      // s, it leaves the chute
const PING_T1 = 7.61;   // s, it has settled into the pool
const RESET_T0 = 9.8;   // s, the delivery port opens
const RESET_T1 = 10.5;  // s, the newest ball has rolled out
const GATES = 5;        // clicker gates on the spiral
const TURNS = 3.25;     // turns of the helix
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const canvas = document.querySelector('.stage');
const ctx = canvas.getContext('2d');
const baseEl = document.querySelector('[data-base]');
const gatesEl = document.querySelector('[data-gates]');

const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => k * k * (3 - 2 * k);
const POOL_COLORS = ['#e8534a', '#f2b52e'];
const ARRIVE_COLORS = ['#4f8fd6', '#6fae5c', '#e8534a', '#f2b52e', '#b06fd6'];
const POOL_SPOTS = [
  { dx: -64, dy: -22 },
  { dx: -6, dy: -24 },
  { dx: 46, dy: -22 },
];

let W = 1;
let H = 1;
const M = {};
let t0 = null;
let clockOffset = 0;

function layout() {
  W = Math.max(320, canvas.clientWidth || window.innerWidth);
  H = Math.max(240, canvas.clientHeight || window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  M.x = W * 0.545;
  M.w = Math.min(W * 0.40, 460);
  M.y = H * 0.05;
  M.h = H * 0.86;
  M.capH = Math.round(96 * Math.min(1.2, H / 720));
  M.glassX = M.x + 30;
  M.glassW = M.w - 60;
  M.glassTop = M.y + M.capH;
  M.baseH = Math.round(168 * Math.min(1.2, H / 720));
  M.baseTop = M.y + M.h - M.baseH;
  M.glassBot = M.baseTop;
  M.cx = M.glassX + M.glassW / 2;
  M.yTop = M.glassTop + 74;
  M.yBot = M.glassBot - 64;
  M.R = (M.glassW - 92) / 2;
  M.floor = M.y + M.h - 30;
  M.slotX = M.x + M.w * 0.30;
  M.slotY = M.y + 44;
  M.knobX = M.x + M.w * 0.72;
  M.knobY = M.y + 50;
}

function rawT() {
  if (t0 === null) return 0;
  const e = ((performance.now() - t0) / 1000 + clockOffset) % LOOP;
  return e < 0 ? e + LOOP : e;
}

document.fonts.ready.then(() => {
  requestAnimationFrame(() => {
    if (t0 === null) t0 = performance.now();
  });
});

// Pressing the machine starts a vend at once (the gate itself never presses this page).
canvas.addEventListener('pointerdown', () => {
  const cur = rawT();
  if (cur > PING_T1 + 0.4) {
    clockOffset = ((clockOffset + COIN_T0 - 0.04 - cur) % LOOP + LOOP) % LOOP;
  }
});

function vendState(t) {
  let gatesPassed = 0;
  for (let i = 1; i <= GATES; i++) {
    if (t >= SP_T0 + (SP_T1 - SP_T0) * (i / GATES)) gatesPassed++;
  }
  const exitT = RESET_T0 + 0.8 * (RESET_T1 - RESET_T0);
  return {
    coinK: clamp((t - COIN_T0) / (COIN_T1 - COIN_T0)),
    knob:
      t >= KNOB_T0 && t < KNOB_T1
        ? ease((t - KNOB_T0) / (KNOB_T1 - KNOB_T0))
        : t >= KNOB_T1 && t < KNOB_BACK
          ? 1 - ease((t - KNOB_T1) / (KNOB_BACK - KNOB_T1))
          : 0,
    spK: clamp((t - SP_T0) / (SP_T1 - SP_T0)),
    pingK: clamp((t - SP_T1) / (PING_T1 - SP_T1)),
    outK: clamp((t - RESET_T0) / (RESET_T1 - RESET_T0)),
    gatesPassed,
    inBase: t >= SP_T1 + 0.08 && t < exitT ? 3 : 2,
  };
}

function helixPoint(th) {
  const fade = clamp((TURNS * TAU - th) / 0.7);
  return {
    x: M.cx + M.R * Math.sin(th) * fade,
    y: M.yTop + (M.yBot - M.yTop) * (th / (TURNS * TAU)),
    f: (Math.cos(th) + 1) / 2,
  };
}

function poolSpot(i) {
  return { x: M.cx + POOL_SPOTS[i].dx, y: M.floor + POOL_SPOTS[i].dy };
}

function updateReadout(s) {
  baseEl.textContent = String(s.inBase);
  gatesEl.textContent = String(s.gatesPassed);
}

function ball(x, y, r, color, spin, shadow) {
  if (shadow) {
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.92, r * 0.85, r * 0.22, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(40,16,8,0.32)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(60,30,14,0.35)';
  ctx.beginPath();
  ctx.arc(x + Math.cos(spin) * r * 0.55, y + Math.sin(spin) * r * 0.55, r * 0.14, 0, TAU);
  ctx.fill();
}

function drawSpiral(front) {
  const step = 0.05;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    let started = false;
    for (let th = 0; th <= TURNS * TAU + 0.001; th += step) {
      const z = Math.cos(th);
      if (front ? z < 0 : z >= 0) {
        started = false;
        continue;
      }
      const p = helixPoint(th);
      const px = p.x + side * 13 * (0.35 + 0.65 * p.f);
      if (!started) {
        ctx.moveTo(px, p.y);
        started = true;
      } else {
        ctx.lineTo(px, p.y);
      }
    }
    ctx.strokeStyle = front ? 'rgba(216,220,226,0.9)' : 'rgba(126,122,112,0.7)';
    ctx.lineWidth = front ? 3.2 : 2.4;
    ctx.stroke();
  }
  for (let th = 0.15; th < TURNS * TAU; th += 0.42) {
    const z = Math.cos(th);
    if (front ? z < 0 : z >= 0) continue;
    const p = helixPoint(th);
    const half = 13 * (0.35 + 0.65 * p.f);
    ctx.strokeStyle = front ? 'rgba(190,196,204,0.55)' : 'rgba(110,106,98,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - half, p.y);
    ctx.lineTo(p.x + half, p.y);
    ctx.stroke();
  }
}

function drawGates(t) {
  for (let i = 1; i <= GATES; i++) {
    const passT = SP_T0 + (SP_T1 - SP_T0) * (i / GATES);
    const p = helixPoint((i / GATES) * TURNS * TAU);
    const e = Math.exp(-Math.abs(t - passT) * 2.4);
    const a = -Math.PI / 2 + e * 1.5;
    const ticked = t >= passT;
    ctx.strokeStyle = '#d6d9de';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 2);
    ctx.lineTo(p.x + Math.cos(a) * 18, p.y - 2 + Math.sin(a) * 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 2.6, 0, TAU);
    ctx.fillStyle = ticked ? '#e9b45a' : '#8f979e';
    ctx.fill();
    if (e > 0.25) {
      ctx.beginPath();
      ctx.arc(p.x, p.y - 4, 6.5, 0, TAU);
      ctx.fillStyle = `rgba(255,244,214,${0.6 * e})`;
      ctx.fill();
    }
    if (ticked) {
      // every gate the ball has passed keeps its lit tick for the rest of the cycle
      ctx.strokeStyle = '#e9b45a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x + 9, p.y - 6);
      ctx.lineTo(p.x + 13, p.y - 2);
      ctx.lineTo(p.x + 21, p.y - 15);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
}

function draw(t) {
  const s = vendState(t);
  updateReadout(s);
  const cyc = t0 === null ? 0 : Math.floor((performance.now() - t0) / 1000 / LOOP);
  const arriveColor = ARRIVE_COLORS[cyc % ARRIVE_COLORS.length];

  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#f1e8d4');
  wall.addColorStop(1, '#e6dabf');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#dccfac';
  ctx.fillRect(0, H * 0.9, W, H * 0.1);
  ctx.fillStyle = 'rgba(122,96,58,0.25)';
  ctx.fillRect(0, H * 0.9, W, 2);

  ctx.beginPath();
  ctx.ellipse(M.x + M.w / 2, M.y + M.h + 8, M.w * 0.55, 14, 0, 0, TAU);
  ctx.fillStyle = 'rgba(90,60,34,0.18)';
  ctx.fill();

  // Feet
  ctx.fillStyle = '#8f979e';
  ctx.fillRect(M.x + 24, M.y + M.h - 4, 34, 14);
  ctx.fillRect(M.x + M.w - 58, M.y + M.h - 4, 34, 14);

  // Tower interior and centre pole
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(M.glassX, M.glassTop, M.glassW, M.glassBot - M.glassTop);
  ctx.fillStyle = '#8f979e';
  ctx.fillRect(M.cx - 5, M.glassTop + 10, 10, M.glassBot - M.glassTop - 20);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(M.cx - 5, M.glassTop + 10, 2, M.glassBot - M.glassTop - 20);

  drawSpiral(false);

  // Gumball behind the front rails
  let sphere = null;
  if (s.spK > 0 && s.spK < 1) {
    const th = s.spK * TURNS * TAU;
    const p = helixPoint(th);
    sphere = { x: p.x, y: p.y, z: Math.cos(th), spin: th * 2.5 };
    if (sphere.z < 0) ball(sphere.x, sphere.y, 48 * (1 + 0.12 * sphere.z), arriveColor, sphere.spin, false);
  }
  drawSpiral(true);
  if (sphere && sphere.z >= 0) ball(sphere.x, sphere.y, 48 * (1 + 0.12 * sphere.z), arriveColor, sphere.spin, false);
  drawGates(t); // over the ball, so the flap it has just knocked stays readable

  // Tower glass
  ctx.fillStyle = 'rgba(210,226,235,0.12)';
  ctx.fillRect(M.glassX, M.glassTop, M.glassW, M.glassBot - M.glassTop);
  ctx.save();
  ctx.beginPath();
  ctx.rect(M.glassX, M.glassTop, M.glassW, M.glassBot - M.glassTop);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.moveTo(M.glassX + M.glassW * 0.62, M.glassTop);
  ctx.lineTo(M.glassX + M.glassW * 0.82, M.glassTop);
  ctx.lineTo(M.glassX + M.glassW * 0.52, M.glassBot);
  ctx.lineTo(M.glassX + M.glassW * 0.32, M.glassBot);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#c9ccd2';
  ctx.lineWidth = 3;
  ctx.strokeRect(M.glassX, M.glassTop, M.glassW, M.glassBot - M.glassTop);

  // Base: interior, pool, arriving ball
  ctx.fillStyle = '#221510';
  ctx.fillRect(M.glassX, M.baseTop, M.glassW, M.y + M.h - 14 - M.baseTop);
  for (let i = 0; i < 2; i++) {
    const sp2 = poolSpot(i);
    ball(sp2.x, sp2.y, 26, POOL_COLORS[i], i * 2.1, true);
  }
  if (s.spK >= 1 && s.pingK < 1) {
    const spot = poolSpot(2);
    const k = s.pingK;
    if (k < 0.62) {
      const f = ease(k / 0.62);
      ball(M.cx + (spot.x - M.cx) * f, M.yBot + (spot.y - M.yBot) * f * f, 34, arriveColor, 8 + f * 4, false);
    } else {
      const f = (k - 0.62) / 0.38;
      ball(spot.x, spot.y - Math.sin(Math.PI * f) * 16, 34, arriveColor, 12, true);
      const landT = SP_T1 + 0.62 * (PING_T1 - SP_T1);
      const ringK = clamp((t - landT) / 0.9);
      if (ringK > 0 && ringK < 1) {
        const fade = 1 - ringK;
        ctx.strokeStyle = `rgba(255,240,200,${0.55 * fade})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(spot.x, spot.y + 18, 26 + 58 * ringK, (26 + 58 * ringK) * 0.3, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,240,200,${0.5 * fade})`;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (const ang of [-2.45, -1.95, -1.2, -0.7]) {
          ctx.beginPath();
          ctx.moveTo(spot.x + Math.cos(ang) * 44, spot.y + Math.sin(ang) * 44);
          ctx.lineTo(spot.x + Math.cos(ang) * 56, spot.y + Math.sin(ang) * 56);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
      }
    }
  } else if (s.inBase === 3 && s.outK <= 0) {
    const spot = poolSpot(2);
    ball(spot.x, spot.y, 26, arriveColor, 1.2, true);
  }
  if (s.outK > 0) {
    const spot = poolSpot(2);
    const rx = spot.x + ease(s.outK) * (M.glassX + M.glassW + 26 - spot.x);
    ball(rx, spot.y, 26, arriveColor, s.outK * 9, s.outK < 0.25);
  }
  ctx.fillStyle = 'rgba(210,226,235,0.10)';
  ctx.fillRect(M.glassX, M.baseTop, M.glassW, M.y + M.h - 14 - M.baseTop);
  ctx.strokeStyle = '#c9ccd2';
  ctx.lineWidth = 3;
  ctx.strokeRect(M.glassX, M.baseTop, M.glassW, M.y + M.h - 14 - M.baseTop);

  // Delivery port and flap on the right of the base
  const portY = M.floor - 34;
  ctx.fillStyle = '#120a06';
  ctx.fillRect(M.glassX + M.glassW - 4, portY, 24, 34);
  ctx.save();
  ctx.translate(M.glassX + M.glassW - 4, portY);
  ctx.rotate(ease(clamp(s.outK * 2.2)) * 1.15);
  ctx.fillStyle = '#c9ccd2';
  ctx.fillRect(0, 0, 20, 26);
  ctx.strokeStyle = '#8f979e';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(0, 0, 20, 26);
  ctx.restore();

  // Red enamel pillars
  const pillarH = M.glassBot - M.glassTop + 8;
  for (const px of [M.x, M.x + M.w - 30]) {
    ctx.beginPath();
    ctx.roundRect(px, M.glassTop - 4, 30, pillarH, 6);
    ctx.fillStyle = '#bf3b2c';
    ctx.fill();
    ctx.strokeStyle = '#8e2a20';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(px + 4, M.glassTop, 4, pillarH - 10);
  }

  // Top cap
  ctx.beginPath();
  ctx.moveTo(M.x, M.glassTop + 2);
  ctx.lineTo(M.x, M.y + 26);
  ctx.quadraticCurveTo(M.x, M.y, M.x + 26, M.y);
  ctx.lineTo(M.x + M.w - 26, M.y);
  ctx.quadraticCurveTo(M.x + M.w, M.y, M.x + M.w, M.y + 26);
  ctx.lineTo(M.x + M.w, M.glassTop + 2);
  ctx.closePath();
  ctx.fillStyle = '#bf3b2c';
  ctx.fill();
  ctx.strokeStyle = '#8e2a20';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(M.x + 10, M.glassTop - 12, M.w - 20, 6);
  ctx.fillStyle = '#8e2a20';
  ctx.fillRect(M.x + 6, M.glassTop - 6, M.w - 12, 8);

  // Coin: arcs in large across the wall, tilts at the slot's mouth, then slides in behind
  // the plate — ghost coins and speed lines carry the motion. Drawn first so the plate
  // covers it as it enters the slot.
  if (s.coinK < 1) {
    const FLIGHT = 0.55; // share of the coin's travel spent arcing to the mouth
    const sx = M.x - 76;
    const sy = M.y + 70;
    const ex = M.slotX + 2;
    const ey = M.slotY - 28;
    const qx = sx + 124;
    const qy = M.y - 20;
    const at = (u) => ({
      x: (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * qx + u * u * ex,
      y: (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * qy + u * u * ey,
    });
    let px, py, tilt = 0, squash = 1;
    if (s.coinK < FLIGHT) {
      const f = ease(s.coinK / FLIGHT);
      ({ x: px, y: py } = at(f));
      tilt = -0.55 + f * 0.6;
      for (let i = 3; i >= 1; i--) {
        const ft = f - i * 0.11;
        if (ft <= 0.02) continue;
        const gp = at(ft);
        ctx.globalAlpha = 0.09 + (3 - i) * 0.07;
        ctx.beginPath();
        ctx.arc(gp.x, gp.y, 30 - i * 3.5, 0, TAU);
        ctx.fillStyle = '#d8ab3f';
        ctx.fill();
      }
      const back = at(Math.max(0.02, f - 0.07));
      const ang = Math.atan2(py - back.y, px - back.x);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(196,148,44,0.5)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (const off of [16, -15]) {
        const nx = -Math.sin(ang) * off;
        const ny = Math.cos(ang) * off;
        ctx.beginPath();
        ctx.moveTo(px - Math.cos(ang) * 38 + nx, py - Math.sin(ang) * 38 + ny);
        ctx.lineTo(px - Math.cos(ang) * 72 + nx, py - Math.sin(ang) * 72 + ny);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    } else {
      const f = (s.coinK - FLIGHT) / (1 - FLIGHT);
      px = ex - 2 * f;
      py = ey + 36 * f;
      tilt = 0.05;
      squash = 1 - 0.62 * f;
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    ctx.scale(squash, 1);
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fillStyle = '#d8ab3f';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#a8812c';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, TAU);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(140,104,36,0.7)';
    ctx.stroke();
    ctx.fillStyle = '#8a6a24';
    ctx.font = `700 16px 'Inter Var', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', 0, 0.5);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.roundRect(M.slotX - 30, M.slotY - 22, 60, 44, 6);
  ctx.fillStyle = '#cdd2d8';
  ctx.fill();
  ctx.strokeStyle = '#8f979e';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(M.slotX - 6, M.slotY - 16, 12, 32, 4);
  ctx.fillStyle = '#1a1410';
  ctx.fill();

  // Price plate
  ctx.beginPath();
  ctx.roundRect(M.cx - 66, M.y + 24, 132, 34, 5);
  ctx.fillStyle = '#cdd2d8';
  ctx.fill();
  ctx.strokeStyle = '#8f979e';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#6e6a66';
  ctx.font = `700 13px 'Inter Var', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('1¢ — ONE TURN', M.cx, M.y + 46);
  ctx.textAlign = 'left';

  // Knob
  ctx.beginPath();
  ctx.arc(M.knobX, M.knobY, 30, 0, TAU);
  ctx.fillStyle = '#cdd2d8';
  ctx.fill();
  ctx.strokeStyle = '#8f979e';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.save();
  ctx.translate(M.knobX, M.knobY);
  ctx.rotate(s.knob * Math.PI * 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, TAU);
  ctx.fillStyle = '#8e2a20';
  ctx.fill();
  ctx.strokeStyle = '#6e1e16';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-19, -5, 38, 10, 5);
  ctx.fillStyle = '#d6d9de';
  ctx.fill();
  ctx.strokeStyle = '#8f979e';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, TAU);
  ctx.fillStyle = '#d6d9de';
  ctx.fill();
  ctx.restore();
}

window.addEventListener('resize', layout);
layout();
draw(0);
function frame() {
  draw(rawT());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
