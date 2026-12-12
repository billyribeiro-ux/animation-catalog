/**
 * Stepwell descent: a one-point perspective shaft of symmetrical flights, seen from the rim
 * and walked down by scroll. Landings are projected bands that converge on a vanishing
 * point; each flight is a stepped mass with a saw-toothed inner edge, reversing direction
 * at every landing; the water plane and its shrine niche approach as the camera descends.
 * Everything is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LEVELS = 10;       // landings from rim to well floor
const TAPER = 0.5;       // perspective falloff per landing of depth
const WATER_DEPTH = 9.6; // world depth of the water's far edge
const CAM_END = 6.2;     // how deep the camera stands at full scroll
const FLIGHT_W = 0.34;   // flight width as a share of the half-shaft
const STEPS_PER_FLIGHT = 4;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const landingEl = document.querySelector('[data-landing]');
const markerEl = document.querySelector('[data-marker]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (i) => { const s = Math.sin(i * 173.13 + 91.7) * 43758.5453; return s - Math.floor(s); };
const mix = (c1, c2, t) => `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;

const STONE_NEAR = [189, 142, 104], STONE_FAR = [62, 43, 33];
const STONE_LIT = [226, 194, 152];

function draw(p) {
  const W = window.innerWidth, H = window.innerHeight;
  const CX = W * 0.5, VY = H * 0.42;
  const A = H * 0.62, B = H * 0.34, WV = W * 0.66;
  const cam = p * CAM_END;
  const sig = (e) => 1 / (1 + Math.max(0.05, e) * TAPER);
  const stone = (e) => mix(STONE_NEAR, STONE_FAR, clamp01(e / 9.4) * 0.9);

  ctx.fillStyle = '#190f09';
  ctx.fillRect(0, 0, W, H);

  let yCeilTop = H, yFloorNear = 0;

  // Flights first (they sit behind their landings' near edge), far to near
  for (let i = LEVELS - 1; i >= 0; i--) {
    const e = i - cam;
    if (e < 0.22 || i >= LEVELS - 1) continue;
    const e2 = i + 1 - cam;
    if (e2 < 0.22) continue;
    const s = sig(e), s2 = sig(e2);
    const xL = CX - WV * s, xR = CX + WV * s;
    const yF = VY + A * s, yF2 = VY + A * s2;
    const xL2 = CX - WV * s2, xR2 = CX + WV * s2;
    const fw = (xR - xL) * FLIGHT_W * 0.5, fw2 = (xR2 - xL2) * FLIGHT_W * 0.5;
    const flip = i % 2 === 0; // flights reverse direction on every landing
    const n = STEPS_PER_FLIGHT;
    for (const side of [-1, 1]) {
      const wx = side < 0 ? xL : xR, wx2 = side < 0 ? xL2 : xR2;
      ctx.beginPath();
      ctx.moveTo(wx, yF);
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const y0 = lerp(yF, yF2, t0), y1 = lerp(yF, yF2, t1);
        const x0 = lerp(wx, wx2, t0), x1 = lerp(wx, wx2, t1);
        const w0 = lerp(fw, fw2, t0), w1 = lerp(fw, fw2, t1);
        const long0 = (k % 2 === 0) === flip ? 0.92 : 0.3;
        const long1 = (k % 2 === 0) === flip ? 0.3 : 0.92;
        ctx.lineTo(x0 + side * w0 * long0, y0);
        ctx.lineTo(x1 + side * w1 * long1, y1);
      }
      ctx.lineTo(wx2, yF2);
      ctx.lineTo(wx2 + side * fw2, yF2);
      ctx.lineTo(wx + side * fw, yF);
      ctx.closePath();
      ctx.fillStyle = mix(stone(e), STONE_FAR, 0.32);
      ctx.fill();
      // Lit nosings on the horizontal runs
      ctx.strokeStyle = mix(stone(e), STONE_LIT, 0.55);
      ctx.lineWidth = Math.max(1.4, 3.6 * s);
      for (let k = 0; k < n; k++) {
        const t0 = k / n;
        const y0 = lerp(yF, yF2, t0);
        const x0 = lerp(wx, wx2, t0);
        const w0 = lerp(fw, fw2, t0);
        const long0 = (k % 2 === 0) === flip ? 0.92 : 0.3;
        ctx.beginPath();
        ctx.moveTo(x0 + side * w0 * 0.06, y0);
        ctx.lineTo(x0 + side * w0 * long0, y0);
        ctx.stroke();
      }
    }
  }

  // Landings, far to near: piers, cornice, lit floor edge
  for (let i = LEVELS - 1; i >= 0; i--) {
    const e = i - cam;
    if (e < 0.22) continue;
    const s = sig(e);
    const xL = CX - WV * s, xR = CX + WV * s;
    const yC = VY - B * s, yF = VY + A * s;
    const fw = (xR - xL) * FLIGHT_W * 0.5;
    yCeilTop = Math.min(yCeilTop, yC);
    yFloorNear = Math.max(yFloorNear, yF);

    ctx.fillStyle = stone(e);
    ctx.fillRect(xL, yC, fw, yF - yC);
    ctx.fillRect(xR - fw, yC, fw, yF - yC);
    ctx.fillStyle = mix(STONE_FAR, [28, 18, 12], 0.4);
    ctx.fillRect(xL, yC, xR - xL, Math.max(3, 12 * s));
    ctx.fillStyle = mix(stone(e), STONE_LIT, 0.45);
    ctx.fillRect(xL, yF - Math.max(3, 13 * s), xR - xL, Math.max(3, 13 * s));
    ctx.fillStyle = 'rgba(40, 24, 14, 0.32)';
    for (let k = 0; k < 12; k++) {
      const px = xL + fw + rand(i * 31 + k) * ((xR - xL) - 2 * fw);
      const py = yC + 12 * s + rand(i * 17 + k * 3) * Math.max(4, yF - yC - 16 * s);
      ctx.fillRect(px, py, 2 + rand(k + i) * 3, 1.6);
    }
  }

  // Mouth light above the highest ceiling; the landing you stand on below the nearest floor
  const mouthA = 1 - smooth(0.4, 3.4, cam);
  if (mouthA > 0.01) {
    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, yCeilTop));
    sky.addColorStop(0, `rgba(244, 231, 198, ${0.95 * mouthA})`);
    sky.addColorStop(1, `rgba(214, 178, 130, ${0.35 * mouthA})`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, Math.max(1, yCeilTop));
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      ctx.fillStyle = `rgba(244, 226, 180, ${0.10 * mouthA})`;
      ctx.beginPath();
      ctx.moveTo(CX + side * W * 0.06, 0);
      ctx.lineTo(CX + side * W * 0.3, 0);
      ctx.lineTo(CX + side * W * 0.12, H * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (yFloorNear > 0) {
    ctx.fillStyle = mix(STONE_NEAR, STONE_FAR, 0.3);
    ctx.fillRect(0, yFloorNear, W, H - yFloorNear);
  }

  // Water and the shrine niche — a pool seen through the central void
  const eW = WATER_DEPTH - cam;
  const sW = sig(eW);
  const yWF = VY + A * sW;
  const xWF = WV * sW * (1 - FLIGHT_W);
  const water = ctx.createLinearGradient(0, yWF, 0, H);
  water.addColorStop(0, '#1d3a3e');
  water.addColorStop(1, '#0e2226');
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.moveTo(CX - xWF, yWF);
  ctx.lineTo(CX + xWF, yWF);
  ctx.lineTo(CX + xWF * 1.08, H + 40);
  ctx.lineTo(CX - xWF * 1.08, H + 40);
  ctx.closePath();
  ctx.fill();

  // Shrine niche on the far wall, just above the water line
  const aw = 130 * sW, ah = 170 * sW;
  const glow = ctx.createRadialGradient(CX, yWF - ah * 0.4, 2, CX, yWF - ah * 0.4, aw * 2.4);
  glow.addColorStop(0, `rgba(255, 176, 92, ${0.55 + 0.35 * (1 - sW)})`);
  glow.addColorStop(1, 'rgba(255, 176, 92, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(CX - aw * 2.6, yWF - ah * 3, aw * 5.2, ah * 3.4);
  ctx.beginPath();
  ctx.moveTo(CX - aw / 2, yWF);
  ctx.lineTo(CX - aw / 2, yWF - ah * 0.62);
  ctx.quadraticCurveTo(CX - aw / 2, yWF - ah, CX, yWF - ah);
  ctx.quadraticCurveTo(CX + aw / 2, yWF - ah, CX + aw / 2, yWF - ah * 0.62);
  ctx.lineTo(CX + aw / 2, yWF);
  ctx.closePath();
  ctx.fillStyle = '#3a2415';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 198, 128, 0.9)';
  ctx.lineWidth = Math.max(1.5, 3 * sW);
  ctx.stroke();
  const flame = ctx.createRadialGradient(CX, yWF - ah * 0.42, 1, CX, yWF - ah * 0.42, ah * 0.5);
  flame.addColorStop(0, 'rgba(255, 216, 150, 0.95)');
  flame.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = flame;
  ctx.fillRect(CX - aw, yWF - ah * 1.4, aw * 2, ah * 1.5);

  // Reflections: shrine streak, shimmer, and the mouth's reflection while near the rim
  ctx.globalCompositeOperation = 'lighter';
  const refl = ctx.createLinearGradient(0, yWF, 0, Math.min(H, yWF + ah * 1.6));
  refl.addColorStop(0, 'rgba(255, 176, 92, 0.4)');
  refl.addColorStop(1, 'rgba(255, 176, 92, 0)');
  ctx.fillStyle = refl;
  ctx.fillRect(CX - aw * 0.5, yWF, aw, Math.min(H - yWF, ah * 1.6));
  for (let k = 0; k < 16; k++) {
    const ry = yWF + 6 + rand(k * 7.3) * Math.max(4, H - yWF - 8);
    const rw = (20 + rand(k) * 130) * sW;
    const rx = CX - xWF + rand(k * 3.7) * Math.max(4, xWF * 2 - rw);
    ctx.fillStyle = `rgba(214, 236, 224, ${0.05 + 0.09 * rand(k * 5.1)})`;
    ctx.fillRect(rx, ry, rw, 1.6);
  }
  if (mouthA > 0.01) {
    const sky2 = ctx.createLinearGradient(0, yWF, 0, H);
    sky2.addColorStop(0, `rgba(240, 224, 184, ${0.2 * mouthA})`);
    sky2.addColorStop(1, 'rgba(240, 224, 184, 0)');
    ctx.fillStyle = sky2;
    ctx.fillRect(CX - xWF * 0.5, yWF, xWF, H - yWF);
  }
  ctx.globalCompositeOperation = 'source-over';

  const vig = ctx.createRadialGradient(CX, VY, Math.min(W, H) * 0.32, CX, H * 0.5, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(10, 5, 2, 0)'); vig.addColorStop(1, 'rgba(10, 5, 2, 0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

const state = { p: 0 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw(state.p);
  updateHud();
}

function updateHud() {
  depthEl.textContent = `${(state.p * 22).toFixed(1)} M`;
  const landing = Math.min(LEVELS, 1 + Math.floor(state.p * CAM_END + 0.6));
  landingEl.textContent = `Landing ${landing} / ${LEVELS}`;
  markerEl.style.top = `${state.p * 100}%`;
}

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, {
  p: 1, ease: 'none', duration: 1,
  onUpdate: () => { draw(state.p); updateHud(); },
}, 0);

window.addEventListener('resize', resize);
resize();
