/**
 * Lapidary inscription. A mason's chisel cuts a Trajan-style Latin dedication into a
 * full-bleed limestone slab: red guide rules mark the two lines, white dust bursts on every
 * strike, a wash brush deepens the cuts, then the date MMXXVI and two terminal rosettes are
 * cut below the line. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINES = ['PRO · MEMORIA', 'ROMAE · AETERNAE'];
const MONOGRAM = 'MMXXVI';
const LOOP = 9.0;
const T_RULES = [0.05, 0.3];  // the red guide rules are snapped down
const T_CARVE = [0.3, 2.0];   // the capitals are cut, one strike each
const T_WASH = [2.0, 2.45];   // the wash brush deepens the cuts, the rules wash away
const T_MONO = [2.45, 3.5];   // the date is cut below the line
const T_ROSETTE = [3.6, 4.6]; // the two terminal rosettes are cut
const T_FADE = [8.4, 8.9];    // the stone is turned, then the pass starts again
const REVEAL = 0.12;          // seconds a strike's cut takes to sweep down a letter
const DUST = 18;              // dust particles burst per capital strike
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-scene]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const frac = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (a, b, x) => { const s = frac(x, a, b); return s * s * (3 - 2 * s); };
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mixCol = (c1, c2, u) => `rgb(${Math.round(c1[0] + (c2[0] - c1[0]) * u)},${Math.round(c1[1] + (c2[1] - c1[1]) * u)},${Math.round(c1[2] + (c2[2] - c1[2]) * u)})`;
const CUT_A = [74, 60, 40];
const CUT_B = [50, 39, 24];

let W = 2, H = 2, fontPx = 60, capH = 42;
let units = [], rosettes = [], strikes = [];
let baselines = [];
let band = { left: 0, right: 0, top: 0, bottom: 0 };
let stoneLayer = null, flash = null, fontS = '', monoS = '';
let lastCarved = '';

const makeLayer = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fontPx = Math.min(H * 0.125, W * 0.052);
  fontS = `700 ${fontPx}px "Lora Var", Georgia, serif`;
  monoS = `700 ${fontPx * 0.55}px "Lora Var", Georgia, serif`;
  const probe = makeLayer(4, 4).getContext('2d');
  probe.font = fontS;
  const widths = LINES.map((line) => [...line].reduce((a, ch) => a + (ch === ' ' ? fontPx * 0.28 : probe.measureText(ch).width + fontPx * 0.06), 0));
  const shrink = Math.min(1, (W * 0.86) / Math.max(...widths));
  if (shrink < 1) { fontPx *= shrink; fontS = `700 ${fontPx}px "Lora Var", Georgia, serif`; monoS = `700 ${fontPx * 0.55}px "Lora Var", Georgia, serif`; probe.font = fontS; }
  capH = fontPx * 0.7;
  const lineH = fontPx * 1.5;
  const bandH = lineH * LINES.length;
  const bandTop = H * 0.4 - bandH / 2;
  units = []; baselines = []; strikes = [];
  let left = Infinity, right = -Infinity;
  LINES.forEach((line, li) => {
    const chars = [...line];
    const w = chars.reduce((a, ch) => a + (ch === ' ' ? fontPx * 0.28 : probe.measureText(ch).width + fontPx * 0.06), 0);
    const x0 = (W - w) / 2;
    baselines.push(bandTop + li * lineH + capH);
    let cx = x0;
    for (const ch of chars) {
      const cw = ch === ' ' ? fontPx * 0.28 : probe.measureText(ch).width + fontPx * 0.06;
      if (ch !== ' ') {
        units.push({ ch, x: cx, w: cw, top: bandTop + li * lineH, h: capH, line: li, font: fontS, size: fontPx });
        left = Math.min(left, cx);
        right = Math.max(right, cx + cw);
      }
      cx += cw;
    }
  });
  band = { left: left - fontPx * 0.55, right: right + fontPx * 0.55, top: bandTop - fontPx * 0.3, bottom: bandTop + bandH + fontPx * 0.15 };
  const mainCount = units.length;
  units.forEach((u, i) => {
    u.strike = T_CARVE[0] + (i / mainCount) * (T_CARVE[1] - T_CARVE[0]);
    strikes.push({ t: u.strike, x: u.x + u.w / 2, y: u.top + u.h * 0.45, dust: DUST, life: 0.9 });
  });
  // the date, cut smaller below the line
  probe.font = monoS;
  const monoChars = [...MONOGRAM];
  const monoW = monoChars.reduce((a, ch) => a + probe.measureText(ch).width + fontPx * 0.05, 0);
  const monoBase = band.bottom + fontPx * 0.36;
  const monoH = fontPx * 0.55 * 0.7;
  let mx = (W - monoW) / 2;
  monoChars.forEach((ch, i) => {
    const cw = probe.measureText(ch).width + fontPx * 0.05;
    units.push({ ch, x: mx, w: cw, top: monoBase - monoH, h: monoH, line: 2, font: monoS, size: fontPx * 0.55, strike: T_MONO[0] + (i / monoChars.length) * (T_MONO[1] - T_MONO[0]) });
    strikes.push({ t: units[units.length - 1].strike, x: mx + cw / 2, y: monoBase - monoH * 0.55, dust: 10, life: 0.6 });
    mx += cw;
  });
  // two terminal rosettes flanking the band
  const rosY = band.top + (band.bottom - band.top) * 0.45;
  const rosSize = fontPx * 0.36;
  rosettes = [
    { cx: band.left + fontPx * 0.28, cy: rosY, size: rosSize, strike: T_ROSETTE[0] + (T_ROSETTE[1] - T_ROSETTE[0]) * 0.45 },
    { cx: band.right - fontPx * 0.28, cy: rosY, size: rosSize, strike: T_ROSETTE[0] + (T_ROSETTE[1] - T_ROSETTE[0]) * 0.95 },
  ];
  for (const r of rosettes) strikes.push({ t: r.strike, x: r.cx, y: r.cy, dust: 8, life: 0.5 });
  buildStone(); buildFlash();
}

function buildStone() {
  stoneLayer = makeLayer(W * DPR, H * DPR);
  const c = stoneLayer.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#d8cbb0';
  c.fillRect(0, 0, W, H);
  for (let k = 0; k < 10; k++) {
    const x = hash(k + 3) * W, y = hash(k + 13) * H;
    const r = (0.12 + hash(k + 23) * 0.22) * Math.max(W, H);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hash(k + 33) > 0.5 ? 'rgba(233,220,192,0.5)' : 'rgba(196,180,148,0.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.strokeStyle = 'rgba(160,146,116,0.16)';
  c.lineWidth = 1;
  for (let k = 0; k < 40; k++) {
    const x = hash(k + 61) * W, y = hash(k + 71) * H;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 30 + hash(k + 81) * 90, y + (hash(k + 91) - 0.5) * 14);
    c.stroke();
  }
  for (let k = 0; k < 2600; k++) {
    const x = hash(k * 1.7 + 101) * W, y = hash(k * 2.3 + 211) * H;
    c.fillStyle = hash(k * 3.1 + 311) > 0.5 ? 'rgba(110,96,70,0.16)' : 'rgba(250,243,226,0.2)';
    c.fillRect(x, y, 1 + hash(k) * 1.6, 1 + hash(k + 0.5) * 1.6);
  }
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  v.addColorStop(0, 'rgba(90,74,50,0)');
  v.addColorStop(1, 'rgba(90,74,50,0.24)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

function buildFlash() {
  flash = makeLayer(64, 64);
  const c = flash.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,252,240,0.95)');
  g.addColorStop(0.4, 'rgba(255,238,200,0.4)');
  g.addColorStop(1, 'rgba(255,238,200,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
}

function drawUnit(u, rv, mainCol) {
  ctx.save();
  if (rv < 1) {
    ctx.beginPath();
    ctx.rect(u.x - 3, u.top - 2, u.w + 6, (u.h + 4) * rv);
    ctx.clip();
  }
  ctx.font = u.font;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const y = u.top + u.h;
  ctx.fillStyle = 'rgba(46,36,22,0.55)';
  ctx.fillText(u.ch, u.x - 2, y - 2.4);
  ctx.fillStyle = 'rgba(255,247,228,0.9)';
  ctx.fillText(u.ch, u.x + 2.4, y + 3);
  ctx.fillStyle = mainCol;
  ctx.fillText(u.ch, u.x, y);
  ctx.restore();
}

function drawRosette(r, rv, mainCol) {
  ctx.save();
  if (rv < 1) {
    ctx.beginPath();
    ctx.rect(r.cx - r.size / 2 - 3, r.cy - r.size / 2 - 3, r.size + 6, (r.size + 6) * rv);
    ctx.clip();
  }
  const s = r.size / 2;
  const passes = [
    ['rgba(46,36,22,0.55)', -2, -2.4],
    ['rgba(255,247,228,0.9)', 2.4, 3],
    [mainCol, 0, 0],
  ];
  for (const [col, ox, oy] of passes) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r.cx + ox, r.cy - s + oy);
    ctx.lineTo(r.cx + s + ox, r.cy + oy);
    ctx.lineTo(r.cx + ox, r.cy + s + oy);
    ctx.lineTo(r.cx - s + ox, r.cy + oy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = mainCol;
  ctx.beginPath();
  ctx.arc(r.cx, r.cy, s * 0.18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,247,228,0.9)';
  ctx.beginPath();
  ctx.arc(r.cx + 1.2, r.cy + 1.4, s * 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawChisel(x, y, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(42,34,24,0.3)';
  ctx.beginPath();
  ctx.ellipse(30, 16, 52, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c9ccd3';
  ctx.beginPath();
  ctx.moveTo(0, -4); ctx.lineTo(46, -7); ctx.lineTo(46, 7); ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(74,84,94,0.6)';
  ctx.fillRect(44, -7, 8, 14);
  ctx.fillStyle = '#8a6a44';
  ctx.beginPath();
  ctx.roundRect(52, -8, 78, 16, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(52, -8, 78, 3);
  ctx.restore();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const washT = frac(t, T_WASH[0], T_WASH[1]);
  const rA = smooth(T_RULES[0], T_RULES[1], t) * (1 - 0.88 * washT);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(stoneLayer, 0, 0, W, H);

  // red ochre guide rules with the letter-width ticks
  if (rA > 0.01) {
    ctx.strokeStyle = '#a84c28';
    ctx.lineWidth = 2;
    ctx.globalAlpha = rA * 0.85;
    for (let li = 0; li < LINES.length; li++) {
      const yT = baselines[li] - capH - fontPx * 0.22;
      const yB = baselines[li] + fontPx * 0.18;
      ctx.beginPath();
      ctx.moveTo(band.left, yT); ctx.lineTo(band.right, yT);
      ctx.moveTo(band.left, yB); ctx.lineTo(band.right, yB);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const u of units) {
        if (u.line !== li) continue;
        ctx.moveTo(u.x - 3, yT); ctx.lineTo(u.x - 3, yT + 8);
        ctx.moveTo(u.x + u.w + 3, yT); ctx.lineTo(u.x + u.w + 3, yT + 8);
        ctx.moveTo(u.x - 3, yB - 8); ctx.lineTo(u.x - 3, yB);
        ctx.moveTo(u.x + u.w + 3, yB - 8); ctx.lineTo(u.x + u.w + 3, yB);
      }
      ctx.stroke();
      ctx.lineWidth = 2;
    }
    ctx.globalAlpha = 1;
  }

  // the capitals, then the date, cut strike by strike
  const mainCol = washT > 0 ? mixCol(CUT_A, CUT_B, washT) : 'rgb(74,60,40)';
  let carved = 0;
  for (const u of units) {
    if (u.line > 1) break;
    if (t < u.strike) break;
    carved++;
    drawUnit(u, Math.min(1, (t - u.strike) / REVEAL), mainCol);
  }
  const label = `LITTERAE ${String(carved).padStart(2, '0')} / ${String(units.filter((u) => u.line < 2).length).padStart(2, '0')}`;
  if (label !== lastCarved) { lastCarved = label; readout.textContent = label; }
  for (const u of units) {
    if (u.line < 2 || t < u.strike) continue;
    drawUnit(u, Math.min(1, (t - u.strike) / REVEAL), mainCol);
  }
  for (const r of rosettes) {
    if (t < r.strike) continue;
    drawRosette(r, Math.min(1, (t - r.strike) / 0.25), mainCol);
  }

  // white dust bursting off each strike, with a flash at the cut
  for (const s of strikes) {
    const dt = t - s.t;
    if (dt < 0 || dt > s.life) continue;
    for (let k = 0; k < s.dust; k++) {
      const h1 = hash(s.t * 31.7 + k * 7.3), h2 = hash(s.t * 17.9 + k * 3.1), h3 = hash(s.t * 5.7 + k * 13.7);
      const life = s.life * (0.55 + h3 * 0.45);
      const age = dt - h3 * 0.05;
      if (age <= 0 || age >= life) continue;
      const ang = -Math.PI / 2 + (h1 - 0.5) * 2.4;
      const spd = 60 + h2 * 260;
      ctx.globalAlpha = (1 - age / life) * 0.85;
      ctx.fillStyle = h2 > 0.6 ? '#f6eedd' : '#e9dcc2';
      const sz = 1 + h1 * 2.1;
      ctx.fillRect(s.x + Math.cos(ang) * spd * age, s.y + Math.sin(ang) * spd * age + 640 * age * age, sz, sz);
    }
    const fl = 1 - dt / 0.09;
    if (fl > 0) {
      ctx.globalAlpha = fl * 0.75;
      ctx.drawImage(flash, s.x - 20, s.y - 20, 40, 40);
    }
  }
  ctx.globalAlpha = 1;

  // the chisel: at the cut during a carve window, resting on the slab below the band otherwise
  let toolX = null, toolY = null, toolAng = 0.06;
  if (t >= T_CARVE[0] - 0.3 && t <= T_CARVE[1] + 0.15) {
    const main = units.filter((u) => u.line < 2);
    const idx = Math.min(main.length - 1, Math.max(0, Math.floor(frac(t, T_CARVE[0], T_CARVE[1]) * main.length)));
    const u = main[idx];
    const rv = clamp01((t - u.strike) / REVEAL);
    const jx = (hash(Math.floor(t * 24)) - 0.5) * 3;
    toolX = u.x + u.w / 2 + jx;
    toolY = u.top + u.h * (0.35 + rv * 0.45);
    toolAng = -0.38 + jx * 0.02;
  } else if (t >= T_MONO[0] - 0.25 && t <= T_MONO[1] + 0.15) {
    const mono = units.filter((u) => u.line === 2);
    const idx = Math.min(mono.length - 1, Math.max(0, Math.floor(frac(t, T_MONO[0], T_MONO[1]) * mono.length)));
    const u = mono[idx];
    const rv = clamp01((t - u.strike) / REVEAL);
    toolX = u.x + u.w / 2;
    toolY = u.top + u.h * (0.3 + rv * 0.5);
    toolAng = -0.38;
  } else if (t >= T_ROSETTE[0] - 0.25 && t <= T_ROSETTE[1] + 0.15) {
    const r = t < (T_ROSETTE[0] + T_ROSETTE[1]) / 2 ? rosettes[0] : rosettes[1];
    const rv = clamp01((t - r.strike) / 0.25);
    toolX = r.cx;
    toolY = r.cy - r.size / 2 + rv * r.size * 0.7;
    toolAng = -0.38;
  }
  if (toolX !== null) drawChisel(toolX, toolY, toolAng);
  else drawChisel(band.right - fontPx * 1.7, band.bottom + fontPx * 0.32, 0.06);

  // the wash brush sweeps the band, deepening the cuts and lifting the rules
  const wp = frac(t, T_WASH[0], T_WASH[1]);
  if (wp > 0 && wp < 1) {
    const bx = -160 + wp * (W + 320);
    ctx.save();
    ctx.translate(bx, band.top + (band.bottom - band.top) * 0.5);
    ctx.fillStyle = 'rgba(250,244,228,0.22)';
    ctx.beginPath();
    ctx.roundRect(-150, -(band.bottom - band.top) * 0.42, 150, (band.bottom - band.top) * 0.84, 8);
    ctx.fill();
    ctx.fillStyle = '#77573a';
    ctx.beginPath();
    ctx.roundRect(-6, -(band.bottom - band.top) * 0.46, 22, (band.bottom - band.top) * 0.92, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(-6, -(band.bottom - band.top) * 0.46, 22, 4);
    ctx.restore();
  }

  // fine stone dust drifting through the light once the tools are done
  if (t > T_ROSETTE[1] && t < T_FADE[0]) {
    const me = Math.floor(t / 0.3);
    const ms = Math.max(0, me - 40);
    for (let k = ms; k <= me; k++) {
      const age = t - k * 0.3;
      const h1 = hash(k * 9.13), h2 = hash(k * 3.71);
      const x = band.left + h1 * (band.right - band.left) + Math.sin(age * 0.8 + k) * 14;
      const y = band.top + ((h2 * 0.3 + age * 0.02) % 1) * (band.bottom - band.top);
      ctx.globalAlpha = 0.1 + h1 * 0.08;
      ctx.fillStyle = '#f2e8d2';
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
  ctx.globalAlpha = 1;

  const veil = Math.max(frac(t, T_FADE[0], T_FADE[1]), 1 - frac(t, 0, 0.15));
  if (veil > 0) {
    ctx.globalAlpha = veil;
    ctx.fillStyle = '#d8cbb0';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalAlpha = 1;
}

async function boot() {
  try {
    await Promise.all([document.fonts.load('700 100px "Lora Var"'), document.fonts.ready]);
  } catch (e) { /* fall back to the next family in the stack */ }
  layout();
  render(0);
  requestAnimationFrame(frame);
}

let t0 = 0;
function frame(now) {
  if (!t0) t0 = now;
  render(now - t0);
  requestAnimationFrame(frame);
}
boot();

let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(layout);
});
