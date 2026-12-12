/**
 * Rust bloom stencil oxide.
 *
 * A rubber stencil masks a raw steel plate; rust blooms across the exposed cut-out field as a
 * wave of oxide blobs, the stencil peels away, and the plate is left with the crisp rusted
 * word and a light patina. The whole weathering loop is a pure function of the clock (seconds,
 * divided once from the frame timestamp), so it warms up, holds and restarts without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'PATINA';
const STENCIL_ON = 1.8;  // seconds the bare masked plate holds before weathering starts
const BLOOM = [1.8, 4.7]; // seconds window in which the oxide wave crosses the word
const LIFT = [4.8, 6.0];  // seconds window in which the stencil peels away
const HOLD_END = 9.2;     // seconds the finished plate holds
const FADE = [9.2, 10.2]; // crossfade back to a fresh masked plate, then the loop repeats
const LOOP = 10.2;        // seconds of the full weathering loop
const SHEEN_SPEED = 90;   // px/s drift of the light band across the plate
// ---------------------------------------------------------------------------------------------

// Stencil letterforms drawn as strokes in a unit box (0..1).
const GLYPHS = {
  P: { w: 0.66, polys: [[[0.12, 0.00], [0.12, 1.00]], [[0.12, 0.04], [0.66, 0.04], [0.66, 0.50], [0.12, 0.50]]] },
  A: { w: 0.86, polys: [[[0.02, 1.00], [0.44, 0.00], [0.86, 1.00]], [[0.18, 0.62], [0.70, 0.62]]] },
  T: { w: 0.88, polys: [[[0.00, 0.04], [0.88, 0.04]], [[0.44, 0.04], [0.44, 1.00]]] },
  I: { w: 0.12, polys: [[[0.06, 0.00], [0.06, 1.00]]] },
  N: { w: 0.82, polys: [[[0.06, 1.00], [0.06, 0.00], [0.82, 1.00], [0.82, 0.00]]] },
};

const BG = '#12161a';

const stage = document.querySelector('[data-stage]');
const ctx = stage.getContext('2d');
const readout = document.querySelector('[data-readout]');

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let plate = null;
let L = 100;
let lw = 28;
let letters = [];
let wordW = 0;
let wordX0 = 0;
let wordY = 0;
let plateBase = null;
let rubber = null;
let mask = null;
let rust = null;
let sheen = null;
let rustGrad = null;
let blobs = [];
let speckles = [];
let lastLabel = '';
let noiseOK = false;

let seed = 23;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const norm = (t, win) => Math.max(0, Math.min(1, (t - win[0]) / (win[1] - win[0])));
const smooth = (x) => x * x * (3 - 2 * x);

const noise = new Image();
noise.onload = () => { noiseOK = true; build(); };
noise.src = '/assets/noise.png';

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rr(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function strokeLetters(c, weight, color, alpha) {
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = weight;
  c.lineCap = 'butt';
  c.lineJoin = 'round';
  letters.forEach((letter) => {
    GLYPHS[letter.ch].polys.forEach((poly) => {
      c.beginPath();
      poly.forEach((pt, i) => {
        const x = letter.x0 + pt[0] * L;
        const y = wordY + pt[1] * L;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      });
      c.stroke();
    });
  });
  c.restore();
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  stage.width = Math.round(W * dpr);
  stage.height = Math.round(H * dpr);
  const tableY = H * 0.86;
  plate = {
    w: W * 0.54,
    h: H * 0.66,
    x: W * 0.375,
    y: tableY - H * 0.66 + 12,
  };
  L = plate.w * 0.146; // sized so the wider letter tracking still fits the plate
  lw = L * 0.28;
  seed = 23;
  letters = [];
  const chars = WORD.split('');
  const widths = chars.map((ch) => GLYPHS[ch].w * L);
  wordW = widths.reduce((a, b) => a + b, 0) + (chars.length - 1) * L * 0.4;
  wordX0 = plate.w / 2 - wordW / 2;
  wordY = plate.h / 2 - L / 2;
  let x = wordX0;
  chars.forEach((ch, i) => {
    letters.push({ ch, x0: x });
    x += widths[i] + L * 0.4;
  });

  // Oxide seed points along the letter strokes, staggered as a left-to-right wave.
  blobs = [];
  letters.forEach((letter) => {
    GLYPHS[letter.ch].polys.forEach((poly) => {
      for (let i = 0; i < poly.length - 1; i++) {
        const [x0, y0] = poly[i];
        const [x1, y1] = poly[i + 1];
        const len = Math.hypot(x1 - x0, y1 - y0) * L;
        const n = Math.max(1, Math.round(len / 22));
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          const px = letter.x0 + (x0 + (x1 - x0) * u) * L;
          const py = wordY + (y0 + (y1 - y0) * u) * L;
          blobs.push({
            x: px + (rnd() - 0.5) * 14,
            y: py + (rnd() - 0.5) * 14,
            ph: Math.min(0.92, ((px - wordX0) / wordW) * 0.55 + rnd() * 0.35),
            tone: rnd(),
            ox: (rnd() - 0.5) * 8,
            oy: (rnd() - 0.5) * 8,
          });
        }
      }
    });
  });

  // Whole-plate patina speckles, mostly revealed once the mask is off.
  speckles = [];
  for (let i = 0; i < 130; i++) {
    speckles.push({
      x: rnd() * plate.w,
      y: rnd() * plate.h,
      r: 2 + rnd() * 7,
      a: 0.04 + rnd() * 0.09,
      tone: rnd(),
    });
  }
  build();
  rustGrad = ctx.createLinearGradient(0, wordY, 0, wordY + L);
  rustGrad.addColorStop(0, '#b85424');
  rustGrad.addColorStop(1, '#7c2f10');
}

function build() {
  const pw = Math.max(2, Math.round(plate.w * dpr));
  const ph = Math.max(2, Math.round(plate.h * dpr));

  // Bare brushed steel, drawn once.
  plateBase = mk(pw, ph);
  const p = plateBase.getContext('2d');
  p.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = p.createLinearGradient(0, 0, 0, plate.h);
  g.addColorStop(0, '#9aa2aa');
  g.addColorStop(1, '#7e868e');
  p.fillStyle = g;
  p.fillRect(0, 0, plate.w, plate.h);
  for (let i = 0; i < 70; i++) {
    p.globalAlpha = 0.04 + rnd() * 0.05;
    p.strokeStyle = i % 2 ? '#ffffff' : '#2c3238';
    p.lineWidth = 1 + rnd() * 1.5;
    const y = rnd() * plate.h;
    p.beginPath();
    p.moveTo(0, y);
    p.lineTo(plate.w, y + (rnd() - 0.5) * 6);
    p.stroke();
  }
  p.globalAlpha = 1;
  if (noiseOK) {
    p.globalCompositeOperation = 'overlay';
    p.globalAlpha = 0.4;
    p.drawImage(noise, 0, 0, plate.w, plate.h);
    p.globalCompositeOperation = 'source-over';
    p.globalAlpha = 1;
  }
  const edges = [
    [0, 0, 0, 30],
    [0, plate.h, 0, plate.h - 30],
    [0, 0, 30, 0],
    [plate.w, 0, plate.w - 30, 0],
  ];
  edges.forEach(([x0, y0, x1, y1]) => {
    const eg = p.createLinearGradient(x0, y0, x1, y1);
    eg.addColorStop(0, 'rgba(20, 24, 28, 0.28)');
    eg.addColorStop(1, 'rgba(20, 24, 28, 0)');
    p.fillStyle = eg;
    p.fillRect(0, 0, plate.w, plate.h);
  });
  rr(p, 1, 1, plate.w - 2, plate.h - 2, 12);
  p.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  p.lineWidth = 2;
  p.stroke();
  [[26, 26], [plate.w - 26, 26], [26, plate.h - 26], [plate.w - 26, plate.h - 26]].forEach(([bx, by]) => {
    p.beginPath();
    p.arc(bx, by, 8, 0, Math.PI * 2);
    p.fillStyle = '#565d66';
    p.fill();
    p.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    p.lineWidth = 1.5;
    p.stroke();
  });

  // White letter mask, used to clip the rust layer to the cut-out field.
  mask = mk(pw, ph);
  const m = mask.getContext('2d');
  m.setTransform(dpr, 0, 0, dpr, 0, 0);
  strokeLetters(m, lw, '#ffffff', 1);

  // Rubber stencil sheet with the word cut out.
  rubber = mk(pw, ph);
  const r2 = rubber.getContext('2d');
  r2.setTransform(dpr, 0, 0, dpr, 0, 0);
  rr(r2, 0, 0, plate.w, plate.h, 12);
  r2.fillStyle = '#26221e';
  r2.fill();
  r2.strokeStyle = 'rgba(60, 40, 90, 0.25)';
  r2.lineWidth = 4;
  for (let x = -plate.h; x < plate.w; x += 26) {
    r2.beginPath();
    r2.moveTo(x, 0);
    r2.lineTo(x + plate.h, plate.h);
    r2.stroke();
  }
  r2.globalCompositeOperation = 'destination-out';
  strokeLetters(r2, lw * 1.02, '#000000', 1);
  r2.globalCompositeOperation = 'source-over';

  // Rust layer, repainted each frame, clipped to the exposed field.
  rust = mk(pw, ph);

  // Light band for the slow sheen sweep.
  sheen = mk(Math.max(2, Math.round(260 * dpr)), ph);
  const s = sheen.getContext('2d');
  const sg = s.createLinearGradient(0, 0, sheen.width, 0);
  sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sg.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
  sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  s.fillStyle = sg;
  s.fillRect(0, 0, sheen.width, sheen.height);
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP; // the frame timestamp is milliseconds: divide once, here
  const bloomP = norm(t, BLOOM);
  const liftP = smooth(norm(t, LIFT));
  const resetP = norm(t, FADE);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#171b20';
  ctx.fillRect(0, H * 0.86, W, H * 0.14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(0, H * 0.86, W, 2);
  const warm = ctx.createRadialGradient(plate.x + plate.w / 2, plate.y + plate.h / 2, 0, plate.x + plate.w / 2, plate.y + plate.h / 2, H * 0.8);
  warm.addColorStop(0, 'rgba(210, 130, 60, 0.08)');
  warm.addColorStop(1, 'rgba(210, 130, 60, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(plate.x + plate.w / 2 + 14, plate.y + plate.h + 8, plate.w * 0.52, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.drawImage(plateBase, plate.x, plate.y, plate.w, plate.h);

  // Whole-plate patina, mostly revealed once the mask is off.
  const patinaK = 0.25 + 0.75 * liftP;
  speckles.forEach((sp) => {
    ctx.globalAlpha = sp.a * patinaK;
    ctx.fillStyle = sp.tone < 0.6 ? '#9c4d20' : '#5e2a12';
    ctx.beginPath();
    ctx.arc(plate.x + sp.x, plate.y + sp.y, sp.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // The oxide bloom, clipped to the exposed cut-out field.
  const r = rust.getContext('2d');
  r.setTransform(dpr, 0, 0, dpr, 0, 0);
  r.clearRect(0, 0, plate.w, plate.h);
  blobs.forEach((b) => {
    const g = Math.max(0, Math.min(1, (bloomP - b.ph * 0.35) / 0.28));
    if (g <= 0) return;
    r.globalAlpha = 0.9 * g;
    r.fillStyle = b.tone < 0.6 ? '#c96a2c' : '#b4551f';
    r.beginPath();
    r.arc(b.x, b.y, 4 + 26 * g, 0, Math.PI * 2);
    r.fill();
    if (b.tone > 0.66) {
      r.globalAlpha = 0.7 * g;
      r.fillStyle = '#7e3413';
      r.beginPath();
      r.arc(b.x + b.ox, b.y + b.oy, (4 + 26 * g) * 0.55, 0, Math.PI * 2);
      r.fill();
    }
  });
  // Saturate the blooms toward the finished rust while the bloom spreads; gone once the
  // stencil lifts, so the bare plate and the finished plate render exactly as before.
  if (bloomP > 0 && liftP < 1) {
    r.globalAlpha = 0.85 * bloomP * (1 - liftP);
    r.fillStyle = rustGrad;
    r.fillRect(0, 0, plate.w, plate.h);
    r.globalAlpha = 1;
  }
  r.globalCompositeOperation = 'destination-in';
  r.drawImage(mask, 0, 0, plate.w, plate.h);
  r.globalCompositeOperation = 'source-over';
  r.globalAlpha = 1;
  ctx.drawImage(rust, plate.x, plate.y, plate.w, plate.h);

  // Crisp edges sharpen as the stencil lifts.
  if (liftP > 0.01) {
    ctx.save();
    ctx.translate(plate.x, plate.y);
    strokeLetters(ctx, lw, rustGrad, liftP);
    strokeLetters(ctx, lw * 0.45, '#6e2a0e', liftP * 0.5);
    ctx.restore();
  }

  // Unified oxide grain over the whole plate.
  if (noiseOK) {
    ctx.save();
    rr(ctx, plate.x, plate.y, plate.w, plate.h, 12);
    ctx.clip();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.3;
    ctx.drawImage(noise, plate.x, plate.y, plate.w, plate.h);
    ctx.restore();
  }

  // Slow sheen sweep across the steel.
  ctx.save();
  rr(ctx, plate.x, plate.y, plate.w, plate.h, 12);
  ctx.clip();
  const sx = plate.x - 200 + ((t * SHEEN_SPEED) % (plate.w + 400));
  ctx.drawImage(sheen, sx, plate.y, 260, plate.h);
  ctx.restore();

  // Rubber stencil, peeling away during the lift.
  if (t < LIFT[1] && (1 - liftP) > 0.01) {
    const a = 1 - liftP;
    ctx.save();
    ctx.globalAlpha = 0.25 * a;
    ctx.fillStyle = '#000000';
    rr(ctx, plate.x + liftP * 22, plate.y + liftP * 30, plate.w, plate.h, 12);
    ctx.fill();
    ctx.globalAlpha = a;
    ctx.translate(plate.x + liftP * plate.w * 0.2, plate.y - liftP * plate.h * 0.52);
    ctx.rotate(liftP * 0.09);
    ctx.drawImage(rubber, 0, 0, plate.w, plate.h);
    ctx.restore();
  }

  // Crossfade back to a fresh masked plate at the end of the loop.
  if (resetP > 0) {
    ctx.save();
    ctx.globalAlpha = resetP;
    ctx.drawImage(plateBase, plate.x, plate.y, plate.w, plate.h);
    ctx.drawImage(rubber, plate.x, plate.y, plate.w, plate.h);
    ctx.restore();
  }

  let stageLabel;
  if (t < STENCIL_ON) stageLabel = 'STENCIL ON';
  else if (t < BLOOM[1]) stageLabel = 'WEATHERING';
  else if (t < LIFT[1]) stageLabel = 'LIFTING';
  else if (t < HOLD_END) stageLabel = 'PLATE DONE';
  else stageLabel = 'RE-PLATING';
  const clock = `0:${(t % 60).toFixed(1).padStart(4, '0')}`;
  const label = `${stageLabel} · BLOOM ${String(Math.round(bloomP * 100)).padStart(3, '0')}% · ${clock}`;
  if (label !== lastLabel) {
    lastLabel = label;
    readout.textContent = label;
  }
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

layout();
render(0);
requestAnimationFrame(frame);
