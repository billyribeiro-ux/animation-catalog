import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const SWIRL_STEPS = 190;
const ROUGE_HEX = '#b8251f';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const imgScene = document.getElementById('img-scene');
const imgNoise = document.getElementById('img-noise');

const elClear = document.getElementById('val-clear');
const elBar = document.getElementById('bar-fill');
const elSurface = document.getElementById('val-surface');
const elWave = document.getElementById('val-wave');
const elSlurry = document.getElementById('val-slurry');
const elLoad = document.getElementById('val-load');
const elPhase = document.getElementById('phase-text');

const proxy = { t: 0 };

const DISC_RES = 560;
const buffers = {
  ready: false,
  sharp: makeCanvas(DISC_RES, DISC_RES),
  frost: makeCanvas(DISC_RES, DISC_RES),
  clearMask: makeCanvas(DISC_RES, DISC_RES),
  composited: makeCanvas(DISC_RES, DISC_RES),
  slurry: makeCanvas(DISC_RES, DISC_RES),
  lapSprite: makeCanvas(280, 280),
};

// Deterministic epicycloidal optical polishing curve inside normalized unit disc
const swirlPath = (() => {
  const pts = [];
  for (let i = 0; i <= SWIRL_STEPS; i++) {
    const u = i / SWIRL_STEPS;
    const rad = Math.min(1.06, 0.08 + u * 0.96);
    const theta = u * Math.PI * 6.4 - Math.PI * 0.65;
    // Gentle figure-8 epicycloid modulation mimics real optical pitch-lap strokes
    const wobX = Math.sin(u * Math.PI * 11) * 0.09 * (1 - u * 0.3);
    const wobY = Math.cos(u * Math.PI * 9) * 0.07 * (1 - u * 0.3);
    pts.push({
      x: Math.cos(theta) * rad * 0.86 + wobX,
      y: Math.sin(theta) * rad * 0.86 + wobY,
      u,
    });
  }
  return pts;
})();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function waitForImage(img) {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

function drawCover(tCtx, img, w, h) {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const scale = Math.max(w / iw, h / ih);
  const sw = iw * scale;
  const sh = ih * scale;
  tCtx.drawImage(img, (w - sw) * 0.5, (h - sh) * 0.5, sw, sh);
}

function prepareBuffers() {
  // 1. Sharp magnified optical scene seen through polished lens
  const sCtx = buffers.sharp.getContext('2d');
  drawCover(sCtx, imgScene, DISC_RES, DISC_RES);
  // Crisp distant reticle & horizon contrast marks so focus snap is unmistakable
  sCtx.save();
  sCtx.strokeStyle = 'rgba(255, 246, 224, 0.25)';
  sCtx.lineWidth = 1.2;
  const cx = DISC_RES * 0.5;
  const cy = DISC_RES * 0.5;
  sCtx.beginPath();
  sCtx.arc(cx, cy, DISC_RES * 0.32, 0, Math.PI * 2);
  sCtx.stroke();
  sCtx.beginPath();
  sCtx.moveTo(cx - 26, cy);
  sCtx.lineTo(cx + 26, cy);
  sCtx.moveTo(cx, cy - 26);
  sCtx.lineTo(cx, cy + 26);
  sCtx.stroke();
  sCtx.restore();

  // 2. Heavily ground/frosted borosilicate glass blank
  const fCtx = buffers.frost.getContext('2d');
  fCtx.filter = 'blur(22px) saturate(0.55) brightness(1.06)';
  fCtx.drawImage(buffers.sharp, -18, -18, DISC_RES + 36, DISC_RES + 36);
  fCtx.filter = 'none';

  // Milky frosted scatter wash
  const milky = fCtx.createRadialGradient(
    DISC_RES * 0.38,
    DISC_RES * 0.32,
    18,
    DISC_RES * 0.5,
    DISC_RES * 0.5,
    DISC_RES * 0.54
  );
  milky.addColorStop(0, 'rgba(248, 242, 236, 0.62)');
  milky.addColorStop(0.65, 'rgba(220, 206, 198, 0.52)');
  milky.addColorStop(1, 'rgba(165, 138, 134, 0.58)');
  fCtx.fillStyle = milky;
  fCtx.fillRect(0, 0, DISC_RES, DISC_RES);

  // Fine ground-glass micro-pit grit texture from local /assets/noise.png
  fCtx.save();
  fCtx.globalAlpha = 0.24;
  fCtx.globalCompositeOperation = 'overlay';
  const pat = fCtx.createPattern(imgNoise, 'repeat');
  if (pat) {
    fCtx.fillStyle = pat;
    fCtx.fillRect(0, 0, DISC_RES, DISC_RES);
  }
  fCtx.restore();

  // Faint radial grinding marks left by 1200-grit lap
  fCtx.save();
  fCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  fCtx.lineWidth = 1;
  for (let r = 28; r < DISC_RES * 0.48; r += 16) {
    fCtx.beginPath();
    fCtx.arc(DISC_RES * 0.5, DISC_RES * 0.5, r, 0, Math.PI * 2);
    fCtx.stroke();
  }
  fCtx.restore();

  // 3. Pre-bake physical faceted pitch lap tool sprite coated in deep cerium rouge
  bakePitchLapSprite();
  buffers.ready = true;
}

function bakePitchLapSprite() {
  const c = buffers.lapSprite;
  const lc = c.getContext('2d');
  const cx = c.width * 0.5;
  const cy = c.height * 0.5;
  const r = 104;

  // Cast shadow
  const sh = lc.createRadialGradient(cx + 8, cy + 12, r * 0.4, cx + 8, cy + 12, r + 26);
  sh.addColorStop(0, 'rgba(0,0,0,0.55)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  lc.fillStyle = sh;
  lc.beginPath();
  lc.arc(cx + 8, cy + 12, r + 26, 0, Math.PI * 2);
  lc.fill();

  // Machined brass backing rim
  const rim = lc.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, '#ecc98e');
  rim.addColorStop(0.5, '#8c6131');
  rim.addColorStop(1, '#4c3217');
  lc.fillStyle = rim;
  lc.beginPath();
  lc.arc(cx, cy, r + 7, 0, Math.PI * 2);
  lc.fill();

  // Deep crimson cerium-rouge flooded channel bed
  lc.save();
  lc.beginPath();
  lc.arc(cx, cy, r, 0, Math.PI * 2);
  lc.clip();
  lc.fillStyle = '#8e1b18';
  lc.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Glossy black quilted pitch facets set into the red rouge slurry
  const step = 28;
  for (let gx = -r - step; gx < r + step; gx += step) {
    for (let gy = -r - step; gy < r + step; gy += step) {
      const px = cx + gx + (Math.round(gy / step) % 2 === 0 ? 0 : step * 0.5);
      const py = cy + gy;
      const dist = Math.hypot(px - cx, py - cy);
      if (dist > r + 14) continue;
      lc.fillStyle = '#181011';
      lc.fillRect(px - 9.5, py - 9.5, 19, 19);
      lc.fillStyle = 'rgba(218, 68, 56, 0.28)';
      lc.fillRect(px - 9.5, py - 9.5, 19, 3);
      lc.strokeStyle = '#df4b3e';
      lc.lineWidth = 1.2;
      lc.strokeRect(px - 9.5, py - 9.5, 19, 19);
    }
  }

  // Thick glossy rouge highlight wash swirling over facets
  const sheen = lc.createRadialGradient(cx - 28, cy - 30, 8, cx, cy, r);
  sheen.addColorStop(0, 'rgba(255, 148, 128, 0.34)');
  sheen.addColorStop(0.5, 'rgba(184, 37, 31, 0.14)');
  sheen.addColorStop(1, 'rgba(40, 6, 6, 0.52)');
  lc.fillStyle = sheen;
  lc.fillRect(cx - r, cy - r, r * 2, r * 2);
  lc.restore();

  // Central walnut & brass spindle boss
  const boss = lc.createRadialGradient(cx - 7, cy - 8, 4, cx, cy, 32);
  boss.addColorStop(0, '#f0ce96');
  boss.addColorStop(0.5, '#7c5328');
  boss.addColorStop(1, '#26140c');
  lc.fillStyle = boss;
  lc.beginPath();
  lc.arc(cx, cy, 30, 0, Math.PI * 2);
  lc.fill();
  lc.strokeStyle = 'rgba(255,240,210,0.45)';
  lc.lineWidth = 1.2;
  lc.stroke();

  lc.fillStyle = '#3b1e16';
  lc.beginPath();
  lc.arc(cx, cy, 13, 0, Math.PI * 2);
  lc.fill();
}

function buildSwirlComposite(t) {
  const mCtx = buffers.clearMask.getContext('2d');
  const slCtx = buffers.slurry.getContext('2d');
  const outCtx = buffers.composited.getContext('2d');

  mCtx.clearRect(0, 0, DISC_RES, DISC_RES);
  slCtx.clearRect(0, 0, DISC_RES, DISC_RES);

  const polishP = smooth(0.06, 0.88, t);
  const fullOpen = smooth(0.82, 0.96, t);
  const activeIdx = Math.floor(polishP * (swirlPath.length - 1));
  const half = DISC_RES * 0.5;
  const maxR = DISC_RES * 0.48;

  // Draw deterministic cleared window following the swirling lap path
  if (activeIdx > 1) {
    mCtx.save();
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';
    mCtx.filter = 'blur(14px)';
    mCtx.strokeStyle = '#fff';
    for (let i = 1; i <= activeIdx; i++) {
      const a = swirlPath[i - 1];
      const b = swirlPath[i];
      const width = lerp(76, 118, b.u);
      mCtx.lineWidth = width;
      mCtx.beginPath();
      mCtx.moveTo(half + a.x * maxR, half + a.y * maxR);
      mCtx.lineTo(half + b.x * maxR, half + b.y * maxR);
      mCtx.stroke();
    }
    mCtx.filter = 'none';
    mCtx.restore();

    // Rich wet deep-red cerium rouge slurry swirl along active zone!
    const rougeFade = 1 - smooth(0.76, 0.96, t);
    if (rougeFade > 0.02) {
      slCtx.save();
      slCtx.lineCap = 'round';
      slCtx.lineJoin = 'round';
      const trailStart = Math.max(1, activeIdx - 78);
      for (let i = trailStart; i <= activeIdx; i++) {
        const a = swirlPath[i - 1];
        const b = swirlPath[i];
        const age = (i - trailStart) / Math.max(1, activeIdx - trailStart);
        const ax = half + a.x * maxR;
        const ay = half + a.y * maxR;
        const bx = half + b.x * maxR;
        const by = half + b.y * maxR;

        // Outer wet terracotta-crimson rouge ridge
        slCtx.strokeStyle = `rgba(186, 36, 30, ${age * 0.56 * rougeFade})`;
        slCtx.lineWidth = lerp(34, 86, age);
        slCtx.beginPath();
        slCtx.moveTo(ax, ay);
        slCtx.lineTo(bx, by);
        slCtx.stroke();

        // Fine concentric bright slurry groove streaks
        slCtx.strokeStyle = `rgba(232, 92, 68, ${age * 0.34 * rougeFade})`;
        slCtx.lineWidth = lerp(3, 8, age);
        const off = Math.sin(i * 0.7) * 26;
        slCtx.beginPath();
        slCtx.moveTo(ax + off, ay - off * 0.6);
        slCtx.lineTo(bx + off, by - off * 0.6);
        slCtx.stroke();
      }
      slCtx.restore();
    }
  }

  // Fill entire clear aperture cleanly at end of polish
  if (fullOpen > 0.01) {
    mCtx.save();
    mCtx.globalAlpha = fullOpen;
    mCtx.fillStyle = '#fff';
    mCtx.fillRect(0, 0, DISC_RES, DISC_RES);
    mCtx.restore();
  }

  // Composite: frosted glass base + masked razor-sharp interior!
  outCtx.clearRect(0, 0, DISC_RES, DISC_RES);
  outCtx.drawImage(buffers.frost, 0, 0);

  // Build masked sharp image cleanly in a temporary step via globalCompositeOperation
  const tmp = makeCanvas(DISC_RES, DISC_RES);
  const tc = tmp.getContext('2d');
  tc.drawImage(buffers.clearMask, 0, 0);
  tc.globalCompositeOperation = 'source-in';
  tc.drawImage(buffers.sharp, 0, 0);

  outCtx.drawImage(tmp, 0, 0);

  // Layer the wet deep-red cerium rouge slurry swirl above the seam
  outCtx.drawImage(buffers.slurry, 0, 0);

  // Return current lap position along path
  return swirlPath[Math.min(activeIdx, swirlPath.length - 1)];
}

function drawBrassBezel(cx, cy, r) {
  ctx.save();
  // Machined brass & gunmetal optical cell ring (recess shadow drawn underneath glass!)
  const ringGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  ringGrad.addColorStop(0, '#e8c488');
  ringGrad.addColorStop(0.28, '#8d6436');
  ringGrad.addColorStop(0.55, '#3b2b20');
  ringGrad.addColorStop(0.82, '#c89b60');
  ringGrad.addColorStop(1, '#4c3219');
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 12, 0, Math.PI * 2);
  ctx.stroke();

  // Inner dark retaining lip
  ctx.strokeStyle = '#18100d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
  ctx.stroke();

  // Precision vernier degree ticks around the brass bezel
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 9 === 0;
    const r0 = r + (major ? 4 : 7);
    const r1 = r + 18;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // 4 cardinal machined clamps
  [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((a) => {
    ctx.save();
    ctx.translate(cx + Math.cos(a) * (r + 18), cy + Math.sin(a) * (r + 18));
    ctx.rotate(a);
    ctx.fillStyle = '#2d201a';
    ctx.fillRect(-10, -14, 20, 28);
    ctx.strokeStyle = '#e0b878';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-10, -14, 20, 28);
    ctx.fillStyle = '#d4a96a';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Dried crimson rouge pool clinging along the lower bezel flange
  ctx.save();
  ctx.strokeStyle = 'rgba(184, 37, 31, 0.65)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, Math.PI * 0.32, Math.PI * 0.68);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawOpticalFringeAndGloss(cx, cy, r, t) {
  const clearAmt = smooth(0.55, 0.98, t);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Chromatic dispersion fringe bloom around polished rim!
  if (clearAmt > 0.04) {
    // Warm amber-red fringe on outer left-bottom
    ctx.strokeStyle = `rgba(255, 118, 72, ${clearAmt * 0.65})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx + 3, cy + 3, r - 3, Math.PI * 0.12, Math.PI * 1.15);
    ctx.stroke();

    // Cool cyan-violet fringe on upper-right rim
    ctx.strokeStyle = `rgba(92, 224, 255, ${clearAmt * 0.62})`;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 3, r - 3, Math.PI * 1.05, Math.PI * 2.18);
    ctx.stroke();

    // Subtle rainbow Newton interference bloom near the bevel edge
    for (let i = 0; i < 3; i++) {
      const rr = r - 14 - i * 11;
      const hue = i === 0 ? '255, 196, 112' : i === 1 ? '104, 220, 255' : '228, 128, 255';
      ctx.strokeStyle = `rgba(${hue}, ${clearAmt * (0.24 - i * 0.06)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, Math.PI * 0.92, Math.PI * 1.72);
      ctx.stroke();
    }

    // Broad specular softbox reflection gleaming on convex crown glass
    const gloss = ctx.createRadialGradient(
      cx - r * 0.36,
      cy - r * 0.38,
      10,
      cx - r * 0.25,
      cy - r * 0.28,
      r * 0.62
    );
    gloss.addColorStop(0, `rgba(255, 252, 245, ${clearAmt * 0.42})`);
    gloss.addColorStop(0.45, `rgba(255, 245, 232, ${clearAmt * 0.12})`);
    gloss.addColorStop(1, 'rgba(255, 245, 232, 0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Tight crisp curved catchlight
    ctx.strokeStyle = `rgba(255, 252, 244, ${clearAmt * 0.68})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 24, Math.PI * 1.13, Math.PI * 1.38);
    ctx.stroke();
  }

  ctx.restore();
}

function drawRougeDroplets(cx, cy, r) {
  const drops = [
    [-0.96, 0.72, 7],
    [-0.84, 0.86, 4.5],
    [0.78, 0.88, 6],
    [0.98, 0.66, 8.5],
    [1.08, 0.56, 3.8],
    [-1.08, 0.5, 4.2],
  ];
  ctx.save();
  for (const [ox, oy, dr] of drops) {
    const x = cx + ox * r * 1.08;
    const y = cy + oy * r * 1.06;
    ctx.fillStyle = ROUGE_HEX;
    ctx.beginPath();
    ctx.arc(x, y, dr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 190, 175, 0.55)';
    ctx.beginPath();
    ctx.arc(x - dr * 0.3, y - dr * 0.3, dr * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(t) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  if (!buffers.ready) return;

  const compact = vw < 720;
  const railRight = compact ? 168 : 352;
  const availW = vw - railRight - (compact ? 18 : 64);
  const r = Math.min(vh * (compact ? 0.38 : 0.375), availW * (compact ? 0.44 : 0.36), 270);
  const cx = railRight + availW * 0.5;
  const cy = vh * 0.5;

  // Faint machined workbench concentric rules behind the optical cell
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 169, 106, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Slightly blurred surrounding workshop backdrop referencing the same landscape
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.filter = 'blur(18px) brightness(0.65)';
  ctx.drawImage(buffers.sharp, cx - r * 1.45, cy - r * 1.15, r * 2.9, r * 2.3);
  ctx.filter = 'none';
  ctx.restore();

  // Update swirl mask + red cerium-oxide rouge slurry layer
  const lapPt = buildSwirlComposite(t);

  // Rouge splash droplets on the dark bench beside the bezel
  drawRougeDroplets(cx, cy, r);

  // Outer workshop recess shadow UNDER the glass blank so the lens stays radiant
  const sh = ctx.createRadialGradient(cx, cy, r + 4, cx, cy, r + 62);
  sh.addColorStop(0, 'rgba(0,0,0,0.68)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 62, 0, Math.PI * 2);
  ctx.fill();

  // Draw the circular borosilicate glass blank
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(buffers.composited, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // Optical chromatic fringe bloom + Newton rings + specular gloss
  drawOpticalFringeAndGloss(cx, cy, r, t);

  // Brass & gunmetal retaining cell bezel
  drawBrassBezel(cx, cy, r);

  // Physical pitch lap tool trajectory:
  //   0%  -> poised at upper-left shoulder of blank
  //   50% -> actively swirling right along the rouge clearing front
  //   100%-> cleanly parked off lower-right bezel margin
  let lx, ly, lScale, lRot;
  const lapSize = r * 0.72;
  if (t < 0.08) {
    const k = smooth(0.0, 0.08, t);
    lx = lerp(cx - r * 0.92, cx + lapPt.x * r * 0.85, k);
    ly = lerp(cy - r * 0.62, cy + lapPt.y * r * 0.85, k);
    lScale = lerp(1.04, 0.96, k);
    lRot = lerp(-0.35, 0.0, k);
  } else if (t <= 0.84) {
    lx = cx + lapPt.x * r * 0.84;
    ly = cy + lapPt.y * r * 0.84;
    lScale = 0.96;
    lRot = t * Math.PI * 3.2;
  } else {
    const k = smooth(0.84, 1.0, t);
    lx = lerp(cx + lapPt.x * r * 0.84, cx + r * 1.12, k);
    ly = lerp(cy + lapPt.y * r * 0.84, cy + r * 0.68, k);
    lScale = lerp(0.96, 0.84, k);
    lRot = lerp(0.84 * Math.PI * 3.2, Math.PI * 3.6, k);
  }

  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(lRot);
  ctx.scale(lScale, lScale);
  ctx.drawImage(buffers.lapSprite, -lapSize * 0.5, -lapSize * 0.5, lapSize, lapSize);
  ctx.restore();

  // Subtle top-of-cell degree readout tag
  if (!compact) {
    ctx.save();
    ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(212, 169, 106, 0.72)';
    ctx.textAlign = 'center';
    ctx.fillText('BK-7 CROWN BLANK · Ø 240 MM', cx, cy - r - 34);
    ctx.restore();
  }

  // Update telemetry readouts
  const clearPct = Math.round(smooth(0.05, 0.94, t) * 100);
  elClear.textContent = `${clearPct}%`;
  elBar.style.width = `${clearPct}%`;

  if (t < 0.2) {
    elPhase.textContent = 'FROSTED BLANK';
    elSurface.textContent = '1200 GRIT';
    elWave.textContent = 'λ / 0.4';
    elSlurry.textContent = 'PRIMED';
    elLoad.textContent = '0.0 kgf';
  } else if (t < 0.82) {
    elPhase.textContent = 'MID-POLISH SWIRL';
    elSurface.textContent = 'FIGURING';
    elWave.textContent = `λ / ${lerp(0.8, 8.5, t).toFixed(1)}`;
    elSlurry.textContent = 'CeO₂ WET';
    elLoad.textContent = '4.2 kgf';
  } else {
    elPhase.textContent = 'CLEAR + FRINGE';
    elSurface.textContent = 'SPECULAR';
    elWave.textContent = 'λ / 14';
    elSlurry.textContent = 'RINSED';
    elLoad.textContent = '0.0 kgf';
  }
}

async function init() {
  await Promise.all([waitForImage(imgScene), waitForImage(imgNoise)]);
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  prepareBuffers();

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    proxy.t = 1;
    render(1);
    return;
  }

  render(0);

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });

  window.addEventListener('resize', () => render(proxy.t));
}

init();
