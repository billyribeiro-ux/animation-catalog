import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const RIPPLE_BANDS = 46;
const XENON_MAX_W = 2500;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const imgFilm = document.getElementById('img-film');

const elKv = document.getElementById('val-kv');
const elOil = document.getElementById('val-oil');
const elXenon = document.getElementById('val-xenon');
const elThrow = document.getElementById('val-throw');
const elPhase = document.getElementById('phase-text');

const proxy = { t: 0 };

const FILM_W = 640;
const FILM_H = 400;

const buffers = {
  ready: false,
  film: makeCanvas(FILM_W, FILM_H),
  moteSprite: makeCanvas(28, 28),
};

// Deterministic floating cinema dust motes inside the xenon cone
const motes = Array.from({ length: 42 }, (_, i) => {
  const s1 = Math.sin(i * 12.7 + 0.4) * 43758.5453;
  const s2 = Math.sin(i * 29.1 + 1.9) * 43758.5453;
  const s3 = Math.sin(i * 53.3 + 3.2) * 43758.5453;
  return {
    u: 0.08 + (s1 - Math.floor(s1)) * 0.88,
    v: s2 - Math.floor(s2),
    sz: 2 + (s3 - Math.floor(s3)) * 5,
  };
});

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
  const fc = buffers.film.getContext('2d');
  drawCover(fc, imgFilm, FILM_W, FILM_H);

  // Subtle warm cinema projection contrast lift & fine horizontal valve lines
  fc.save();
  fc.fillStyle = 'rgba(255, 224, 165, 0.08)';
  fc.globalCompositeOperation = 'screen';
  fc.fillRect(0, 0, FILM_W, FILM_H);
  fc.restore();

  fc.save();
  fc.fillStyle = 'rgba(10, 8, 14, 0.14)';
  for (let y = 0; y < FILM_H; y += 4) {
    fc.fillRect(0, y, FILM_W, 1);
  }
  fc.restore();

  // Pre-bake soft dust mote sprite
  const mc = buffers.moteSprite.getContext('2d');
  const mg = mc.createRadialGradient(14, 14, 1, 14, 14, 13);
  mg.addColorStop(0, 'rgba(255, 238, 186, 0.95)');
  mg.addColorStop(0.5, 'rgba(255, 210, 118, 0.32)');
  mg.addColorStop(1, 'rgba(255, 210, 118, 0)');
  mc.fillStyle = mg;
  mc.fillRect(0, 0, 28, 28);

  buffers.ready = true;
}

function drawProsceniumCurtains(sx, sy, sw, sh, bounceAmt) {
  ctx.save();
  const cw = 36;
  const drawDrape = (x, width, flip) => {
    const grad = ctx.createLinearGradient(x, sy, x + width, sy);
    grad.addColorStop(0, '#2a080c');
    grad.addColorStop(0.42, bounceAmt > 0.1 ? `rgba(116, 30, 32, 1)` : '#4e1217');
    grad.addColorStop(0.75, '#2b080c');
    grad.addColorStop(1, flip ? '#732920' : '#180406');
    ctx.fillStyle = grad;
    ctx.fillRect(x, sy - 22, width, sh + 52);

    // Warm xenon bounce edge along inner curtain edge facing the screen
    if (bounceAmt > 0.04) {
      ctx.fillStyle = `rgba(255, 200, 108, ${bounceAmt * 0.24})`;
      ctx.fillRect(flip ? x + width - 6 : x, sy - 14, 6, sh + 34);
    }
  };

  drawDrape(sx - cw, cw, true);
  drawDrape(sx + sw, cw, false);

  // Scalloped top proscenium valance
  const valGrad = ctx.createLinearGradient(0, sy - 26, 0, sy + 6);
  valGrad.addColorStop(0, '#210508');
  valGrad.addColorStop(1, bounceAmt > 0.1 ? '#61181c' : '#3d0e13');
  ctx.fillStyle = valGrad;
  ctx.fillRect(sx - cw, sy - 28, sw + cw * 2, 28);

  // Screen inner matte border frame
  ctx.strokeStyle = 'rgba(255, 210, 105, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx - 2, sy - 2, sw + 4, sh + 4);
  ctx.restore();
}

function drawCinemaScreen(sx, sy, sw, sh, t) {
  const lampOn = smooth(0.18, 0.88, t);
  const scanProg = smooth(0.14, 0.86, t);
  // Shiver peaks mid-modulation and softens into a live subtle ripple at full lock
  const shiverPx = lerp(0, 14, smooth(0.15, 0.48, t)) * (1 - 0.72 * smooth(0.68, 1.0, t));
  const phase = t * 18.0;

  // Ambient screen bounce glow on the theater wall
  if (lampOn > 0.02) {
    ctx.save();
    const wallGlow = ctx.createRadialGradient(
      sx + sw * 0.5,
      sy + sh * 0.5,
      sw * 0.2,
      sx + sw * 0.5,
      sy + sh * 0.5,
      sw * 0.85
    );
    wallGlow.addColorStop(0, `rgba(255, 206, 128, ${lampOn * 0.22})`);
    wallGlow.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = wallGlow;
    ctx.fillRect(sx - 120, sy - 80, sw + 240, sh + 160);
    ctx.restore();
  }

  // Blank silver-matte cinema screen backing
  const screenBg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  screenBg.addColorStop(0, '#1e2028');
  screenBg.addColorStop(0.5, '#252732');
  screenBg.addColorStop(1, '#181a21');
  ctx.fillStyle = screenBg;
  ctx.fillRect(sx, sy, sw, sh);

  // Subtle standby alignment crosshair when lamp is idle
  if (lampOn < 0.45) {
    const idleA = 1 - smooth(0.18, 0.45, t);
    ctx.save();
    ctx.strokeStyle = `rgba(245, 239, 226, ${idleA * 0.22})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx + sw * 0.5, sy + sh * 0.5, Math.min(sw, sh) * 0.22, 0, Math.PI * 2);
    ctx.moveTo(sx + sw * 0.5 - 32, sy + sh * 0.5);
    ctx.lineTo(sx + sw * 0.5 + 32, sy + sh * 0.5);
    ctx.moveTo(sx + sw * 0.5, sy + sh * 0.5 - 32);
    ctx.lineTo(sx + sw * 0.5, sy + sh * 0.5 + 32);
    ctx.stroke();

    ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = `rgba(245, 239, 226, ${idleA * 0.48})`;
    ctx.textAlign = 'center';
    ctx.fillText('STANDBY · OIL FILM FLAT', sx + sw * 0.5, sy + sh * 0.5 + Math.min(sw, sh) * 0.29);
    ctx.restore();
  }

  // Shivering projected photograph sliced into thin oil-modulated bands!
  if (lampOn > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();

    const bandH = sh / RIPPLE_BANDS;
    const srcBandH = FILM_H / RIPPLE_BANDS;

    for (let i = 0; i < RIPPLE_BANDS; i++) {
      const bandFrac = i / RIPPLE_BANDS;
      // Top-down electron raster sweeps image onto the cinema screen
      const lit = smooth(bandFrac - 0.14, bandFrac + 0.04, scanProg);
      if (lit < 0.02) continue;

      const wave = Math.sin(bandFrac * 24 + phase) * 0.65 + Math.cos(bandFrac * 41 - phase * 1.4) * 0.35;
      const dx = wave * shiverPx * (1.2 - lit * 0.35);

      ctx.globalAlpha = lit * lerp(0.42, 1.0, lampOn);
      ctx.drawImage(
        buffers.film,
        0,
        i * srcBandH,
        FILM_W,
        srcBandH + 0.5,
        sx + dx - 18,
        sy + i * bandH,
        sw + 36,
        bandH + 0.8
      );

      // Faint cyan/gold chromatic shimmer right on active electron raster edge
      if (scanProg < 0.96 && Math.abs(bandFrac - scanProg) < 0.08) {
        ctx.fillStyle = 'rgba(255, 214, 118, 0.28)';
        ctx.fillRect(sx, sy + i * bandH, sw, bandH);
      }
    }

    // Bright xenon beam raster front sweeping downward at mid state
    if (t > 0.16 && t < 0.88) {
      const scanY = sy + sh * clamp(scanProg, 0, 1);
      const sg = ctx.createLinearGradient(0, scanY - 26, 0, scanY + 12);
      sg.addColorStop(0, 'rgba(77, 210, 247, 0)');
      sg.addColorStop(0.58, 'rgba(255, 218, 128, 0.48)');
      sg.addColorStop(1, 'rgba(77, 210, 247, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = sg;
      ctx.fillRect(sx, scanY - 26, sw, 38);
    }

    // Subtle analog vignette framing the projected film still
    const vg = ctx.createRadialGradient(
      sx + sw * 0.5,
      sy + sh * 0.5,
      sw * 0.24,
      sx + sw * 0.5,
      sy + sh * 0.5,
      sw * 0.64
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(8,6,10,0.42)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = vg;
    ctx.fillRect(sx, sy, sw, sh);

    ctx.restore();
  }

  drawProsceniumCurtains(sx, sy, sw, sh, lampOn);
}

function drawEidophorCutaway(vx, vy, vw, vh, t) {
  // Position the machined vacuum chamber neatly in lower-left quadrant
  const ox = vx;
  const oy = vy;
  const ow = vw;
  const oh = vh;

  const beamOn = smooth(0.1, 0.45, t);
  const lampOn = smooth(0.18, 0.86, t);
  const rippleAmp = smooth(0.14, 0.85, t);

  ctx.save();
  // Instrument housing plate
  ctx.fillStyle = 'rgba(11, 13, 20, 0.92)';
  ctx.strokeStyle = 'rgba(255, 210, 105, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(ox, oy, ow, oh, 8);
  ctx.fill();
  ctx.stroke();

  // Header label inside cutaway chassis
  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 210, 105, 0.78)';
  ctx.fillText('EIDOPHOR LIGHT-VALVE CUTAWAY', ox + 14, oy + 20);

  // Vacuum glass bell dome center
  const dcX = ox + ow * 0.48;
  const dcY = oy + oh * 0.58;
  const domeR = Math.min(ow, oh) * 0.36;

  // Ambient cyan vacuum glow inside glass chamber
  const vacGlow = ctx.createRadialGradient(dcX, dcY, 10, dcX, dcY, domeR + 12);
  vacGlow.addColorStop(0, `rgba(77, 210, 247, ${lerp(0.08, 0.28, beamOn)})`);
  vacGlow.addColorStop(1, 'rgba(10, 18, 28, 0.05)');
  ctx.fillStyle = vacGlow;
  ctx.beginPath();
  ctx.arc(dcX, dcY, domeR + 10, 0, Math.PI * 2);
  ctx.fill();

  // Vacuum glass dome outline + highlight
  ctx.strokeStyle = 'rgba(170, 224, 248, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dcX, dcY, domeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(dcX, dcY, domeR - 7, Math.PI * 1.12, Math.PI * 1.46);
  ctx.stroke();

  // Concave rotating mirror dish coated in glistening silicone oil film
  const dishY = dcY + domeR * 0.26;
  const dishW = domeR * 1.38;
  ctx.save();
  ctx.strokeStyle = '#9aa6b5';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(dcX, dishY - domeR * 0.72, domeR * 0.96, Math.PI * 0.32, Math.PI * 0.68);
  ctx.stroke();

  // Sculpted rippling oil film sitting on top of the mirror dish!
  ctx.beginPath();
  const segs = 36;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = lerp(dcX - dishW * 0.45, dcX + dishW * 0.45, u);
    const bowl = Math.pow((u - 0.5) * 2, 2) * 14;
    const ripple =
      rippleAmp > 0.02
        ? Math.sin(u * Math.PI * 16 + t * 22) * 3.8 * rippleAmp +
          Math.cos(u * Math.PI * 9 - t * 14) * 1.6 * rippleAmp
        : 0;
    const y = dishY + bowl - 14 + ripple;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = rippleAmp > 0.08 ? '#ffd269' : '#6db4d4';
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.restore();

  // Electron Gun assembly (left side pointing down at the oil film)
  const gunX = ox + 36;
  const gunY = oy + oh * 0.34;
  ctx.save();
  ctx.translate(gunX, gunY);
  ctx.rotate(0.45);
  ctx.fillStyle = '#333944';
  ctx.strokeStyle = '#8b9ab0';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-16, -9, 38, 18);
  ctx.strokeRect(-16, -9, 38, 18);
  // Warm cathode filament ember
  ctx.fillStyle = beamOn > 0.1 ? '#7de5ff' : '#ff944d';
  ctx.fillRect(18, -4, 6, 8);
  ctx.restore();

  // Cyan scanning electron beam striking the oil dish!
  if (beamOn > 0.02) {
    const scanOff = Math.sin(t * 28) * domeR * 0.32;
    const hitX = dcX + scanOff;
    const hitY = dishY - 6;

    ctx.save();
    ctx.strokeStyle = `rgba(77, 210, 247, ${beamOn * 0.35})`;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(gunX + 22, gunY + 10);
    ctx.lineTo(hitX, hitY);
    ctx.stroke();

    ctx.strokeStyle = `rgba(215, 248, 255, ${beamOn * 0.96})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gunX + 22, gunY + 10);
    ctx.lineTo(hitX, hitY);
    ctx.stroke();

    // Hot spot on oil surface where beam sculpts ripples
    ctx.fillStyle = `rgba(110, 232, 255, ${beamOn})`;
    ctx.beginPath();
    ctx.arc(hitX, hitY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Xenon Arc Lamp housing (top right of chamber)
  const arcX = ox + ow * 0.78;
  const arcY = oy + oh * 0.32;
  ctx.fillStyle = '#2d261c';
  ctx.strokeStyle = '#d8aa5b';
  ctx.lineWidth = 1.2;
  ctx.fillRect(arcX - 18, arcY - 14, 36, 28);
  ctx.strokeRect(arcX - 18, arcY - 14, 36, 28);

  // Arc lamp glowing core
  ctx.fillStyle = lampOn > 0.08 ? '#fff6d8' : '#b8682c';
  ctx.beginPath();
  ctx.arc(arcX, arcY, lerp(4, 9, lampOn), 0, Math.PI * 2);
  ctx.fill();

  // Slotted Schlieren mirror bars inside upper dome
  for (let i = -2; i <= 2; i++) {
    const bx = dcX + i * 11;
    const by = dcY - domeR * 0.42;
    ctx.strokeStyle = lampOn > 0.1 ? '#ffd269' : '#737d8a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - 4, by + 3);
    ctx.lineTo(bx + 4, by - 3);
    ctx.stroke();
  }

  // Internal xenon light bounce from arc -> oil -> output lens
  const lensX = ox + ow - 6;
  const lensY = oy + oh * 0.46;
  if (lampOn > 0.04) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 214, 118, ${lampOn * 0.48})`;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(arcX, arcY);
    ctx.lineTo(dcX, dishY - 8);
    ctx.lineTo(lensX, lensY);
    ctx.stroke();
    ctx.restore();
  }

  // Output projection lens barrel
  ctx.fillStyle = '#303440';
  ctx.fillRect(lensX - 10, lensY - 16, 16, 32);
  ctx.fillStyle = lampOn > 0.1 ? '#ffecad' : '#4a5568';
  ctx.fillRect(lensX + 3, lensY - 12, 4, 24);

  // Clean tiny labels anchored clear of moving beams
  ctx.font = '600 8.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = '#4dd2f7';
  ctx.fillText('e⁻ GUN', ox + 16, oy + oh * 0.22);
  ctx.fillStyle = '#ffd269';
  ctx.fillText('XENON ARC', arcX - 26, arcY - 22);
  ctx.fillStyle = 'rgba(245,239,226,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('OIL FILM MIRROR', dcX, oy + oh - 12);
  ctx.restore();

  return { lensX: lensX + 7, lensY };
}

function drawXenonCone(lensX, lensY, sx, sy, sw, sh, t) {
  const lampOn = smooth(0.18, 0.86, t);
  if (lampOn < 0.03) return;

  ctx.save();
  // Volumetric light cone spanning diagonally from projector output lens to huge screen!
  const grad = ctx.createLinearGradient(lensX, lensY, sx + sw * 0.8, sy + sh * 0.5);
  grad.addColorStop(0, `rgba(255, 224, 140, ${lampOn * 0.42})`);
  grad.addColorStop(0.35, `rgba(255, 206, 118, ${lampOn * 0.18})`);
  grad.addColorStop(1, `rgba(255, 198, 108, ${lampOn * 0.04})`);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(lensX, lensY - 10);
  ctx.lineTo(sx, sy);
  ctx.lineTo(sx, sy + sh);
  ctx.lineTo(lensX, lensY + 10);
  ctx.closePath();
  ctx.fill();

  // Secondary faint translucent beam wash touching right half of screen
  const wideGrad = ctx.createLinearGradient(lensX, lensY, sx + sw, sy + sh * 0.4);
  wideGrad.addColorStop(0, `rgba(255, 232, 165, ${lampOn * 0.18})`);
  wideGrad.addColorStop(1, 'rgba(255, 212, 128, 0)');
  ctx.fillStyle = wideGrad;
  ctx.beginPath();
  ctx.moveTo(lensX, lensY - 10);
  ctx.lineTo(sx + sw * 0.72, sy);
  ctx.lineTo(sx + sw * 0.25, sy + sh);
  ctx.lineTo(lensX, lensY + 10);
  ctx.closePath();
  ctx.fill();

  // Floating cinema dust motes sparkling inside the xenon cone
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const u = m.u;
    const topY = lerp(lensY - 10, sy, u);
    const botY = lerp(lensY + 10, sy + sh, u);
    const mx = lerp(lensX, sx, u) + Math.sin(t * 6 + i) * 6;
    const my = lerp(topY, botY, m.v) + Math.cos(t * 5 + i * 1.3) * 4;
    ctx.globalAlpha = lampOn * (1 - u * 0.45) * 0.72;
    ctx.drawImage(buffers.moteSprite, mx - m.sz, my - m.sz, m.sz * 2, m.sz * 2);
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

  // Giant proscenium cinema screen geometry
  const sx = compact ? vw * 0.44 : Math.max(468, vw * 0.365);
  const sy = compact ? vh * 0.14 : 96;
  const maxSW = vw - sx - (compact ? 18 : 68);
  const maxSH = vh - sy - (compact ? 22 : 112);
  let sw = maxSW;
  let sh = sw / 1.58;
  if (sh > maxSH) {
    sh = maxSH;
    sw = sh * 1.58;
  }
  const finalSY = sy + (maxSH - sh) * 0.38;

  // Cutaway Eidophor vacuum light-valve box (lower-left, strictly clear of copy & telemetry!)
  const vx = compact ? 14 : 42;
  const vwBox = compact ? vw * 0.36 : Math.min(368, sx - 94);
  const vhBox = compact ? vh * 0.42 : Math.min(286, vh - 344);
  const vy = compact ? vh - vhBox - 16 : vh - vhBox - 92;

  // 1. Subtle auditorium balcony silhouette strip along bottom edge
  if (!compact) {
    ctx.save();
    ctx.fillStyle = '#040406';
    ctx.fillRect(0, vh - 22, vw, 22);
    ctx.fillStyle = 'rgba(255, 210, 105, 0.08)';
    ctx.fillRect(sx - 20, vh - 22, sw + 40, 1.5);
    ctx.restore();
  }

  // 2. Huge cinema screen + curtains
  drawCinemaScreen(sx, finalSY, sw, sh, t);

  // 3. Machined vacuum chamber cutaway
  const { lensX, lensY } = drawEidophorCutaway(vx, vy, vwBox, vhBox, t);

  // 4. Shivering volumetric xenon projection cone connecting lens -> cinema screen
  drawXenonCone(lensX, lensY, sx, finalSY, sw, sh, t);

  // Update telemetry readouts
  const kv = lerp(0.4, 25.0, smooth(0.08, 0.56, t)).toFixed(1);
  const nm = Math.round(lerp(0, 420, smooth(0.14, 0.9, t)));
  const watts = Math.round(lerp(40, XENON_MAX_W, smooth(0.18, 0.88, t)));
  const throwPct = Math.round(smooth(0.14, 0.92, t) * 100);

  elKv.textContent = `${kv} kV`;
  elOil.textContent = nm < 15 ? 'FLAT · 0 nm' : `RIPPLE · ${nm} nm`;
  elXenon.textContent = watts < 120 ? `IDLE · ${watts} W` : `ARC · ${watts} W`;
  elThrow.textContent = `${throwPct}%`;

  if (t < 0.16) {
    elPhase.textContent = 'STANDBY';
  } else if (t < 0.8) {
    elPhase.textContent = 'SCULPTING OIL';
  } else {
    elPhase.textContent = 'FULL PROJECTION';
  }
}

async function init() {
  await waitForImage(imgFilm);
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
