import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scrub = 0.65;
const deskW = 840;
const deskH = 610;
const printW = 340;
const printH = 420;

const canvas = document.getElementById('desk-canvas');
const ctx = canvas.getContext('2d');

const phaseLbl = document.getElementById('phase-lbl');
const pressureVal = document.getElementById('pressure-val');
const transferVal = document.getElementById('transfer-val');
const pressFill = document.getElementById('press-fill');
const footLbl = document.getElementById('foot-lbl');
const stepEls = Array.from(document.querySelectorAll('.step'));

// Layout coordinates on the 840x610 desk canvas
const PAD = { x: 26, y: 162, w: 230, h: 292 };
const CARD = { x: 300, y: 24, w: 512, h: 562 };
const PRINT = { cx: CARD.x + CARD.w * 0.5, cy: CARD.y + CARD.h * 0.52 };

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Offscreen photo luminance field
const photoBuf = new Float32Array(printW * printH);
function fillFallbackLuminance() {
  for (let y = 0; y < printH; y++) {
    const ny = y / printH;
    for (let x = 0; x < printW; x++) {
      const nx = x / printW;
      // Layered mountain horizon + glowing sun disk
      let lum = 0.88 - ny * 0.35;
      const sunD = Math.hypot((nx - 0.64) * 1.1, ny - 0.28);
      if (sunD < 0.14) lum = 0.99;
      const m1 = 0.48 + 0.08 * Math.sin(nx * 5.2 + 0.4);
      const m2 = 0.62 + 0.09 * Math.sin(nx * 6.8 + 1.8);
      const m3 = 0.76 + 0.07 * Math.sin(nx * 4.5 + 3.1);
      if (ny > m1) lum = 0.42;
      if (ny > m2) lum = 0.24;
      if (ny > m3) lum = 0.08;
      photoBuf[y * printW + x] = lum;
    }
  }
}

function samplePhotoLuminance(img) {
  const tmp = document.createElement('canvas');
  tmp.width = printW;
  tmp.height = printH;
  const tctx = tmp.getContext('2d');
  // Cover-fit image vertically so sun + ridges fill the whorl oval richly
  const ir = img.naturalWidth / img.naturalHeight;
  const tr = printW / printH;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (ir > tr) {
    sw = sh * tr;
    sx = (img.naturalWidth - sw) * 0.62;
  } else {
    sh = sw / tr;
    sy = (img.naturalHeight - sh) * 0.4;
  }
  tctx.drawImage(img, sx, sy, sw, sh, 0, 0, printW, printH);
  const d = tctx.getImageData(0, 0, printW, printH).data;
  for (let i = 0; i < printW * printH; i++) {
    const r = d[i * 4];
    const g = d[i * 4 + 1];
    const b = d[i * 4 + 2];
    const raw = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // Slight S-curve contrast boost so the landscape shines unmistakably in ink
    photoBuf[i] = Math.max(0, Math.min(1, Math.pow(raw, 1.15) * 1.12 - 0.04));
  }
}

// Precompute papillary whorl geometry fields (one-time cost!)
const ridgeWave = new Float32Array(printW * printH);
const ovalMask = new Float32Array(printW * printH);
const radialDist = new Float32Array(printW * printH);
const grainField = new Float32Array(printW * printH);

function precomputeWhorlField() {
  const cx = printW * 0.5;
  const cy = printH * 0.46;

  // Minutiae phase dislocation centers for authentic ridge endings & bifurcations
  const minutiae = [
    { x: cx - 54, y: cy - 38, r: 16, s: 1.4 },
    { x: cx + 62, y: cy + 28, r: 18, s: -1.3 },
    { x: cx - 18, y: cy + 88, r: 15, s: 1.5 },
    { x: cx + 38, y: cy - 82, r: 14, s: -1.2 },
  ];

  for (let y = 0; y < printH; y++) {
    for (let x = 0; x < printW; x++) {
      const idx = y * printW + x;
      const dx = x - cx;
      const dy = y - cy;

      // Anatomical tapered oval thumbpad shape (broader lower ball, slight crease flatten)
      const taper = 1 + (y - cy) * 0.00055;
      const rx = (dx / (printW * 0.415 * taper));
      const ry = (dy / (printH * 0.455));
      const nEdge = (Math.sin(x * 0.07 + y * 0.05) + Math.cos(x * 0.04 - y * 0.09)) * 0.025;
      const eDist = Math.hypot(rx, ry) + nEdge;
      radialDist[idx] = eDist;

      // Soft feathered organic thumb edge mask
      let mask = 0;
      if (eDist < 0.86) mask = 1;
      else if (eDist < 1.01) mask = 1 - (eDist - 0.86) / 0.15;
      // Subtle lower joint crease cutoff
      if (y > printH * 0.89) {
        mask *= Math.max(0, 1 - (y - printH * 0.89) / (printH * 0.09));
      }
      ovalMask[idx] = mask;

      // Ulnar whorl ridge field: continuous concentric pinched loops (zero branch-cut seam!)
      const wx = dx * (1.0 + 0.065 * Math.sin(dy * 0.025));
      const wy = dy * (0.74 - 0.055 * Math.cos(dx * 0.024));
      const r = Math.hypot(wx, wy);
      const ang = Math.atan2(wy, wx);

      // Smooth periodic angular harmonics avoid atan2 +/-PI discontinuities
      const corePull = Math.exp(-r / 92);
      const archLift = (wx * wx) * 0.00058 * (0.1 + 0.42 * Math.tanh(wy / 55));
      let phase = (r + archLift) * 0.84;
      // Integer-multiple angular modulation is 2*PI continuous everywhere
      phase += Math.sin(ang * 2.0 + 0.45) * (1.0 - corePull) * 1.35;
      phase += Math.cos(ang * 1.0 - 0.7) * corePull * 0.9;
      phase += Math.sin(dx * 0.021 + dy * 0.015) * 1.45;
      phase += Math.cos(dx * 0.014 - dy * 0.023) * 0.9;

      // Apply smooth local ridge bends (zero sharp discontinuity cuts)
      for (let m = 0; m < minutiae.length; m++) {
        const mn = minutiae[m];
        const md = Math.hypot(x - mn.x, y - mn.y);
        if (md < mn.r) {
          const w = 1 - md / mn.r;
          const mNorm = (y - mn.y) / mn.r;
          phase += w * w * mn.s * 0.85 * Math.sin(mNorm * Math.PI * 0.5);
        }
      }

      ridgeWave[idx] = Math.sin(phase);
      grainField[idx] = hash(x * 0.87, y * 1.13);
    }
  }
}

// Offscreen rendered whorl canvases:
// 1. resolvedPrintCanvas (full photo-modulated transferred ink + valley pooling)
// 2. wetThumbRidgeCanvas (uniform heavy glistening wet ink on the thumb pad itself)
const printCanvas = document.createElement('canvas');
printCanvas.width = printW;
printCanvas.height = printH;
const prCtx = printCanvas.getContext('2d');
const printImgData = prCtx.createImageData(printW, printH);

const wetThumbCanvas = document.createElement('canvas');
wetThumbCanvas.width = printW;
wetThumbCanvas.height = printH;
const wtCtx = wetThumbCanvas.getContext('2d');

function bakeWetThumb() {
  const img = wtCtx.createImageData(printW, printH);
  const d = img.data;
  for (let i = 0; i < printW * printH; i++) {
    const mask = ovalMask[i];
    if (mask <= 0.02) continue;
    const wave = ridgeWave[i];
    const ridge = wave > -0.18 ? 1 : 0;
    const g = grainField[i];
    // Dark glistening Prussian-carbon ink coat over warm skin shadow
    const base = ridge ? 12 + g * 14 : 46 + g * 20;
    d[i * 4] = base;
    d[i * 4 + 1] = base + 4;
    d[i * 4 + 2] = base + 14;
    d[i * 4 + 3] = Math.round(mask * (ridge ? 248 : 165));
  }
  wtCtx.putImageData(img, 0, 0);
}

// Dynamic update of the transferred print canvas as ridges resolve outward from core
function renderTransferredPrint(transferProgress) {
  const d = printImgData.data;
  const frontR = transferProgress * 1.08;
  const band = 0.24;

  for (let i = 0; i < printW * printH; i++) {
    const mask = ovalMask[i];
    const o = i * 4;
    if (mask <= 0.01) {
      d[o + 3] = 0;
      continue;
    }

    // Radial + subtle organic ridge-by-ridge transfer wavefront
    const rd = radialDist[i] + (grainField[i] - 0.5) * 0.06;
    const localT = Math.max(0, Math.min(1, (frontR - rd) / band + 0.5));
    if (localT <= 0.01) {
      d[o + 3] = 0;
      continue;
    }

    const lum = photoBuf[i]; // 0 = dark mountain, 1 = bright sun/sky
    const dark = 1 - lum;
    const wave = ridgeWave[i];
    const g = grainField[i];

    // Modulate ridge width directly by photograph darkness!
    // Dark shadows swell ridges wide (-0.68 threshold) and pool ink in valleys;
    // Bright sky & sun thin ridges to crisp delicate hairlines (+0.34 threshold).
    const threshold = 0.36 - dark * 1.04;
    const edgeSoft = 0.16;
    let inkAlpha = Math.max(0, Math.min(1, (wave - threshold + edgeSoft) / (edgeSoft * 2)));

    // Authentic ink pooling in the valleys where darkness is strong
    const valleyPool = dark > 0.42 && wave < threshold ? (dark - 0.42) * 0.72 * (0.65 + g * 0.55) : 0;
    inkAlpha = Math.min(1, inkAlpha + valleyPool);

    // Subtle paper-tooth dry dropout near outer perimeter of whorl
    const dryEdge = radialDist[i] > 0.74 ? Math.max(0, 1 - (radialDist[i] - 0.74) * 2.2) : 1;
    const stipple = g > 0.92 && dark < 0.55 ? 0.58 : 1;

    const finalA = inkAlpha * mask * localT * (0.72 + dryEdge * 0.28) * stipple;
    // Deep Prussian blue-black carbon ink, warming faintly toward crimson-charcoal in pooled shadows
    const poolMix = Math.min(1, valleyPool * 1.6);
    d[o] = Math.round(16 + (1 - dark) * 18 + poolMix * 10);
    d[o + 1] = Math.round(20 + (1 - dark) * 20 - poolMix * 4);
    d[o + 2] = Math.round(34 + (1 - dark) * 26 - poolMix * 8);
    d[o + 3] = Math.round(finalA * 246);
  }
  prCtx.putImageData(printImgData, 0, 0);
}

function drawInkPad(p) {
  ctx.save();
  // Drop shadow under pewter ink tin
  ctx.shadowColor = 'rgba(18, 16, 12, 0.32)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#33353b';
  ctx.beginPath();
  ctx.roundRect(PAD.x, PAD.y, PAD.w, PAD.h, 14);
  ctx.fill();
  ctx.restore();

  // Outer brushed pewter rim
  const rim = ctx.createLinearGradient(PAD.x, PAD.y, PAD.x + PAD.w, PAD.y + PAD.h);
  rim.addColorStop(0, '#85878d');
  rim.addColorStop(0.5, '#4c4e55');
  rim.addColorStop(1, '#26282e');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(PAD.x + 2, PAD.y + 2, PAD.w - 4, PAD.h - 4, 13);
  ctx.stroke();

  // Wet blue-black wool felt cushion
  const ix = PAD.x + 14;
  const iy = PAD.y + 14;
  const iw = PAD.w - 28;
  const ih = PAD.h - 28;
  const felt = ctx.createRadialGradient(
    ix + iw * 0.48,
    iy + ih * 0.45,
    18,
    ix + iw * 0.5,
    iy + ih * 0.5,
    iw * 0.85
  );
  felt.addColorStop(0, '#101420');
  felt.addColorStop(0.65, '#191f30');
  felt.addColorStop(1, '#0c0f18');
  ctx.fillStyle = felt;
  ctx.beginPath();
  ctx.roundRect(ix, iy, iw, ih, 8);
  ctx.fill();

  // Glossy wet ink sheen highlight
  const sheen = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih * 0.65);
  sheen.addColorStop(0, 'rgba(130, 155, 210, 0.14)');
  sheen.addColorStop(0.35, 'rgba(130, 155, 210, 0.04)');
  sheen.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, iw, ih);

  // Subtle depressed thumb impression left on the wet pad after p > 0.25
  if (p > 0.2) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.45, (p - 0.2) * 0.8);
    ctx.fillStyle = '#07090f';
    ctx.beginPath();
    ctx.ellipse(ix + iw * 0.5, iy + ih * 0.5, 62, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tin label below felt
  ctx.fillStyle = 'rgba(23, 24, 32, 0.78)';
  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('INK PAD · PRUSSIAN #04', PAD.x + PAD.w / 2, PAD.y + PAD.h + 24);
  ctx.textAlign = 'left';
}

function drawSpecimenCard(p) {
  ctx.save();
  ctx.shadowColor = 'rgba(24, 20, 14, 0.2)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#f7f2e7';
  ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h);
  ctx.restore();

  // Crisp hairline card border
  ctx.strokeStyle = 'rgba(23, 24, 32, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(CARD.x + 0.5, CARD.y + 0.5, CARD.w - 1, CARD.h - 1);

  // Top archival header
  ctx.strokeStyle = 'rgba(23, 24, 32, 0.14)';
  ctx.beginPath();
  ctx.moveTo(CARD.x + 28, CARD.y + 52);
  ctx.lineTo(CARD.x + CARD.w - 28, CARD.y + 52);
  ctx.stroke();

  ctx.fillStyle = '#171820';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('EXHIBIT IV · RIGHT THUMB', CARD.x + 28, CARD.y + 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#655f56';
  ctx.fillText('ARCHIVAL RAG · 320 GSM', CARD.x + CARD.w - 28, CARD.y + 34);
  ctx.textAlign = 'left';

  // Faint dashed target oval for the impression
  ctx.save();
  ctx.strokeStyle = p < 0.7 ? 'rgba(23, 24, 32, 0.22)' : 'rgba(23, 24, 32, 0.1)';
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(PRINT.cx, PRINT.cy, printW * 0.43, printH * 0.46, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

    // Subtle lower-left & lower-right registration corner ticks raised slightly above scale bar
  const bx = PRINT.cx - 164;
  const by = PRINT.cy - 216;
  const bw = 328;
  const bh = 412;
  const tk = 14;
  ctx.strokeStyle = 'rgba(23, 24, 32, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  // TL
  ctx.moveTo(bx, by + tk); ctx.lineTo(bx, by); ctx.lineTo(bx + tk, by);
  // TR
  ctx.moveTo(bx + bw - tk, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + tk);
  // BL
  ctx.moveTo(bx, by + bh - tk); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + tk, by + bh);
  // BR
  ctx.moveTo(bx + bw - tk, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - tk);
  ctx.stroke();
  ctx.restore();

  if (p < 0.12) {
    ctx.fillStyle = 'rgba(101, 95, 86, 0.65)';
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS TARGET · UNMARKED STOCK', PRINT.cx, PRINT.cy);
    ctx.textAlign = 'left';
  }

  // Bottom millimeter scale bar
  const sy = CARD.y + CARD.h - 28;
  ctx.strokeStyle = 'rgba(23, 24, 32, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CARD.x + 28, sy);
  ctx.lineTo(CARD.x + 208, sy);
  ctx.stroke();
  for (let i = 0; i <= 18; i++) {
    const x = CARD.x + 28 + i * 10;
    const h = i % 5 === 0 ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(x, sy - h);
    ctx.lineTo(x, sy);
    ctx.stroke();
  }
  ctx.fillStyle = '#655f56';
  ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('SCALE 1:1 (MM)', CARD.x + 220, sy - 1);

  // Subtle vermilion verification seal appears as print resolves (clean of corner tick!)
  if (p > 0.72) {
    const a = Math.min(1, (p - 0.72) / 0.24);
    ctx.save();
    ctx.globalAlpha = a * 0.88;
    ctx.translate(CARD.x + CARD.w - 86, CARD.y + CARD.h - 32);
    ctx.rotate(-0.045);
    ctx.strokeStyle = '#9e382b';
    ctx.lineWidth = 2;
    ctx.strokeRect(-54, -13, 108, 26);
    ctx.fillStyle = '#9e382b';
    ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RESOLVED PRINT', 0, 0);
    ctx.restore();
  }
}

function drawStylizedThumb(x, y, scale, pressAmount, opacity) {
  if (opacity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground shadow shrinks sharply as thumb presses down onto card
  const lift = (1 - pressAmount);
  ctx.save();
  ctx.fillStyle = `rgba(14, 16, 24, ${(0.22 + pressAmount * 0.24).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(lift * 16, lift * 26 + 8, 128 + pressAmount * 14, 168 + pressAmount * 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pressure halo squeezing wet ink outward during active press
  if (pressAmount > 0.15) {
    const halo = ctx.createRadialGradient(0, 0, 96, 0, 0, 184);
    halo.addColorStop(0, `rgba(16, 22, 38, ${(pressAmount * 0.34).toFixed(3)})`);
    halo.addColorStop(0.55, `rgba(24, 30, 46, ${(pressAmount * 0.14).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(24, 30, 46, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(0, 0, 178, 214, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Translucent anatomical thumb contour pad (seen from above/contact side)
  const skin = ctx.createRadialGradient(-28, -42, 24, 0, 0, 195);
  skin.addColorStop(0, 'rgba(218, 178, 152, 0.72)');
  skin.addColorStop(0.55, 'rgba(176, 130, 108, 0.62)');
  skin.addColorStop(1, 'rgba(92, 66, 58, 0.74)');
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, 0, 138, 178, 0, 0, Math.PI * 2);
  ctx.fill();

  // Draw charged glistening papillary ridges on the thumbpad
  ctx.globalAlpha = opacity * (0.9 - pressAmount * 0.28);
  ctx.drawImage(wetThumbCanvas, -printW / 2, -printH / 2);

  // Wet ink specular arc rim highlight
  ctx.globalAlpha = opacity * (0.38 - pressAmount * 0.15);
  ctx.strokeStyle = '#c8d6f4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-6, -12, 114, 152, 0, -Math.PI * 0.86, -Math.PI * 0.18);
  ctx.stroke();

  ctx.restore();
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));

  // Smooth stage choreography:
  // p=0.00 -> Inked thumb sits squarely over the felt pad on the left
  // p=0.50 -> Thumb pressed down squarely on the cotton specimen card (active squeeze & transfer!)
  // p=1.00 -> Thumb lifted & tucked out of view; pristine resolved whorl photograph remains
  ctx.clearRect(0, 0, deskW, deskH);

  drawInkPad(p);
  drawSpecimenCard(p);

  // Transfer wave peaks cleanly across 0.22..0.82 so:
  // p=0: 0% transferred, p=0.5: ~54% transferred, p=1.0: 100% resolved
  const transfer = Math.max(0, Math.min(1, (p - 0.16) / 0.64));
  renderTransferredPrint(transfer);
  if (transfer > 0.01) {
    ctx.drawImage(printCanvas, PRINT.cx - printW / 2, PRINT.cy - printH / 2);
  }

  // Thumb motion & pressure curve
  const padCX = PAD.x + PAD.w / 2;
  const padCY = PAD.y + PAD.h / 2;

  let tx = padCX;
  let ty = padCY;
  let scale = 0.72;
  let press = 0.2;
  let thumbAlpha = 0.96;

  if (p <= 0.5) {
    // Move from inked pad (0) across to squarely pressed onto specimen card (0.5)
    const t = p / 0.5;
    const ease = t * t * (3 - 2 * t);
    tx = padCX + (PRINT.cx - padCX) * ease;
    ty = padCY + (PRINT.cy - padCY) * ease - Math.sin(t * Math.PI) * 38;
    scale = 0.72 + (1.02 - 0.72) * ease;
    press = t > 0.6 ? (t - 0.6) / 0.4 : 0.15;
    thumbAlpha = 0.95 - press * 0.26;
  } else {
    // Lift off smoothly and clear away upward-left so the resolved print stands alone
    const t = (p - 0.5) / 0.5;
    const ease = t * t * (3 - 2 * t);
    tx = PRINT.cx + (padCX - PRINT.cx) * ease;
    ty = PRINT.cy + (padCY - 120 - PRINT.cy) * ease;
    scale = 1.02 + (0.76 - 1.02) * ease;
    press = Math.max(0, 1 - t * 2.8);
    thumbAlpha = Math.max(0, 0.72 * (1 - t * 1.45));
  }

  drawStylizedThumb(tx, ty, scale, press, thumbAlpha);

  // Subtle registration badge while actively pressed
  if (p > 0.34 && p < 0.68) {
    ctx.save();
    ctx.fillStyle = 'rgba(23, 24, 32, 0.88)';
    ctx.fillRect(PRINT.cx - 86, CARD.y + CARD.h - 76, 172, 22);
    ctx.fillStyle = '#f7f2e7';
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('IMPRESSING · 42.5 kPa', PRINT.cx, CARD.y + CARD.h - 65);
    ctx.restore();
  }

  // Update side editorial dossier
  const kPa = (Math.sin(Math.min(1, p) * Math.PI) * 42.5).toFixed(1);
  const trPct = Math.round(transfer * 100);
  pressureVal.textContent = `${kPa} kPa`;
  transferVal.textContent = `${trPct}%`;
  pressFill.style.width = `${Math.round(p * 100)}%`;

  if (p < 0.24) {
    phaseLbl.textContent = 'Charged Pad';
    footLbl.textContent = 'Prussian carbon ink · Awaiting press';
    setActiveStep(0);
  } else if (p < 0.76) {
    phaseLbl.textContent = 'Pressed Whorl';
    footLbl.textContent = 'Valley pooling active · Ridge transfer';
    setActiveStep(1);
  } else {
    phaseLbl.textContent = 'Resolved Print';
    footLbl.textContent = 'Lifted cleanly · Latent plate fixed';
    setActiveStep(2);
  }
}

function setActiveStep(idx) {
  stepEls.forEach((el, i) => el.classList.toggle('active', i === idx));
}

fillFallbackLuminance();
precomputeWhorlField();
bakeWetThumb();
render(0);

const proxy = { p: 0 };
const photoImg = new Image();
photoImg.src = '/assets/depth-color.jpg';
photoImg.addEventListener('load', () => {
  samplePhotoLuminance(photoImg);
  render(proxy.p);
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  proxy.p = 1;
  render(1);
} else {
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
}
