/**
 * Hover inner parallax: slices a landscape into four depth-mapped canvas planes inside one
 * clipped frame. Hovering scales and separates the inner planes with pointer tracking plus
 * an intentional depth drift so the elevation shift reads even when hovering dead center.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAYER_CUTS = [0, 0.28, 0.54, 0.76]; // depth luminance thresholds (dark = far, bright = near)
const DEPTH_WEIGHTS = [0.22, 0.55, 0.95, 1.45]; // parallax multiplier per plane
const PARALLAX_SHIFT = 34; // maximum pixel shift on the closest foreground plane
const HOVER_SCALE = 0.045; // per-plane zoom increment when hovered
const DRIFT_SPEED = 1.65; // radians per second of gentle hover drift
const DAMPING = 0.1; // per-frame smoothing factor
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const stage = document.querySelector('[data-stage]');
const frameEl = document.querySelector('[data-frame]');
const stateEl = document.querySelector('[data-state]');
const bars = [...document.querySelectorAll('[data-bar]')];
const vals = [...document.querySelectorAll('[data-val]')];

const planes = [];
const state = { mix: 0, hovered: false, hoverStart: 0, px: 0, py: 0, cx: 0, cy: 0 };

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

async function buildPlanes() {
  const [colorImg, depthImg] = await Promise.all([
    loadImage('/assets/depth-color.jpg'),
    loadImage('/assets/depth-map.jpg'),
  ]);
  const w = 800;
  const h = Math.round((colorImg.naturalHeight / colorImg.naturalWidth) * w);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const colorCtx = colorCanvas.getContext('2d');
  colorCtx.drawImage(colorImg, 0, 0, w, h);
  const colorData = colorCtx.getImageData(0, 0, w, h).data;

  const depthCanvas = document.createElement('canvas');
  depthCanvas.width = w;
  depthCanvas.height = h;
  const depthCtx = depthCanvas.getContext('2d');
  depthCtx.drawImage(depthImg, 0, 0, w, h);
  const depthData = depthCtx.getImageData(0, 0, w, h).data;

  LAYER_CUTS.forEach((cut, idx) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.className = 'depth-plane';
    c.dataset.plane = String(idx);
    const ctx = c.getContext('2d');
    const out = ctx.createImageData(w, h);
    const dst = out.data;

    for (let i = 0; i < colorData.length; i += 4) {
      dst[i] = colorData[i];
      dst[i + 1] = colorData[i + 1];
      dst[i + 2] = colorData[i + 2];
      if (idx === 0) {
        dst[i + 3] = 255;
      } else {
        const d = depthData[i] / 255;
        const alpha = smoothstep(cut - 0.08, cut + 0.08, d);
        dst[i + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(out, 0, 0);
    stage.appendChild(c);
    planes.push(c);
  });
}

card.addEventListener('pointerenter', () => {
  state.hovered = true;
  state.hoverStart = performance.now();
  gsap.to(state, { mix: 1, duration: 1.15, ease: 'power2.out', overwrite: true });
});

card.addEventListener('pointermove', (e) => {
  const rect = card.getBoundingClientRect();
  state.px = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
  state.py = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
});

card.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.px = 0;
  state.py = 0;
  gsap.to(state, { mix: 0, duration: 0.75, ease: 'power3.out', overwrite: true });
});

function tick() {
  const elapsed = state.hovered ? (performance.now() - state.hoverStart) / 1000 : 0;
  const driftX = state.mix * (0.62 * Math.sin(elapsed * DRIFT_SPEED + 0.75) + 0.32);
  const driftY = state.mix * (0.42 * Math.cos(elapsed * DRIFT_SPEED * 0.85) - 0.18);

  const targetX = state.mix * state.px * 0.75 + driftX;
  const targetY = state.mix * state.py * 0.75 + driftY;

  state.cx += (targetX - state.cx) * DAMPING;
  state.cy += (targetY - state.cy) * DAMPING;

  const targets = planes.length ? planes : [stage.firstElementChild];
  targets.forEach((el, idx) => {
    const w = DEPTH_WEIGHTS[idx] ?? 1;
    const tx = -state.cx * PARALLAX_SHIFT * w;
    const ty = -state.cy * PARALLAX_SHIFT * 0.7 * w;
    const sc = 1 + state.mix * (0.02 + idx * HOVER_SCALE);
    el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;

    if (bars[idx] && vals[idx]) {
      const mag = Math.hypot(tx, ty);
      bars[idx].style.transform = `scaleX(${Math.min(1, 0.08 + mag / 48).toFixed(3)})`;
      vals[idx].textContent = `${tx >= 0 ? '+' : ''}${tx.toFixed(1)}px`;
    }
  });

  const fx = state.cx * 14;
  const fy = state.cy * 10;
  frameEl.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0) scale(${(1 + state.mix * 0.015).toFixed(4)})`;
  stateEl.textContent = state.mix > 0.04 ? `DEPTH · ${state.mix.toFixed(2)}` : 'REST · 0.00';

  requestAnimationFrame(tick);
}

buildPlanes();
requestAnimationFrame(tick);
