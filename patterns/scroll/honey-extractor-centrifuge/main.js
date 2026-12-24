import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const rpmValue = document.getElementById('rpmValue');
const gaugeNeedle = document.getElementById('gaugeNeedle');
const gaugeArc = document.getElementById('gaugeArc');
const gaugeTicks = document.getElementById('gaugeTicks');
const jarPct = document.getElementById('jarPct');
const jarGrams = document.getElementById('jarGrams');
const levelFill = document.getElementById('levelFill');
const valveBadge = document.getElementById('valveBadge');
const gateReadout = document.getElementById('gateReadout');
const phaseLabel = document.getElementById('phaseLabel');
const cycleFill = document.getElementById('cycleFill');
const cyclePct = document.getElementById('cyclePct');

// Build crisp SVG gauge ticks once
const SVG_NS = 'http://www.w3.org/2000/svg';
for (let i = 0; i <= 8; i++) {
  const deg = -120 + (i / 8) * 240;
  const rad = ((deg - 90) * Math.PI) / 180;
  const inner = i % 2 === 0 ? 52 : 57;
  const outer = 63;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (90 + Math.cos(rad) * inner).toFixed(1));
  line.setAttribute('y1', (92 + Math.sin(rad) * inner).toFixed(1));
  line.setAttribute('x2', (90 + Math.cos(rad) * outer).toFixed(1));
  line.setAttribute('y2', (92 + Math.sin(rad) * outer).toFixed(1));
  line.setAttribute('stroke-width', i % 2 === 0 ? '2' : '1.2');
  gaugeTicks.appendChild(line);
}

// Exact SVG arc length so the RPM sweep always aligns dead-on with the needle tip
const GAUGE_ARC_LEN = gaugeArc.getTotalLength();
gaugeArc.setAttribute('stroke-dasharray', GAUGE_ARC_LEN.toFixed(1));
gaugeArc.setAttribute('stroke-dashoffset', GAUGE_ARC_LEN.toFixed(1));

// Logical coordinate space (keeps exact editorial framing across 1280×720 and small cards)
const LW = 1280;
const LH = 720;

const FLOOR_Y = 674;

const DRUM = {
  cx: 650,
  topY: 98,
  botY: 604, // ~506px tall body + legs/crank -> ~3/4 frame height
  rx: 172,
  ry: 42,
  wallT: 10,
};

const VALVE = {
  x: DRUM.cx + DRUM.rx - 2,
  y: 528,
  spoutX: DRUM.cx + DRUM.rx + 74,
};

const JAR = {
  cx: VALVE.spoutX,
  botY: FLOOR_Y - 14, // rests cleanly on top of the 14px timber bench block
  w: 84,
  h: 82,
  get topY() {
    return this.botY - this.h;
  },
};

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Precompute honey thread emitters (deterministic, zero allocation in draw loop)
const THREADS = Array.from({ length: 46 }, (_, i) => {
  const side = i % 2 === 0 ? -1 : 1;
  return {
    side,
    yFrac: (i * 0.6180339) % 1,
    phase: (i * 1.37) % (Math.PI * 2),
    arc: 14 + (i % 5) * 9,
    thick: 1.0 + (i % 4) * 0.55,
    speed: 0.65 + (i % 7) * 0.14,
  };
});

// Precompute jar bubbles
const BUBBLES = Array.from({ length: 24 }, (_, i) => ({
  xOff: ((i * 37) % 100) / 100 - 0.5,
  yFrac: ((i * 53) % 100) / 100,
  r: 1.4 + (i % 4) * 0.9,
}));

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  render(currentProgress);
}

let currentProgress = 0;

function computePhysics(p) {
  // RPM peaks strongly around p = 0.5 (340 RPM), then coasts gently while draining/bottling
  let rpm;
  if (p <= 0.52) {
    rpm = 340 * Math.pow(Math.sin((p / 0.52) * Math.PI * 0.5), 0.85);
  } else {
    const t = (p - 0.52) / 0.48;
    rpm = lerp(340, 128, smoothstep(0, 1, t));
  }

  // Accumulated rotor angle (spins ~10+ full turns smoothly with scroll)
  const angle = Math.pow(p, 1.35) * 18.5 * Math.PI;

  // Motion blur intensity follows RPM
  const blur = clamp(rpm / 340);

  // Fine honey threads fly outward during rapid spin (peak at p = 0.45..0.55)
  const threadAmt = smoothstep(0.14, 0.38, p) * (1 - smoothstep(0.68, 0.92, p));

  // Honey film climbing the stainless inner wall (rises up at p = 0.5, drains down by p = 1)
  const wallClimb = smoothstep(0.16, 0.48, p) * (1 - smoothstep(0.66, 0.98, p) * 0.78);

  // Bottom honey pool inside drum cone (fills from threads, drains out valve at end)
  const poolFill = smoothstep(0.26, 0.62, p) * 0.88 - smoothstep(0.76, 1.0, p) * 0.34;

  // Comb fullness (cream full comb at p=0 -> amber-drained darker cells at p=1)
  const combHoney = 1 - smoothstep(0.18, 0.86, p);

  // Honey gate valve opens in second half
  const valveOpen = smoothstep(0.56, 0.80, p);

  // Pour stream thickness & drop length (starts strictly once gate cracks open)
  const streamAmt = smoothstep(0.57, 0.78, p);
  const streamReach = smoothstep(0.56, 0.68, p);

  // Jar fill level (0% while gate is shut at p=0.5, pours to 94% at p=1)
  const jarFill = clamp(smoothstep(0.57, 1.0, p) * 0.94);

  return { rpm, angle, blur, threadAmt, wallClimb, poolFill, combHoney, valveOpen, streamAmt, streamReach, jarFill };
}

function drawHexPattern(x, y, w, h, combHoney) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Base comb tone: lush cream wax + golden honey -> drained warm amber-tan
  const r = Math.round(lerp(132, 232, combHoney));
  const g = Math.round(lerp(94, 198, combHoney));
  const b = Math.round(lerp(42, 128, combHoney));
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(x, y, w, h);

  // Warm backlit honey sheen inside cells
  if (combHoney > 0.05) {
    const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
    sheen.addColorStop(0, `rgba(255, 224, 146, ${(combHoney * 0.55).toFixed(2)})`);
    sheen.addColorStop(0.5, `rgba(232, 158, 36, ${(combHoney * 0.25).toFixed(2)})`);
    sheen.addColorStop(1, `rgba(255, 238, 188, ${(combHoney * 0.45).toFixed(2)})`);
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, w, h);
  }

  // Crisp hex cells
  const cellR = 7.2;
  const dx = cellR * 1.5;
  const dy = cellR * Math.sqrt(3);
  ctx.strokeStyle = combHoney > 0.4
    ? `rgba(148, 96, 26, ${(0.35 + combHoney * 0.25).toFixed(2)})`
    : 'rgba(66, 44, 16, 0.55)';
  ctx.lineWidth = 0.85;

  ctx.beginPath();
  for (let col = -1; col < w / dx + 2; col++) {
    for (let row = -1; row < h / dy + 2; row++) {
      const hx = x + col * dx;
      const hy = y + row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = hx + Math.cos(a) * (cellR * 0.92);
        const py = hy + Math.sin(a) * (cellR * 0.92);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }
  ctx.stroke();

  // Horizontal wire embeds (authentic wooden frame detail)
  ctx.strokeStyle = 'rgba(218, 224, 230, 0.45)';
  ctx.lineWidth = 0.9;
  for (let i = 1; i <= 3; i++) {
    const wy = y + (h * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x, wy);
    ctx.lineTo(x + w, wy);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFrame(cosA, sinA, blur, combHoney, alphaMul = 1) {
  // Radial frame projects outward from shaft along angle `theta`
  const frameLen = 128; // distance from center shaft to outer wood bar
  const frameTop = DRUM.topY + 62;
  const frameBot = DRUM.botY - 122;
  const frameH = frameBot - frameTop;

  const projW = Math.max(4, Math.abs(cosA) * frameLen);
  const xStart = DRUM.cx + (cosA >= 0 ? 12 : -12 - projW);
  const woodW = Math.max(3, 8 * Math.abs(cosA) + 2);

  ctx.save();
  ctx.globalAlpha = alphaMul * (sinA > 0 ? 0.98 : 0.72);

  // Outer & inner wooden frame bars (warm pine/ash)
  const woodGrad = ctx.createLinearGradient(xStart, frameTop, xStart + projW, frameTop);
  woodGrad.addColorStop(0, '#c8a36d');
  woodGrad.addColorStop(0.5, '#e2c28e');
  woodGrad.addColorStop(1, '#9d7948');

  if (projW > woodW * 2 + 4) {
    drawHexPattern(
      xStart + woodW,
      frameTop + 12,
      projW - woodW * 2,
      frameH - 24,
      combHoney
    );
  }

  // Timber frame stiles & rails
  ctx.fillStyle = woodGrad;
  // Top rail
  ctx.fillRect(xStart - 2, frameTop, projW + 4, 12);
  // Bottom rail
  ctx.fillRect(xStart - 2, frameBot - 12, projW + 4, 12);
  // Inner stile
  ctx.fillRect(xStart, frameTop, woodW, frameH);
  // Outer stile
  ctx.fillRect(xStart + projW - woodW, frameTop, woodW, frameH);

  // Top frame ears resting on basket cage
  ctx.fillStyle = '#e8cba0';
  ctx.fillRect(xStart + (cosA >= 0 ? projW - 6 : -10), frameTop - 5, 16, 6);

  // Fine outline
  ctx.strokeStyle = 'rgba(54, 38, 18, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(xStart, frameTop, projW, frameH);

  ctx.restore();
}

function drawExtractor(p, st) {
  const { cx, topY, botY, rx, ry } = DRUM;
  const bodyH = botY - topY;
  const innerRx = rx - 10;

  // 1. Floor line & soft workshop contact shadows
  const floorY = 674;
  ctx.strokeStyle = 'rgba(244, 234, 214, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 320, floorY);
  ctx.lineTo(cx + 420, floorY);
  ctx.stroke();

  const shadowGrad = ctx.createRadialGradient(cx + 12, floorY + 2, 18, cx + 12, floorY + 2, 235);
  shadowGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
  shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(cx + 12, floorY + 2, 235, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Three brushed stainless steel tripod legs (back leg first)
  const drawLeg = (tx, bx, w, dark) => {
    const g = ctx.createLinearGradient(bx - w, 0, bx + w, 0);
    g.addColorStop(0, dark ? '#3c4045' : '#6c737b');
    g.addColorStop(0.45, dark ? '#737a82' : '#c6ccd3');
    g.addColorStop(1, '#2f3338');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(tx - w * 0.6, botY - 22);
    ctx.lineTo(tx + w * 0.6, botY - 22);
    ctx.lineTo(bx + w * 0.8, floorY);
    ctx.lineTo(bx - w * 0.8, floorY);
    ctx.closePath();
    ctx.fill();

    // Rubber foot pad
    ctx.fillStyle = '#181512';
    ctx.fillRect(bx - w * 0.95, floorY - 5, w * 1.9, 6);
  };
  drawLeg(cx - 10, cx - 18, 12, true);
  drawLeg(cx - rx + 26, cx - rx - 8, 14, false);
  drawLeg(cx + rx - 26, cx + rx + 8, 14, false);

  // 3. Back interior drum wall (brushed stainless steel cylinder cavity)
  const backGrad = ctx.createLinearGradient(cx - innerRx, topY, cx + innerRx, topY);
  backGrad.addColorStop(0, '#3a3f45');
  backGrad.addColorStop(0.22, '#697078');
  backGrad.addColorStop(0.5, '#474c53');
  backGrad.addColorStop(0.76, '#7a828b');
  backGrad.addColorStop(1, '#31353a');

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, topY, innerRx, ry - 4, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(cx + innerRx, botY);
  ctx.ellipse(cx, botY, innerRx, ry - 4, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = backGrad;
  ctx.fill();

  // Horizontal brushed steel sheen streaks inside cavity
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let y = topY + 10; y < botY; y += 14) {
    ctx.beginPath();
    ctx.moveTo(cx - innerRx, y);
    ctx.lineTo(cx + innerRx, y);
    ctx.stroke();
  }

  // Conical sloped floor inside drum
  const coneGrad = ctx.createLinearGradient(cx - innerRx, botY - 54, cx + innerRx, botY + 12);
  coneGrad.addColorStop(0, '#4f545b');
  coneGrad.addColorStop(0.5, '#899099');
  coneGrad.addColorStop(1, '#3e4247');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(cx - innerRx, botY - 40);
  ctx.lineTo(cx, botY + 12);
  ctx.lineTo(cx + innerRx, botY - 40);
  ctx.lineTo(cx + innerRx, botY + 46);
  ctx.lineTo(cx - innerRx, botY + 46);
  ctx.closePath();
  ctx.fill();

  // 4. Amber honey film climbing & coating the inner curved drum walls!
  if (st.wallClimb > 0.02 || st.poolFill > 0.02) {
    const climbH = lerp(65, bodyH - 72, st.wallClimb);
    const filmTop = botY - 38 - climbH;

    // Translucent warm wash along back wall
    const wallWash = ctx.createLinearGradient(cx - innerRx, filmTop, cx + innerRx, filmTop);
    const wallA = clamp(st.wallClimb * 0.62 + st.poolFill * 0.25);
    wallWash.addColorStop(0, `rgba(218, 128, 14, ${(wallA * 0.95).toFixed(2)})`);
    wallWash.addColorStop(0.16, `rgba(255, 184, 54, ${(wallA * 0.72).toFixed(2)})`);
    wallWash.addColorStop(0.5, `rgba(182, 98, 8, ${(wallA * 0.26).toFixed(2)})`);
    wallWash.addColorStop(0.84, `rgba(255, 192, 66, ${(wallA * 0.78).toFixed(2)})`);
    wallWash.addColorStop(1, `rgba(202, 114, 12, ${(wallA * 0.95).toFixed(2)})`);
    ctx.fillStyle = wallWash;
    ctx.beginPath();
    ctx.moveTo(cx - innerRx, botY + 30);
    ctx.lineTo(cx - innerRx, filmTop);
    ctx.quadraticCurveTo(cx, filmTop + 68 + (1 - st.wallClimb) * 28, cx + innerRx, filmTop);
    ctx.lineTo(cx + innerRx, botY + 30);
    ctx.closePath();
    ctx.fill();

    // Thick glistening amber climbing sheets hugging left & right cutaway walls
    [-1, 1].forEach((side) => {
      const sheetW = lerp(6, 26, st.wallClimb) + st.poolFill * 4;
      const sx = side === -1 ? cx - innerRx : cx + innerRx - sheetW;
      const shGrad = ctx.createLinearGradient(sx, 0, sx + sheetW, 0);
      if (side === -1) {
        shGrad.addColorStop(0, '#a85305');
        shGrad.addColorStop(0.55, '#f2a422');
        shGrad.addColorStop(1, '#ffdd7a');
      } else {
        shGrad.addColorStop(0, '#ffdd7a');
        shGrad.addColorStop(0.45, '#f2a422');
        shGrad.addColorStop(1, '#9c4b04');
      }
      ctx.fillStyle = shGrad;
      ctx.globalAlpha = clamp(st.wallClimb * 1.1 + st.poolFill * 0.5);
      ctx.beginPath();
      const waveY = filmTop - (side === -1 ? 10 : 0);
      ctx.moveTo(side === -1 ? cx - innerRx : cx + innerRx, botY - 2);
      ctx.lineTo(side === -1 ? cx - innerRx : cx + innerRx, waveY);
      ctx.quadraticCurveTo(
        side === -1 ? cx - innerRx + sheetW * 0.8 : cx + innerRx - sheetW * 0.8,
        waveY + 26,
        side === -1 ? cx - innerRx + sheetW : cx + innerRx - sheetW,
        waveY + 72
      );
      ctx.lineTo(side === -1 ? cx - innerRx + sheetW * 1.15 : cx + innerRx - sheetW * 1.15, botY - 2);
      ctx.closePath();
      ctx.fill();

      // Specular vertical drip highlight
      ctx.strokeStyle = 'rgba(255, 245, 200, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(
        side === -1 ? cx - innerRx + sheetW * 0.52 : cx + innerRx - sheetW * 0.52,
        waveY + 24
      );
      ctx.lineTo(
        side === -1 ? cx - innerRx + sheetW * 0.62 : cx + innerRx - sheetW * 0.62,
        botY - 36
      );
      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    // Ribbed concentric honey waves streaking along back wall during high RPM
    if (st.wallClimb > 0.18) {
      ctx.strokeStyle = `rgba(255, 224, 128, ${(st.wallClimb * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 8; k++) {
        const wy = filmTop + 26 + k * ((botY - 60 - filmTop) / 8);
        if (wy > botY - 40) continue;
        ctx.beginPath();
        ctx.moveTo(cx - innerRx + 6, wy);
        ctx.quadraticCurveTo(cx, wy + 18 + Math.sin(st.angle * 0.6 + k) * 4, cx + innerRx - 6, wy);
        ctx.stroke();
      }
    }
  }

  // 5. Honey pooling on the bottom cone inside the drum
  if (st.poolFill > 0.02) {
    const poolTop = botY - 12 - st.poolFill * 46;
    const poolGrad = ctx.createLinearGradient(cx - innerRx, poolTop, cx + innerRx, botY + 28);
    poolGrad.addColorStop(0, '#a65104');
    poolGrad.addColorStop(0.32, '#f0a21c');
    poolGrad.addColorStop(0.6, '#ffcf5c');
    poolGrad.addColorStop(1, '#b85c08');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.ellipse(cx, poolTop, innerRx - 2, 20, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(cx + innerRx, botY + 42);
    ctx.lineTo(cx - innerRx, botY + 42);
    ctx.closePath();
    ctx.fill();

    // Glossy meniscus rim
    ctx.strokeStyle = 'rgba(255, 240, 186, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, poolTop, innerRx - 4, 18, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
  }

  // 6. Spinning radial basket & frames
  // Central vertical steel shaft
  const shaftG = ctx.createLinearGradient(cx - 10, 0, cx + 10, 0);
  shaftG.addColorStop(0, '#5a6068');
  shaftG.addColorStop(0.42, '#e3e8ee');
  shaftG.addColorStop(1, '#393e44');
  ctx.fillStyle = shaftG;
  ctx.fillRect(cx - 7, topY - 40, 14, botY - topY + 28);

  // Motion-blur ghost cylinder when spinning fast
  if (st.blur > 0.14) {
    const blurGrad = ctx.createLinearGradient(cx - 138, 0, cx + 138, 0);
    blurGrad.addColorStop(0, `rgba(226, 178, 92, 0)`);
    blurGrad.addColorStop(0.18, `rgba(232, 188, 108, ${(st.blur * 0.34).toFixed(2)})`);
    blurGrad.addColorStop(0.5, `rgba(255, 224, 146, ${(st.blur * 0.18).toFixed(2)})`);
    blurGrad.addColorStop(0.82, `rgba(232, 188, 108, ${(st.blur * 0.34).toFixed(2)})`);
    blurGrad.addColorStop(1, `rgba(226, 178, 92, 0)`);
    ctx.fillStyle = blurGrad;
    ctx.fillRect(cx - 138, topY + 62, 276, botY - topY - 184);

    // Sweeping horizontal speed-blur bands (wood rails + comb wax)
    const bandCount = 12;
    for (let i = 0; i < bandCount; i++) {
      const by = topY + 72 + i * ((botY - topY - 204) / (bandCount - 1));
      const isRail = i === 0 || i === bandCount - 1;
      ctx.strokeStyle = isRail
        ? `rgba(228, 194, 134, ${(st.blur * 0.68).toFixed(2)})`
        : `rgba(255, 212, 118, ${(st.blur * (0.28 + (i % 3) * 0.1)).toFixed(2)})`;
      ctx.lineWidth = isRail ? 8 : 5 + (i % 2) * 3;
      ctx.beginPath();
      const hw = 132 - Math.abs(i - bandCount * 0.5) * 1.4;
      ctx.moveTo(cx - hw, by);
      ctx.lineTo(cx + hw, by);
      ctx.stroke();
    }
  }

  // Basket top/bottom steel rings
  const drawBasketRing = (ryPos) => {
    ctx.strokeStyle = 'rgba(218, 224, 232, 0.72)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(cx, ryPos, 138, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  };
  drawBasketRing(topY + 66);
  drawBasketRing(botY - 122);

  // Collect 4 radial comb frames (plus motion-blur ghost echoes at high RPM!)
  const ghostCount = st.blur > 0.2 ? 4 : 0;
  const drawQueue = [];
  for (let f = 0; f < 4; f++) {
    const baseAngle = st.angle + (f * Math.PI) / 2 + 0.34;
    for (let g = ghostCount; g >= 0; g--) {
      const a = baseAngle - g * (0.14 * st.blur);
      const alpha = g === 0 ? (1 - st.blur * 0.38) : (0.26 * st.blur) / g;
      drawQueue.push({
        cosA: Math.cos(a),
        sinA: Math.sin(a),
        alpha,
      });
    }
  }
  drawQueue.sort((a, b) => a.sinA - b.sinA);
  for (const item of drawQueue) {
    drawFrame(item.cosA, item.sinA, st.blur, st.combHoney, item.alpha);
  }

  // 7. Fine golden honey threads flinging outward tangentially from comb to drum wall!
  if (st.threadAmt > 0.02) {
    ctx.save();
    for (const th of THREADS) {
      const y0 = lerp(topY + 86, botY - 134, th.yFrac);
      const rStart = 76 + ((th.phase * 14) % 48);
      const x0 = cx + th.side * rStart;
      const x1 = cx + th.side * (innerRx - 3);
      const y1 = y0 - th.arc * 0.55 + Math.sin(st.angle * 0.25 + th.phase) * 14;
      const cpx = (x0 + x1) * 0.5;
      const cpy = y0 - th.arc;

      const tGrad = ctx.createLinearGradient(x0, y0, x1, y1);
      tGrad.addColorStop(0, `rgba(255, 224, 128, ${(st.threadAmt * 0.92).toFixed(2)})`);
      tGrad.addColorStop(0.55, `rgba(245, 168, 28, ${(st.threadAmt * 0.95).toFixed(2)})`);
      tGrad.addColorStop(1, `rgba(255, 198, 72, ${(st.threadAmt * 0.8).toFixed(2)})`);
      ctx.strokeStyle = tGrad;
      ctx.lineWidth = th.thick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cpx, cpy, x1, y1);
      ctx.stroke();

      // Tiny airborne droplets near the wall
      const dx = x1 - th.side * (6 + ((th.phase * 9) % 24));
      const dy = y1 + (Math.sin(st.angle + th.phase) * 8);
      ctx.fillStyle = `rgba(255, 214, 96, ${(st.threadAmt * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, 1.4 + th.thick * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end drum interior clip

  // 8. Exterior stainless cutaway shell lip (left & right vertical cut edges + top/bottom rims)
  const drawRimSide = (xLeft, w) => {
    const sg = ctx.createLinearGradient(xLeft, 0, xLeft + w, 0);
    sg.addColorStop(0, '#5a6068');
    sg.addColorStop(0.42, '#e8ecf0');
    sg.addColorStop(0.75, '#9ea5ae');
    sg.addColorStop(1, '#464b52');
    ctx.fillStyle = sg;
    ctx.fillRect(xLeft, topY, w, bodyH);
  };
  drawRimSide(cx - rx, 11);
  drawRimSide(cx + rx - 11, 11);

  // Lower curved stainless apron band wrapping the bottom front (shows exterior brushed steel finish)
  const apronGrad = ctx.createLinearGradient(cx - rx, botY - 26, cx + rx, botY - 26);
  apronGrad.addColorStop(0, '#4d5259');
  apronGrad.addColorStop(0.24, '#c4cbd3');
  apronGrad.addColorStop(0.48, '#f0f3f6');
  apronGrad.addColorStop(0.72, '#8b929b');
  apronGrad.addColorStop(1, '#3d4147');
  ctx.fillStyle = apronGrad;
  ctx.beginPath();
  ctx.ellipse(cx, botY - 30, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, botY);
  ctx.ellipse(cx, botY, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  // Rolled top stainless steel lip
  ctx.strokeStyle = '#dce2e8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx, topY, rx - 3, ry - 1, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, topY, rx - 3, ry - 1, 0, 0, Math.PI);
  ctx.stroke();

  // Bottom rim highlight
  ctx.strokeStyle = '#cfd6de';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, botY, rx - 1, ry, 0, 0, Math.PI);
  ctx.stroke();

  // Top stainless crossbar bridge + gearbox & crank handle
  const bridgeG = ctx.createLinearGradient(0, topY - 20, 0, topY + 6);
  bridgeG.addColorStop(0, '#d8dee4');
  bridgeG.addColorStop(1, '#6f767f');
  ctx.fillStyle = bridgeG;
  ctx.fillRect(cx - rx - 6, topY - 12, rx * 2 + 12, 16);
  ctx.strokeStyle = '#2c3035';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - rx - 6, topY - 12, rx * 2 + 12, 16);

  // Bolt clamps on crossbar ends
  ctx.fillStyle = '#aeb5be';
  ctx.fillRect(cx - rx - 8, topY - 18, 12, 26);
  ctx.fillRect(cx + rx - 4, topY - 18, 12, 26);

  // Center gear housing
  const gearG = ctx.createLinearGradient(cx - 28, topY - 56, cx + 28, topY - 12);
  gearG.addColorStop(0, '#c6cdd5');
  gearG.addColorStop(0.5, '#686f78');
  gearG.addColorStop(1, '#393e44');
  ctx.fillStyle = gearG;
  ctx.beginPath();
  ctx.roundRect(cx - 28, topY - 54, 56, 42, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.stroke();

  // Side crank arm (subtle rotation cue)
  const crankX = cx + 28;
  const crankY = topY - 34;
  const armLen = 38;
  const hx = crankX + Math.cos(st.angle * 0.25) * armLen;
  const hy = crankY + Math.sin(st.angle * 0.25) * armLen * 0.6;
  ctx.strokeStyle = '#c8cfd6';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(crankX, crankY);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#9c5a20';
  ctx.beginPath();
  ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // 9. Honey Gate Valve (lower right side of drum)
  // Pipe flange exiting drum
  const brassG = ctx.createLinearGradient(VALVE.x, VALVE.y - 16, VALVE.x, VALVE.y + 16);
  brassG.addColorStop(0, '#f3d280');
  brassG.addColorStop(0.45, '#be8b28');
  brassG.addColorStop(1, '#6f4b0c');
  ctx.fillStyle = brassG;
  ctx.fillRect(VALVE.x - 10, VALVE.y - 13, 86, 26);

  // Curved elbow down spout
  ctx.beginPath();
  ctx.moveTo(VALVE.x + 62, VALVE.y - 13);
  ctx.lineTo(VALVE.spoutX + 14, VALVE.y - 13);
  ctx.lineTo(VALVE.spoutX + 14, VALVE.y + 24);
  ctx.lineTo(VALVE.spoutX - 14, VALVE.y + 24);
  ctx.lineTo(VALVE.spoutX - 14, VALVE.y + 13);
  ctx.lineTo(VALVE.x + 62, VALVE.y + 13);
  ctx.closePath();
  ctx.fill();

  // Sliding gate lever (lifts up as valve opens)
  const leverLift = st.valveOpen * 18;
  ctx.fillStyle = '#2d2620';
  ctx.fillRect(VALVE.x + 42, VALVE.y - 26 - leverLift, 8, 36);
  ctx.fillStyle = '#e5a428';
  ctx.beginPath();
  ctx.roundRect(VALVE.x + 36, VALVE.y - 36 - leverLift, 20, 12, 4);
  ctx.fill();

  // 10. Timber bench block supporting the glass mason jar (flush on floor line)
  const benchY = JAR.botY;
  const woodBench = ctx.createLinearGradient(JAR.cx - 64, benchY, JAR.cx + 64, benchY + 14);
  woodBench.addColorStop(0, '#6e4e2d');
  woodBench.addColorStop(0.5, '#966d40');
  woodBench.addColorStop(1, '#52381f');
  ctx.fillStyle = woodBench;
  ctx.beginPath();
  ctx.roundRect(JAR.cx - 62, benchY, 124, 14, 3);
  ctx.fill();

  // 11. Glass Mason Jar (clear silhouette, glowing amber fill, specular highlights, bubbles)
  const jx = JAR.cx - JAR.w / 2;
  const jy = JAR.topY;

  // Jar neck collar
  ctx.fillStyle = 'rgba(218, 232, 240, 0.16)';
  ctx.beginPath();
  ctx.roundRect(jx + 10, jy - 10, JAR.w - 20, 12, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 242, 248, 0.46)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glass body clip
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(jx, jy, JAR.w, JAR.h, 12);
  ctx.clip();

  // Faint glass interior backdrop
  ctx.fillStyle = 'rgba(220, 232, 240, 0.08)';
  ctx.fillRect(jx, jy, JAR.w, JAR.h);

  // Amber honey rising inside jar
  if (st.jarFill > 0.005) {
    const fillH = st.jarFill * (JAR.h - 10);
    const fillTop = JAR.botY - 3 - fillH;

    const jGrad = ctx.createLinearGradient(jx, fillTop, jx + JAR.w, JAR.botY);
    jGrad.addColorStop(0, '#c46a08');
    jGrad.addColorStop(0.32, '#f5aa22');
    jGrad.addColorStop(0.58, '#ffd972');
    jGrad.addColorStop(0.86, '#e08b14');
    jGrad.addColorStop(1, '#9e4c04');
    ctx.fillStyle = jGrad;
    ctx.fillRect(jx, fillTop, JAR.w, fillH + 8);

    // Top curved meniscus highlight
    ctx.fillStyle = 'rgba(255, 242, 194, 0.72)';
    ctx.beginPath();
    ctx.ellipse(JAR.cx, fillTop + 1, JAR.w * 0.48, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rising micro-bubbles inside honey
    ctx.fillStyle = 'rgba(255, 248, 214, 0.52)';
    for (const b of BUBBLES) {
      const by = JAR.botY - 10 - b.yFrac * (fillH - 12);
      if (by <= fillTop + 6) continue;
      ctx.beginPath();
      ctx.arc(JAR.cx + b.xOff * (JAR.w - 22), by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Glass outline + crisp specular reflections
  ctx.strokeStyle = 'rgba(235, 242, 248, 0.58)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(jx, jy, JAR.w, JAR.h, 12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(jx + 11, jy + 16);
  ctx.lineTo(jx + 11, jy + JAR.h - 18);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(jx + JAR.w - 11, jy + 20);
  ctx.lineTo(jx + JAR.w - 11, jy + JAR.h - 22);
  ctx.stroke();

  // 12. Honey stream pouring cleanly in front from brass spout down into the jar
  if (st.streamReach > 0.02) {
    const spoutY = VALVE.y + 23;
    const targetSurfaceY = JAR.botY - 4 - st.jarFill * (JAR.h - 10);
    const streamEndY = lerp(spoutY + 8, targetSurfaceY + 2, st.streamReach);
    const streamW = lerp(4, 11.5, st.streamAmt);

    const sGrad = ctx.createLinearGradient(VALVE.spoutX - streamW, spoutY, VALVE.spoutX + streamW, spoutY);
    sGrad.addColorStop(0, '#b86208');
    sGrad.addColorStop(0.35, '#ffbe3b');
    sGrad.addColorStop(0.62, '#fff0b2');
    sGrad.addColorStop(1, '#c46c0a');
    ctx.fillStyle = sGrad;

    ctx.beginPath();
    ctx.moveTo(VALVE.spoutX - streamW * 0.72, spoutY);
    ctx.quadraticCurveTo(
      VALVE.spoutX - streamW * 0.45,
      (spoutY + streamEndY) * 0.5,
      VALVE.spoutX - streamW * 0.56,
      streamEndY
    );
    ctx.lineTo(VALVE.spoutX + streamW * 0.56, streamEndY);
    ctx.quadraticCurveTo(
      VALVE.spoutX + streamW * 0.45,
      (spoutY + streamEndY) * 0.5,
      VALVE.spoutX + streamW * 0.72,
      spoutY
    );
    ctx.closePath();
    ctx.fill();

    // Small glistening mound where stream hits jar honey surface
    if (st.jarFill > 0.02 && st.streamAmt > 0.15) {
      ctx.fillStyle = '#ffe292';
      ctx.beginPath();
      ctx.ellipse(VALVE.spoutX, targetSurfaceY + 1, streamW * 1.15, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle ambient honey glow around filling jar
  if (st.jarFill > 0.15) {
    ctx.save();
    const glow = ctx.createRadialGradient(JAR.cx, JAR.botY - 36, 10, JAR.cx, JAR.botY - 36, 110);
    glow.addColorStop(0, `rgba(255, 184, 52, ${(st.jarFill * 0.22).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(255, 184, 52, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(JAR.cx, JAR.botY - 36, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function updateHUD(p, st) {
  const rpmInt = Math.round(st.rpm);
  rpmValue.textContent = String(rpmInt);

  const rpmFrac = clamp(st.rpm / 400);
  const needleDeg = -120 + rpmFrac * 240;
  gaugeNeedle.setAttribute('transform', `rotate(${needleDeg.toFixed(1)} 90 92)`);
  gaugeArc.setAttribute('stroke-dashoffset', (GAUGE_ARC_LEN * (1 - rpmFrac)).toFixed(1));

  const pctInt = Math.round(st.jarFill * 100);
  jarPct.textContent = String(pctInt);
  jarGrams.textContent = String(Math.round(st.jarFill * 500));
  levelFill.style.width = `${pctInt}%`;

  const gatePct = Math.round(st.valveOpen * 100);
  gateReadout.textContent = `${gatePct}% open`;
  valveBadge.textContent = gatePct < 10 ? 'GATE SHUT' : gatePct < 70 ? 'CRACKING' : 'POURING';

  if (p < 0.22) {
    phaseLabel.textContent = '01 · Frames Loaded';
  } else if (p < 0.72) {
    phaseLabel.textContent = '02 · Centrifugal Spin';
  } else {
    phaseLabel.textContent = '03 · Bottling Harvest';
  }

  const cPct = Math.round(p * 100);
  cycleFill.style.width = `${cPct}%`;
  cyclePct.textContent = `${cPct}%`;
}

function render(p) {
  currentProgress = clamp(p);
  const cw = canvas.width;
  const ch = canvas.height;
  if (!cw || !ch) return;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);

  // Fit 1280×720 stage cleanly with zero distortion or clipping
  const scale = Math.min(cw / LW, ch / LH);
  const ox = (cw - LW * scale) * 0.5;
  const oy = (ch - LH * scale) * 0.5;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);

  const st = computePhysics(currentProgress);
  drawExtractor(currentProgress, st);
  updateHUD(currentProgress, st);
}

window.addEventListener('resize', resize);
resize();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { progress: 0 };

gsap.to(proxy, {
  progress: 1,
  ease: 'none',
  onUpdate: () => render(proxy.progress),
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduceMotion ? false : 0.6,
  },
});
