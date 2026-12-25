import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const filmCanvas = document.getElementById('film-canvas');
const filmCtx = filmCanvas.getContext('2d', { willReadFrequently: false });
const fxCanvas = document.getElementById('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');
const shell = document.getElementById('frame-shell');

const titleEl = document.getElementById('title');
const deckEl = document.getElementById('deck');
const hudPhase = document.getElementById('hud-phase');
const hudReadout = document.getElementById('hud-readout');
const hudNote = document.getElementById('hud-note');
const hudCount = document.getElementById('hud-count');
const scrollFill = document.getElementById('scroll-fill');

const FW = 320;
const FH = 180;
const imgData = filmCtx.createImageData(FW, FH);
const px = imgData.data;

// Precompute relief field from actual rendered headline on an offscreen canvas
const maskData = new Float32Array(FW * FH);
const rimData = new Float32Array(FW * FH);

function buildHeadlineMask() {
  // Measure exact rendered headline rect relative to frame-shell so drainage halo hugs the real text seamlessly
  const sRect = shell.getBoundingClientRect();
  const tRect = titleEl.getBoundingClientRect();
  const cx = ((tRect.left + tRect.width * 0.5) - sRect.left) / Math.max(1, sRect.width);
  const cy = ((tRect.top + tRect.height * 0.5) - sRect.top) / Math.max(1, sRect.height);
  const hw = (tRect.width / Math.max(1, sRect.width)) * 0.52;
  const hh = (tRect.height / Math.max(1, sRect.height)) * 0.54;

  for (let y = 0; y < FH; y++) {
    const ny = y / FH;
    const dy = (ny - cy) / Math.max(0.05, hh);
    for (let x = 0; x < FW; x++) {
      const nx = x / FW;
      const dx = (nx - cx) / Math.max(0.05, hw);
      // Soft rounded superellipse capsule wrapping the stacked two-line headline
      const r = Math.pow(Math.abs(dx), 2.8) + Math.pow(Math.abs(dy), 2.8);
      const dist = Math.pow(r, 1 / 2.8);

      const core = 1 - smooth(0.76, 1.08, dist);
      const halo = 1 - smooth(0.86, 1.62, dist);
      const i = y * FW + x;
      maskData[i] = core;
      rimData[i] = halo;
    }
  }
}

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function smooth(a, b, v) {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
}

// Deterministic pseudo-random generator for hanging & flying droplets
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(41827);
const droplets = [];

// Top-bar hanging beaded curtain (always sits cleanly outside headline)
for (let i = 0; i < 42; i++) {
  const u = (i + 0.35 + (rng() - 0.5) * 0.45) / 42;
  const isBig = rng() > 0.72;
  droplets.push({
    kind: 'hang',
    x: u,
    y0: 0.015 + rng() * 0.025,
    yLen: isBig ? 0.08 + rng() * 0.14 : 0.025 + rng() * 0.06,
    r: isBig ? 9 + rng() * 14 : 3.5 + rng() * 6.5,
    hue: rng() * 360,
    delay: rng() * 0.25,
  });
}

// Bottom pooled beads
for (let i = 0; i < 34; i++) {
  const u = (i + 0.5 + (rng() - 0.5) * 0.5) / 34;
  const isBig = rng() > 0.65;
  droplets.push({
    kind: 'base',
    x: u,
    y: 0.965 - rng() * 0.045,
    r: isBig ? 8 + rng() * 13 : 3.5 + rng() * 6,
    hue: rng() * 360,
    delay: rng() * 0.2,
  });
}

// Exploding perimeter beads flung outward away from headline center
for (let i = 0; i < 66; i++) {
  const angle = (i / 66) * Math.PI * 2 + (rng() - 0.5) * 0.12;
  const rx = 0.29 + rng() * 0.19;
  const ry = 0.30 + rng() * 0.17;
  const cx = 0.5 + Math.cos(angle) * rx;
  const cy = 0.5 + Math.sin(angle) * ry;
  droplets.push({
    kind: 'burst',
    angle,
    x: cx,
    y: cy,
    vx: Math.cos(angle) * (0.045 + rng() * 0.09),
    vy: Math.sin(angle) * (0.045 + rng() * 0.08) + 0.035,
    r: 3 + rng() * rng() * 18,
    hue: (angle * 57.3 + rng() * 90 + 360) % 360,
    delay: rng() * 0.18,
  });
}

let fxW = 1192;
let fxH = 652;
let dpr = 1;

function resizeFx() {
  const rect = shell.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  fxW = Math.max(1, Math.round(rect.width));
  fxH = Math.max(1, Math.round(rect.height));
  fxCanvas.width = Math.round(fxW * dpr);
  fxCanvas.height = Math.round(fxH * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Physical thin-film interference RGB cosine approximation (soap n = 1.333)
function writeInterference(hNm, alpha, idx, specular) {
  const opd = 2.666 * hNm;
  // Slightly rich saturated optical primaries mimicking real dark-backed soap film
  let r = 0.5 + 0.5 * Math.cos((6.28318 * opd) / 640 + 3.14159);
  let g = 0.5 + 0.5 * Math.cos((6.28318 * opd) / 532 + 3.14159);
  let b = 0.5 + 0.5 * Math.cos((6.28318 * opd) / 452 + 3.14159);

  // Subtle boost to jewel-tone contrast
  r = Math.pow(r, 0.85) * 238;
  g = Math.pow(g, 0.85) * 238;
  b = Math.pow(b, 0.85) * 246;

  // Add curved studio softbox glint
  const s = specular * 215;
  const a = clamp(alpha, 0, 1);

  // Blend onto darkroom obsidian (#06070a)
  px[idx] = Math.min(255, 6 + (r - 6) * a + s * 0.92 * a);
  px[idx + 1] = Math.min(255, 7 + (g - 7) * a + s * 0.96 * a);
  px[idx + 2] = Math.min(255, 11 + (b - 11) * a + s * 1.0 * a);
  px[idx + 3] = 255;
}

function drawDroplet(ctx, x, y, r, hue, alpha) {
  if (alpha <= 0.01 || r < 1.2) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft dark optical core
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 12, 20, 0.62)';
  ctx.fill();

  // Iridescent rainbow outer rim arc (warm/cool opposing arcs)
  ctx.lineWidth = Math.max(1.1, r * 0.14);
  ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 92%, 72%, 0.88)`;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.92, -Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  ctx.strokeStyle = `hsla(${((hue + 145) % 360).toFixed(0)}, 95%, 74%, 0.82)`;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.92, Math.PI * 0.9, Math.PI * 1.82);
  ctx.stroke();

  // Fine glossy outer rim
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp studio window highlight crescent (top-left)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.34, r * 0.28, r * 0.15, -Math.PI * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Tiny opposing caustic glint
  if (r > 5.5) {
    ctx.fillStyle = `hsla(${((hue + 40) % 360).toFixed(0)}, 95%, 84%, 0.72)`;
    ctx.beginPath();
    ctx.arc(x + r * 0.34, y + r * 0.34, Math.max(1.1, r * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function render(t) {
  scrollFill.style.transform = `scaleY(${t.toFixed(4)})`;

  // Choreographic phases:
  // 0.0 -> 0.55: intact lush iridescent swirl drains downward & parts around headline
  // 0.55 -> 1.0: film snaps open from center into crisp hanging & exploding droplets
  const drain = smooth(0.06, 0.62, t);
  const burst = smooth(0.56, 0.96, t);
  const ruptureRadius = burst * 1.38; // normalized distance across frame
  const sheetAlphaBase = 1 - smooth(0.76, 1.0, t);

  // Render thin-film interference field
  const phaseShift = t * 4.2;
  for (let y = 0; y < FH; y++) {
    const ny = y / FH;
    const dy = (ny - 0.5) * 1.15;

    for (let x = 0; x < FW; x++) {
      const nx = x / FW;
      const dx = (nx - 0.5) * 1.95;
      const pIdx = y * FW + x;
      const idx = pIdx * 4;

      const core = maskData[pIdx];
      const halo = rimData[pIdx];

      // Organic swirling domain warp
      const wx = nx * 4.8 + Math.sin(ny * 5.2 + phaseShift * 0.7) * 0.78;
      const wy = ny * 4.1 + Math.cos(nx * 4.4 - phaseShift * 0.55) * 0.65;
      const swirlA = Math.sin(wx * 1.45 + Math.cos(wy * 1.6 + phaseShift * 0.4) * 1.45);
      const swirlB = Math.cos(wy * 1.9 - Math.sin(wx * 1.35 - phaseShift * 0.5) * 1.35);
      const swirlC = Math.sin((dx * dx + dy * dy) * 3.1 - phaseShift * 0.65);

      // Base intact thickness: lush multi-order interference (260..860 nm)
      let hNm = 520 + swirlA * 175 + swirlB * 115 + swirlC * 85;

      // Subtle ghost relief beneath intact film
      hNm += halo * (1 - drain) * 65;

      // Drainage state: gravity pulls fluid downward; top thins to Newton black film (~70nm),
      // bottom pools thick vibrant rainbow bands (~920nm), contours wrap around headline halo!
      const drainedH = 75 + Math.pow(ny, 1.25) * 760 + swirlA * 95 + halo * 240 - core * 310;
      hNm = hNm * (1 - drain) + drainedH * drain;

      // Soft curved window softbox reflections across intact soap dome
      const spec1 = Math.exp(-Math.pow((nx - 0.24 - drain * 0.05) * 5.2 + (ny - 0.24) * 2.2, 2)) * 0.52;
      const spec2 = Math.exp(-Math.pow((nx - 0.78) * 6.0 - (ny - 0.66) * 2.4, 2)) * 0.28;
      const spec = (spec1 + spec2) * (1 - burst * 0.85);

      // Visibility alpha:
      // State 0: full taut rich sheet (~0.94)
      // State 1: top Newton-black film fades translucent while thick lower/mid bands gleam brightly;
      //          exact center behind headline clears softly so bone-white type pops cleanly inside an iridescent meniscus!
      let alpha = 0.94 - drain * (1 - ny) * 0.56;
      alpha -= drain * core * 0.72;
      // Bright luminous meniscus rim clinging right around headline contour during draining!
      const meniscusRing = drain * Math.max(0, halo - core * 0.85) * (1 - burst);
      alpha += meniscusRing * 0.82;
      hNm += meniscusRing * 195;

      // Burst rupture opening radially from center
      const dist = Math.hypot(dx * 0.58, dy);
      if (burst > 0.001) {
        const edgeNoise = (swirlA * 0.06 + swirlB * 0.05);
        const holeEdge = ruptureRadius + edgeNoise;
        const intactMask = smooth(holeEdge - 0.08, holeEdge + 0.05, dist);
        // Bright popping rim ring right on the retracting soap lip
        const lip = Math.exp(-Math.pow((dist - holeEdge) / 0.055, 2)) * (1 - burst * 0.6);
        alpha = alpha * intactMask * sheetAlphaBase + lip * 0.85;
        hNm += lip * 210;
      }

      // Fade film slightly near dark bevel edges for natural wire-frame contact
      const edgeDark = 1 - Math.max(0, Math.abs(nx - 0.5) - 0.44) * 3.5;
      alpha *= clamp(edgeDark, 0.45, 1);

      writeInterference(Math.max(40, hNm), alpha, idx, spec);
    }
  }
  filmCtx.putImageData(imgData, 0, 0);

  // Foreground typography reveals crisply as the film drains & bursts
  const titleAlpha = 0.16 + smooth(0.14, 0.48, t) * 0.84;
  const titleScale = 0.965 + t * 0.035;
  titleEl.style.opacity = titleAlpha.toFixed(3);
  titleEl.style.transform = `scale(${titleScale.toFixed(4)})`;
  titleEl.style.textShadow =
    drain > 0.25 && burst < 0.75
      ? '0 0 28px rgba(110, 232, 255, 0.45), 0 0 60px rgba(255, 102, 212, 0.34), 0 12px 44px rgba(0,0,0,0.75)'
      : '0 16px 52px rgba(0, 0, 0, 0.75)';

  const deckAlpha = smooth(0.58, 0.88, t);
  deckEl.style.opacity = deckAlpha.toFixed(3);
  deckEl.style.transform = `translateY(${((1 - deckAlpha) * 14).toFixed(1)}px)`;

  // Render crisp high-DPR foreground fx (meniscus beads, curved frame glint, burst droplets)
  fxCtx.clearRect(0, 0, fxW, fxH);

  // Subtle shimmering wet rim around top/bottom wireframe bars
  fxCtx.save();
  const topGrad = fxCtx.createLinearGradient(0, 0, fxW, 0);
  topGrad.addColorStop(0, 'rgba(110, 240, 255, 0.35)');
  topGrad.addColorStop(0.5, 'rgba(255, 118, 218, 0.42)');
  topGrad.addColorStop(1, 'rgba(255, 224, 128, 0.35)');
  fxCtx.fillStyle = topGrad;
  fxCtx.globalAlpha = 0.25 + burst * 0.55;
  fxCtx.fillRect(0, 0, fxW, 5);
  fxCtx.fillRect(0, fxH - 5, fxW, 5);
  fxCtx.restore();

  // Retreating faint shock-ring during early rupture
  if (burst > 0.04 && burst < 0.92) {
    const ringAlpha = Math.sin(burst * Math.PI) * 0.55;
    fxCtx.save();
    fxCtx.globalAlpha = ringAlpha;
    fxCtx.lineWidth = 2.2;
    fxCtx.setLineDash([12, 10]);
    fxCtx.strokeStyle = 'rgba(220, 245, 255, 0.85)';
    fxCtx.beginPath();
    fxCtx.ellipse(
      fxW * 0.5,
      fxH * 0.5,
      fxW * 0.58 * ruptureRadius,
      fxH * 0.62 * ruptureRadius,
      0,
      0,
      Math.PI * 2
    );
    fxCtx.stroke();
    fxCtx.restore();
  }

  // Droplets appear gently during late drain, explode cleanly into crystal beads in burst!
  const beadFade = smooth(0.42, 0.72, t);
  if (beadFade > 0.01) {
    for (const d of droplets) {
      const localP = clamp((t - 0.45 - d.delay * 0.35) / 0.48);
      if (localP <= 0) continue;

      if (d.kind === 'hang') {
        const dropY = (d.y0 + d.yLen * (0.25 + 0.75 * smooth(0.4, 1, t))) * fxH;
        const dropX = d.x * fxW;
        // Thin capillary hanging filament
        fxCtx.save();
        fxCtx.globalAlpha = localP * 0.48;
        fxCtx.strokeStyle = 'rgba(225, 244, 255, 0.7)';
        fxCtx.lineWidth = Math.max(0.8, d.r * 0.09);
        fxCtx.beginPath();
        fxCtx.moveTo(dropX, 0);
        fxCtx.lineTo(dropX, Math.max(0, dropY - d.r * 0.85));
        fxCtx.stroke();
        fxCtx.restore();
        drawDroplet(fxCtx, dropX, dropY, d.r * (0.55 + 0.45 * localP), d.hue, localP);
      } else if (d.kind === 'base') {
        drawDroplet(
          fxCtx,
          d.x * fxW,
          d.y * fxH,
          d.r * (0.5 + 0.5 * localP),
          d.hue,
          localP * 0.92
        );
      } else {
        const spread = burst;
        const x = (d.x + d.vx * spread * 1.15) * fxW;
        const y = (d.y + d.vy * spread * 1.05) * fxH;
        // Avoid dropping directly across the middle of the headline
        drawDroplet(fxCtx, x, y, d.r * (0.35 + 0.75 * localP), d.hue, smooth(0.55, 0.78, t) * 0.96);
      }
    }
  }

  // HUD readouts
  const nm = Math.round(640 - drain * 460 - burst * 180);
  if (t < 0.25) {
    hudPhase.textContent = '01 / Film Intact';
    hudReadout.textContent = `Thickness ${nm} nm`;
    hudNote.textContent = 'Iridescent swirl suspended across brushed wire frame';
    hudCount.textContent = 'Sheet 100%';
  } else if (t < 0.72) {
    hudPhase.textContent = '02 / Draining Bands';
    hudReadout.textContent = `Crown ${Math.max(60, nm)} nm`;
    hudNote.textContent = 'Gravity parts interference contours around raised letterforms';
    hudCount.textContent = `Film ${Math.round((1 - drain * 0.48) * 100)}%`;
  } else {
    hudPhase.textContent = '03 / Burst Beads';
    hudReadout.textContent = 'Capillary Snap';
    hudNote.textContent = 'Film ruptures into hanging meniscus chains and flying droplets';
    hudCount.textContent = `${droplets.length} Beads`;
  }
}

async function init() {
  try {
    await document.fonts.load('850 64px "Mona Sans Var"');
  } catch {
    // Fallback font already available
  }
  buildHeadlineMask();
  resizeFx();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { t: 0 };

  if (reduced) {
    render(0.5);
  } else {
    render(0);
    gsap.to(proxy, {
      t: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
      },
      onUpdate: () => render(proxy.t),
    });
  }

  window.addEventListener('resize', () => {
    resizeFx();
    buildHeadlineMask();
    render(reduced ? 0.5 : proxy.t);
    ScrollTrigger.refresh();
  });
}

init();
