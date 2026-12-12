/**
 * Glassblow: a glowing gather of molten glass drops into a closed cast-iron letter mold,
 * the halves crack open along their seam, and the hot glyph cools from white-orange through
 * caramel to clear glass while heat wisps lift off it and the foundry glow settles.
 * Everything on the canvas is a pure function of a clock, so the foundry cycle loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LETTER = 'G'; // the glyph being cast
const LOOP = 6.4; // seconds of the full foundry cycle
const DROP_END = 1.55; // the gather slips into the mold
const CRACK_AT = 1.85; // the mold halves part
const OPEN_SPAN = 1.0; // seconds the crack takes
const COOL_END = 3.5; // the glyph reaches clear glass
const FADE_SPAN = 0.42; // loop fade at the ends of the cycle
const LETTER_SIZE = 0.85; // font size as a share of viewport height
const LETTER_CX = 0.74; // glyph centre, share of viewport width, kept right of the copy column
const WISP_COUNT = 14;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let letterX = 0;
let letterY = 0;
let letterFont = '900 100px "Mona Sans Var"';
let letterCanvas = document.createElement('canvas');
let lctx = letterCanvas.getContext('2d');
let slabCanvas = document.createElement('canvas');
let bgCanvas = document.createElement('canvas');

const radialSprite = (size, stops) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
};
const GLOW = radialSprite(256, [
  [0, 'rgba(255,190,110,0.9)'],
  [0.35, 'rgba(255,120,40,0.42)'],
  [1, 'rgba(255,90,20,0)'],
]);
const CORE = radialSprite(256, [
  [0, 'rgba(255,246,220,1)'],
  [0.4, 'rgba(255,180,90,0.85)'],
  [1, 'rgba(255,120,40,0)'],
]);
const WISP = radialSprite(128, [
  [0, 'rgba(255,170,90,0.5)'],
  [1, 'rgba(255,170,90,0)'],
]);
const CAUSTIC = radialSprite(256, [
  [0, 'rgba(225,242,250,0.85)'],
  [0.45, 'rgba(185,218,232,0.25)'],
  [1, 'rgba(170,210,228,0)'],
]);

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, t) => {
  const A = hex(a);
  const B = hex(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
};
const ramp = (hot, mid, cool, h) => (h >= 0.5 ? mixHex(hot, mid, (1 - h) * 2) : mixHex(mid, cool, 1 - h * 2));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutQuad = (v) => 1 - (1 - v) ** 2;

function layout() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  letterX = W * LETTER_CX;
  letterY = H * 0.52;
  letterFont = `900 ${Math.round(H * LETTER_SIZE)}px "Mona Sans Var"`;
  letterCanvas.width = Math.round(H * LETTER_SIZE * 1.5);
  letterCanvas.height = Math.round(H * 1.04);

  // Iron slab texture: dark stock with a bevel and rust speckle.
  const slabW = Math.round(Math.max(W * 0.22, H * LETTER_SIZE * 0.3 + 40));
  const slabH = Math.round(H * 0.84);
  slabCanvas.width = slabW;
  slabCanvas.height = slabH;
  const s = slabCanvas.getContext('2d');
  const sg = s.createLinearGradient(0, 0, 0, slabH);
  sg.addColorStop(0, '#1d1e24');
  sg.addColorStop(0.5, '#141519');
  sg.addColorStop(1, '#0e0f12');
  s.fillStyle = sg;
  s.fillRect(0, 0, slabW, slabH);
  s.fillStyle = 'rgba(255,255,255,0.09)';
  s.fillRect(0, 0, slabW, 2);
  s.fillStyle = 'rgba(0,0,0,0.5)';
  s.fillRect(0, slabH - 3, slabW, 3);
  for (let i = 0; i < 110; i++) {
    s.globalAlpha = 0.04 + Math.random() * 0.09;
    s.fillStyle = Math.random() > 0.5 ? '#7a4a2c' : '#5c3320';
    s.fillRect(Math.random() * slabW, Math.random() * slabH, 3 + Math.random() * 14, 2 + Math.random() * 5);
  }
  s.globalAlpha = 1;

  // Static background: wall, floor, furnace housing, hanging rods, noise, vignette.
  bgCanvas.width = Math.round(W);
  bgCanvas.height = Math.round(H);
  const b = bgCanvas.getContext('2d');
  const wall = b.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#12100d');
  wall.addColorStop(0.7, '#0b0a09');
  wall.addColorStop(1, '#080707');
  b.fillStyle = wall;
  b.fillRect(0, 0, W, H);
  b.fillStyle = '#060505';
  b.fillRect(0, H * 0.9, W, H * 0.1);
  const floorGlow = b.createLinearGradient(0, H * 0.86, 0, H);
  floorGlow.addColorStop(0, 'rgba(255,140,60,0.10)');
  floorGlow.addColorStop(1, 'rgba(255,140,60,0.02)');
  b.fillStyle = floorGlow;
  b.fillRect(0, H * 0.86, W, H * 0.14);
  b.fillStyle = '#141210';
  b.fillRect(W * 0.1, -4, 9, H * 0.2);
  b.fillRect(W * 0.9, -4, 9, H * 0.16);
  const noiseImg = new Image();
  noiseImg.onload = () => {
    b.globalAlpha = 0.06;
    for (let x = 0; x < W; x += 320) for (let y = 0; y < H; y += 320) b.drawImage(noiseImg, x, y, 320, 320);
    b.globalAlpha = 1;
  };
  noiseImg.src = '/assets/noise.png';
  const vig = b.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
}

const sparks = [];

function spawnSparks(n) {
  for (let i = 0; i < n; i++) {
    sparks.push({
      x: letterX + (Math.random() - 0.5) * 24,
      y: letterY + (Math.random() - 0.5) * H * LETTER_SIZE * 0.5,
      vx: (Math.random() - 0.5) * 460,
      vy: -Math.random() * 380 - 60,
      life: 0.45 + Math.random() * 0.45,
      age: 0,
    });
  }
}

function drawLetter(t, heat, glassP) {
  const lw = letterCanvas.width;
  const lh = letterCanvas.height;
  const cx = lw / 2;
  const cy = lh / 2;
  lctx.clearRect(0, 0, lw, lh);
  lctx.font = letterFont;
  lctx.textAlign = 'center';
  lctx.textBaseline = 'middle';

  const topColor = ramp('#fff7da', '#ffc46a', '#cfdde2', heat);
  const botColor = ramp('#ff9a3a', '#d95f24', '#8fa6ad', heat);
  const fillAlpha = 0.48 + 0.52 * heat;
  const grad = lctx.createLinearGradient(0, cy - lh * 0.3, 0, cy + lh * 0.3);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, botColor);
  lctx.globalAlpha = fillAlpha;
  lctx.fillStyle = grad;
  lctx.fillText(LETTER, cx, cy);

  // Glass thickness: a dark bevel low-right and a hot specular high-left, clipped to the glyph.
  lctx.globalCompositeOperation = 'source-atop';
  lctx.globalAlpha = 0.5;
  lctx.fillStyle = 'rgba(60,20,5,0.6)';
  lctx.fillText(LETTER, cx + 4, cy + 5);
  lctx.globalAlpha = 0.34;
  lctx.fillStyle = 'rgba(255,240,200,0.55)';
  lctx.fillText(LETTER, cx - 3, cy - 4);

  // As it cools, a pale refractive rim grows along the inside edge.
  const rimAlpha = clamp01(1 - heat) * 0.9;
  if (rimAlpha > 0.02) {
    lctx.globalAlpha = rimAlpha;
    lctx.strokeStyle = '#e9f3f5';
    lctx.lineWidth = 5;
    lctx.strokeText(LETTER, cx, cy);
  }

  // Fully cooled, the glyph reads as clear glass: the dark foundry bends through it,
  // two highlights cross the face, and a bright rim light traces the edges.
  const glassK = clamp01(1 - heat / 0.4);
  if (glassK > 0.02) {
    const bend = lctx.createLinearGradient(cx - lw * 0.16, 0, cx + lw * 0.12, lh);
    bend.addColorStop(0, 'rgba(9,11,15,0)');
    bend.addColorStop(0.42, 'rgba(9,11,15,0.85)');
    bend.addColorStop(0.6, 'rgba(24,30,38,0.5)');
    bend.addColorStop(0.82, 'rgba(9,11,15,0)');
    lctx.globalAlpha = 0.3 * glassK;
    lctx.fillStyle = bend;
    lctx.fillRect(0, 0, lw, lh);

    const hi = lctx.createLinearGradient(cx - lw * 0.32, cy - lh * 0.3, cx + lw * 0.22, cy + lh * 0.32);
    hi.addColorStop(0.16, 'rgba(238,250,255,0)');
    hi.addColorStop(0.25, 'rgba(238,250,255,0.4)');
    hi.addColorStop(0.34, 'rgba(238,250,255,0)');
    hi.addColorStop(0.52, 'rgba(238,250,255,0)');
    hi.addColorStop(0.6, 'rgba(238,250,255,0.22)');
    hi.addColorStop(0.69, 'rgba(238,250,255,0)');
    lctx.globalAlpha = glassK;
    lctx.fillStyle = hi;
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalAlpha = 0.32 * glassK;
    lctx.strokeStyle = 'rgba(186,224,236,1)';
    lctx.lineWidth = 9;
    lctx.strokeText(LETTER, cx, cy);
    lctx.globalAlpha = 0.95 * glassK;
    lctx.strokeStyle = '#f2fbfe';
    lctx.lineWidth = 2.5;
    lctx.strokeText(LETTER, cx, cy);
  }

  // A slow specular sweep crosses the cooled glass during the hold.
  if (t > COOL_END) {
    const p = (((t - COOL_END) / Math.max(0.001, LOOP - COOL_END - FADE_SPAN)) % 1);
    const bx = -0.4 + p * 1.8;
    const sweep = lctx.createLinearGradient(cx - lw / 2 + bx * lw, 0, cx - lw / 2 + bx * lw + lw * 0.35, lh);
    sweep.addColorStop(0, 'rgba(255,255,255,0)');
    sweep.addColorStop(0.5, 'rgba(235,248,255,0.26)');
    sweep.addColorStop(1, 'rgba(255,255,255,0)');
    lctx.fillStyle = sweep;
    lctx.fillRect(0, 0, lw, lh);
  }
  lctx.globalCompositeOperation = 'source-over';
  lctx.globalAlpha = 1;

  const dw = lw * 0.86;
  const dh = lh * 0.86;
  ctx.drawImage(letterCanvas, letterX - dw / 2, letterY - dh / 2, dw, dh);
  void glassP;
}

function render(t, dt) {
  const openP = easeOutQuad(clamp01((t - CRACK_AT) / OPEN_SPAN));
  const heat = clamp01(1 - (t - CRACK_AT) / (COOL_END - CRACK_AT));
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bgCanvas, 0, 0, W, H);

  // Furnace mouth at the top with a flicker.
  const flick = 0.85 + 0.12 * Math.sin(t * 11) + 0.05 * Math.sin(t * 23);
  const slitW = W * 0.2;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.55 * flick;
  ctx.drawImage(GLOW, letterX - slitW * 1.6, -slitW * 0.5, slitW * 3.2, slitW * 3.2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.55 + 0.45 * flick;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillRect(letterX - slitW / 2, -12, slitW, 30);
  ctx.globalAlpha = 1;

  // The glyph (hidden behind the slabs until they part).
  if (t > CRACK_AT - 0.12) drawLetter(t, heat, 0);

  // Mold halves, cracking open with a shudder.
  const slabW = Math.max(W * 0.22, H * LETTER_SIZE * 0.3 + 40);
  const slabH = H * 0.84;
  const slabTop = H * 0.1;
  const jitter = openP > 0 && openP < 0.22 ? Math.sin(t * 90) * 3 * (1 - openP / 0.22) : 0;
  const shift = openP * W * 0.24;
  ctx.drawImage(slabCanvas, letterX - slabW - shift + jitter, slabTop, slabW, slabH);
  ctx.drawImage(slabCanvas, letterX + shift - jitter, slabTop, slabW, slabH);

  // The gather rides in front of the closed mold until it slips out of sight at the centre.
  if (t < DROP_END - 0.05) {
    const p = clamp01(t / DROP_END);
    const gy = -80 + p * p * (letterY + 40);
    const gx = letterX + Math.sin(p * 5.2) * 10;
    const gs = 120 + p * 60;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(GLOW, gx - gs * 1.7, gy - gs * 1.7, gs * 3.4, gs * 3.4);
    ctx.globalAlpha = 1;
    ctx.drawImage(CORE, gx - gs / 2, gy - gs / 2, gs, gs);
    ctx.globalCompositeOperation = 'source-over';
  }

  // Seam and inner-edge glow: building heat before the crack, ember edges while parting.
  const seamK = clamp01((t - 0.5) / (DROP_END - 0.4)) * (1 - openP);
  ctx.globalCompositeOperation = 'lighter';
  if (seamK > 0.01) {
    ctx.globalAlpha = 0.5 * seamK + 0.2;
    ctx.drawImage(GLOW, letterX - 26, slabTop, 52, slabH);
    ctx.globalAlpha = 0.75 * seamK;
    ctx.fillStyle = '#ffb45e';
    ctx.fillRect(letterX - 1.5, slabTop + 6, 3, slabH - 12);
  }
  if (openP > 0.01 && openP < 0.85) {
    const edgeA = (1 - openP) * 0.8;
    ctx.globalAlpha = edgeA;
    ctx.drawImage(GLOW, letterX - shift - 40, slabTop, 80, slabH);
    ctx.drawImage(GLOW, letterX + shift - 40, slabTop, 80, slabH);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Ember burst at the crack.
  if (t > CRACK_AT && t < CRACK_AT + 0.5) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - (t - CRACK_AT) / 0.5) * 0.7;
    ctx.drawImage(GLOW, letterX - H * 0.35, letterY - H * 0.35, H * 0.7, H * 0.7);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // Sparks, updated with the real frame delta.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.age += dt;
    if (sp.age > sp.life) {
      sparks.splice(i, 1);
      continue;
    }
    sp.vy += 620 * dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    ctx.globalAlpha = 1 - sp.age / sp.life;
    ctx.fillStyle = '#ffcf9a';
    ctx.fillRect(sp.x, sp.y, 2.5, 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Heat wisps rising off the glyph while it is still hot.
  const letterTop = letterY - H * LETTER_SIZE * 0.33;
  for (let i = 0; i < WISP_COUNT; i++) {
    const cyc = ((t - CRACK_AT) * 0.5 + i * 0.37) % 1;
    if (cyc <= 0 || heat <= 0.02) continue;
    const wx = letterX + Math.sin(cyc * 5 + i * 1.7) * 26 * cyc + (i - WISP_COUNT / 2) * 15;
    const wy = letterTop - cyc * H * 0.3;
    const a = heat * 0.3 * Math.sin(Math.PI * cyc);
    ctx.globalAlpha = Math.max(0, a);
    const ws = 55 + cyc * 110;
    ctx.drawImage(WISP, wx - ws / 2, wy - ws / 2, ws, ws);
  }
  ctx.globalAlpha = 1;

  // Floor reflection of the glow.
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate(letterX, H * 0.945);
  ctx.scale(1.7, 0.3);
  ctx.globalAlpha = 0.2 + 0.25 * heat;
  ctx.drawImage(GLOW, -128, -128, 256, 256);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Soft glass caustic pooled on the floor once the glyph has cooled.
  const coolK = clamp01(1 - heat / 0.4);
  if (coolK > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.translate(letterX, H * 0.94);
    ctx.scale(2.2, 0.4);
    ctx.globalAlpha = 0.14 * coolK;
    ctx.drawImage(CAUSTIC, -128, -128, 256, 256);
    ctx.globalAlpha = 0.2 * coolK;
    ctx.drawImage(CAUSTIC, -60, -55, 120, 110);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // Loop fade.
  const fade = t < 0.3 ? 1 - t / 0.3 : t > LOOP - FADE_SPAN ? (t - (LOOP - FADE_SPAN)) / FADE_SPAN : 0;
  if (fade > 0.001) {
    ctx.globalAlpha = Math.min(1, fade);
    ctx.fillStyle = '#080706';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}

let prevT = 0;
let start = performance.now();
function frame(now) {
  const t = ((now - start) / 1000) % LOOP;
  let dt = t - prevT;
  if (dt < 0) {
    sparks.length = 0;
    dt = 0.016;
  }
  if (prevT < CRACK_AT && t >= CRACK_AT) spawnSparks(30);
  prevT = t;
  render(t, dt);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);

Promise.all([
  document.fonts.load('900 200px "Mona Sans Var"'),
  document.fonts.load('400 16px "Inter Var"'),
]).then(() => {
  layout();
  render(0, 0.016);
  start = performance.now();
  requestAnimationFrame(frame);
});
