/**
 * Wind-Up Waddler.
 *
 * A lithographed tin robot with bent metal feet and a brass butterfly key. Holding winds the
 * key in discrete ratcheting clicks; releasing lets the mainspring unwind so the robot strides
 * forward in a rocking waddle with its key spinning, then coasts to a stop and sags forward as
 * the spring dies.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RATCHET_INTERVAL = 0.13; // seconds per ratcheting click while holding
const RATCHET_STEP = 0.14; // spring tension added per click (0..1)
const RUN_DURATION = 1.9; // seconds of full-spring waddle before coasting to a stop
const WADDLE_FREQ = 5.4; // footstep cycles per second at peak spring torque
const KEY_SPIN_RATE = 18.0; // radians per second of key unwind spin at peak torque
const STRIDE_SPAN = 0.54; // fraction of viewport width covered by a full run
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const target = document.querySelector('[data-target]');
const tensionEl = document.querySelector('[data-tension]');
const fillEl = document.querySelector('[data-fill]');
const statusEl = document.querySelector('[data-status]');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Robot state begins mid-wind so the opening frame shows the tensioned brass key & ratchet clicks.
const bot = {
  mode: 'midwind', // 'midwind' | 'winding' | 'waddling' | 'spent'
  xFrac: 0.23,
  startXFrac: 0.23,
  tension: 0.64,
  keyAngle: 0.92,
  keySpeed: 0,
  walkPhase: 0,
  sag: 0,
  windTimer: 0,
  clickPulse: 0.65, // visible ratchet click flash in opening mid-wind pose
  holding: false,
  runElapsed: 0,
  footsteps: [],
};

function updateReadout() {
  const pct = Math.round(bot.tension * 100);
  tensionEl.textContent = `${pct}%`;
  fillEl.style.width = `${pct}%`;
  if (bot.mode === 'winding' || bot.mode === 'midwind') {
    statusEl.textContent = 'MID-WIND · RATCHET READY';
  } else if (bot.mode === 'waddling') {
    statusEl.textContent = bot.tension > 0.2 ? 'STRIDING · KEY SPINNING' : 'COASTING DOWN';
  } else {
    statusEl.textContent = 'SPRING SPENT · SAGGED';
  }
}

function startWinding() {
  // If already spent near the right edge, bring back to start line for a fresh run.
  if (bot.mode === 'spent' || bot.xFrac > 0.68) {
    bot.xFrac = 0.23;
    bot.startXFrac = 0.23;
    bot.footsteps = [];
  }
  bot.holding = true;
  bot.mode = 'winding';
  bot.sag = 0;
  bot.windTimer = 0;
  // Immediate first ratchet click on press.
  bot.tension = Math.min(1, Math.max(0.55, bot.tension + RATCHET_STEP));
  bot.keyAngle += Math.PI * 0.42;
  bot.clickPulse = 1;
  updateReadout();
}

function releaseWaddle() {
  if (!bot.holding && bot.mode !== 'winding') return;
  bot.holding = false;
  bot.mode = 'waddling';
  bot.tension = Math.max(0.86, bot.tension);
  bot.startXFrac = bot.xFrac;
  bot.runElapsed = 0;
  bot.sag = 0;
  bot.footsteps = [];
  updateReadout();
}

target.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  startWinding();
});
window.addEventListener('pointerup', () => {
  if (bot.holding) releaseWaddle();
});
target.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    startWinding();
  }
});
target.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    releaseWaddle();
  }
});

function step(dt) {
  bot.clickPulse = Math.max(0, bot.clickPulse - dt * 3.4);

  if (bot.mode === 'midwind') {
    // Keep crisp mid-wind indicator visible on load before interaction.
    bot.clickPulse = 0.62;
    return;
  }

  if (bot.mode === 'winding') {
    bot.windTimer += dt;
    if (bot.windTimer >= RATCHET_INTERVAL) {
      bot.windTimer -= RATCHET_INTERVAL;
      bot.tension = Math.min(1, bot.tension + RATCHET_STEP);
      bot.keyAngle += Math.PI * 0.45;
      bot.clickPulse = 1;
    }
    updateReadout();
    return;
  }

  if (bot.mode === 'waddling') {
    bot.runElapsed += dt;
    const u = Math.min(1, bot.runElapsed / RUN_DURATION);
    // Smooth spring-unwind curve: brisk stride through the middle, then noticeable coasting decay.
    const torque = Math.pow(1 - u, 1.55);
    bot.tension = Math.max(0, torque);

    if (reduced) {
      bot.xFrac = bot.startXFrac + STRIDE_SPAN * (1 - Math.pow(1 - u, 2));
      bot.keyAngle -= dt * 4 * torque;
      bot.walkPhase += dt * 3 * torque;
    } else {
      const speedFrac = (STRIDE_SPAN / RUN_DURATION) * (1.75 * Math.pow(1 - u, 0.78));
      bot.xFrac = Math.min(0.79, bot.xFrac + speedFrac * dt);
      bot.keySpeed = KEY_SPIN_RATE * (0.2 + 0.8 * torque);
      bot.keyAngle -= bot.keySpeed * dt;
      const prevSin = Math.sin(bot.walkPhase);
      bot.walkPhase += Math.PI * 2 * WADDLE_FREQ * (0.28 + 0.72 * torque) * dt;
      const nextSin = Math.sin(bot.walkPhase);
      // Leave subtle floor scuff/clack marks on each bent-foot plant.
      if ((prevSin <= 0 && nextSin > 0) || (prevSin >= 0 && nextSin < 0)) {
        bot.footsteps.push({ xFrac: bot.xFrac, alpha: 0.55 });
        if (bot.footsteps.length > 12) bot.footsteps.shift();
      }
    }

    // Begin sagging gently during final 18% of coasting.
    if (u > 0.82) {
      bot.sag = (u - 0.82) / 0.18;
    }

    if (u >= 1) {
      bot.mode = 'spent';
      bot.tension = 0;
      bot.keySpeed = 0;
      bot.sag = 1;
    }
    updateReadout();
    return;
  }

  if (bot.mode === 'spent') {
    bot.sag = Math.min(1, bot.sag + dt * 4);
    bot.keySpeed *= 0.8;
  }
}

function drawTabletop() {
  const floorY = height * 0.89;

  // Warm sunlit studio wall backdrop.
  const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  wallGrad.addColorStop(0, '#f5efe2');
  wallGrad.addColorStop(0.7, '#efe6d4');
  wallGrad.addColorStop(1, '#e5d9c2');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, floorY);

  // Drafting-bench floor surface.
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, '#d8c8ad');
  floorGrad.addColorStop(1, '#c7b392');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);

  // Horizon baseboard trim line.
  ctx.strokeStyle = 'rgba(78, 62, 42, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();

  // Calibrated ruler ticks along the floor track so travel distance reads clearly.
  ctx.strokeStyle = 'rgba(78, 62, 42, 0.22)';
  ctx.lineWidth = 1;
  const startX = width * 0.16;
  const endX = width * 0.86;
  const ticks = 28;
  for (let i = 0; i <= ticks; i++) {
    const tx = startX + ((endX - startX) * i) / ticks;
    const th = i % 4 === 0 ? 12 : 6;
    ctx.beginPath();
    ctx.moveTo(tx, floorY);
    ctx.lineTo(tx, floorY + th);
    ctx.stroke();
  }

  // Footstep scuff marks left behind as the tin robot waddles.
  for (const stepMark of bot.footsteps) {
    const sx = stepMark.xFrac * width;
    ctx.save();
    ctx.strokeStyle = `rgba(92, 68, 42, ${stepMark.alpha * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, floorY + 7, 14, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBrassKey(kx, ky, scale, angle, spinning, clickPulse) {
  ctx.save();
  ctx.translate(kx, ky);
  ctx.scale(scale, scale);

  // Motion-blur golden spin arcs when striding.
  if (spinning) {
    ctx.save();
    ctx.strokeStyle = 'rgba(218, 162, 42, 0.58)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(-32, 0, 36, -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245, 206, 98, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-32, 0, 29, 1.25, 2.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200, 134, 24, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-32, 0, 42, -2.5, -1.3);
    ctx.stroke();
    ctx.restore();
  }

  // Ratchet click ticks when winding / mid-wind.
  if (clickPulse > 0.08) {
    ctx.save();
    ctx.strokeStyle = `rgba(196, 62, 42, ${0.85 * clickPulse})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.78 + (i * Math.PI * 1.56) / 5;
      const r1 = 34;
      const r2 = 43 + clickPulse * 5;
      ctx.beginPath();
      ctx.moveTo(-28 + Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(-28 + Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Toothed ratchet collar where key enters the robot's tin back.
  ctx.fillStyle = '#7a6330';
  ctx.fillRect(-6, -12, 10, 24);
  ctx.fillStyle = '#d4a33a';
  ctx.fillRect(-28, -5, 24, 10);
  ctx.strokeStyle = '#6c4d14';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-28, -5, 24, 10);

  // Butterfly bow loops foreshortened by sin/cos of keyAngle!
  const foreshorten = Math.cos(angle);
  const loopH = Math.max(4.5, Math.abs(foreshorten) * 26);
  const loopGrad = ctx.createLinearGradient(-56, -loopH, -24, loopH);
  loopGrad.addColorStop(0, '#f5da7d');
  loopGrad.addColorStop(0.5, '#d49d2d');
  loopGrad.addColorStop(1, '#8c6014');

  ctx.save();
  ctx.translate(-34, 0);
  // Top & bottom butterfly wings.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(-8, dir * (loopH * 0.62), 18, loopH * 0.56, dir * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = loopGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#6c4d14';
    ctx.stroke();

    // Cutout hole inside brass wing when broadside.
    if (loopH > 10) {
      ctx.beginPath();
      ctx.ellipse(-9, dir * (loopH * 0.62), 9, loopH * 0.26, dir * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#efe6d4';
      ctx.fill();
      ctx.strokeStyle = '#7a591a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.restore();
}

function drawRobot() {
  const floorY = height * 0.89;
  const cx = bot.xFrac * width;
  // Scale robot so it fills ~52% of viewport height cleanly with generous clearance below copy.
  const s = Math.min(width / 1280, height / 720) * 1.04;

  const isStriding = bot.mode === 'waddling' && bot.tension > 0.04;
  const strideAmp = isStriding ? 0.35 + 0.65 * bot.tension : 0;
  const phase = bot.walkPhase;
  const waddleRock = isStriding ? Math.sin(phase) * 0.11 * strideAmp : 0;
  const bounceY = isStriding ? Math.abs(Math.sin(phase)) * 12 * strideAmp : 0;
  const windShudder = bot.mode === 'winding' ? Math.sin(bot.keyAngle * 3) * 2.2 * bot.clickPulse : 0;

  // Sagging posture when mainspring dies.
  const sagDrop = bot.sag * 20;
  const sagTilt = bot.sag * 0.22; // leans forward onto its bent feet
  const bodyTilt = waddleRock + sagTilt;

  // Floor contact shadow under the bent tin feet.
  ctx.save();
  ctx.fillStyle = 'rgba(42, 30, 18, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx + bot.sag * 10 * s, floorY + 5 * s, (72 + bot.sag * 10) * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Compute leg stride lifts.
  const leftLift = isStriding ? Math.max(0, Math.sin(phase)) * 26 * strideAmp : 0;
  const rightLift = isStriding ? Math.max(0, -Math.sin(phase)) * 26 * strideAmp : 0;
  const leftStepX = isStriding ? Math.cos(phase) * 24 * strideAmp : -14;
  const rightStepX = isStriding ? -Math.cos(phase) * 24 * strideAmp : 18;

  // Helper for a bent stamped-tin leg + curled-toe metal foot.
  function drawLeg(hipX, footX, lift, isBack) {
    ctx.save();
    ctx.translate(cx + windShudder * s, floorY);
    ctx.scale(s, s);

    const hipY = -126 + sagDrop - bounceY;
    const kneeX = (hipX + footX) * 0.5 + (isBack ? -6 : 8) + bot.sag * 10;
    const kneeY = (hipY - lift) * 0.52;

    // Upper tin leg strut.
    ctx.strokeStyle = isBack ? '#164654' : '#1d5d70';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, -18 - lift);
    ctx.stroke();

    // Stamped edge outline + knee rivet.
    ctx.strokeStyle = '#0f2d38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, -18 - lift);
    ctx.stroke();
    ctx.fillStyle = '#e6b84c';
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Bent lithographed tin foot (crooked ankle angle + curled front toe).
    ctx.save();
    ctx.translate(footX, -10 - lift);
    const footAngle = isStriding
      ? (lift > 2 ? -0.24 : 0.04)
      : (isBack ? -0.05 : 0.06) + bot.sag * 0.08;
    ctx.rotate(footAngle);

    ctx.beginPath();
    ctx.moveTo(-22, 8);
    ctx.lineTo(-18, -8);
    ctx.lineTo(14, -10);
    ctx.quadraticCurveTo(32, -9, 36, 0);
    ctx.quadraticCurveTo(38, 8, 28, 10);
    ctx.lineTo(-20, 10);
    ctx.closePath();
    ctx.fillStyle = isBack ? '#a52e21' : '#c83c2b';
    ctx.fill();
    ctx.strokeStyle = '#4e1610';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bent tin crimp ridge & sole highlight.
    ctx.strokeStyle = '#f2c36b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, 3);
    ctx.lineTo(24, 2);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  // Back leg first.
  drawLeg(-18, leftStepX - 10, leftLift, true);

  // Brass wind-up key protruding from the robot's back (moves with torso tilt!).
  const torsoPivotX = cx + windShudder * s;
  const torsoPivotY = floorY + (-128 + sagDrop - bounceY) * s;
  const keyAttachX = torsoPivotX + Math.cos(bodyTilt + Math.PI) * 58 * s - Math.sin(bodyTilt) * (-74) * s;
  const keyAttachY = torsoPivotY + Math.sin(bodyTilt + Math.PI) * 58 * s + Math.cos(bodyTilt) * (-74) * s;
  drawBrassKey(
    keyAttachX,
    keyAttachY,
    s,
    bot.keyAngle,
    isStriding && bot.tension > 0.14,
    bot.clickPulse
  );

  // Front leg.
  drawLeg(16, rightStepX + 8, rightLift, false);

  // Torso, head, and swinging arms.
  ctx.save();
  ctx.translate(torsoPivotX, torsoPivotY);
  ctx.scale(s, s);
  ctx.rotate(bodyTilt);

  // Back arm (swinging opposite to front leg).
  const armSwing = isStriding ? Math.sin(phase) * 0.45 * strideAmp : bot.sag * 0.26;
  ctx.save();
  ctx.translate(-46, -118);
  ctx.rotate(-armSwing - 0.12 + bot.sag * 0.35);
  ctx.fillStyle = '#184e5e';
  ctx.strokeStyle = '#0f2c36';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-11, 0, 22, 86, 9);
  ctx.fill();
  ctx.stroke();
  // Tin pincer claw.
  ctx.beginPath();
  ctx.arc(0, 94, 11, 0.3, Math.PI * 2 - 0.3);
  ctx.strokeStyle = '#c83c2b';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.restore();

  // Ribbed tin waist gear housing.
  ctx.fillStyle = '#c83c2b';
  ctx.strokeStyle = '#531811';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-38, -24, 76, 28, 6);
  ctx.fill();
  ctx.stroke();

  // Main lithographed tin torso box.
  const torsoGrad = ctx.createLinearGradient(-58, -148, 58, -18);
  torsoGrad.addColorStop(0, '#2c7e94');
  torsoGrad.addColorStop(0.5, '#1d5d70');
  torsoGrad.addColorStop(1, '#123d4a');
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = '#0e2831';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-56, -146, 112, 126, 12);
  ctx.fill();
  ctx.stroke();

  // Rolled-tin highlight strip along left edge.
  ctx.fillStyle = 'rgba(255, 250, 235, 0.18)';
  ctx.fillRect(-48, -138, 12, 110);

  // Stamped red & cream chest lithography panel.
  ctx.fillStyle = '#c93b2b';
  ctx.strokeStyle = '#4e1610';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-40, -130, 80, 92, 7);
  ctx.fill();
  ctx.stroke();

  // Recessed cream instrument dial inside chest.
  ctx.fillStyle = '#f4ebd6';
  ctx.strokeStyle = '#4e1610';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-30, -118, 60, 42, 5);
  ctx.fill();
  ctx.stroke();

  // Live mainspring tension needle inside chest dial!
  ctx.strokeStyle = '#1b2c35';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -84, 22, Math.PI, Math.PI * 2);
  ctx.stroke();
  const needleAngle = Math.PI + bot.tension * Math.PI;
  ctx.strokeStyle = '#c93b2b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -84);
  ctx.lineTo(Math.cos(needleAngle) * 19, -84 + Math.sin(needleAngle) * 19);
  ctx.stroke();
  ctx.fillStyle = '#1b2c35';
  ctx.beginPath();
  ctx.arc(0, -84, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Lithographed gear teeth & rivets on lower chest.
  ctx.fillStyle = '#e9bd52';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(i * 19, -56, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#531811';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  // Corner tin rivets.
  ctx.fillStyle = '#f3d47c';
  for (const [rx, ry] of [[-48, -138], [48, -138], [-48, -28], [48, -28]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head (droops forward slightly when sagging!).
  ctx.save();
  ctx.translate(0, -148);
  ctx.rotate(bot.sag * 0.24);

  // Neck collar.
  ctx.fillStyle = '#e2b246';
  ctx.fillRect(-16, -12, 32, 14);
  ctx.strokeStyle = '#5a4112';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-16, -12, 32, 14);

  // Domed tin head.
  const headGrad = ctx.createLinearGradient(-38, -78, 38, -10);
  headGrad.addColorStop(0, '#3289a1');
  headGrad.addColorStop(0.55, '#1d5d70');
  headGrad.addColorStop(1, '#123c49');
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = '#0e2831';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-38, -76, 76, 66, [24, 24, 10, 10]);
  ctx.fill();
  ctx.stroke();

  // Red stamped ear caps.
  ctx.fillStyle = '#c93b2b';
  ctx.beginPath();
  ctx.roundRect(-45, -56, 8, 26, 4);
  ctx.roundRect(37, -56, 8, 26, 4);
  ctx.fill();
  ctx.stroke();

  // Coiled spring antenna on top.
  ctx.strokeStyle = '#5a4112';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.lineTo(bot.sag * 8, -104);
  ctx.stroke();
  ctx.fillStyle = '#e5b340';
  ctx.beginPath();
  ctx.arc(bot.sag * 8, -108, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a4112';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Visor & glowing/dimming eyes.
  ctx.fillStyle = '#142026';
  ctx.beginPath();
  ctx.roundRect(-24, -58, 52, 22, 6);
  ctx.fill();
  const eyeGlow = bot.mode === 'spent' ? 0.25 : 0.95;
  ctx.fillStyle = `rgba(247, 206, 94, ${eyeGlow})`;
  ctx.beginPath();
  ctx.arc(-6, -47, 6.5, 0, Math.PI * 2);
  ctx.arc(16, -47, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Lithographed speaker-grille mouth.
  ctx.strokeStyle = '#e6c56e';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(4 + i * 7, -28);
    ctx.lineTo(4 + i * 7, -20);
    ctx.stroke();
  }
  ctx.restore();

  // Front arm (swinging briskly during stride, hanging slack when sagged).
  ctx.save();
  ctx.translate(46, -118);
  ctx.rotate(armSwing + 0.08 + bot.sag * 0.22);
  ctx.fillStyle = '#256e83';
  ctx.strokeStyle = '#0e2831';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-11, 0, 22, 88, 9);
  ctx.fill();
  ctx.stroke();
  // Shoulder rivet.
  ctx.fillStyle = '#f0c65d';
  ctx.beginPath();
  ctx.arc(0, 10, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Tin pincer claw.
  ctx.beginPath();
  ctx.arc(0, 96, 11, 0.3, Math.PI * 2 - 0.3);
  ctx.strokeStyle = '#c93b2b';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function render() {
  ctx.save();
  ctx.scale(dpr, dpr);
  drawTabletop();
  drawRobot();
  ctx.restore();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(320, window.innerWidth);
  height = Math.max(200, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  updateReadout();
  render();
}

let lastMs = performance.now();
function loop(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  step(dt);
  render();
  requestAnimationFrame(loop);
}

resize();
window.addEventListener('resize', resize);
requestAnimationFrame(loop);
