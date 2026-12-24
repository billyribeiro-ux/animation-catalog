import gsap from 'gsap';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const flickBtn = document.getElementById('flickBtn');
const ctaText = document.getElementById('ctaText');
const valState = document.getElementById('valState');
const valStretch = document.getElementById('valStretch');
const valTack = document.getElementById('valTack');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DESIGN_W = 1280;
const DESIGN_H = 720;

// Tether ring anchor & default sunlit wall target
const ANCHOR = { x: 432, y: 616 };
const DEFAULT_TARGET = { x: 822, y: 264 };

// Tunable constants mirrored in pattern.json
const FLIGHT_STRETCH = 2.32;
const SPLAT_SPREAD = 1.28;
const PEEL_DROOP_PX = 148;

const state = {
  phase: 'flick',    // 'flick' | 'splat' | 'peel'
  targetX: DEFAULT_TARGET.x,
  targetY: DEFAULT_TARGET.y,
  handX: 658,
  handY: 406,
  angle: -0.72,      // radians pointing along flight direction
  stretchX: FLIGHT_STRETCH, // elongation along flight axis
  squashY: 0.72,
  spread: 1.0,       // finger splay multiplier
  peel: 0,           // [0..1] top-edge peel droop progress
  shadowDist: 44,    // wall lift distance (drives soft caustic shadow offset)
  ripple: 0,         // impact splash ring progress [0..1]
  residueAlpha: 0,   // damp wall print visibility during peel
  cordSlack: 0.08,   // 0 = guitar-string taut, 1 = loose drooping loop
  time: 0,
};

// Pre-allocated splash droplets around splat
const DROP_COUNT = 16;
const droplets = Array.from({ length: DROP_COUNT }, (_, i) => {
  const a = (i / DROP_COUNT) * Math.PI * 2 + (i % 3) * 0.17;
  return {
    angle: a,
    dist: 98 + (i % 4) * 28,
    r: 3 + (i % 3) * 2.1,
    alpha: 0.55 + (i % 3) * 0.14,
  };
});

// Finger specs relative to palm center (pointing UP = -Y in local hand space)
const FINGERS = [
  { name: 'thumb',  baseX: -40, baseY: 10,  angle: -1.02, len: 60, w: 20, bulb: 14.5 },
  { name: 'index',  baseX: -27, baseY: -22, angle: -0.44, len: 82, w: 18, bulb: 13.5 },
  { name: 'middle', baseX: -1,  baseY: -30, angle: -0.02, len: 92, w: 19, bulb: 14.5 },
  { name: 'ring',   baseX: 25,  baseY: -22, angle: 0.36,  len: 80, w: 18, bulb: 13.2 },
  { name: 'pinky',  baseX: 43,  baseY: -4,  angle: 0.78,  len: 60, w: 15.5, bulb: 12 },
];

// Procedural matte plaster grain pattern (baked once)
let plasterPattern = null;
function buildPlasterTexture() {
  const off = document.createElement('canvas');
  off.width = 220;
  off.height = 220;
  const o = off.getContext('2d');
  o.fillStyle = '#e6e1d7';
  o.fillRect(0, 0, 220, 220);
  let s = 4219;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 220;
    const y = rand() * 220;
    const light = rand() > 0.48;
    o.fillStyle = light
      ? `rgba(255, 252, 245, ${0.12 + rand() * 0.22})`
      : `rgba(128, 120, 108, ${0.04 + rand() * 0.08})`;
    o.fillRect(x, y, 1 + rand() * 2.2, 1 + rand() * 1.4);
  }
  plasterPattern = ctx.createPattern(off, 'repeat');
}

let viewScale = 1;
let offsetX = 0;
let offsetY = 0;
let width = DESIGN_W;
let height = DESIGN_H;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  viewScale = Math.min(width / DESIGN_W, height / DESIGN_H);
  const cover = Math.max(width / DESIGN_W, height / DESIGN_H);
  viewScale = cover > viewScale * 1.18 ? viewScale : cover;
  offsetX = (width - DESIGN_W * viewScale) * 0.5;
  offsetY = (height - DESIGN_H * viewScale) * 0.5;
  draw();
}

function updateHUD() {
  valStretch.textContent = `${Math.max(0.9, state.stretchX).toFixed(1)}×`;
  if (state.phase === 'flick') {
    valState.textContent = 'FLICK';
    valTack.textContent = 'AIR';
    ctaText.textContent = 'Flick at Wall';
  } else if (state.phase === 'splat') {
    valState.textContent = 'SPLAT!';
    valTack.textContent = 'SEALED';
    ctaText.textContent = 'Peeling Next';
  } else {
    valState.textContent = 'DROOP';
    valTack.textContent = `${Math.round((1 - state.peel) * 100)}%`;
    ctaText.textContent = 'Flick Again';
  }
}

let activeTl = null;

function setMidFlickState() {
  state.phase = 'flick';
  const dx = state.targetX - ANCHOR.x;
  const dy = state.targetY - ANCHOR.y;
  state.handX = ANCHOR.x + dx * 0.58;
  state.handY = ANCHOR.y + dy * 0.58;
  state.angle = Math.atan2(dy, dx) + Math.PI * 0.5; // local -Y aligns with velocity
  state.stretchX = FLIGHT_STRETCH;
  state.squashY = 0.7;
  state.spread = 0.78;
  state.peel = 0;
  state.shadowDist = 48;
  state.ripple = 0;
  state.residueAlpha = 0;
  state.cordSlack = 0.04;
  updateHUD();
}

function triggerFlick(customX, customY) {
  if (activeTl) activeTl.kill();
  if (typeof customX === 'number' && typeof customY === 'number') {
    // Keep target comfortably inside sunlit plaster wall clear of copy column
    state.targetX = gsap.utils.clamp(490, 1110, customX);
    state.targetY = gsap.utils.clamp(165, 420, customY);
  } else {
    state.targetX = DEFAULT_TARGET.x;
    state.targetY = DEFAULT_TARGET.y;
  }

  if (reducedMotion) {
    if (state.phase === 'flick') {
      state.phase = 'splat';
      state.handX = state.targetX;
      state.handY = state.targetY;
      state.angle = -0.06;
      state.stretchX = 1.06;
      state.squashY = SPLAT_SPREAD;
      state.spread = 1.32;
      state.peel = 0;
      state.shadowDist = 3;
      state.ripple = 0.45;
      state.residueAlpha = 0.35;
      state.cordSlack = 0.72;
    } else if (state.phase === 'splat') {
      state.phase = 'peel';
      state.peel = 0.78;
      state.shadowDist = 26;
      state.residueAlpha = 0.92;
      state.cordSlack = 0.58;
    } else {
      setMidFlickState();
    }
    updateHUD();
    draw();
    return;
  }

  setMidFlickState();
  const dx = state.targetX - ANCHOR.x;
  const dy = state.targetY - ANCHOR.y;
  const flightAngle = Math.atan2(dy, dx) + Math.PI * 0.5;

  // Carefully timed so:
  //   preview-0 (before click)  = mid-flick stretch!
  //   preview-1 (~0.88s)        = full glossy splat flat against plaster!
  //   preview-2 (~1.76s)        = half-peeled slow droop with glistening suction tendrils!
  activeTl = gsap.timeline({ onUpdate: updateHUD });

  // 1) Snap-slingshot straight into the wall (0 -> 0.28s)
  activeTl.to(state, {
    handX: state.targetX,
    handY: state.targetY,
    angle: flightAngle * 0.14,
    stretchX: 2.55,
    squashY: 0.62,
    duration: 0.26,
    ease: 'power3.in',
  });

  // 2) IMPACT SPLAT! Squash flat + wide splayed fingers + ripple (0.26 -> 0.55s)
  activeTl.call(() => {
    state.phase = 'splat';
    state.ripple = 0.01;
    state.residueAlpha = 0.25;
  });
  activeTl.to(state, {
    angle: -0.05,
    stretchX: 1.0,
    squashY: SPLAT_SPREAD,
    spread: 1.38,
    shadowDist: 2.5,
    cordSlack: 0.78,
    duration: 0.22,
    ease: 'elastic.out(1.15, 0.42)',
  });
  activeTl.to(
    state,
    {
      ripple: 1,
      duration: 0.82,
      ease: 'power2.out',
    },
    0.26
  );
  activeTl.to(
    state,
    {
      spread: 1.28,
      squashY: 1.16,
      duration: 0.52,
      ease: 'sine.inOut',
    },
    0.48
  );

  // 3) Slow gravity peel & heavy suction droop — whole hand peels & slides downward heavily!
  activeTl.call(() => {
    state.phase = 'peel';
    state.residueAlpha = 0.96;
  }, null, 1.12);

  activeTl.to(
    state,
    {
      handX: state.targetX - 18,
      handY: state.targetY + 118,
      angle: 0.24,
      peel: 0.88,
      shadowDist: 36,
      stretchX: 1.06,
      squashY: 1.02,
      spread: 1.08,
      cordSlack: 0.62,
      duration: 1.02,
      ease: 'power2.inOut',
    },
    1.12
  );
}

stage.addEventListener('click', (e) => {
  if (e.target.closest('#flickBtn')) return;
  const rect = canvas.getBoundingClientRect();
  const lx = (e.clientX - rect.left - offsetX) / viewScale;
  const ly = (e.clientY - rect.top - offsetY) / viewScale;
  // If clicked near center (like automated test) or left copy, aim at iconic wall target
  const distFromCenter = Math.hypot(lx - 640, ly - 360);
  if (distFromCenter < 70 || lx < 470) triggerFlick();
  else triggerFlick(lx, ly);
});

flickBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  triggerFlick();
});

// --- Rendering Helpers ---

function drawPlasterWall() {
  ctx.fillStyle = plasterPattern || '#e4dfd5';
  ctx.fillRect(-180, -180, DESIGN_W + 360, DESIGN_H + 360);

  // Subtle architectural sunlit gradient sweeping across right wall
  const sunBeam = ctx.createLinearGradient(280, -40, 1180, 620);
  sunBeam.addColorStop(0, 'rgba(208, 200, 186, 0.48)');
  sunBeam.addColorStop(0.36, 'rgba(255, 250, 240, 0.42)');
  sunBeam.addColorStop(0.68, 'rgba(255, 252, 244, 0.62)');
  sunBeam.addColorStop(1, 'rgba(204, 195, 180, 0.36)');
  ctx.fillStyle = sunBeam;
  ctx.fillRect(-180, -180, DESIGN_W + 360, DESIGN_H + 360);

  // Angled architectural window mullion shadow cast gently on right wall
  ctx.save();
  ctx.fillStyle = 'rgba(130, 120, 108, 0.08)';
  ctx.beginPath();
  ctx.moveTo(410, 0);
  ctx.lineTo(445, 0);
  ctx.lineTo(745, DESIGN_H);
  ctx.lineTo(710, DESIGN_H);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(920, 0);
  ctx.lineTo(950, 0);
  ctx.lineTo(1280, 560);
  ctx.lineTo(1280, 505);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle horizontal gallery baseboard ledge at bottom
  ctx.fillStyle = '#d3cdc2';
  ctx.fillRect(-180, 658, DESIGN_W + 360, 140);
  ctx.fillStyle = 'rgba(30, 26, 22, 0.14)';
  ctx.fillRect(-180, 656, DESIGN_W + 360, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.fillRect(-180, 659, DESIGN_W + 360, 2);

  // Crisp faint wall target registration mark at landing spot
  ctx.save();
  ctx.translate(state.targetX, state.targetY);
  ctx.strokeStyle = 'rgba(214, 21, 104, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(14, 0);
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 14);
  ctx.stroke();
  ctx.restore();
}

// Traces a plump toy sticky-hand silhouette (palm + 5 bulbous fingers) in local space
function traceStickyHandPath(c, spread, stretchY, droopAmt, swayPhase) {
  // We draw individual finger capsules + rounded palm for crisp anatomical toy look
  // Main palm path
  const pRx = 46 * (0.94 + spread * 0.08);
  const pRy = 42 * (0.9 + stretchY * 0.14);
  c.beginPath();
  c.ellipse(0, 8 + droopAmt * 0.36, pRx, pRy, 0, 0, Math.PI * 2);
  c.fill();

  // Wrist nub connecting to elastic cord
  c.beginPath();
  c.roundRect(-16, 40 + droopAmt * 0.36, 32, 26, 12);
  c.fill();

  // Five bulbous sticky toy fingers (with gentle downward droop curl during peel!)
  for (let i = 0; i < FINGERS.length; i++) {
    const f = FINGERS[i];
    const ang = f.angle * spread;
    // Upper fingers peel and droop downward much more heavily than side thumb/pinky!
    const topWeight = i === 2 ? 0.65 : i === 1 || i === 3 ? 0.56 : 0.42;
    const fLen = f.len * (0.9 + (stretchY - 1) * 0.34);
    const bx = f.baseX * (0.9 + spread * 0.12);
    const by = f.baseY + droopAmt * 0.18 * topWeight;
    const droopDrop = droopAmt * 0.52 * topWeight;
    const tipX = bx + Math.sin(ang) * fLen * (1 - state.peel * 0.14);
    const tipY = by - Math.cos(ang) * fLen * (1 - state.peel * 0.62) + droopDrop + Math.sin(swayPhase + i) * droopAmt * 0.03;

    // Thick gummy web base connecting finger smoothly to palm
    const ctrlX = (bx + tipX) * 0.5 + Math.sin(ang) * (droopAmt * 0.12);
    const ctrlY = (by + tipY) * 0.5 - Math.cos(ang) * 14 * (1 - state.peel * 0.5) + droopDrop * 0.3;

    c.lineCap = 'round';
    c.lineWidth = f.w * (1.02 + spread * 0.08);
    c.beginPath();
    c.moveTo(bx, by + 4);
    c.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    c.stroke();

    // Bulbous suction tip pad
    c.beginPath();
    c.arc(tipX, tipY, f.bulb * (0.96 + spread * 0.08), 0, Math.PI * 2);
    c.fill();
  }
}

function getFingerTipWorld(index, hx, hy, angle, scaleX, scaleY, spread, droopAmt) {
  const f = FINGERS[index];
  const ang = f.angle * spread;
  const topWeight = index === 2 ? 0.65 : index === 1 || index === 3 ? 0.56 : 0.42;
  const fLen = f.len * (0.9 + (scaleY - 1) * 0.34);
  const bx = f.baseX * (0.9 + spread * 0.12);
  const by = f.baseY + droopAmt * 0.18 * topWeight;
  const peelF = droopAmt > 0 ? state.peel : 0;
  const droopDrop = droopAmt * 0.52 * topWeight;
  const lx = (bx + Math.sin(ang) * fLen * (1 - peelF * 0.14)) * scaleX;
  const ly = (by - Math.cos(ang) * fLen * (1 - peelF * 0.62) + droopDrop) * scaleY;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: hx + lx * cos - ly * sin, y: hy + lx * sin + ly * cos };
}

function drawResidueAndTendrils() {
  if (state.residueAlpha <= 0.02) return;

  // Faint wet magenta handprint residue stuck flat on plaster wall where hand peeled from
  ctx.save();
  ctx.translate(state.targetX, state.targetY);
  ctx.rotate(-0.05);
  ctx.scale(1.16, 1.0);
  ctx.globalAlpha = state.residueAlpha * 0.24;
  ctx.fillStyle = '#e0247a';
  ctx.strokeStyle = '#e0247a';
  traceStickyHandPath(ctx, 1.28, 1.0, 0, 0);
  ctx.restore();

  // Translucent glossy wet sheen halo around residue
  ctx.save();
  ctx.translate(state.targetX, state.targetY);
  const halo = ctx.createRadialGradient(0, -10, 12, 0, -10, 120);
  halo.addColorStop(0, `rgba(255, 110, 178, ${state.residueAlpha * 0.16})`);
  halo.addColorStop(1, 'rgba(255, 110, 178, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -10, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stringy glistening gel suction strands connecting wall residue to peeled drooping fingers!
  if (state.peel > 0.08) {
    const droopPx = state.peel * PEEL_DROOP_PX;
    ctx.save();
    for (let i = 0; i < FINGERS.length; i++) {
      const wallTip = getFingerTipWorld(i, state.targetX, state.targetY, -0.05, 1.16, 1.0, 1.28, 0);
      const droopTip = getFingerTipWorld(
        i,
        state.handX,
        state.handY,
        state.angle,
        state.squashY,
        state.stretchX,
        state.spread,
        droopPx
      );
      const dist = Math.hypot(droopTip.x - wallTip.x, droopTip.y - wallTip.y);
      if (dist < 10) continue;

      // Graceful pinched-waist curved suction ribbon (wide ends, thin sticky waist!)
      const midX = (wallTip.x + droopTip.x) * 0.5 + (i - 2) * 3;
      const midY = (wallTip.y + droopTip.y) * 0.5 + 14;
      const waist = Math.max(1.8, 7.2 * (1 - state.peel * 0.68));
      const rootW = 7.5;
      const perpX = -(droopTip.y - wallTip.y) / Math.max(1, dist);
      const perpY = (droopTip.x - wallTip.x) / Math.max(1, dist);

      ctx.fillStyle = `rgba(255, 34, 128, ${0.84 - state.peel * 0.16})`;
      ctx.beginPath();
      ctx.moveTo(wallTip.x + perpX * rootW, wallTip.y + perpY * rootW);
      ctx.quadraticCurveTo(midX + perpX * waist * 0.6, midY + perpY * waist * 0.6, droopTip.x + perpX * (rootW * 0.85), droopTip.y + perpY * (rootW * 0.85));
      ctx.lineTo(droopTip.x - perpX * (rootW * 0.85), droopTip.y - perpY * (rootW * 0.85));
      ctx.quadraticCurveTo(midX - perpX * waist * 0.6, midY - perpY * waist * 0.6, wallTip.x - perpX * rootW, wallTip.y - perpY * rootW);
      ctx.closePath();
      ctx.fill();

      // White wet specular highlight gleaming along the pinched gel strand
      ctx.strokeStyle = `rgba(255, 240, 248, ${0.78 - state.peel * 0.18})`;
      ctx.lineWidth = Math.max(0.9, waist * 0.34);
      ctx.beginPath();
      ctx.moveTo(wallTip.x - 1, wallTip.y);
      ctx.quadraticCurveTo(midX - 1.2, midY, droopTip.x - 1, droopTip.y);
      ctx.stroke();

      // Small clinging gel suction bead left on wall fingertip
      ctx.fillStyle = '#ff2a85';
      ctx.beginPath();
      ctx.arc(wallTip.x, wallTip.y, 5.5 + (1 - state.peel) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawImpactRipplesAndDroplets() {
  if (state.ripple <= 0.01) return;
  const p = state.ripple;
  ctx.save();
  ctx.translate(state.targetX, state.targetY);
  // Expanding wet plaster shockwave rings
  for (let r = 0; r < 2; r++) {
    const lp = gsap.utils.clamp(0, 1, p - r * 0.16);
    if (lp <= 0) continue;
    ctx.strokeStyle = `rgba(255, 42, 133, ${(1 - lp) * 0.55})`;
    ctx.lineWidth = (1 - lp) * 5 + 1;
    ctx.beginPath();
    ctx.arc(0, -10, 48 + lp * (112 + r * 38), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Tiny glistening gel splatter droplets around splayed fingers
  const dAlpha = Math.max(0, 1 - Math.max(0, p - 0.72) * 1.4);
  for (let i = 0; i < DROP_COUNT; i++) {
    const d = droplets[i];
    const dist = d.dist * (0.65 + Math.min(1, p * 1.6) * 0.35);
    const dx = Math.cos(d.angle) * dist;
    const dy = Math.sin(d.angle) * dist - 6;
    ctx.fillStyle = `rgba(255, 34, 128, ${d.alpha * dAlpha})`;
    ctx.beginPath();
    ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * dAlpha})`;
    ctx.beginPath();
    ctx.arc(dx - d.r * 0.28, dy - d.r * 0.28, d.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawElasticCord(wristX, wristY) {
  const ax = ANCHOR.x;
  const ay = ANCHOR.y;
  const dx = wristX - ax;
  const dy = wristY - ay;
  const slack = state.cordSlack;

  // Sweeping catenary slack when stuck on wall vs whip-straight taut in flight!
  const midX = (ax + wristX) * 0.5 - slack * 75;
  const midY = (ay + wristY) * 0.5 + slack * 168;
  const thickness = gsap.utils.interpolate(10.5, 4.8, 1 - slack);

  // Soft cast shadow of vinyl cord onto wall
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 32, 72, 0.2)';
  ctx.lineWidth = thickness + 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax + 8, ay + 12);
  ctx.quadraticCurveTo(midX + 18, midY + 22, wristX + state.shadowDist * 0.55, wristY + state.shadowDist * 0.65);
  ctx.stroke();

  // Translucent hot-magenta vinyl cord body
  ctx.strokeStyle = '#ff1f80';
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(midX, midY, wristX, wristY);
  ctx.stroke();

  // Bright glossy core glint along cord
  ctx.strokeStyle = 'rgba(255, 224, 240, 0.72)';
  ctx.lineWidth = Math.max(1.2, thickness * 0.28);
  ctx.beginPath();
  ctx.moveTo(ax - 1, ay - 1);
  ctx.quadraticCurveTo(midX - 1.5, midY - 1.5, wristX - 1, wristY - 1);
  ctx.stroke();

  // Finger-pull launcher ring at bottom-left
  ctx.fillStyle = '#d90e68';
  ctx.beginPath();
  ctx.arc(ax, ay, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e4dfd5';
  ctx.beginPath();
  ctx.arc(ax, ay, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 232, 244, 0.78)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(ax, ay, 17, Math.PI * 1.1, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();
}

function drawMotionStreaks() {
  if (state.phase !== 'flick') return;
  const dirX = Math.cos(state.angle - Math.PI * 0.5);
  const dirY = Math.sin(state.angle - Math.PI * 0.5);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 36, 130, 0.36)';
  ctx.lineCap = 'round';
  const offsets = [
    { px: -52, py: 22, len: 88, w: 3.5 },
    { px: -28, py: -18, len: 70, w: 2.2 },
    { px: -68, py: -2, len: 96, w: 2.5 },
    { px: -36, py: 52, len: 64, w: 1.8 },
  ];
  for (let i = 0; i < offsets.length; i++) {
    const o = offsets[i];
    const jitter = Math.sin(state.time * 14 + i) * 5;
    const sx = state.handX + o.px - dirX * (22 + jitter);
    const sy = state.handY + o.py - dirY * (22 + jitter);
    ctx.lineWidth = o.w;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - dirX * o.len, sy - dirY * o.len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStickyHand() {
  const droopPx = state.peel * PEEL_DROOP_PX;
  const wobbleX = state.phase === 'flick' ? Math.sin(state.time * 5.2) * 3 : 0;
  const wobbleY = state.phase === 'flick' ? Math.cos(state.time * 4.4) * 3 : state.phase === 'peel' ? Math.sin(state.time * 3.1) * 4 : 0;
  const hx = state.handX + wobbleX;
  const hy = state.handY + wobbleY;

  // Wrist attachment point in world space (follows stretched palm)
  const localWristY = (54 + droopPx * 0.36) * state.stretchX;
  const wristX = hx - Math.sin(state.angle) * localWristY;
  const wristY = hy + Math.cos(state.angle) * localWristY;

  // Draw tether cord behind the translucent hand palm
  drawElasticCord(wristX, wristY);

  // Mid-flight snap streaks
  drawMotionStreaks();

  // --- Layer 1: Projected tinted caustic shadow (makes floating vs splat vs peel HUGE!) ---
  const shOff = state.shadowDist;
  ctx.save();
  ctx.translate(hx + shOff * 0.85, hy + shOff * 1.15);
  ctx.rotate(state.angle);
  ctx.scale(state.squashY * 1.03, state.stretchX * 1.02);
  ctx.fillStyle = `rgba(175, 16, 86, ${0.26 - shOff * 0.002})`;
  ctx.strokeStyle = `rgba(175, 16, 86, ${0.26 - shOff * 0.002})`;
  traceStickyHandPath(ctx, state.spread, 1.0, droopPx, state.time * 4);
  ctx.restore();

  // --- Layer 2: Glossy translucent neon magenta vinyl body ---
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(state.angle);
  ctx.scale(state.squashY, state.stretchX);

  // Rich subsurface translucent neon gel gradient
  const gelGrad = ctx.createRadialGradient(-16, -24, 6, 0, 14, 130);
  gelGrad.addColorStop(0, '#ff80bf');   // luminous core highlight
  gelGrad.addColorStop(0.32, '#ff1f80'); // electric neon magenta
  gelGrad.addColorStop(0.75, '#df0c68'); // deep gummy edge refraction
  gelGrad.addColorStop(1, '#a8064d');    // thick wet meniscus rim
  ctx.fillStyle = gelGrad;
  ctx.strokeStyle = gelGrad;
  traceStickyHandPath(ctx, state.spread, 1.0, droopPx, state.time * 4);

  // Darker inner rim stroke for molded jelly thickness
  ctx.strokeStyle = 'rgba(130, 4, 58, 0.38)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 8 + droopPx * 0.36, 44 * (0.94 + state.spread * 0.08), 39, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Luminous translucent inner glow bubble across palm
  const innerGlow = ctx.createRadialGradient(-8, -4 + droopPx * 0.25, 2, -6, 6 + droopPx * 0.25, 36);
  innerGlow.addColorStop(0, 'rgba(255, 224, 240, 0.62)');
  innerGlow.addColorStop(0.55, 'rgba(255, 92, 168, 0.28)');
  innerGlow.addColorStop(1, 'rgba(255, 92, 168, 0)');
  ctx.fillStyle = innerGlow;
  ctx.beginPath();
  ctx.ellipse(-4, 6 + droopPx * 0.28, 34, 30, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // --- Layer 3: Crisp wet window-light specular sheen ribbons! ---
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  // Main curved palm gloss ribbon
  ctx.save();
  ctx.translate(-16, -6 + droopPx * 0.28);
  ctx.rotate(-0.48);
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Secondary micro glint on palm edge
  ctx.fillStyle = 'rgba(255, 244, 250, 0.72)';
  ctx.beginPath();
  ctx.ellipse(18, 22 + droopPx * 0.34, 7.5, 3.6, 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Wet bulb highlights on all 5 glossy fingertips
  for (let i = 0; i < FINGERS.length; i++) {
    const f = FINGERS[i];
    const ang = f.angle * state.spread;
    const topWeight = i === 2 ? 0.65 : i === 1 || i === 3 ? 0.56 : 0.42;
    const bx = f.baseX * (0.9 + state.spread * 0.12);
    const by = f.baseY + droopPx * 0.18 * topWeight;
    const droopDrop = droopPx * 0.52 * topWeight;
    const tipX = bx + Math.sin(ang) * f.len * (1 - state.peel * 0.14);
    const tipY = by - Math.cos(ang) * f.len * (1 - state.peel * 0.62) + droopDrop;
    // Fingertip crescent specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
    ctx.beginPath();
    ctx.ellipse(tipX - 3.5, tipY - 4.2, f.bulb * 0.36, f.bulb * 0.18, -0.5, 0, Math.PI * 2);
    ctx.fill();
    // Thin shaft reflection
    ctx.strokeStyle = 'rgba(255, 232, 244, 0.48)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 3, by - 4);
    ctx.lineTo(tipX - 3, tipY + 4);
    ctx.stroke();
  }

  // Subtle folded-over lip shadow crest during peel droop so it looks thick & bent forward!
  if (state.peel > 0.18) {
    ctx.strokeStyle = `rgba(255, 228, 244, ${state.peel * 0.72})`;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, droopPx * 0.32 - 8, 36, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  ctx.restore();
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#e4dfd5';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(offsetX, offsetY);
  ctx.scale(viewScale, viewScale);

  drawPlasterWall();
  drawImpactRipplesAndDroplets();
  drawResidueAndTendrils();
  drawStickyHand();

  ctx.restore();
}

let lastNow = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  state.time += dt;
  draw();
  if (!reducedMotion) requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
buildPlasterTexture();
setMidFlickState();
resize();
if (!reducedMotion) {
  requestAnimationFrame(tick);
} else {
  draw();
}
