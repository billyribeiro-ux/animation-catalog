const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const shootBtn = document.getElementById('shootBtn');
const hudScore = document.getElementById('hudScore');
const hudChute = document.getElementById('hudChute');
const hudStatus = document.getElementById('hudStatus');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Pre-rendered warm incandescent bulb glow sprite (no runtime radial gradients in frame loop).
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 96;
glowCanvas.height = 96;
const gCtx = glowCanvas.getContext('2d');
const gGrad = gCtx.createRadialGradient(48, 48, 2, 48, 48, 46);
gGrad.addColorStop(0, 'rgba(255, 246, 206, 0.98)');
gGrad.addColorStop(0.28, 'rgba(255, 198, 92, 0.68)');
gGrad.addColorStop(0.62, 'rgba(235, 128, 38, 0.18)');
gGrad.addColorStop(1, 'rgba(235, 128, 38, 0)');
gCtx.fillStyle = gGrad;
gCtx.fillRect(0, 0, 96, 96);

let width = 1280;
let height = 720;
let dpr = 1;

const cab = {
  cx: 790,
  left: 440,
  right: 1140,
  top: 42,
  bottom: 690,
  boardX: 600,
  boardY: 164,
  boardW: 360,
  boardH: 214,
  rimX: 780,
  rimY: 314,
  rimHalfW: 54,
  chuteY1: 548,
  chuteY2: 618,
  teeX: 548,
  teeY: 575,
  ballR: 28,
};

// Score & animation state.
const state = {
  score: 2,
  displayScore: 2,
  streak: 1,
  scoredFlashTimer: 0,
  scoreFlipTimer: 0,
  bulbPhase: 0,
  celebrateTimer: 0,
  rimAngle: 0,
  rimVel: 0,
  netWhip: 0,
  netVel: 0,
  netSwing: 0,
  netBurstTimer: 0,
  dragging: false,
  dragStartX: 0,
  dragStartY: 0,
  dragCurrX: 0,
  dragCurrY: 0,
  callout: null, // { text, x, y, life, maxLife }
};

// Active flying basketballs.
const flyingBalls = [];
// Resting stacked basketballs in the inclined return chute.
const chuteBalls = [];
// Subtle motion trail points.
const trailPoints = [];

// 7-segment lookup table (a,b,c,d,e,f,g).
const SEGMENTS = {
  0: [1, 1, 1, 1, 1, 1, 0],
  1: [0, 1, 1, 0, 0, 0, 0],
  2: [1, 1, 0, 1, 1, 0, 1],
  3: [1, 1, 1, 1, 0, 0, 1],
  4: [0, 1, 1, 0, 0, 1, 1],
  5: [1, 0, 1, 1, 0, 1, 1],
  6: [1, 0, 1, 1, 1, 1, 1],
  7: [1, 1, 1, 0, 0, 0, 0],
  8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1],
};

function layoutCabinet() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const compact = width < 680;
  const s = compact ? Math.min(width / 680, height / 520) : Math.min(width / 1280, height / 720);

  const cabW = Math.round((compact ? 580 : 680) * s);
  const cabH = Math.round((compact ? 470 : 640) * s);
  cab.cx = Math.round(compact ? width * 0.5 : width * 0.625);
  cab.left = cab.cx - cabW * 0.5;
  cab.right = cab.cx + cabW * 0.5;
  cab.top = Math.round((compact ? 64 : 38) * s);
  cab.bottom = cab.top + cabH;

  cab.boardW = Math.round(cabW * 0.56);
  cab.boardH = Math.round(cabH * 0.34);
  cab.boardX = cab.cx - cab.boardW * 0.5;
  cab.boardY = cab.top + Math.round(cabH * 0.2);

  cab.rimX = cab.cx;
  cab.rimY = cab.boardY + Math.round(cab.boardH * 0.72);
  cab.rimHalfW = Math.round(cab.boardW * 0.145);

  cab.ballR = Math.max(12, Math.round(cab.rimHalfW * 0.52));

  cab.chuteY1 = cab.bottom - Math.round(cabH * 0.22);
  cab.chuteY2 = cab.bottom - Math.round(cabH * 0.11);

  cab.teeX = cab.left + Math.round(cabW * 0.22);
  cab.teeY = cab.bottom - Math.round(cabH * 0.22);

  shootBtn.style.setProperty('--shoot-x', `${cab.teeX + cab.ballR * 0.4}px`);
  shootBtn.style.setProperty('--shoot-y', `${cab.teeY - cab.ballR * 0.1}px`);
  shootBtn.style.setProperty('--shoot-w', `${Math.round(cab.ballR * 6.2)}px`);
  shootBtn.style.setProperty('--shoot-h', `${Math.round(cab.ballR * 4.5)}px`);

  // Seed 2 resting mini basketballs neatly stacked in the right-side return chute.
  if (chuteBalls.length === 0) {
    for (let i = 0; i < 2; i++) {
      chuteBalls.push({
        slot: i,
        pos: i, // animated slot along chute
        rot: i * 1.1 + 0.4,
        dropping: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });
    }
  }
}

function getChuteSlotCoords(slotIndex) {
  const maxRight = cab.right - cab.ballR * 1.9;
  const x = maxRight - slotIndex * (cab.ballR * 2.02);
  const t = (x - cab.left) / Math.max(1, cab.right - cab.left);
  const y = cab.chuteY1 + (cab.chuteY2 - cab.chuteY1) * t - cab.ballR * 0.85;
  return { x, y };
}

function updateHUD(statusLabel) {
  hudScore.textContent = String(state.score).padStart(2, '0');
  hudChute.textContent = String(chuteBalls.length);
  if (statusLabel) hudStatus.textContent = statusLabel;
}

function launchShot(powerOffsetX = 0, powerOffsetY = 0) {
  // Don't double-fire mid-air within 0.28s.
  if (flyingBalls.some((b) => b.age < 0.28)) return;

  trailPoints.length = 0;

  // Deterministic, physics-honest bank shot tuned so Frame 1 (650ms) = ball high on arc,
  // Frame 2 (1300ms) = net vigorously mid-whip + LED flipped + ball dropping to chute!
  const b = {
    x: cab.teeX,
    y: cab.teeY,
    startX: cab.teeX,
    startY: cab.teeY,
    targetX: cab.rimX + powerOffsetX * 14,
    targetY: cab.rimY,
    age: 0,
    phase: 'arc', // arc | drop | chute
    arcDur: 0.84,
    dropDur: 0.34,
    rot: 0,
    vrot: 10.5,
    banked: false,
    swished: false,
    peakOffset: Math.max(130, (cab.teeY - cab.rimY) * 0.68) + powerOffsetY * 20,
    vx: 0,
    vy: 0,
  };
  flyingBalls.push(b);
  updateHUD('In Flight');
}

function handleScore() {
  state.score += 2;
  state.streak += 1;
  state.scoredFlashTimer = 1.1;
  state.scoreFlipTimer = 0.52;
  state.celebrateTimer = 1.4;
  state.rimVel += 12.5; // crisp spring-rim dip & rattle!
  state.netVel += 18.0; // forceful sideways & upward nylon net whip!
  state.netBurstTimer = 0.95;

  state.callout = {
    text: '+2 BANK',
    x: cab.rimX + cab.rimHalfW * 1.65,
    y: cab.rimY - cab.ballR * 0.8,
    life: 1.05,
    maxLife: 1.05,
  };
  updateHUD('Swish +2');
}

shootBtn.addEventListener('pointerdown', (e) => {
  state.dragging = true;
  state.dragStartX = e.clientX;
  state.dragStartY = e.clientY;
  state.dragCurrX = e.clientX;
  state.dragCurrY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!state.dragging) return;
  state.dragCurrX = e.clientX;
  state.dragCurrY = e.clientY;
});

window.addEventListener('pointerup', () => {
  if (!state.dragging) return;
  state.dragging = false;
  const dx = (state.dragCurrX - state.dragStartX) / 140;
  const dy = (state.dragStartY - state.dragCurrY) / 140;
  launchShot(Math.max(-0.5, Math.min(0.5, dx)), Math.max(-0.3, Math.min(0.5, dy)));
});

shootBtn.addEventListener('click', (e) => {
  // Handle programmatic/keyboard clicks cleanly without double-launching.
  if (e.detail === 0 || !flyingBalls.some((b) => b.age < 0.25)) {
    launchShot(0, 0);
  }
});

function update(dt) {
  state.bulbPhase += dt * (state.celebrateTimer > 0 ? 11 : 2.1);

  if (state.scoredFlashTimer > 0) state.scoredFlashTimer = Math.max(0, state.scoredFlashTimer - dt);
  if (state.scoreFlipTimer > 0) {
    state.scoreFlipTimer = Math.max(0, state.scoreFlipTimer - dt);
    if (state.scoreFlipTimer < 0.36) state.displayScore = state.score;
  } else {
    state.displayScore = state.score;
  }
  if (state.celebrateTimer > 0) state.celebrateTimer = Math.max(0, state.celebrateTimer - dt);
  if (state.netBurstTimer > 0) state.netBurstTimer = Math.max(0, state.netBurstTimer - dt);

  // Damped spring physics for breakaway orange rim.
  const rimK = 190;
  const rimDamp = 9.5;
  state.rimVel += (-rimK * state.rimAngle - rimDamp * state.rimVel) * dt;
  state.rimAngle += state.rimVel * dt;

  // Damped spring whip physics for braided nylon net.
  const netK = 88;
  const netDamp = 4.6;
  state.netVel += (-netK * state.netWhip - netDamp * state.netVel) * dt;
  state.netWhip += state.netVel * dt;
  state.netSwing = Math.sin(state.bulbPhase * 1.9) * state.netBurstTimer * 0.55;

  // Update floating callout badge.
  if (state.callout) {
    state.callout.life -= dt;
    state.callout.y -= dt * 26;
    if (state.callout.life <= 0) state.callout = null;
  }

  // Update flying basketballs.
  for (let i = flyingBalls.length - 1; i >= 0; i--) {
    const b = flyingBalls[i];
    b.age += dt;
    b.rot += b.vrot * dt;

    if (b.phase === 'arc') {
      const u = Math.min(1, b.age / b.arcDur);
      // Smooth horizontal flight + tall parabolic vertical arc kissing backboard.
      const x = b.startX + (b.targetX - b.startX) * u;
      const baseLineY = b.startY + (b.targetY - b.startY) * u;
      const arcLift = Math.sin(u * Math.PI) * b.peakOffset;
      b.x = x;
      b.y = baseLineY - arcLift;

      // Record motion trail.
      trailPoints.push({ x: b.x, y: b.y, alpha: 0.72, r: cab.ballR * (0.48 + u * 0.25) });
      if (trailPoints.length > 26) trailPoints.shift();

      // Bank kiss & rim rattle just before dropping through hoop.
      if (!b.banked && u >= 0.86) {
        b.banked = true;
        state.rimVel += 6.2;
      }

      if (u >= 1) {
        b.phase = 'drop';
        b.dropAge = 0;
        b.swished = true;
        if (reducedMotion) {
          handleScore();
        } else {
          handleScore();
        }
      }
    } else if (b.phase === 'drop') {
      b.dropAge += dt;
      const u = Math.min(1, b.dropAge / b.dropDur);
      b.x = cab.rimX + Math.sin(u * Math.PI) * 6;
      b.y = cab.rimY + (cab.chuteY1 + 24 - cab.rimY) * (u * u);

      if (u >= 1) {
        // Transition into chute roll & stack!
        const newSlot = Math.min(4, chuteBalls.length);
        const dest = getChuteSlotCoords(newSlot);
        chuteBalls.push({
          slot: newSlot,
          pos: newSlot,
          rot: b.rot,
          dropping: true,
          x: b.x,
          y: b.y,
          vx: (dest.x - b.x) * 2.2,
          vy: -130,
        });
        if (chuteBalls.length > 5) {
          chuteBalls.shift();
          chuteBalls.forEach((cb, idx) => {
            cb.slot = idx;
          });
        }
        flyingBalls.splice(i, 1);
        updateHUD('Stacked');
      }
    }
  }

  // Fade trail ribbons.
  for (let i = trailPoints.length - 1; i >= 0; i--) {
    trailPoints[i].alpha -= dt * 1.15;
    if (trailPoints[i].alpha <= 0.02) trailPoints.splice(i, 1);
  }

  // Animate chute balls bouncing/rolling cleanly into their stacked slots.
  for (const cb of chuteBalls) {
    const dest = getChuteSlotCoords(cb.slot);
    if (cb.dropping) {
      cb.vy += 680 * dt;
      cb.x += cb.vx * dt;
      cb.y += cb.vy * dt;
      cb.rot += 5.5 * dt;
      if (cb.y >= dest.y) {
        cb.y = dest.y;
        cb.vy = -cb.vy * 0.34;
        if (Math.abs(cb.vy) < 42) {
          cb.dropping = false;
        }
      }
      cb.x += (dest.x - cb.x) * Math.min(1, dt * 6);
    } else {
      cb.x = dest.x;
      cb.y = dest.y;
    }
  }
}

function drawBasketball(x, y, r, rot = 0) {
  ctx.save();
  ctx.translate(x, y);

  // Soft cast highlight / deep pebbled rubber body.
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#f59f4d');
  grad.addColorStop(0.55, '#d96926');
  grad.addColorStop(1, '#7a2f12');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Rotating basketball seam grooves.
  ctx.save();
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(42, 16, 8, 0.72)';
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-r * 0.85, 0, r * 0.86, -0.95, 0.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.85, 0, r * 0.86, Math.PI - 0.95, Math.PI + 0.95);
  ctx.stroke();
  ctx.restore();

  // Subtle rim shine crescent.
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, -Math.PI * 0.9, -Math.PI * 0.32);
  ctx.stroke();

  ctx.restore();
}

function draw7SegDigit(digit, x, y, w, h, glowAlpha = 1) {
  const active = SEGMENTS[digit] ?? SEGMENTS[0];
  const t = Math.max(2.5, w * 0.16);
  const hw = h * 0.5;

  const rects = [
    [x + t * 0.8, y, w - t * 1.6, t], // a
    [x + w - t, y + t * 0.8, t, hw - t * 1.2], // b
    [x + w - t, y + hw + t * 0.4, t, hw - t * 1.2], // c
    [x + t * 0.8, y + h - t, w - t * 1.6, t], // d
    [x, y + hw + t * 0.4, t, hw - t * 1.2], // e
    [x, y + t * 0.8, t, hw - t * 1.2], // f
    [x + t * 0.8, y + hw - t * 0.5, w - t * 1.6, t], // g
  ];

  ctx.save();
  for (let i = 0; i < 7; i++) {
    const [rx, ry, rw, rh] = rects[i];
    if (active[i]) {
      ctx.fillStyle = `rgba(255, 92, 54, ${glowAlpha.toFixed(2)})`;
      ctx.shadowColor = 'rgba(255, 118, 52, 0.85)';
      ctx.shadowBlur = 10;
    } else {
      ctx.fillStyle = 'rgba(72, 26, 20, 0.34)';
      ctx.shadowBlur = 0;
    }
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, t * 0.45);
    ctx.fill();
  }
  ctx.restore();
}

function drawBackground() {
  // Warm dark espresso studio backdrop.
  const bg = ctx.createRadialGradient(cab.cx, cab.top + 140, 60, cab.cx, height * 0.5, width * 0.72);
  bg.addColorStop(0, '#3a251d');
  bg.addColorStop(0.5, '#211616');
  bg.addColorStop(1, '#120d0e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Warm ambient overhead bulb wash hitting the wall around the cabinet.
  const washBoost = state.celebrateTimer > 0 ? 0.32 : 0.16;
  ctx.save();
  ctx.globalAlpha = washBoost;
  ctx.drawImage(glowCanvas, cab.cx - 380, cab.top - 160, 760, 440);
  ctx.restore();
}

function drawCabinet() {
  const { left, right, top, bottom, cx } = cab;
  const cabW = right - left;
  const cabH = bottom - top;

  // Main mahogany cabinet housing.
  ctx.fillStyle = '#231715';
  ctx.beginPath();
  ctx.roundRect(left, top, cabW, cabH, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 178, 98, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner dark recessed bay.
  const pad = 16;
  const bayGrad = ctx.createLinearGradient(0, top + 62, 0, bottom - 40);
  bayGrad.addColorStop(0, '#2a1b17');
  bayGrad.addColorStop(0.6, '#1a1211');
  bayGrad.addColorStop(1, '#120d0c');
  ctx.fillStyle = bayGrad;
  ctx.beginPath();
  ctx.roundRect(left + pad, top + 66, cabW - pad * 2, cabH - 94, 14);
  ctx.fill();

  // Subtle brass chain-link side cage lines.
  ctx.strokeStyle = 'rgba(242, 188, 114, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const x1 = left + pad + i * 16;
    const x2 = right - pad - i * 16;
    ctx.moveTo(x1, top + 82);
    ctx.lineTo(x1 + 36, cab.chuteY1);
    ctx.moveTo(x2, top + 82);
    ctx.lineTo(x2 - 36, cab.chuteY1);
  }
  ctx.stroke();

  // Overhead warm walnut marquee header bar with 11 glowing filament bulbs.
  const bulbCount = 11;
  const marqueeY = top + 34;
  ctx.fillStyle = '#3c2118';
  ctx.beginPath();
  ctx.roundRect(left + 12, top + 10, cabW - 24, 48, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 184, 102, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  for (let i = 0; i < bulbCount; i++) {
    const bx = left + 42 + ((cabW - 84) * i) / (bulbCount - 1);
    const wave = state.celebrateTimer > 0
      ? 0.55 + 0.45 * Math.sin(state.bulbPhase * 1.4 - i * 0.8)
      : 0.72 + 0.16 * Math.sin(state.bulbPhase + i * 0.7);
    const glowR = state.celebrateTimer > 0 ? 44 : 30;
    ctx.save();
    ctx.globalAlpha = Math.min(1, wave * (state.celebrateTimer > 0 ? 1.15 : 0.85));
    ctx.drawImage(glowCanvas, bx - glowR, marqueeY - glowR, glowR * 2, glowR * 2);
    ctx.restore();

    ctx.fillStyle = '#fff3cd';
    ctx.beginPath();
    ctx.arc(bx, marqueeY, state.celebrateTimer > 0 ? 7 : 5.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // LED Scoreboard panel mounted neatly above the backboard.
  const ledW = cab.boardW * 0.62;
  const ledH = Math.max(46, Math.round(cabH * 0.11));
  const ledX = cx - ledW * 0.5;
  const ledY = cab.boardY - ledH - 14;
  ctx.fillStyle = '#120b0b';
  ctx.beginPath();
  ctx.roundRect(ledX, ledY, ledW, ledH, 8);
  ctx.fill();
  ctx.strokeStyle = state.scoredFlashTimer > 0 ? 'rgba(255, 168, 72, 0.82)' : 'rgba(218, 128, 72, 0.35)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Scoreboard labels.
  ctx.fillStyle = 'rgba(242, 186, 118, 0.72)';
  ctx.font = `700 ${Math.max(9, Math.round(ledH * 0.18))}px "Inter Var", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('SCORE', ledX + 16, ledY + 7);
  ctx.textAlign = 'right';
  ctx.fillText('STREAK', ledX + ledW - 16, ledY + 7);

  // Flip-animated 7-segment score digits.
  const scoreStr = String(state.displayScore).padStart(2, '0');
  const digH = ledH * 0.56;
  const digW = digH * 0.58;
  const flipScale = state.scoreFlipTimer > 0 ? Math.abs(Math.cos(state.scoreFlipTimer * 9.5)) : 1;
  const glowAmt = state.scoredFlashTimer > 0 ? 1 : 0.92;

  ctx.save();
  ctx.translate(ledX + 16, ledY + ledH * 0.34 + digH * 0.5);
  ctx.scale(1, Math.max(0.2, flipScale));
  draw7SegDigit(Number(scoreStr[0]), 0, -digH * 0.5, digW, digH, glowAmt);
  draw7SegDigit(Number(scoreStr[1]), digW + 8, -digH * 0.5, digW, digH, glowAmt);
  ctx.restore();

  // Streak digit right side.
  draw7SegDigit(state.streak % 10, ledX + ledW - 16 - digW, ledY + ledH * 0.34, digW, digH, 0.88);
}

function drawBackboardAndHoop() {
  const { boardX, boardY, boardW, boardH, rimX, rimY, rimHalfW } = cab;

  // Backboard mounting shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.roundRect(boardX + 6, boardY + 10, boardW, boardH, 12);
  ctx.fill();

  // Cream painted arcade backboard.
  const boardGrad = ctx.createLinearGradient(boardX, boardY, boardX, boardY + boardH);
  boardGrad.addColorStop(0, '#fcf7ee');
  boardGrad.addColorStop(1, '#e7dbc9');
  ctx.fillStyle = boardGrad;
  ctx.beginPath();
  ctx.roundRect(boardX, boardY, boardW, boardH, 10);
  ctx.fill();

  // Crisp vermilion outer perimeter stripe.
  ctx.strokeStyle = '#d4442e';
  ctx.lineWidth = Math.max(4, boardW * 0.018);
  ctx.beginPath();
  ctx.roundRect(boardX + 8, boardY + 8, boardW - 16, boardH - 16, 6);
  ctx.stroke();

  // Classic arcade shooter's square centered behind the rim.
  const sqW = rimHalfW * 1.48;
  const sqH = sqW * 0.84;
  ctx.strokeStyle = '#d4442e';
  ctx.lineWidth = Math.max(3, boardW * 0.013);
  ctx.strokeRect(rimX - sqW * 0.5, rimY - sqH + 2, sqW, sqH);

  // Subtle corner bolts on backboard.
  ctx.fillStyle = '#8b7a6c';
  for (const [bx, by] of [
    [boardX + 20, boardY + 20],
    [boardX + boardW - 20, boardY + 20],
    [boardX + 20, boardY + boardH - 20],
    [boardX + boardW - 20, boardY + boardH - 20],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rim spring bracket mounted to backboard.
  ctx.fillStyle = '#b93622';
  ctx.beginPath();
  ctx.roundRect(rimX - 18, rimY - 12, 36, 20, 4);
  ctx.fill();

  // Spring hinge tilt pivot for rim rattle!
  ctx.save();
  ctx.translate(rimX, rimY);
  const rattleY = state.rimAngle * 4;
  ctx.translate(0, rattleY);

  // Back arc of orange breakaway rim (drawn behind balls & net).
  ctx.strokeStyle = '#b6391f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, rimHalfW, rimHalfW * 0.23, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawNetAndFrontRim() {
  const { rimX, rimY, rimHalfW } = cab;
  const rattleY = state.rimAngle * 4;
  const whip = state.netWhip * 1.9 + state.netSwing * 14;
  const flare = Math.abs(state.netWhip) * 1.3;

  ctx.save();
  ctx.translate(rimX, rimY + rattleY);

  // Dynamic diamond-braid white nylon net mesh (5 columns × 4 rows).
  const cols = 6;
  const rows = 4;
  const netH = rimHalfW * 1.48;
  const nodes = [];

  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const rowY = t * netH - Math.abs(state.netWhip) * t * 18;
    const halfW = rimHalfW * (1 - t * 0.36 + flare * Math.sin(t * Math.PI) * 0.26);
    const shiftX = whip * Math.pow(t, 1.35) * 18;
    const rowNodes = [];
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const nx = -halfW + u * halfW * 2 + shiftX;
      const arch = Math.sin(u * Math.PI) * (rimHalfW * 0.21 * (1 - t * 0.5));
      rowNodes.push({ x: nx, y: rowY + arch });
    }
    nodes.push(rowNodes);
  }

  ctx.strokeStyle = state.netBurstTimer > 0 ? 'rgba(255, 252, 244, 0.98)' : 'rgba(244, 238, 228, 0.88)';
  ctx.lineWidth = state.netBurstTimer > 0 ? 3.0 : 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const p = nodes[r][c];
      if (c < cols) {
        const d1 = nodes[r + 1][c + 1];
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(d1.x, d1.y);
      }
      if (c > 0) {
        const d2 = nodes[r + 1][c - 1];
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(d2.x, d2.y);
      }
    }
  }
  ctx.stroke();

  // Crisp front arc of orange steel rim.
  ctx.strokeStyle = '#ff6b2b';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rimHalfW, rimHalfW * 0.23, 0, 0, Math.PI);
  ctx.stroke();

  // Specular highlight along top edge of rim.
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -1.5, rimHalfW - 1, rimHalfW * 0.2, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();

  ctx.restore();
}

function drawReturnChuteAndBalls() {
  const { left, right, chuteY1, chuteY2, bottom, teeX, teeY, ballR } = cab;

  // Metallic ramp deck.
  const rampGrad = ctx.createLinearGradient(left, chuteY1, left, bottom);
  rampGrad.addColorStop(0, '#463834');
  rampGrad.addColorStop(0.5, '#2b201e');
  rampGrad.addColorStop(1, '#181110');
  ctx.fillStyle = rampGrad;
  ctx.beginPath();
  ctx.moveTo(left + 16, chuteY1 - 6);
  ctx.lineTo(right - 16, chuteY2 - 6);
  ctx.lineTo(right - 16, bottom - 18);
  ctx.lineTo(left + 16, bottom - 18);
  ctx.closePath();
  ctx.fill();

  // Subtle brass guide rail along bottom chute track.
  ctx.strokeStyle = 'rgba(242, 184, 102, 0.45)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left + 28, chuteY1 + 2);
  ctx.lineTo(right - 28, chuteY2 + 2);
  ctx.stroke();

  // Brass chute end bumper stop bracket.
  ctx.fillStyle = '#c89b52';
  ctx.beginPath();
  ctx.roundRect(right - 34, chuteY2 - ballR * 1.4, 8, ballR * 1.55, 3);
  ctx.fill();

  // Stacked resting basketballs waiting in the inclined return chute.
  for (const cb of chuteBalls) {
    drawBasketball(cb.x, cb.y, ballR, cb.rot);
  }

  // Subtle dotted parabolic shot guide from shooter tee up toward backboard.
  if (flyingBalls.length === 0) {
    ctx.save();
    ctx.strokeStyle = state.dragging ? 'rgba(255, 206, 118, 0.85)' : 'rgba(246, 204, 134, 0.42)';
    ctx.lineWidth = state.dragging ? 2.8 : 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    const dx = state.dragging ? (state.dragCurrX - state.dragStartX) * 0.25 : 0;
    const dy = state.dragging ? (state.dragStartY - state.dragCurrY) * 0.3 : 0;
    ctx.moveTo(teeX, teeY - ballR * 0.4);
    ctx.quadraticCurveTo(
      (teeX + cab.rimX) * 0.5 + dx * 0.4,
      cab.rimY - 120 - dy,
      cab.rimX + dx,
      cab.rimY - 18
    );
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Ready shooter basketball on launch tee (stays cleared while a shot is airborne).
  const canShowTee = flyingBalls.length === 0;
  if (canShowTee) {
    // Contact shadow & brass cup tee.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(teeX, teeY + ballR * 0.9, ballR * 0.9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawBasketball(teeX, teeY, ballR, 0.35);
  } else {
    // Empty brass tee pad ring while ball is in flight.
    ctx.strokeStyle = 'rgba(242, 184, 102, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(teeX, teeY + ballR * 0.72, ballR * 0.75, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFlyingAndEffects() {
  // Amber parabolic motion streak behind soaring basketball.
  for (const tp of trailPoints) {
    ctx.fillStyle = `rgba(255, 168, 72, ${(tp.alpha * 0.28).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, tp.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flying basketballs.
  for (const b of flyingBalls) {
    drawBasketball(b.x, b.y, cab.ballR, b.rot);
  }

  // Celebratory +2 BANK floating pill badge placed clearly off the bright backboard edge.
  if (state.callout) {
    const t = Math.max(0, state.callout.life / state.callout.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.6);
    const label = state.callout.text;
    ctx.font = `800 ${Math.round(cab.ballR * 0.62)}px "Mona Sans Var", "Inter Var", sans-serif`;
    const tw = ctx.measureText(label).width;
    const bx = cab.boardX + cab.boardW + 14;
    const by = state.callout.y - 12;
    const bw = tw + 22;
    const bh = 30;
    ctx.fillStyle = '#d4442e';
    ctx.strokeStyle = '#ffd278';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff6e4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5 + 0.5);
    ctx.restore();
  }
}

function render() {
  drawBackground();
  drawCabinet();
  drawBackboardAndHoop();
  drawReturnChuteAndBalls();
  drawFlyingAndEffects();
  drawNetAndFrontRim();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

window.addEventListener('resize', layoutCabinet);
layoutCabinet();
// Set initial chute ball resting coords.
chuteBalls.forEach((cb, i) => {
  const p = getChuteSlotCoords(i);
  cb.x = p.x;
  cb.y = p.y;
});
updateHUD('Ready');
render();
requestAnimationFrame(loop);
