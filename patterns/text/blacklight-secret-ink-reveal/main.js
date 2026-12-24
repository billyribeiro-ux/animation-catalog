/**
 * Blacklight Secret Ink Reveal.
 *
 * A dark archival desk holds an ordinary printed folio page. As the visitor scrolls, a
 * handheld 365 nm violet UV wand sweeps across the page: hidden phosphor-lilac marginalia,
 * underlinings, cipher arrows and framing brackets blaze where the beam lands, then slowly
 * die back into violet afterglow as the wand moves on.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the UV wand lags behind the scroll
const BEAM_RADIUS_X = 255; // horizontal semi-axis of the UV pool in pixels
const BEAM_RADIUS_Y = 185; // vertical semi-axis of the UV pool in pixels
const AFTERGLOW_DECAY = 2.0; // decay rate of secret ink after the wand moves on
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lampEl = document.querySelector('[data-lamp]');
const dotEl = document.querySelector('[data-dot]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

let width = 1280;
let height = 720;
let dpr = 1;
let fontsReady = false;

// Compute page rect centered on the desk with generous margin for the wand & HUD
function getPageRect() {
  const pw = Math.min(860, width * 0.72);
  const ph = Math.min(540, height * 0.76);
  const px = (width - pw) * 0.5;
  const py = (height - ph) * 0.5;
  return { x: px, y: py, w: pw, h: ph };
}

// Compute the UV beam center and wand tip along the sweep path for progress p in [0, 1]
function beamPose(p, page) {
  const clamped = Math.max(0, Math.min(1, p));
  // Power turns on smoothly as wand enters the page (0 at p=0, 1 by p=0.14)
  const power = Math.min(1, Math.max(0, (clamped - 0.02) / 0.14));

  // Sweep path:
  // p=0.0 -> wand parked on dark desk to the left of the folio (standby, ordinary page)
  // p=0.5 -> beam washes upper-left & "The Quiet" + left marginalia
  // p=1.0 -> beam frames focal word "Ledger" & right-hand secret marginalia while left side dies back
  const bx = page.x - 165 + (page.w * 0.63 + 165) * clamped;
  const by = page.y + page.h * (0.34 + 0.16 * clamped);

  return { bx, by, power };
}

// Compute illumination (live UV beam + decaying phosphor afterglow) at a point (x, y)
function glowAt(x, y, progress, page) {
  if (progress <= 0.025) return 0;

  // Live illumination from current beam
  const cur = beamPose(progress, page);
  const dx = (x - cur.bx) / BEAM_RADIUS_X;
  const dy = (y - cur.by) / BEAM_RADIUS_Y;
  const d2 = dx * dx + dy * dy;
  const live = cur.power * Math.exp(-d2 * 1.45);

  // Phosphor afterglow sampled along earlier sweep positions (dies back as wand moves on)
  let afterglow = 0;
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const pastP = progress - (i / steps) * 0.68;
    if (pastP <= 0.05) break;
    const past = beamPose(pastP, page);
    const pdx = (x - past.bx) / (BEAM_RADIUS_X * 0.95);
    const pdy = (y - past.by) / (BEAM_RADIUS_Y * 0.95);
    const hit = past.power * Math.exp(-(pdx * pdx + pdy * pdy) * 1.45);
    const age = progress - pastP;
    const decayed = hit * Math.exp(-age * AFTERGLOW_DECAY) * 0.68;
    if (decayed > afterglow) afterglow = decayed;
  }

  return Math.min(1, Math.max(live, afterglow));
}

function drawDeskAndPage(page) {
  // Subtle wood/slate desk surface
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.48, 80, width * 0.5, height * 0.5, width * 0.72);
  bg.addColorStop(0, '#191624');
  bg.addColorStop(0.65, '#0e0c16');
  bg.addColorStop(1, '#07060c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Desk blotter hairline frame
  ctx.strokeStyle = 'rgba(170, 154, 200, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(page.x - 42, page.y - 22, page.w + 84, page.h + 44);

  // Drop shadow beneath the printed folio sheet
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#ddd6c7';
  ctx.fillRect(page.x, page.y, page.w, page.h);
  ctx.restore();

  // Dim archival paper tone on a dark desk so the UV blacklight pool contrasts dramatically
  const paperGrad = ctx.createRadialGradient(
    page.x + page.w * 0.46,
    page.y + page.h * 0.42,
    40,
    page.x + page.w * 0.5,
    page.y + page.h * 0.5,
    page.w * 0.72,
  );
  paperGrad.addColorStop(0, '#cfc7b6');
  paperGrad.addColorStop(0.7, '#bfb6a3');
  paperGrad.addColorStop(1, '#aaa08d');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(page.x, page.y, page.w, page.h);

  // Subtle printed double rule inside the folio margins
  const mX = page.x + 52;
  const mY = page.y + 42;
  ctx.strokeStyle = 'rgba(34, 30, 26, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mX, mY + 20);
  ctx.lineTo(page.x + page.w - 52, mY + 20);
  ctx.stroke();

  // Running folio header
  ctx.fillStyle = '#4f483f';
  ctx.font = '500 11px "Inter Var", system-ui, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('MERCHANT ARCHIVE · SECTION IV', mX, mY + 10);
  ctx.textAlign = 'right';
  ctx.fillText('FOLIO 118', page.x + page.w - 52, mY + 10);

  // Ordinary printed serif headline (centered in the column with generous side margins for secret marginalia)
  const colLeft = page.x + 168;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1b1815';
  ctx.font = '500 72px "Lora Var", Georgia, serif';
  ctx.fillText('The Quiet', colLeft, page.y + 188);
  ctx.fillText('Ledger', colLeft, page.y + 272);

  // Subtle printed rule below headline
  ctx.strokeStyle = 'rgba(27, 24, 21, 0.26)';
  ctx.beginPath();
  ctx.moveTo(colLeft, page.y + 298);
  ctx.lineTo(page.x + page.w - 168, page.y + 298);
  ctx.stroke();

  // Ordinary printed body copy
  ctx.fillStyle = '#332e28';
  ctx.font = '400 16px "Lora Var", Georgia, serif';
  const lines = [
    'Entered upon the fourteenth of October, being an ordinary account',
    'of tallow, linen, and winter salt weighed at the north wharf.',
    'Nothing in the common hand suggests a second correspondence,',
    'save where the margins were left unusually wide by the clerk.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, colLeft, page.y + 344 + i * 30);
  });

  // Printed footer colophon
  ctx.fillStyle = '#625a4e';
  ctx.font = '500 11px "Inter Var", system-ui, sans-serif';
  ctx.fillText('PRINTED BY H. ALDRIDGE · LONDON', colLeft, page.y + page.h - 46);
}

function drawUVWash(progress, page) {
  const { bx, by, power } = beamPose(progress, page);
  if (power <= 0.01) return;

  ctx.save();
  // Clip UV wash cleanly to the folio sheet so the paper reacts to 365 nm light
  ctx.beginPath();
  ctx.rect(page.x, page.y, page.w, page.h);
  ctx.clip();

  // Deepen the lit patch into rich ultraviolet indigo-violet paper response (multiply blend)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.translate(bx, by);
  ctx.scale(1, BEAM_RADIUS_Y / BEAM_RADIUS_X);
  const wash = ctx.createRadialGradient(0, 0, 10, 0, 0, BEAM_RADIUS_X * 1.24);
  wash.addColorStop(0, `rgba(62, 24, 138, ${0.88 * power})`);
  wash.addColorStop(0.55, `rgba(92, 54, 168, ${0.62 * power})`);
  wash.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, BEAM_RADIUS_X * 1.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp luminous lilac core glow
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(bx, by);
  ctx.scale(1, BEAM_RADIUS_Y / BEAM_RADIUS_X);
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, BEAM_RADIUS_X * 1.05);
  core.addColorStop(0, `rgba(176, 108, 255, ${0.42 * power})`);
  core.addColorStop(0.6, `rgba(118, 52, 224, ${0.18 * power})`);
  core.addColorStop(1, 'rgba(80, 28, 170, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, BEAM_RADIUS_X * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function setLilacStyle(intensity, strokeOnly = false) {
  const bright = Math.pow(intensity, 0.72);
  // Crisp electric lilac under live UV, deeper violet as phosphor dies back
  const r = Math.round(138 + 110 * bright);
  const g = Math.round(74 + 138 * bright);
  const b = 255;
  const color = `rgba(${r}, ${g}, ${b}, ${Math.min(1, bright * 1.08)})`;
  ctx.shadowColor = `rgba(172, 78, 255, ${bright * 0.96})`;
  ctx.shadowBlur = 16 * bright;
  if (strokeOnly) ctx.strokeStyle = color;
  else ctx.fillStyle = color;
}

function drawSecretMarginalia(progress, page) {
  if (progress <= 0.025) return;

  const colLeft = page.x + 168;
  ctx.save();
  ctx.beginPath();
  ctx.rect(page.x, page.y, page.w, page.h);
  ctx.clip();

  // 1. Upper-left margin cipher block (blazes at Still 1 / 50%, dies back by Still 2 / 100%)
  const g1 = glowAt(page.x + 100, page.y + 175, progress, page);
  if (g1 > 0.03) {
    ctx.save();
    setLilacStyle(g1);
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('✦ KEY IV-IX', page.x + 42, page.y + 150);
    ctx.fillText('QUININE INK', page.x + 42, page.y + 170);
    ctx.fillText('365 NM ONLY', page.x + 42, page.y + 190);
    // Curved arrow from left margin pointing to "The Quiet"
    setLilacStyle(g1, true);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(page.x + 132, page.y + 168);
    ctx.quadraticCurveTo(page.x + 148, page.y + 162, colLeft - 8, page.y + 168);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Secret double underline & caret under "The Quiet" (peaks mid-sweep, dies back later)
  const g2 = glowAt(colLeft + 155, page.y + 198, progress, page);
  if (g2 > 0.03) {
    ctx.save();
    setLilacStyle(g2, true);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(colLeft - 4, page.y + 199);
    ctx.quadraticCurveTo(colLeft + 150, page.y + 194, colLeft + 318, page.y + 201);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(colLeft + 10, page.y + 206);
    ctx.quadraticCurveTo(colLeft + 156, page.y + 202, colLeft + 306, page.y + 207);
    ctx.stroke();
    // Secret interlinear word above "Quiet"
    setLilacStyle(g2);
    ctx.font = 'italic 500 16px "Lora Var", Georgia, serif';
    ctx.fillText('read every third line †', colLeft + 138, page.y + 124);
    ctx.restore();
  }

  // 3. Lower-left secret margin note & bracket beside paragraph (peaks mid-sweep, afterglow at 100%)
  const g3 = glowAt(page.x + 98, page.y + 368, progress, page);
  if (g3 > 0.03) {
    ctx.save();
    setLilacStyle(g3, true);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(page.x + 148, page.y + 334);
    ctx.lineTo(page.x + 138, page.y + 334);
    ctx.lineTo(page.x + 138, page.y + 412);
    ctx.lineTo(page.x + 148, page.y + 412);
    ctx.stroke();
    setLilacStyle(g3);
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('SEE PIER 9', page.x + 42, page.y + 368);
    ctx.fillText('AT DUSK', page.x + 42, page.y + 386);
    ctx.restore();
  }

  // 4. Focal word "Ledger" framed by blazing secret corner brackets & cipher marginalia (peaks at Still 2 / 100%)
  const g4 = glowAt(colLeft + 140, page.y + 258, progress, page);
  if (g4 > 0.03) {
    ctx.save();
    setLilacStyle(g4, true);
    ctx.lineWidth = 2.4;
    const fx = colLeft - 14;
    const fy = page.y + 214;
    const fw = 266;
    const fh = 76;
    const c = 18;
    // Four corner framing brackets around "Ledger"
    ctx.beginPath();
    ctx.moveTo(fx, fy + c); ctx.lineTo(fx, fy); ctx.lineTo(fx + c, fy);
    ctx.moveTo(fx + fw - c, fy); ctx.lineTo(fx + fw, fy); ctx.lineTo(fx + fw, fy + c);
    ctx.moveTo(fx, fy + fh - c); ctx.lineTo(fx, fy + fh); ctx.lineTo(fx + c, fy + fh);
    ctx.moveTo(fx + fw - c, fy + fh); ctx.lineTo(fx + fw, fy + fh); ctx.lineTo(fx + fw, fy + fh - c);
    ctx.stroke();

    // Dashed secret callout line from "Ledger" to right marginalia
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx + fw + 8, fy + fh * 0.5);
    ctx.lineTo(page.x + page.w - 235, fy + fh * 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 5. Right-hand secret marginalia framing the focal word (blazes brightly at Still 2 / 100%)
  const g5 = glowAt(page.x + page.w - 135, page.y + 260, progress, page);
  if (g5 > 0.03) {
    ctx.save();
    setLilacStyle(g5);
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    const rx = page.x + page.w - 224;
    ctx.fillText('§ CIPHER INDEX', rx, page.y + 226);
    ctx.font = 'italic 500 17px "Lora Var", Georgia, serif';
    ctx.fillText('“the second hand', rx, page.y + 254);
    ctx.fillText('keeps the true', rx, page.y + 276);
    ctx.fillText('reckoning.”', rx, page.y + 298);

    // Ornate star & seal glyph
    setLilacStyle(g5, true);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(rx + 150, page.y + 356, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx + 150, page.y + 356, 15, 0, Math.PI * 2);
    ctx.stroke();
    setLilacStyle(g5);
    ctx.font = '600 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('XIV', rx + 150, page.y + 361);
    ctx.restore();
  }

  // 6. Circled phrase in body copy ("second correspondence")
  const g6 = glowAt(colLeft + 345, page.y + 402, progress, page);
  if (g6 > 0.03) {
    ctx.save();
    setLilacStyle(g6, true);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(colLeft + 346, page.y + 399, 96, 15, -0.02, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawUVWand(progress, page) {
  const { bx, by, power } = beamPose(progress, page);

  // Keep the handheld UV torch on the dark desk margins (lower-left at 0%, gliding along bottom/right edge)
  // so the wand barrel never overlaps the printed body copy
  let wandX;
  let wandY;
  if (progress < 0.04) {
    wandX = page.x - 42;
    wandY = page.y + page.h * 0.56;
  } else {
    wandX = bx + (progress < 0.65 ? -168 : 228);
    wandY = Math.min(page.y + page.h - 36, Math.max(page.y + page.h - 86, by + 132));
  }
  const angle = Math.atan2(by - wandY, bx - wandX);

  ctx.save();
  // Soft volumetric UV cone from emitter lens to the beam pool
  if (power > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const cone = ctx.createLinearGradient(wandX, wandY, bx, by);
    cone.addColorStop(0, `rgba(196, 132, 255, ${0.46 * power})`);
    cone.addColorStop(0.55, `rgba(138, 68, 245, ${0.18 * power})`);
    cone.addColorStop(1, 'rgba(110, 46, 210, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(wandX - Math.sin(angle) * 11, wandY + Math.cos(angle) * 11);
    ctx.lineTo(wandX + Math.sin(angle) * 11, wandY - Math.cos(angle) * 11);
    ctx.lineTo(bx + Math.sin(angle) * 86, by - Math.cos(angle) * 86);
    ctx.lineTo(bx - Math.sin(angle) * 86, by + Math.cos(angle) * 86);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Handheld anodized UV-A torch body
  ctx.translate(wandX, wandY);
  ctx.rotate(angle);

  // Cast shadow on desk
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.roundRect(-124, -6, 130, 26, 11);
  ctx.fill();
  ctx.restore();

  // Barrel gradient
  const barrel = ctx.createLinearGradient(0, -14, 0, 14);
  barrel.addColorStop(0, '#3a3548');
  barrel.addColorStop(0.35, '#1e1b28');
  barrel.addColorStop(0.75, '#110f18');
  barrel.addColorStop(1, '#262233');
  ctx.fillStyle = barrel;
  ctx.strokeStyle = 'rgba(192, 168, 232, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-120, -11, 108, 22, 6);
  ctx.fill();
  ctx.stroke();

  // Knurled grip lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  for (let gx = -104; gx <= -56; gx += 7) {
    ctx.beginPath();
    ctx.moveTo(gx, -9);
    ctx.lineTo(gx, 9);
    ctx.stroke();
  }

  // Emitter bezel collar
  ctx.fillStyle = '#2d283b';
  ctx.beginPath();
  ctx.roundRect(-16, -15, 20, 30, 4);
  ctx.fill();

  // 365 nm quartz UV emitter lens
  ctx.fillStyle = power > 0.02 ? `rgba(218, 168, 255, ${0.45 + power * 0.55})` : '#2b2438';
  ctx.shadowColor = `rgba(176, 92, 255, ${power})`;
  ctx.shadowBlur = 18 * power;
  ctx.beginPath();
  ctx.roundRect(2, -11, 7, 22, 3);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Power indicator LED on barrel
  ctx.fillStyle = power > 0.02 ? '#d89bff' : '#584a70';
  ctx.beginPath();
  ctx.arc(-42, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function draw(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const page = getPageRect();

  ctx.save();
  ctx.scale(dpr, dpr);
  drawDeskAndPage(page);
  drawUVWash(p, page);
  drawSecretMarginalia(p, page);
  drawUVWand(p, page);
  ctx.restore();

  // Sync HUD readouts
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: p });

  if (p < 0.06) {
    lampEl.textContent = 'UV-A 365 NM · STANDBY';
    dotEl.style.background = '#5b4d78';
    dotEl.style.boxShadow = 'none';
  } else if (p < 0.82) {
    lampEl.textContent = 'UV-A 365 NM · SWEEPING';
    dotEl.style.background = '#d89bff';
    dotEl.style.boxShadow = '0 0 10px 2px rgba(216, 155, 255, 0.75)';
  } else {
    lampEl.textContent = 'UV-A 365 NM · AFTERGLOW';
    dotEl.style.background = '#c084fc';
    dotEl.style.boxShadow = '0 0 10px 2px rgba(192, 132, 252, 0.65)';
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  if (fontsReady) draw(state.progress);
}

Promise.all([
  document.fonts.ready,
  document.fonts.load('500 72px "Lora Var"'),
  document.fonts.load('400 16px "Lora Var"'),
  document.fonts.load('500 11px "Inter Var"'),
]).then(() => {
  fontsReady = true;
  resize();

  const timeline = gsap.timeline({
    defaults: { duration: 1 },
    onUpdate() {
      draw(state.progress);
    },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? false : SCRUB,
    },
  });

  if (reduced) {
    ScrollTrigger.create({
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate(self) {
        state.progress = self.progress;
        draw(state.progress);
      },
    });
  } else {
    timeline.to(state, { progress: 1, ease: 'none' }, 0);
  }
});

window.addEventListener('resize', resize);
