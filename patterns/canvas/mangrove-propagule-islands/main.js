/**
 * Mangrove propagule islands. A turbid tide flat seen from just above the water: propagules
 * drift in root-down, the ones that reach the mud shoal plant upright, silt accretes into
 * mounds that merge into a young mangrove key with saplings, and a wash of turbid water
 * resets the cycle. Everything is a pure function of the clock t, so the loop is seamless.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 16; // seconds for one drift-plant-accrete-wash cycle
const FLIP = 15.2; // the scene state rolls over to the next cycle, hidden under the wash
const WASH_RISE = 14.6; // the turbid wash starts covering the flat
const WASH_FALL = 1.3; // the wash has fully receded by this time
const HORIZON = 212;
const SHOAL = { x: 895, y: 512, ry: 30 };
const WATERLINE = 505;
const POD_CENTER_Y = 430; // height of a planted pod's centre above the mud
const STRIKE_TIMES = [3.0, 3.5, 4.0, 4.4, 4.8, 5.2, 5.5, 5.9, 6.4]; // when each propagule strikes
const STRIKE_X = [700, 805, 905, 1005, 760, 1105, 860, 1160, 955];
const LANES = [330, 445, 380, 410, 335, 465, 355, 325, 425]; // drift lane of each propagule
const DRIFT_SPAN = 7.8; // seconds afloat before striking
const MOUND_T = 4.2; // seconds of silt accretion around a rooted propagule
const SAP_T = 5.2; // seconds for a sapling to grow in
const SAP_H = 150;
const PASSERS = [{ ph: 3.0, lane: 592 }, { ph: 9.5, lane: 618 }]; // propagules that never root
const POD_SCALE = 2.4;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const frac = (x) => x - Math.floor(x);

let seed = 87;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const DESIGN_W = 1280;
const DESIGN_H = 720;
let W = 1;
let H = 1;
let S = 1;

// ---- static scene data (built once) ----
const forestBack = [];
{
  let x = -30;
  while (x < 1330) { forestBack.push({ x, r: 6 + rnd() * 9 }); x += 14 + rnd() * 16; }
}
const forestFront = [];
{
  let x = -40;
  while (x < 1340) { forestFront.push({ x, r: 9 + rnd() * 14 }); x += 18 + rnd() * 22; }
}
const wisps = [];
for (let i = 0; i < 8; i++) wisps.push({ x: rnd() * 1400, y: 545 + rnd() * 150, rx: 90 + rnd() * 160, ry: 16 + rnd() * 22, sp: 8 + rnd() * 14 });
const streaks = [
  { x: 100, y: 470, len: 380, sp: 1.0, light: true },
  { x: 700, y: 502, len: 300, sp: 0.8, light: false },
  { x: 300, y: 530, len: 420, sp: 1.2, light: true },
  { x: 900, y: 578, len: 340, sp: 0.7, light: false },
  { x: 200, y: 636, len: 400, sp: 1.1, light: true },
  { x: 800, y: 688, len: 360, sp: 0.9, light: false },
];
const sparkles = [];
for (let i = 0; i < 30; i++) sparkles.push({ x: rnd() * 1360, y: 300 + rnd() * 400, len: 10 + rnd() * 16, ph: rnd() * TAU, sp: 0.5 + rnd() });

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W / DESIGN_W, H / DESIGN_H);
}

function drawPodBody() {
  ctx.beginPath();
  ctx.moveTo(8, -2);
  ctx.quadraticCurveTo(20, -1.6, 27, 0);
  ctx.quadraticCurveTo(20, 1.6, 8, 2);
  ctx.closePath();
  ctx.fillStyle = '#d9c69d';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.quadraticCurveTo(-19, -4.4, -9, -4.8);
  ctx.lineTo(6, -4.4);
  ctx.quadraticCurveTo(11, -3.8, 11, 0);
  ctx.quadraticCurveTo(11, 3.8, 6, 4.4);
  ctx.lineTo(-9, 4.8);
  ctx.quadraticCurveTo(-19, 4.4, -18, 0);
  ctx.closePath();
  ctx.fillStyle = '#7a3a2a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 146, 116, 0.85)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.lineTo(3, -1.8);
  ctx.stroke();
  ctx.strokeStyle = '#52271d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(9, 0, 3.2, -1.3, 1.3);
  ctx.stroke();
}

function drawDrifter(x, y, dir) {
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = '#d5eadd';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 44, 10, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.ellipse(x - 62, y + 20, 33, 7.2, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.09;
  ctx.beginPath();
  ctx.ellipse(x - 106, y + 24, 26, 6.2, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);
  ctx.scale(POD_SCALE, POD_SCALE);
  drawPodBody();
  ctx.restore();
}

function drawSapling(x, y, g, t, ph) {
  if (g <= 0.02) return;
  const h = SAP_H * g * (0.8 + 0.35 * frac(ph * 0.37));
  const sway = Math.sin(t * 1.0 + ph) * 6 * g;
  ctx.globalAlpha = g * 0.9;
  ctx.strokeStyle = '#4a5c42';
  ctx.lineWidth = 2.6;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(x + k * 6, y);
    ctx.quadraticCurveTo(x + k * 20, y + 3, x + k * 30, y + 6);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3b4c36';
  ctx.lineWidth = 2 + 3.2 * g;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 3 + sway * 0.4, y - h * 0.5, x + sway, y - h);
  ctx.stroke();
  const whorls = [[0.42, 0.75], [0.66, 0.9], [0.9, 1]];
  for (const [wy, ws] of whorls) {
    const lx = x + sway * wy;
    const ly = y - h * wy;
    for (let k = 0; k < 7; k++) {
      const ang = -Math.PI / 2 + (k - 3) * 0.44 + Math.sin(t * 1.2 + ph + k) * 0.05;
      const len = Math.max(3, (26 - Math.abs(k - 3) * 5.2) * ws * g);
      const tx = lx + Math.cos(ang) * len;
      const ty = ly + Math.sin(ang) * len;
      ctx.strokeStyle = '#4f9261';
      ctx.lineWidth = 3 * g;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(lx + Math.cos(ang) * len * 0.5 + 2, ly + Math.sin(ang) * len * 0.5, tx, ty);
      ctx.stroke();
      ctx.fillStyle = '#8cc27e';
      ctx.beginPath();
      ctx.arc(tx, ty, 2.2 * g, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

let lastChip = '';
function render(nowMs) {
  const tRaw = (nowMs / 1000) % LOOP;
  const t = tRaw >= FLIP ? tRaw - LOOP : tRaw;

  const baseR = 260 * smooth((t - 6.9) / 5.0);

  let adrift = 2;
  let moundSum = 0;
  for (let i = 0; i < 9; i++) {
    if (t < STRIKE_TIMES[i]) adrift++;
    else moundSum += smooth((t - STRIKE_TIMES[i] - 0.6) / MOUND_T);
  }
  const rooted = 9 - (adrift - 2);
  const chip = 'adrift ' + adrift + ' · rooted ' + rooted + ' · silt ' + Math.round(moundSum / 9 * 100) + '%';
  if (chip !== lastChip) { lastChip = chip; chipEl.textContent = chip; }

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(S, S);
  ctx.translate(-DESIGN_W / 2, -DESIGN_H / 2);

  // Sky and the far forest fringe.
  const sky = ctx.createLinearGradient(0, -40, 0, HORIZON + 30);
  sky.addColorStop(0, '#e3ecda');
  sky.addColorStop(1, '#bcd1c0');
  ctx.fillStyle = sky;
  ctx.fillRect(-60, -60, DESIGN_W + 120, HORIZON + 90);
  ctx.fillStyle = 'rgba(93, 134, 112, 0.5)';
  for (const b of forestBack) {
    ctx.beginPath();
    ctx.moveTo(b.x - b.r, HORIZON - 6);
    ctx.arc(b.x, HORIZON - 6, b.r, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(43, 76, 63, 0.9)';
  for (const b of forestFront) {
    ctx.beginPath();
    ctx.moveTo(b.x - b.r, HORIZON - 1);
    ctx.arc(b.x, HORIZON - 1, b.r, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
  }

  // Turbid jade water.
  const wat = ctx.createLinearGradient(0, HORIZON - 30, 0, DESIGN_H);
  wat.addColorStop(0, '#a7c6ac');
  wat.addColorStop(0.35, '#52826e');
  wat.addColorStop(1, '#173e33');
  ctx.fillStyle = wat;
  ctx.fillRect(-60, HORIZON - 30, DESIGN_W + 120, DESIGN_H - HORIZON + 90);
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#ecf4da';
  ctx.beginPath();
  ctx.ellipse(430, 252, 220, 26, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Sediment wisps drifting near the bottom.
  ctx.fillStyle = 'rgba(200, 176, 120, 0.08)';
  for (const wsp of wisps) {
    const wx = ((wsp.x + t * wsp.sp) % 1560) - 130;
    ctx.beginPath();
    ctx.ellipse(wx, wsp.y, wsp.rx, wsp.ry, 0.2, 0, TAU);
    ctx.fill();
  }

  // Sparkle dashes on the surface.
  ctx.lineWidth = 2;
  for (const sp of sparkles) {
    const sx = ((sp.x + t * sp.sp * 20) % 1440) - 40;
    ctx.globalAlpha = clamp(0.13 + 0.1 * Math.sin(t * 1.6 + sp.ph), 0, 1);
    ctx.strokeStyle = '#d9ecd9';
    ctx.beginPath();
    ctx.moveTo(sx, sp.y);
    ctx.lineTo(sx + sp.len, sp.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Current streaks; the ones crossing the islet split around it once it stands.
  for (const st of streaks) {
    const xx = ((st.x + t * st.sp * 26) % 1660) - 190;
    const x1 = xx + st.len;
    let segs = [[xx, x1]];
    if (baseR > 110 && st.y > 485 && st.y < 540) {
      const gl = SHOAL.x - baseR - 80;
      const gr = SHOAL.x + baseR + 64;
      if (x1 > gl && xx < gr) segs = [[xx, gl - 6], [gr + 6, x1]].filter(([a, b]) => b - a > 12);
    }
    ctx.strokeStyle = st.light ? 'rgba(219, 236, 216, 0.13)' : 'rgba(12, 46, 36, 0.22)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (const [a, b] of segs) {
      ctx.beginPath();
      ctx.moveTo(a, st.y);
      ctx.lineTo(b, st.y);
      ctx.stroke();
    }
  }

  // Suspended silt: the water around the building key turns brown as it grows.
  const siltFrac = moundSum / 9;
  if (siltFrac > 0.02) {
    const gr = ctx.createRadialGradient(SHOAL.x, WATERLINE + 16, 30, SHOAL.x, WATERLINE + 16, 150 + 430 * siltFrac);
    gr.addColorStop(0, 'rgba(121, 97, 58, ' + (0.1 + 0.4 * siltFrac).toFixed(3) + ')');
    gr.addColorStop(0.55, 'rgba(121, 97, 58, ' + (0.05 + 0.18 * siltFrac).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(121, 97, 58, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(SHOAL.x - 640, WATERLINE - 140, 1280, 380);
  }

  // The shoal: silt mounds accrete around each rooted propagule and merge into a key.
  if (baseR > 2) {
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.ellipse(SHOAL.x, WATERLINE + 34, baseR * 0.9, 14, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5e4630';
    ctx.beginPath();
    ctx.ellipse(SHOAL.x, SHOAL.y, baseR + 46, SHOAL.ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8a6f4c';
    ctx.beginPath();
    ctx.ellipse(SHOAL.x, SHOAL.y - 8, baseR + 34, SHOAL.ry * 0.72, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#a08255';
    ctx.beginPath();
    ctx.ellipse(SHOAL.x, SHOAL.y - 14, (baseR + 34) * 0.55, SHOAL.ry * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(226, 240, 226, 0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(SHOAL.x, WATERLINE + 4, baseR + 44, 10, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(SHOAL.x, WATERLINE + 10, baseR + 58, 13, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 9; i++) {
    const s = STRIKE_TIMES[i];
    if (t < s) continue;
    const m = smooth((t - s - 0.6) / MOUND_T);
    if (m <= 0.01) continue;
    const mr = 60 * m;
    const my = WATERLINE + 12 - 30 * m; // the mound lifts above the water line as it builds
    const sx = STRIKE_X[i];
    ctx.fillStyle = '#6f5638';
    ctx.beginPath();
    ctx.ellipse(sx, my + 9, mr, mr * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8f7351';
    ctx.beginPath();
    ctx.ellipse(sx, my, mr * 0.85, mr * 0.34, 0, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 2; k++) {
      ctx.globalAlpha = clamp(m * (0.34 - k * 0.12), 0, 1);
      ctx.strokeStyle = '#d8c391';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(sx, WATERLINE + 10, mr * (1.25 + k * 0.4), mr * (0.38 + k * 0.12), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Splash ring where each propagule strikes.
  for (let i = 0; i < 9; i++) {
    const age = t - STRIKE_TIMES[i];
    if (age > 0 && age < 1.0) {
      ctx.globalAlpha = (1 - age) * 0.5;
      ctx.strokeStyle = '#dcefe2';
      ctx.lineWidth = 2.6;
      const rr = 20 + age * 76;
      ctx.beginPath();
      ctx.ellipse(STRIKE_X[i], WATERLINE, rr, rr * 0.32, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Rooted propagules: pod, first leaves, then the growing sapling.
  for (let i = 0; i < 9; i++) {
    const s = STRIKE_TIMES[i];
    if (t < s) continue;
    const sx = STRIKE_X[i];
    const sg = smooth((t - s - 1.2) / SAP_T);
    const podA = clamp(1 - (sg - 0.5) * 4, 0, 1);
    if (podA > 0) {
      ctx.save();
      ctx.globalAlpha = podA;
      ctx.translate(sx, POD_CENTER_Y);
      ctx.rotate(1.52 + (i % 3 - 1) * 0.05);
      ctx.scale(POD_SCALE, POD_SCALE);
      drawPodBody();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    const lg = smooth((t - s - 0.8) / 1.4);
    if (lg > 0 && sg < 0.45) {
      const ty = POD_CENTER_Y - 19 * POD_SCALE + 3;
      const cols = ['#4f9261', '#5ea56e'];
      for (let d = 0; d < 2; d++) {
        const dir = d === 0 ? -1 : 1;
        ctx.strokeStyle = cols[d];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, ty);
        ctx.quadraticCurveTo(sx + dir * 18 * lg, ty - 18 * lg, sx + dir * 29 * lg, ty - 36 * lg);
        ctx.stroke();
      }
    }
    drawSapling(sx, 492, sg, t, i * 1.7);
  }

  // Bow wave and wake once the key is established; both swell with the key.
  if (baseR > 110) {
    const bx = SHOAL.x - baseR - 50;
    const rx = SHOAL.x + baseR + 30;
    const bs = baseR / 260;
    ctx.strokeStyle = 'rgba(222, 240, 226, 1)';
    for (let k = 0; k < 3; k++) {
      ctx.lineWidth = 2.6 - k * 0.6;
      ctx.globalAlpha = 0.4 - k * 0.1;
      ctx.beginPath();
      ctx.arc(bx + 30 + k * 12, WATERLINE, (38 + k * 20) * (0.55 + 0.45 * bs), TAU * 0.32, TAU * 0.68);
      ctx.stroke();
    }
    const wEnd = Math.min(rx + 240, 1268);
    const wk = (wEnd - rx) / 240;
    const wo = 6 + 26 * wk;
    ctx.globalAlpha = 0.06 + 0.22 * wk;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, WATERLINE - wo);
    ctx.lineTo(wEnd, WATERLINE - wo - 60 * wk);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx, WATERLINE + wo);
    ctx.lineTo(wEnd, WATERLINE + wo + 60 * wk);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Propagules still afloat: the strikers converge on the shoal, passers cross the flat.
  for (let i = 0; i < 9; i++) {
    const s = STRIKE_TIMES[i];
    if (t >= s) continue;
    const u = clamp((t - (s - DRIFT_SPAN)) / DRIFT_SPAN, 0, 1);
    const e = smooth(u);
    const x = lerp(-260, STRIKE_X[i], u);
    const y = lerp(LANES[i], POD_CENTER_Y, e) + Math.sin(t * 2 + i * 1.9) * 3 * (1 - e * 0.7);
    const dir = lerp(0.3, 1.5, e) + Math.sin(t * 1.4 + i) * 0.07 * (1 - e);
    drawDrifter(x, y, dir);
  }
  for (const p of PASSERS) {
    const x = -150 + frac(((t + p.ph) * 62) / 1700) * 1700;
    const y = p.lane + Math.sin(t * 1.8 + p.ph) * 3;
    const dir = 0.55 + Math.sin(t * 0.7 + p.ph * 2) * 0.25;
    drawDrifter(x, y, dir);
  }

  // The turbid wash that hides the rollover into the next cycle.
  let veil = 0;
  if (tRaw >= WASH_RISE) veil = smooth((tRaw - WASH_RISE) / (FLIP - WASH_RISE));
  else if (tRaw < 0.5) veil = 1;
  else if (tRaw < WASH_FALL) veil = 1 - smooth((tRaw - 0.5) / (WASH_FALL - 0.5));
  if (veil > 0.01) {
    ctx.fillStyle = 'rgba(28, 78, 62, ' + (0.9 * veil).toFixed(3) + ')';
    ctx.fillRect(-60, -60, DESIGN_W + 120, DESIGN_H + 120);
    ctx.globalAlpha = 0.16 * veil;
    ctx.fillStyle = '#bcd8bd';
    for (let k = 0; k < 5; k++) {
      const yv = 90 + k * 130;
      const xv = ((tRaw * (90 + k * 30)) % 1700) - 200;
      ctx.fillRect(xv, yv, 340, 10);
    }
    const cy = frac(tRaw * 0.75) * (DESIGN_H + 300) - 150;
    ctx.globalAlpha = 0.5 * veil;
    ctx.strokeStyle = '#dcecdc';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -40; x <= 1360; x += 40) {
      const y = cy + Math.sin(x * 0.012 + tRaw * 2.4) * 16;
      if (x === -40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
layout();
render(0);
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(hero);
