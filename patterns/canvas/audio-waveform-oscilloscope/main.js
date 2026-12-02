/**
 * Audio waveform oscilloscope: a dual-channel phosphor CRT oscilloscope rendering
 * real-time harmonic synth waveforms with calibrated graticule and multi-echo persistence glow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SAMPLES = 240; // horizontal waveform sample points per sweep
const PERSISTENCE = 6; // phosphor afterimage echo traces per channel
const CH1_COLOR = '#42f598'; // Channel 1 emerald phosphor
const CH2_COLOR = '#ffb648'; // Channel 2 warm amber phosphor
const GRID_DIVS_X = 10; // graticule horizontal divisions
const GRID_DIVS_Y = 8; // graticule vertical divisions
const SWEEP_SPEED = 2.8; // harmonic phase velocity (rad/s)
const PAGE_BG = '#070b09';
const SCREEN_BG = '#050e0a';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chAEl = document.querySelector('[data-cha]');
const chBEl = document.querySelector('[data-chb]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scope = { x: 520, y: 80, w: 690, h: 560, header: 38, footer: 32 };

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 920;
  const padX = Math.round(width * 0.05);
  const padY = Math.round(height * 0.1);
  const sx = wide ? Math.round(width * 0.43) : padX;
  const sw = width - sx - padX;
  const sh = height - padY * 2;
  scope = { x: sx, y: padY, w: sw, h: sh, header: 38, footer: 32 };
}

function sampleChannel1(u, t) {
  const fm = Math.sin(u * Math.PI * 4 - t * 1.4) * (1.2 + 0.7 * Math.sin(t * 0.9));
  const fundamental = Math.sin(u * Math.PI * 6 + t * SWEEP_SPEED + fm);
  const third = 0.34 * Math.sin(u * Math.PI * 18 - t * SWEEP_SPEED * 1.6);
  const fifth = 0.16 * Math.cos(u * Math.PI * 30 + t * 4.2);
  // Subtle Hann-like windowing near the edges keeps trigger lock visually clean.
  const env = 0.72 + 0.28 * Math.sin(u * Math.PI);
  return (fundamental * 0.68 + third + fifth) * env;
}

function sampleChannel2(u, t) {
  const detune = 0.5 * Math.sin(t * 1.3);
  const carrier = Math.sin(u * Math.PI * (8 + detune) - t * SWEEP_SPEED * 1.15);
  const mod = Math.sin(u * Math.PI * 2.5 + t * 1.85);
  const overtone = 0.28 * Math.sin(u * Math.PI * 14 + t * 3.4);
  return (carrier * (0.45 + 0.42 * mod) + overtone) * 0.92;
}

function traceWave(sampler, t, color, plotX, plotY, plotW, plotH, baselineRatio, ampScale) {
  const baseY = plotY + plotH * baselineRatio;
  const amp = plotH * ampScale;

  // Draw phosphor persistence echoes (older timestamps first, wider & dimmer).
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let echo = PERSISTENCE; echo >= 0; echo--) {
    const dt = echo * 0.055;
    const te = t - dt;
    const isCore = echo === 0;

    ctx.beginPath();
    for (let i = 0; i <= SAMPLES; i++) {
      const u = i / SAMPLES;
      const px = plotX + u * plotW;
      const py = baseY - sampler(u, te) * amp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }

    if (isCore) {
      // Soft bloom pass under the crisp phosphor core.
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 7.5;
      ctx.stroke();

      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Hot inner white filament.
      ctx.strokeStyle = '#f2fff7';
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    } else {
      const decay = 1 - echo / (PERSISTENCE + 1);
      ctx.strokeStyle = color;
      ctx.globalAlpha = decay * decay * 0.22;
      ctx.lineWidth = 1.6 + echo * 0.55;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawInstrumentFrame(now) {
  const { x, y, w, h, header, footer } = scope;
  const plotX = x + 14;
  const plotY = y + header + 10;
  const plotW = w - 28;
  const plotH = h - header - footer - 20;

  // Outer instrument bezel.
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = '#0d1410';
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 195, 158, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Inner CRT screen recess.
  ctx.beginPath();
  ctx.roundRect(plotX, plotY, plotW, plotH, 8);
  ctx.fillStyle = SCREEN_BG;
  ctx.fill();
  ctx.strokeStyle = 'rgba(66, 245, 152, 0.16)';
  ctx.stroke();

  // Header status strip.
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6f917d';
  ctx.fillText('TIMEBASE 2.0ms/DIV · TRIG AUTO', x + 18, y + header * 0.55);

  ctx.textAlign = 'right';
  ctx.fillStyle = CH1_COLOR;
  ctx.fillText('● ACQ RUN', x + w - 18, y + header * 0.55);

  // Calibrated oscilloscope graticule clipped to CRT screen.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(plotX, plotY, plotW, plotH, 8);
  ctx.clip();

  const stepX = plotW / GRID_DIVS_X;
  const stepY = plotH / GRID_DIVS_Y;

  ctx.strokeStyle = 'rgba(66, 245, 152, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < GRID_DIVS_X; i++) {
    const gx = Math.round(plotX + i * stepX) + 0.5;
    ctx.moveTo(gx, plotY);
    ctx.lineTo(gx, plotY + plotH);
  }
  for (let j = 1; j < GRID_DIVS_Y; j++) {
    const gy = Math.round(plotY + j * stepY) + 0.5;
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
  }
  ctx.stroke();

  // Center crosshair axes with subdivision ticks.
  const midX = Math.round(plotX + plotW / 2) + 0.5;
  const midY = Math.round(plotY + plotH / 2) + 0.5;
  ctx.strokeStyle = 'rgba(66, 245, 152, 0.22)';
  ctx.beginPath();
  ctx.moveTo(plotX, midY);
  ctx.lineTo(plotX + plotW, midY);
  ctx.moveTo(midX, plotY);
  ctx.lineTo(midX, plotY + plotH);
  for (let i = 0; i <= GRID_DIVS_X * 5; i++) {
    const tx = plotX + (i / (GRID_DIVS_X * 5)) * plotW;
    ctx.moveTo(tx, midY - 3);
    ctx.lineTo(tx, midY + 3);
  }
  for (let j = 0; j <= GRID_DIVS_Y * 5; j++) {
    const ty = plotY + (j / (GRID_DIVS_Y * 5)) * plotH;
    ctx.moveTo(midX - 3, ty);
    ctx.lineTo(midX + 3, ty);
  }
  ctx.stroke();

  // Render dual phosphor channels.
  traceWave(sampleChannel2, now, CH2_COLOR, plotX, plotY, plotW, plotH, 0.58, 0.27);
  traceWave(sampleChannel1, now, CH1_COLOR, plotX, plotY, plotW, plotH, 0.42, 0.28);

  // Subtle CRT scanline sheen.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let sy = plotY; sy < plotY + plotH; sy += 4) {
    ctx.fillRect(plotX, sy, plotW, 1);
  }
  ctx.restore();

  // Footer telemetry readout.
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = CH1_COLOR;
  ctx.fillText('CH1  1.0V/div', x + 18, y + h - footer * 0.5);
  ctx.fillStyle = CH2_COLOR;
  ctx.fillText('CH2  0.5V/div', x + 145, y + h - footer * 0.5);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#739180';
  const phaseDeg = Math.round(((now * 140) % 360));
  ctx.fillText(`ΔΦ ${String(phaseDeg).padStart(3, '0')}°  ·  SR 48.0kHz`, x + w - 18, y + h - footer * 0.5);
}

function render(now) {
  ctx.fillStyle = PAGE_BG;
  ctx.fillRect(0, 0, width, height);
  drawInstrumentFrame(now);

  const fA = 220 + Math.sin(now * 0.9) * 14.5;
  const fB = 330 + Math.cos(now * 1.3) * 22.0;
  chAEl.textContent = `${fA.toFixed(1)} Hz`;
  chBEl.textContent = `${fB.toFixed(1)} Hz`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
