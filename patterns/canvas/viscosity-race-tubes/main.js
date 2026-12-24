/**
 * Viscosity Race Tubes.
 *
 * Three graduated glass tubes hold water, olive oil and amber honey above a unified
 * stopwatch strip. Clicking the release button drops three identical steel marbles
 * together; each descends under analytical Stokes drag (exponential approach to terminal
 * velocity), raising a fluid wake and locking its own tabular timer as it settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TUBES = [
  {
    id: 'water',
    label: 'Water',
    viscosity: '1 mPa·s',
    arrivalSec: 0.54,
    tauSec: 0.14,
    fillTop: '#d7edf4',
    fillMid: '#b5dce9',
    fillBot: '#8ec4d6',
    meniscus: '#eef8fb',
    wakeColor: 'rgba(255, 255, 255, 0.72)',
    accent: '#2c7a94',
  },
  {
    id: 'oil',
    label: 'Olive Oil',
    viscosity: '84 mPa·s',
    arrivalSec: 1.38,
    tauSec: 0.18,
    fillTop: '#c8c44d',
    fillMid: '#aba630',
    fillBot: '#88831f',
    meniscus: '#e1dd7a',
    wakeColor: 'rgba(246, 241, 176, 0.52)',
    accent: '#787318',
  },
  {
    id: 'honey',
    label: 'Amber Honey',
    viscosity: '2,400 mPa·s',
    arrivalSec: 1.96,
    tauSec: 0.08,
    fillTop: '#e38d24',
    fillMid: '#c96f10',
    fillBot: '#994c08',
    meniscus: '#f6bc5e',
    wakeColor: 'rgba(255, 224, 158, 0.45)',
    accent: '#b45a0a',
  },
];
const INK = '#191714';
const PAPER = '#f5f0e4';
const MARBLE_RADIUS_RATIO = 0.25; // marble radius relative to tube inner width
const GRAVITY_BOUNCE = 0.018; // subtle damped cushion compression on landing
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dropBtn = document.querySelector('[data-drop]');
const btnLabel = document.querySelector('[data-btn-label]');
const statusEl = document.querySelector('[data-status]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 0;
let height = 0;

// Deterministic bubbles per tube for subtle fluid texture
const bubbles = TUBES.map((_, ti) => {
  let seed = 101 + ti * 73;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 12 }, () => ({
    rx: (rnd() - 0.5) * 0.72,
    ry: 0.08 + rnd() * 0.84,
    r: 1.6 + rnd() * 2.8,
    phase: rnd() * Math.PI * 2,
  }));
});

let state = 'ready'; // 'ready' | 'dropping' | 'done'
let dropStartMs = 0;
let rafId = 0;

// Analytical Stokes drag normalized to reach 1.0 at t = arrivalSec
function stokesProgress(tSec, arrivalSec, tauSec) {
  if (tSec <= 0) return 0;
  if (tSec >= arrivalSec) return 1;
  const denom = arrivalSec - tauSec * (1 - Math.exp(-arrivalSec / tauSec));
  const numer = tSec - tauSec * (1 - Math.exp(-tSec / tauSec));
  return Math.max(0, Math.min(1, numer / denom));
}

function stokesSpeed(tSec, arrivalSec, tauSec) {
  if (tSec <= 0 || tSec >= arrivalSec) return 0;
  const denom = arrivalSec - tauSec * (1 - Math.exp(-arrivalSec / tauSec));
  return (1 - Math.exp(-tSec / tauSec)) / denom;
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render(performance.now());
}

function drawRoundedRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawMarble(cx, cy, r) {
  // Subtle drop shadow
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 3, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25, 23, 20, 0.22)';
  ctx.fill();

  // Brushed steel sphere
  const grad = ctx.createRadialGradient(
    cx - r * 0.34,
    cy - r * 0.34,
    r * 0.1,
    cx,
    cy,
    r
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, '#cfd5dd');
  grad.addColorStop(0.68, '#6f7782');
  grad.addColorStop(1, '#2f343b');

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp ink outline
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Specular glint
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy - r * 0.32, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();
  ctx.restore();
}

function render(nowMs) {
  ctx.clearRect(0, 0, width, height);

  // Subtle lab-grid paper backdrop
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.055)';
  ctx.lineWidth = 1;
  const grid = 36;
  ctx.beginPath();
  for (let gx = grid; gx < width; gx += grid) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = grid; gy < height; gy += grid) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();
  ctx.restore();

  // Compute stage geometry on the right side (leaves left 43% clear for editorial copy)
  const stageLeft = width > 960 ? width * 0.44 : width * 0.06;
  const stageRight = width * 0.945;
  const stageW = Math.max(260, stageRight - stageLeft);
  const topY = height * 0.11;
  const stripH = Math.max(82, height * 0.135);
  const stripY = height - stripH - height * 0.055;
  const tubeBottom = stripY - 18;
  const tubeTop = topY + 46;
  const tubeH = Math.max(160, tubeBottom - tubeTop);

  const colGap = Math.min(44, stageW * 0.075);
  const tubeW = Math.min(126, (stageW - colGap * 2 - 48) / 3);
  const totalTubesW = tubeW * 3 + colGap * 2;
  const startX = stageLeft + (stageW - totalTubesW) / 2;

  const elapsedSec =
    state === 'ready'
      ? 0
      : state === 'done'
        ? TUBES[2].arrivalSec + 0.5
        : Math.max(0, (nowMs - dropStartMs) / 1000);

  // Check completion
  const maxArrival = TUBES[TUBES.length - 1].arrivalSec;
  if (state === 'dropping' && elapsedSec >= maxArrival) {
    state = 'done';
    btnLabel.textContent = 'Drop again';
    statusEl.textContent = 'All 3 settled';
  } else if (state === 'dropping') {
    const settledCount = TUBES.filter((t) => elapsedSec >= t.arrivalSec).length;
    statusEl.textContent =
      settledCount === 0
        ? `Falling · ${elapsedSec.toFixed(2)} s`
        : `${settledCount}/3 settled · ${elapsedSec.toFixed(2)} s`;
  }

  // Draw brass-and-ink apparatus frame (vertical stand rods + top release bar)
  const railX1 = startX - 24;
  const railX2 = startX + totalTubesW + 24;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  // Side stand posts
  ctx.beginPath();
  ctx.moveTo(railX1 + 8, topY - 8);
  ctx.lineTo(railX1 + 8, stripY);
  ctx.moveTo(railX2 - 8, topY - 8);
  ctx.lineTo(railX2 - 8, stripY);
  ctx.stroke();

  // Top release crossbar
  drawRoundedRect(railX1, topY - 12, railX2 - railX1, 18, 5);
  ctx.fillStyle = '#e7dcc5';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Depth ruler ticks on left stand post
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#6c6457';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const ty = tubeTop + 34 + frac * (tubeH - 54);
    ctx.beginPath();
    ctx.moveTo(railX1 + 2, ty);
    ctx.lineTo(railX1 + 14, ty);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillText(`${i * 10} cm`, railX1 - 4, ty);
  }
  ctx.restore();

  const fluidTopOffset = 34;
  const fluidY = tubeTop + fluidTopOffset;
  const fluidH = tubeBottom - fluidY;
  const marbleR = Math.max(11, Math.min(20, tubeW * MARBLE_RADIUS_RATIO));
  const lipY = tubeTop + 14;
  const restY = tubeBottom - marbleR - 7;

  // Draw each tube
  TUBES.forEach((tube, idx) => {
    const tx = startX + idx * (tubeW + colGap);
    const cx = tx + tubeW / 2;

    const prog = stokesProgress(elapsedSec, tube.arrivalSec, tube.tauSec);
    const speed = stokesSpeed(elapsedSec, tube.arrivalSec, tube.tauSec);
    const settled = elapsedSec >= tube.arrivalSec && state !== 'ready';

    // Marble Y coordinate with tiny cushion settle at arrival
    let marbleY = lipY;
    if (state !== 'ready') {
      const travel = restY - lipY;
      marbleY = lipY + prog * travel;
      if (settled) {
        const dtLand = elapsedSec - tube.arrivalSec;
        const bounce =
          Math.exp(-dtLand * 14) * Math.sin(dtLand * 24) * travel * GRAVITY_BOUNCE;
        marbleY = restY - Math.abs(bounce);
      }
    }

    // Release claw jaws (open once dropped)
    const clawOpen = state === 'ready' ? 0 : Math.min(1, elapsedSec * 9);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    const spread = marbleR * 0.82 + clawOpen * (marbleR * 0.95);
    ctx.beginPath();
    ctx.moveTo(cx - spread * 0.65, topY + 6);
    ctx.lineTo(cx - spread, lipY + 4);
    ctx.moveTo(cx + spread * 0.65, topY + 6);
    ctx.lineTo(cx + spread, lipY + 4);
    ctx.stroke();
    ctx.restore();

    // Tube glass interior clip
    ctx.save();
    drawRoundedRect(tx, tubeTop, tubeW, tubeH, 14);
    ctx.fillStyle = '#fbf9f4';
    ctx.fill();
    ctx.clip();

    // Fluid column gradient
    const fGrad = ctx.createLinearGradient(tx, fluidY, tx + tubeW, fluidY);
    fGrad.addColorStop(0, tube.fillBot);
    fGrad.addColorStop(0.28, tube.fillMid);
    fGrad.addColorStop(0.68, tube.fillTop);
    fGrad.addColorStop(1, tube.fillMid);
    ctx.fillStyle = fGrad;

    // Surface ripple when marble plunges through meniscus
    const plungeWave =
      state !== 'ready' && elapsedSec < 0.75
        ? Math.sin(elapsedSec * 22) * Math.exp(-elapsedSec * 4.5) * (idx === 0 ? 7 : idx === 1 ? 4 : 2)
        : 0;

    ctx.beginPath();
    ctx.moveTo(tx, fluidY + plungeWave);
    ctx.quadraticCurveTo(cx, fluidY + 7 - plungeWave * 1.4, tx + tubeW, fluidY + plungeWave);
    ctx.lineTo(tx + tubeW, tubeBottom);
    ctx.lineTo(tx, tubeBottom);
    ctx.closePath();
    ctx.fill();

    // Meniscus highlight band
    ctx.beginPath();
    ctx.moveTo(tx + 2, fluidY + plungeWave);
    ctx.quadraticCurveTo(cx, fluidY + 7 - plungeWave * 1.4, tx + tubeW - 2, fluidY + plungeWave);
    ctx.lineWidth = 3;
    ctx.strokeStyle = tube.meniscus;
    ctx.stroke();

    // Subtle suspended bubbles inside fluid
    const tSec = nowMs / 1000;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    bubbles[idx].forEach((b) => {
      const bx = cx + b.rx * (tubeW * 0.44);
      const drift = Math.sin(tSec * 1.2 + b.phase) * 1.5;
      const by = fluidY + b.ry * (fluidH - 20) + drift;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Viscous wake behind descending marble
    if (state !== 'ready' && marbleY > fluidY - marbleR) {
      const wakeLen = Math.min(
        marbleY - fluidY,
        settled ? 26 * Math.exp(-(elapsedSec - tube.arrivalSec) * 3) : 48 + speed * 42
      );
      if (wakeLen > 3) {
        const wGrad = ctx.createLinearGradient(cx, marbleY - wakeLen, cx, marbleY);
        wGrad.addColorStop(0, 'rgba(255,255,255,0)');
        wGrad.addColorStop(1, tube.wakeColor);
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.moveTo(cx - marbleR * 0.25, marbleY - wakeLen);
        ctx.lineTo(cx + marbleR * 0.25, marbleY - wakeLen);
        ctx.lineTo(cx + marbleR * 0.88, marbleY);
        ctx.lineTo(cx - marbleR * 0.88, marbleY);
        ctx.closePath();
        ctx.fill();

        // Trailing micro-bubbles in wake
        if (!settled) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
          for (let k = 1; k <= 4; k++) {
            const ky = marbleY - marbleR - k * (wakeLen / 5.2);
            if (ky > fluidY + 4) {
              const kx = cx + Math.sin(elapsedSec * 9 + k * 2.1) * (marbleR * 0.35);
              ctx.beginPath();
              ctx.arc(kx, ky, Math.max(1.5, 4.2 - k * 0.7), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    }

    // Rubber landing pad at bottom of tube
    ctx.fillStyle = '#2c2924';
    ctx.fillRect(tx, tubeBottom - 7, tubeW, 7);

    // Draw the steel marble inside the tube
    drawMarble(cx, marbleY, marbleR);

    // Glass specular highlight streak on left edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(tx + 9, tubeTop + 10, 7, tubeH - 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(tx + tubeW - 12, tubeTop + 14, 3, tubeH - 28);

    // Internal graduation ticks
    ctx.strokeStyle = 'rgba(25, 23, 20, 0.28)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let g = 1; g < 8; g++) {
      const gy = fluidY + (g / 8) * (fluidH - 12);
      const len = g % 2 === 0 ? 14 : 8;
      ctx.moveTo(tx + tubeW - len, gy);
      ctx.lineTo(tx + tubeW, gy);
    }
    ctx.stroke();

    ctx.restore();

    // Crisp outer ink rim and lip flare
    drawRoundedRect(tx, tubeTop, tubeW, tubeH, 14);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Glass lip collar
    drawRoundedRect(tx - 6, tubeTop - 4, tubeW + 12, 9, 4);
    ctx.fillStyle = '#fbf8f0';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  });

  // --- Stopwatch strip directly beneath the three tubes ---
  const stripX = railX1;
  const stripW = railX2 - railX1;
  ctx.save();
  // Hard offset ink shadow
  drawRoundedRect(stripX + 4, stripY + 4, stripW, stripH, 10);
  ctx.fillStyle = 'rgba(25, 23, 20, 0.14)';
  ctx.fill();

  drawRoundedRect(stripX, stripY, stripW, stripH, 10);
  ctx.fillStyle = '#fbf8f0';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  const cellW = stripW / 3;
  TUBES.forEach((tube, idx) => {
    const cellX = stripX + idx * cellW;
    const cellCx = cellX + cellW / 2;

    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(cellX, stripY + 10);
      ctx.lineTo(cellX, stripY + stripH - 10);
      ctx.strokeStyle = 'rgba(25, 23, 20, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const settled = elapsedSec >= tube.arrivalSec && state !== 'ready';
    const shownSec =
      state === 'ready' ? 0 : settled ? tube.arrivalSec : elapsedSec;

    // Fluid name + viscosity
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '600 13px "Inter Var", Inter, system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(tube.label, cellCx, stripY + 13);

    ctx.font = '500 11px "Inter Var", Inter, system-ui, sans-serif';
    ctx.fillStyle = '#6c6457';
    ctx.fillText(tube.viscosity, cellCx, stripY + 30);

    // Tabular monospace stopwatch readout
    const timeText = `${shownSec.toFixed(2)} s`;
    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = settled ? tube.accent : INK;
    ctx.fillText(timeText, cellCx + (settled ? 6 : 0), stripY + 48);

    // Settled indicator dot
    if (settled) {
      const tw = ctx.measureText(timeText).width;
      ctx.beginPath();
      ctx.arc(cellCx + 6 - tw / 2 - 11, stripY + 59, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = tube.accent;
      ctx.fill();
    }
  });
  ctx.restore();
}

function tick(nowMs) {
  render(nowMs);
  if (state === 'dropping') {
    rafId = requestAnimationFrame(tick);
  } else {
    rafId = 0;
  }
}

function triggerDrop() {
  if (rafId) cancelAnimationFrame(rafId);
  if (reduced) {
    state = 'done';
    btnLabel.textContent = 'Drop again';
    statusEl.textContent = 'All 3 settled';
    render(performance.now());
    return;
  }
  state = 'dropping';
  dropStartMs = performance.now();
  btnLabel.textContent = 'Dropping…';
  statusEl.textContent = 'Falling · 0.00 s';
  rafId = requestAnimationFrame(tick);
}

dropBtn.addEventListener('click', triggerDrop);
window.addEventListener('resize', resize);

// Initial synchronous paint + re-paint once fonts are ready
resize();
document.fonts.ready.then(() => render(performance.now()));
