/**
 * Cyanotype sun exposure. A sensitised sheet hangs on a washing line under paper letter
 * cutouts; a sun sweeps across and the yellow-green coat darkens in exposure bands; one pass
 * of water develops the Prussian-blue print with cream letters, which dries on the line. The
 * whole print run is a pure function of the studio clock, so it seeks and loops cleanly.
 */

// --- Tunables ---
const COAT_END = 1.4; // seconds the coated sheet waits before the sweep starts
const EXPOSE_END = 2.9; // seconds the sun sweep ends
const WASH_END = 3.35; // seconds the water wash ends
const DRY_END = 7.0; // seconds the dried print holds until the reset
const LOOP = 7.6; // seconds of the full print cycle, ending on a fresh coat
const SUN_R = 22; // px radius of the sun disc
const SHEET_W = 0.44; // sheet width as a share of the viewport width
const SHEET_H = 0.72; // sheet height as a share of the viewport height
const SHEET_CX = 0.6; // sheet centre as a share of the viewport width
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');

const COAT = '#c0c653';
const EXPOSED = [60, 90, 117]; // rgb of the fully exposed tone the bands walk toward
let W = 1;
let H = 1;
let sh = { cx: 0, cy: 0, w: 0, h: 0, rot: -0.021 };
let fontSize = 90;
let tracking = 4;
let wallGrad = null;
let fieldGrad = null;
let fiber = null;
let glow = null;
let lastChip = '';

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function makeFiber(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  const x = c.getContext('2d');
  for (let i = 0; i < 420; i++) {
    x.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(30, 40, 20, 0.05)';
    x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
  }
  x.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  for (let i = 0; i < 80; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + (Math.random() - 0.5) * 26, py + (Math.random() - 0.5) * 8);
    x.stroke();
  }
  return c;
}

function makeGlow() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 8, 128, 128, 128);
  g.addColorStop(0, 'rgba(246, 186, 64, 0.55)');
  g.addColorStop(1, 'rgba(246, 186, 64, 0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sh.w = W * SHEET_W;
  sh.h = Math.min(H * SHEET_H, sh.w * 1.3);
  sh.cx = W * SHEET_CX;
  sh.cy = H * 0.15 + sh.h / 2;
  ctx.font = '900 100px "Mona Sans Var", "Inter Var", sans-serif';
  ctx.letterSpacing = '0px';
  const m = ctx.measureText('SUN').width || 1;
  fontSize = Math.min((100 * (sh.w * 0.76)) / m, sh.h * 0.4);
  tracking = fontSize * 0.045;
  wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, '#ece6d6');
  wallGrad.addColorStop(1, '#d9d2bd');
  fieldGrad = ctx.createRadialGradient(-sh.w * 0.15, -sh.h * 0.2, sh.h * 0.12, 0, 0, sh.w * 0.95);
  fieldGrad.addColorStop(0, '#20508a');
  fieldGrad.addColorStop(1, '#142f55');
  fiber = makeFiber(sh.w, sh.h);
  glow = makeGlow();
}

function sunState(t) {
  let u = 0;
  let a = 1;
  if (t >= COAT_END && t < EXPOSE_END) u = smooth(0, 1, (t - COAT_END) / (EXPOSE_END - COAT_END));
  else if (t >= EXPOSE_END) u = 1;
  if (t >= 3.0) a = 1 - smooth(3.0, 3.55, t);
  return { x: W * (0.12 + 0.8 * u), y: H * (0.185 - Math.sin(u * Math.PI) * 0.06), a };
}

function drawSun(x, y, a) {
  if (a <= 0.01) return;
  ctx.globalAlpha = a * 0.85;
  ctx.drawImage(glow, x - 120, y - 120, 240, 240);
  ctx.globalAlpha = a;
  ctx.fillStyle = '#f2b13e';
  ctx.beginPath();
  ctx.arc(x, y, SUN_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f9d27e';
  ctx.beginPath();
  ctx.arc(x - 4, y - 4, SUN_R * 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawShadow(dx, dy, a) {
  ctx.save();
  ctx.translate(sh.cx + dx, sh.cy + dy);
  ctx.rotate(sh.rot);
  ctx.fillStyle = `rgba(96, 88, 70, ${a})`;
  ctx.beginPath();
  ctx.roundRect(-sh.w / 2 - 4, -sh.h / 2 - 2, sh.w + 8, sh.h + 10, 8);
  ctx.fill();
  ctx.restore();
}

function setWordFont() {
  ctx.font = `900 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
  ctx.letterSpacing = `${tracking}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

function bandLevel(u01, front) {
  const e = clamp01((front - u01) / 0.18);
  const q = e * 5;
  const b = Math.min(4, Math.floor(q));
  const f = q - b;
  return (b + f * f * (3 - 2 * f)) / 5;
}

// One slanted band, as a parallelogram; the first and last bands close against the sheet edge
// with a vertical side so no bare-coat corner triangles are left over.
function stripPath(i, x0, x1, sk) {
  ctx.beginPath();
  if (i === 0) {
    ctx.moveTo(x0, -sh.h / 2);
    ctx.lineTo(x1 + sk, -sh.h / 2);
    ctx.lineTo(x1 - sk, sh.h / 2);
    ctx.lineTo(x0, sh.h / 2);
  } else if (i === 29) {
    ctx.moveTo(x0 + sk, -sh.h / 2);
    ctx.lineTo(sh.w / 2, -sh.h / 2);
    ctx.lineTo(sh.w / 2, sh.h / 2);
    ctx.lineTo(x0 - sk, sh.h / 2);
  } else {
    ctx.moveTo(x0 + sk, -sh.h / 2);
    ctx.lineTo(x1 + sk, -sh.h / 2);
    ctx.lineTo(x1 - sk, sh.h / 2);
    ctx.lineTo(x0 - sk, sh.h / 2);
  }
  ctx.closePath();
}

function render(tms) {
  const t = (((tms / 1000) % LOOP) + LOOP) % LOOP;
  const q = t >= DRY_END ? smooth(DRY_END, LOOP, t) : 0; // fresh-sheet crossfade
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  // washing cord
  ctx.strokeStyle = 'rgba(84, 78, 66, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W * 0.05, H * 0.104);
  ctx.quadraticCurveTo(W * 0.5, H * 0.136, W * 0.95, H * 0.104);
  ctx.stroke();

  drawShadow(10, 16, 0.15);
  drawShadow(26, 34, 0.08);

  const sun = sunState(t);
  drawSun(sun.x, sun.y, sun.a);

  const sway = t > WASH_END && t < DRY_END ? Math.sin(t * 1.6) * 0.004 : 0;
  ctx.save();
  ctx.translate(sh.cx, sh.cy);
  ctx.rotate(sh.rot + sway);
  ctx.beginPath();
  ctx.rect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
  ctx.clip();

  // coated paper with its exposure bands
  const front = (sun.x - (sh.cx - sh.w / 2)) / sh.w;
  ctx.fillStyle = COAT;
  ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
  const sk = sh.h * 0.1;
  for (let i = 0; i < 30; i++) {
    const u0 = i / 30;
    const u1 = (i + 1) / 30 + 0.004;
    const level = bandLevel((u0 + u1) / 2, front);
    if (level <= 0.004) continue;
    const x0 = -sh.w / 2 + u0 * sh.w;
    const x1 = -sh.w / 2 + u1 * sh.w;
    ctx.fillStyle = `rgba(${EXPOSED[0]}, ${EXPOSED[1]}, ${EXPOSED[2]}, ${(level * 0.94).toFixed(3)})`;
    stripPath(i, x0, x1, sk);
    ctx.fill();
  }

  // paper letter cutouts, lifting away as the wash arrives
  setWordFont();
  const lift = q > 0 ? 0 : smooth(WASH_END - 0.55, WASH_END, t);
  if (lift < 0.999) {
    ctx.globalAlpha = 1 - lift;
    const dy = -20 * lift;
    ctx.fillStyle = 'rgba(46, 40, 26, 0.22)';
    ctx.fillText('SUN', 3, sh.h * 0.02 + dy + 4);
    ctx.fillStyle = '#f2ecda';
    ctx.fillText('SUN', 0, sh.h * 0.02 + dy);
    ctx.globalAlpha = 1;
  }

  // the wash: a wet front sweeps the chemistry to Prussian blue, strip by strip
  if (t >= EXPOSE_END) {
    const washU = (t - EXPOSE_END) / (WASH_END - EXPOSE_END);
    const washFront = washU * 1.45 - 0.12;
    for (let i = 0; i < 30; i++) {
      const u0 = i / 30;
      if (u0 + 1 / 60 >= washFront) continue;
      const x0 = -sh.w / 2 + u0 * sh.w;
      const x1 = x0 + sh.w / 30 + sh.w * 0.004;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = fieldGrad;
      stripPath(i, x0, x1, sk);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    setWordFont();
    ctx.save();
    ctx.beginPath();
    ctx.rect(-sh.w / 2, -sh.h / 2, clamp01(washFront) * sh.w, sh.h);
    ctx.clip();
    ctx.fillStyle = '#f4f0e3';
    ctx.fillText('SUN', 0, sh.h * 0.02);
    ctx.restore();
    if (washFront > 0.01 && washFront < 1.02) {
      const xf = -sh.w / 2 + washFront * sh.w;
      ctx.strokeStyle = 'rgba(235, 246, 255, 0.16)';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(xf + sk, -sh.h / 2);
      ctx.lineTo(xf - sk, sh.h / 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 248, 255, 0.8)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(xf + sk, -sh.h / 2);
      ctx.lineTo(xf - sk, sh.h / 2);
      ctx.stroke();
    }
    // wet sheen drying off
    const sheen = 1 - smooth(3.65, 4.9, t);
    if (sheen > 0.01) {
      ctx.globalAlpha = 0.09 * sheen;
      ctx.fillStyle = '#ffffff';
      [0.26, 0.6].forEach((k) => {
        const x0 = -sh.w / 2 + k * sh.w;
        ctx.beginPath();
        ctx.moveTo(x0, -sh.h / 2);
        ctx.lineTo(x0 + sh.w * 0.15, -sh.h / 2);
        ctx.lineTo(x0 + sh.w * 0.15 - sk, sh.h / 2);
        ctx.lineTo(x0 - sk, sh.h / 2);
        ctx.closePath();
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
  }

  // drips under the drying print
  const dp = t - WASH_END;
  if (dp > 0 && dp < 2.6 && q === 0) {
    [-sh.w * 0.26, sh.w * 0.04, sh.w * 0.3].forEach((x, i) => {
      const grow = smooth(0, 0.9, dp - i * 0.14);
      const len = (26 + i * 9) * grow;
      const fade = 1 - smooth(1.7, 2.5, dp - i * 0.14);
      if (len <= 0.5 || fade <= 0.01) return;
      ctx.globalAlpha = 0.85 * fade;
      ctx.strokeStyle = '#1a3a63';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x, sh.h / 2 - 2);
      ctx.lineTo(x, sh.h / 2 + len);
      ctx.stroke();
      ctx.fillStyle = '#dfe9f4';
      ctx.beginPath();
      ctx.arc(x, sh.h / 2 + len + 2.4, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  ctx.globalAlpha = 0.55;
  ctx.drawImage(fiber, -sh.w / 2, -sh.h / 2);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(20, 30, 40, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);

  // a fresh coated sheet crossfades in at the end of the cycle
  if (q > 0) {
    ctx.save();
    ctx.globalAlpha = q;
    ctx.translate(0, (1 - q) * 26);
    ctx.fillStyle = COAT;
    ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
    setWordFont();
    ctx.fillStyle = 'rgba(46, 40, 26, 0.22)';
    ctx.fillText('SUN', 3, sh.h * 0.02 + 4);
    ctx.fillStyle = '#f2ecda';
    ctx.fillText('SUN', 0, sh.h * 0.02);
    ctx.globalAlpha = q * 0.55;
    ctx.drawImage(fiber, -sh.w / 2, -sh.h / 2);
    ctx.globalAlpha = q;
    ctx.strokeStyle = 'rgba(20, 30, 40, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
    ctx.restore();
  }
  ctx.restore();

  // wooden clips gripping the sheet to the cord
  [
    [-1, -0.05],
    [1, 0.05],
  ].forEach(([s, r]) => {
    const x = sh.cx + s * sh.w * 0.335;
    const y = H * 0.108;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.fillStyle = '#a8845c';
    ctx.beginPath();
    ctx.roundRect(-11, 0, 22, H * 0.052, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 64, 38, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath();
    ctx.arc(0, 5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  if (q > 0) {
    const s0 = sunState(0);
    drawSun(s0.x, s0.y, q * 0.9);
  }

  const label = t < COAT_END ? '01 · coat' : t < EXPOSE_END ? '02 · exposure' : '03 · rinse & dry';
  if (label !== lastChip) {
    lastChip = label;
    chip.textContent = label;
  }
}

const boot = async () => {
  try {
    await document.fonts.load('900 100px "Mona Sans Var"');
  } catch (e) {
    /* fall back to the generic sans */
  }
  window.addEventListener('resize', layout);
  layout();
  render(0);
  let t0 = null;
  const frame = (now) => {
    if (t0 === null) t0 = now;
    render(now - t0);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
boot();
