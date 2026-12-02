/**
 * Liquid blob inside a button on hover.
 *
 * A real-time 2D metaball field renders inside each pill button's canvas. When the pointer enters
 * and moves across the button, a primary liquid core springs toward the cursor while trailing
 * droplets lag behind with staggered stiffness, forming organic bridges and pooling cleanly back
 * into the lower rim on leave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_COUNT = 7; // primary liquid core plus trailing metaball droplets
const SPRING_STIFFNESS = 0.15; // how tightly the lead blob tracks the pointer
const SPRING_DAMPING = 0.78; // velocity decay per frame step
const FIELD_SCALE = 0.28; // metaball grid resolution ratio for smooth organic edges
const THRESHOLD = 1.02; // iso-surface level where liquid boundary and bridges form
const MAGNETIC_PULL = 9; // subtle px nudge applied to button label on hover
const PALETTES = {
  ember: {
    core: [255, 118, 46],
    edge: [232, 46, 18],
    highlight: [255, 232, 184],
    rim: 'rgba(255, 108, 44, 0.28)',
  },
  cobalt: {
    core: [72, 168, 255],
    edge: [46, 98, 255],
    highlight: [204, 238, 255],
    rim: 'rgba(84, 162, 255, 0.24)',
  },
};
// ---------------------------------------------------------------------------------------------

const readout = document.querySelector('[data-readout]');
const buttons = [...document.querySelectorAll('.liquid-btn')];

function createLiquidButton(button, isPrimary) {
  const canvas = button.querySelector('.liquid-canvas');
  const ctx = canvas.getContext('2d');
  const label = button.querySelector('.btn-label');
  const arrow = button.querySelector('.btn-arrow');
  const palette = PALETTES[button.dataset.palette] || PALETTES.ember;

  const offscreen = document.createElement('canvas');
  const offCtx = offscreen.getContext('2d');
  let imageData = null;

  let width = 1;
  let height = 1;
  let gridW = 1;
  let gridH = 1;
  let hovered = false;
  let hoverBlend = 0;

  const target = { x: 0.5, y: 0.96 };
  const prevTarget = { x: 0.5, y: 0.96 };
  const blobs = Array.from({ length: BLOB_COUNT }, (_, i) => ({
    x: 0.5,
    y: 0.98,
    vx: 0,
    vy: 0,
    baseR: i === 0 ? 0.34 : i < 4 ? 0.26 - i * 0.028 : 0.16 - (i - 4) * 0.02,
    stiffness: SPRING_STIFFNESS / (1 + i * 0.65),
    damping: Math.min(0.86, SPRING_DAMPING + i * 0.012),
    phase: i * 1.15,
    offsetX: i === 0 ? 0 : (i % 2 === 0 ? 1 : -1) * (0.09 + i * 0.032),
    offsetY: i === 0 ? 0 : (i % 3 - 1) * 0.16,
  }));

  const labelX = gsap.quickTo(label, 'x', { duration: 0.35, ease: 'power3.out' });
  const labelY = gsap.quickTo(label, 'y', { duration: 0.35, ease: 'power3.out' });
  const arrowX = gsap.quickTo(arrow, 'x', { duration: 0.3, ease: 'power3.out' });

  function resize() {
    const rect = button.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    gridW = Math.max(24, Math.round(width * FIELD_SCALE));
    gridH = Math.max(16, Math.round(height * FIELD_SCALE));
    offscreen.width = gridW;
    offscreen.height = gridH;
    imageData = offCtx.createImageData(gridW, gridH);
  }

  function updatePointer(event) {
    const rect = button.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
    const ny = Math.max(0.14, Math.min(0.86, (event.clientY - rect.top) / rect.height));
    prevTarget.x += (target.x - prevTarget.x) * 0.12;
    prevTarget.y += (target.y - prevTarget.y) * 0.12;
    target.x = nx;
    target.y = ny;
    hovered = true;
    labelX((nx - 0.5) * MAGNETIC_PULL * 2);
    labelY((ny - 0.5) * MAGNETIC_PULL);
    arrowX((nx - 0.5) * MAGNETIC_PULL * 1.6 + 4);
    if (isPrimary && readout) {
      readout.textContent = `ACTIVE · ${nx.toFixed(2)}, ${ny.toFixed(2)}`;
    }
  }

  button.addEventListener('pointerenter', updatePointer);
  button.addEventListener('pointermove', updatePointer);
  button.addEventListener('pointerleave', () => {
    hovered = false;
    target.x = 0.5;
    target.y = 1.05;
    labelX(0);
    labelY(0);
    arrowX(0);
    if (isPrimary && readout) {
      readout.textContent = 'IDLE · 0.50, 0.50';
    }
  });

  function step(timeSec) {
    hoverBlend += ((hovered ? 1 : 0) - hoverBlend) * 0.14;
    const aspect = width / height;

    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      let tx = i === 0 ? target.x : blobs[i - 1].x;
      let ty = i === 0 ? target.y : blobs[i - 1].y;

      if (hovered) {
        if (i === 0) {
          tx += Math.cos(timeSec * 2.1) * (0.04 / aspect);
          ty += Math.sin(timeSec * 2.6) * 0.04;
        } else if (i < 4) {
          // Flanking organic liquid lobes that continuously stretch and deform the main body.
          const swingX = Math.cos(timeSec * (1.8 + i * 0.45) + b.phase) * (0.34 / aspect);
          const swingY = Math.sin(timeSec * (2.2 + i * 0.35) + b.phase) * 0.22;
          tx = target.x + b.offsetX * 0.9 + swingX;
          ty = target.y + b.offsetY * 0.7 + swingY;
        } else {
          // Detached satellite droplets trailing toward the previous pointer anchor.
          const lag = (i - 3) / 3;
          tx = target.x + (prevTarget.x - target.x) * (0.45 + lag * 0.55) + Math.cos(timeSec * 1.6 + b.phase) * (0.45 / aspect);
          ty = target.y + (prevTarget.y - target.y) * (0.35 + lag * 0.45) + Math.sin(timeSec * 2.0 + b.phase) * 0.28;
        }
      } else {
        tx = 0.26 + (i / (blobs.length - 1)) * 0.48 + Math.sin(timeSec * 0.9 + b.phase) * 0.03;
        ty = 1.07 + Math.cos(timeSec * 1.1 + b.phase) * 0.03;
      }

      b.vx = (b.vx + (tx - b.x) * b.stiffness) * b.damping;
      b.vy = (b.vy + (ty - b.y) * b.stiffness) * b.damping;
      b.x += b.vx;
      b.y += b.vy;
    }

    // Evaluate scalar metaball field into offscreen RGBA buffer.
    const data = imageData.data;
    const scaleBoost = 0.48 + hoverBlend * 0.78;
    const centersX = new Float32Array(BLOB_COUNT);
    const centersY = new Float32Array(BLOB_COUNT);
    const radiiSq = new Float32Array(BLOB_COUNT);

    for (let i = 0; i < BLOB_COUNT; i++) {
      const b = blobs[i];
      centersX[i] = b.x * gridW;
      centersY[i] = b.y * gridH;
      const r = b.baseR * gridH * scaleBoost;
      radiiSq[i] = r * r;
    }

    const [cr, cg, cb] = palette.core;
    const [er, eg, eb] = palette.edge;
    const [hr, hg, hb] = palette.highlight;

    let ptr = 0;
    for (let py = 0; py < gridH; py++) {
      for (let px = 0; px < gridW; px++) {
        let field = 0;
        for (let i = 0; i < BLOB_COUNT; i++) {
          const dx = px - centersX[i];
          const dy = py - centersY[i];
          field += radiiSq[i] / (dx * dx + dy * dy + 1.2);
        }

        if (field > THRESHOLD - 0.1) {
          const alpha = Math.max(0, Math.min(1, (field - (THRESHOLD - 0.1)) / 0.13));
          const hot = Math.max(0, Math.min(1, (field - THRESHOLD) / 1.15));
          const spec = Math.max(0, Math.min(1, (field - 2.15) / 1.2));
          const r = er + (cr - er) * hot + (hr - cr) * spec * 0.72;
          const g = eg + (cg - eg) * hot + (hg - cg) * spec * 0.72;
          const bCol = eb + (cb - eb) * hot + (hb - cb) * spec * 0.72;
          data[ptr] = r;
          data[ptr + 1] = g;
          data[ptr + 2] = bCol;
          data[ptr + 3] = Math.round(alpha * 255);
        } else {
          data[ptr + 3] = 0;
        }
        ptr += 4;
      }
    }

    offCtx.putImageData(imageData, 0, 0);

    ctx.clearRect(0, 0, width, height);
    if (hoverBlend > 0.02) {
      const glow = ctx.createRadialGradient(
        blobs[0].x * width,
        blobs[0].y * height,
        8,
        blobs[0].x * width,
        blobs[0].y * height,
        width * 0.55
      );
      glow.addColorStop(0, palette.rim);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(offscreen, 0, 0, width, height);
  }

  new ResizeObserver(resize).observe(button);
  resize();
  return { step };
}

const instances = buttons.map((btn, idx) => createLiquidButton(btn, idx === 0));

gsap.ticker.add((time) => {
  for (let i = 0; i < instances.length; i++) {
    instances[i].step(time);
  }
});
