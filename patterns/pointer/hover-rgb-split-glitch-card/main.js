/**
 * Hover RGB split glitch card.
 *
 * Each card pre-separates its artwork into red, green and blue offscreen canvases once on
 * load. Hovering triggers a wall-clock burst of additive RGB offset and horizontal slice
 * jitter before snapping into a crisp, pointer-tilted locked state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLITCH_DURATION = 1.28; // seconds of RGB split & slice jitter before locking crisp
const MAX_RGB_SPLIT = 28; // maximum px horizontal RGB channel separation
const SLICE_COUNT = 10; // number of horizontal glitch slices composited during the burst
const MAX_SLICE_JITTER = 44; // maximum px horizontal shift per slice
const LOCK_ZOOM = 1.045; // crisp scale zoom once the hovered card locks
const MAX_TILT = 6.5; // degrees of 3D tilt following the pointer while hovered
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildChannels(img, w, h) {
  const base = makeCanvas(w, h);
  const bctx = base.getContext('2d');
  // Cover-fit image into canvas dimensions.
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  bctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

  const src = bctx.getImageData(0, 0, w, h).data;
  const channels = [0, 1, 2].map((ch) => {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const out = ctx.createImageData(w, h);
    const dst = out.data;
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = ch === 0 ? src[i] : 0;
      dst[i + 1] = ch === 1 ? src[i + 1] : 0;
      dst[i + 2] = ch === 2 ? src[i + 2] : 0;
      dst[i + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
    return c;
  });

  return { base, r: channels[0], g: channels[1], b: channels[2] };
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const controllers = cards.map((card, cardIndex) => {
  const canvas = card.querySelector('[data-canvas]');
  const badge = card.querySelector('[data-badge]');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  const state = {
    buffers: null,
    hovered: false,
    enterAt: 0,
    tiltX: 0,
    tiltY: 0,
    targetTiltX: 0,
    targetTiltY: 0,
    zoom: 1,
  };

  const drawCrisp = (zoom) => {
    if (!state.buffers) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    const dw = w * zoom;
    const dh = h * zoom;
    ctx.drawImage(state.buffers.base, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
  };

  const drawGlitch = (now, intensity) => {
    if (!state.buffers) return;
    const step = Math.floor(now / 48) + cardIndex * 19;
    const splitX = MAX_RGB_SPLIT * intensity * (0.65 + 0.35 * Math.sin(step * 1.9));
    const splitY = (hash(step + 3) - 0.5) * 8 * intensity;

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#06070a';
    ctx.fillRect(0, 0, w, h);

    // True additive RGB channel separation.
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(state.buffers.r, -splitX, -splitY);
    ctx.drawImage(state.buffers.g, 0, 0);
    ctx.drawImage(state.buffers.b, splitX, splitY);

    // Horizontal slice jitter strips cut across the frame.
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < SLICE_COUNT; i++) {
      const seed = step * 13 + i * 7.3;
      const y = Math.floor(hash(seed) * (h - 24));
      const sliceH = Math.max(6, Math.floor(8 + hash(seed + 1) * 28));
      const dx = (hash(seed + 2) * 2 - 1) * MAX_SLICE_JITTER * intensity;
      ctx.drawImage(state.buffers.base, 0, y, w, sliceH, dx, y, w, sliceH);

      // Subtle chromatic edge on alternating displaced slices.
      ctx.fillStyle = i % 2 === 0 ? `rgba(255, 42, 85, ${0.26 * intensity})` : `rgba(0, 229, 255, ${0.26 * intensity})`;
      ctx.fillRect(dx, y, w, 2);
    }
  };

  const img = new Image();
  img.src = card.dataset.src;
  img.onload = () => {
    state.buffers = buildChannels(img, w, h);
    drawCrisp(1);
  };

  card.addEventListener('pointerenter', (event) => {
    state.hovered = true;
    state.enterAt = performance.now();
    onMove(event);
  });

  function onMove(event) {
    const rect = card.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    state.targetTiltY = nx * MAX_TILT;
    state.targetTiltX = -ny * MAX_TILT;
  }

  card.addEventListener('pointermove', onMove);

  card.addEventListener('pointerleave', () => {
    state.hovered = false;
    state.targetTiltX = 0;
    state.targetTiltY = 0;
    card.classList.remove('is-glitching', 'is-locked');
    badge.textContent = 'STANDBY';
  });

  return {
    update(now) {
      state.tiltX += (state.targetTiltX - state.tiltX) * 0.16;
      state.tiltY += (state.targetTiltY - state.tiltY) * 0.16;
      const targetZoom = state.hovered ? LOCK_ZOOM : 1;
      state.zoom += (targetZoom - state.zoom) * 0.16;

      if (state.hovered) {
        const elapsed = (now - state.enterAt) / 1000;
        if (elapsed < GLITCH_DURATION) {
          // Strong burst across first 86%, snapping down sharply to crisp lock.
          const tail = Math.max(0, (elapsed - GLITCH_DURATION * 0.86) / (GLITCH_DURATION * 0.14));
          const intensity = 1 - tail * tail;
          card.classList.add('is-glitching');
          card.classList.remove('is-locked');
          badge.textContent = `RGB SPLIT · ${Math.round(MAX_RGB_SPLIT * intensity)}PX`;
          const jx = (hash(Math.floor(now / 45)) - 0.5) * 4 * intensity;
          card.style.transform = `translate3d(${jx.toFixed(1)}px, -4px, 0) rotateX(${state.tiltX.toFixed(2)}deg) rotateY(${state.tiltY.toFixed(2)}deg)`;
          drawGlitch(now, intensity);
        } else {
          card.classList.remove('is-glitching');
          card.classList.add('is-locked');
          badge.textContent = 'SIGNAL LOCKED';
          card.style.transform = `translate3d(0, -6px, 0) rotateX(${state.tiltX.toFixed(2)}deg) rotateY(${state.tiltY.toFixed(2)}deg)`;
          drawCrisp(state.zoom);
        }
      } else {
        card.style.transform = `rotateX(${state.tiltX.toFixed(2)}deg) rotateY(${state.tiltY.toFixed(2)}deg)`;
        if (state.buffers) drawCrisp(state.zoom);
      }
    },
  };
});

function tick(now) {
  for (let i = 0; i < controllers.length; i++) {
    controllers[i].update(now);
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
