/**
 * Camera obscura room. A sunlit street is rendered live to an offscreen canvas and shown
 * as a cutaway panel on the left; the same picture is drawn flipped and dimmed onto the
 * far wall of a dark room, with the pinhole, the widening light cone, rays and dust motes
 * in between. The street runs a day-to-night cycle — the sun sets, windows and street
 * lamps come on, a bus crosses with its headlights — and the projection mirrors every
 * change upside down and reversed. Everything is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_S = 12; // seconds for the full day-to-night-to-day cycle
const DAY_END = 2.4; // the street holds full daylight until here
const DUSK_LEN = 2.0; // seconds of dusk transition
const NIGHT_END = 9.2; // the street holds night until here
const BUS_SPEED = 108; // px/s the bus crosses the street
const CAR_SPEED = 92; // px/s the small cars cross the street
const WALK_SPEED = 30; // px/s the pedestrian walks
const PROJ_DIM = 0.3; // how much the projection dims toward candlelight
const MOTES = 8; // dust motes drifting through the light cone
const APERTURE_R = 4.5; // pinhole radius, px
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", "Inter", sans-serif';

const street = document.createElement('canvas');
const sctx = street.getContext('2d');
const glow = makeGlow('#ffd9a0');
const lampGlow = makeGlow('#ffca6e');

let W = 1;
let H = 1;
const S = {};

function makeGlow(colour) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grd.addColorStop(0, colour);
  grd.addColorStop(0.35, `${colour}77`);
  grd.addColorStop(1, `${colour}00`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 96, 96);
  return c;
}

const mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p));
const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeInOut = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p));

function darkness(t) {
  const T = t % LOOP_S;
  if (T < DAY_END) return 0;
  if (T < DAY_END + DUSK_LEN) return easeInOut((T - DAY_END) / DUSK_LEN);
  if (T < NIGHT_END) return 1;
  return 1 - easeInOut((T - NIGHT_END) / (LOOP_S - NIGHT_END));
}

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S.street = { x: W * 0.028, y: H * 0.061, w: W * 0.284, h: H * 0.522 };
  S.wallX = W * 0.328;
  S.proj = { x: W * 0.662, y: H * 0.061, w: W * 0.31, h: H * 0.633 };
  S.ap = { x: S.wallX, y: H * 0.3 };
  S.ceil = H * 0.05;
  S.floor = H * 0.725;
  street.width = Math.max(2, Math.round(S.street.w * DPR));
  street.height = Math.max(2, Math.round(S.street.h * DPR));
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

/* --- the street, drawn into the offscreen panel -------------------------------------------- */

const STARS = Array.from({ length: 14 }, (_, i) => ({
  x: ((i * 197) % 97) / 97,
  y: ((i * 61) % 43) / 43 * 0.4,
  tw: i * 1.7,
}));

function facade(x, y, w, h, col, d) {
  sctx.fillStyle = col;
  sctx.fillRect(x, y, w, h);
  sctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  sctx.fillRect(x, y, w, h * 0.07);
  const cols = 4;
  const rows = 2;
  const ww = w * 0.14;
  const wh = h * 0.2;
  let wi = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + w * 0.08 + c * (w * 0.22);
      const wy = y + h * 0.14 + r * (h * 0.36);
      const thr = 0.2 + ((wi * 7) % 5) * 0.13;
      wi++;
      const lit = d > thr;
      if (lit) {
        sctx.fillStyle = '#ffd9a0';
        sctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      }
      sctx.fillStyle = lit ? '#ffdca8' : '#4b4354';
      sctx.fillRect(wx, wy, ww, wh);
    }
  }
  const doorLit = d > 0.5;
  sctx.fillStyle = doorLit ? '#ffca6e' : '#3a2e28';
  sctx.fillRect(x + w * 0.42, y + h * 0.82, w * 0.16, h * 0.18);
  sctx.fillStyle = 'rgba(255, 240, 210, 0.5)';
  sctx.fillRect(x + w * 0.08, y + h * 0.5, w * 0.84, 2);
}

function lampPost(x, baseY, a) {
  sctx.strokeStyle = '#2f2a26';
  sctx.lineWidth = 4;
  sctx.beginPath();
  sctx.moveTo(x, baseY);
  sctx.lineTo(x, baseY - 64);
  sctx.stroke();
  if (a <= 0.02) {
    sctx.fillStyle = '#4a443c';
    sctx.beginPath();
    sctx.arc(x, baseY - 70, 5, 0, Math.PI * 2);
    sctx.fill();
    return;
  }
  sctx.globalAlpha = a;
  sctx.drawImage(lampGlow, x - 34, baseY - 70 - 34, 68, 68);
  sctx.fillStyle = '#ffe2a0';
  sctx.beginPath();
  sctx.arc(x, baseY - 70, 5.5, 0, Math.PI * 2);
  sctx.fill();
  sctx.globalAlpha = 1;
}

function wheelPair(x, y, r) {
  sctx.fillStyle = '#181c22';
  sctx.beginPath();
  sctx.arc(x, y, r, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = '#6a707a';
  sctx.beginPath();
  sctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
  sctx.fill();
}

function car(x, y, dir, col, d) {
  sctx.save();
  sctx.translate(x, y);
  if (dir < 0) sctx.scale(-1, 1);
  sctx.fillStyle = col;
  sctx.beginPath();
  sctx.roundRect(-42, -21, 84, 21, 6);
  sctx.fill();
  sctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  sctx.beginPath();
  sctx.roundRect(-26, -33, 44, 15, 5);
  sctx.fill();
  sctx.fillStyle = d > 0.4 ? '#ffd9a0' : '#cfe4ee';
  sctx.beginPath();
  sctx.roundRect(-21, -30, 16, 10, 2);
  sctx.roundRect(-2, -30, 16, 10, 2);
  sctx.fill();
  wheelPair(-24, -1, 7);
  wheelPair(24, -1, 7);
  if (d > 0.4) {
    sctx.fillStyle = 'rgba(255, 233, 168, 0.9)';
    sctx.fillRect(38, -15, 5, 5);
    sctx.fillStyle = 'rgba(255, 233, 168, 0.14)';
    sctx.beginPath();
    sctx.moveTo(43, -14);
    sctx.lineTo(120, -26);
    sctx.lineTo(120, 4);
    sctx.closePath();
    sctx.fill();
    sctx.fillStyle = 'rgba(255, 90, 70, 0.85)';
    sctx.fillRect(-43, -14, 4, 4);
  } else {
    sctx.fillStyle = '#ffe9a8';
    sctx.fillRect(38, -14, 4, 5);
  }
  sctx.restore();
}

function bus(x, y, d) {
  sctx.save();
  sctx.translate(x, y);
  sctx.fillStyle = '#b8562e';
  sctx.beginPath();
  sctx.roundRect(-93, -50, 186, 46, 8);
  sctx.fill();
  sctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  sctx.fillRect(-93, -50, 186, 8);
  for (let i = 0; i < 5; i++) {
    sctx.fillStyle = d > 0.35 ? '#ffd9a0' : '#d7e6ea';
    sctx.fillRect(-82 + i * 33, -42, 24, 18);
  }
  sctx.fillStyle = '#2e2620';
  sctx.fillRect(-93, -58, 186, 8);
  sctx.fillStyle = d > 0.35 ? '#ffca6e' : '#e8dfc8';
  sctx.fillRect(58, -56, 32, 6);
  wheelPair(-58, -3, 9);
  wheelPair(58, -3, 9);
  if (d > 0.4) {
    sctx.fillStyle = 'rgba(255, 233, 168, 0.95)';
    sctx.fillRect(88, -18, 6, 6);
    sctx.fillStyle = 'rgba(255, 233, 168, 0.16)';
    sctx.beginPath();
    sctx.moveTo(94, -16);
    sctx.lineTo(190, -34);
    sctx.lineTo(190, 8);
    sctx.closePath();
    sctx.fill();
    sctx.fillStyle = 'rgba(255, 90, 70, 0.9)';
    sctx.fillRect(-95, -18, 5, 5);
  }
  sctx.restore();
}

function walker(x, y, t) {
  const step = Math.sin(t * 7);
  const bob = Math.abs(Math.sin(t * 7)) * 2;
  const by = y - bob;
  sctx.strokeStyle = '#2c3242';
  sctx.lineWidth = 4;
  sctx.beginPath();
  sctx.moveTo(x, by - 18);
  sctx.lineTo(x + step * 7, y);
  sctx.moveTo(x, by - 18);
  sctx.lineTo(x - step * 7, y);
  sctx.stroke();
  sctx.fillStyle = '#33415e';
  sctx.fillRect(x - 7, by - 36, 14, 18);
  sctx.fillStyle = '#d9a67c';
  sctx.beginPath();
  sctx.arc(x, by - 41, 5.5, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = '#4a3426';
  sctx.fillRect(x - 7, by - 47, 14, 4);
}

function drawStreet(t, d) {
  const sw = S.street.w;
  const sh = S.street.h;
  const top = mix([156, 198, 234], [20, 27, 52], d);
  const mid = mix([255, 237, 203], [52, 52, 88], d);
  const horizon = mix([255, 227, 180], [128, 84, 74], d);
  const sky = sctx.createLinearGradient(0, 0, 0, sh * 0.8);
  sky.addColorStop(0, rgb(top));
  sky.addColorStop(0.6, rgb(mid));
  sky.addColorStop(1, rgb(horizon));
  sctx.fillStyle = sky;
  sctx.fillRect(0, 0, sw, sh);

  if (d > 0.5) {
    const sa = clamp((d - 0.5) * 2);
    sctx.fillStyle = `rgba(240, 240, 255, ${sa * 0.9})`;
    STARS.forEach((st) => {
      sctx.globalAlpha = sa * (0.5 + 0.5 * Math.sin(t * 2 + st.tw));
      sctx.beginPath();
      sctx.arc(st.x * sw, st.y * sh + 8, 1.6, 0, Math.PI * 2);
      sctx.fill();
    });
    sctx.globalAlpha = 1;
  }

  const sunA = clamp(1 - d * 1.7);
  if (sunA > 0.02) {
    const sunX = sw * 0.7;
    const sunY = sh * 0.15;
    sctx.globalAlpha = sunA;
    sctx.drawImage(glow, sunX - 44, sunY - 44, 88, 88);
    sctx.fillStyle = '#fff6da';
    sctx.beginPath();
    sctx.arc(sunX, sunY, 13, 0, Math.PI * 2);
    sctx.fill();
    sctx.globalAlpha = 1;
  }
  const moonA = clamp((d - 0.35) * 1.8);
  if (moonA > 0.02) {
    const mx = sw * 0.24;
    const my = sh * 0.13;
    sctx.globalAlpha = moonA;
    sctx.drawImage(lampGlow, mx - 30, my - 30, 60, 60);
    sctx.fillStyle = '#f2ecd8';
    sctx.beginPath();
    sctx.arc(mx, my, 11, 0, Math.PI * 2);
    sctx.fill();
    sctx.fillStyle = rgb(top);
    sctx.beginPath();
    sctx.arc(mx + 5, my - 3, 9.5, 0, Math.PI * 2);
    sctx.fill();
    sctx.globalAlpha = 1;
  }

  sctx.fillStyle = '#5d6780';
  [[0.02, 0.3, 0.16], [0.2, 0.24, 0.13], [0.36, 0.33, 0.15], [0.53, 0.27, 0.12], [0.67, 0.36, 0.16], [0.85, 0.29, 0.14]].forEach(([x, hgt, wdt]) => {
    sctx.fillRect(x * sw, sh * (0.62 - hgt), wdt * sw, hgt * sh);
  });

  facade(sw * 0.03, sh * 0.42, sw * 0.27, sh * 0.4, '#b0654f', d);
  facade(sw * 0.33, sh * 0.38, sw * 0.3, sh * 0.44, '#c98a5b', d);
  facade(sw * 0.66, sh * 0.44, sw * 0.29, sh * 0.38, '#96705a', d);

  sctx.fillStyle = mix([221, 210, 184], [72, 66, 60], d);
  sctx.fillRect(0, sh * 0.8, sw, sh * 0.058);
  sctx.fillStyle = mix([201, 189, 159], [58, 52, 48], d);
  sctx.fillRect(0, sh * 0.8, sw, 3);
  sctx.fillStyle = mix([86, 91, 102], [24, 26, 34], d);
  sctx.fillRect(0, sh * 0.858, sw, sh * 0.142);
  sctx.fillStyle = mix([207, 214, 194], [90, 88, 80], d);
  for (let x = 10; x < sw; x += 36) sctx.fillRect(x, sh * 0.928, 20, 3);

  sctx.fillStyle = '#4a3a2c';
  sctx.fillRect(sw * 0.075 - 4, sh * 0.8 - 30, 8, 30);
  sctx.fillStyle = mix([95, 143, 78], [30, 44, 34], d);
  sctx.beginPath();
  sctx.arc(sw * 0.075, sh * 0.8 - 44, 20, 0, Math.PI * 2);
  sctx.fill();

  walker(((t * WALK_SPEED + 60) % (sw + 120)) - 60, sh * 0.796, t);
  bus(((t * BUS_SPEED) % (sw + 500)) - 250, sh * 0.905, d);
  car(((t * CAR_SPEED + 80) % (sw + 300)) - 150, sh * 0.958, 1, '#b4432f', d);
  car(sw + 130 - ((t * CAR_SPEED * 0.82 + 170) % (sw + 300)), sh * 0.958, -1, '#2e6e66', d);

  lampPost(sw * 0.17, sh * 0.8, clamp((d - 0.3) * 1.8));
  lampPost(sw * 0.6, sh * 0.8, clamp((d - 0.3) * 1.8));
  lampPost(sw * 0.9, sh * 0.8, clamp((d - 0.3) * 1.8));
}

/* --- the room ------------------------------------------------------------------------------ */

function furniture() {
  const px = W * 0.52;
  ctx.strokeStyle = '#2a1d10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, S.ceil);
  ctx.lineTo(px, S.ceil + H * 0.075);
  ctx.stroke();
  ctx.fillStyle = '#241708';
  ctx.beginPath();
  ctx.moveTo(px - 17, S.ceil + H * 0.075 + 19);
  ctx.lineTo(px + 17, S.ceil + H * 0.075 + 19);
  ctx.lineTo(px + 7, S.ceil + H * 0.075);
  ctx.lineTo(px - 7, S.ceil + H * 0.075);
  ctx.closePath();
  ctx.fill();

  const cx = W * 0.475;
  const cy = S.floor - H * 0.015;
  ctx.fillStyle = '#1d1309';
  ctx.fillRect(cx, cy - H * 0.115, H * 0.016, H * 0.115);
  ctx.fillRect(cx + H * 0.016, cy - H * 0.08, H * 0.085, H * 0.014);
  ctx.fillRect(cx + H * 0.016, cy - H * 0.055, H * 0.075, H * 0.012);
}

function render(t) {
  const time = t % LOOP_S;
  const d = darkness(time);
  drawStreet(time, d);

  ctx.fillStyle = '#080604';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#130e09';
  ctx.fillRect(S.wallX, S.ceil, W * 0.985 - S.wallX, S.floor - S.ceil);
  ctx.fillStyle = '#0b0805';
  ctx.fillRect(S.wallX, S.floor, W * 0.985 - S.wallX, H - S.floor);
  ctx.strokeStyle = 'rgba(210, 160, 90, 0.1)';
  ctx.lineWidth = 1;
  ctx.strokeRect(S.wallX + 0.5, S.ceil + 0.5, W * 0.985 - S.wallX - 1, S.floor - S.ceil - 1);

  furniture();

  const p = S.proj;
  const corners = [
    [p.x, p.y],
    [p.x + p.w, p.y],
    [p.x + p.w, p.y + p.h],
    [p.x, p.y + p.h],
    [p.x + p.w * 0.5, p.y],
    [p.x + p.w, p.y + p.h * 0.5],
    [p.x + p.w * 0.5, p.y + p.h],
    [p.x, p.y + p.h * 0.5],
  ];
  ctx.beginPath();
  ctx.moveTo(S.ap.x, S.ap.y);
  corners.slice(0, 4).forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 205, 140, 0.065)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 150, 0.11)';
  ctx.lineWidth = 1;
  corners.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.moveTo(S.ap.x, S.ap.y);
    ctx.lineTo(x, y);
    ctx.stroke();
  });
  ctx.fillStyle = '#ffe2ae';
  for (let i = 0; i < MOTES; i++) {
    const [ex, ey] = corners[i % 4];
    const s = (t * 0.05 + i * 0.263) % 1;
    ctx.globalAlpha = 0.08 + 0.22 * Math.sin(s * Math.PI);
    ctx.beginPath();
    ctx.arc(S.ap.x + (ex - S.ap.x) * s, S.ap.y + (ey - S.ap.y) * s, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  roundRectPath(p.x, p.y, p.w, p.h, 10);
  ctx.clip();
  ctx.filter = 'blur(1px)';
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
  ctx.scale(-1, -1);
  ctx.drawImage(street, -p.w / 2, -p.h / 2, p.w, p.h);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(26, 15, 7, ${PROJ_DIM * (0.75 + 0.5 * (1 - d))})`;
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.restore();
  roundRectPath(p.x, p.y, p.w, p.h, 10);
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.12)';
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.drawImage(glow, S.ap.x - 15, S.ap.y - 15, 30, 30);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(S.ap.x, S.ap.y, APERTURE_R, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#241a10';
  ctx.fillRect(S.wallX - 7, S.ceil, 14, S.floor - S.ceil);
  ctx.fillStyle = 'rgba(255, 214, 150, 0.14)';
  ctx.fillRect(S.wallX + 4, S.ceil, 3, S.floor - S.ceil);

  ctx.drawImage(street, S.street.x, S.street.y, S.street.w, S.street.h);
  ctx.strokeStyle = '#5d4720';
  ctx.lineWidth = 6;
  ctx.strokeRect(S.street.x - 3, S.street.y - 3, S.street.w + 6, S.street.h + 6);
  ctx.strokeStyle = '#d9b25c';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(S.street.x - 7.5, S.street.y - 7.5, S.street.w + 15, S.street.h + 15);

  ctx.font = `600 11px ${SANS}`;
  ctx.letterSpacing = '3px';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#93835f';
  ctx.fillText('THE STREET — DAY TO NIGHT', S.street.x + S.street.w / 2, S.street.y + S.street.h + 28);
  ctx.fillStyle = '#b08d55';
  ctx.fillText('THE FAR WALL — LIVE', p.x + p.w / 2, p.y + p.h + 28);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
