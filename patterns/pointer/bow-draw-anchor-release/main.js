/**
 * Bow Draw, Anchor, Release.
 *
 * Press and drag left to draw a traditional English yew longbow. Limb curvature bends
 * smoothly under load while preserving arc length, the ash arrow with barred goose-feather
 * fletching rides back to the anchor, and a brass sight pin drifts with respiratory sway
 * over the target rings. Releasing snaps the limbs back and looses the arrow along a true
 * parabolic trajectory into the woven straw butt, scoring the ring it punches.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DRAW_PX = 210; // horizontal drag distance in px for full 100% draw
const MAX_WEIGHT_LB = 54; // peak draw weight in pounds
const BREATH_SWAY_PX = 13; // amplitude of respiratory sight-pin drift while held
const GRAVITY = 420; // downward acceleration (px/s²) for arrow flight
const ARROW_SPEED_MAX = 1120; // launch velocity (px/s) at full draw
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const weightEl = document.querySelector('[data-weight]');
const drawEl = document.querySelector('[data-draw]');
const phaseEl = document.querySelector('[data-phase]');
const scoreEl = document.querySelector('[data-score]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Scene anchors computed on resize
const layout = {
  bowX: 390,
  bowY: 420,
  limbHalfH: 185,
  targetX: 1040,
  targetY: 410,
  targetR: 118,
  horizonY: 500,
};

// Interactive bow & flight state
const bow = {
  dragging: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  draw: 0, // 0..1 current draw fraction
  targetDraw: 0,
  aimPitch: 0, // vertical aim offset in radians
  targetPitch: 0,
  holdTime: 0,
  stringVib: 0, // damped oscillation after release
  swayX: 0,
  swayY: 0,
};

let flyingArrow = null;
const stuckArrows = [];
const dustPuffs = [];
let lastScoreText = '—';

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, rect.width);
  height = Math.max(260, rect.height);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  layout.bowX = Math.round(width * 0.43);
  layout.bowY = Math.round(height * 0.58);
  layout.limbHalfH = Math.round(Math.min(height * 0.24, 172));
  layout.targetX = Math.round(width * 0.83);
  layout.targetY = Math.round(height * 0.58);
  layout.targetR = Math.round(Math.min(height * 0.165, 118));
  layout.horizonY = Math.round(height * 0.69);

  render(0);
}

function getLimbGeometry(drawAmount) {
  const bx = layout.bowX;
  const by = layout.bowY;
  const h = layout.limbHalfH;

  // Braced rest curve + deep flex under draw (tips pull back and slightly inward)
  const braceBack = 28;
  const flexBack = braceBack + drawAmount * 74;
  const tipDrop = drawAmount * 22;

  const topTip = { x: bx - flexBack, y: by - (h - tipDrop) };
  const botTip = { x: bx - flexBack, y: by + (h - tipDrop) };

  // String nock anchor rides smoothly back with draw
  const restStringX = bx - braceBack;
  const pullBack = drawAmount * 158;
  const vibOffset = Math.sin(bow.stringVib * 42) * Math.exp(-bow.stringVib * 5) * 16;
  const nockX = restStringX - pullBack + (bow.dragging ? 0 : vibOffset);
  const nockY = by + Math.sin(bow.aimPitch) * (60 + pullBack * 0.35);

  return { bx, by, h, topTip, botTip, nockX, nockY };
}

function drawMeadowBackdrop() {
  // Soft morning sky + distant ridge + sunlit grass range
  const sky = ctx.createLinearGradient(0, 0, 0, layout.horizonY);
  sky.addColorStop(0, '#f3eee3');
  sky.addColorStop(1, '#e6e1d3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, layout.horizonY);

  // Subtle distant wooded hill line
  ctx.fillStyle = '#d4dac9';
  ctx.beginPath();
  ctx.moveTo(0, layout.horizonY);
  ctx.quadraticCurveTo(width * 0.25, layout.horizonY - 42, width * 0.54, layout.horizonY - 12);
  ctx.quadraticCurveTo(width * 0.8, layout.horizonY - 46, width, layout.horizonY - 18);
  ctx.lineTo(width, layout.horizonY);
  ctx.closePath();
  ctx.fill();

  // Range turf
  const turf = ctx.createLinearGradient(0, layout.horizonY, 0, height);
  turf.addColorStop(0, '#cfd6c2');
  turf.addColorStop(1, '#bcc6ad');
  ctx.fillStyle = turf;
  ctx.fillRect(0, layout.horizonY, width, height - layout.horizonY);

  // Subtle distance yardage markers along the ground
  ctx.strokeStyle = 'rgba(54, 68, 52, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, layout.horizonY);
  ctx.lineTo(width, layout.horizonY);
  ctx.stroke();

  ctx.fillStyle = 'rgba(58, 70, 55, 0.42)';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ['20 YD', '40 YD', '60 YD'].forEach((label, idx) => {
    const mx = width * (0.46 + idx * 0.14);
    ctx.fillRect(mx - 0.5, layout.horizonY - 6, 1, 12);
    ctx.fillText(label, mx, layout.horizonY + 18);
  });
}

function drawTargetButt() {
  const tx = layout.targetX;
  const ty = layout.targetY;
  const r = layout.targetR;

  // Ground shadow under tripod stand
  ctx.save();
  ctx.fillStyle = 'rgba(38, 46, 35, 0.22)';
  ctx.beginPath();
  ctx.ellipse(tx + 4, ty + r + 52, r * 0.92, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden tripod stand legs
  ctx.strokeStyle = '#6f5136';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx - 16, ty - r * 0.5);
  ctx.lineTo(tx - r * 0.62, ty + r + 50);
  ctx.moveTo(tx + 14, ty - r * 0.5);
  ctx.lineTo(tx + r * 0.56, ty + r + 48);
  ctx.moveTo(tx + 24, ty - r * 0.2);
  ctx.lineTo(tx + r * 0.85, ty + r + 34);
  ctx.stroke();

  // Coiled straw butt cylinder side thickness (slight 3/4 turn facing the archer)
  const scaleX = 0.78;
  ctx.fillStyle = '#c8aa6e';
  ctx.beginPath();
  ctx.ellipse(tx + 18, ty, r * scaleX + 10, r + 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Straw weave texture rim
  ctx.fillStyle = '#b49254';
  ctx.beginPath();
  ctx.ellipse(tx + 6, ty, r * scaleX + 10, r + 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Concentric FITA scoring face
  const rings = [
    { frac: 1.0, fill: '#f4f0e4', stroke: '#c7beaa' },
    { frac: 0.8, fill: '#222629', stroke: '#3a3f44' },
    { frac: 0.6, fill: '#2c78b8', stroke: '#1f5a8c' },
    { frac: 0.4, fill: '#cc3b2b', stroke: '#9e2a1e' },
    { frac: 0.2, fill: '#f2be35', stroke: '#c99418' },
  ];

  rings.forEach((ring) => {
    ctx.fillStyle = ring.fill;
    ctx.strokeStyle = ring.stroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(tx, ty, r * ring.frac * scaleX, r * ring.frac, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Inner X-ring hairline
  ctx.strokeStyle = 'rgba(130, 88, 12, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(tx, ty, r * 0.09 * scaleX, r * 0.09, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawArrow(tailX, tailY, angle, length, vib = 0) {
  ctx.save();
  ctx.translate(tailX, tailY);
  ctx.rotate(angle + vib);

  // Ash wood shaft
  const shaftGrad = ctx.createLinearGradient(0, -2, 0, 2);
  shaftGrad.addColorStop(0, '#e3cca4');
  shaftGrad.addColorStop(0.5, '#c6a26d');
  shaftGrad.addColorStop(1, '#8c693c');
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(0, -2.2, length - 14, 4.4);

  // Dark horn nock at tail
  ctx.fillStyle = '#2d2118';
  ctx.fillRect(-4, -2.6, 8, 5.2);

  // Barred goose-feather fletching (upper and lower vanes with natural barb lines)
  const fletchStart = 12;
  const fletchLen = 46;
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.moveTo(fletchStart, dir * 2.2);
    ctx.quadraticCurveTo(fletchStart + 14, dir * 13, fletchStart + fletchLen - 8, dir * 12);
    ctx.lineTo(fletchStart + fletchLen, dir * 2.2);
    ctx.closePath();

    const fg = ctx.createLinearGradient(fletchStart, 0, fletchStart + fletchLen, 0);
    fg.addColorStop(0, '#f7f2e6');
    fg.addColorStop(0.45, '#e8dcc4');
    fg.addColorStop(0.7, '#9e4727');
    fg.addColorStop(1, '#f3ebda');
    ctx.fillStyle = fg;
    ctx.fill();

    ctx.strokeStyle = 'rgba(72, 46, 26, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Fine feather barbs
    ctx.beginPath();
    for (let x = fletchStart + 6; x < fletchStart + fletchLen - 4; x += 5) {
      ctx.moveTo(x, dir * 2.5);
      ctx.lineTo(x - 3, dir * 10.5);
    }
    ctx.stroke();
  });

  // Silk whipping thread around fletching base
  ctx.fillStyle = '#9e4524';
  ctx.fillRect(fletchStart - 2, -2.6, 4, 5.2);
  ctx.fillRect(fletchStart + fletchLen - 1, -2.6, 4, 5.2);

  // Forged steel bodkin arrowhead
  ctx.fillStyle = '#3c434a';
  ctx.beginPath();
  ctx.moveTo(length - 16, -4);
  ctx.lineTo(length + 4, 0);
  ctx.lineTo(length - 16, 4);
  ctx.lineTo(length - 12, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#949fa8';
  ctx.beginPath();
  ctx.moveTo(length - 15, -3.2);
  ctx.lineTo(length + 3, 0);
  ctx.lineTo(length - 12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLongbow(geom) {
  const { bx, by, h, topTip, botTip, nockX, nockY } = geom;

  // Bowstring (linen cord)
  ctx.save();
  ctx.strokeStyle = '#3d342a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(topTip.x, topTip.y);
  ctx.lineTo(nockX, nockY);
  ctx.lineTo(botTip.x, botTip.y);
  ctx.stroke();

  // Center serving wrap on string
  ctx.strokeStyle = '#9e4524';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(nockX, nockY - 12);
  ctx.lineTo(nockX, nockY + 12);
  ctx.stroke();

  // Yew wood limbs: cream sapwood back (outer) + warm amber-russet heartwood belly (inner)
  const drawLimb = (tip, sign) => {
    const c1x = bx + 20;
    const c1y = by + sign * h * 0.42;
    const c2x = tip.x + 26 + bow.draw * 18;
    const c2y = tip.y - sign * 24;

    // Heartwood belly (rich yew amber-brown)
    ctx.strokeStyle = '#8b4a20';
    ctx.lineWidth = 11.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tip.x, tip.y);
    ctx.stroke();

    // Sapwood outer back highlight (pale creamy yew)
    ctx.strokeStyle = '#e4c99b';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(bx + 3.2, by);
    ctx.bezierCurveTo(c1x + 3.5, c1y, c2x + 3.2, c2y, tip.x + 1.5, tip.y);
    ctx.stroke();

    // Dark horn tip nock
    ctx.fillStyle = '#261d17';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 4.8, 0, Math.PI * 2);
    ctx.fill();
  };

  drawLimb(topTip, -1);
  drawLimb(botTip, 1);

  // Stitched dark leather grip at riser
  ctx.fillStyle = '#3b2518';
  ctx.strokeStyle = '#23150d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(bx - 7, by - 26, 15, 52, 5);
  ctx.fill();
  ctx.stroke();

  // Leather wrap seams
  ctx.strokeStyle = 'rgba(220, 185, 140, 0.28)';
  ctx.lineWidth = 1;
  for (let sy = by - 18; sy <= by + 18; sy += 9) {
    ctx.beginPath();
    ctx.moveTo(bx - 6, sy);
    ctx.lineTo(bx + 7, sy + 3);
    ctx.stroke();
  }

  // Tension arc indicator around grip when drawing
  if (bow.draw > 0.04) {
    ctx.strokeStyle = bow.draw > 0.82 ? '#c74222' : '#b87a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, by, 42, -Math.PI * 0.5, -Math.PI * 0.5 + bow.draw * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function getAimPoint(geom) {
  // Aim point on the target plane with respiratory breath sway while holding draw
  const dx = layout.targetX - geom.bx;
  const baseTargetY = layout.targetY + Math.tan(-bow.aimPitch) * dx * 0.42;
  return {
    x: layout.targetX + bow.swayX,
    y: baseTargetY + bow.swayY,
  };
}

function drawSightPinAndArc(geom) {
  if (bow.draw < 0.08) return;

  const aim = getAimPoint(geom);
  const alpha = Math.min(1, (bow.draw - 0.08) / 0.35);

  // Subtle dashed ballistic sight arc from arrow tip toward target
  ctx.save();
  ctx.strokeStyle = `rgba(166, 68, 36, ${0.26 * alpha})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  const midX = (geom.bx + aim.x) * 0.5;
  const arcLift = 38 + (1 - bow.draw) * 44;
  ctx.moveTo(geom.bx + 44, geom.by);
  ctx.quadraticCurveTo(midX, Math.min(geom.by, aim.y) - arcLift, aim.x, aim.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Brass sight-pin ring drifting with breath sway over the scoring rings
  const ringR = 16 + (1 - bow.draw) * 14;
  ctx.strokeStyle = `rgba(28, 34, 29, ${0.75 * alpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Fine crosshairs + glowing brass bead pin at center
  ctx.strokeStyle = `rgba(28, 34, 29, ${0.42 * alpha})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(aim.x - ringR - 6, aim.y);
  ctx.lineTo(aim.x - 5, aim.y);
  ctx.moveTo(aim.x + 5, aim.y);
  ctx.lineTo(aim.x + ringR + 6, aim.y);
  ctx.moveTo(aim.x, aim.y - ringR - 6);
  ctx.lineTo(aim.x, aim.y - 5);
  ctx.moveTo(aim.x, aim.y + 5);
  ctx.lineTo(aim.x, aim.y + ringR + 6);
  ctx.stroke();

  ctx.fillStyle = bow.draw > 0.8 ? '#e64924' : '#d49a38';
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDustPuffs() {
  for (let i = 0; i < dustPuffs.length; i++) {
    const p = dustPuffs[i];
    const t = p.age / p.life;
    ctx.fillStyle = `rgba(218, 194, 146, ${(1 - t) * 0.65})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 + t * 1.4), 0, Math.PI * 2);
    ctx.fill();
  }
}

function scoreHit(hitY) {
  const dy = Math.abs(hitY - layout.targetY);
  const norm = dy / layout.targetR;
  if (norm <= 0.1) return '10 · X-RING';
  if (norm <= 0.21) return '10 · GOLD';
  if (norm <= 0.41) return '8 · RED';
  if (norm <= 0.61) return '6 · BLUE';
  if (norm <= 0.81) return '4 · BLACK';
  if (norm <= 1.04) return '2 · WHITE';
  return 'MISS · TURF';
}

function launchArrow() {
  if (bow.draw < 0.16) return;
  const geom = getLimbGeometry(bow.draw);
  const aim = getAimPoint(geom);
  const arrowLen = 225;

  // Solve ballistic velocity to land on the swayed aim point
  const dx = Math.max(120, aim.x - geom.nockX);
  const dy = aim.y - geom.nockY;
  const speed = 560 + bow.draw * (ARROW_SPEED_MAX - 560);
  const flightTime = dx / speed;
  const vx = dx / flightTime;
  const vy = (dy - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

  flyingArrow = {
    x: geom.nockX,
    y: geom.nockY,
    vx,
    vy,
    len: arrowLen,
    targetX: aim.x,
  };
  bow.stringVib = 0.001;
}

function updateTelemetry() {
  const pct = Math.round(bow.draw * 100);
  const lbs = Math.round(bow.draw * MAX_WEIGHT_LB);
  weightEl.textContent = `${lbs} lb`;
  drawEl.textContent = `${pct}%`;

  if (flyingArrow) {
    phaseEl.textContent = 'IN FLIGHT';
  } else if (bow.draw > 0.82) {
    phaseEl.textContent = 'FULL ANCHOR';
  } else if (bow.draw > 0.08) {
    phaseEl.textContent = 'DRAWING';
  } else {
    phaseEl.textContent = 'AT REST';
  }
  scoreEl.textContent = lastScoreText;
}

function render(nowSec) {
  ctx.clearRect(0, 0, width, height);
  drawMeadowBackdrop();
  drawTargetButt();

  // Already-planted arrows in the straw butt
  for (let i = 0; i < stuckArrows.length; i++) {
    const a = stuckArrows[i];
    const vib = Math.sin(a.age * 38) * Math.exp(-a.age * 4.5) * 0.08;
    drawArrow(a.tailX, a.tailY, a.angle, a.len, vib);
  }

  drawDustPuffs();

  const geom = getLimbGeometry(bow.draw);
  drawLongbow(geom);

  // Nocked arrow riding the anchor whenever no arrow is mid-flight
  if (!flyingArrow) {
    const arrowLen = 225;
    const angle = Math.atan2(geom.by - geom.nockY, geom.bx + 24 - geom.nockX);
    drawArrow(geom.nockX, geom.nockY, angle, arrowLen, 0);
  }

  // Sight pin & breath-sway reticle while drawing
  drawSightPinAndArc(geom);

  // Flying arrow in ballistic arc
  if (flyingArrow) {
    const ang = Math.atan2(flyingArrow.vy, flyingArrow.vx);
    drawArrow(
      flyingArrow.x - Math.cos(ang) * flyingArrow.len,
      flyingArrow.y - Math.sin(ang) * flyingArrow.len,
      ang,
      flyingArrow.len,
      0
    );
  }

  updateTelemetry();
}

let lastMs = performance.now();

function tick(nowMs) {
  const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const nowSec = nowMs / 1000;

  // Smooth draw & aim
  const ease = reducedMotion ? 1 : 1 - Math.exp(-16 * dt);
  bow.draw += (bow.targetDraw - bow.draw) * ease;
  bow.aimPitch += (bow.targetPitch - bow.aimPitch) * ease;

  if (bow.dragging && bow.draw > 0.1) {
    bow.holdTime += dt;
    // Realistic respiratory figure-8 breath sway (increases slightly under heavy hold)
    const fatigue = 1 + Math.min(0.6, bow.holdTime * 0.12);
    const amp = reducedMotion ? 0 : BREATH_SWAY_PX * (0.45 + bow.draw * 0.65) * fatigue;
    bow.swayX = Math.sin(nowSec * 2.15) * amp * 0.85;
    bow.swayY = Math.sin(nowSec * 1.45 + 0.7) * amp;
  } else {
    bow.holdTime = 0;
    bow.swayX *= Math.exp(-10 * dt);
    bow.swayY *= Math.exp(-10 * dt);
  }

  if (bow.stringVib > 0) {
    bow.stringVib += dt;
    if (bow.stringVib > 1.2) bow.stringVib = 0;
  }

  // Advance flying arrow
  if (flyingArrow) {
    flyingArrow.x += flyingArrow.vx * dt;
    flyingArrow.y += flyingArrow.vy * dt;
    flyingArrow.vy += GRAVITY * dt;

    if (flyingArrow.x >= flyingArrow.targetX) {
      const ang = Math.atan2(flyingArrow.vy, flyingArrow.vx);
      const hitX = flyingArrow.targetX;
      const hitY = flyingArrow.y;
      lastScoreText = scoreHit(hitY);

      stuckArrows.push({
        tailX: hitX - Math.cos(ang) * (flyingArrow.len - 22),
        tailY: hitY - Math.sin(ang) * (flyingArrow.len - 22),
        angle: ang,
        len: flyingArrow.len,
        age: 0,
      });
      if (stuckArrows.length > 5) stuckArrows.shift();

      // Straw dust burst on impact
      for (let i = 0; i < 8; i++) {
        dustPuffs.push({
          x: hitX + (Math.random() - 0.5) * 12,
          y: hitY + (Math.random() - 0.5) * 12,
          vx: -25 - Math.random() * 45,
          vy: (Math.random() - 0.5) * 40 - 10,
          r: 3 + Math.random() * 4,
          age: 0,
          life: 0.55 + Math.random() * 0.25,
        });
      }
      flyingArrow = null;
    }
  }

  for (let i = 0; i < stuckArrows.length; i++) {
    stuckArrows[i].age += dt;
  }

  for (let i = dustPuffs.length - 1; i >= 0; i--) {
    const p = dustPuffs[i];
    p.age += dt;
    if (p.age >= p.life) {
      dustPuffs.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  render(nowSec);
  requestAnimationFrame(tick);
}

stage.addEventListener('pointerdown', (event) => {
  bow.dragging = true;
  bow.pointerId = event.pointerId;
  bow.startX = event.clientX;
  bow.startY = event.clientY;
  bow.targetDraw = 0.06;
  try {
    stage.setPointerCapture(event.pointerId);
  } catch {
    // ignore synthetic pointer events without active pointerId
  }
});

stage.addEventListener('pointermove', (event) => {
  if (!bow.dragging) return;
  const dx = bow.startX - event.clientX; // drag left increases draw
  const dy = event.clientY - bow.startY;
  bow.targetDraw = Math.max(0, Math.min(1, dx / MAX_DRAW_PX));
  bow.targetPitch = Math.max(-0.28, Math.min(0.28, dy / 340));
});

function releaseBow() {
  if (!bow.dragging) return;
  bow.dragging = false;
  launchArrow();
  bow.targetDraw = 0;
  bow.targetPitch = 0;
}

stage.addEventListener('pointerup', releaseBow);
stage.addEventListener('pointercancel', releaseBow);
window.addEventListener('resize', resize);

resize();
requestAnimationFrame(tick);
