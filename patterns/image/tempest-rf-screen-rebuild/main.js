import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scrub = 0.6;
const crtW = 640;
const crtH = 400;
const scanStep = 2;
const totalLines = Math.floor(crtH / scanStep);

const crtCanvas = document.getElementById('crt-canvas');
crtCanvas.width = crtW;
crtCanvas.height = crtH;
const ctx = crtCanvas.getContext('2d');

const specCanvas = document.getElementById('spectrum');
const sctx = specCanvas.getContext('2d');

const scopeCanvas = document.getElementById('scope');
const octx = scopeCanvas.getContext('2d');

const lockValEl = document.getElementById('lock-val');
const linesValEl = document.getElementById('lines-val');
const snrValEl = document.getElementById('snr-val');
const lockFillEl = document.getElementById('lock-fill');
const instStateEl = document.getElementById('inst-state');
const frameTagEl = document.getElementById('frame-tag');
const bezelLedEl = document.getElementById('bezel-led');
const kickerDotEl = document.getElementById('kicker-dot');
const stepEls = Array.from(document.querySelectorAll('.step'));

// Deterministic PRNG for repeatable RF snow and line jitter
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Offscreen source plate: the stolen monitor image
const plateCanvas = document.createElement('canvas');
plateCanvas.width = crtW;
plateCanvas.height = crtH;
const pctx = plateCanvas.getContext('2d');

// Precomputed noise buffer for static snow
const noiseCanvas = document.createElement('canvas');
noiseCanvas.width = crtW;
noiseCanvas.height = crtH;
const nctx = noiseCanvas.getContext('2d');

function buildStaticBuffer() {
  const img = nctx.createImageData(crtW, crtH);
  const d = img.data;
  for (let y = 0; y < crtH; y++) {
    const rowBurst = hash(y * 1.7 + 9.2);
    const band = Math.pow(0.5 + 0.5 * Math.sin(y * 0.085), 3);
    for (let x = 0; x < crtW; x++) {
      const i = (y * crtW + x) * 4;
      const g = hash(x * 0.91 + y * 17.3);
      const streak = rowBurst > 0.86 ? 0.45 * hash(x * 0.14 + y) : 0;
      const v = Math.min(1, g * 0.62 + band * 0.22 + streak);
      d[i] = Math.round(v * 34);
      d[i + 1] = Math.round(v * 238);
      d[i + 2] = Math.round(v * 126);
      d[i + 3] = 255;
    }
  }
  nctx.putImageData(img, 0, 0);
}

function drawPlate(photoImg) {
  pctx.fillStyle = '#031208';
  pctx.fillRect(0, 0, crtW, crtH);

  // Subtle background grid
  pctx.strokeStyle = 'rgba(72, 224, 128, 0.12)';
  pctx.lineWidth = 1;
  for (let x = 0; x < crtW; x += 32) {
    pctx.beginPath();
    pctx.moveTo(x + 0.5, 0);
    pctx.lineTo(x + 0.5, crtH);
    pctx.stroke();
  }
  for (let y = 0; y < crtH; y += 32) {
    pctx.beginPath();
    pctx.moveTo(0, y + 0.5);
    pctx.lineTo(crtW, y + 0.5);
    pctx.stroke();
  }

  // Top classified terminal header bar
  pctx.fillStyle = '#0e361c';
  pctx.fillRect(18, 16, crtW - 36, 30);
  pctx.strokeStyle = '#62f297';
  pctx.lineWidth = 1.5;
  pctx.strokeRect(18, 16, crtW - 36, 30);

  pctx.fillStyle = '#a4ffbe';
  pctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  pctx.textBaseline = 'middle';
  pctx.fillText('NODE-07 // SAT-LINK RECON ARCHIVE', 30, 31);
  pctx.textAlign = 'right';
  pctx.fillStyle = '#f3c168';
  pctx.fillText('48.2082°N  16.3738°E', crtW - 30, 31);
  pctx.textAlign = 'left';

  // Left reconnaissance photograph window tinted to P31 phosphor green
  const px = 22;
  const py = 62;
  const pw = 366;
  const ph = 244;

  pctx.save();
  pctx.beginPath();
  pctx.rect(px, py, pw, ph);
  pctx.clip();

  if (photoImg && photoImg.complete && photoImg.naturalWidth > 0) {
    // Draw luminance-mapped green phosphor version of depth-color.jpg
    const tmp = document.createElement('canvas');
    tmp.width = pw;
    tmp.height = ph;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(photoImg, 0, 0, pw, ph);
    const id = tctx.getImageData(0, 0, pw, ph);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const lifted = Math.pow(lum, 0.92);
      d[i] = Math.round(lifted * 62);
      d[i + 1] = Math.round(28 + lifted * 224);
      d[i + 2] = Math.round(14 + lifted * 130);
    }
    tctx.putImageData(id, 0, 0);
    pctx.drawImage(tmp, px, py);
  }

  // Radar crosshair & targeting rings over the landscape
  const rx = px + pw * 0.64;
  const ry = py + ph * 0.34;
  pctx.strokeStyle = 'rgba(176, 255, 200, 0.72)';
  pctx.lineWidth = 1.2;
  [26, 54, 88].forEach((r) => {
    pctx.beginPath();
    pctx.arc(rx, ry, r, 0, Math.PI * 2);
    pctx.stroke();
  });
  pctx.beginPath();
  pctx.moveTo(rx - 102, ry);
  pctx.lineTo(rx + 102, ry);
  pctx.moveTo(rx, ry - 102);
  pctx.lineTo(rx, ry + 102);
  pctx.stroke();

  pctx.strokeStyle = '#d4ffe0';
  pctx.lineWidth = 1.5;
  pctx.strokeRect(rx - 32, ry - 32, 64, 64);

  pctx.fillStyle = 'rgba(4, 20, 10, 0.78)';
  pctx.fillRect(px + 10, py + 10, 132, 22);
  pctx.fillStyle = '#8affb1';
  pctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  pctx.fillText('ELEV 1,840M · AZ 042°', px + 18, py + 21);

  pctx.restore();

  pctx.strokeStyle = '#5ff093';
  pctx.lineWidth = 1.5;
  pctx.strokeRect(px, py, pw, ph);

  // Right data column: crisp legible intercept card
  const dx = 408;
  const dy = 62;
  const dw = crtW - dx - 22;

  pctx.fillStyle = 'rgba(10, 38, 20, 0.72)';
  pctx.fillRect(dx, dy, dw, 146);
  pctx.strokeStyle = 'rgba(98, 242, 151, 0.78)';
  pctx.strokeRect(dx, dy, dw, 146);

  pctx.fillStyle = '#6df59e';
  pctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  pctx.fillText('INTERCEPT DOSSIER', dx + 12, dy + 20);

  pctx.beginPath();
  pctx.moveTo(dx + 12, dy + 32);
  pctx.lineTo(dx + dw - 12, dy + 32);
  pctx.strokeStyle = 'rgba(98, 242, 151, 0.35)';
  pctx.stroke();

  const rows = [
    ['CHANNEL', 'VHF-142.8'],
    ['MODULATION', 'AM-SYNC'],
    ['H-RATE', '15.734 kHz'],
    ['V-RATE', '59.94 Hz'],
    ['CLEARANCE', 'RESTRICTED'],
  ];
  pctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  rows.forEach(([k, v], i) => {
    const yy = dy + 50 + i * 19;
    pctx.fillStyle = 'rgba(130, 232, 166, 0.72)';
    pctx.fillText(k, dx + 12, yy);
    pctx.textAlign = 'right';
    pctx.fillStyle = i === 4 ? '#f3c168' : '#dbffe6';
    pctx.fillText(v, dx + dw - 12, yy);
    pctx.textAlign = 'left';
  });

  // Mini polar azimuth diagram below dossier
  const cx = dx + dw * 0.5;
  const cy = 266;
  pctx.fillStyle = 'rgba(8, 30, 16, 0.75)';
  pctx.fillRect(dx, 222, dw, 84);
  pctx.strokeStyle = 'rgba(98, 242, 151, 0.6)';
  pctx.strokeRect(dx, 222, dw, 84);

  pctx.strokeStyle = 'rgba(98, 242, 151, 0.38)';
  pctx.lineWidth = 1;
  [16, 30].forEach((r) => {
    pctx.beginPath();
    pctx.arc(cx, cy, r, 0, Math.PI * 2);
    pctx.stroke();
  });
  pctx.beginPath();
  pctx.moveTo(cx, cy);
  pctx.lineTo(cx + 25, cy - 18);
  pctx.strokeStyle = '#9dffbc';
  pctx.lineWidth = 1.8;
  pctx.stroke();
  pctx.fillStyle = '#d4ffe1';
  pctx.beginPath();
  pctx.arc(cx + 25, cy - 18, 3, 0, Math.PI * 2);
  pctx.fill();

  pctx.fillStyle = '#75ec9e';
  pctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  pctx.fillText('BEARING', dx + 12, 238);
  pctx.fillText('042.6°', dx + 12, 294);
  pctx.textAlign = 'right';
  pctx.fillText('LOCK', dx + dw - 12, 294);
  pctx.textAlign = 'left';

  // Bottom status bar with large bold code readout
  pctx.fillStyle = 'rgba(10, 42, 22, 0.85)';
  pctx.fillRect(22, 322, crtW - 44, 58);
  pctx.strokeStyle = '#5ff093';
  pctx.lineWidth = 1.4;
  pctx.strokeRect(22, 322, crtW - 44, 58);

  pctx.fillStyle = '#75ec9e';
  pctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  pctx.fillText('DECODED PAYLOAD HEADER', 36, 340);
  pctx.fillStyle = '#e5ffec';
  pctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  pctx.fillText('SIG-09 // RIDGE RELAY CLEAR', 36, 363);

  pctx.fillStyle = '#62f297';
  pctx.fillRect(crtW - 142, 336, 102, 30);
  pctx.fillStyle = '#041409';
  pctx.font = '800 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  pctx.textAlign = 'center';
  pctx.fillText('VERIFIED', crtW - 91, 351);
  pctx.textAlign = 'left';
}

function drawSpectrum(p) {
  const w = specCanvas.width;
  const h = specCanvas.height;
  sctx.fillStyle = '#040806';
  sctx.fillRect(0, 0, w, h);

  // Grid lines
  sctx.strokeStyle = 'rgba(88, 240, 143, 0.12)';
  sctx.lineWidth = 1;
  for (let x = 30; x < w; x += 48) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, h);
    sctx.stroke();
  }
  for (let y = 18; y < h; y += 22) {
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(w, y);
    sctx.stroke();
  }

  // Spectrum trace: wide noisy floor settles into sharp carrier + harmonic spikes
  const floor = 0.72 - p * 0.24;
  sctx.beginPath();
  for (let x = 0; x < w; x++) {
    const nx = x / w;
    const jitter = (hash(x * 1.9 + Math.round(p * 12) * 3.1) - 0.5) * (0.28 * (1 - p * 0.76));
    const carrier = Math.exp(-Math.pow((nx - 0.5) / (0.045 - p * 0.028), 2)) * (0.14 + p * 0.62);
    const h1 = Math.exp(-Math.pow((nx - 0.28) / 0.022, 2)) * (p * 0.34);
    const h2 = Math.exp(-Math.pow((nx - 0.72) / 0.022, 2)) * (p * 0.34);
    const h3 = Math.exp(-Math.pow((nx - 0.14) / 0.018, 2)) * (p * 0.18);
    const h4 = Math.exp(-Math.pow((nx - 0.86) / 0.018, 2)) * (p * 0.18);
    const amp = Math.max(0.03, Math.min(0.95, 1 - floor + jitter + carrier + h1 + h2 + h3 + h4));
    const y = h - 4 - amp * (h - 10);
    if (x === 0) sctx.moveTo(x, y);
    else sctx.lineTo(x, y);
  }
  sctx.strokeStyle = p < 0.25 ? '#e85d52' : p < 0.8 ? '#f0a84a' : '#58f08f';
  sctx.lineWidth = 1.6;
  sctx.stroke();

  // Fill below trace
  sctx.lineTo(w, h);
  sctx.lineTo(0, h);
  sctx.closePath();
  sctx.fillStyle = p < 0.25 ? 'rgba(232,93,82,0.16)' : p < 0.8 ? 'rgba(240,168,74,0.14)' : 'rgba(88,240,143,0.16)';
  sctx.fill();
}

function drawScope(p) {
  const w = scopeCanvas.width;
  const h = scopeCanvas.height;
  octx.fillStyle = '#040806';
  octx.fillRect(0, 0, w, h);

  octx.strokeStyle = 'rgba(88, 240, 143, 0.12)';
  octx.beginPath();
  octx.moveTo(0, h / 2);
  octx.lineTo(w, h / 2);
  octx.stroke();

  octx.beginPath();
  for (let x = 0; x < w; x++) {
    const t = x / w;
    const locked = t <= p;
    const noise = (hash(x * 2.3 + p * 31) - 0.5) * (locked ? 1.8 : 18);
    const pulse = ((x % 64) < 6) ? (locked ? -11 : -6) : 3;
    const y = h / 2 + pulse * (0.35 + p * 0.65) + noise * (locked ? 0.25 : 0.78);
    if (x === 0) octx.moveTo(x, y);
    else octx.lineTo(x, y);
  }
  octx.strokeStyle = p < 0.25 ? '#f0a84a' : '#58f08f';
  octx.lineWidth = 1.4;
  octx.stroke();
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  // Smooth ease so p=0 is nearly pure RF static, p=0.5 is mid-sweep line rebuild, p=1 is crisp locked plate
  const sweepY = Math.round(p * crtH);
  const resolvedLines = Math.round(p * totalLines);

  // Base background: RF static snow
  ctx.fillStyle = '#020604';
  ctx.fillRect(0, 0, crtW, crtH);

  // Shift static slightly with p so it feels alive
  const noiseShift = Math.round(p * 140) % crtH;
  ctx.globalAlpha = 0.88 - p * 0.52;
  ctx.drawImage(noiseCanvas, 0, noiseShift, crtW, crtH - noiseShift, 0, 0, crtW, crtH - noiseShift);
  if (noiseShift > 0) {
    ctx.drawImage(noiseCanvas, 0, 0, crtW, noiseShift, 0, crtH - noiseShift, crtW, noiseShift);
  }
  ctx.globalAlpha = 1;

  // At low p, add strong rolling RF hum bars and faint ghosted plate echoes
  if (p < 0.92) {
    const humAlpha = 0.34 * (1 - p);
    const barY = (crtH * 0.28 + p * crtH * 0.42) % crtH;
    const grad = ctx.createLinearGradient(0, barY - 60, 0, barY + 60);
    grad.addColorStop(0, 'rgba(88, 240, 143, 0)');
    grad.addColorStop(0.5, `rgba(110, 255, 160, ${humAlpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(88, 240, 143, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, barY - 60, crtW, 120);

    // Ghosted horizontal smeared signal hints underneath static
    if (p < 0.4) {
      ctx.save();
      ctx.globalAlpha = 0.14 + p * 0.22;
      for (let y = 0; y < crtH; y += 16) {
        const dx = (hash(y + 4.1) - 0.5) * (180 - p * 160);
        ctx.drawImage(plateCanvas, 0, y, crtW, 12, dx, y, crtW, 12);
      }
      ctx.restore();
    }
  }

  // Line-by-line phosphor strip reconstruction
  const frontierBand = 62;
  for (let y = 0; y < crtH; y += scanStep) {
    const dist = y - sweepY;
    if (dist <= 0) {
      // Resolved strip above demodulation beam
      const near = Math.max(0, 1 - Math.abs(dist) / frontierBand);
      const jitter = p > 0.97 ? 0 : (hash(y * 0.71 + p * 19) - 0.5) * (near * near * 28 + (1 - p) * 2.5);
      ctx.globalAlpha = 0.94;
      ctx.drawImage(plateCanvas, 0, y, crtW, scanStep, jitter, y, crtW, scanStep);
    } else if (dist < frontierBand && p > 0.04) {
      // Tearing noisy transition strips just ahead of the sweep beam
      const mix = 1 - dist / frontierBand;
      const tearing = hash(y * 1.13 + Math.round(p * 10));
      if (tearing > 0.35 - mix * 0.25) {
        const dx = (hash(y * 3.7 + p * 17) - 0.5) * (160 * (1 - mix * 0.65));
        ctx.globalAlpha = 0.2 + mix * 0.55;
        ctx.drawImage(plateCanvas, 0, y, crtW, scanStep, dx, y, crtW, scanStep);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Bright rolling phosphor demodulation beam during active intercept
  if (p > 0.02 && p < 0.98) {
    const beamH = 26;
    const beam = ctx.createLinearGradient(0, sweepY - beamH, 0, sweepY + beamH * 0.7);
    beam.addColorStop(0, 'rgba(88, 240, 143, 0)');
    beam.addColorStop(0.55, 'rgba(130, 255, 178, 0.38)');
    beam.addColorStop(0.7, 'rgba(220, 255, 232, 0.95)');
    beam.addColorStop(1, 'rgba(88, 240, 143, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, sweepY - beamH, crtW, beamH * 1.7);

    // Crisp horizontal write hairline
    ctx.fillStyle = '#e8fff0';
    ctx.fillRect(0, sweepY - 1, crtW, 2);

    // Callout tag on the active write line
    ctx.fillStyle = 'rgba(4, 18, 9, 0.88)';
    const tagY = sweepY > crtH - 32 ? sweepY - 24 : sweepY + 8;
    ctx.fillRect(crtW - 154, tagY, 140, 18);
    ctx.strokeStyle = '#62f297';
    ctx.lineWidth = 1;
    ctx.strokeRect(crtW - 154, tagY, 140, 18);
    ctx.fillStyle = '#9dffbc';
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(`RX LINE ${String(resolvedLines).padStart(3, '0')} · DEMOD`, crtW - 146, tagY + 9);
  }

  // CRT dark phosphor scanline grille overlay
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  for (let y = 1; y < crtH; y += 2) {
    ctx.fillRect(0, y, crtW, 1);
  }

  // Phosphor screen edge watermark (subtle when static, bright when locked)
  if (p < 0.16) {
    ctx.fillStyle = 'rgba(4, 16, 8, 0.82)';
    ctx.fillRect(crtW / 2 - 122, crtH / 2 - 22, 244, 44);
    ctx.strokeStyle = 'rgba(232, 93, 82, 0.88)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(crtW / 2 - 122, crtH / 2 - 22, 244, 44);
    ctx.fillStyle = '#ff9d94';
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO H-SYNC · HUNTING CARRIER', crtW / 2, crtH / 2);
    ctx.textAlign = 'left';
  }

  // Update side instrument panels & readouts
  drawSpectrum(p);
  drawScope(p);

  const lockPct = Math.round(4 + p * 95.8);
  const snr = (-4.2 + p * 32.6).toFixed(1);
  lockValEl.textContent = `${lockPct}%`;
  linesValEl.textContent = `${resolvedLines}/${totalLines}`;
  snrValEl.textContent = `${snr >= 0 ? '+' : ''}${snr} dB`;
  lockFillEl.style.width = `${Math.round(p * 100)}%`;

  if (p < 0.22) {
    instStateEl.textContent = 'NO SYNC';
    instStateEl.style.color = '#e85d52';
    instStateEl.style.borderColor = 'rgba(232, 93, 82, 0.55)';
    instStateEl.style.background = 'rgba(232, 93, 82, 0.12)';
    bezelLedEl.style.background = '#e85d52';
    bezelLedEl.style.boxShadow = '0 0 8px #e85d52';
    kickerDotEl.style.background = '#e85d52';
    kickerDotEl.style.boxShadow = '0 0 8px #e85d52';
    frameTagEl.textContent = 'SYNC: UNLOCKED · 15.734 kHz';
    setActiveStep(0);
  } else if (p < 0.85) {
    instStateEl.textContent = 'LOCKING';
    instStateEl.style.color = '#f0a84a';
    instStateEl.style.borderColor = 'rgba(240, 168, 74, 0.55)';
    instStateEl.style.background = 'rgba(240, 168, 74, 0.12)';
    bezelLedEl.style.background = '#f0a84a';
    bezelLedEl.style.boxShadow = '0 0 8px #f0a84a';
    kickerDotEl.style.background = '#f0a84a';
    kickerDotEl.style.boxShadow = '0 0 8px #f0a84a';
    frameTagEl.textContent = `SYNC: DEMOD · ${Math.round(p * 100)}% RASTER`;
    setActiveStep(1);
  } else {
    instStateEl.textContent = 'LOCKED';
    instStateEl.style.color = '#58f08f';
    instStateEl.style.borderColor = 'rgba(88, 240, 143, 0.55)';
    instStateEl.style.background = 'rgba(88, 240, 143, 0.12)';
    bezelLedEl.style.background = '#58f08f';
    bezelLedEl.style.boxShadow = '0 0 10px #58f08f';
    kickerDotEl.style.background = '#58f08f';
    kickerDotEl.style.boxShadow = '0 0 10px #58f08f';
    frameTagEl.textContent = 'SYNC: LOCKED · FRAME CAPTURED';
    setActiveStep(2);
  }
}

function setActiveStep(idx) {
  stepEls.forEach((el, i) => {
    el.classList.toggle('active', i === idx);
  });
}

buildStaticBuffer();
drawPlate(null);
render(0);

const photo = new Image();
photo.src = '/assets/depth-color.jpg';
photo.addEventListener('load', () => {
  drawPlate(photo);
  render(proxy.p);
});

const proxy = { p: 0 };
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
