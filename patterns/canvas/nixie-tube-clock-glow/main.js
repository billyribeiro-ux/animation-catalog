/**
 * Nixie tube clock. Six IN-14-style tubes render the real local time HH MM SS. Inside each
 * glass envelope the ten numeral cathodes sit stacked: the inactive ones are faint wire
 * silhouettes, the driven one blooms through a pre-rendered halo sprite. Digit changes
 * crossfade old cathode out / new cathode in with a brief overdrive flash, and every tube
 * runs a slow brightness sway plus an occasional stuttering flicker event.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CROSS = 0.38; // seconds for a digit crossfade
const FLASH = 0.14; // seconds of overdrive flash when a new digit strikes
const FLICK_DUR = 1.15; // seconds a tube flicker event lasts
const FLICK_GAP = [4.5, 11.5]; // min/max seconds between flicker events per tube
const BENCH_FRAC = 0.72; // fraction of viewport height where the bench sits
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let slots = [];
let tubeTop = 0;
let bodyBottom = 0;
let benchY = 0;
let digitFont = 100;
let halos = {};
let glassGrad = null;
let benchGrad = null;
let warmSprite = null;
let poolSprite = null;
let dotSprite = null;
const flickAt = [];

const pad = (v) => String(v).padStart(2, '0');
const state = { cur: [], prev: [], at: [] };

function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  draw(c.getContext('2d'), c.width, c.height);
  return c;
}

function buildHalos() {
  halos = {};
  const size = digitFont * 2.6;
  for (let d = 0; d <= 9; d++) {
    halos[d] = sprite(size, size, (c) => {
      c.font = '500 ' + Math.round(digitFont) + 'px "Lora Var"';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.shadowColor = 'rgba(255, 120, 20, 0.95)';
      c.shadowBlur = digitFont * 0.42;
      c.fillStyle = '#ff9a3c';
      c.fillText(String(d), size / 2, size / 2 + digitFont * 0.04);
      c.fillText(String(d), size / 2, size / 2 + digitFont * 0.04);
      c.shadowBlur = digitFont * 0.14;
      c.fillStyle = '#ffd9a8';
      c.fillText(String(d), size / 2, size / 2 + digitFont * 0.04);
    });
  }
}

function buildSprites() {
  warmSprite = sprite(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255, 150, 70, 0.55)');
    g.addColorStop(1, 'rgba(255, 150, 70, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  poolSprite = sprite(256, 128, (c) => {
    const g = c.createRadialGradient(128, 64, 0, 128, 64, 128);
    g.addColorStop(0, 'rgba(255, 160, 80, 0.8)');
    g.addColorStop(1, 'rgba(255, 160, 80, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
  });
  dotSprite = sprite(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255, 170, 80, 0.95)');
    g.addColorStop(0.4, 'rgba(255, 140, 50, 0.35)');
    g.addColorStop(1, 'rgba(255, 140, 50, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(1.35, Math.min(width / 1280, height / 720)));
  const tubeW = 80 * unit;
  const colonW = 26 * unit;
  const gap = 14 * unit;
  const total = 6 * tubeW + 2 * colonW + 7 * gap;
  slots = [];
  // keep the row clear of the copy block on the left
  let sx = Math.max((width - total) / 2, width * 0.46);
  for (let s = 0; s < 8; s++) {
    const colon = s === 2 || s === 5;
    slots.push({ x: sx + (colon ? colonW : tubeW) / 2, colon, w: colon ? colonW : tubeW });
    sx += (colon ? colonW : tubeW) + gap;
  }
  tubeTop = height * 0.32;
  bodyBottom = tubeTop + 196 * unit * 0.86;
  benchY = height * BENCH_FRAC;
  digitFont = 196 * unit * 0.46;
  glassGrad = ctx.createLinearGradient(0, tubeTop, 0, bodyBottom);
  glassGrad.addColorStop(0, '#181b20');
  glassGrad.addColorStop(0.45, '#101114');
  glassGrad.addColorStop(1, '#16110d');
  benchGrad = ctx.createLinearGradient(0, benchY, 0, height);
  benchGrad.addColorStop(0, '#1a120c');
  benchGrad.addColorStop(1, '#0b0705');
  buildSprites();
  buildHalos();
  flickAt.length = 0;
  for (let i = 0; i < 6; i++) flickAt.push(1.5 + Math.random() * 8);
}

// Per-tube brightness: slow sway, fast micro flicker, and scheduled stutter events.
function brightness(i, t) {
  let b = 0.9 + 0.05 * Math.sin(t * 1.3 + i * 2.1) + 0.05 * Math.sin(t * 9.7 + i * 5.3);
  if (t >= flickAt[i]) {
    const p = (t - flickAt[i]) / FLICK_DUR;
    if (p >= 1) {
      flickAt[i] = t + FLICK_GAP[0] + Math.random() * (FLICK_GAP[1] - FLICK_GAP[0]);
    } else {
      const env = Math.sin(Math.PI * p) ** 2;
      b *= 1 - (0.4 + 0.25 * Math.sin(t * 43)) * env;
    }
  }
  return Math.max(0.25, b);
}

function drawTube(x, digitIndex, bright, t) {
  const u = unit;
  const w = slots[0].w;
  const w2 = w / 2;
  const domeY = tubeTop + w2;
  const digitY = tubeTop + 196 * u * 0.58;
  const fontSize = digitFont;

  // glass body with domed top
  ctx.beginPath();
  ctx.moveTo(x - w2, bodyBottom);
  ctx.lineTo(x - w2, domeY);
  ctx.arc(x, domeY, w2, Math.PI, 0);
  ctx.lineTo(x + w2, bodyBottom);
  ctx.closePath();
  ctx.fillStyle = glassGrad;
  ctx.fill();

  // the stacked cathodes: all ten faint, except the two in transition
  ctx.font = '500 ' + Math.round(fontSize) + 'px "Lora Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 145, 60, 0.05)';
  for (let d = 0; d <= 9; d++) {
    if (d === digitIndex.cur || d === digitIndex.prev) continue;
    ctx.fillText(String(d), x, digitY);
  }

  const k = Math.min(1, (t - digitIndex.at) / CROSS);
  const flash = k < 0.2 ? 1.3 : 1;
  const haloSize = fontSize * 2.6;
  // outgoing cathode fades
  if (k < 1) {
    ctx.globalAlpha = 0.55 * (1 - k) * bright;
    ctx.drawImage(halos[digitIndex.prev], x - haloSize / 2, digitY - haloSize / 2, haloSize, haloSize);
    ctx.globalAlpha = 0.8 * (1 - k) * bright;
    ctx.fillStyle = '#ffcf9e';
    ctx.fillText(String(digitIndex.prev), x, digitY);
  }
  // incoming cathode strikes
  ctx.globalAlpha = Math.min(1, 0.85 * bright * k * flash);
  ctx.drawImage(halos[digitIndex.cur], x - haloSize / 2, digitY - haloSize / 2, haloSize, haloSize);
  ctx.globalAlpha = Math.min(1, bright * k * flash);
  ctx.fillStyle = '#ffcf9e';
  ctx.fillText(String(digitIndex.cur), x, digitY);
  ctx.globalAlpha = Math.min(1, 0.85 * bright * k);
  ctx.fillStyle = '#ffe7cd';
  ctx.fillText(String(digitIndex.cur), x, digitY);
  ctx.globalAlpha = 1;

  // fine mesh in front of the stack
  ctx.strokeStyle = 'rgba(210, 225, 245, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let mx = x - w2 + 6 * u; mx <= x + w2 - 6 * u; mx += 4.5 * u) {
    ctx.moveTo(mx, tubeTop + 196 * u * 0.16);
    ctx.lineTo(mx, tubeTop + 196 * u * 0.8);
  }
  for (let my = tubeTop + 196 * u * 0.2; my <= tubeTop + 196 * u * 0.8; my += 196 * u * 0.15) {
    ctx.moveTo(x - w2 + 4 * u, my);
    ctx.lineTo(x + w2 - 4 * u, my);
  }
  ctx.stroke();

  // glass sheen and rim
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.roundRect(x - w2 + 7 * u, domeY + 4 * u, 9 * u, 196 * u * 0.52, 4 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 215, 240, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - w2, bodyBottom);
  ctx.lineTo(x - w2, domeY);
  ctx.arc(x, domeY, w2, Math.PI, 0);
  ctx.lineTo(x + w2, bodyBottom);
  ctx.stroke();

  // etched type mark
  ctx.font = '400 ' + Math.round(9 * u) + 'px "Inter Var"';
  ctx.fillStyle = 'rgba(255, 215, 180, 0.16)';
  ctx.fillText('IN-14', x, bodyBottom - 12 * u);

  // neck, collar and pins
  ctx.fillStyle = '#0c0908';
  ctx.beginPath();
  ctx.roundRect(x - w * 0.3, bodyBottom, w * 0.6, 18 * u, 2 * u);
  ctx.fill();
  ctx.fillStyle = '#4a3320';
  ctx.fillRect(x - w * 0.34, bodyBottom - 1, w * 0.68, 5 * u);
  ctx.fillStyle = '#1c1610';
  ctx.fillRect(x - 9 * u, bodyBottom + 18 * u, 2.4 * u, 14 * u);
  ctx.fillRect(x + 6.6 * u, bodyBottom + 18 * u, 2.4 * u, 14 * u);
}

function render(t) {
  const d = new Date();
  const str = pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0a0807';
  ctx.fillRect(0, 0, width, height);

  // ambient warm wash behind the row
  const rowW = slots[7].x - slots[0].x + slots[0].w;
  const breathe = 0.85 + 0.15 * Math.sin(t * 0.8);
  ctx.globalAlpha = 0.55 * breathe;
  ctx.drawImage(warmSprite, slots[0].x - rowW * 0.25, benchY - 196 * unit * 1.2, rowW * 1.5, 196 * unit * 2.4);
  ctx.globalAlpha = 1;

  // bench
  ctx.fillStyle = benchGrad;
  ctx.fillRect(0, benchY, width, height - benchY);
  ctx.fillStyle = 'rgba(255, 180, 100, 0.12)';
  ctx.fillRect(0, benchY, width, 1);

  const u = unit;
  for (let i = 0; i < 6; i++) {
    if (state.cur[i] !== str[i]) {
      state.prev[i] = state.cur[i];
      state.cur[i] = str[i];
      state.at[i] = t;
    }
    const b = brightness(i, t);
    const x = slots[i].x;
    ctx.globalAlpha = 0.18 * b;
    ctx.drawImage(poolSprite, x - slots[i].w * 1.2, benchY - slots[i].w * 0.34, slots[i].w * 2.4, slots[i].w * 0.68);
    ctx.globalAlpha = 1;
    drawTube(x, { cur: Number(str[i]), prev: Number(state.prev[i] ?? str[i]), at: state.at[i] ?? 0 }, b, t);
  }

  // colon separators, blinking with the seconds
  const on = d.getMilliseconds() < 560;
  for (const s of slots) {
    if (!s.colon) continue;
    const a = on ? 0.95 : 0.1;
    for (const dy of [-16 * u, 16 * u]) {
      ctx.globalAlpha = a;
      ctx.drawImage(dotSprite, s.x - 16 * u, height * 0.32 + 196 * u * 0.58 + dy - 16 * u, 32 * u, 32 * u);
      ctx.globalAlpha = Math.min(1, a + 0.3);
      ctx.fillStyle = '#ffb763';
      ctx.beginPath();
      ctx.arc(s.x, height * 0.32 + 196 * u * 0.58 + dy, 3.6 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

let lastClock = -1;
function frame(now) {
  const t = now / 1000;
  // resync transition stamps across long frames by tracking the second index
  const sec = Math.floor(t);
  if (sec !== lastClock) {
    const d = new Date();
    const str = pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
    for (let i = 0; i < 6; i++) {
      if (state.cur[i] === undefined) {
        state.cur[i] = str[i];
        state.at[i] = t;
      }
    }
    lastClock = sec;
  }
  render(t);
  requestAnimationFrame(frame);
}

buildSprites();
new ResizeObserver(layout).observe(hero);
layout();
document.fonts.load('500 100px "Lora Var"').then(buildHalos).catch(() => {});
requestAnimationFrame(frame);
