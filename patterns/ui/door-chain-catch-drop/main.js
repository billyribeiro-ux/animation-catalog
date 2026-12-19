/**
 * Door chain. Click the door: the chain's nickel tab lifts and drops into the slotted catch
 * with a click, then the door opens a hand-width and the links run out taut, each settling
 * on its own swing. Frames are a pure function of the time since the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_T = [0.05, 0.35]; // seconds: tab lifts clear of its slack hang
const DROP_T = [0.5, 0.72]; // seconds: tab drops into the catch
const SWING_T = [0.72, 1.62]; // seconds: door swings to a hand-width
const GAP_OPEN = 94; // px the free edge travels: wide enough for the 12 straight links to lie end to end
const LINKS = 12; // links in the chain
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chainEl = document.querySelector('[data-chain]');
const hit = document.querySelector('.door-hit');

const W = 1280;
const H = 720;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let fit = 1;
let ox = 0;
let oy = 0;
let bgCache = null;
let vigCache = null;

function buildCaches() {
  bgCache = document.createElement('canvas');
  bgCache.width = canvas.width;
  bgCache.height = canvas.height;
  const b = bgCache.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cw = canvas.width / DPR;
  const ch = canvas.height / DPR;
  const wall = b.createLinearGradient(0, 0, 0, ch);
  wall.addColorStop(0, '#2a231c');
  wall.addColorStop(1, '#1f1913');
  b.fillStyle = wall;
  b.fillRect(0, 0, cw, ch);
  b.save();
  b.translate(ox, oy);
  b.scale(fit, fit);
  b.fillStyle = '#463a2a';
  b.fillRect(316, 22, 658, 18);
  b.fillRect(316, 22, 34, 682);
  b.fillRect(940, 22, 34, 682);
  b.fillStyle = 'rgba(255, 220, 160, 0.28)';
  b.fillRect(348, 40, 2, 660);
  b.fillRect(940, 40, 2, 660);
  b.fillRect(316, 38, 658, 2);
  b.fillStyle = '#2e251b';
  b.fillRect(0, 700, W, 8);
  b.fillStyle = '#191410';
  b.fillRect(0, 708, W, 12);
  b.restore();

  vigCache = document.createElement('canvas');
  vigCache.width = canvas.width;
  vigCache.height = canvas.height;
  const v = vigCache.getContext('2d');
  v.setTransform(DPR, 0, 0, DPR, 0, 0);
  const vig = v.createRadialGradient(cw / 2, ch / 2, 300, cw / 2, ch / 2, 760);
  vig.addColorStop(0, 'rgba(10, 8, 6, 0)');
  vig.addColorStop(1, 'rgba(10, 8, 6, 0.3)');
  v.fillStyle = vig;
  v.fillRect(0, 0, cw, ch);
}

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  fit = Math.max(w / W, h / H);
  ox = (w - W * fit) / 2;
  oy = (h - H * fit) / 2;
  buildCaches();
}
new ResizeObserver(layout).observe(hero);
layout();

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const outCubic = (x) => 1 - (1 - x) ** 3;
const inCubic = (x) => x * x * x;
const inOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

// Geometry (design space 1280x720)
const EDGE = 350; // free edge when closed
const HINGE = 940; // hinge edge
const CATCH = { x: 334, y: 244 }; // slot centre on the jamb plate
const ANCHOR_U = 0.965; // door plate position along the face (0 hinge, 1 free edge)
const SLACK_END = { x: 334, y: 448 };
const LIFT_END = { x: 334, y: 292 };
const SEAT = { x: 334, y: 252 };

let t0 = null;
hit.addEventListener('click', () => {
  t0 = performance.now();
});

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), Math.max(0, Math.min(r, w / 2, h / 2)));
}

function draw(nowMs) {
  const idle = t0 === null;
  const t = idle ? 0 : (nowMs - t0) / 1000;

  // the door is pushed: it runs most of its travel, then eases against the chain
  let open = 0;
  if (!idle && t < 0) open = 1 - outCubic(clamp01((t + 0.62) / 0.34));
  else if (!idle && t >= SWING_T[0]) {
    const p = clamp01((t - SWING_T[0]) / (SWING_T[1] - SWING_T[0]));
    open = p < 0.8 ? (0.9 * p) / 0.8 : 0.9 + 0.1 * outCubic((p - 0.8) / 0.2);
  }
  const fx = EDGE + GAP_OPEN * open;
  const xAt = (u) => HINGE + (fx - HINGE) * u;
  const anchor = { x: xAt(ANCHOR_U), y: 288 };

  // chain free end and the hang of its body
  let ex = SLACK_END.x;
  let ey = SLACK_END.y;
  let droop = 500; // control height of the hanging loop
  let sag = 1; // drives the per-link sway
  if (!idle && t < 0) {
    if (t < -0.28) {
      ex = SEAT.x;
      ey = SEAT.y;
      droop = 400;
      sag = 0.3;
    } else {
      const p = clamp01((t + 0.28) / 0.28);
      ey = SEAT.y + (SLACK_END.y - SEAT.y) * inCubic(p);
      droop = 400 + 100 * p;
      sag = 0.3 + 0.7 * p;
    }
  } else if (!idle && t >= LIFT_T[0] && t < LIFT_T[1]) {
    const p = outCubic(clamp01((t - LIFT_T[0]) / (LIFT_T[1] - LIFT_T[0])));
    ey = SLACK_END.y + (LIFT_END.y - SLACK_END.y) * p;
    droop = 500 - 100 * p;
    sag = 1 - 0.6 * p;
  } else if (!idle && t >= LIFT_T[1] && t < DROP_T[0]) {
    ey = LIFT_END.y + 2 * Math.sin(t * 9);
    droop = 400;
    sag = 0.4;
  } else if (!idle && t >= DROP_T[0] && t < DROP_T[1]) {
    const p = inCubic(clamp01((t - DROP_T[0]) / (DROP_T[1] - DROP_T[0])));
    ey = LIFT_END.y + (SEAT.y - LIFT_END.y) * p;
    droop = 400;
    sag = 0.35;
  } else if (!idle && t >= DROP_T[1]) {
    ex = SEAT.x;
    ey = SEAT.y;
    droop = 400 - 130 * open; // loop hangs deep at first; control glides onto the chord line (270) so the chain is straight as open reaches 1
    sag = 0.3 - 0.15 * open;
    if (t > SWING_T[1]) droop += 8 * Math.exp(-(t - SWING_T[1]) * 6) * Math.sin((t - SWING_T[1]) * 22);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgCache, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(fit, fit);

  // hallway light through the gap
  if (fx > EDGE + 1) {
    const g = ctx.createLinearGradient(0, 40, 0, 700);
    g.addColorStop(0, '#e9a75c');
    g.addColorStop(0.45, '#ffe2ae');
    g.addColorStop(1, '#d89a54');
    ctx.fillStyle = g;
    ctx.fillRect(EDGE, 40, fx - EDGE, 660);
    const pg = ctx.createLinearGradient(0, 700, 0, 720);
    pg.addColorStop(0, 'rgba(255, 205, 138, 0.6)');
    pg.addColorStop(1, 'rgba(255, 205, 138, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(EDGE, 700);
    ctx.lineTo(fx, 700);
    ctx.lineTo(fx - 80, 720);
    ctx.lineTo(EDGE - 110, 720);
    ctx.closePath();
    ctx.fill();
  }

  // door face
  ctx.beginPath();
  ctx.moveTo(fx, 40 - 16 * open);
  ctx.lineTo(HINGE, 40);
  ctx.lineTo(HINGE, 700);
  ctx.lineTo(fx, 700);
  ctx.closePath();
  ctx.fillStyle = '#2f4a40';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 226, 216, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx, 40 - 16 * open);
  ctx.lineTo(fx, 700);
  ctx.stroke();

  // moulded panels
  for (const [y0, y1] of [[116, 360], [398, 632]]) {
    ctx.beginPath();
    ctx.moveTo(xAt(0.3), y0);
    ctx.lineTo(xAt(0.8), y0);
    ctx.lineTo(xAt(0.8), y1);
    ctx.lineTo(xAt(0.3), y1);
    ctx.closePath();
    ctx.fillStyle = '#2a4239';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // peephole with its shadow
  const phx = xAt(0.62);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(phx + 5, 264, 26, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(phx, 252, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#b08d4a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(phx, 252, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#10131a';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 230, 180, 0.6)';
  ctx.beginPath();
  ctx.arc(phx - 2, 249, 2, 0, Math.PI * 2);
  ctx.fill();

  // knob near the free edge
  const kx = xAt(0.9);
  rr(kx - 9, 358, 18, 52, 8);
  ctx.fillStyle = '#3a3327';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(kx, 384, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#b08d4a';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
  ctx.beginPath();
  ctx.arc(kx - 3, 380, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // hinges on the hinge edge
  for (const hy of [140, 400, 612]) {
    rr(912, hy, 36, 46, 5);
    ctx.fillStyle = '#6f5827';
    ctx.fill();
    rr(944, hy + 6, 10, 34, 4);
    ctx.fillStyle = '#8a6d3a';
    ctx.fill();
  }

  // catch plate on the jamb, with its slot
  rr(306, 206, 44, 96, 6);
  ctx.fillStyle = '#c9ccd2';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 44, 52, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  rr(326, 222, 14, 40, 6);
  ctx.fillStyle = '#2c2f36';
  ctx.fill();
  ctx.fillStyle = '#6a6f78';
  for (const [sx, sy] of [[314, 214], [342, 214], [314, 294], [342, 294]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // door plate travelling with the door
  const dpx = xAt(ANCHOR_U);
  rr(dpx - 21, 206, 42, 96, 6);
  ctx.fillStyle = '#ccd0d6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 44, 52, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#6a6f78';
  for (const [sx, sy] of [[dpx - 13, 214], [dpx + 13, 214], [dpx - 13, 294], [dpx + 13, 294]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#4a4f58';
  ctx.fill();

  // the chain: links along a sagging curve, each with its own sway
  const mx = (anchor.x + ex) / 2;
  const my = droop;
  const at = (s) => {
    const u = 1 - s;
    return {
      x: u * u * anchor.x + 2 * u * s * mx + s * s * ex,
      y: u * u * anchor.y + 2 * u * s * my + s * s * ey,
    };
  };
  for (let i = 0; i < LINKS; i++) {
    const s = (i + 0.5) / LINKS;
    const p = at(s);
    const q = at(Math.min(1, s + 0.02));
    const ang = Math.atan2(q.y - p.y, q.x - p.x) + sag * 0.18 * Math.sin((nowMs / 1000) * 1.5 + i * 0.9);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    rr(-6.5, -5.5, 13, 11, 5.5);
    ctx.fillStyle = i % 2 ? '#b9bec6' : '#d8dbe0';
    ctx.fill();
    ctx.strokeStyle = 'rgba(44, 48, 56, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
  rr(ex - 7, ey - 8, 14, 30, 6);
  ctx.fillStyle = '#d3d7dd';
  ctx.fill();
  ctx.strokeStyle = 'rgba(44, 48, 56, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // seat flash
  if (!idle && t >= DROP_T[1] && t < DROP_T[1] + 0.3) {
    const p = (t - DROP_T[1]) / 0.3;
    ctx.strokeStyle = `rgba(255, 217, 138, ${0.5 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CATCH.x, CATCH.y, 10 + 30 * p, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(vigCache, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // readout follows the drawing
  let state = 'Slack';
  if (!idle) {
    if (t < 0) state = t < -0.3 ? 'Taut' : 'Slack';
    else if (open >= 0.9) state = 'Taut'; // the chain is straight only once the opening has nearly run out
    else if (t >= DROP_T[1]) state = 'Set';
    else if (t >= LIFT_T[0]) state = 'Setting';
  }
  if (chainEl.textContent !== state) chainEl.textContent = state;
}

draw(performance.now());
requestAnimationFrame(function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
});
