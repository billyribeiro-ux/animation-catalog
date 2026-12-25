import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const WORD = 'CLEARED';
const BITS = WORD.split('').map((ch) => ch.charCodeAt(0).toString(2).padStart(7, '0'));
const HEX = WORD.split('').map((ch) => '0x' + ch.charCodeAt(0).toString(16).toUpperCase());
const SCRAMBLE = '01ABCDEF#/*=+-';

// Deterministic flux reversal pattern (76 reversals)
const FLUX_COUNT = 76;
const FLUX_POLARITY = Array.from({ length: FLUX_COUNT }, (_, i) => {
  const seed = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  const frac = seed - Math.floor(seed);
  return frac > 0.36 ? (i % 2 === 0 ? 1 : -1) : 0;
});
const FLUX_BITS = Array.from({ length: FLUX_COUNT }, (_, i) => {
  const chIdx = Math.min(WORD.length - 1, Math.floor((i / FLUX_COUNT) * WORD.length));
  const bIdx = i % 7;
  return BITS[chIdx][bIdx];
});

const wordRow = document.getElementById('word-row');
const scanLine = document.getElementById('scan-line');
const keycard = document.getElementById('keycard');
const stripeSheen = document.getElementById('stripe-sheen');
const headGap = document.getElementById('head-gap');
const headLed = document.getElementById('head-led');
const fluxGlow = document.getElementById('flux-glow');
const statusLed = document.getElementById('status-led');
const statusText = document.getElementById('status-text');
const parityBadge = document.getElementById('parity-badge');
const decodeCaption = document.getElementById('decode-caption');
const mFlips = document.getElementById('m-flips');
const mSpeed = document.getElementById('m-speed');
const mMv = document.getElementById('m-mv');
const progressFill = document.getElementById('progress-fill');
const arena = document.getElementById('reader-arena');
const canvas = document.getElementById('flux-canvas');
const ctx = canvas.getContext('2d');

const slots = WORD.split('').map((ch, i) => {
  const slot = document.createElement('div');
  slot.className = 'glyph-slot';

  const bitEl = document.createElement('div');
  bitEl.className = 'bit-tag';
  bitEl.textContent = '0000000';

  const glyphEl = document.createElement('div');
  glyphEl.className = 'glyph';
  glyphEl.textContent = ch;

  const hexEl = document.createElement('div');
  hexEl.className = 'hex-tag';
  hexEl.textContent = '0x--';

  slot.append(bitEl, glyphEl, hexEl);
  wordRow.appendChild(slot);
  return { slot, bitEl, glyphEl, hexEl, ch, bits: BITS[i], hex: HEX[i] };
});

let cw = 0;
let ch = 0;

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = Math.max(300, Math.round(rect.width));
  ch = Math.max(120, Math.round(rect.height));
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawFluxWave(swipeT, isLocked) {
  ctx.clearRect(0, 0, cw, ch);

  const midY = Math.round(ch * 0.56);
  const padX = 28;
  const innerW = cw - padX * 2;
  const headX = cw * 0.5;
  const amp = ch * 0.28;

  // Subtle graticule lines
  ctx.strokeStyle = 'rgba(242, 239, 231, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = padX; gx <= cw - padX; gx += innerW / 14) {
    ctx.moveTo(gx, 32);
    ctx.lineTo(gx, ch - 20);
  }
  ctx.moveTo(padX, midY - amp * 0.85);
  ctx.lineTo(cw - padX, midY - amp * 0.85);
  ctx.moveTo(padX, midY + amp * 0.85);
  ctx.lineTo(cw - padX, midY + amp * 0.85);
  ctx.stroke();

  // Baseline
  ctx.strokeStyle = 'rgba(242, 239, 231, 0.16)';
  ctx.beginPath();
  ctx.moveTo(padX, midY);
  ctx.lineTo(cw - padX, midY);
  ctx.stroke();

  // Center read-head marker line
  const activeHead = swipeT > 0.02 && swipeT < 0.98;
  ctx.save();
  ctx.strokeStyle = isLocked
    ? 'rgba(52, 240, 154, 0.45)'
    : activeHead
      ? 'rgba(61, 232, 255, 0.72)'
      : 'rgba(242, 239, 231, 0.18)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(headX, 28);
  ctx.lineTo(headX, ch - 14);
  ctx.stroke();
  ctx.restore();

  if (swipeT <= 0.01) {
    // Faint unaligned carrier noise when parked
    ctx.strokeStyle = 'rgba(242, 239, 231, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = padX; x <= cw - padX; x += 6) {
      const n = Math.sin(x * 0.09) * 1.4;
      if (x === padX) ctx.moveTo(x, midY + n);
      else ctx.lineTo(x, midY + n);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(242, 239, 231, 0.36)';
    ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NO FLUX DETECTED — CARRIER FLAT', headX, midY - 18);
    return;
  }

  // Head progress maps decoded region from left edge to right edge
  const decodedX = padX + innerW * swipeT;

  // Glow envelope around the read point during active swipe
  if (activeHead) {
    const pulseX = Math.max(padX, Math.min(cw - padX, decodedX));
    const grad = ctx.createRadialGradient(pulseX, midY, 4, pulseX, midY, 130);
    grad.addColorStop(0, 'rgba(61, 232, 255, 0.34)');
    grad.addColorStop(0.5, 'rgba(240, 173, 78, 0.10)');
    grad.addColorStop(1, 'rgba(61, 232, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(pulseX - 140, 22, 280, ch - 22);
  }

  // Draw F2F square/flux waveform up to decodedX
  const stepW = innerW / FLUX_COUNT;
  let state = 1;

  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < FLUX_COUNT; i++) {
    const x0 = padX + i * stepW;
    if (x0 > decodedX) break;
    const x1 = Math.min(decodedX, x0 + stepW);
    const xm = x0 + stepW * 0.5;
    const yPrev = midY - state * amp * 0.72;
    state = -state;
    const yNext = midY - state * amp * 0.72;

    if (i === 0) ctx.moveTo(x0, yPrev);
    else ctx.lineTo(x0, yPrev);
    ctx.lineTo(x0, yNext);

    if (FLUX_BITS[i] === '1' && xm < decodedX) {
      ctx.lineTo(xm, yNext);
      state = -state;
      ctx.lineTo(xm, midY - state * amp * 0.72);
    }
    ctx.lineTo(x1, midY - state * amp * 0.72);
  }
  ctx.strokeStyle = isLocked ? '#34f09a' : '#3de8ff';
  ctx.stroke();

  // Flux reversal voltage spikes near the head wavefront
  const activeCount = Math.floor(swipeT * FLUX_COUNT);
  for (let i = 0; i < activeCount; i++) {
    const x = padX + i * stepW;
    const distFromHead = Math.abs(x - decodedX);
    const nearHead = activeHead && distFromHead < innerW * 0.24;
    const intensity = nearHead ? 1 - distFromHead / (innerW * 0.24) : 0;

    if (intensity > 0.08) {
      const dir = i % 2 === 0 ? -1 : 1;
      const spikeH = amp * (0.45 + intensity * 0.75);
      ctx.strokeStyle = `rgba(240, 173, 78, ${(0.25 + intensity * 0.75).toFixed(2)})`;
      ctx.lineWidth = 1.5 + intensity * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, midY);
      ctx.lineTo(x, midY + dir * spikeH);
      ctx.stroke();
    }

    // Crisp decoded bit labels along bottom strip (spaced every 2nd bit for legibility)
    if (i % 2 === 0 && x < cw - padX - 8) {
      ctx.fillStyle = isLocked
        ? 'rgba(52, 240, 154, 0.78)'
        : intensity > 0.2
          ? '#f2efe7'
          : 'rgba(61, 232, 255, 0.62)';
      ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(FLUX_BITS[i], x + stepW * 0.5, ch - 8);
    }
  }

  // Live wavefront cursor dot
  if (activeHead) {
    ctx.fillStyle = '#f2efe7';
    ctx.beginPath();
    ctx.arc(decodedX, midY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3de8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(decodedX, midY, 9, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3de8ff';
    ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FLUX PULSE', Math.max(padX + 42, Math.min(cw - padX - 42, decodedX)), 22);
  }
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  // Smooth ease for card position across the slot
  const cardTravel = Math.max(0, Math.min(1, (clamped - 0.04) / 0.92));
  const arenaW = arena.clientWidth || 1180;
  const cardW = keycard.offsetWidth || 264;
  const startX = 18;
  const endX = Math.max(startX, arenaW - cardW - 18);
  const cardX = startX + (endX - startX) * cardTravel;
  keycard.style.transform = `translate3d(${cardX.toFixed(1)}px, 0, 0)`;

  // Swipe region is when card stripe physically overlaps center read head
  const cardCenter = cardX + cardW * 0.5;
  const headCenter = arenaW * 0.5;
  const halfOverlap = cardW * 0.5 + 14;
  const overlap = Math.max(0, 1 - Math.abs(cardCenter - headCenter) / halfOverlap);
  const swipeT = Math.max(0, Math.min(1, (clamped - 0.08) / 0.80));
  const isLocked = clamped >= 0.92;
  const isReading = clamped > 0.06 && !isLocked;

  // Magnetic sheen traveling across stripe as it passes the head
  const sheenOffset = ((headCenter - cardX) / cardW) * 100 - 50;
  stripeSheen.style.opacity = isReading ? (0.35 + overlap * 0.65).toFixed(2) : '0';
  stripeSheen.style.transform = `translateX(${sheenOffset.toFixed(1)}%)`;

  // Read head glow & slit intensity
  const glowPower = isLocked ? 0.28 : overlap * 0.95;
  fluxGlow.style.opacity = glowPower.toFixed(2);
  headGap.style.opacity = isLocked ? '0.9' : (0.25 + overlap * 0.75).toFixed(2);
  headGap.style.background = isLocked ? '#34f09a' : '#3de8ff';
  headGap.style.boxShadow = isLocked
    ? '0 0 16px rgba(52, 240, 154, 0.9)'
    : `0 0 ${(10 + overlap * 18).toFixed(0)}px rgba(61, 232, 255, 0.95)`;

  const ledColor = isLocked ? '#34f09a' : isReading ? '#3de8ff' : '#f0ad4e';
  headLed.style.background = ledColor;
  headLed.style.boxShadow = `0 0 10px ${ledColor}`;
  statusLed.style.background = ledColor;
  statusLed.style.boxShadow = `0 0 10px ${ledColor}`;

  // Status text & captions
  if (isLocked) {
    statusText.textContent = 'Parity OK · Decoded';
    parityBadge.textContent = 'LRC 0x5E Match';
    parityBadge.style.color = '#34f09a';
    decodeCaption.textContent =
      'All 76 flux reversals resolved into odd-parity symbols; the headline locks clean behind the head.';
  } else if (isReading) {
    const pct = Math.round(swipeT * 100);
    statusText.textContent = `Reading · ${pct}% Track`;
    parityBadge.textContent = 'Decoding Stream…';
    parityBadge.style.color = '#3de8ff';
    decodeCaption.textContent =
      'Each polarity reversal induces a voltage spike in the pickup coil, flipping raw bits into characters.';
  } else {
    statusText.textContent = 'Standby · Card Parked';
    parityBadge.textContent = 'LRC Pending';
    parityBadge.style.color = '';
    decodeCaption.textContent =
      'Iron-oxide domains rest unaligned to the pickup coil until the stripe crosses the head gap.';
  }

  // Decode each glyph sequentially across swipeT
  const wordProgress = swipeT * slots.length;
  scanLine.style.opacity = isReading ? '1' : '0';
  scanLine.style.left = `${(Math.min(1, swipeT) * 100).toFixed(2)}%`;

  slots.forEach((s, idx) => {
    const local = wordProgress - idx;
    if (local >= 0.85 || isLocked) {
      s.glyphEl.textContent = s.ch;
      s.glyphEl.style.color = '#f2efe7';
      s.glyphEl.style.textShadow = isLocked
        ? '0 0 26px rgba(52, 240, 154, 0.24)'
        : '0 0 18px rgba(61, 232, 255, 0.22)';
      s.bitEl.textContent = s.bits;
      s.bitEl.style.color = isLocked ? '#34f09a' : '#3de8ff';
      s.hexEl.textContent = s.hex;
      s.hexEl.style.color = isLocked ? 'rgba(52, 240, 154, 0.8)' : 'rgba(242, 239, 231, 0.6)';
      s.slot.style.borderBottomColor = isLocked ? '#34f09a' : '#3de8ff';
    } else if (isReading && local > -0.15) {
      const k = Math.floor(clamped * 95 + idx * 7) % SCRAMBLE.length;
      s.glyphEl.textContent = SCRAMBLE[k];
      s.glyphEl.style.color = '#3de8ff';
      s.glyphEl.style.textShadow = '0 0 24px rgba(61, 232, 255, 0.85)';
      const flickBits = s.bits
        .split('')
        .map((b, bi) => (((Math.floor(clamped * 120) + bi + idx) % 3 === 0) ? (b === '1' ? '0' : '1') : b))
        .join('');
      s.bitEl.textContent = flickBits;
      s.bitEl.style.color = '#f0ad4e';
      s.hexEl.textContent = '0x' + ((idx * 17 + Math.floor(clamped * 255)) & 0x7f).toString(16).toUpperCase().padStart(2, '0');
      s.hexEl.style.color = '#f0ad4e';
      s.slot.style.borderBottomColor = '#f0ad4e';
    } else {
      s.glyphEl.textContent = s.ch;
      s.glyphEl.style.color = 'rgba(242, 239, 231, 0.11)';
      s.glyphEl.style.textShadow = 'none';
      s.bitEl.textContent = '0000000';
      s.bitEl.style.color = 'rgba(242, 239, 231, 0.28)';
      s.hexEl.textContent = '0x--';
      s.hexEl.style.color = 'rgba(242, 239, 231, 0.22)';
      s.slot.style.borderBottomColor = 'rgba(242, 239, 231, 0.12)';
    }
  });

  // Live telemetry
  const flips = Math.round(swipeT * FLUX_COUNT);
  const speed = isReading ? 3.2 + Math.sin(swipeT * Math.PI) * 5.8 : 0;
  const mv = isReading ? 18 + Math.sin(swipeT * Math.PI) * 64 : isLocked ? 0.2 : 0;
  mFlips.textContent = `${String(flips).padStart(2, '0')} / ${FLUX_COUNT}`;
  mSpeed.textContent = `${speed.toFixed(1)} ips`;
  mMv.textContent = `${mv.toFixed(1)} mV`;
  progressFill.style.width = `${(clamped * 100).toFixed(1)}%`;

  drawFluxWave(swipeT, isLocked);
}

resizeCanvas();
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => {
  resizeCanvas();
  render(reduced ? 1 : ScrollTrigger.getAll()[0]?.progress ?? 0);
});
