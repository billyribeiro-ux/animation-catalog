import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scrub = 0.65;
const PEAK_TEMP_C = 820;
const EMBER_COUNT = 54;

const canvas = document.getElementById('kiln-canvas');
const ctx = canvas.getContext('2d');

const tempVal = document.getElementById('temp-val');
const tempFill = document.getElementById('temp-fill');
const statePill = document.getElementById('state-pill');
const bondVal = document.getElementById('bond-val');
const sheenVal = document.getElementById('sheen-val');
const footLabel = document.getElementById('foot-label');
const stepEls = Array.from(document.querySelectorAll('.step'));

let W = 0;
let H = 0;
let dpr = 1;
let decalImg = null;
let noiseImg = null;
let noisePat = null;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Prebaked ember glow sprite (no createRadialGradient inside particle loops)
const emberSprite = (() => {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255, 244, 198, 1)');
  gr.addColorStop(0.28, 'rgba(255, 134, 38, 0.85)');
  gr.addColorStop(0.65, 'rgba(255, 72, 16, 0.28)');
  gr.addColorStop(1, 'rgba(255, 50, 10, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  return c;
})();

// Prebaked water droplet glint sprite for wet decal state
const dropSprite = (() => {
  const s = 26;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(s * 0.42, s * 0.38, 1, s / 2, s / 2, s * 0.45);
  gr.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  gr.addColorStop(0.35, 'rgba(182, 222, 255, 0.58)');
  gr.addColorStop(0.75, 'rgba(78, 132, 212, 0.22)');
  gr.addColorStop(1, 'rgba(20, 48, 104, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  return c;
})();

const embers = (() => {
  const rand = mulberry32(41729);
  return Array.from({ length: EMBER_COUNT }, () => ({
    angle: rand() * Math.PI * 2,
    radius: 0.72 + rand() * 0.78,
    yOff: rand(),
    speed: 0.28 + rand() * 0.65,
    sway: 10 + rand() * 26,
    phase: rand() * Math.PI * 2,
    size: 7 + rand() * 19,
    alpha: 0.42 + rand() * 0.56,
  }));
})();

const droplets = (() => {
  const rand = mulberry32(99103);
  return Array.from({ length: 24 }, () => ({
    ang: rand() * Math.PI * 2,
    rad: 0.34 + rand() * 0.56,
    sz: 5 + rand() * 13,
    alpha: 0.5 + rand() * 0.48,
  }));
})();

function drawKilnAndBackdrop(p, fireHeat, velvetAmt, cx, cy, r) {
  // Base background shifts:
  // p=0: cool slate-cobalt worktable
  // p=0.5: blazing kiln-orange inner chamber fading to cobalt outer rim
  // p=1: deep midnight cobalt velvet with lush pleated folds
  const bg = ctx.createRadialGradient(cx, cy, r * 0.18, cx, cy, Math.max(W, H) * 0.86);
  if (fireHeat > 0.01) {
    bg.addColorStop(0, mixHex('#182442', '#ff8c2c', fireHeat));
    bg.addColorStop(0.32, mixHex('#111b36', '#c84214', fireHeat * 0.94));
    bg.addColorStop(0.66, mixHex('#0d162c', '#2e2246', fireHeat * 0.85));
    bg.addColorStop(1, mixHex('#080d1b', '#0d1a40', 0.82));
  } else {
    bg.addColorStop(0, mixHex('#1b2a4d', '#1d2d66', velvetAmt));
    bg.addColorStop(0.55, mixHex('#101933', '#0e173a', velvetAmt));
    bg.addColorStop(1, mixHex('#090e1e', '#070b1f', velvetAmt));
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle kiln-orange -> cobalt horizon wash at p=0..1 so color story stays unified
  const wash = ctx.createLinearGradient(0, H, W, 0);
  wash.addColorStop(0, `rgba(255, 107, 33, ${0.06 + fireHeat * 0.28})`);
  wash.addColorStop(0.5, 'rgba(30, 56, 130, 0.04)');
  wash.addColorStop(1, `rgba(54, 108, 240, ${0.14 + velvetAmt * 0.16 - fireHeat * 0.05})`);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  // State 0: architectural ceramic studio workbench grid ticks
  const benchAlpha = 1 - smoothstep(0.08, 0.34, p);
  if (benchAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = benchAlpha * 0.24;
    ctx.strokeStyle = 'rgba(155, 188, 255, 0.38)';
    ctx.lineWidth = 1;
    const step = 48;
    const startX = W > 820 ? 330 : 0;
    for (let x = startX; x < W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += step) {
      ctx.beginPath();
      ctx.moveTo(startX, y + 0.5);
      ctx.lineTo(W, y + 0.5);
      ctx.stroke();
    }
    // Soft water basin ring halo beneath the plate
    ctx.globalAlpha = benchAlpha * 0.45;
    ctx.strokeStyle = 'rgba(164, 210, 255, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // State 1 (Mid): Circular kiln muffle walls & glowing Kanthal heating coils
  if (fireHeat > 0.03) {
    ctx.save();
    ctx.globalAlpha = fireHeat;

    // Dark refractory brick arch rings framing the glowing core
    for (let i = 0; i < 4; i++) {
      const rr = r * (1.28 + i * 0.19);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(42, 16, 12, 0.45)' : 'rgba(255, 128, 36, 0.28)';
      ctx.lineWidth = i === 0 ? 18 : 10;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Incandescent electric heating coil spiral arcs on left & right of kiln chamber
    const coilR = r * 1.24;
    const drawCoil = (a0, a1) => {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 108, 22, ${0.42 * fireHeat})`;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, coilR, a0, a1);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 224, 148, ${0.95 * fireHeat})`;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      const segs = 28;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const a = lerp(a0, a1, u);
        const wob = Math.sin(u * Math.PI * 10) * 6.5;
        const px = cx + Math.cos(a) * (coilR + wob);
        const py = cy + Math.sin(a) * (coilR + wob);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    };
    drawCoil(-Math.PI * 0.42, Math.PI * 0.42);
    drawCoil(Math.PI * 0.58, Math.PI * 1.42);

    // Kiln stilt tripod posts under the plate shelf
    ctx.strokeStyle = 'rgba(72, 22, 10, 0.6)';
    ctx.lineWidth = 6;
    for (let k = 0; k < 3; k++) {
      const a = Math.PI * 0.5 + (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
      ctx.lineTo(cx + Math.cos(a) * r * 1.18, cy + Math.sin(a) * r * 1.18);
      ctx.stroke();
    }

    // Subtle rising heat shimmer waves behind plate
    ctx.strokeStyle = `rgba(255, 214, 142, ${0.22 * fireHeat})`;
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      const wx = cx + i * r * 0.34;
      ctx.beginPath();
      for (let y = 0; y <= H; y += 22) {
        const wave = Math.sin(y * 0.025 + i * 1.3 + p * 18) * 10;
        if (y === 0) ctx.moveTo(wx + wave, y);
        else ctx.lineTo(wx + wave, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // State 2 (End): Lush draped midnight-cobalt velvet folds framing the vitrified plate
  if (velvetAmt > 0.02) {
    ctx.save();
    ctx.globalAlpha = velvetAmt;
    const foldCount = 7;
    for (let i = 0; i < foldCount; i++) {
      const u = i / (foldCount - 1);
      const yBase = lerp(H * 0.06, H * 0.98, u);
      const foldGrad = ctx.createLinearGradient(0, yBase - 85, 0, yBase + 95);
      foldGrad.addColorStop(0, 'rgba(6, 9, 28, 0.72)');
      foldGrad.addColorStop(0.42, 'rgba(40, 62, 142, 0.42)');
      foldGrad.addColorStop(0.62, 'rgba(72, 98, 198, 0.24)');
      foldGrad.addColorStop(1, 'rgba(5, 7, 22, 0.76)');
      ctx.fillStyle = foldGrad;
      ctx.beginPath();
      ctx.moveTo(0, yBase - 90);
      ctx.bezierCurveTo(
        W * 0.32,
        yBase - 42 + Math.sin(i * 1.7) * 34,
        W * 0.68,
        yBase - 125 + Math.cos(i * 1.3) * 38,
        W,
        yBase - 68
      );
      ctx.lineTo(W, yBase + 100);
      ctx.bezierCurveTo(
        W * 0.7,
        yBase + 62 + Math.cos(i * 1.3) * 30,
        W * 0.35,
        yBase + 128 + Math.sin(i * 1.7) * 32,
        0,
        yBase + 85
      );
      ctx.closePath();
      ctx.fill();
    }

    // Fine velvet pile grain
    if (noisePat) {
      ctx.save();
      ctx.globalAlpha = velvetAmt * 0.14;
      ctx.fillStyle = noisePat;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Overhead museum spotlight pool focusing on the plate
    const spot = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.25, r * 0.15, cx, cy, r * 1.9);
    spot.addColorStop(0, 'rgba(195, 214, 255, 0.24)');
    spot.addColorStop(0.48, 'rgba(74, 108, 220, 0.10)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, W, H);

    // Subtle warm kiln memory rim highlight kissing the bottom-left velvet edge
    const emberKiss = ctx.createRadialGradient(cx - r * 0.72, cy + r * 0.68, 10, cx - r * 0.72, cy + r * 0.68, r * 1.15);
    emberKiss.addColorStop(0, 'rgba(255, 114, 42, 0.16)');
    emberKiss.addColorStop(1, 'rgba(255, 114, 42, 0)');
    ctx.fillStyle = emberKiss;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function mixHex(a, b, t) {
  const c = clamp(t, 0, 1);
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, c));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, c));
  const bl = Math.round(lerp(pa & 255, pb & 255, c));
  return `rgb(${r},${g},${bl})`;
}

function drawBackingPaper(cx, cy, r, slideT, fadeAlpha) {
  if (fadeAlpha <= 0.01) return;
    // Backing paper slides off up-left as decal transfers onto the plate
  const paperX = cx - r * lerp(0.56, 1.56, slideT);
  const paperY = cy - r * lerp(0.28, 0.98, slideT);
  const paperW = r * 1.18;
  const paperH = r * 1.18;
  const rot = lerp(-0.2, -0.46, slideT);

  ctx.save();
  ctx.globalAlpha = fadeAlpha;
  ctx.translate(paperX, paperY);
  ctx.rotate(rot);

  // Soft lifted shadow on porcelain/workbench
  ctx.save();
  ctx.shadowColor = 'rgba(4, 10, 26, 0.48)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 16;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#ddd4c1';
  ctx.beginPath();
  ctx.roundRect(-paperW * 0.5, -paperH * 0.5, paperW, paperH, 6);
  ctx.fill();
  ctx.restore();

  // Carrier paper surface with subtle watermark lines
  const pGrad = ctx.createLinearGradient(-paperW * 0.5, -paperH * 0.5, paperW * 0.5, paperH * 0.5);
  pGrad.addColorStop(0, '#eee6d4');
  pGrad.addColorStop(0.55, '#dcd2bd');
  pGrad.addColorStop(1, '#c3b69d');
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.roundRect(-paperW * 0.5, -paperH * 0.5, paperW, paperH, 6);
  ctx.fill();

  // Blue watermark backing grid lines characteristic of ceramic waterslide tissue
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-paperW * 0.5, -paperH * 0.5, paperW, paperH, 6);
  ctx.clip();
  ctx.strokeStyle = 'rgba(66, 108, 188, 0.22)';
  ctx.lineWidth = 1;
  for (let i = -paperW * 0.6; i < paperW * 0.6; i += 22) {
    ctx.beginPath();
    ctx.moveTo(i, -paperH * 0.6);
    ctx.lineTo(i + 24, paperH * 0.6);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(66, 98, 168, 0.34)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.fillText('WATERSLIDE CARRIER · 820°C', -paperW * 0.42, -paperH * 0.38);
  ctx.restore();

  // Curled right peel lip catching bright light
  ctx.beginPath();
  ctx.moveTo(paperW * 0.38, -paperH * 0.5);
  ctx.quadraticCurveTo(paperW * 0.54, 0, paperW * 0.4, paperH * 0.5);
  ctx.lineTo(paperW * 0.5, paperH * 0.5);
  ctx.quadraticCurveTo(paperW * 0.6, 0, paperW * 0.5, -paperH * 0.5);
  ctx.closePath();
  const curlGrad = ctx.createLinearGradient(paperW * 0.38, 0, paperW * 0.56, 0);
  curlGrad.addColorStop(0, 'rgba(130, 118, 98, 0.35)');
  curlGrad.addColorStop(0.55, '#f8f2e4');
  curlGrad.addColorStop(1, '#cfc2a8');
  ctx.fillStyle = curlGrad;
  ctx.fill();

  ctx.restore();
}

function drawPlate(p, cx, cy, r, slideT, fireHeat, vitrified) {
  // Subtle perspective scale breathing: slightly lifted in kiln, settled low on velvet
  const scale = lerp(1.0, 0.96, fireHeat) * lerp(1.0, 1.03, vitrified);
  const pr = r * scale;

  ctx.save();
  // Grounded shadow beneath porcelain plate
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${0.42 + vitrified * 0.24 - fireHeat * 0.14})`;
  ctx.beginPath();
  ctx.arc(cx + 8, cy + 20 + vitrified * 6, pr * 1.01, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Kiln incandescent aura halo wrapping plate edge during firing
  if (fireHeat > 0.03) {
    const halo = ctx.createRadialGradient(cx, cy, pr * 0.72, cx, cy, pr * 1.38);
    halo.addColorStop(0, `rgba(255, 222, 128, ${0.65 * fireHeat})`);
    halo.addColorStop(0.45, `rgba(255, 110, 24, ${0.52 * fireHeat})`);
    halo.addColorStop(1, 'rgba(255, 80, 10, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, pr * 1.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer porcelain body rim
  const bodyGrad = ctx.createRadialGradient(cx - pr * 0.28, cy - pr * 0.3, pr * 0.08, cx, cy, pr);
  bodyGrad.addColorStop(0, mixHex('#fbf8f1', '#ffe9c4', fireHeat * 0.65));
  bodyGrad.addColorStop(0.76, mixHex('#e9e2d4', '#f7b46a', fireHeat * 0.55));
  bodyGrad.addColorStop(0.92, mixHex('#c8c1b4', '#dc6a26', fireHeat * 0.6));
  bodyGrad.addColorStop(1, mixHex('#9a968e', '#7e2a10', fireHeat * 0.55));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, pr, 0, Math.PI * 2);
  ctx.fill();

  // Cobalt painted glaze pinstripe around the rim (crisp porcelain heritage!)
  ctx.strokeStyle = mixHex('#2952c8', '#5c8dff', vitrified * 0.5);
  ctx.globalAlpha = lerp(0.85, 0.55, fireHeat);
  ctx.lineWidth = Math.max(3, pr * 0.022);
  ctx.beginPath();
  ctx.arc(cx, cy, pr * 0.945, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Inner recessed well shadow ring
  const wellR = pr * 0.78;
  const wellShadow = ctx.createRadialGradient(cx, cy, wellR * 0.84, cx, cy, wellR * 1.07);
  wellShadow.addColorStop(0, 'rgba(0,0,0,0)');
  wellShadow.addColorStop(0.68, `rgba(18, 28, 58, ${0.14 + vitrified * 0.08})`);
  wellShadow.addColorStop(1, 'rgba(255, 255, 255, 0.42)');
  ctx.fillStyle = wellShadow;
  ctx.beginPath();
  ctx.arc(cx, cy, wellR * 1.07, 0, Math.PI * 2);
  ctx.fill();

  // Cream glazed inner well base
  ctx.fillStyle = mixHex('#f3ede2', '#ffdc9e', fireHeat * 0.55);
  ctx.beginPath();
  ctx.arc(cx, cy, wellR, 0, Math.PI * 2);
  ctx.fill();

  // Decal art sliding diagonally from upper-left onto the glazed well center
  const decalR = wellR * 0.94;
  const dx = cx - pr * lerp(0.28, 0, slideT);
  const dy = cy - pr * lerp(0.18, 0, slideT);
  const decalRot = lerp(-0.16, 0, slideT);

  // Soft lifted shadow under the wet decal edge before it bonds
  const wetLift = 1 - smoothstep(0.12, 0.42, p);
  if (wetLift > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, pr * 0.97, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = `rgba(10, 20, 48, ${0.28 * wetLift})`;
    ctx.beginPath();
    ctx.arc(dx + 12 * wetLift, dy + 16 * wetLift, decalR * 1.01, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw photographic decal artwork clipped into circular transfer disk
  ctx.save();
  ctx.beginPath();
  // Before vitrified, decal overhangs slightly inside outer plate rim as it slides on
  ctx.arc(dx, dy, decalR, 0, Math.PI * 2);
  ctx.clip();

  ctx.save();
  ctx.translate(dx, dy);
  ctx.rotate(decalRot);
  // Slight milky translucency when wet; full rich kiln-deepened saturation when vitrified
  ctx.globalAlpha = lerp(0.84, 1.0, smoothstep(0.05, 0.72, p));
  if (decalImg) {
    const iw = decalImg.width;
    const ih = decalImg.height;
    const side = Math.min(iw, ih);
    const sx = (iw - side) * 0.5;
    const sy = (ih - side) * 0.5;
    ctx.drawImage(decalImg, sx, sy, side, side, -decalR, -decalR, decalR * 2, decalR * 2);
  }
  ctx.restore();

  // Milky carrier film haze fading away as water evaporates & kiln burns off flux
  if (wetLift > 0.01) {
    ctx.fillStyle = `rgba(225, 236, 250, ${0.2 * wetLift})`;
    ctx.fillRect(dx - decalR, dy - decalR, decalR * 2, decalR * 2);
    // Thin wet ripple sheen crossing the sliding film
    const ripple = ctx.createLinearGradient(dx - decalR, dy - decalR * 0.4, dx + decalR, dy + decalR * 0.6);
    ripple.addColorStop(0.28, 'rgba(255,255,255,0)');
    ripple.addColorStop(0.42, `rgba(218, 238, 255, ${0.36 * wetLift})`);
    ripple.addColorStop(0.48, 'rgba(255,255,255,0)');
    ctx.fillStyle = ripple;
    ctx.fillRect(dx - decalR, dy - decalR, decalR * 2, decalR * 2);
  }

  // Incandescent glaze melt glow inside the plate during firing
  if (fireHeat > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const heatGrad = ctx.createRadialGradient(dx, dy, decalR * 0.12, dx, dy, decalR * 1.05);
    heatGrad.addColorStop(0, `rgba(255, 214, 118, ${0.32 * fireHeat})`);
    heatGrad.addColorStop(0.62, `rgba(255, 112, 24, ${0.52 * fireHeat})`);
    heatGrad.addColorStop(1, `rgba(255, 68, 12, ${0.72 * fireHeat})`);
    ctx.fillStyle = heatGrad;
    ctx.fillRect(dx - decalR, dy - decalR, decalR * 2, decalR * 2);
    ctx.restore();
  }

  // Glassy depth clearcoat tint when vitrified
  if (vitrified > 0.02) {
    const clearcoat = ctx.createRadialGradient(cx - pr * 0.3, cy - pr * 0.3, pr * 0.1, cx, cy, decalR * 1.05);
    clearcoat.addColorStop(0, `rgba(255, 255, 255, ${0.1 * vitrified})`);
    clearcoat.addColorStop(0.68, 'rgba(20, 40, 108, 0)');
    clearcoat.addColorStop(1, `rgba(12, 28, 92, ${0.28 * vitrified})`);
    ctx.fillStyle = clearcoat;
    ctx.fillRect(dx - decalR, dy - decalR, decalR * 2, decalR * 2);
  }

  // Wet decal outer edge rim highlight so sliding disk reads unmistakably at p=0
  if (wetLift > 0.02) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 * wetLift})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dx, dy, decalR - 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Sharp glass-like specular window reflections sweeping across convex vitrified glaze
  const glassAmt = lerp(0.22, 1.0, smoothstep(0.45, 0.98, p));
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, pr * 0.975, 0, Math.PI * 2);
  ctx.clip();

  // Sweeping diagonal softbox glare band
  const shift = lerp(-pr * 0.35, pr * 0.12, p);
  const gloss = ctx.createLinearGradient(cx - pr + shift, cy - pr * 0.7, cx + pr * 0.5 + shift, cy + pr * 0.8);
  gloss.addColorStop(0, 'rgba(255,255,255,0)');
  gloss.addColorStop(0.22, `rgba(255,255,255,${0.08 * glassAmt})`);
  gloss.addColorStop(0.3, `rgba(255,255,255,${0.48 * glassAmt})`);
  gloss.addColorStop(0.36, `rgba(255,255,255,${0.06 * glassAmt})`);
  gloss.addColorStop(0.44, 'rgba(255,255,255,0)');
  gloss.addColorStop(0.76, 'rgba(255,255,255,0)');
  gloss.addColorStop(0.8, `rgba(182,214,255,${0.26 * glassAmt})`);
  gloss.addColorStop(0.84, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(cx - pr, cy - pr, pr * 2, pr * 2);

  // Curved porcelain rim catchlight arc (brightest when vitrified!)
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.28 + vitrified * 0.62})`;
  ctx.lineWidth = 3.5 + vitrified * 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, pr * 0.89, -Math.PI * 0.86, -Math.PI * 0.44);
  ctx.stroke();

  ctx.strokeStyle = `rgba(155, 198, 255, ${0.12 + vitrified * 0.42})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, pr * 0.89, Math.PI * 0.14, Math.PI * 0.44);
  ctx.stroke();
  ctx.restore();

  // Water droplets glistening across plate edge in wet decal state
  if (wetLift > 0.04) {
    ctx.save();
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      const dpx = cx + Math.cos(d.ang) * pr * d.rad;
      const dpy = cy + Math.sin(d.ang) * pr * d.rad;
      ctx.globalAlpha = d.alpha * wetLift;
      ctx.drawImage(dropSprite, dpx - d.sz * 0.5, dpy - d.sz * 0.5, d.sz, d.sz);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawEmbers(p, fireHeat, cx, cy, r) {
  if (fireHeat <= 0.03) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < embers.length; i++) {
    const e = embers[i];
    const progress = (e.yOff + p * e.speed * 2.2) % 1;
    const ex = cx + Math.cos(e.angle) * r * e.radius + Math.sin(progress * 6 + e.phase) * e.sway;
    const ey = cy + r * 0.85 - progress * r * 2.4;
    const fade = Math.sin(progress * Math.PI);
    ctx.globalAlpha = e.alpha * fireHeat * fade;
    ctx.drawImage(emberSprite, ex - e.size * 0.5, ey - e.size * 0.5, e.size, e.size);
  }
  ctx.restore();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

function render(p) {
  p = clamp(p, 0, 1);

  const slideT = smoothstep(0.0, 0.34, p);
  const paperFade = 1 - smoothstep(0.18, 0.38, p);
  const fireHeat = Math.pow(clamp(1 - Math.abs(p - 0.5) / 0.34, 0, 1), 1.35);
  const vitrified = smoothstep(0.68, 0.98, p);

  // Readouts
  let tempC;
  if (p < 0.5) {
    tempC = Math.round(lerp(22, PEAK_TEMP_C, smoothstep(0.12, 0.5, p)));
  } else {
    tempC = Math.round(lerp(PEAK_TEMP_C, 24, smoothstep(0.5, 0.96, p)));
  }
  const bond = Math.round(lerp(8, 100, smoothstep(0.04, 0.78, p)));
  const sheen = Math.round(lerp(18, 98, smoothstep(0.06, 0.98, p)));

  tempVal.textContent = `${tempC}°C`;
  tempFill.style.width = `${Math.max(4, Math.round((tempC / PEAK_TEMP_C) * 100))}%`;
  bondVal.textContent = `${String(bond).padStart(2, '0')}%`;
  sheenVal.textContent = `${sheen}%`;

  const stepIdx = p < 0.28 ? 0 : p < 0.72 ? 1 : 2;
  stepEls.forEach((el, i) => el.classList.toggle('active', i === stepIdx));

  statePill.classList.toggle('firing', stepIdx === 1);
  statePill.classList.toggle('vitrified', stepIdx === 2);
  if (stepIdx === 0) {
    statePill.textContent = 'Wet Decal';
    footLabel.textContent = 'Carrier tissue · Cool water film';
  } else if (stepIdx === 1) {
    statePill.textContent = 'Kiln Firing';
    footLabel.textContent = 'Silica flux · Incandescent glow';
  } else {
    statePill.textContent = 'Vitrified';
    footLabel.textContent = 'Clearcoat sealed · Cobalt velvet';
  }

  // Safe visual stage positioned right of editorial rail
  const railW = W > 820 ? 344 : 0;
  const availW = W - railW;
  const cx = railW + availW * 0.52;
  const cy = H * (W > 820 ? 0.5 : 0.56);
  const r = Math.min(availW * 0.33, H * 0.355, 254);

  drawKilnAndBackdrop(p, fireHeat, vitrified, cx, cy, r);
  // Backing paper lifts behind/beside plate during wet slide
  drawBackingPaper(cx, cy, r, slideT, paperFade);
  drawPlate(p, cx, cy, r, slideT, fireHeat, vitrified);
  drawEmbers(p, fireHeat, cx, cy, r);

  // Subtle kiln badge indicator above plate during firing so frame 1 reads instantly
  if (p < 0.22 || fireHeat > 0.2 || vitrified > 0.6) {
    const label = stepIdx === 0 ? 'DECAL SLIDE · 22°C' : stepIdx === 1 ? 'MUFFLE KILN · 820°C' : 'GLOSS SEAL · VELVET';
    ctx.save();
    ctx.font = '600 10.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = fireHeat > 0.2 ? 'rgba(255, 224, 178, 0.85)' : 'rgba(210, 224, 255, 0.68)';
    ctx.fillText(label, cx, cy + r + 34);
    ctx.restore();
  }
}

const proxy = { p: 0 };

function handleLoad() {
  if (noiseImg && noiseImg.complete) {
    noisePat = ctx.createPattern(noiseImg, 'repeat');
  }
  render(proxy.p);
}

decalImg = new Image();
decalImg.onload = handleLoad;
decalImg.src = '/assets/abstract-02.jpg';

noiseImg = new Image();
noiseImg.onload = handleLoad;
noiseImg.src = '/assets/noise.png';

resize();
window.addEventListener('resize', resize);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
  render(0);
}
