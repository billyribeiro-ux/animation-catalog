const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const knobBtn = document.getElementById('knobBtn');
const statePill = document.getElementById('statePill');
const stateText = document.getElementById('stateText');
const countText = document.getElementById('countText');
const swatch = document.getElementById('swatch');
const prizeName = document.getElementById('prizeName');
const ctaHint = document.getElementById('ctaHint');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CAPSULES = [
  {
    name: 'Daruma Charm',
    desc: 'Lacquered ceramic · Common',
    top: '#ee9eab',
    topShade: '#d47c8b',
    bottom: '#fcf6ee',
    kind: 'daruma',
  },
  {
    name: 'Matcha Teapot',
    desc: 'Stoneware glaze · Uncommon',
    top: '#9bd0b3',
    topShade: '#76ae90',
    bottom: '#fbf8f1',
    kind: 'teapot',
  },
  {
    name: 'Shiba Figurine',
    desc: 'Matte vinyl · Rare',
    top: '#f4c77b',
    topShade: '#d9a453',
    bottom: '#fdf8f0',
    kind: 'shiba',
  },
  {
    name: 'Origami Crane',
    desc: 'Folded washi · Classic',
    top: '#9eb8e6',
    topShade: '#7794c9',
    bottom: '#f9f8fc',
    kind: 'crane',
  },
  {
    name: 'Yuzu Bowl',
    desc: 'Porcelain painted · Secret',
    top: '#f1ad8c',
    topShade: '#d48664',
    bottom: '#fcf7f1',
    kind: 'bowl',
  },
];

// Tuned choreography durations (seconds) — matches crisp click -> mid-bounce -> lid-crack reveal.
const prizeDesc = document.getElementById('prizeDesc');
const TIMING = {
  knobDuration: 1.08,
  chuteOpenStart: 0.14,
  dropStart: 0.16,
  dropLand1: 0.48,
  bounce1Peak: 0.65,
  dropLand2: 0.80,
  bounce2Peak: 0.90,
  restTime: 0.99,
  crackStart: 1.03,
  crackFull: 1.32,
};

let width = 1280;
let height = 720;
let dpr = 1;

// Computed layout anchors for machine & landing mat.
const layout = {
  floorY: 585,
  mx: 660, // machine center X
  mw: 270, // machine width
  mh: 470, // machine height
  knobX: 660,
  knobY: 420,
  knobR: 48,
  chuteX: 660,
  chuteY: 525,
  landStartX: 730,
  landX: 980,
  capR: 44,
};

// Globe capsule stock layout (normalized relative to globe center).
const STOCK_SEEDS = [
  { ox: -0.62, oy: 0.52, r: 0.25, c: 0, rot: -0.4 },
  { ox: -0.18, oy: 0.60, r: 0.26, c: 1, rot: 0.5 },
  { ox: 0.30, oy: 0.58, r: 0.25, c: 2, rot: -0.8 },
  { ox: 0.64, oy: 0.48, r: 0.24, c: 3, rot: 0.2 },
  { ox: -0.52, oy: 0.16, r: 0.24, c: 4, rot: 1.1 },
  { ox: -0.05, oy: 0.22, r: 0.25, c: 3, rot: -0.3 },
  { ox: 0.42, oy: 0.18, r: 0.25, c: 0, rot: 0.9 },
  { ox: -0.36, oy: -0.18, r: 0.24, c: 2, rot: 0.4 },
  { ox: 0.10, oy: -0.14, r: 0.25, c: 4, rot: -1.1 },
  { ox: 0.52, oy: -0.18, r: 0.23, c: 1, rot: 0.3 },
  { ox: -0.18, oy: -0.48, r: 0.23, c: 1, rot: -0.6 },
  { ox: 0.24, oy: -0.46, r: 0.23, c: 3, rot: 0.7 },
  { ox: -0.56, oy: -0.42, r: 0.22, c: 0, rot: 0.2 },
  { ox: 0.02, oy: 0.44, r: 0.22, c: 4, rot: 1.4 },
];

const state = {
  phase: 'idle', // idle | running | revealed
  elapsed: 0,
  index: 0,
  knobHovered: false,
  lastBounce1Fired: false,
  lastBounce2Fired: false,
  lastCrackFired: false,
  stockJostle: 0,
};

const ripples = [];
const sparkles = [];

function easeInOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}
function easeOutBack(t) {
  const c = Math.max(0, Math.min(1, t));
  const s = 1.70158;
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2);
}

function updateLayout() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const compact = width < 680;
  const s = Math.min(width / 1280, height / 720);

  layout.floorY = Math.round(height * (compact ? 0.84 : 0.81));
  layout.mw = Math.round(258 * (compact ? s * 1.18 : Math.max(0.72, s)));
  layout.mh = Math.round(456 * (compact ? s * 1.18 : Math.max(0.72, s)));
  layout.mx = Math.round(compact ? width * 0.42 : width * 0.56);
  layout.knobR = Math.round(layout.mw * 0.195);
  layout.knobX = layout.mx;
  layout.knobY = layout.floorY - layout.mh * 0.36;
  layout.chuteX = layout.mx;
  layout.chuteY = layout.floorY - layout.mh * 0.10;
  layout.capR = Math.round(layout.mw * 0.175);
  layout.landStartX = layout.mx + layout.mw * 0.34;
  layout.landX = Math.min(width - layout.capR * 1.7, layout.mx + layout.mw * 1.24);

  knobBtn.style.setProperty('--knob-x', `${layout.knobX}px`);
  knobBtn.style.setProperty('--knob-y', `${layout.knobY}px`);
  knobBtn.style.setProperty('--knob-size', `${Math.round(layout.knobR * 2.25)}px`);
}

function setCardUI(phaseKey, label, capsule, showPrize) {
  statePill.dataset.phase = phaseKey;
  stateText.textContent = label;
  countText.textContent = `${String(state.index + 1).padStart(2, '0')} / ${String(CAPSULES.length).padStart(2, '0')}`;
  swatch.style.background = `linear-gradient(180deg, ${capsule.top} 0% 50%, ${capsule.bottom} 50% 100%)`;
  prizeName.textContent = showPrize ? capsule.name : 'Mystery Capsule';
  prizeDesc.textContent = showPrize ? capsule.desc : 'Turn knob to dispense · ¥200';
  if (ctaHint) {
    ctaHint.textContent = showPrize ? 'Click the knob to crank again' : 'Click the knob to crank';
  }
}

function spawnRipple(x, y, strength = 1) {
  ripples.push({ x, y, r: 10, maxR: layout.capR * (1.2 + strength * 0.65), alpha: 0.72 });
}

function spawnCrackSparkles(x, y, color) {
  const palette = [color, '#fff6df', '#d95341', '#5a8eb8'];
  for (let i = 0; i < 18; i++) {
    const angle = -Math.PI + (Math.PI * i) / 17 + (Math.random() - 0.5) * 0.25;
    const speed = (65 + Math.random() * 145) * (layout.capR / 44);
    sparkles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      size: 3 + Math.random() * 4.5,
      color: palette[i % palette.length],
      life: 0.55 + Math.random() * 0.45,
      maxLife: 0.95,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 8,
    });
  }
}

function triggerCrank() {
  if (state.phase === 'running' && state.elapsed < 0.85) return;
  if (state.phase === 'revealed') {
    state.index = (state.index + 1) % CAPSULES.length;
  }
  state.phase = 'running';
  state.elapsed = reducedMotion ? TIMING.crackFull : 0;
  state.lastBounce1Fired = false;
  state.lastBounce2Fired = false;
  state.lastCrackFired = false;
  state.stockJostle = 1.0;
  ripples.length = 0;
  sparkles.length = 0;
  const cap = CAPSULES[state.index];
  if (reducedMotion) {
    state.phase = 'revealed';
    setCardUI('reveal', 'Collected', cap, true);
  } else {
    setCardUI('crank', 'Cranking Knob', cap, false);
  }
}

knobBtn.addEventListener('click', triggerCrank);
knobBtn.addEventListener('pointerenter', () => {
  state.knobHovered = true;
});
knobBtn.addEventListener('pointerleave', () => {
  state.knobHovered = false;
});

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCapsuleHalf(x, y, r, color, shade, isTop, rot = 0, showInside = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  if (showInside) {
    // Soft hollow shell interior lining.
    ctx.fillStyle = isTop ? shade : '#dfd7cc';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.99, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer hemisphere dome.
  const startA = isTop ? Math.PI : 0;
  const endA = isTop ? Math.PI * 2 : Math.PI;
  const grad = ctx.createRadialGradient(-r * 0.28, isTop ? -r * 0.36 : r * 0.14, r * 0.08, 0, 0, r * 1.15);
  grad.addColorStop(0, isTop ? '#fff8f9' : '#ffffff');
  grad.addColorStop(0.24, color);
  grad.addColorStop(1, shade);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, startA, endA);
  ctx.closePath();
  ctx.fill();

  // Subtle matte shell rim flange.
  ctx.strokeStyle = 'rgba(38, 30, 24, 0.14)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Equator parting lip highlight.
  ctx.fillStyle = isTop ? 'rgba(255,255,255,0.45)' : 'rgba(218, 206, 192, 0.55)';
  ctx.beginPath();
  ctx.roundRect(-r * 1.01, -2.2, r * 2.02, 4.4, 2);
  ctx.fill();

  // Soft studio highlight crescent (matte satin, never harsh white gloss).
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.beginPath();
  if (isTop) {
    ctx.ellipse(-r * 0.34, -r * 0.42, r * 0.28, r * 0.14, -0.58, 0, Math.PI * 2);
  } else {
    ctx.ellipse(-r * 0.34, r * 0.36, r * 0.24, r * 0.11, 0.52, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.restore();
}

function drawWholeCapsule(x, y, r, cap, rot = 0, scaleX = 1, scaleY = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scaleX, scaleY);
  drawCapsuleHalf(0, 0, r, cap.bottom, '#dfd4c6', false, 0, false);
  drawCapsuleHalf(0, 0, r, cap.top, cap.topShade, true, 0, false);
  ctx.restore();
}

function drawCollectible(x, y, s, kind) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  if (kind === 'daruma') {
    // Crimson lacquered Daruma doll.
    ctx.fillStyle = '#cf3f35';
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a82a23';
    ctx.beginPath();
    ctx.ellipse(0, 21, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cream face cutout.
    ctx.fillStyle = '#f8ead4';
    ctx.beginPath();
    ctx.ellipse(0, -6, 14, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyebrows & one painted wish eye.
    ctx.strokeStyle = '#241c1a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -10);
    ctx.lineTo(-3, -12);
    ctx.moveTo(9, -10);
    ctx.lineTo(3, -12);
    ctx.stroke();
    ctx.fillStyle = '#241c1a';
    ctx.beginPath();
    ctx.arc(-5.5, -5.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#241c1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(5.5, -5.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gold belly stripe.
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 10, 10, 0.3, Math.PI - 0.3);
    ctx.stroke();
  } else if (kind === 'teapot') {
    // Matcha stoneware kyusu teapot.
    ctx.fillStyle = '#6da687';
    ctx.beginPath();
    ctx.ellipse(0, 4, 21, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    // Side handle & spout.
    ctx.fillStyle = '#4e7d64';
    ctx.beginPath();
    ctx.roundRect(14, -4, 15, 7, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(-27, -11);
    ctx.lineTo(-22, -14);
    ctx.lineTo(-14, -7);
    ctx.closePath();
    ctx.fill();
    // Lid & knob.
    ctx.fillStyle = '#8ec2a5';
    ctx.beginPath();
    ctx.ellipse(0, -10, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7cf9c';
    ctx.beginPath();
    ctx.arc(0, -16, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'shiba') {
    // Matte Shiba Inu figurine.
    ctx.fillStyle = '#d98f46';
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.lineTo(-20, -28);
    ctx.lineTo(-4, -19);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -12);
    ctx.lineTo(20, -28);
    ctx.lineTo(4, -19);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e49f59';
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fcf2e3';
    ctx.beginPath();
    ctx.ellipse(0, 7, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dot brows & eyes.
    ctx.fillStyle = '#fcf2e3';
    ctx.beginPath();
    ctx.arc(-6, -9, 2.6, 0, Math.PI * 2);
    ctx.arc(6, -9, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241e1b';
    ctx.beginPath();
    ctx.arc(-7, -3, 2.4, 0, Math.PI * 2);
    ctx.arc(7, -3, 2.4, 0, Math.PI * 2);
    ctx.arc(0, 3, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Red collar.
    ctx.fillStyle = '#d4453a';
    ctx.beginPath();
    ctx.roundRect(-12, 16, 24, 5.5, 3);
    ctx.fill();
  } else if (kind === 'crane') {
    // Folded periwinkle origami crane.
    ctx.fillStyle = '#7394cf';
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.lineTo(-6, 8);
    ctx.lineTo(26, -12);
    ctx.lineTo(4, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9db9e9';
    ctx.beginPath();
    ctx.moveTo(-4, 14);
    ctx.lineTo(14, -22);
    ctx.lineTo(24, -18);
    ctx.lineTo(18, -14);
    ctx.lineTo(12, -16);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#bfd3f5';
    ctx.beginPath();
    ctx.moveTo(-18, -16);
    ctx.lineTo(6, 2);
    ctx.lineTo(-2, 16);
    ctx.closePath();
    ctx.fill();
  } else {
    // Painted Yuzu ceramic bowl.
    ctx.fillStyle = '#f5ede2';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d28463';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f4cb54';
    ctx.beginPath();
    ctx.arc(0, -4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6da36c';
    ctx.beginPath();
    ctx.ellipse(9, -10, 6, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBackground() {
  // Soft warm studio wall gradient.
  const wall = ctx.createRadialGradient(layout.mx, layout.floorY * 0.45, 40, width * 0.56, height * 0.45, width * 0.72);
  wall.addColorStop(0, '#faf5ee');
  wall.addColorStop(0.55, '#eee4d7');
  wall.addColorStop(1, '#dfd2c2');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural wainscoting line & warm tabletop plinth.
  ctx.fillStyle = 'rgba(130, 108, 86, 0.14)';
  ctx.fillRect(0, layout.floorY - 1, width, 1.5);

  const desk = ctx.createLinearGradient(0, layout.floorY, 0, height);
  desk.addColorStop(0, '#d9c8b4');
  desk.addColorStop(0.35, '#ccb79f');
  desk.addColorStop(1, '#b69f84');
  ctx.fillStyle = desk;
  ctx.fillRect(0, layout.floorY, width, height - layout.floorY);

  // Felt landing mat for the dispensed capsule (spans cleanly across both bounces).
  const matW = layout.capR * 5.6;
  const matH = layout.capR * 0.72;
  const matX = layout.landX - matW * 0.62;
  const matY = layout.floorY - matH * 0.25;
  ctx.fillStyle = 'rgba(65, 48, 34, 0.16)';
  roundedRect(matX + 3, matY + 5, matW, matH, matH * 0.5);
  ctx.fill();

  ctx.fillStyle = '#fbf6ee';
  ctx.strokeStyle = 'rgba(158, 128, 102, 0.35)';
  ctx.lineWidth = 1.5;
  roundedRect(matX, matY, matW, matH, matH * 0.5);
  ctx.fill();
  ctx.stroke();

  // Subtle printed mat guide circle.
  ctx.strokeStyle = 'rgba(196, 118, 92, 0.28)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.ellipse(layout.landX, matY + matH * 0.45, layout.capR * 1.15, matH * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawMachine(knobAngle, flapOpen, jostleAmt) {
  const { mx, mw, mh, floorY } = layout;
  const left = mx - mw * 0.5;
  const top = floorY - mh;

  // Ground contact shadow.
  ctx.fillStyle = 'rgba(64, 46, 30, 0.22)';
  ctx.beginPath();
  ctx.ellipse(mx + 6, floorY + 8, mw * 0.58, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Side accent shadow flange.
  ctx.fillStyle = '#c24636';
  roundedRect(left + 6, top + mh * 0.48, mw - 6, mh * 0.52, 20);
  ctx.fill();

  // Lower enamel cabinet body.
  const bodyGrad = ctx.createLinearGradient(left, top + mh * 0.46, left + mw, top + mh * 0.46);
  bodyGrad.addColorStop(0, '#f9f3e9');
  bodyGrad.addColorStop(0.75, '#f2e8da');
  bodyGrad.addColorStop(1, '#e1d3c0');
  ctx.fillStyle = bodyGrad;
  roundedRect(left, top + mh * 0.46, mw, mh * 0.54, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(54, 40, 28, 0.16)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Vermilion upper collar band.
  const collarGrad = ctx.createLinearGradient(left, 0, left + mw, 0);
  collarGrad.addColorStop(0, '#e35c47');
  collarGrad.addColorStop(0.5, '#d94e3c');
  collarGrad.addColorStop(1, '#b83c2c');
  ctx.fillStyle = collarGrad;
  roundedRect(left - 5, top + mh * 0.42, mw + 10, mh * 0.08, 10);
  ctx.fill();

  // Bottom tray plinth base.
  ctx.fillStyle = '#332d29';
  roundedRect(left - 4, floorY - 18, mw + 8, 22, 6);
  ctx.fill();

  // Upper acrylic display globe.
  const globeX = left + 12;
  const globeY = top + 34;
  const globeW = mw - 24;
  const globeH = mh * 0.4;
  ctx.save();
  roundedRect(globeX, globeY, globeW, globeH, 24);
  ctx.fillStyle = 'rgba(232, 240, 242, 0.55)';
  ctx.fill();
  ctx.clip();

  // Subtle back wall interior.
  const innerGrad = ctx.createLinearGradient(globeX, globeY, globeX, globeY + globeH);
  innerGrad.addColorStop(0, '#dfebe8');
  innerGrad.addColorStop(1, '#cbdad8');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(globeX, globeY, globeW, globeH);

  // Stacked matte pastel capsules inside the globe.
  const gx = globeX + globeW * 0.5;
  const gy = globeY + globeH * 0.56;
  for (let i = 0; i < STOCK_SEEDS.length; i++) {
    const seed = STOCK_SEEDS[i];
    const cap = CAPSULES[(seed.c + state.index) % CAPSULES.length];
    const jx = Math.sin(state.elapsed * 22 + i * 2.1) * jostleAmt * 5;
    const jy = Math.cos(state.elapsed * 26 + i * 1.4) * jostleAmt * 4;
    drawWholeCapsule(
      gx + seed.ox * globeW * 0.46 + jx,
      gy + seed.oy * globeH * 0.5 + jy,
      seed.r * globeW * 0.46,
      cap,
      seed.rot + jostleAmt * Math.sin(i + state.elapsed * 18) * 0.25
    );
  }

  // Soft curved glass sheen across the display window.
  const glass = ctx.createLinearGradient(globeX, globeY, globeX + globeW * 0.8, globeY + globeH);
  glass.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
  glass.addColorStop(0.28, 'rgba(255, 255, 255, 0.08)');
  glass.addColorStop(0.75, 'rgba(255, 255, 255, 0.02)');
  glass.addColorStop(1, 'rgba(255, 255, 255, 0.26)');
  ctx.fillStyle = glass;
  ctx.fillRect(globeX, globeY, globeW, globeH);

  // Left vertical softbox reflection bar.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  roundedRect(globeX + 14, globeY + 18, 12, globeH - 36, 6);
  ctx.fill();
  ctx.restore();

  // Globe frame outline.
  ctx.strokeStyle = 'rgba(54, 42, 32, 0.18)';
  ctx.lineWidth = 2;
  roundedRect(globeX, globeY, globeW, globeH, 24);
  ctx.stroke();

  // Top vermilion dome cap with ribbed ridges.
  ctx.fillStyle = collarGrad;
  roundedRect(left + 6, top, mw - 12, 38, 16);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 245, 235, 0.22)';
  roundedRect(left + 22, top + 8, mw - 44, 7, 3.5);
  ctx.fill();

  // Small brass coin slot plate (upper right of front panel).
  const plateX = left + mw * 0.72;
  const plateY = top + mh * 0.54;
  ctx.fillStyle = '#d3b277';
  roundedRect(plateX, plateY, mw * 0.18, mh * 0.12, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 58, 22, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#3b2b14';
  roundedRect(plateX + mw * 0.08, plateY + 10, 4.5, 24, 2);
  ctx.fill();

  // Tiny price badge on upper left of front panel.
  ctx.fillStyle = '#2d2622';
  roundedRect(left + mw * 0.1, plateY + 6, mw * 0.19, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#fbf4ea';
  ctx.font = `700 ${Math.round(mw * 0.055)}px "Inter Var", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('¥200', left + mw * 0.195, plateY + 20.5);

  // Dispensing chute recess.
  const cw = mw * 0.58;
  const ch = mh * 0.16;
  const cx = mx - cw * 0.5;
  const cy = floorY - ch - 28;
  ctx.fillStyle = '#25201e';
  roundedRect(cx, cy, cw, ch, 12);
  ctx.fill();

  // Interior depth bevel of chute.
  ctx.fillStyle = '#151211';
  roundedRect(cx + 8, cy + 10, cw - 16, ch - 18, 8);
  ctx.fill();

  // Pivoting clear acrylic flap door.
  ctx.save();
  ctx.translate(cx + 8, cy + 10);
  const flapH = (ch - 14) * (1 - flapOpen * 0.72);
  ctx.fillStyle = 'rgba(244, 248, 249, 0.24)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.4;
  roundedRect(0, 0, cw - 16, Math.max(8, flapH), 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Circular crank bezel & rotating ribbed knob.
  const { knobX, knobY, knobR } = layout;

  // Torque progress arc while cranking (makes rotation unmistakable in still frames).
  if (state.phase === 'running' && state.elapsed < TIMING.knobDuration + 0.2) {
    const pct = Math.min(1, state.elapsed / TIMING.knobDuration);
    ctx.strokeStyle = 'rgba(217, 78, 60, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(knobX, knobY, knobR + 15, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
    ctx.stroke();

    // Small trailing tick markers.
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.5 + (Math.PI * 2 * i) / 8;
      ctx.fillStyle = i / 8 <= pct ? '#d94e3c' : 'rgba(92, 72, 56, 0.16)';
      ctx.beginPath();
      ctx.arc(knobX + Math.cos(a) * (knobR + 24), knobY + Math.sin(a) * (knobR + 24), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (state.knobHovered || state.phase === 'idle') {
    // Subtle hover/ready directional ring.
    ctx.strokeStyle = state.knobHovered ? 'rgba(217, 78, 60, 0.6)' : 'rgba(130, 102, 78, 0.25)';
    ctx.lineWidth = state.knobHovered ? 2.6 : 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(knobX, knobY, knobR + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Outer recessed chrome plate.
  ctx.fillStyle = '#ddd3c6';
  ctx.beginPath();
  ctx.arc(knobX, knobY, knobR + 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(48, 38, 30, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Rotating knob assembly.
  ctx.save();
  ctx.translate(knobX, knobY);
  ctx.rotate(knobAngle);

  // Drop shadow under handle bar.
  ctx.fillStyle = 'rgba(40, 28, 20, 0.2)';
  roundedRect(-knobR * 0.9 + 3, -knobR * 0.26 + 5, knobR * 1.8, knobR * 0.52, knobR * 0.26);
  ctx.fill();

  // Circular backing disc.
  const discGrad = ctx.createRadialGradient(-knobR * 0.2, -knobR * 0.2, 4, 0, 0, knobR);
  discGrad.addColorStop(0, '#fffaf2');
  discGrad.addColorStop(1, '#dfd2c0');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(0, 0, knobR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(54, 42, 32, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Horizontal ergonomic handle bar with brass end caps.
  const barGrad = ctx.createLinearGradient(0, -knobR * 0.25, 0, knobR * 0.25);
  barGrad.addColorStop(0, '#fef9f2');
  barGrad.addColorStop(0.55, '#e8dccb');
  barGrad.addColorStop(1, '#cbbaa6');
  ctx.fillStyle = barGrad;
  roundedRect(-knobR * 0.88, -knobR * 0.24, knobR * 1.76, knobR * 0.48, knobR * 0.22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(54, 42, 32, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Brass arrow indicator cap at left end of crank bar so angle reads instantaneously.
  ctx.fillStyle = '#c89b52';
  ctx.beginPath();
  ctx.arc(-knobR * 0.62, 0, knobR * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d94e3c';
  ctx.beginPath();
  ctx.arc(knobR * 0.62, 0, knobR * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Center pivot screw cap.
  ctx.fillStyle = '#403833';
  ctx.beginPath();
  ctx.arc(0, 0, knobR * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawActiveCapsule(t) {
  const cap = CAPSULES[state.index];
  const r = layout.capR;
  const floorCapY = layout.floorY - r + 6;
  const startX = layout.mx;
  const startY = layout.chuteY - 4;

  // Before drop starts: capsule peeks cleanly inside the dark chute window.
  if (state.phase === 'idle') {
    const cw = layout.mw * 0.58;
    const ch = layout.mh * 0.16;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(layout.mx - cw * 0.5 + 8, layout.floorY - ch - 18, cw - 16, ch - 18, 8);
    ctx.clip();
    ctx.globalAlpha = 0.85;
    drawWholeCapsule(layout.mx, layout.chuteY - 4, r * 0.62, cap, -0.35);
    ctx.restore();
    return;
  }

  let x = layout.landX;
  let y = floorCapY;
  let rot = 0;
  let scaleX = 1;
  let scaleY = 1;
  let crack = 0;

  if (t < TIMING.dropStart) {
    // Capsule emerging at chute lip.
    const u = t / TIMING.dropStart;
    x = startX + u * 18;
    y = startY + u * 8;
    rot = -0.3 + u * 0.4;
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.75 + u * 0.25);
    drawWholeCapsule(x, y, r * (0.72 + u * 0.28), cap, rot);
    ctx.restore();
    return;
  } else if (t < TIMING.dropLand1) {
    // Drop arc out of chute to first landing contact on left side of felt mat.
    const u = (t - TIMING.dropStart) / (TIMING.dropLand1 - TIMING.dropStart);
    x = startX + (layout.landX * 0.84 - startX) * u;
    const peakY = Math.min(startY, floorCapY - r * 1.15);
    y = (1 - u) * startY + u * floorCapY - Math.sin(u * Math.PI) * (floorCapY - peakY) * 0.45;
    rot = u * 1.9;
  } else if (t < TIMING.dropLand2) {
    // First BIG airy hollow-plastic bounce (Frame 1 lands right here!).
    const u = (t - TIMING.dropLand1) / (TIMING.dropLand2 - TIMING.dropLand1);
    const x0 = startX + (layout.landX * 0.84 - startX);
    const x1 = startX + (layout.landX * 0.94 - startX);
    x = x0 + (x1 - x0) * u;
    const bounceH = r * 2.55;
    y = floorCapY - Math.sin(u * Math.PI) * bounceH;
    rot = 1.9 + u * 2.1;
    // Brief hollow squash right at takeoff & landing.
    const edge = Math.min(u, 1 - u);
    if (edge < 0.14) {
      const sq = (1 - edge / 0.14) * 0.18;
      scaleX = 1 + sq;
      scaleY = 1 - sq;
    } else {
      const stretch = Math.abs(Math.cos(u * Math.PI)) * 0.08;
      scaleX = 1 - stretch * 0.5;
      scaleY = 1 + stretch;
    }
  } else if (t < TIMING.restTime) {
    // Second smaller playful bounce settling on mat center.
    const u = (t - TIMING.dropLand2) / (TIMING.restTime - TIMING.dropLand2);
    const x0 = startX + (layout.landX * 0.94 - startX);
    x = x0 + (layout.landX - x0) * u;
    const bounceH = r * 1.05;
    y = floorCapY - Math.sin(u * Math.PI) * bounceH;
    rot = 4.0 + u * (Math.PI * 2 - 4.0);
    const edge = Math.min(u, 1 - u);
    if (edge < 0.18) {
      const sq = (1 - edge / 0.18) * 0.12;
      scaleX = 1 + sq;
      scaleY = 1 - sq;
    }
  } else {
    // Settled upright on mat, then lid cracks open!
    x = layout.landX;
    y = floorCapY;
    rot = 0;
    if (t >= TIMING.crackStart) {
      const cu = Math.min(1, (t - TIMING.crackStart) / (TIMING.crackFull - TIMING.crackStart));
      crack = easeOutBack(cu);
    }
  }

  // Contact shadow tracking capsule elevation above the mat.
  const heightAbove = Math.max(0, floorCapY - y);
  const shadowScale = Math.max(0.32, 1 - heightAbove / (r * 4.5));
  ctx.fillStyle = `rgba(60, 42, 26, ${(0.24 * shadowScale).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, layout.floorY + 7, r * 0.95 * shadowScale, 8.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (crack <= 0.001) {
    // Motion trail arcs while airborne on bounce 1.
    if (t >= TIMING.dropLand1 && t < TIMING.dropLand2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 102, 78, 0.24)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      const x0 = startX + (layout.landX * 0.78 - startX);
      ctx.moveTo(x0, floorCapY);
      ctx.quadraticCurveTo((x0 + x) * 0.5, y - r * 0.45, x, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    drawWholeCapsule(x, y, r, cap, rot, scaleX, scaleY);
  } else {
    // Subtle luminous reveal glow behind collectible.
    const glow = ctx.createRadialGradient(x, y - r * 0.95, 4, x, y - r * 0.95, r * 1.9);
    glow.addColorStop(0, 'rgba(255, 250, 232, 0.92)');
    glow.addColorStop(0.55, 'rgba(255, 232, 186, 0.32)');
    glow.addColorStop(1, 'rgba(255, 232, 186, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.95, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Lower hemisphere resting on mat (with pale hollow interior rim).
    drawCapsuleHalf(x, y, r, cap.bottom, '#dfd4c6', false, 0, true);

    // Rising miniature collectible figure emerging from the lower shell!
    const rise = crack * r * 1.05;
    const popScale = (r / 44) * (0.72 + crack * 0.46);
    drawCollectible(x, y - rise * 0.88, popScale, cap.kind);

    // Top pastel lid popped upward & tilted back beside the figure!
    const lidX = x + crack * r * 1.02;
    const lidY = y - r * (0.36 + crack * 1.18);
    const lidRot = crack * 1.08;
    drawCapsuleHalf(lidX, lidY, r, cap.top, cap.topShade, true, lidRot, true);

    // Subtle secondary shadow under the lifted lid.
    ctx.fillStyle = 'rgba(60, 42, 26, 0.1)';
    ctx.beginPath();
    ctx.ellipse(lidX, layout.floorY + 7, r * 0.56, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEffects() {
  for (const rip of ripples) {
    ctx.save();
    ctx.strokeStyle = `rgba(196, 108, 84, ${rip.alpha.toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(rip.x, rip.y, rip.r, rip.r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const sp of sparkles) {
    const t = Math.max(0, sp.life / sp.maxLife);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.rot);
    ctx.globalAlpha = t;
    ctx.fillStyle = sp.color;
    const s = sp.size;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.35, -s * 0.35);
    ctx.lineTo(s, 0);
    ctx.lineTo(s * 0.35, s * 0.35);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.35, s * 0.35);
    ctx.lineTo(-s, 0);
    ctx.lineTo(-s * 0.35, -s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function update(dt) {
  if (state.phase === 'running') {
    state.elapsed += dt;
    state.stockJostle = Math.max(0, state.stockJostle - dt * 1.45);

    const cap = CAPSULES[state.index];
    const startX = layout.mx;

    if (!state.lastBounce1Fired && state.elapsed >= TIMING.dropLand1) {
      state.lastBounce1Fired = true;
      spawnRipple(startX + (layout.landX * 0.84 - startX), layout.floorY + 5, 1.15);
      setCardUI('bounce', 'Bouncing · 1 / 2', cap, false);
    }
    if (!state.lastBounce2Fired && state.elapsed >= TIMING.dropLand2) {
      state.lastBounce2Fired = true;
      spawnRipple(startX + (layout.landX * 0.94 - startX), layout.floorY + 5, 0.75);
      setCardUI('bounce', 'Bouncing · 2 / 2', cap, false);
    }
    if (!state.lastCrackFired && state.elapsed >= TIMING.crackStart) {
      state.lastCrackFired = true;
      spawnCrackSparkles(layout.landX, layout.floorY - layout.capR * 1.5, cap.top);
      setCardUI('reveal', 'Capsule Cracked', cap, true);
    }
    if (state.elapsed >= TIMING.crackFull) {
      state.phase = 'revealed';
      setCardUI('reveal', 'Collected', cap, true);
    }
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += dt * layout.capR * 3.8;
    r.alpha -= dt * 1.55;
    if (r.alpha <= 0.01) ripples.splice(i, 1);
  }

  for (let i = sparkles.length - 1; i >= 0; i--) {
    const s = sparkles[i];
    s.life -= dt;
    if (s.life <= 0) {
      sparkles.splice(i, 1);
      continue;
    }
    s.vy += 260 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vrot * dt;
  }
}

function render() {
  drawBackground();

  const knobProgress =
    state.phase === 'running'
      ? easeInOutCubic(Math.min(1, state.elapsed / TIMING.knobDuration))
      : state.phase === 'revealed'
      ? 1
      : 0;
  const knobAngle = knobProgress * Math.PI * 2;

  let flapOpen = 0;
  if (state.phase === 'running' && state.elapsed >= TIMING.chuteOpenStart && state.elapsed <= TIMING.dropLand1 + 0.14) {
    const u = (state.elapsed - TIMING.chuteOpenStart) / (TIMING.dropLand1 + 0.14 - TIMING.chuteOpenStart);
    flapOpen = Math.sin(Math.max(0, Math.min(1, u)) * Math.PI);
  }

  drawMachine(knobAngle, flapOpen, state.stockJostle);
  drawEffects();
  drawActiveCapsule(state.elapsed);
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

window.addEventListener('resize', updateLayout);
updateLayout();
setCardUI('idle', 'Ready to Crank', CAPSULES[0], false);
render();
requestAnimationFrame(loop);
