/**
 * Gravestone rubbing. A cream sheet is taped over weather-cut serif letters on granite; the
 * heel of a charcoal stick is dragged across it and the inscription transfers onto the sheet
 * letter by letter, edges burred, with charcoal dust trailing the stick. The bloom is a
 * monotonic function of how far the heel has travelled, so it scrubs with the pointer and
 * holds when the pointer lifts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEEL_EASE = 15; // how fast the heel chases the pointer, per second
const BLOOM_EASE = 9; // how fast charcoal settles behind the heel, per second
const DUST_MAX = 90; // dust particles in the air at once
const TILT = -0.028; // radians the sheet hangs askew on the stone
const MAIN_TEXT = 'MEMENTO MORI';
const SUB_TEXT = 'SARA COLE · 1741 – 1789';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rubOut = document.querySelector('[data-rub]');
const hit = document.querySelector('[data-hit]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let seed = 41;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let W = 1, H = 1;
let px = 0, py = 0, pw = 1, ph = 1, pcx = 0, pcy = 0;
let insX0 = 0, insW = 1, heelRestX = 0, heelY = 0;
let mainPx = 60, subPx = 18, mainByL = 0, subByL = 0;
let mainLetters = [], subBox = null;
let textLeftL = 0, textW = 1;
let stonePattern = null, paperPattern = null, charcoalPattern = null;
let blotches = [], cracks = [];
const cosT = Math.cos(TILT);
const sinT = Math.sin(TILT);

const pressed = { down: false };
let pointerX = 0;
let heelX = 0, prevHeelX = 0;
let bloomTarget = 0, bloom = 0;
const dust = [];
let lastPct = -1;

function makeTile(size, painter) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  painter(c.getContext('2d'), size);
  return c;
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  px = W * 0.33;
  py = H * 0.078;
  pw = W * 0.63;
  ph = H * 0.845;
  pcx = px + pw / 2;
  pcy = py + ph / 2;
  insX0 = px + pw * 0.075;
  insW = pw * 0.78;
  heelRestX = px + pw / 2;
  heelY = py + ph * 0.52;
  mainByL = -ph / 2 + ph * 0.46;
  subByL = -ph / 2 + ph * 0.585;

  // main inscription: measure, fit to the sheet, letter boxes in paper-local coordinates
  mainPx = Math.min(66, pw * 0.082);
  const spacing = mainPx * 0.05;
  const measure = (pxSize) => {
    ctx.font = `600 ${pxSize}px "Lora", Georgia, serif`;
    return [...MAIN_TEXT].map((ch) => ctx.measureText(ch).width);
  };
  let widths = measure(mainPx);
  let total = widths.reduce((a, b) => a + b, 0) + spacing * (MAIN_TEXT.length - 1);
  if (total > insW) {
    mainPx *= insW / total;
    widths = measure(mainPx);
    total = widths.reduce((a, b) => a + b, 0) + mainPx * 0.05 * (MAIN_TEXT.length - 1);
  }
  const sp = mainPx * 0.05;
  let lx = -total / 2;
  const localX0 = -pw / 2 + pw * 0.075;
  const localInsW = pw * 0.78;
  mainLetters = [...MAIN_TEXT].map((ch, i) => {
    const box = { ch, x: lx, w: widths[i] };
    lx += widths[i] + sp;
    return box;
  });
  textLeftL = -total / 2;
  textW = total;
  void localX0;
  void localInsW;

  subPx = Math.max(14, mainPx * 0.3);
  ctx.font = `500 ${subPx}px "Lora", Georgia, serif`;
  const subSp = 4;
  const subWidths = [...SUB_TEXT].map((ch) => ctx.measureText(ch).width);
  const subTotal = subWidths.reduce((a, b) => a + b, 0) + subSp * (SUB_TEXT.length - 1);
  subBox = { x: -subTotal / 2, w: subTotal, widths: subWidths, sp: subSp };

  // hit area over the sheet
  hit.style.left = px + 'px';
  hit.style.top = py + 'px';
  hit.style.width = pw + 'px';
  hit.style.height = ph + 'px';

  if (!heelX) {
    heelX = heelRestX;
    prevHeelX = heelX;
  }

  // textures
  stonePattern = ctx.createPattern(
    makeTile(256, (g, s) => {
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = `rgba(8,8,10,${Math.random() * 0.16})`;
        g.fillRect(Math.random() * s, Math.random() * s, 1.6, 1.6);
      }
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = `rgba(214,214,220,${Math.random() * 0.08})`;
        g.fillRect(Math.random() * s, Math.random() * s, 1.4, 1.4);
      }
    }),
    'repeat'
  );
  paperPattern = ctx.createPattern(
    makeTile(256, (g, s) => {
      for (let i = 0; i < 1800; i++) {
        g.fillStyle = `rgba(122,102,70,${Math.random() * 0.06})`;
        g.fillRect(Math.random() * s, Math.random() * s, 1.3, 1.3);
      }
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(255,255,250,${Math.random() * 0.07})`;
        g.fillRect(Math.random() * s, Math.random() * s, 1.3, 1.3);
      }
    }),
    'repeat'
  );
  charcoalPattern = ctx.createPattern(
    makeTile(96, (g, s) => {
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(16,14,12,${Math.random() * 0.55})`;
        g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
      }
    }),
    'repeat'
  );

  // stone mottling and cracks, reseeded per layout
  seed = 41;
  blotches = [];
  for (let i = 0; i < 12; i++) {
    blotches.push({ x: rnd() * W, y: rnd() * H, r: 60 + rnd() * 180, dark: rnd() > 0.4 });
  }
  cracks = [];
  for (let i = 0; i < 3; i++) {
    const pts = [];
    let cx = rnd() * W;
    let cy = rnd() * H;
    let ang = rnd() * Math.PI * 2;
    for (let k = 0; k < 7; k++) {
      pts.push([cx, cy]);
      ang += (rnd() - 0.5) * 1.2;
      cx += Math.cos(ang) * (40 + rnd() * 70);
      cy += Math.sin(ang) * (40 + rnd() * 70);
    }
    cracks.push(pts);
  }
}

window.addEventListener('resize', layout);
layout();
document.fonts.ready.then(layout);

hit.addEventListener('pointerdown', (e) => {
  pressed.down = true;
  pointerX = e.clientX;
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  if (pressed.down) pointerX = e.clientX;
});
window.addEventListener('pointerup', () => {
  pressed.down = false;
});
window.addEventListener('pointercancel', () => {
  pressed.down = false;
});

function step(dt) {
  const target = pressed.down ? clamp(pointerX, px + 40, px + pw - 40) : heelX;
  const dir = Math.sign(target - heelX);
  heelX += (target - heelX) * (1 - Math.exp(-HEEL_EASE * dt));
  if (pressed.down) {
    // the front sweeps the text's own extent, scaled so a full drag always reaches 100%
    const front = clamp((heelX - (pcx - textW * 0.47)) / (textW * 0.94), 0, 1);
    if (front > bloomTarget) bloomTarget = front;
  }
  bloom += (bloomTarget - bloom) * (1 - Math.exp(-BLOOM_EASE * dt));

  const speed = Math.abs(heelX - prevHeelX) / Math.max(dt, 1e-4);
  if (pressed.down && speed > 40) {
    for (let k = 0; k < 2 && dust.length < DUST_MAX; k++) {
      dust.push({
        x: heelX + (Math.random() - 0.5) * 70,
        y: heelY + (Math.random() - 0.5) * 54,
        vx: -dir * (30 + Math.random() * 110) + (Math.random() - 0.5) * 40,
        vy: -20 - Math.random() * 50,
        life: 0.7 + Math.random() * 0.8,
        r: 0.8 + Math.random() * 1.8,
      });
    }
  }
  prevHeelX = heelX;
  for (let k = dust.length - 1; k >= 0; k--) {
    const d = dust[k];
    d.life -= dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 60 * dt;
    d.vx *= Math.exp(-2 * dt);
    d.x = clamp(d.x, px + 16, px + pw - 16);
    d.y = clamp(d.y, py + 16, py + ph - 16);
    if (d.life <= 0) dust.splice(k, 1);
  }

  const pct = Math.round(clamp(bloom, 0, 1) * 100);
  if (pct !== lastPct) {
    rubOut.textContent = String(pct).padStart(3, '0') + '%';
    lastPct = pct;
  }
}

function drawCharcoalLine(chars, boxes, byL, fontCss) {
  ctx.font = fontCss;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const frontLocal = textLeftL + bloom * textW;
  for (let i = 0; i < chars.length; i++) {
    const L = boxes[i];
    const ch = chars[i];
    // blind emboss: the cut letter under the paper, always there
    ctx.fillStyle = 'rgba(96,86,64,0.3)';
    ctx.fillText(ch, L.x + 1.3, byL + 1.7);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillText(ch, L.x - 0.8, byL - 1.1);
    // charcoal transfer behind the bloom front
    const bl = clamp((frontLocal - L.x) / (L.w * 1.15), 0, 1);
    if (bl <= 0.02) continue;
    ctx.globalAlpha = 0.82 * bl;
    ctx.fillStyle = '#211f1c';
    ctx.fillText(ch, L.x, byL);
    ctx.globalAlpha = 0.5 * bl;
    ctx.fillStyle = charcoalPattern;
    ctx.fillText(ch, L.x, byL);
    // burred edges: three faint offset passes smear the serif outlines
    ctx.globalAlpha = 0.2 * bl;
    ctx.fillStyle = '#211f1c';
    ctx.fillText(ch, L.x - 1.1, byL + 0.4);
    ctx.fillText(ch, L.x + 1.1, byL - 0.3);
    ctx.fillText(ch, L.x + 0.4, byL - 1.2);
    ctx.globalAlpha = 1;
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  // granite
  const sg = ctx.createLinearGradient(0, 0, 0, H);
  sg.addColorStop(0, '#4b4c50');
  sg.addColorStop(0.6, '#3c3d41');
  sg.addColorStop(1, '#2e2f33');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);
  if (stonePattern) {
    ctx.fillStyle = stonePattern;
    ctx.fillRect(0, 0, W, H);
  }
  for (const b of blotches) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.dark ? 'rgba(10,10,12,0.1)' : 'rgba(235,235,240,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  ctx.strokeStyle = 'rgba(12,12,14,0.5)';
  ctx.lineWidth = 1.5;
  for (const pts of cracks) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }

  // the sheet
  ctx.save();
  ctx.translate(pcx, pcy);
  ctx.rotate(TILT);
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#f1e9d6';
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 5);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  if (paperPattern) {
    ctx.fillStyle = paperPattern;
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
  }
  ctx.strokeStyle = 'rgba(140,122,90,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 5);
  ctx.stroke();

  // masking tape at the four corners
  const corners = [
    [-1, -1, 0.6],
    [1, -1, -0.6],
    [-1, 1, -0.6],
    [1, 1, 0.6],
  ];
  for (const [sx, sy, a] of corners) {
    ctx.save();
    ctx.translate(sx * (pw / 2 - 52), sy * (ph / 2 - 34));
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(224,206,160,0.58)';
    ctx.fillRect(-48, -14, 96, 28);
    ctx.strokeStyle = 'rgba(120,100,60,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-48, -14, 96, 28);
    ctx.fillStyle = 'rgba(255,255,250,0.25)';
    ctx.fillRect(-44, -11, 88, 4);
    ctx.restore();
  }

  const mainFont = `600 ${mainPx}px "Lora", Georgia, serif`;
  drawCharcoalLine([...MAIN_TEXT], mainLetters, mainByL, mainFont);
  const subFont = `500 ${subPx}px "Lora", Georgia, serif`;
  drawCharcoalLine([...SUB_TEXT], subBox.widths.map((w, i) => ({ x: subBox.x + subWidthsAcc(subBox, i), w })), subByL, subFont);
  ctx.restore();

  // the rub's soft contact shadow on the sheet
  if (bloom > 0.01) {
    const a = 0.06 + (pressed.down ? 0.1 : 0);
    ctx.save();
    ctx.translate(heelX, heelY);
    ctx.scale(1, 0.6);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 95);
    g.addColorStop(0, `rgba(42,37,30,${a})`);
    g.addColorStop(1, 'rgba(42,37,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // charcoal dust
  for (const d of dust) {
    ctx.fillStyle = `rgba(45,40,34,${clamp(d.life, 0, 1) * 0.7})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // the stick, resting or pressed, leaning the way it travels
  ctx.save();
  ctx.translate(heelX, heelY - (pressed.down ? 3 : 0));
  ctx.rotate(0.46);
  ctx.fillStyle = '#1d1d21';
  ctx.beginPath();
  ctx.roundRect(-14, -6, 28, 13, 4);
  ctx.fill();
  const bg = ctx.createLinearGradient(-7, 0, 7, 0);
  bg.addColorStop(0, '#33343a');
  bg.addColorStop(0.4, '#26262b');
  bg.addColorStop(1, '#1a1a1e');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(-6.5, -148, 13, 144, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(130,132,142,0.4)';
  ctx.fillRect(-3.6, -144, 2.6, 136);
  ctx.strokeStyle = 'rgba(60,54,46,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 6, 16, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.76);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function subWidthsAcc(box, i) {
  let x = box.x;
  for (let k = 0; k < i; k++) x += box.widths[k] + box.sp;
  return x;
}

let prev = performance.now();
function frame(now) {
  const dt = clamp((now - prev) / 1000, 0, 0.12);
  prev = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
