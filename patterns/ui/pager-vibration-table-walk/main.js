/**
 * Pager walk. A 1990s alphanumeric pager buzzes, walks itself across a wooden desk and stops
 * short of the edge while its message lamp blinks and the callback number crawls out on the
 * LCD. Every frame is a pure function of the loop clock, so the quiet stage, the mid-walk
 * blur and the resting message always land on the same times.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_MS = 7000;   // length of one quiet - buzz - walk - rest loop
const BUZZ_AT = 1200;   // the lamp starts blinking and the walk begins
const WALK_END = 2600;  // the pager reaches its stop short of the desk edge
const CRAWL_END = 2900; // the last digit of the callback number has landed
const LAMP_TILL = 3300; // the lamp keeps blinking into the rest
const FADE_AT = 6600;   // the LCD lets its number go before the loop restarts
const WALK_FROM = 0.26; // pager centre at rest, as a share of the frame width
const WALK_TO = 0.585;  // pager centre at its stop, a hand short of the edge
const EDGE_AT = 0.915;  // where the tabletop ends and the floor shows
const NUMBER = '312 555 0147';
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 0;
let H = 0;
let u = 1;
let bg = null;

const rnd = (s) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (p) => p * p * (3 - 2 * p);
const clamp01 = (p) => Math.max(0, Math.min(1, p));

function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.roundRect(x, y, w, h, rr);
}

// --- the desk, drawn once into an offscreen buffer --------------------------------------------

function drawDesk(g) {
  const ex = EDGE_AT * W;
  g.fillStyle = '#181310';
  g.fillRect(0, 0, W, H);
  const floorLight = g.createLinearGradient(0, 0, W, H);
  floorLight.addColorStop(0, 'rgba(110,84,56,0.35)');
  floorLight.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = floorLight;
  g.fillRect(ex, 0, W - ex, H);
  const cast = g.createLinearGradient(ex, 0, ex + 110 * u, 0);
  cast.addColorStop(0, 'rgba(0,0,0,0.6)');
  cast.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = cast;
  g.fillRect(ex, 0, 110 * u, H);
  const wood = g.createLinearGradient(0, 0, 0, H);
  wood.addColorStop(0, '#aa7b47');
  wood.addColorStop(0.55, '#95673a');
  wood.addColorStop(1, '#7c5430');
  g.fillStyle = wood;
  g.fillRect(0, 0, ex, H);
  g.fillStyle = 'rgba(56,32,14,0.5)';
  for (let i = 1; i < 5; i++) g.fillRect(0, (H / 5) * i - 1.5, ex, 3);
  g.lineWidth = 1.6;
  for (let i = 0; i < 46; i++) {
    const y0 = rnd(i * 3.17) * H;
    g.strokeStyle = i % 2 ? 'rgba(58,34,14,0.15)' : 'rgba(238,206,158,0.10)';
    g.beginPath();
    for (let x = 0; x <= ex + 26; x += 26) {
      const y = y0 + Math.sin(x * 0.011 + i * 5.7) * 7 + Math.sin(x * 0.0041 + i * 2.3) * 15;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(255,232,190,0.26)';
  g.fillRect(ex - 5 * u, 0, 5 * u, H);
  g.fillStyle = 'rgba(36,20,8,0.65)';
  g.fillRect(ex, 0, 3, H);
  drawSticky(g);
  drawRing(g);
  drawPencil(g);
  drawCassette(g);
  const v = g.createRadialGradient(W * 0.42, H * 0.44, H * 0.3, W * 0.5, H * 0.5, H);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(18,9,3,0.42)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

function drawSticky(g) {
  const x = 0.72 * W;
  const y = 0.135 * H;
  const s = 150 * u;
  g.save();
  g.translate(x, y);
  g.rotate(-0.07);
  g.shadowColor = 'rgba(30,16,6,0.4)';
  g.shadowBlur = 14;
  g.shadowOffsetY = 6;
  g.fillStyle = '#f4d75e';
  g.fillRect(-s / 2, -s / 2, s, s);
  g.shadowColor = 'transparent';
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(-s / 2, -s / 2, s, 10 * u);
  g.strokeStyle = 'rgba(84,64,18,0.6)';
  g.lineWidth = Math.max(2, 3 * u);
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const ly = -s / 2 + s * (0.3 + i * 0.17);
    g.moveTo(-s * 0.32, ly);
    g.lineTo(s * (0.14 + rnd(i * 7.7) * 0.16), ly + (rnd(i * 3.3) - 0.5) * 5 * u);
  }
  g.stroke();
  g.fillStyle = '#c4372c';
  g.beginPath();
  g.arc(0, -s / 2 + 12 * u, 8 * u, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawRing(g) {
  const x = 0.6 * W;
  const y = 0.235 * H;
  const r = 46 * u;
  g.save();
  g.translate(x, y);
  g.rotate(0.4);
  g.strokeStyle = 'rgba(74,42,20,0.35)';
  g.lineWidth = Math.max(6, 9 * u);
  g.beginPath();
  g.arc(0, 0, r, 0.3, 5.9);
  g.stroke();
  g.strokeStyle = 'rgba(216,180,130,0.5)';
  g.lineWidth = Math.max(2, 3 * u);
  g.beginPath();
  g.arc(2 * u, -2 * u, r, 0.5, 2.4);
  g.stroke();
  g.restore();
}

function drawPencil(g) {
  const x = 0.31 * W;
  const y = 0.925 * H;
  const len = 190 * u;
  const bw = 11 * u;
  g.save();
  g.translate(x, y);
  g.rotate(0.085);
  g.fillStyle = '#e8b23c';
  g.fillRect(-len / 2, -bw / 2, len * 0.78, bw);
  g.fillStyle = 'rgba(120,70,10,0.35)';
  g.fillRect(-len / 2, -bw / 2, len * 0.78, bw * 0.4);
  g.fillStyle = '#d8897e';
  g.fillRect(-len / 2 + len * 0.78, -bw / 2, len * 0.1, bw);
  g.fillStyle = '#c9c2b4';
  g.beginPath();
  g.moveTo(-len / 2, -bw / 2);
  g.lineTo(-len / 2 - 16 * u, 0);
  g.lineTo(-len / 2, bw / 2);
  g.closePath();
  g.fill();
  g.fillStyle = '#3a3632';
  g.beginPath();
  g.moveTo(-len / 2 - 6 * u, -bw * 0.16);
  g.lineTo(-len / 2 - 16 * u, 0);
  g.lineTo(-len / 2 - 6 * u, bw * 0.16);
  g.closePath();
  g.fill();
  g.fillStyle = '#8a8f96';
  g.fillRect(len / 2 - len * 0.12, -bw / 2, len * 0.12, bw);
  g.restore();
}

function drawCassette(g) {
  const x = 0.845 * W;
  const y = 0.4 * H;
  const cw = 150 * u;
  const ch = 94 * u;
  g.save();
  g.translate(x, y);
  g.rotate(0.05);
  g.shadowColor = 'rgba(30,16,6,0.45)';
  g.shadowBlur = 12;
  g.shadowOffsetY = 5;
  g.fillStyle = '#26262b';
  roundRectPath(g, -cw / 2, -ch / 2, cw, ch, 8 * u);
  g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#e8dfc8';
  g.fillRect(-cw / 2 + 10 * u, -ch / 2 + 8 * u, cw - 20 * u, 26 * u);
  g.fillStyle = '#4a4a52';
  g.beginPath();
  g.arc(-cw * 0.22, ch * 0.16, 13 * u, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(cw * 0.22, ch * 0.16, 13 * u, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#17171b';
  g.beginPath();
  g.arc(-cw * 0.22, ch * 0.16, 6 * u, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(cw * 0.22, ch * 0.16, 6 * u, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 1.5;
  roundRectPath(g, -cw / 2, -ch / 2, cw, ch, 8 * u);
  g.stroke();
  g.restore();
}

// --- the pager --------------------------------------------------------------------------------

const BODY_W = 560;
const BODY_H = 205;
const SEG_OF = {
  0: 'abcdef',
  1: 'bc',
  2: 'abged',
  3: 'abgcd',
  4: 'fgbc',
  5: 'afgcd',
  6: 'afgedc',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};

function drawSegSet(g, segs, left, top, dw, dh, color) {
  const bar = Math.max(1.5, dh * 0.14);
  const len = dw - 2 * bar;
  g.fillStyle = color;
  const horiz = (y) => {
    g.beginPath();
    g.roundRect(left + bar, y, len, bar, bar * 0.4);
    g.fill();
  };
  const vert = (x, y) => {
    g.beginPath();
    g.roundRect(x, y, bar, dh * 0.36, bar * 0.4);
    g.fill();
  };
  if (segs.includes('a')) horiz(top);
  if (segs.includes('g')) horiz(top + dh / 2 - bar / 2);
  if (segs.includes('d')) horiz(top + dh - bar);
  if (segs.includes('f')) vert(left, top + dh * 0.1);
  if (segs.includes('b')) vert(left + dw - bar, top + dh * 0.1);
  if (segs.includes('e')) vert(left, top + dh * 0.54);
  if (segs.includes('c')) vert(left + dw - bar, top + dh * 0.54);
}

function drawLcdNumber(x, yMid, pitch, dh, charsShown, cursor, fade) {
  const dw = pitch * 0.78;
  for (let i = 0; i < NUMBER.length; i++) {
    const left = x + i * pitch - dw / 2;
    const top = yMid - dh / 2;
    drawSegSet(ctx, 'abcdefg', left, top, dw, dh, `rgba(30,44,16,${0.13 * fade})`);
    if (i < charsShown) {
      const ch = NUMBER[i];
      if (ch !== ' ') drawSegSet(ctx, SEG_OF[ch], left, top, dw, dh, `rgba(28,40,14,${0.92 * fade})`);
    }
  }
  if (cursor && charsShown < NUMBER.length) {
    const left = x + charsShown * pitch - dw * 0.36;
    ctx.fillStyle = `rgba(28,40,14,${0.8 * fade})`;
    ctx.fillRect(left, yMid - dh * 0.42, dw * 0.72, dh * 0.84);
  }
}

function pagerShadow(cx, cy, soft) {
  ctx.save();
  ctx.translate(cx + 22 * u, cy + (BODY_H * u) / 2 + 18 * u);
  ctx.scale(1, 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, (BODY_W * u) / 2.18, 0, Math.PI * 2);
  ctx.fillStyle = soft ? 'rgba(24,12,4,0.22)' : 'rgba(24,12,4,0.34)';
  ctx.fill();
  ctx.restore();
  if (soft) {
    ctx.save();
    ctx.translate(cx + 64 * u, cy + (BODY_H * u) / 2 + 28 * u);
    ctx.scale(1, 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, (BODY_W * u) / 3.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24,12,4,0.16)';
    ctx.fill();
    ctx.restore();
  }
}

function drawPagerBody(cx, cy, o) {
  const bw = BODY_W * u;
  const bh = BODY_H * u;
  const r = 42 * u;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(o.rot || 0);
  ctx.globalAlpha = o.alpha;
  ctx.fillStyle = '#3c3c44';
  roundRectPath(ctx, bw * 0.3, bh / 2 - 8 * u, bw * 0.24, 26 * u, 10 * u);
  ctx.fill();
  const shell = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
  shell.addColorStop(0, '#3d3d44');
  shell.addColorStop(0.5, '#2a2a30');
  shell.addColorStop(1, '#1d1d22');
  ctx.fillStyle = shell;
  roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.moveTo(-bw / 2 + r, -bh / 2 + 1.5);
  ctx.lineTo(bw / 2 - r, -bh / 2 + 1.5);
  ctx.stroke();
  ctx.fillStyle = '#303038';
  roundRectPath(ctx, -bw / 2 + 16 * u, -bh / 2 + 14 * u, bw - 32 * u, bh - 28 * u, 30 * u);
  ctx.fill();

  // LCD window with the crawling number
  const lx = -bw * 0.375;
  const ly = -bh * 0.3;
  const lw = bw * 0.56;
  const lh = bh * 0.37;
  ctx.save();
  roundRectPath(ctx, lx, ly, lw, lh, 7 * u);
  ctx.clip();
  ctx.fillStyle = '#b6c48e';
  ctx.fillRect(lx, ly, lw, lh);
  const lcdShade = ctx.createLinearGradient(0, ly, 0, ly + 14 * u);
  lcdShade.addColorStop(0, 'rgba(20,30,12,0.4)');
  lcdShade.addColorStop(1, 'rgba(20,30,12,0)');
  ctx.fillStyle = lcdShade;
  ctx.fillRect(lx, ly, lw, 14 * u);
  const fade = o.fade === undefined ? 1 : o.fade;
  const pitch = (lw - 14 * u) / NUMBER.length;
  const dh = Math.min(lh * 0.62, pitch * 1.45);
  ctx.save();
  ctx.transform(1, 0, -0.09, 1, dh * 0.16, 0);
  drawLcdNumber(lx + 7 * u, ly + lh / 2, pitch, dh, o.chars || 0, o.cursor, fade);
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, lx, ly, lw, lh, 7 * u);
  ctx.stroke();

  // message lamp
  const lpx = bw * 0.3;
  const lpy = ly + lh / 2;
  const lamp = o.lamp || 0;
  if (lamp > 0.02) {
    const glow = ctx.createRadialGradient(lpx, lpy, 2, lpx, lpy, 52 * u);
    glow.addColorStop(0, `rgba(255,86,58,${0.5 * lamp})`);
    glow.addColorStop(1, 'rgba(255,86,58,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lpx, lpy, 52 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#17171b';
  ctx.beginPath();
  ctx.arc(lpx, lpy, 17 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lamp > 0.05 ? `rgba(255,74,48,${0.35 + 0.65 * lamp})` : '#54231d';
  ctx.beginPath();
  ctx.arc(lpx, lpy, 10.5 * u, 0, Math.PI * 2);
  ctx.fill();
  if (lamp > 0.05) {
    ctx.fillStyle = `rgba(255,150,120,${0.8 * lamp})`;
    ctx.beginPath();
    ctx.arc(lpx - 3 * u, lpy - 3 * u, 3.5 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // speaker holes and buttons
  ctx.fillStyle = '#15151a';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(lx + (18 + i * 28) * u, bh * 0.3, 5 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#3f3f48';
  for (let i = 0; i < 3; i++) {
    roundRectPath(ctx, bw * 0.155 + i * 56 * u, bh * 0.3 - 11 * u, 44 * u, 22 * u, 9 * u);
    ctx.fill();
  }
  ctx.restore();
}

function drawDust(cx, cy, t) {
  const bw = BODY_W * u;
  const bh = BODY_H * u;
  for (let i = 0; i < 12; i++) {
    const s = Math.floor(t / 80) + i * 13.7;
    const px = cx + (rnd(s) - 0.5) * bw * 1.04;
    const py = cy + bh * 0.5 + 6 * u + rnd(s + 1) * 16 * u;
    const a = rnd(s + 2);
    if (a > 0.45) {
      ctx.globalAlpha = (a - 0.45) * 1.2;
      ctx.fillStyle = 'rgba(238,214,168,0.75)';
      ctx.fillRect(px, py, 3 * u, 3 * u);
    }
  }
  ctx.globalAlpha = 1;
}

// --- the loop ---------------------------------------------------------------------------------

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  const p = clamp01((t - BUZZ_AT) / (WALK_END - BUZZ_AT));
  const walking = t > BUZZ_AT && t < WALK_END;
  const cx = WALK_FROM * W + (WALK_TO - WALK_FROM) * W * smooth(p);
  const cy = H * 0.665;
  const decay = t < WALK_END ? 1 : Math.max(0, 1 - (t - WALK_END) / 700);
  const jit = decay * (walking ? 1 : 0.45);
  const dx = (Math.sin(t * 0.113) * 3.2 + Math.sin(t * 0.051) * 2) * u * jit;
  const dy = Math.sin(t * 0.171) * 1.8 * u * jit;
  const rot = Math.sin(t * 0.089) * 0.01 * jit;
  const chars =
    t < BUZZ_AT
      ? 0
      : Math.min(NUMBER.length, Math.floor(((t - BUZZ_AT) / (CRAWL_END - BUZZ_AT)) * NUMBER.length + 0.0001));
  const crawling = t >= BUZZ_AT && t < CRAWL_END;
  const lamp = t >= BUZZ_AT && t < LAMP_TILL && (t - BUZZ_AT) % 600 < 340 ? 1 : 0;
  const fade = t < FADE_AT ? 1 : Math.max(0, 1 - (t - FADE_AT) / 380);
  pagerShadow(cx, cy + dy, jit > 0.3);
  if (walking) {
    // motion trail: the body drawn where it was 90 and 180 ms ago, so the blur reads at rest
    const lag = (ms) => {
      const p = clamp01((t - ms - BUZZ_AT) / (WALK_END - BUZZ_AT));
      return WALK_FROM * W + (WALK_TO - WALK_FROM) * W * smooth(p);
    };
    drawPagerBody(lag(180), cy, { alpha: 0.12, chars, rot: rot * 1.8, lamp: lamp * 0.3, fade });
    drawPagerBody(lag(90), cy + dy * 0.5, { alpha: 0.24, chars, rot: rot * 1.4, lamp: lamp * 0.6, fade });
  }
  drawPagerBody(cx + dx, cy + dy, { alpha: 1, chars, cursor: crawling, lamp, rot, fade });
  if (t > BUZZ_AT && t < WALK_END + 250) drawDust(cx, cy, t);
}

function layout() {
  W = Math.max(360, stage.clientWidth);
  H = Math.max(280, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(W / 1280, H / 720);
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawDesk(g);
}

let start = null;
function frame(now) {
  if (start === null) start = now;
  render((now - start) % LOOP_MS);
  requestAnimationFrame(frame);
}

layout();
render(0);
document.fonts.ready.then(() => {
  start = null;
  requestAnimationFrame(frame);
});
new ResizeObserver(() => {
  layout();
  if (start !== null) render((performance.now() - start) % LOOP_MS);
  else render(0);
}).observe(stage);
