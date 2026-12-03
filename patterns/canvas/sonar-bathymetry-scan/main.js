/**
 * Sonar Bathymetry Scan.
 *
 * A scrolling 2D multibeam sonar waterfall draws occluded ocean-floor bathymetry ridges
 * sweeping continuously from top to bottom. Ridged multifractal harmonics generate trenches
 * and volcanic seamounts deterministically as a pure function of wall-clock scroll time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROW_COUNT = 46; // number of visible topographic sonar scanlines in the waterfall
const SAMPLE_POINTS = 104; // horizontal bathymetry sample density per scanline
const SCROLL_SPEED = 2.6; // world transects swept downward per second
const RELIEF_HEIGHT = 76; // vertical ridge uplift in pixels for tallest seamounts
const PING_SPEED = 2.4; // horizontal acoustic sweep beam speed across the top transducer bar
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const crestEl = document.querySelector('[data-crest]');
const trackEl = document.querySelector('[data-track]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered glowing cyan pulse sprite for the active acoustic ping head.
const pingSprite = document.createElement('canvas');
pingSprite.width = 72;
pingSprite.height = 72;
const pCtx = pingSprite.getContext('2d');
const pGrad = pCtx.createRadialGradient(36, 36, 1, 36, 36, 36);
pGrad.addColorStop(0, 'rgba(230, 255, 250, 1)');
pGrad.addColorStop(0.22, 'rgba(72, 245, 224, 0.78)');
pGrad.addColorStop(0.55, 'rgba(28, 180, 190, 0.22)');
pGrad.addColorStop(1, 'rgba(10, 80, 95, 0)');
pCtx.fillStyle = pGrad;
pCtx.fillRect(0, 0, 72, 72);

let width = 1;
let height = 1;
let swath = { x: 0, y: 0, w: 600, h: 500 };

// Deterministic ridged bathymetry height in [0, 1] at normalized swath x in [0, 1] and track z.
function bathymetry(u, z) {
  // Edge taper so ridges settle naturally into the abyssal margins.
  const edge = Math.sin(u * Math.PI);
  const env = 0.25 + 0.75 * Math.pow(edge, 0.65);

  const w1 = 1 - Math.abs(Math.sin(u * 5.2 + z * 0.48 + Math.sin(z * 0.22) * 0.9));
  const w2 = 1 - Math.abs(Math.sin(u * 10.6 - z * 0.62 + Math.cos(u * 4.1 + z * 0.28) * 0.7));
  const w3 = 0.5 + 0.5 * Math.sin(u * 21.0 + z * 1.15);

  // Traveling volcanic seamount ridge spine winding down the swath.
  const spineCenter = 0.52 + 0.22 * Math.sin(z * 0.31) + 0.09 * Math.cos(z * 0.73);
  const dSpine = (u - spineCenter) / 0.16;
  const seamount = Math.exp(-(dSpine * dSpine)) * (0.52 + 0.48 * Math.sin(z * 0.88 + 0.4));

  // Secondary flank escarpment.
  const flankCenter = 0.26 + 0.12 * Math.cos(z * 0.41);
  const dFlank = (u - flankCenter) / 0.13;
  const flank = Math.exp(-(dFlank * dFlank)) * (0.45 + 0.55 * Math.cos(z * 0.65));

  const raw = w1 * w1 * 0.36 + w2 * w2 * 0.24 + w3 * 0.08 + seamount * 0.56 + flank * 0.32;
  return Math.max(0, Math.min(1, raw * env));
}

const xs = new Float32Array(SAMPLE_POINTS);
const ys = new Float32Array(SAMPLE_POINTS);
const hs = new Float32Array(SAMPLE_POINTS);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  swath.x = side ? Math.round(width * 0.36) : Math.round(width * 0.06);
  swath.w = side ? Math.round(width * 0.59) : Math.round(width * 0.88);
  swath.y = Math.round(height * 0.11);
  swath.h = Math.round(height * 0.79);
}

function render(now) {
  const t = now + 4.2;
  const headZ = t * SCROLL_SPEED;
  const rowStepZ = 0.24;
  const rowGapY = swath.h / (ROW_COUNT - 1);
  const fracRow = ((headZ / rowStepZ) % 1 + 1) % 1;
  const baseIdx = Math.floor(headZ / rowStepZ);

  // Abyssal console background.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#030a11';
  ctx.fillRect(0, 0, width, height);

  // Framed hydrographic sonar viewport panel.
  const padX = 24;
  const padY = 22;
  const fx = swath.x - padX;
  const fy = swath.y - padY - 14;
  const fw = swath.w + padX * 2;
  const fh = swath.h + padY * 2 + 24;

  ctx.fillStyle = '#04101a';
  ctx.beginPath();
  ctx.roundRect(fx, fy, fw, fh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(64, 224, 208, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Swath coordinate grid inside sonar frame.
  ctx.strokeStyle = 'rgba(56, 178, 184, 0.11)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= 6; c++) {
    const gx = swath.x + (c / 6) * swath.w;
    ctx.moveTo(gx, swath.y - 10);
    ctx.lineTo(gx, swath.y + swath.h + 8);
  }
  ctx.stroke();

  // Horizontal range tick labels along top edge.
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(116, 198, 200, 0.65)';
  ctx.textAlign = 'center';
  const labels = ['-600m', '-400m', '-200m', 'NADIR', '+200m', '+400m', '+600m'];
  for (let c = 0; c <= 6; c++) {
    ctx.fillText(labels[c], swath.x + (c / 6) * swath.w, swath.y - 18);
  }

  // Clip waterfall rows smoothly inside the hydrographic viewport.
  ctx.save();
  ctx.beginPath();
  ctx.rect(swath.x - 6, swath.y - 10, swath.w + 12, swath.h + 24);
  ctx.clip();

  let topMaxElev = 0;

  // Draw top-to-bottom so nearer lower ridges cleanly occlude ridges behind them.
  for (let r = -1; r < ROW_COUNT; r++) {
    const screenY = swath.y + (r + fracRow) * rowGapY;
    const zWorld = (baseIdx - r) * rowStepZ;
    const depthFade = Math.max(0, Math.min(1, (screenY - swath.y) / swath.h));
    const topFade = Math.max(0, Math.min(1, (screenY - (swath.y - rowGapY)) / (rowGapY * 2)));
    const bottomFade = Math.max(0, Math.min(1, (swath.y + swath.h + 10 - screenY) / (rowGapY * 5)));
    const rowAlpha = topFade * bottomFade;
    if (rowAlpha <= 0.01) continue;

    let rowPeak = 0;
    for (let s = 0; s < SAMPLE_POINTS; s++) {
      const u = s / (SAMPLE_POINTS - 1);
      const h = bathymetry(u, zWorld);
      if (h > rowPeak) rowPeak = h;
      xs[s] = swath.x + u * swath.w;
      ys[s] = screenY - h * RELIEF_HEIGHT;
      hs[s] = h;
    }
    if (r === 0) topMaxElev = rowPeak;

    // Painter's occlusion fill underneath the ridge.
    ctx.beginPath();
    ctx.moveTo(xs[0], screenY + rowGapY * 1.4);
    for (let s = 0; s < SAMPLE_POINTS; s++) {
      ctx.lineTo(xs[s], ys[s]);
    }
    ctx.lineTo(xs[SAMPLE_POINTS - 1], screenY + rowGapY * 1.4);
    ctx.closePath();
    ctx.fillStyle = '#040e17';
    ctx.fill();

    // Soft sonar glow ribbon under high-relief ridge.
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (let s = 1; s < SAMPLE_POINTS; s++) {
      ctx.lineTo(xs[s], ys[s]);
    }
    const freshness = Math.max(0, 1 - depthFade * 0.85);
    ctx.strokeStyle = `rgba(38, 224, 212, ${(rowAlpha * (0.08 + freshness * 0.16)).toFixed(3)})`;
    ctx.lineWidth = 4.6;
    ctx.stroke();

    // Crisp bathymetry contour line colored by ridge elevation.
    const crestMix = Math.max(0, Math.min(1, (rowPeak - 0.42) / 0.48));
    const rr = Math.round(32 + crestMix * 168);
    const gg = Math.round(188 + crestMix * 64);
    const bb = Math.round(205 - crestMix * 45);
    ctx.strokeStyle = `rgba(${rr}, ${gg}, ${bb}, ${(rowAlpha * (0.38 + freshness * 0.62)).toFixed(3)})`;
    ctx.lineWidth = r <= 1 ? 2.1 : 1.35;
    ctx.stroke();

    // Luminous crest accent segments on prominent volcanic seamounts.
    ctx.beginPath();
    let penDown = false;
    for (let s = 0; s < SAMPLE_POINTS; s++) {
      if (hs[s] > 0.56) {
        if (!penDown) {
          ctx.moveTo(xs[s], ys[s]);
          penDown = true;
        } else {
          ctx.lineTo(xs[s], ys[s]);
        }
      } else {
        penDown = false;
      }
    }
    if (rowPeak > 0.56) {
      ctx.strokeStyle = `rgba(255, 222, 118, ${(rowAlpha * (0.45 + freshness * 0.5)).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  }

  // Active top sonar scan bar + oscillating acoustic beam head.
  const sweepU = 0.5 + 0.48 * Math.sin(t * PING_SPEED);
  const pingX = swath.x + sweepU * swath.w;
  const pingElev = bathymetry(sweepU, headZ);
  const pingY = swath.y - pingElev * RELIEF_HEIGHT;

  ctx.strokeStyle = 'rgba(90, 255, 236, 0.52)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(swath.x, swath.y);
  ctx.lineTo(swath.x + swath.w, swath.y);
  ctx.stroke();

  // Vertical acoustic ping drop-ray.
  ctx.strokeStyle = 'rgba(130, 255, 240, 0.38)';
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(pingX, swath.y - 10);
  ctx.lineTo(pingX, swath.y + swath.h);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(pingSprite, pingX - 28, pingY - 28, 56, 56);
  ctx.restore();

  // Live bathymetry telemetry updates.
  const crestDepth = Math.round(4320 - topMaxElev * 2180);
  crestEl.textContent = `-${crestDepth.toLocaleString('en-US')} m`;
  trackEl.textContent = `${(headZ * 18.4).toFixed(1)} m`;
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
