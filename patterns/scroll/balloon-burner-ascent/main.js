/**
 * Hot-air balloon, inflation to dawn drift. Scroll drives altitude and the burner: a limp
 * envelope on dew grass inflates, the burner flare lights the nylon from inside as the
 * basket lifts, and the flight ends over patchwork fields with other balloons aloft. The
 * whole scene is a pure function of scroll progress, so every stop settles at once.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BURN_WINDOW = [0.28, 0.62]; // progress span in which the burner fires
const LIFT = [0.22, 0.58];        // progress span of the lift-off
const ALT_M = 540;                // metres reached at full scroll
const PANELS = ['#c9523b', '#e79a3c', '#8a4a32', '#e9dcc2', '#b3722f'];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const altEl = document.querySelector('[data-alt]');
const burnEl = document.querySelector('[data-burn]');
const barEl = document.querySelector('[data-bar]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (c1, c2, t) => `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;

function envelopePath(bx, by, EW, EH) {
  const top = by - EH / 2, mouth = by + EH * 0.36;
  ctx.beginPath();
  ctx.moveTo(bx, top);
  ctx.bezierCurveTo(bx - EW * 0.42, top + EH * 0.08, bx - EW * 0.5, by - EH * 0.1, bx - EW * 0.34, mouth - EH * 0.04);
  ctx.lineTo(bx - EW * 0.17, mouth);
  ctx.lineTo(bx + EW * 0.17, mouth);
  ctx.bezierCurveTo(bx + EW * 0.5, by - EH * 0.1, bx + EW * 0.42, top + EH * 0.08, bx, top);
  ctx.closePath();
}

function balloon(bx, by, EW, EH, burn, tint) {
  const mouth = by + EH * 0.36;
  envelopePath(bx, by, EW, EH);
  ctx.fillStyle = tint === 'far' ? 'rgba(120, 90, 80, 0.85)' : '#e9dcc2';
  ctx.fill();

  if (tint !== 'far') {
    ctx.save();
    envelopePath(bx, by, EW, EH);
    ctx.clip();
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = PANELS[k];
      ctx.fillRect(bx - EW / 2 + (k * EW) / 5, by - EH / 2, EW / 5 + 1, EH);
    }
    ctx.strokeStyle = 'rgba(60, 30, 20, 0.5)';
    ctx.lineWidth = 2;
    for (let k = 1; k < 5; k++) {
      const gx = bx - EW / 2 + (k * EW) / 5;
      ctx.beginPath();
      ctx.moveTo(bx, by - EH / 2);
      ctx.quadraticCurveTo(gx, by, gx, mouth);
      ctx.stroke();
    }
    if (burn > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(bx, mouth - EH * 0.16, EW * 0.05, bx, mouth - EH * 0.16, EW * 0.78);
      glow.addColorStop(0, `rgba(255, 190, 110, ${0.8 * burn})`);
      glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(bx - EW, by - EH, EW * 2, EH * 1.6);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
  ctx.strokeStyle = tint === 'far' ? 'rgba(90, 66, 60, 0.8)' : 'rgba(60, 32, 20, 0.75)';
  ctx.lineWidth = tint === 'far' ? 1.5 : 2.5;
  envelopePath(bx, by, EW, EH);
  ctx.stroke();
  return mouth;
}

function draw(p) {
  const W = window.innerWidth, H = window.innerHeight;
  const alt = smooth(0.12, 0.92, p);
  const burn = smooth(BURN_WINDOW[0], BURN_WINDOW[0] + 0.12, p) * (1 - smooth(BURN_WINDOW[1], BURN_WINDOW[1] + 0.16, p));
  const hY = lerp(H * 0.68, H * 0.57, alt); // horizon stays below the copy column

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix([29, 34, 64], [66, 100, 156], p));
  sky.addColorStop(0.55, mix([56, 50, 86], [172, 144, 148], p));
  sky.addColorStop(1, mix([102, 68, 88], [248, 200, 140], p));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun
  const sunX = W * 0.66, sunY = lerp(H * 0.74, H * 0.3, alt);
  const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, H * 0.42);
  halo.addColorStop(0, `rgba(255, 214, 150, ${0.5 + 0.4 * p})`);
  halo.addColorStop(1, 'rgba(255, 190, 120, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = `rgba(255, 236, 200, ${0.55 + 0.45 * p})`;
  ctx.beginPath(); ctx.arc(sunX, sunY, 20 + 10 * p, 0, Math.PI * 2); ctx.fill();

  // Patchwork fields below the horizon, revealed with altitude
  const fieldsA = smooth(0.4, 0.78, p);
  if (fieldsA > 0.01) {
    ctx.save();
    ctx.globalAlpha = fieldsA;
    const tones = ['#7d8f4d', '#c2a44e', '#8a6a42', '#55683a', '#a3b062', '#6d7f46'];
    let py = hY;
    for (let row = 0; row < 7; row++) {
      const ny = hY + (H - hY) * Math.pow((row + 1) / 7, 1.55);
      let px = -40;
      let k = 0;
      while (px < W + 40) {
        const fw = 120 + rand(row * 31 + k) * 230;
        ctx.fillStyle = tones[Math.floor(rand(row * 7 + k * 3) * tones.length)];
        ctx.fillRect(px, py, fw + 1, ny - py + 1);
        px += fw;
        k++;
      }
      ctx.fillStyle = 'rgba(38, 48, 28, 0.7)';
      ctx.fillRect(-40, ny - 2, W + 80, 3);
      py = ny;
    }
    const haze = ctx.createLinearGradient(0, hY, 0, hY + H * 0.18);
    haze.addColorStop(0, `rgba(248, 214, 170, ${0.75 * fieldsA})`);
    haze.addColorStop(1, 'rgba(248, 214, 170, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, hY, W, H * 0.18);
    ctx.restore();
  }

  // Near ground: dew grass and mist at low altitude
  const groundA = 1 - smooth(0.5, 0.92, p);
  if (groundA > 0.01) {
    const gy = lerp(H * 0.84, hY + 8, smooth(0, 0.5, p));
    const g = ctx.createLinearGradient(0, gy, 0, H);
    g.addColorStop(0, mix([44, 56, 40], [86, 104, 62], p));
    g.addColorStop(1, '#1c2417');
    ctx.fillStyle = g;
    ctx.globalAlpha = groundA;
    ctx.fillRect(0, gy, W, H - gy);
    const dewFade = 1 - smooth(0.35, 0.6, p); // dew belongs to the early grass, never the fields
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(226, 240, 224, ${(0.14 + 0.2 * rand(i + 5)) * groundA * dewFade})`;
      ctx.fillRect(rand(i * 3.3) * W, gy + rand(i * 9.1 + 2) * (H - gy) * 0.8, 2.2, 2.2);
    }
    const mist = ctx.createLinearGradient(0, gy - H * 0.1, 0, gy + H * 0.1);
    mist.addColorStop(0, 'rgba(226, 214, 208, 0)');
    mist.addColorStop(0.5, `rgba(226, 214, 208, ${0.16 * groundA})`);
    mist.addColorStop(1, 'rgba(226, 214, 208, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, gy - H * 0.1, W, H * 0.2);
    ctx.globalAlpha = 1;
  }

  // The balloon
  const bx = W * 0.54;
  const lift = smooth(LIFT[0], LIFT[1], p);
  const inflate = smooth(0.05, 0.3, p);
  const EW = Math.min(W * 0.32, H * 0.44) * lerp(0.82, 1, inflate);
  const EH = EW * 1.22;
  const by = lerp(H * 0.62, H * 0.44, lift);
  const gy = lerp(H * 0.84, hY + 8, smooth(0, 0.5, p));

  // Deflated envelope on the grass
  const limpA = 1 - inflate;
  if (limpA > 0.01) {
    ctx.save();
    ctx.globalAlpha = limpA;
    ctx.globalCompositeOperation = 'lighter';
    const dawnGlow = ctx.createRadialGradient(bx, gy - EH * 0.2, 10, bx, gy - EH * 0.2, EW * 1.1);
    dawnGlow.addColorStop(0, 'rgba(255, 178, 110, 0.3)');
    dawnGlow.addColorStop(1, 'rgba(255, 178, 110, 0)');
    ctx.fillStyle = dawnGlow;
    ctx.fillRect(bx - EW * 1.2, gy - EH * 1.4, EW * 2.4, EH * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#c2a687';
    ctx.beginPath();
    ctx.moveTo(bx - EW * 0.95, gy - 4);
    ctx.bezierCurveTo(bx - EW * 0.5, gy - EH * 0.3, bx + EW * 0.1, gy - EH * 0.38, bx + EW * 0.6, gy - EH * 0.16);
    ctx.quadraticCurveTo(bx + EW * 0.95, gy - 6, bx + EW * 0.8, gy + 2);
    ctx.bezierCurveTo(bx + EW * 0.2, gy + 14, bx - EW * 0.4, gy + 10, bx - EW * 0.95, gy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(58, 36, 22, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 196, 130, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - EW * 0.95, gy - 4);
    ctx.bezierCurveTo(bx - EW * 0.5, gy - EH * 0.3, bx + EW * 0.1, gy - EH * 0.38, bx + EW * 0.6, gy - EH * 0.16);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(80, 52, 34, 0.7)';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(bx - EW * 0.7 + k * EW * 0.35, gy + 2);
      ctx.quadraticCurveTo(bx - EW * 0.5 + k * EW * 0.35, gy - EH * (0.18 + k * 0.03), bx - EW * 0.1 + k * EW * 0.4, gy - 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#6d4a2f';
    ctx.save();
    ctx.translate(bx + EW * 0.75, gy - 12);
    ctx.rotate(0.5);
    ctx.beginPath(); ctx.roundRect(-24, -17, 48, 34, 4); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  // Inflated envelope, basket, flame
  if (inflate > 0.01) {
    ctx.save();
    ctx.globalAlpha = inflate;
    // crew holding the mouth while it inflates
    if (lift < 0.6) {
      ctx.fillStyle = '#151a12';
      for (const s of [-1, 1]) {
        const px = bx + s * EW * 0.3;
        ctx.beginPath(); ctx.arc(px, gy - 26, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(px - 4, gy - 22, 8, 20);
        ctx.strokeStyle = 'rgba(40, 30, 22, 0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(px, gy - 20); ctx.lineTo(bx + s * EW * 0.17, gy - 34); ctx.stroke();
      }
    }
    const mouth = balloon(bx, by, EW, EH, burn, 'own');
    const bTop = by + EH * 0.36 + EH * 0.22;
    ctx.strokeStyle = 'rgba(52, 32, 20, 0.85)';
    ctx.lineWidth = 1.8;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx + s * EW * 0.16, mouth);
      ctx.lineTo(bx + s * 26, bTop);
      ctx.stroke();
    }
    if (burn > 0.03) {
      const flick = rand(Math.floor(p * 61)) * 0.6 + rand(Math.floor(p * 137) + 9) * 0.4;
      const fh = (20 + 26 * flick) * (0.5 + 0.5 * burn);
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(bx, mouth + 6, 2, bx, mouth + 6, 60);
      fg.addColorStop(0, `rgba(255, 176, 90, ${0.5 * burn})`);
      fg.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(bx - 70, mouth - 50, 140, 130);
      ctx.globalCompositeOperation = 'source-over';
      for (const [col, w] of [['rgba(255, 154, 58, 0.9)', 7], ['rgba(255, 226, 174, 0.95)', 3.4]]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(bx, mouth + fh * 0.5);
        ctx.quadraticCurveTo(bx - w * 1.6, mouth - fh * 0.25, bx, mouth - fh * 0.6 - 6 * flick);
        ctx.quadraticCurveTo(bx + w * 1.6, mouth - fh * 0.25, bx, mouth + fh * 0.5);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#6d4a2f';
    ctx.beginPath(); ctx.roundRect(bx - 26, bTop, 52, 36, 5); ctx.fill();
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx - 26, bTop, 52, 36, 5); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 26, bTop + 12); ctx.lineTo(bx + 26, bTop + 12);
    ctx.moveTo(bx - 8, bTop); ctx.lineTo(bx - 8, bTop + 36);
    ctx.moveTo(bx + 10, bTop); ctx.lineTo(bx + 10, bTop + 36);
    ctx.stroke();
    ctx.fillStyle = 'rgba(20, 14, 10, 0.4)';
    ctx.beginPath(); ctx.ellipse(bx, gy + 4, EW * 0.4 * (1 - lift) + 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Other balloons aloft
  const othersA = smooth(0.55, 0.88, p);
  if (othersA > 0.01) {
    ctx.save();
    ctx.globalAlpha = othersA;
    balloon(W * 0.115, H * 0.68, 54, 66, 0, 'far');
    balloon(W * 0.87, H * 0.15, 38, 47, 0, 'far');
    ctx.restore();
  }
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
  altEl.textContent = `${Math.round(smooth(0.12, 0.92, state.p) * ALT_M)} m`;
  const burn = smooth(BURN_WINDOW[0], BURN_WINDOW[0] + 0.12, state.p) * (1 - smooth(BURN_WINDOW[1], BURN_WINDOW[1] + 0.16, state.p));
  burnEl.textContent = burn > 0.3 ? 'Burn ●' : 'Burn —';
  barEl.style.transform = `scaleX(${state.p})`;
}

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, {
  p: 1, ease: 'none', duration: 1,
  onUpdate: () => { draw(state.p); updateHud(); },
}, 0);

window.addEventListener('resize', resize);
resize();
