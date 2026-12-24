/**
 * Pop-pop boat putt.
 *
 * A weathered tinplate put-put boat rests candle-lit at the near bank of a jade-green pond.
 * Hovering fires the steam pulse jet: water gulps into the twin brass stern pipes and shoots
 * out in stuttered bursts, propelling the hull across the pond with concentric wake rings until
 * it moors at the far timber pier as the candle gutters and the wake settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CROSSING_SEC = 1.32; // seconds to putter from the near bank to the far mooring
const PULSE_HZ = 6.5; // steam pulse-jet cycles per second while underway
const WAKE_RING_LIFE = 2.2; // seconds an expanding wake ring persists
const JET_SPRAY_COUNT = 11; // foam droplets kicked out on each pulse jet
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const stateEl = document.querySelector('[data-state]');
const flameEl = document.querySelector('[data-flame]');
const pulseEl = document.querySelector('[data-pulse]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

let hovered = false;
let hoverElapsed = 0; // seconds since hover started
let voyage = 0; // 0 = near bank, 1 = moored at far bank
let lastFrameSec = performance.now() / 1000;
let lastPulseIndex = -1;

// Particle pools for wake rings, jet spray droplets, and guttering smoke
const wakeRings = [];
const droplets = [];
const smokePuffs = [];

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(240, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resetVoyage() {
  hoverElapsed = 0;
  voyage = 0;
  lastPulseIndex = -1;
  wakeRings.length = 0;
  droplets.length = 0;
  smokePuffs.length = 0;
}

stage.addEventListener('pointerenter', () => {
  if (!hovered) {
    hovered = true;
    resetVoyage();
  }
});

stage.addEventListener('pointermove', () => {
  if (!hovered) {
    hovered = true;
    resetVoyage();
  }
});

stage.addEventListener('pointerleave', () => {
  hovered = false;
  resetVoyage();
});

stage.addEventListener('click', () => {
  hovered = true;
  resetVoyage();
});

function boatCoords(v) {
  const startX = width * 0.215;
  const endX = width * 0.76;
  const startY = height * 0.675;
  const endY = height * 0.595;
  const x = startX + (endX - startX) * v;
  const y = startY + (endY - startY) * v + Math.sin(v * Math.PI) * 14;
  return { x, y };
}

function emitPulse(sternX, sternY, nowSec) {
  wakeRings.push({
    x: sternX,
    y: sternY,
    born: nowSec,
    maxRx: 98 + (wakeRings.length % 3) * 18,
    maxRy: 44 + (wakeRings.length % 3) * 8,
  });
  for (let i = 0; i < JET_SPRAY_COUNT; i++) {
    const spread = (i / (JET_SPRAY_COUNT - 1) - 0.5) * 0.85;
    const speed = 78 + (i % 4) * 34;
    droplets.push({
      x: sternX - 4,
      y: sternY + (i % 2 === 0 ? -7 : 7),
      vx: -Math.cos(spread) * speed,
      vy: Math.sin(spread) * speed * 0.55 + 8,
      r: 2.1 + (i % 3) * 1.15,
      born: nowSec,
      life: 0.42 + (i % 3) * 0.12,
    });
  }
}

function stepSim(nowSec) {
  const dt = Math.min(0.05, Math.max(0.001, nowSec - lastFrameSec));
  lastFrameSec = nowSec;

  if (!hovered) {
    voyage = 0;
    return;
  }

  if (reduced) {
    hoverElapsed += dt;
    voyage = hoverElapsed < 0.9 ? 0.54 : 1;
    return;
  }

  hoverElapsed += dt;
  const rawProgress = Math.min(1, hoverElapsed / CROSSING_SEC);

  // Stuttered putt-putt advance: each pulse gives a crisp forward kick
  const pulsePhase = hoverElapsed * PULSE_HZ;
  const pulseIndex = Math.floor(pulsePhase);
  const stutter = rawProgress < 1 ? Math.sin(pulsePhase * Math.PI * 2) * 0.007 : 0;
  voyage = Math.min(1, Math.max(0, rawProgress + stutter));

  const { x, y } = boatCoords(voyage);
  const sternX = x - 102;
  const sternY = y + 4;

  if (rawProgress < 0.96 && pulseIndex > lastPulseIndex) {
    lastPulseIndex = pulseIndex;
    emitPulse(sternX, sternY, nowSec);
  }

  // Emit gentle smoke wisps once moored and candle gutters
  if (rawProgress >= 0.98) {
    if (smokePuffs.length === 0 || nowSec - smokePuffs[smokePuffs.length - 1].born > 0.16) {
      smokePuffs.push({
        x: x - 10,
        y: y - 34,
        vx: 10 + Math.sin(nowSec * 3.2) * 6,
        vy: -26 - (smokePuffs.length % 3) * 6,
        born: nowSec,
        life: 1.45,
      });
    }
  }

  // Update droplets
  for (let i = droplets.length - 1; i >= 0; i--) {
    const p = droplets[i];
    if (nowSec - p.born > p.life) {
      droplets.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 2.4;
    p.vy *= 1 - dt * 2.0;
  }

  // Prune expired wake rings
  for (let i = wakeRings.length - 1; i >= 0; i--) {
    if (nowSec - wakeRings[i].born > WAKE_RING_LIFE) {
      wakeRings.splice(i, 1);
    }
  }

  // Update smoke
  for (let i = smokePuffs.length - 1; i >= 0; i--) {
    const s = smokePuffs[i];
    if (nowSec - s.born > s.life) {
      smokePuffs.splice(i, 1);
      continue;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
}

function drawPond(nowSec) {
  // Deep jade-green pond gradient
  const grad = ctx.createRadialGradient(
    width * 0.48,
    height * 0.56,
    40,
    width * 0.5,
    height * 0.52,
    width * 0.72
  );
  grad.addColorStop(0, '#2a6959');
  grad.addColorStop(0.55, '#1d4d42');
  grad.addColorStop(1, '#102e27');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft sunlit water sheen bands
  ctx.save();
  ctx.strokeStyle = 'rgba(176, 224, 206, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 11; i++) {
    const ry = height * 0.34 + i * 36;
    const rx = (i * 137) % (width - 280) + 140;
    const drift = Math.sin(nowSec * 0.7 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(rx + drift - 55, ry);
    ctx.quadraticCurveTo(rx + drift, ry - 4, rx + drift + 55, ry);
    ctx.stroke();
  }
  ctx.restore();

  // Lily pads tucked cleanly in lower-left & lower-right margins
  const pads = [
    { x: width * 0.17, y: height * 0.87, r: 34, notch: 0.4 },
    { x: width * 0.23, y: height * 0.91, r: 22, notch: 2.1 },
    { x: width * 0.78, y: height * 0.86, r: 30, notch: 3.7 },
    { x: width * 0.84, y: height * 0.89, r: 21, notch: 5.2 },
  ];
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.scale(1, 0.56);
    ctx.fillStyle = '#245b43';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, pad.r, pad.notch + 0.28, pad.notch + Math.PI * 2 - 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3c8061';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawBanks() {
  ctx.save();

  // Near bank (left stone embankment)
  const nearW = Math.round(width * 0.115);
  ctx.fillStyle = '#3b433c';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.36);
  ctx.lineTo(nearW, height * 0.42);
  ctx.lineTo(nearW + 18, height * 0.64);
  ctx.lineTo(nearW - 8, height * 0.84);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Stone coping blocks along near bank
  ctx.fillStyle = '#5c665d';
  ctx.strokeStyle = '#262c27';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const by = height * 0.41 + i * 54;
    ctx.fillRect(nearW - 28, by, 34, 48);
    ctx.strokeRect(nearW - 28, by, 34, 48);
  }

  // Far bank timber mooring pier (right side)
  const pierX = Math.round(width * 0.865);
  const pierY = Math.round(height * 0.45);
  const pierW = width - pierX + 10;
  const pierH = Math.round(height * 0.3);

  // Pier shadow on jade water
  ctx.fillStyle = 'rgba(7, 22, 18, 0.42)';
  ctx.fillRect(pierX - 10, pierY + 14, pierW + 10, pierH + 6);

  // Weathered timber deck planks
  ctx.fillStyle = '#5e4c3b';
  ctx.fillRect(pierX, pierY, pierW, pierH);
  ctx.strokeStyle = '#33281e';
  ctx.lineWidth = 1.6;
  const planks = 7;
  for (let i = 0; i < planks; i++) {
    const py = pierY + (i * pierH) / planks;
    ctx.fillStyle = i % 2 === 0 ? '#695542' : '#5b4939';
    ctx.fillRect(pierX, py, pierW, pierH / planks);
    ctx.strokeRect(pierX, py, pierW, pierH / planks);
  }

  // Timber pilings & cast-iron mooring bollard
  for (const py of [pierY + 16, pierY + pierH - 18]) {
    ctx.fillStyle = '#3d3024';
    ctx.beginPath();
    ctx.arc(pierX + 12, py, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#241b14';
    ctx.stroke();
  }

  // Mooring cleat
  ctx.fillStyle = '#272a2c';
  ctx.fillRect(pierX + 24, pierY + pierH * 0.48 - 10, 14, 20);
  ctx.fillStyle = '#484e52';
  ctx.fillRect(pierX + 18, pierY + pierH * 0.48 - 5, 26, 10);

  ctx.restore();
}

function drawWakeAndJets(nowSec, sternX, sternY, isUnderway) {
  ctx.save();

  // Gentle primed ring at rest around stern pipes
  if (!hovered) {
    const pulse = (Math.sin(nowSec * 2.2) + 1) * 0.5;
    ctx.strokeStyle = `rgba(186, 232, 214, ${0.22 + pulse * 0.14})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(sternX - 4, sternY, 22 + pulse * 8, 10 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Expanding concentric wake rings
  for (const ring of wakeRings) {
    const age = (nowSec - ring.born) / WAKE_RING_LIFE;
    if (age < 0 || age > 1) continue;
    const ease = 1 - Math.pow(1 - age, 2.2);
    const rx = 16 + ring.maxRx * ease;
    const ry = 8 + ring.maxRy * ease;
    const alpha = (1 - age) * 0.62;

    ctx.strokeStyle = `rgba(218, 245, 234, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(0.8, 2.6 * (1 - age));
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner secondary echo ring
    if (age > 0.12) {
      ctx.strokeStyle = `rgba(164, 218, 198, ${(alpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, rx * 0.68, ry * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Active pulse-jet plume & gulp ring at the twin stern pipes
  if (isUnderway) {
    const cycle = (hoverElapsed * PULSE_HZ) % 1;
    const jetStrength = cycle < 0.62 ? 1 - cycle / 0.62 : 0;

    if (jetStrength > 0.05) {
      const plumeLen = 46 + jetStrength * 52;
      const jetGrad = ctx.createLinearGradient(sternX, sternY, sternX - plumeLen, sternY);
      jetGrad.addColorStop(0, `rgba(245, 252, 248, ${(0.88 * jetStrength).toFixed(2)})`);
      jetGrad.addColorStop(0.55, `rgba(182, 232, 214, ${(0.48 * jetStrength).toFixed(2)})`);
      jetGrad.addColorStop(1, 'rgba(182, 232, 214, 0)');
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(sternX, sternY - 9);
      ctx.lineTo(sternX - plumeLen, sternY - 22);
      ctx.lineTo(sternX - plumeLen * 0.85, sternY);
      ctx.lineTo(sternX - plumeLen, sternY + 22);
      ctx.lineTo(sternX, sternY + 9);
      ctx.closePath();
      ctx.fill();
    } else {
      // Intake gulp shimmer right at pipe mouths
      ctx.strokeStyle = 'rgba(220, 248, 236, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sternX - 6, sternY, 12, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
    }
  }

  // Stuttered jet spray droplets
  for (const p of droplets) {
    const age = (nowSec - p.born) / p.life;
    if (age < 0 || age > 1) continue;
    ctx.fillStyle = `rgba(242, 250, 246, ${(1 - age) * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 - age * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBoat(x, y, nowSec, isUnderway, isMoored) {
  const bob = isUnderway
    ? Math.sin(hoverElapsed * PULSE_HZ * Math.PI * 2) * 3.2
    : Math.sin(nowSec * 1.9) * 1.6;
  const pitch = isUnderway ? Math.sin(hoverElapsed * PULSE_HZ * Math.PI * 2) * 0.035 : 0;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(pitch);

  // Mooring twine when docked at the far pier
  if (isMoored) {
    const pierCleatX = width * 0.865 + 24 - x;
    const pierCleatY = height * 0.595 - y - bob;
    ctx.strokeStyle = '#d6c3a1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(98, -2);
    ctx.quadraticCurveTo(98 + (pierCleatX - 98) * 0.5, 16, pierCleatX, pierCleatY);
    ctx.stroke();
  }

  // Waterline hull reflection / shadow
  ctx.fillStyle = 'rgba(7, 24, 19, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 108, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twin copper/brass exhaust pipes protruding from stern
  ctx.strokeStyle = '#c48a4c';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-78, -5);
  ctx.lineTo(-104, -5);
  ctx.moveTo(-78, 7);
  ctx.lineTo(-104, 7);
  ctx.stroke();
  ctx.strokeStyle = '#6f4821';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Lower weathered tinplate hull (oxidized pewter-tin + rust-red waterline stripe)
  ctx.beginPath();
  ctx.moveTo(-90, -14);
  ctx.lineTo(54, -18);
  ctx.quadraticCurveTo(92, -14, 106, 0);
  ctx.quadraticCurveTo(92, 18, 52, 22);
  ctx.lineTo(-86, 18);
  ctx.closePath();

  const hullGrad = ctx.createLinearGradient(0, -18, 0, 24);
  hullGrad.addColorStop(0, '#c8c3b6');
  hullGrad.addColorStop(0.55, '#9d9a8f');
  hullGrad.addColorStop(0.56, '#9e432c');
  hullGrad.addColorStop(1, '#6f2c1c');
  ctx.fillStyle = hullGrad;
  ctx.fill();
  ctx.strokeStyle = '#2b2d2a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Riveted tin seam line
  ctx.fillStyle = '#4e504b';
  for (let rx = -76; rx <= 66; rx += 18) {
    ctx.beginPath();
    ctx.arc(rx, -6, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deck coaming & oxidized brass rim
  ctx.beginPath();
  ctx.moveTo(-84, -14);
  ctx.lineTo(52, -18);
  ctx.quadraticCurveTo(84, -14, 96, -2);
  ctx.lineTo(50, -4);
  ctx.lineTo(-84, -4);
  ctx.closePath();
  ctx.fillStyle = '#ddd6c5';
  ctx.fill();
  ctx.strokeStyle = '#3b3c37';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Stamped tin forward cabin house
  ctx.fillStyle = '#b9b4a6';
  ctx.beginPath();
  ctx.moveTo(6, -15);
  ctx.lineTo(58, -15);
  ctx.lineTo(48, -42);
  ctx.lineTo(10, -42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#333530';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Cabin roof in weathered verdigris-painted tin
  ctx.fillStyle = '#4d7868';
  ctx.fillRect(6, -46, 46, 6);
  ctx.strokeRect(6, -46, 46, 6);

  // Brass portholes
  for (const px of [21, 38]) {
    ctx.fillStyle = '#25352f';
    ctx.beginPath();
    ctx.arc(px, -28, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c89b54';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Open boiler well with brass candle cup & steam drum
  ctx.fillStyle = '#343632';
  ctx.fillRect(-52, -16, 52, 12);

  // Copper boiler drum above candle
  ctx.fillStyle = '#b57842';
  ctx.fillRect(-46, -24, 30, 8);
  ctx.strokeStyle = '#4c2f15';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-46, -24, 30, 8);

  // Brass tealight cup
  const candleX = -10;
  const candleY = -16;
  ctx.fillStyle = '#d4a656';
  ctx.fillRect(candleX - 9, candleY - 6, 18, 9);
  ctx.strokeStyle = '#5c4119';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(candleX - 9, candleY - 6, 18, 9);

  // Candle flame: tall & warm at near bank and mid-pond; guttering ember when moored
  if (!isMoored) {
    const sway = Math.sin(nowSec * 14) * (isUnderway ? 3.2 : 1.1);
    const flameH = isUnderway ? 26 + Math.sin(nowSec * 19) * 3 : 30 + Math.sin(nowSec * 6) * 1.5;

    // Warm halo glow on tin cabin
    const glow = ctx.createRadialGradient(candleX, candleY - 16, 2, candleX, candleY - 16, 48);
    glow.addColorStop(0, 'rgba(255, 206, 98, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 148, 46, 0.2)');
    glow.addColorStop(1, 'rgba(255, 148, 46, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(candleX, candleY - 16, 48, 0, Math.PI * 2);
    ctx.fill();

    // Outer amber teardrop
    ctx.fillStyle = '#ff9224';
    ctx.beginPath();
    ctx.moveTo(candleX, candleY - 7);
    ctx.quadraticCurveTo(candleX - 9, candleY - 16, candleX + sway, candleY - 7 - flameH);
    ctx.quadraticCurveTo(candleX + 9, candleY - 16, candleX, candleY - 7);
    ctx.fill();

    // Inner bright ivory-gold core
    ctx.fillStyle = '#fff3b8';
    ctx.beginPath();
    ctx.moveTo(candleX, candleY - 9);
    ctx.quadraticCurveTo(candleX - 4.5, candleY - 15, candleX + sway * 0.5, candleY - 9 - flameH * 0.58);
    ctx.quadraticCurveTo(candleX + 4.5, candleY - 15, candleX, candleY - 9);
    ctx.fill();
  } else {
    // Guttering tiny flickering ember
    const flicker = 0.65 + Math.sin(nowSec * 24) * 0.35;
    ctx.fillStyle = `rgba(255, 134, 48, ${flicker.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(candleX, candleY - 8, 3.6 * flicker + 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe596';
    ctx.beginPath();
    ctx.arc(candleX, candleY - 8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Waterline white bow-wave highlight when underway
  if (isUnderway) {
    ctx.strokeStyle = 'rgba(235, 250, 244, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(106, 0);
    ctx.quadraticCurveTo(86, 18, 46, 22);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSmoke(nowSec) {
  ctx.save();
  for (const s of smokePuffs) {
    const age = (nowSec - s.born) / s.life;
    if (age < 0 || age > 1) continue;
    const r = 4 + age * 14;
    const alpha = Math.sin(age * Math.PI) * 0.36;
    ctx.fillStyle = `rgba(226, 232, 224, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function updateReadout(isUnderway, isMoored) {
  if (!hovered) {
    stateEl.textContent = 'Primed at bank';
    flameEl.textContent = 'Flame tall';
    flameEl.classList.add('flame-live');
    pulseEl.textContent = '0.0 Hz';
  } else if (isUnderway) {
    stateEl.textContent = 'Mid-pond putt';
    flameEl.textContent = 'Boiler firing';
    flameEl.classList.add('flame-live');
    pulseEl.textContent = `${PULSE_HZ.toFixed(1)} Hz`;
  } else if (isMoored) {
    stateEl.textContent = 'Moored at far bank';
    flameEl.textContent = 'Flame guttering';
    flameEl.classList.remove('flame-live');
    pulseEl.textContent = '0.0 Hz';
  }
}

function render(nowMs) {
  const nowSec = nowMs / 1000;
  stepSim(nowSec);

  const isMoored = hovered && voyage >= 0.98;
  const isUnderway = hovered && !isMoored;

  drawPond(nowSec);

  const { x, y } = boatCoords(voyage);
  drawWakeAndJets(nowSec, x - 102, y + 4, isUnderway);
  drawBanks();
  drawBoat(x, y, nowSec, isUnderway, isMoored);
  drawSmoke(nowSec);

  updateReadout(isUnderway, isMoored);
  requestAnimationFrame(render);
}

resize();
window.addEventListener('resize', resize);
document.fonts.ready.then(() => {
  requestAnimationFrame(render);
});
