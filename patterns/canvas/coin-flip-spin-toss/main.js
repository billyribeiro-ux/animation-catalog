/**
 * Coin Flip Spin Toss.
 * A metallic gold coin launches upward on a ballistic arc, tumbles rapidly through face-on
 * and milled edge-on phases with dynamic perspective foreshortening and specular sweep, then
 * bounces twice onto a dark baize table with expanding impact rings.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 3.2; // seconds per full toss, bounce and relaunch
const FLIGHT_RATIO = 0.68; // fraction of cycle spent airborne
const BOUNCE_RATIO = 0.22; // fraction spent in damped table bounces
const HALF_TURNS = 9; // half-rotations per toss (odd alternates heads/tails)
const APEX_HEIGHT = 0.54; // peak altitude as a share of viewport height
const COIN_RADIUS = 72; // coin radius in px at 1280x720
const COIN_THICKNESS = 15; // rim thickness in px at 1280x720
const WARMUP = 0.52; // seconds into the first toss on load
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const altEl = document.querySelector('[data-alt]');
const faceEl = document.querySelector('[data-face]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let unit = 1;
let cx = 860;
let tableY = 560;
let bgGlow = null;
let tableGrad = null;
let phaseOffset = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  cx = width >= 920 ? width * 0.69 : width * 0.5;
  tableY = height * 0.78;

  bgGlow = ctx.createRadialGradient(cx, height * 0.44, 10, cx, height * 0.5, Math.max(width, height) * 0.56);
  bgGlow.addColorStop(0, 'rgba(32, 72, 54, 0.46)');
  bgGlow.addColorStop(0.55, 'rgba(13, 28, 22, 0.24)');
  bgGlow.addColorStop(1, 'rgba(10, 17, 14, 0)');

  tableGrad = ctx.createRadialGradient(cx, tableY, 10, cx, tableY, 260 * unit);
  tableGrad.addColorStop(0, 'rgba(34, 72, 54, 0.65)');
  tableGrad.addColorStop(0.7, 'rgba(18, 37, 29, 0.45)');
  tableGrad.addColorStop(1, 'rgba(10, 17, 14, 0)');
}

function tossState(now) {
  const total = now + WARMUP + phaseOffset;
  const tossIndex = Math.floor(total / CYCLE);
  const u = (total % CYCLE) / CYCLE;
  const startAngle = (tossIndex % 2) * Math.PI;
  const targetTurns = HALF_TURNS + (tossIndex % 2 === 0 ? 0 : 1); // alternates cleanly
  const totalSpin = targetTurns * Math.PI;
  const apex = height * APEX_HEIGHT;

  let altitude = 0;
  let angle = startAngle;
  let tilt = 0;
  let lateral = 0;
  let phaseLabel = 'AIRBORNE';
  let impactAge = -1;

  if (u < FLIGHT_RATIO) {
    const t = u / FLIGHT_RATIO;
    // Crisp ballistic parabola y = 4 * t * (1 - t)
    altitude = 4 * t * (1 - t) * apex;
    // Slight smooth spin deceleration toward landing
    const spinEase = t + 0.08 * Math.sin(t * Math.PI);
    angle = startAngle + spinEase * totalSpin;
    tilt = Math.sin(t * Math.PI * 2) * 0.16;
    lateral = Math.sin(t * Math.PI) * 18 * unit * (tossIndex % 2 === 0 ? 1 : -1);
    phaseLabel = t < 0.46 ? 'ASCENT' : t < 0.54 ? 'APEX' : 'DESCENT';
  } else if (u < FLIGHT_RATIO + BOUNCE_RATIO) {
    const bt = (u - FLIGHT_RATIO) / BOUNCE_RATIO;
    impactAge = bt;
    if (bt < 0.55) {
      const b1 = bt / 0.55;
      altitude = 4 * b1 * (1 - b1) * apex * 0.11;
      angle = startAngle + totalSpin + Math.sin(b1 * Math.PI) * 0.52;
      tilt = Math.sin(b1 * Math.PI) * 0.14;
    } else {
      const b2 = (bt - 0.55) / 0.45;
      altitude = 4 * b2 * (1 - b2) * apex * 0.032;
      angle = startAngle + totalSpin + Math.sin(b2 * Math.PI) * 0.22;
      tilt = Math.sin(b2 * Math.PI) * 0.06;
    }
    phaseLabel = 'BOUNCE';
  } else {
    const rt = (u - FLIGHT_RATIO - BOUNCE_RATIO) / (1 - FLIGHT_RATIO - BOUNCE_RATIO);
    impactAge = 1 + rt;
    // Slight anticipation dip before relaunch
    const dip = rt > 0.55 ? Math.sin(((rt - 0.55) / 0.45) * Math.PI) * -6 * unit : 0;
    altitude = Math.max(0, dip);
    angle = startAngle + totalSpin + (rt > 0.6 ? ((rt - 0.6) / 0.4) * 0.28 : 0);
    tilt = Math.sin(rt * Math.PI * 3) * (1 - rt) * 0.05;
    phaseLabel = rt > 0.65 ? 'LAUNCH' : 'SETTLED';
  }

  return { u, altitude, angle, tilt, lateral, phaseLabel, impactAge, tossIndex, apex };
}

function drawCoin(x, y, radius, thickness, angle, tilt) {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const ry = Math.max(2.2, Math.abs(cosA) * radius);
  const edgeDepth = Math.abs(sinA) * thickness;
  const obverse = cosA >= 0;
  const edgeOffset = sinA >= 0 ? edgeDepth : -edgeDepth;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Back rim / extruded milled metallic edge
  if (edgeDepth > 0.8) {
    const steps = Math.max(3, Math.round(edgeDepth / 1.4));
    for (let i = steps; i >= 1; i--) {
      const frac = i / steps;
      const dy = edgeOffset * frac;
      const shade = 0.52 + 0.36 * Math.sin(frac * Math.PI);
      ctx.beginPath();
      ctx.ellipse(0, dy, radius, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgb(${Math.round(188 * shade)}, ${Math.round(142 * shade)}, ${Math.round(52 * shade)})`;
      ctx.fill();
    }

    // Milled reed ridges around the visible edge arc
    ctx.strokeStyle = 'rgba(255, 240, 192, 0.42)';
    ctx.lineWidth = Math.max(1, 1.2 * unit);
    const reeds = 28;
    for (let r = 0; r < reeds; r++) {
      const a = (r / reeds) * Math.PI;
      const rx = Math.cos(a) * (radius - 1);
      const sy = Math.sin(a) * ry * (sinA >= 0 ? 1 : -1);
      ctx.beginPath();
      ctx.moveTo(rx, sy);
      ctx.lineTo(rx, sy + edgeOffset);
      ctx.stroke();
    }
  }

  // Coin face base
  const lightShift = sinA * 0.55;
  const faceGrad = ctx.createLinearGradient(-radius, -ry, radius, ry);
  if (obverse) {
    faceGrad.addColorStop(0, '#fff2c2');
    faceGrad.addColorStop(Math.max(0.08, Math.min(0.92, 0.42 + lightShift * 0.35)), '#e8be5b');
    faceGrad.addColorStop(1, '#8c641d');
  } else {
    faceGrad.addColorStop(0, '#f8e6ae');
    faceGrad.addColorStop(Math.max(0.08, Math.min(0.92, 0.48 - lightShift * 0.35)), '#d5a847');
    faceGrad.addColorStop(1, '#785316');
  }

  ctx.beginPath();
  ctx.ellipse(0, 0, radius, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Outer chamfered rim ring
  ctx.lineWidth = Math.max(1.5, 2.6 * unit);
  ctx.strokeStyle = 'rgba(255, 244, 206, 0.78)';
  ctx.stroke();

  // Inner embossed details scaled by foreshortening cosA
  if (Math.abs(cosA) > 0.08) {
    ctx.save();
    ctx.scale(1, Math.max(0.06, Math.abs(cosA)));

    // Inner engraved ring
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(116, 78, 18, 0.58)';
    ctx.lineWidth = 1.8 * unit;
    ctx.stroke();

    // Dotted pearl ring
    const pearls = 24;
    ctx.fillStyle = 'rgba(255, 243, 202, 0.65)';
    for (let p = 0; p < pearls; p++) {
      const pa = (p / pearls) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(pa) * radius * 0.74, Math.sin(pa) * radius * 0.74, 1.5 * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    if (obverse) {
      // Obverse: geometric sunburst medallion & Roman numeral I
      ctx.strokeStyle = 'rgba(116, 78, 18, 0.65)';
      ctx.lineWidth = 1.6 * unit;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.46, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#6c4710';
      ctx.font = `700 ${Math.round(radius * 0.58)}px "Lora Var", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('I', 0, 2 * unit);
    } else {
      // Reverse: 8-point compass star emblem
      ctx.beginPath();
      for (let s = 0; s < 16; s++) {
        const sa = (s / 16) * Math.PI * 2 - Math.PI / 2;
        const sr = s % 2 === 0 ? radius * 0.56 : radius * 0.21;
        if (s === 0) ctx.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
        else ctx.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(114, 76, 16, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 244, 202, 0.7)';
      ctx.lineWidth = 1.2 * unit;
      ctx.stroke();
    }

    // Specular sheen bar sweeping across face as angle turns
    const glintPos = Math.sin(angle * 2) * radius * 0.9;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 252, 236, 0.34)';
    ctx.rotate(-0.45);
    ctx.fillRect(glintPos - radius * 0.16, -radius * 1.2, radius * 0.28, radius * 2.4);
    ctx.restore();

    ctx.restore();
  } else {
    // Edge-on flash glint
    ctx.fillStyle = 'rgba(255, 248, 214, 0.85)';
    ctx.fillRect(-radius * 0.96, -1.5 * unit, radius * 1.92, 3 * unit);
  }

  ctx.restore();
}

function render(now) {
  const s = tossState(now);
  const coinR = COIN_RADIUS * unit;
  const coinT = COIN_THICKNESS * unit;
  const coinX = cx + s.lateral;
  const coinY = tableY - coinR * 0.28 - s.altitude;
  const heightNorm = Math.min(1, s.altitude / Math.max(1, s.apex));

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural altitude scale on the far right
  const railX = cx + 215 * unit;
  const topTick = tableY - s.apex - coinR * 0.28;
  ctx.save();
  ctx.strokeStyle = 'rgba(230, 191, 100, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(railX, topTick);
  ctx.lineTo(railX, tableY);
  ctx.stroke();
  for (let i = 0; i <= 4; i++) {
    const ty = tableY - (s.apex * i) / 4;
    ctx.beginPath();
    ctx.moveTo(railX - 6 * unit, ty);
    ctx.lineTo(railX + 6 * unit, ty);
    ctx.stroke();
  }
  // Live altitude marker triangle
  ctx.fillStyle = '#e6bf64';
  ctx.beginPath();
  ctx.moveTo(railX - 10 * unit, coinY);
  ctx.lineTo(railX - 18 * unit, coinY - 4.5 * unit);
  ctx.lineTo(railX - 18 * unit, coinY + 4.5 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
  ctx.fillStyle = 'rgba(244, 239, 227, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText('APEX', railX + 12 * unit, topTick + 4 * unit);
  ctx.fillText('TABLE', railX + 12 * unit, tableY + 4 * unit);
  ctx.restore();

  // Perspective baize table surface ellipse
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, tableY, 245 * unit, 52 * unit, 0, 0, Math.PI * 2);
  ctx.fillStyle = tableGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 191, 100, 0.24)';
  ctx.lineWidth = 1.2 * unit;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, tableY, 150 * unit, 30 * unit, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(230, 191, 100, 0.14)';
  ctx.setLineDash([4 * unit, 6 * unit]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Concentric impact rings during bounce and settle
  if (s.impactAge >= 0 && s.impactAge < 1.35) {
    for (let r = 0; r < 2; r++) {
      const age = s.impactAge - r * 0.25;
      if (age > 0 && age < 1) {
        ctx.beginPath();
        ctx.ellipse(
          cx,
          tableY,
          (coinR * 0.9 + age * 145 * unit),
          (coinR * 0.2 + age * 30 * unit),
          0,
          0,
          Math.PI * 2,
        );
        ctx.strokeStyle = `rgba(230, 191, 100, ${(1 - age) * 0.55})`;
        ctx.lineWidth = (1.8 - age) * unit;
        ctx.stroke();
      }
    }
  }

  // Dynamic ground shadow shrinking and softening with coin height
  const shadowScale = 1 - heightNorm * 0.52;
  const shadowAlpha = 0.58 - heightNorm * 0.36;
  ctx.beginPath();
  ctx.ellipse(
    coinX,
    tableY,
    coinR * 0.96 * shadowScale,
    coinR * 0.24 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = `rgba(2, 6, 4, ${shadowAlpha})`;
  ctx.fill();

  // Parabolic ghost arc & faint motion-trail ellipses while airborne
  if (s.u < FLIGHT_RATIO) {
    ctx.save();
    for (let g = 1; g <= 4; g++) {
      const back = Math.max(0, s.u - g * 0.024);
      const gt = back / FLIGHT_RATIO;
      const gAlt = 4 * gt * (1 - gt) * s.apex;
      const gLat = Math.sin(gt * Math.PI) * 18 * unit * (s.tossIndex % 2 === 0 ? 1 : -1);
      const gAngle = (s.tossIndex % 2) * Math.PI + (gt + 0.08 * Math.sin(gt * Math.PI)) * (HALF_TURNS + (s.tossIndex % 2 === 0 ? 0 : 1)) * Math.PI;
      const gry = Math.max(2, Math.abs(Math.cos(gAngle)) * coinR);
      ctx.beginPath();
      ctx.ellipse(cx + gLat, tableY - coinR * 0.28 - gAlt, coinR, gry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(230, 191, 100, ${(0.22 / g)})`;
      ctx.lineWidth = 1.2 * unit;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Main spinning coin (slight perspective scale boost near apex)
  const scale = 1 + heightNorm * 0.14;
  drawCoin(coinX, coinY, coinR * scale, coinT * scale, s.angle, s.tilt);

  // Subtle gold spark star near edge-on glints
  if (s.u < FLIGHT_RATIO && Math.abs(Math.cos(s.angle)) < 0.22) {
    const sparkAlpha = 1 - Math.abs(Math.cos(s.angle)) / 0.22;
    const sx = coinX + coinR * scale * 0.92;
    const sy = coinY;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle = `rgba(255, 245, 200, ${sparkAlpha * 0.85})`;
    ctx.lineWidth = 1.5 * unit;
    const arm = 16 * unit * sparkAlpha;
    ctx.beginPath();
    ctx.moveTo(-arm, 0);
    ctx.lineTo(arm, 0);
    ctx.moveTo(0, -arm);
    ctx.lineTo(0, arm);
    ctx.stroke();
    ctx.restore();
  }

  // Update DOM readouts
  phaseEl.textContent = s.phaseLabel;
  altEl.textContent = `${(heightNorm * 1.45).toFixed(2)} m`;
  faceEl.textContent = Math.cos(s.angle) >= 0 ? 'OBVERSE' : 'REVERSE';
}

canvas.addEventListener('click', () => {
  phaseOffset += CYCLE * 0.35;
});

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
