/**
 * Ocean waves and shore break.
 *
 * Pure clock-driven aerial shoreline simulation: staggered ocean swells roll diagonally from
 * deep water onto a curved warm sandy beach, steepen and break into frothy foam crests, surge
 * up the wet sand as a translucent swash sheet, and drain back in lacy backwash.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_PERIOD = 5.4; // seconds for one full swell-break-swash-backwash cycle
const WAVE_COUNT = 3; // overlapping wave trains active across the shelf and shore
const CURVE_SAMPLES = 80; // vertices along each shoreline & wave ribbon
const FOAM_CLUSTERS = 110; // layered organic pre-baked foam puffs along a breaking crest
const SWASH_REACH = 0.23; // normalized beach distance covered by maximum swash run-up
const SWELL_ANGLE = -0.34; // radians tilting the shoreline diagonally across the frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let sandCanvas = null;

// Pre-allocated curve vertex buffers to avoid per-frame allocations.
const leadX = new Float32Array(CURVE_SAMPLES);
const leadY = new Float32Array(CURVE_SAMPLES);
const backX = new Float32Array(CURVE_SAMPLES);
const backY = new Float32Array(CURVE_SAMPLES);

// Pre-bake soft organic foam puff sprite once.
function makeFoamSprite(size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, size * 0.05, h, h, h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.5, 'rgba(232, 248, 250, 0.42)');
  grad.addColorStop(1, 'rgba(210, 238, 244, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}
const foamSprite = makeFoamSprite(64);

function shoreNoise(u, phase) {
  return (
    Math.sin(u * Math.PI * 3.1 + phase) * 16 +
    Math.sin(u * Math.PI * 7.4 - phase * 1.3) * 7 +
    Math.cos(u * Math.PI * 14.0 + phase * 0.7) * 3
  );
}

// Convert beach coordinates (u along-shore, depth d from 0 = deep sea top-left to 1 = dry sand bottom-right).
function beachToScreen(u, d, wobble = 0) {
  const nx = Math.cos(SWELL_ANGLE + Math.PI * 0.5);
  const ny = Math.sin(SWELL_ANGLE + Math.PI * 0.5);
  const span = Math.hypot(width, height) * 0.88;
  const along = Math.hypot(width, height) * 1.15;
  const offset = (d - 0.5) * span + wobble * scale;
  return {
    x: width * 0.5 + (u - 0.5) * Math.cos(SWELL_ANGLE) * along + nx * offset,
    y: height * 0.5 + (u - 0.5) * Math.sin(SWELL_ANGLE) * along + ny * offset,
  };
}

function buildSandLayer() {
  sandCanvas = document.createElement('canvas');
  sandCanvas.width = Math.round(width * DPR);
  sandCanvas.height = Math.round(height * DPR);
  const g = sandCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Deep ocean through luminous turquoise shallows onto warm wet and dry coastal sand.
  const p0 = beachToScreen(0.5, 0.0);
  const p1 = beachToScreen(0.5, 1.0);
  const grad = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
  grad.addColorStop(0.0, '#071b29');
  grad.addColorStop(0.28, '#0d364a');
  grad.addColorStop(0.46, '#186277');
  grad.addColorStop(0.57, '#34939e');
  grad.addColorStop(0.64, '#79a8a2');
  grad.addColorStop(0.68, '#9d8a6d'); // saturated wet sand swash zone
  grad.addColorStop(0.79, '#c9b492'); // damp mid beach
  grad.addColorStop(0.92, '#dfcea9'); // warm dry sand
  grad.addColorStop(1.0, '#e8dac0');
  g.fillStyle = grad;
  g.fillRect(0, 0, width, height);

  // Subtle natural beach contour striations & dry sand grain on the lower-right shore.
  let s = 1337;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 2200; i++) {
    const u = -0.1 + r() * 1.2;
    const d = 0.66 + r() * 0.4;
    const p = beachToScreen(u, d);
    g.fillStyle = r() > 0.5 ? 'rgba(255, 249, 236, 0.22)' : 'rgba(112, 92, 66, 0.16)';
    g.fillRect(p.x, p.y, 1.7 * scale, 1.7 * scale);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
  buildSandLayer();
}

// Cross-shore progression d(phase) for phase in [0, 1):
// 0.00..0.44: deep swell rolling in toward shoaling bar (d: 0.06 -> 0.55)
// 0.44..0.74: breaking curl and surging swash rushing up the golden sand (d: 0.55 -> 0.78)
// 0.74..1.00: gravity backwash draining back down the wet beach (d: 0.78 -> 0.60)
function waveState(phase) {
  if (phase < 0.44) {
    const t = phase / 0.44;
    return {
      d: 0.06 + t * 0.49,
      breakIntensity: Math.max(0, (t - 0.64) / 0.36),
      swashAlpha: 0,
      receding: false,
    };
  }
  if (phase < 0.74) {
    const t = (phase - 0.44) / 0.3;
    const ease = 1 - Math.pow(1 - t, 2.3);
    return {
      d: 0.55 + ease * SWASH_REACH,
      breakIntensity: Math.max(0.22, 1 - t * 0.68),
      swashAlpha: 0.52 + (1 - t) * 0.38,
      receding: false,
    };
  }
  const t = (phase - 0.74) / 0.26;
  const ease = t * t * (3 - 2 * t);
  return {
    d: 0.55 + SWASH_REACH - ease * (SWASH_REACH * 0.78),
    breakIntensity: (1 - t) * 0.28,
    swashAlpha: (1 - t) * 0.48,
    receding: true,
  };
}

function drawWaveTrain(phase, trainIndex, time) {
  const st = waveState(phase);
  const wobblePhase = trainIndex * 2.1 + time * 0.68;
  const ribbonThickness = st.receding ? 0.075 : 0.095 + st.breakIntensity * 0.045;

  for (let i = 0; i < CURVE_SAMPLES; i++) {
    const u = -0.14 + (i / (CURVE_SAMPLES - 1)) * 1.28;
    const w = shoreNoise(u, wobblePhase) * (0.4 + st.breakIntensity * 0.75);
    const pLead = beachToScreen(u, st.d, w);
    leadX[i] = pLead.x;
    leadY[i] = pLead.y;

    const pBack = beachToScreen(u, st.d - ribbonThickness, w * 0.45);
    backX[i] = pBack.x;
    backY[i] = pBack.y;
  }

  // 1. Translucent swell body / turquoise swash sheet over sand.
  ctx.beginPath();
  for (let i = 0; i < CURVE_SAMPLES; i++) {
    if (i === 0) ctx.moveTo(leadX[i], leadY[i]);
    else ctx.lineTo(leadX[i], leadY[i]);
  }
  for (let i = CURVE_SAMPLES - 1; i >= 0; i--) {
    ctx.lineTo(backX[i], backY[i]);
  }
  ctx.closePath();

  if (phase < 0.44) {
    const crestAlpha = 0.26 + (phase / 0.44) * 0.36;
    ctx.fillStyle = `rgba(38, 134, 156, ${crestAlpha})`;
    ctx.fill();
  } else {
    const alpha = st.receding ? st.swashAlpha * 0.44 : st.swashAlpha * 0.64;
    ctx.fillStyle = `rgba(58, 158, 168, ${alpha})`;
    ctx.fill();
  }

  // 2. Dark wave trough shadow just behind a deep incoming swell crest.
  if (phase < 0.56) {
    ctx.beginPath();
    for (let i = 0; i < CURVE_SAMPLES; i++) {
      if (i === 0) ctx.moveTo(backX[i], backY[i]);
      else ctx.lineTo(backX[i], backY[i]);
    }
    ctx.strokeStyle = `rgba(5, 22, 34, ${0.34 * (1 - phase)})`;
    ctx.lineWidth = 10 * scale;
    ctx.stroke();
  }

  // 3. Breaking whitewater ribbon & feathered surf foam.
  const foamStrength = phase < 0.32 ? (phase / 0.32) * 0.22 : Math.max(st.breakIntensity, st.swashAlpha * 0.85);
  if (foamStrength > 0.04) {
    // Broad soft whitewater surf band right behind the leading lip.
    ctx.beginPath();
    for (let i = 0; i < CURVE_SAMPLES; i++) {
      const fx = leadX[i] * 0.84 + backX[i] * 0.16;
      const fy = leadY[i] * 0.84 + backY[i] * 0.16;
      if (i === 0) ctx.moveTo(fx, fy);
      else ctx.lineTo(fx, fy);
    }
    ctx.strokeStyle = `rgba(232, 248, 250, ${foamStrength * (st.receding ? 0.34 : 0.62)})`;
    ctx.lineWidth = (8 + st.breakIntensity * 18) * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Overlapping organic foam texture puffs merged continuously into the surf band.
    for (let f = 0; f < FOAM_CLUSTERS; f++) {
      const t = f / (FOAM_CLUSTERS - 1);
      const idx = Math.min(CURVE_SAMPLES - 1, Math.floor(t * (CURVE_SAMPLES - 1)));
      const jitter = Math.sin(f * 5.3 + trainIndex * 4.1 + time * 1.9);
      const spread = 0.08 + ((f * 37) % 100) / 100 * (st.receding ? 0.35 : 0.52);
      const puffR = (9 + st.breakIntensity * 15 + jitter * 4) * scale;
      const fx = leadX[idx] * (1 - spread) + backX[idx] * spread;
      const fy = leadY[idx] * (1 - spread) + backY[idx] * spread;
      ctx.globalAlpha = foamStrength * (st.receding ? 0.18 : 0.36) * (1 - spread * 0.6);
      ctx.drawImage(foamSprite, fx - puffR, fy - puffR, puffR * 2, puffR * 2);
    }
    ctx.globalAlpha = 1;

    // Crisp lacy scalloped leading foam rim where water meets sand.
    ctx.beginPath();
    for (let i = 0; i < CURVE_SAMPLES; i++) {
      if (i === 0) ctx.moveTo(leadX[i], leadY[i]);
      else ctx.lineTo(leadX[i], leadY[i]);
    }
    ctx.strokeStyle = `rgba(252, 254, 255, ${Math.min(0.95, foamStrength * 1.15)})`;
    ctx.lineWidth = (2.4 + st.breakIntensity * 4.2) * scale;
    ctx.stroke();

    // Trailing delicate lacy backwash webbing across the wet sand.
    if (phase > 0.45) {
      ctx.globalAlpha = foamStrength * 0.42;
      ctx.strokeStyle = '#f2fafb';
      ctx.lineWidth = 1.4 * scale;
      ctx.setLineDash([7 * scale, 10 * scale]);
      ctx.lineDashOffset = -time * 16 * scale + trainIndex * 22;
      ctx.beginPath();
      for (let i = 0; i < CURVE_SAMPLES; i++) {
        const mx = leadX[i] * 0.58 + backX[i] * 0.42;
        const my = leadY[i] * 0.58 + backY[i] * 0.42;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
}

function render(time) {
  ctx.drawImage(sandCanvas, 0, 0, width, height);

  // Subtle sunlit surface ripples in the deep water upper-left zone.
  ctx.strokeStyle = 'rgba(176, 232, 240, 0.12)';
  ctx.lineWidth = 1.4 * scale;
  for (let c = 0; c < 10; c++) {
    const d = 0.06 + c * 0.044 + Math.sin(time * 0.9 + c) * 0.01;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const u = -0.1 + (i / 23) * 1.2;
      const p = beachToScreen(u, d, Math.sin(u * 13 + time * 1.5 + c) * 9);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  // Older receding swash sits under fresher incoming breaking waves.
  const trains = [];
  for (let w = 0; w < WAVE_COUNT; w++) {
    const phase = ((time / WAVE_PERIOD) + w / WAVE_COUNT + 0.16) % 1;
    trains.push({ phase, index: w });
  }
  trains.sort((a, b) => b.phase - a.phase);

  for (let i = 0; i < trains.length; i++) {
    drawWaveTrain(trains[i].phase, trains[i].index, time);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
