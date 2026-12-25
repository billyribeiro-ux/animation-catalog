import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const WATERMARK_STRENGTH = 0.96;
const SHEET_W = 888;
const SHEET_H = 600;
const LAID_SPACING = 6;
const CHAIN_SPACING = 44;

const backdrop = document.getElementById('backdrop');
const bctx = backdrop.getContext('2d');
const sheetCanvas = document.getElementById('sheet-canvas');
const sctx = sheetCanvas.getContext('2d');
sheetCanvas.width = SHEET_W;
sheetCanvas.height = SHEET_H;

const sheetWrap = document.getElementById('sheet-wrap');
const sheetShadow = document.getElementById('sheet-shadow');
const sheetAura = document.getElementById('sheet-aura');
const paperweight = document.getElementById('paperweight');
const folioClip = document.getElementById('folio-clip');
const phaseLabel = document.getElementById('phase-label');
const metricTrans = document.getElementById('metric-trans');
const metricAngle = document.getElementById('metric-angle');
const railFill = document.getElementById('rail-fill');

const proxy = { p: 0 };
let vw = 1280;
let vh = 720;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

function seeded(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Build offscreen static layers once for crisp, fast compositing
const maskCanvas = document.createElement('canvas');
maskCanvas.width = SHEET_W;
maskCanvas.height = SHEET_H;
const mctx = maskCanvas.getContext('2d');

const frontCanvas = document.createElement('canvas');
frontCanvas.width = SHEET_W;
frontCanvas.height = SHEET_H;
const fctx = frontCanvas.getContext('2d');

const backlitCanvas = document.createElement('canvas');
backlitCanvas.width = SHEET_W;
backlitCanvas.height = SHEET_H;
const lctx = backlitCanvas.getContext('2d');

function traceDecklePath(ctx, w, h, pad) {
  const seg = 18;
  ctx.beginPath();
  // Top edge
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const x = pad + t * (w - pad * 2);
    const y = pad + (seeded(i * 3.1) - 0.5) * 7.5 + Math.sin(t * 21) * 1.4;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  // Right edge
  const rseg = 12;
  for (let i = 1; i <= rseg; i++) {
    const t = i / rseg;
    const x = w - pad + (seeded(40 + i * 2.7) - 0.5) * 7.5 + Math.cos(t * 17) * 1.3;
    const y = pad + t * (h - pad * 2);
    ctx.lineTo(x, y);
  }
  // Bottom edge
  for (let i = seg - 1; i >= 0; i--) {
    const t = i / seg;
    const x = pad + t * (w - pad * 2);
    const y = h - pad + (seeded(90 + i * 3.3) - 0.5) * 8 + Math.sin(t * 19 + 1) * 1.5;
    ctx.lineTo(x, y);
  }
  // Left edge
  for (let i = rseg - 1; i >= 0; i--) {
    const t = i / rseg;
    const x = pad + (seeded(140 + i * 2.9) - 0.5) * 7.5 + Math.sin(t * 15) * 1.3;
    const y = pad + t * (h - pad * 2);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function buildPaperFront() {
  fctx.clearRect(0, 0, SHEET_W, SHEET_H);
  fctx.save();
  traceDecklePath(fctx, SHEET_W, SHEET_H, 10);
  fctx.clip();

  // Warm opaque cotton rag surface
  const baseGrad = fctx.createLinearGradient(0, 0, SHEET_W, SHEET_H);
  baseGrad.addColorStop(0, '#eee6d6');
  baseGrad.addColorStop(0.55, '#e5dbc8');
  baseGrad.addColorStop(1, '#d8ccb5');
  fctx.fillStyle = baseGrad;
  fctx.fillRect(0, 0, SHEET_W, SHEET_H);

  // Subtle cotton fibers
  for (let i = 0; i < 3200; i++) {
    const x = seeded(i * 1.7 + 2) * SHEET_W;
    const y = seeded(i * 2.3 + 7) * SHEET_H;
    const len = 4 + seeded(i * 3.9) * 14;
    const ang = seeded(i * 5.1) * Math.PI * 2;
    const dark = seeded(i * 7.7) > 0.45;
    fctx.strokeStyle = dark ? 'rgba(130, 114, 88, 0.085)' : 'rgba(255, 250, 238, 0.22)';
    fctx.lineWidth = 0.7;
    fctx.beginPath();
    fctx.moveTo(x, y);
    fctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    fctx.stroke();
  }

  // Soft laid paper micro-grain
  fctx.strokeStyle = 'rgba(120, 104, 78, 0.04)';
  fctx.lineWidth = 1;
  for (let y = 0; y < SHEET_H; y += LAID_SPACING) {
    fctx.beginPath();
    fctx.moveTo(0, y);
    fctx.lineTo(SHEET_W, y);
    fctx.stroke();
  }

  // Blind-embossed inner plate border (subtle surface press)
  fctx.strokeStyle = 'rgba(116, 101, 78, 0.22)';
  fctx.lineWidth = 1.2;
  fctx.strokeRect(58, 52, SHEET_W - 116, SHEET_H - 104);
  fctx.strokeStyle = 'rgba(255, 252, 245, 0.55)';
  fctx.lineWidth = 1;
  fctx.strokeRect(59.5, 53.5, SHEET_W - 116, SHEET_H - 104);

  // Subtle archival letterpress typography on the opaque sheet
  fctx.fillStyle = 'rgba(72, 62, 48, 0.72)';
  fctx.font = '500 13px "Inter Var", sans-serif';
  fctx.letterSpacing = '3px';
  fctx.fillText('ARCHIVAL PROOF  ·  EDITION IV', 84, 96);

  fctx.strokeStyle = 'rgba(92, 78, 58, 0.26)';
  fctx.lineWidth = 1;
  fctx.beginPath();
  fctx.moveTo(84, 114);
  fctx.lineTo(SHEET_W - 84, 114);
  fctx.stroke();

  fctx.fillStyle = 'rgba(58, 49, 38, 0.82)';
  fctx.font = '500 42px "Lora Var", Georgia, serif';
  fctx.fillText('Sunlit Ridge', 84, 490);

  fctx.fillStyle = 'rgba(96, 84, 66, 0.68)';
  fctx.font = '400 15px "Inter Var", sans-serif';
  fctx.fillText('Dandy-roll watermark embedded in 240 gsm cotton pulp', 84, 520);

  // Faint blind-debossed corner registration mark
  fctx.fillStyle = 'rgba(90, 76, 58, 0.52)';
  fctx.font = '500 12px "Inter Var", sans-serif';
  fctx.textAlign = 'right';
  fctx.fillText('NO. 047 / 120', SHEET_W - 84, 520);
  fctx.textAlign = 'left';

  // Soft warm deckle edge shadow bevel
  fctx.lineWidth = 14;
  fctx.strokeStyle = 'rgba(138, 120, 92, 0.22)';
  traceDecklePath(fctx, SHEET_W, SHEET_H, 10);
  fctx.stroke();

  fctx.restore();
}

function buildBacklitLayer(img) {
  lctx.clearRect(0, 0, SHEET_W, SHEET_H);
  lctx.save();
  traceDecklePath(lctx, SHEET_W, SHEET_H, 10);
  lctx.clip();

  // Radiant incandescent backlight inside translucent cotton pulp
  const glow = lctx.createRadialGradient(
    SHEET_W * 0.52,
    SHEET_H * 0.42,
    30,
    SHEET_W * 0.5,
    SHEET_H * 0.5,
    SHEET_W * 0.66
  );
  glow.addColorStop(0, '#fff7de');
  glow.addColorStop(0.45, '#f6d899');
  glow.addColorStop(0.82, '#d6a45b');
  glow.addColorStop(1, '#a97434');
  lctx.fillStyle = glow;
  lctx.fillRect(0, 0, SHEET_W, SHEET_H);

  // Draw photograph transformed into translucent pulp-density watermark
  const off = document.createElement('canvas');
  const pw = 444;
  const ph = 300;
  off.width = pw;
  off.height = ph;
  const octx = off.getContext('2d');
  // Cover-fit image into watermark area
  const iw = img.naturalWidth || 1600;
  const ih = img.naturalHeight || 1000;
  const scale = Math.max(pw / iw, ph / ih);
  const sw = iw * scale;
  const sh = ih * scale;
  octx.drawImage(img, (pw - sw) * 0.5, (ph - sh) * 0.5, sw, sh);

  const imgData = octx.getImageData(0, 0, pw, ph);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // Enhance contrast so sun glows razor white-gold and ridges become rich warm sepia
    const c = clamp(Math.pow(lum, 0.92) * 1.15 - 0.04, 0, 1);
    d[i] = Math.round(92 + c * 163);     // warm sepia -> incandescent ivory
    d[i + 1] = Math.round(58 + c * 184);
    d[i + 2] = Math.round(28 + c * 158);
    d[i + 3] = Math.round(235);
  }
  octx.putImageData(imgData, 0, 0);

  lctx.save();
  lctx.globalAlpha = 0.9;
  lctx.drawImage(off, 40, 36, SHEET_W - 80, SHEET_H - 72);
  lctx.restore();

  // Prominent backlit laid wire lines (brighter where pulp is thinner)
  lctx.strokeStyle = 'rgba(255, 246, 214, 0.32)';
  lctx.lineWidth = 1;
  for (let y = 0; y < SHEET_H; y += LAID_SPACING) {
    lctx.beginPath();
    lctx.moveTo(0, y);
    lctx.lineTo(SHEET_W, y);
    lctx.stroke();
  }

  // Prominent backlit vertical chain lines
  lctx.strokeStyle = 'rgba(255, 248, 222, 0.48)';
  lctx.lineWidth = 1.6;
  for (let x = 26; x < SHEET_W; x += CHAIN_SPACING) {
    lctx.beginPath();
    lctx.moveTo(x, 0);
    lctx.lineTo(x, SHEET_H);
    lctx.stroke();
  }

  // Subtle pulp cloud mottling so the watermark lives inside paper fibers
  for (let i = 0; i < 60; i++) {
    const x = seeded(i * 11.3 + 5) * SHEET_W;
    const y = seeded(i * 7.1 + 9) * SHEET_H;
    const rad = 28 + seeded(i * 4.7) * 84;
    const g = lctx.createRadialGradient(x, y, 0, x, y, rad);
    const bright = seeded(i * 13.7) > 0.5;
    g.addColorStop(0, bright ? 'rgba(255, 245, 210, 0.08)' : 'rgba(98, 62, 26, 0.09)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, rad, 0, Math.PI * 2);
    lctx.fill();
  }

  // Deckle translucent glowing rim
  lctx.lineWidth = 18;
  lctx.strokeStyle = 'rgba(255, 242, 198, 0.42)';
  traceDecklePath(lctx, SHEET_W, SHEET_H, 10);
  lctx.stroke();

  // Keep ghost of embossed plate lines shining faintly through
  lctx.strokeStyle = 'rgba(94, 58, 22, 0.34)';
  lctx.lineWidth = 1.2;
  lctx.strokeRect(58, 52, SHEET_W - 116, SHEET_H - 104);

  lctx.fillStyle = 'rgba(72, 42, 14, 0.42)';
  lctx.font = '500 42px "Lora Var", Georgia, serif';
  lctx.fillText('Sunlit Ridge', 84, 490);

  // Subtle watermarked serif emblem line centered inside light
  lctx.strokeStyle = 'rgba(255, 248, 225, 0.45)';
  lctx.lineWidth = 1.4;
  lctx.beginPath();
  lctx.arc(SHEET_W * 0.65, SHEET_H * 0.34, 72, 0, Math.PI * 2);
  lctx.stroke();

  lctx.restore();
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  backdrop.width = Math.round(vw * dpr);
  backdrop.height = Math.round(vh * dpr);
  bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

function drawBackdrop(p, light) {
  bctx.clearRect(0, 0, vw, vh);

  // Base dark archival walnut inspection table
  const bg = bctx.createLinearGradient(0, 0, vw, vh);
  bg.addColorStop(0, '#171310');
  bg.addColorStop(0.5, '#13100d');
  bg.addColorStop(1, '#0c0a08');
  bctx.fillStyle = bg;
  bctx.fillRect(0, 0, vw, vh);

  // Subtle inspection mat grid lines on the table surface (fades when looking up at window)
  const matAlpha = 0.08 * (1 - light * 0.85);
  if (matAlpha > 0.005) {
    bctx.strokeStyle = `rgba(232, 184, 109, ${matAlpha.toFixed(3)})`;
    bctx.lineWidth = 1;
    const matX = vw * 0.39;
    const matW = vw * 0.56;
    const matY = vh * 0.1;
    const matH = vh * 0.8;
    bctx.strokeRect(matX, matY, matW, matH);
    // Corner registration ticks
    const tick = 14;
    bctx.strokeStyle = `rgba(232, 184, 109, ${(matAlpha * 2.2).toFixed(3)})`;
    [
      [matX, matY, 1, 1],
      [matX + matW, matY, -1, 1],
      [matX, matY + matH, 1, -1],
      [matX + matW, matY + matH, -1, -1]
    ].forEach(([cx, cy, dx, dy]) => {
      bctx.beginPath();
      bctx.moveTo(cx, cy + dy * tick);
      bctx.lineTo(cx, cy);
      bctx.lineTo(cx + dx * tick, cy);
      bctx.stroke();
    });
  }

  // Cool raking side light in Stop 0 vs warm resting lamp in Stop 2
  const early = clamp(1 - p * 2.1, 0, 1);
  if (early > 0.01) {
    const kGrad = bctx.createRadialGradient(
      vw * 0.54,
      vh * 0.22,
      20,
      vw * 0.62,
      vh * 0.45,
      vw * 0.48
    );
    kGrad.addColorStop(0, `rgba(205, 214, 226, ${(0.12 * early).toFixed(3)})`);
    kGrad.addColorStop(1, 'rgba(0,0,0,0)');
    bctx.fillStyle = kGrad;
    bctx.fillRect(0, 0, vw, vh);
  }

  const late = smoothstep(0.58, 1, p);
  if (late > 0.01) {
    const wGrad = bctx.createRadialGradient(
      vw * 0.78,
      vh * 0.72,
      20,
      vw * 0.72,
      vh * 0.56,
      vw * 0.44
    );
    wGrad.addColorStop(0, `rgba(224, 174, 96, ${(0.16 * late).toFixed(3)})`);
    wGrad.addColorStop(1, 'rgba(0,0,0,0)');
    bctx.fillStyle = wGrad;
    bctx.fillRect(0, 0, vw, vh);
  }

  // Glowing backlit studio window panes blooming behind the lifted sheet
  if (light > 0.01) {
    const winCx = vw * 0.68;
    const winCy = vh * 0.47;
    const rad = bctx.createRadialGradient(winCx, winCy, 20, winCx, winCy, vw * 0.54);
    rad.addColorStop(0, `rgba(255, 236, 186, ${(0.82 * light).toFixed(3)})`);
    rad.addColorStop(0.28, `rgba(244, 198, 114, ${(0.44 * light).toFixed(3)})`);
    rad.addColorStop(0.62, `rgba(176, 118, 46, ${(0.18 * light).toFixed(3)})`);
    rad.addColorStop(1, 'rgba(19, 17, 14, 0)');
    bctx.fillStyle = rad;
    bctx.fillRect(0, 0, vw, vh);

    // Tall sunlit studio window sash behind the paper with soft edge bloom
    const winW = Math.min(vw * 0.56, 760);
    const winH = Math.min(vh * 0.90, 660);
    const wx = winCx - winW * 0.5;
    const wy = winCy - winH * 0.5;

    bctx.save();
    bctx.globalAlpha = light * 0.34;
    const paneGrad = bctx.createRadialGradient(winCx, winCy, winW * 0.14, winCx, winCy, winW * 0.72);
    paneGrad.addColorStop(0, '#fff7dc');
    paneGrad.addColorStop(0.75, '#f2d394');
    paneGrad.addColorStop(1, 'rgba(242, 211, 148, 0)');
    bctx.fillStyle = paneGrad;
    bctx.fillRect(wx - 40, wy - 40, winW + 80, winH + 80);
    // Window mullions creating architectural framing
    bctx.globalAlpha = light * 0.55;
    bctx.fillStyle = '#1f1912';
    bctx.fillRect(wx + winW * 0.5 - 6, wy + 12, 12, winH - 24);
    bctx.fillRect(wx + 12, wy + winH * 0.34 - 4, winW - 24, 8);
    bctx.fillRect(wx + 12, wy + winH * 0.68 - 4, winW - 24, 8);
    bctx.restore();
  }

  // Left-side subtle readability gradient so headline never fights window flare
  const scrim = bctx.createLinearGradient(0, 0, vw * 0.44, 0);
  scrim.addColorStop(0, 'rgba(12, 10, 8, 0.88)');
  scrim.addColorStop(0.7, 'rgba(12, 10, 8, 0.52)');
  scrim.addColorStop(1, 'rgba(12, 10, 8, 0)');
  bctx.fillStyle = scrim;
  bctx.fillRect(0, 0, vw * 0.44, vh);
}

function render(p) {
  const progress = clamp(p, 0, 1);

  // Bell curve of backlight lift: 0 -> 1 at p=0.5 -> 0 at p=1
  const liftRaw = Math.sin(progress * Math.PI);
  const light = smoothstep(0.06, 0.78, liftRaw);

  drawBackdrop(progress, light);

  // Compose sheet front + translucent watermark layer
  sctx.clearRect(0, 0, SHEET_W, SHEET_H);
  sctx.drawImage(frontCanvas, 0, 0);

  if (light > 0.005) {
    sctx.save();
    sctx.globalAlpha = light * WATERMARK_STRENGTH;
    sctx.drawImage(backlitCanvas, 0, 0);
    sctx.restore();
  }

  // Distinct 3-act 3D pose:
  // p=0: resting slightly tilted forward with metal folio clip at top
  // p=0.5: lifted upright and larger facing the viewer against the bright window
  // p=1: laid flat again shifted gently rightward with warm brass paperweight on corner
  const early = 1 - smoothstep(0.0, 0.45, progress);
  const late = smoothstep(0.55, 1.0, progress);

  const rx = 20 * early + 24 * late + (1 - early - late) * 2;
  const ry = -9 * early + 8 * late;
  const rz = -3.2 * early + 4.2 * late;
  const tx = -12 * early + 20 * late;
  const ty = 18 * early - 26 * light + 28 * late;
  const sc = 0.88 + 0.13 * light;

  sheetWrap.style.transform =
    `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) ` +
    `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) ` +
    `scale(${sc.toFixed(3)})`;

  sheetShadow.style.transform =
    `translate3d(${(tx * 0.9 + 8).toFixed(1)}px, ${(ty + 28 + light * 54).toFixed(1)}px, 0) ` +
    `rotateZ(${(rz * 0.9).toFixed(2)}deg) scale(${(sc * (0.98 + light * 0.08)).toFixed(3)})`;
  sheetShadow.style.opacity = (0.78 - light * 0.46).toFixed(3);

  sheetAura.style.transform =
    `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${(0.92 + light * 0.22).toFixed(3)})`;
  sheetAura.style.opacity = (light * 0.95).toFixed(3);

  // Folio clip visible at top in Stop 0, releases away as sheet lifts
  folioClip.style.opacity = (early * 0.95).toFixed(3);
  folioClip.style.transform = `translate3d(0, ${((1 - early) * -36).toFixed(1)}px, 10px)`;

  // Brass paperweight settles gently onto lower-right corner in Stop 2
  paperweight.style.opacity = (late * 1.0).toFixed(3);
  paperweight.style.transform =
    `translate3d(${((1 - late) * 28).toFixed(1)}px, ${((1 - late) * 24).toFixed(1)}px, 12px) ` +
    `scale(${(0.86 + late * 0.14).toFixed(3)})`;

  // Update crisp UI readouts
  railFill.style.transform = `scaleX(${progress.toFixed(3)})`;
  const transmission = Math.round(6 + light * 82);
  const angle = Math.round(18 + light * 68 - late * 12);
  metricTrans.textContent = `${String(transmission).padStart(2, '0')}%`;
  metricAngle.textContent = `${angle}°`;

  if (progress < 0.28) {
    phaseLabel.textContent = 'Inspection · Opaque';
  } else if (progress < 0.72) {
    phaseLabel.textContent = 'Backlit · Watermark';
  } else {
    phaseLabel.textContent = 'Laid Flat · Sealed';
  }
}

buildPaperFront();

const watermarkImg = new Image();
watermarkImg.src = '/assets/depth-color.jpg';
watermarkImg.onload = () => {
  buildBacklitLayer(watermarkImg);
  resize();
  initScroll();
};

function initScroll() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    proxy.p = 0.5;
    render(0.5);
    return;
  }

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB
    },
    onUpdate: () => render(proxy.p)
  });
}

window.addEventListener('resize', resize);
