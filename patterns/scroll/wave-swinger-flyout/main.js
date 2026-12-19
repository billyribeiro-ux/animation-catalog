/**
 * Wave swinger, spun up by scroll. Chairs hang slack in a neat ring at the top of the page,
 * the painted board turns and the chains lift into a cone through the middle, and at the
 * end the swings ride at full tilt, fanned by a wave, over the fairground lights. Chair
 * angles, chain sag, the speed arcs and the chain-angle gauge all come from one progress
 * value, so the readout and the drawing always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;    // scroll track height, in viewports
const ROT_TURNS = 2.4;   // full turns of the board across the whole scroll
const CHAIRS = 10;       // swings around the board
const CHAIN_LEN = 142;   // chain length, in scaled px
const TILT_MAX = 62;     // chain angle from vertical at full tilt, degrees
const WAVE_MAX = 13;     // wave amplitude between neighbouring swings at full tilt, degrees
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const stateEl = document.querySelector('[data-state]');

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.6, Math.min(1.35, Math.min(W / 1280, H / 720)));
}
resize();
window.addEventListener('resize', resize);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(31);
const STARS = Array.from({ length: 52 }, () => ({ x: rnd(), y: rnd() * 0.5, r: 0.6 + rnd() * 1.3, a: 0.3 + rnd() * 0.5 }));
const DECK = ['#f2e6d6', '#d64b2e', '#20655f'];
const SEATS = ['#e8dbc4', '#d64b2e', '#4d8f8a', '#e3b23c'];
const SHIRTS = ['#c8574b', '#4d8f8a', '#e3b23c', '#8f6bab', '#d98e4a'];
const BOOTHS = [
  { x: 0.055, w: 150, h: 74, c: '#d64b2e' },
  { x: 0.25, w: 120, h: 60, c: '#4d8f8a' },
  { x: 0.54, w: 170, h: 80, c: '#e3b23c' },
  { x: 0.79, w: 140, h: 66, c: '#c8574b' },
];

function draw(p) {
  const mx = W * 0.67;
  const my = H * 0.46;
  const gy = H * 0.865;
  const R = Math.min(W * 0.185, H * 0.32);
  const K = 0.34;
  const L = CHAIN_LEN * U;

  // Ride state: one pure function of progress.
  const rot = p * ROT_TURNS * TAU;
  let tiltBase;
  let waveAmp = 0;
  let spinA = 0;
  let state;
  if (p < 0.18) {
    const t = p / 0.18;
    tiltBase = lerp(1.5, 4, t) * DEG;
    spinA = 0.25 * t;
    state = 'SLACK · BOARD IDLE';
  } else if (p < 0.62) {
    const t = (p - 0.18) / 0.44;
    tiltBase = lerp(4, 38, smooth(t)) * DEG;
    spinA = 0.25 + 0.75 * t;
    waveAmp = 6 * t * DEG;
    state = 'LIFTING · BOARD TURNING';
  } else {
    const t = (p - 0.62) / 0.38;
    tiltBase = lerp(38, TILT_MAX, smooth(t)) * DEG;
    spinA = 1;
    waveAmp = lerp(6, WAVE_MAX, t) * DEG;
    state = 'FULL TILT · SWINGS FANNED';
  }
  const wavePhase = rot * 1.5 + 0.7;

  // Sky, dusk glow and stars.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#131024');
  sky.addColorStop(0.6, '#221a38');
  sky.addColorStop(0.85, '#3b2440');
  sky.addColorStop(1, '#4e2c3c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const dusk = ctx.createRadialGradient(mx, gy, 20, mx, gy, H * 0.6);
  dusk.addColorStop(0, 'rgba(255, 150, 90, 0.14)');
  dusk.addColorStop(1, 'rgba(255, 150, 90, 0)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#d3d8e8';
  STARS.forEach((s) => {
    ctx.globalAlpha = s.a;
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * H, s.r * U, 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Strings of fairground lanterns, right of the copy column.
  const strings = [
    [W * 0.34, H * 0.05, W * 0.66, H * 0.17, W, H * 0.1],
    [W * 0.42, H * 0.13, W * 0.72, H * 0.225, W, H * 0.17],
  ];
  strings.forEach(([x0, y0, cxp, cyp, x1, y1], si) => {
    ctx.strokeStyle = '#3a2b28';
    ctx.lineWidth = 1.5 * U;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cxp, cyp, x1, y1);
    ctx.stroke();
    for (let t = 0.08; t <= 0.93; t += 0.06) {
      const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cxp + t * t * x1;
      const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cyp + t * t * y1;
      const halo = ctx.createRadialGradient(bx, by, 0.5, bx, by, 8 * U);
      halo.addColorStop(0, `rgba(255, 190, 110, ${si ? 0.22 : 0.3})`);
      halo.addColorStop(1, 'rgba(255, 190, 110, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(bx - 8 * U, by - 8 * U, 16 * U, 16 * U);
      ctx.fillStyle = '#ffc06a';
      ctx.beginPath();
      ctx.arc(bx, by, 2.4 * U, 0, TAU);
      ctx.fill();
    }
  });

  // Ground, booths with lit signs, and the ride's shadow.
  ctx.fillStyle = '#0d0a15';
  ctx.fillRect(0, gy, W, H - gy);
  BOOTHS.forEach((b) => {
    const bx = b.x * W;
    const bw = b.w * U;
    const bh = b.h * U;
    ctx.fillStyle = '#191324';
    ctx.strokeStyle = '#2c2138';
    ctx.lineWidth = 1.5 * U;
    ctx.beginPath();
    ctx.moveTo(bx, gy);
    ctx.lineTo(bx, gy - bh);
    ctx.lineTo(bx + bw / 2, gy - bh - 20 * U);
    ctx.lineTo(bx + bw, gy - bh);
    ctx.lineTo(bx + bw, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = b.c;
    ctx.fillRect(bx + bw * 0.16, gy - bh + 8 * U, bw * 0.68, 15 * U);
    ctx.globalAlpha = 0.9;
    ctx.fillRect(bx + bw * 0.18, gy - bh + 10 * U, bw * 0.64, 13 * U);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#2c2138';
    ctx.beginPath();
    ctx.moveTo(bx, gy - 16 * U);
    ctx.lineTo(bx + bw, gy - 16 * U);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(5, 3, 10, 0.5)';
  ctx.beginPath();
  ctx.ellipse(mx, gy + 8 * U, R * 1.15, 10 * U, 0, 0, TAU);
  ctx.fill();

  // Swing geometry: attachment on the rim, chain tilted outward, wave between swings.
  const chairs = [];
  for (let i = 0; i < CHAIRS; i++) {
    const a = rot + (i / CHAIRS) * TAU;
    const ax = mx + R * Math.cos(a);
    const ay = my + R * K * Math.sin(a);
    const tilt = tiltBase + waveAmp * Math.sin(wavePhase + (i * TAU) / CHAIRS);
    const out = L * Math.sin(tilt);
    chairs.push({
      i,
      a,
      ax,
      ay,
      tilt,
      cx: ax + Math.cos(a) * out,
      cy: ay + K * Math.sin(a) * out + L * Math.cos(tilt),
    });
  }

  const drawChair = (c, back) => {
    const sag = (1 - clamp(c.tilt / (28 * DEG), 0, 1)) * 10 * U;
    const side = Math.cos(c.a) >= 0 ? 1 : -1;
    ctx.save();
    if (back) ctx.globalAlpha = 0.68;
    // chains, with catenary sag while slack
    ctx.strokeStyle = back ? '#8f887c' : '#d9d2c2';
    ctx.lineWidth = 2 * U;
    [[-3, -8], [3, 8]].forEach(([o0, o1]) => {
      ctx.beginPath();
      ctx.moveTo(c.ax + o0 * U, c.ay);
      ctx.quadraticCurveTo((c.ax + c.cx) / 2 + o0 * 1.4 * U, (c.ay + c.cy) / 2 + sag, c.cx + o1 * U, c.cy - 2 * U);
      ctx.stroke();
    });
    // chair and rider
    ctx.translate(c.cx, c.cy);
    ctx.rotate(c.tilt * 0.35 * Math.cos(c.a));
    const seat = SEATS[c.i % SEATS.length];
    ctx.strokeStyle = back ? '#6f6759' : '#e8dbc4';
    ctx.lineWidth = 3 * U;
    ctx.beginPath();
    ctx.moveTo(-11 * U, 2 * U);
    ctx.lineTo(11 * U, 2 * U);
    ctx.stroke();
    ctx.fillStyle = seat;
    ctx.strokeStyle = 'rgba(20, 14, 26, 0.7)';
    ctx.lineWidth = 1.4 * U;
    ctx.beginPath();
    ctx.roundRect(side * 13 * U, -12 * U, 5 * U, 18 * U, 2 * U);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-13 * U, 4 * U, 26 * U, 10 * U, 3 * U);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = SHIRTS[c.i % SHIRTS.length];
    ctx.beginPath();
    ctx.roundRect(-5 * U, -22 * U, 10 * U, 14 * U, 4 * U);
    ctx.fill();
    ctx.strokeStyle = '#e2b48d';
    ctx.lineWidth = 2 * U;
    ctx.beginPath();
    ctx.moveTo(-5 * U, -18 * U);
    ctx.lineTo(side * 9 * U, -6 * U);
    ctx.moveTo(5 * U, -18 * U);
    ctx.lineTo(side * 9 * U, -6 * U);
    ctx.stroke();
    ctx.fillStyle = '#e2b48d';
    ctx.beginPath();
    ctx.arc(0, -27 * U, 5 * U, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#2b2320';
    ctx.lineWidth = 2.5 * U;
    ctx.beginPath();
    ctx.moveTo(side * 4 * U, 14 * U);
    ctx.lineTo(side * 8 * U, 23 * U);
    ctx.stroke();
    ctx.restore();
  };

  chairs.forEach((c) => {
    if (Math.sin(c.a) < 0) drawChair(c, true);
  });

  // Speed arcs trailing the board while it turns.
  if (spinA > 0.03) {
    ctx.strokeStyle = `rgba(242, 230, 214, ${0.12 + 0.35 * spinA})`;
    ctx.lineWidth = 2.5 * U;
    for (let k = 0; k < 3; k++) {
      const a0 = rot - 0.45 - k * 0.34;
      ctx.beginPath();
      ctx.arc(mx, my, R + 16 * U + (k % 2) * 7 * U, a0, a0 + 0.3);
      ctx.stroke();
    }
  }

  // The board: painted sectors, rim band, scalloped fringe, hub and finial.
  for (let k = 0; k < 12; k++) {
    const a1 = rot + (k / 12) * TAU;
    const a2 = a1 + TAU / 12;
    ctx.fillStyle = DECK[k % 3];
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.ellipse(mx, my, R - 6 * U, (R - 6 * U) * K, 0, a1, a2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#2b1e2c';
  ctx.lineWidth = 8 * U;
  ctx.beginPath();
  ctx.ellipse(mx, my, R - 4 * U, (R - 4 * U) * K, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242, 230, 214, 0.7)';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.ellipse(mx, my, R - 11 * U, (R - 11 * U) * K, 0, 0, TAU);
  ctx.stroke();
  for (let k = 0; k < 24; k++) {
    const a = rot + (k / 24) * TAU + TAU / 48;
    if (Math.sin(a) < -0.15) continue;
    const px = mx + (R + U) * Math.cos(a);
    const py = my + ((R + U) * K + U) * Math.sin(a);
    ctx.fillStyle = k % 2 ? '#d64b2e' : '#f2e6d6';
    ctx.beginPath();
    ctx.arc(px, py + 3 * U, 7 * U, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#f2e6d6';
  ctx.strokeStyle = '#241a26';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.ellipse(mx, my, 34 * U, 12 * U, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d64b2e';
  ctx.beginPath();
  ctx.ellipse(mx, my, 16 * U, 6 * U, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#241a26';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.moveTo(mx, my - 8 * U);
  ctx.lineTo(mx, my - 56 * U);
  ctx.stroke();
  ctx.fillStyle = '#d64b2e';
  ctx.beginPath();
  ctx.moveTo(mx - 14 * U, my - 56 * U);
  ctx.lineTo(mx, my - 90 * U);
  ctx.lineTo(mx + 14 * U, my - 56 * U);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2e6d6';
  ctx.beginPath();
  ctx.arc(mx, my - 94 * U, 4 * U, 0, TAU);
  ctx.fill();

  chairs.forEach((c) => {
    if (Math.sin(c.a) >= 0) drawChair(c, false);
  });

  // The measure: the front-most swing, its chain against a dashed plumb line.
  let best = chairs[0];
  chairs.forEach((c) => {
    if (Math.sin(c.a) > Math.sin(best.a)) best = c;
  });
  const dirAng = Math.atan2(best.cy - best.ay, best.cx - best.ax);
  ctx.save();
  ctx.strokeStyle = 'rgba(240, 230, 215, 0.5)';
  ctx.lineWidth = 1.2 * U;
  ctx.setLineDash([5 * U, 6 * U]);
  ctx.beginPath();
  ctx.moveTo(best.ax, best.ay);
  ctx.lineTo(best.ax, best.ay + L);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffb45e';
  ctx.lineWidth = 1.6 * U;
  ctx.beginPath();
  ctx.arc(best.ax, best.ay, 30 * U, Math.PI / 2, dirAng, dirAng < Math.PI / 2);
  ctx.stroke();
  const mid = (Math.PI / 2 + dirAng) / 2;
  const lx = best.ax + Math.cos(mid) * 48 * U;
  const ly = best.ay + Math.sin(mid) * 48 * U;
  ctx.fillStyle = 'rgba(19, 14, 30, 0.88)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(lx - 20 * U, ly - 10 * U, 40 * U, 20 * U, 4 * U);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = `700 ${Math.round(12.5 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${String(Math.round(best.tilt / DEG)).padStart(2, '0')}°`, lx, ly + 0.5);
  ctx.restore();

  // Readout from the same value the measure draws.
  angleEl.textContent = `${String(Math.round(best.tilt / DEG)).padStart(2, '0')}°`;
  stateEl.textContent = state;
}

function frame() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  draw(max > 0 ? clamp(window.scrollY / max, 0, 1) : 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
