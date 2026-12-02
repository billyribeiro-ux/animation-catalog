/**
 * Image Droplets.
 *
 * Full-bleed misted window pane over a landscape photograph. A low-res condensation buffer holds
 * the blurred misted view while gravity-driven raindrops carve clear wet tracks through it with
 * `destination-out`. Each droplet clips and refracts an inverted magnified slice of the sharp
 * image underneath, topped with a pre-rendered spherical caustic and specular highlight sprite.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_COUNT = 52; // active gravity-driven water beads sliding down the glass
const MICRO_BEADS = 240; // static condensation micro-droplets cached on the mist layer
const MIST_W = 360; // offscreen condensation canvas width (scaled up cleanly)
const MIST_H = 202; // offscreen condensation canvas height
const BLUR_RADIUS = 5; // mist softness on the fogged glass layer
const GRAVITY = 220; // downward acceleration for heavy droplets (px/s^2)
const RECONDENSE_RATE = 0.045; // rate at which cleared wet tracks gently mist back over
const WARMUP_SECONDS = 3.2; // pre-simulated seconds of rain so trails exist on frame 0
const IMAGE_SRC = '/assets/depth-color.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const countOut = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Offscreen buffers: sharp scene, static mist template, live mist canvas with carved trails.
const sharpCanvas = document.createElement('canvas');
const sharpCtx = sharpCanvas.getContext('2d');

const mistBase = document.createElement('canvas');
mistBase.width = MIST_W;
mistBase.height = MIST_H;
const mistBaseCtx = mistBase.getContext('2d');

const mistLive = document.createElement('canvas');
mistLive.width = MIST_W;
mistLive.height = MIST_H;
const mistLiveCtx = mistLive.getContext('2d');

// Pre-rendered droplet shading sprite (outer refraction edge, bottom caustic glow, crisp specular).
const shadeSprite = document.createElement('canvas');
shadeSprite.width = 96;
shadeSprite.height = 96;
const sctx = shadeSprite.getContext('2d');
// Dark top-inner meniscus & soft rim
const rimGrad = sctx.createRadialGradient(48, 44, 18, 48, 48, 46);
rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
rimGrad.addColorStop(0.68, 'rgba(10, 22, 30, 0.14)');
rimGrad.addColorStop(0.92, 'rgba(6, 16, 24, 0.56)');
rimGrad.addColorStop(1, 'rgba(6, 16, 24, 0)');
sctx.fillStyle = rimGrad;
sctx.fillRect(0, 0, 96, 96);
// Bright refracted lower caustic crescent
const causticGrad = sctx.createRadialGradient(50, 74, 2, 50, 72, 28);
causticGrad.addColorStop(0, 'rgba(232, 248, 255, 0.85)');
causticGrad.addColorStop(0.45, 'rgba(180, 226, 248, 0.36)');
causticGrad.addColorStop(1, 'rgba(180, 226, 248, 0)');
sctx.fillStyle = causticGrad;
sctx.beginPath();
sctx.arc(48, 48, 43, 0.12 * Math.PI, 0.88 * Math.PI);
sctx.fill();
// Top-left sharp glass highlight pinpoint
const specGrad = sctx.createRadialGradient(34, 30, 0, 34, 30, 12);
specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
specGrad.addColorStop(0.4, 'rgba(240, 250, 255, 0.55)');
specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
sctx.fillStyle = specGrad;
sctx.fillRect(16, 12, 36, 36);

// Pre-rendered soft drop shadow sprite behind each water bead.
const shadowSprite = document.createElement('canvas');
shadowSprite.width = 96;
shadowSprite.height = 96;
const shctx = shadowSprite.getContext('2d');
const shGrad = shctx.createRadialGradient(48, 50, 10, 48, 50, 46);
shGrad.addColorStop(0, 'rgba(4, 10, 15, 0.55)');
shGrad.addColorStop(0.65, 'rgba(4, 10, 15, 0.25)');
shGrad.addColorStop(1, 'rgba(4, 10, 15, 0)');
shctx.fillStyle = shGrad;
shctx.fillRect(0, 0, 96, 96);

let seed = 55219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let imgRef = null;
let ready = false;
let lastTime = performance.now() / 1000;

const drops = [];
const trailBeads = [];
const MAX_TRAIL_BEADS = 110;

function makeDrop(startTop) {
  const r = 6.5 + Math.pow(rand(), 1.55) * 14.5;
  const heavy = r > 11.2;
  return {
    x: (0.04 + rand() * 0.92) * width,
    y: startTop ? -r - rand() * height * 0.22 : rand() * height * 0.88,
    r,
    vy: heavy ? 32 + rand() * 68 : 4 + rand() * 14,
    vx: 0,
    wobble: rand() * Math.PI * 2,
    wobbleFreq: 1.5 + rand() * 2.4,
    stickTimer: heavy ? 0 : 0.2 + rand() * 1.1,
    trailDist: 0,
  };
}

function buildBlurredMist(img) {
  const scale = Math.max(MIST_W / img.naturalWidth, MIST_H / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  mistBaseCtx.drawImage(img, (MIST_W - dw) * 0.5, (MIST_H - dh) * 0.5, dw, dh);
  const src = mistBaseCtx.getImageData(0, 0, MIST_W, MIST_H).data;
  const tmp = new Uint8ClampedArray(src.length);
  const out = mistBaseCtx.createImageData(MIST_W, MIST_H);
  const dst = out.data;
  const r = BLUR_RADIUS;
  const span = r * 2 + 1;

  for (let y = 0; y < MIST_H; y++) {
    const row = y * MIST_W;
    for (let x = 0; x < MIST_W; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const sx = Math.max(0, Math.min(MIST_W - 1, x + k));
        const p = (row + sx) * 4;
        sr += src[p];
        sg += src[p + 1];
        sb += src[p + 2];
      }
      const p = (row + x) * 4;
      tmp[p] = sr / span;
      tmp[p + 1] = sg / span;
      tmp[p + 2] = sb / span;
      tmp[p + 3] = 255;
    }
  }

  for (let y = 0; y < MIST_H; y++) {
    for (let x = 0; x < MIST_W; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const sy = Math.max(0, Math.min(MIST_H - 1, y + k));
        const p = (sy * MIST_W + x) * 4;
        sr += tmp[p];
        sg += tmp[p + 1];
        sb += tmp[p + 2];
      }
      const p = (y * MIST_W + x) * 4;
      // Cool milky condensation veil over the blurred landscape.
      dst[p] = Math.min(255, (sr / span) * 0.78 + 42);
      dst[p + 1] = Math.min(255, (sg / span) * 0.8 + 48);
      dst[p + 2] = Math.min(255, (sb / span) * 0.82 + 54);
      dst[p + 3] = 255;
    }
  }
  mistBaseCtx.putImageData(out, 0, 0);

  // Stamp subtle static condensation micro-beads directly onto the mist base once.
  for (let i = 0; i < MICRO_BEADS; i++) {
    const mx = rand() * MIST_W;
    const my = rand() * MIST_H;
    const mr = 0.7 + rand() * 1.6;
    mistBaseCtx.fillStyle = 'rgba(8, 16, 24, 0.34)';
    mistBaseCtx.beginPath();
    mistBaseCtx.arc(mx + 0.4, my + 0.5, mr, 0, Math.PI * 2);
    mistBaseCtx.fill();
    mistBaseCtx.fillStyle = 'rgba(220, 242, 255, 0.42)';
    mistBaseCtx.beginPath();
    mistBaseCtx.arc(mx - mr * 0.28, my - mr * 0.28, mr * 0.45, 0, Math.PI * 2);
    mistBaseCtx.fill();
  }

  mistLiveCtx.globalCompositeOperation = 'source-over';
  mistLiveCtx.globalAlpha = 1;
  mistLiveCtx.drawImage(mistBase, 0, 0);
}

function buildSharpBuffer() {
  if (!imgRef) return;
  const sw = Math.min(960, Math.max(480, Math.round(width * 0.75)));
  const sh = Math.max(270, Math.round((sw * height) / width));
  sharpCanvas.width = sw;
  sharpCanvas.height = sh;
  const scale = Math.max(sw / imgRef.naturalWidth, sh / imgRef.naturalHeight);
  const dw = imgRef.naturalWidth * scale;
  const dh = imgRef.naturalHeight * scale;
  sharpCtx.drawImage(imgRef, (sw - dw) * 0.5, (sh - dh) * 0.5, dw, dh);
}

function carveMist(x, y, r) {
  const mx = (x / width) * MIST_W;
  const my = (y / height) * MIST_H;
  const mr = Math.max(1.8, (r / width) * MIST_W * 0.92);
  mistLiveCtx.save();
  mistLiveCtx.globalCompositeOperation = 'destination-out';
  mistLiveCtx.fillStyle = 'rgba(0, 0, 0, 0.82)';
  mistLiveCtx.beginPath();
  mistLiveCtx.arc(mx, my, mr, 0, Math.PI * 2);
  mistLiveCtx.fill();
  mistLiveCtx.restore();
}

function stepPhysics(dt) {
  // Gently re-fog cleared tracks over time so fresh rain streaks stay crisp and luminous.
  mistLiveCtx.save();
  mistLiveCtx.globalCompositeOperation = 'source-over';
  mistLiveCtx.globalAlpha = Math.min(0.08, dt * RECONDENSE_RATE);
  mistLiveCtx.drawImage(mistBase, 0, 0);
  mistLiveCtx.restore();

  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    // Condensation slowly swells stationary droplets until surface tension breaks.
    d.r = Math.min(21, d.r + dt * 0.48);

    if (d.r < 9.5 && d.stickTimer > 0) {
      d.stickTimer -= dt;
      d.vy *= Math.max(0, 1 - dt * 4);
    } else {
      const massFactor = Math.max(0.18, (d.r - 6) / 14);
      const targetV = 52 + massFactor * massFactor * 265;
      d.vy += (targetV - d.vy) * Math.min(1, dt * 2.2) + GRAVITY * massFactor * dt * 0.22;
      d.wobble += dt * d.wobbleFreq;
      d.vx = Math.sin(d.wobble) * (14 + massFactor * 26);
    }

    const stepX = d.vx * dt;
    const stepY = d.vy * dt;
    d.x += stepX;
    d.y += stepY;
    d.trailDist += Math.hypot(stepX, stepY);

    if (d.y > -d.r && d.y < height + d.r) {
      carveMist(d.x, d.y, d.r);
    }

    // Leave tiny clinging satellite droplets behind fast-running beads.
    if (d.trailDist > d.r * 2.6 && d.vy > 36) {
      d.trailDist = 0;
      const tr = 2.1 + rand() * Math.min(3.6, d.r * 0.25);
      if (trailBeads.length >= MAX_TRAIL_BEADS) trailBeads.shift();
      trailBeads.push({
        x: d.x + (rand() - 0.5) * d.r * 0.4,
        y: d.y - d.r * 0.8,
        r: tr,
        life: 4.5 + rand() * 4,
      });
      d.r = Math.max(6.4, d.r - 0.16);
    }

    // Coalesce nearby droplets when one overtakes another.
    for (let j = i + 1; j < drops.length; j++) {
      const o = drops[j];
      const dx = d.x - o.x;
      const dy = d.y - o.y;
      const touch = (d.r + o.r) * 0.82;
      if (dx * dx + dy * dy < touch * touch) {
        const big = d.r >= o.r ? d : o;
        const small = d.r >= o.r ? o : d;
        big.r = Math.min(22, Math.hypot(big.r, small.r * 0.72));
        big.vy = Math.max(big.vy, small.vy) + 28;
        Object.assign(small, makeDrop(true));
      }
    }

    if (d.y > height + d.r * 2.2) {
      Object.assign(drops[i], makeDrop(true));
    }
  }

  for (let i = trailBeads.length - 1; i >= 0; i--) {
    trailBeads[i].life -= dt;
    if (trailBeads[i].life <= 0) trailBeads.splice(i, 1);
  }
}

function drawDroplet(x, y, rx, ry) {
  // Cast contact shadow slightly below-right of the bead.
  ctx.drawImage(shadowSprite, x - rx * 1.12 + 2.5, y - ry * 1.05 + 4, rx * 2.24, ry * 2.24);

  // Refracted inverted lens interior sampled directly from the sharp photograph.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  const sw = sharpCanvas.width;
  const sh = sharpCanvas.height;
  const u = Math.max(0.05, Math.min(0.95, x / width));
  const v = Math.max(0.05, Math.min(0.95, y / height));
  const sampleW = Math.min(sw * 0.35, Math.max(24, (rx / width) * sw * 4.4));
  const sampleH = Math.min(sh * 0.35, Math.max(24, (ry / height) * sh * 4.4));
  const sx = Math.max(0, Math.min(sw - sampleW, u * sw - sampleW * 0.5));
  const sy = Math.max(0, Math.min(sh - sampleH, v * sh - sampleH * 0.5));

  // Real spherical water drops invert the image along both axes.
  ctx.translate(x, y);
  ctx.scale(-1, -1);
  ctx.drawImage(sharpCanvas, sx, sy, sampleW, sampleH, -rx * 1.04, -ry * 1.04, rx * 2.08, ry * 2.08);
  ctx.restore();

  // Pre-rendered optical meniscus, lower caustic glow and top-left specular dot.
  ctx.drawImage(shadeSprite, x - rx * 1.08, y - ry * 1.08, rx * 2.16, ry * 2.16);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (imgRef) buildSharpBuffer();
}

function render(now) {
  const rawDt = Math.max(0, now - lastTime);
  lastTime = now;

  if (!ready) {
    ctx.fillStyle = '#0a1014';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // Integrate real wall-clock elapsed time in fixed sub-steps so slow software frames keep full speed.
  let remaining = Math.min(0.85, rawDt);
  const step = 1 / 45;
  while (remaining > 0.0001) {
    const dt = Math.min(step, remaining);
    stepPhysics(dt);
    remaining -= dt;
  }

  // 1. Crisp landscape beneath the pane (shines cleanly through carved wet streaks).
  ctx.drawImage(sharpCanvas, 0, 0, width, height);

  // 2. Fogged condensation veil with carved wet droplet trails.
  ctx.drawImage(mistLive, 0, 0, width, height);

  // 3. Tiny clinging trail droplets left along vertical streaks.
  for (let i = 0; i < trailBeads.length; i++) {
    const b = trailBeads[i];
    const alpha = Math.min(1, b.life * 0.5);
    ctx.globalAlpha = alpha;
    drawDroplet(b.x, b.y, b.r * 0.94, b.r * 1.08);
  }
  ctx.globalAlpha = 1;

  // 4. Primary gravity-driven refracting beads.
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    const stretch = 1 + Math.min(0.36, d.vy / 480);
    drawDroplet(d.x, d.y, d.r * (1.03 - (stretch - 1) * 0.28), d.r * stretch);
  }

  if (countOut) countOut.textContent = String(drops.length + trailBeads.length);
}

canvas.addEventListener('pointermove', (e) => {
  if (!ready) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  carveMist(px, py, 14);
  if (rand() < 0.35) {
    if (trailBeads.length >= MAX_TRAIL_BEADS) trailBeads.shift();
    trailBeads.push({ x: px + (rand() - 0.5) * 14, y: py + (rand() - 0.5) * 14, r: 3.5 + rand() * 4.5, life: 6 });
  }
});

new ResizeObserver(layout).observe(hero);
layout();

const img = new Image();
img.onload = () => {
  imgRef = img;
  buildSharpBuffer();
  buildBlurredMist(img);
  drops.length = 0;
  for (let i = 0; i < DROP_COUNT; i++) drops.push(makeDrop(false));
  // Pre-warm rain so Frame 0 immediately showcases rich carved trails and mid-run beads.
  const steps = Math.round(WARMUP_SECONDS * 30);
  for (let s = 0; s < steps; s++) stepPhysics(1 / 30);
  ready = true;
  lastTime = performance.now() / 1000;
  render(lastTime);
};
img.src = IMAGE_SRC;

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
