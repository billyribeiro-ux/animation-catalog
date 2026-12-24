const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const bagHit = document.getElementById('bag-hit');

const stateDot = document.getElementById('state-dot');
const stateLabel = document.getElementById('state-label');
const extVal = document.getElementById('ext-val');
const ringVal = document.getElementById('ring-val');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const COILS = 13;
const JAB_DURATION = 2.05; // Full sequence: crunch -> jab hold -> ringing recoil -> settle

let W = 1280;
let H = 720;
let dpr = 1;
let floorY = 602;

// Anchor socket (left mount tracking lazily)
const anchor = { x: 250, y: 432, baseX: 250, baseY: 432 };
const pointer = { x: 465, y: 432, active: false };
const glove = { x: 455, y: 432, aimX: 890, aimY: 430, angle: 0, squash: 0 };

// Target pad mounted on right stanchion
const target = {
  x: 892,
  y: 430,
  radius: 84,
  angle: 0,
  angularVel: 0,
  shiftX: 0,
  shiftVel: 0,
  dent: 0,
  hitFlash: 0,
  hitHistory: [],
};

// Active jab timeline
const jab = {
  active: false,
  elapsed: 0,
  startX: 455,
  startY: 432,
  endX: 822,
  endY: 430,
  hitBag: true,
  impactFired: false,
  phase: 'coiled', // 'coiled' | 'jab' | 'recoil'
  whipAmp: 0,
  blur: 0,
};

const ghosts = [];
const sparks = [];
const chalk = [];
const shockwaves = [];

let time = 0;
let lastFrame = 0;
let lastHudKey = '';

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  floorY = Math.round(H * 0.84);
  anchor.baseX = Math.round(Math.max(120, W * 0.19));
  anchor.baseY = Math.round(H * 0.61);
  if (!pointer.active) {
    anchor.x = anchor.baseX;
    anchor.y = anchor.baseY;
  }

  target.x = Math.round(Math.min(W - 150, W * 0.705));
  target.y = Math.round(H * 0.60);
  target.radius = Math.round(Math.min(92, Math.max(62, W * 0.068)));

  bagHit.style.left = `${target.x}px`;
  bagHit.style.top = `${target.y}px`;
  const hitSize = Math.round(target.radius * 2.15);
  bagHit.style.width = `${hitSize}px`;
  bagHit.style.height = `${hitSize}px`;

  if (!jab.active) {
    glove.x = anchor.baseX + Math.round(Math.min(210, W * 0.165));
    glove.y = anchor.baseY - 4;
    glove.aimX = target.x;
    glove.aimY = target.y;
  }
}

function spawnImpact(x, y, nx, ny) {
  shockwaves.push({ x, y, r: 14, maxR: 150, alpha: 0.9 });
  // Chalk dust puffs
  for (let i = 0; i < 18; i++) {
    const spread = (Math.random() - 0.5) * 2.1;
    const speed = 70 + Math.random() * 230;
    const baseAng = Math.atan2(ny, nx) + spread;
    chalk.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 28,
      vx: Math.cos(baseAng) * speed,
      vy: Math.sin(baseAng) * speed - 40,
      r: 5 + Math.random() * 14,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.55,
    });
  }
  // Brass spark flecks
  for (let i = 0; i < 12; i++) {
    const ang = (Math.random() - 0.5) * Math.PI * 1.4;
    const speed = 150 + Math.random() * 280;
    sparks.push({
      x,
      y,
      vx: Math.cos(ang) * speed * (Math.random() > 0.3 ? 1 : -0.6),
      vy: Math.sin(ang) * speed,
      life: 0,
      maxLife: 0.32 + Math.random() * 0.28,
    });
  }
}

function fireJab(clientX, clientY, fromBag = false) {
  const dx = clientX - anchor.x;
  const dy = clientY - anchor.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  const isBag = fromBag || Math.hypot(clientX - target.x, clientY - target.y) < target.radius * 1.2;
  const endX = isBag ? target.x - target.radius * 0.82 : clientX - nx * 24;
  const endY = isBag ? target.y : clientY - ny * 24;

  jab.active = true;
  jab.elapsed = 0;
  jab.startX = glove.x;
  jab.startY = glove.y;
  jab.endX = endX;
  jab.endY = endY;
  jab.hitBag = isBag;
  jab.impactFired = false;
  ghosts.length = 0;
}

stage.addEventListener('pointermove', (e) => {
  pointer.active = true;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});

stage.addEventListener('pointerdown', (e) => {
  if (e.target === bagHit) return;
  fireJab(e.clientX, e.clientY, false);
});

bagHit.addEventListener('click', (e) => {
  e.stopPropagation();
  fireJab(target.x, target.y, true);
});

window.addEventListener('resize', layout);

function easeOutExpo(t) {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function step(dt) {
  time += dt;

  // Lazy cursor tracking for the spring ferrule anchor
  if (pointer.active) {
    const desiredAx = anchor.baseX + (pointer.x - W * 0.5) * 0.14;
    const desiredAy = anchor.baseY + (pointer.y - H * 0.55) * 0.24;
    const lerp = 1 - Math.exp(-5.5 * dt);
    anchor.x += (desiredAx - anchor.x) * lerp;
    anchor.y += (desiredAy - anchor.y) * lerp;
  }

  let extRatio = 0;
  if (jab.active) {
    jab.elapsed += dt;
    const t = jab.elapsed;

    const restX = anchor.x + Math.min(210, W * 0.165);
    const restY = anchor.y - 4;
    const reachX = jab.endX - restX;
    const reachY = jab.endY - restY;

    if (t < 0.08) {
      // Tight anticipation crunch
      const p = t / 0.08;
      glove.x = jab.startX - Math.sin(p * Math.PI * 0.5) * 32;
      glove.y = jab.startY + 4 * p;
      glove.squash = -0.12 * p;
      jab.phase = 'coiled';
      jab.whipAmp = 0;
      jab.blur = 0;
      extRatio = 0;
    } else if (t < 0.24) {
      // Explosive forward jab launch
      const p = easeOutExpo((t - 0.08) / 0.16);
      glove.x = jab.startX - 32 + (jab.endX - (jab.startX - 32)) * p;
      glove.y = jab.startY + (jab.endY - jab.startY) * p;
      glove.squash = 0.08 * (1 - p);
      jab.phase = 'jab';
      jab.blur = 0.9;
      jab.whipAmp = 6 * (1 - p);
      extRatio = p;

      // Record rich ghost trail for jab blur
      ghosts.push({ x: glove.x, y: glove.y, angle: glove.angle, life: 0.26, maxLife: 0.26 });
    } else if (t < 0.48) {
      // Full-extension impact hold so the jab reads unmistakably with blur
      if (!jab.impactFired) {
        jab.impactFired = true;
        if (jab.hitBag) {
          target.angularVel = -8.6;
          target.shiftVel = 520;
          target.dent = 1.0;
          target.hitFlash = 1.0;
          spawnImpact(target.x - target.radius * 0.85, target.y, -1, 0);
        } else {
          spawnImpact(jab.endX + 26, jab.endY, 1, 0);
        }
        // Populate crisp stretched blur trail behind apex
        for (let i = 1; i <= 5; i++) {
          const f = i * 0.11;
          ghosts.push({
            x: jab.endX - reachX * f,
            y: jab.endY - reachY * f,
            angle: 0,
            life: 0.34,
            maxLife: 0.34,
          });
        }
      }
      const jitter = Math.sin((t - 0.24) * 90) * 3.5;
      glove.x = jab.endX + jitter;
      glove.y = jab.endY + Math.cos((t - 0.24) * 75) * 2;
      glove.squash = 0.24 * (1 - (t - 0.24) / 0.24);
      jab.phase = 'jab';
      jab.blur = 1.0;
      jab.whipAmp = Math.sin((t - 0.24) * 45) * 14;
      extRatio = 1.0;
    } else if (t < JAB_DURATION) {
      // Dramatic ringing recoil oscillation!
      const rt = t - 0.48;
      const decay = Math.exp(-rt * 1.45);
      const axialOsc = Math.cos(rt * 8.4) * decay;
      const whipOsc = Math.sin(rt * 13.8) * decay;

      glove.x = restX + reachX * (0.28 * decay + axialOsc * 0.48);
      glove.y = restY + reachY * 0.12 * decay + whipOsc * 64;
      glove.angle = whipOsc * 0.4;
      glove.squash = -0.07 * axialOsc;
      jab.phase = 'recoil';
      jab.whipAmp = whipOsc * 56;
      jab.blur = Math.max(0, decay * 0.48);
      extRatio = Math.max(0, (glove.x - restX) / Math.max(1, reachX));
    } else {
      jab.active = false;
      jab.phase = 'coiled';
      jab.whipAmp = 0;
      jab.blur = 0;
      glove.angle = 0;
      glove.squash = 0;
    }
  } else {
    // Coiled ready state with subtle alive breathing
    const restX = anchor.x + Math.min(210, W * 0.165);
    const restY = anchor.y - 4 + (REDUCED ? 0 : Math.sin(time * 2.1) * 3.5);
    const lerp = 1 - Math.exp(-7 * dt);
    glove.x += (restX - glove.x) * lerp;
    glove.y += (restY - glove.y) * lerp;
    glove.angle += ((REDUCED ? 0 : Math.sin(time * 2.1) * 0.025) - glove.angle) * lerp;
    glove.squash *= 0.85;
    jab.phase = 'coiled';
    jab.whipAmp *= 0.85;
    extRatio = 0;
  }

  // Target pad damped rotational + translational spring physics
  const kAng = 68;
  const cAng = 4.2;
  target.angularVel += (-kAng * target.angle - cAng * target.angularVel) * dt;
  target.angle = Math.max(-0.36, Math.min(0.36, target.angle + target.angularVel * dt));

  const kShift = 82;
  const cShift = 5.4;
  target.shiftVel += (-kShift * target.shiftX - cShift * target.shiftVel) * dt;
  target.shiftX = Math.max(-18, Math.min(34, target.shiftX + target.shiftVel * dt));

  target.dent = Math.max(0, target.dent - dt * 2.6);
  target.hitFlash = Math.max(0, target.hitFlash - dt * 3.2);

  if (Math.abs(target.angle) > 0.02 || Math.abs(target.shiftX) > 2) {
    target.hitHistory.push({ angle: target.angle, shiftX: target.shiftX, life: 0.28, maxLife: 0.28 });
    if (target.hitHistory.length > 5) target.hitHistory.shift();
  }
  for (let i = target.hitHistory.length - 1; i >= 0; i--) {
    target.hitHistory[i].life -= dt;
    if (target.hitHistory[i].life <= 0) target.hitHistory.splice(i, 1);
  }

  // Fade ghost trails
  for (let i = ghosts.length - 1; i >= 0; i--) {
    ghosts[i].life -= dt;
    if (ghosts[i].life <= 0) ghosts.splice(i, 1);
  }

  // Shockwaves
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const s = shockwaves[i];
    s.r += (s.maxR - s.r) * Math.min(1, dt * 8.5);
    s.alpha -= dt * 1.9;
    if (s.alpha <= 0) shockwaves.splice(i, 1);
  }

  // Chalk puffs
  for (let i = chalk.length - 1; i >= 0; i--) {
    const p = chalk[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy += 90 * dt;
    p.r += 16 * dt;
    if (p.life >= p.maxLife) chalk.splice(i, 1);
  }

  // Sparks
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 320 * dt;
    if (s.life >= s.maxLife) sparks.splice(i, 1);
  }

  // HUD
  const label = jab.phase === 'jab' ? 'Jab · Ext' : jab.phase === 'recoil' ? 'Recoil · Ring' : 'Coiled';
  const extPct = `${Math.round(Math.max(0, Math.min(100, extRatio * 100)))}%`;
  const ringDeg = `${(Math.abs(target.angle) * (180 / Math.PI)).toFixed(1)}°`;
  const key = `${label}|${extPct}|${ringDeg}`;
  if (key !== lastHudKey) {
    lastHudKey = key;
    stateLabel.textContent = label;
    stateDot.className = `dot ${jab.phase === 'jab' ? 'jab' : jab.phase === 'recoil' ? 'recoil' : ''}`;
    extVal.textContent = extPct;
    ringVal.textContent = ringDeg;
  }
}

function drawBackdrop() {
  const bg = ctx.createRadialGradient(W * 0.56, H * 0.44, 60, W * 0.5, H * 0.5, W * 0.72);
  bg.addColorStop(0, '#22252c');
  bg.addColorStop(0.55, '#15181e');
  bg.addColorStop(1, '#0d0f13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Faint gymnasium wall vertical seams
  ctx.strokeStyle = 'rgba(243, 238, 228, 0.03)';
  ctx.lineWidth = 1;
  for (let x = 96; x < W; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }

  // Horizontal datum guide line aligned to jab axis
  ctx.save();
  ctx.strokeStyle = 'rgba(243, 238, 228, 0.08)';
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(anchor.x, target.y);
  ctx.lineTo(target.x - target.radius - 16, target.y);
  ctx.stroke();
  ctx.restore();

  // Warm hardwood gym floor apron
  const fl = ctx.createLinearGradient(0, floorY, 0, H);
  fl.addColorStop(0, '#1e1b18');
  fl.addColorStop(1, '#12100e');
  ctx.fillStyle = fl;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(220, 178, 108, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(W, floorY);
  ctx.stroke();

  // Contact shadows under anchor & target stanchion
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(anchor.baseX - 18, floorY + 8, 72, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(target.x + 86, floorY + 8, 96, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTargetAssembly() {
  const pivotX = target.x + 92;
  const pivotY = target.y + 4;

  // Heavy floor stanchion post (right side)
  const post = ctx.createLinearGradient(pivotX - 14, 0, pivotX + 18, 0);
  post.addColorStop(0, '#444b54');
  post.addColorStop(0.4, '#272b31');
  post.addColorStop(1, '#131518');
  ctx.fillStyle = post;
  ctx.fillRect(pivotX - 14, target.y - 110, 28, floorY - (target.y - 110));

  // Brass top cap & collar
  ctx.fillStyle = '#c89b46';
  ctx.fillRect(pivotX - 17, target.y - 116, 34, 8);
  ctx.beginPath();
  ctx.roundRect(pivotX - 20, pivotY - 24, 40, 48, 5);
  ctx.fill();

  // Floor mounting baseplate
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.roundRect(pivotX - 58, floorY - 12, 116, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#b98d3e';
  for (const bx of [-42, 42]) {
    ctx.beginPath();
    ctx.arc(pivotX + bx, floorY - 12, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wobble echo ghosts behind the target during recoil
  for (const h of target.hitHistory) {
    const a = (h.life / h.maxLife) * 0.22;
    ctx.save();
    ctx.translate(pivotX + h.shiftX * 0.25, pivotY);
    ctx.rotate(-h.angle);
    ctx.strokeStyle = `rgba(243, 238, 228, ${a.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-92 + h.shiftX * 0.75, 0, target.radius * 0.88, target.radius, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Pivoting gooseneck spring bracket + leather pad
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(-target.angle);

  // Brass spring arm
  ctx.strokeStyle = '#d3a54c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-78 + target.shiftX, 0);
  ctx.stroke();
  ctx.strokeStyle = '#6f521f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -5);
  ctx.lineTo(-26, 5);
  ctx.moveTo(-38, -5);
  ctx.lineTo(-38, 5);
  ctx.moveTo(-50, -5);
  ctx.lineTo(-50, 5);
  ctx.stroke();

  // Translate to pad center
  ctx.translate(-92 + target.shiftX, 0);
  const squishX = 1 - target.dent * 0.16;
  const squishY = 1 + target.dent * 0.11;
  ctx.scale(squishX, squishY);

  // Side leather thickness edge
  ctx.fillStyle = '#3b241d';
  ctx.beginPath();
  ctx.ellipse(16, 0, target.radius * 0.76, target.radius, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brass edge rivets along side wall
  ctx.fillStyle = '#d8ae56';
  for (let i = -3; i <= 3; i++) {
    const ry = i * (target.radius * 0.26);
    ctx.beginPath();
    ctx.arc(16 + Math.sqrt(Math.max(0, 1 - (ry / target.radius) ** 2)) * 22, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Face pad (3/4 angled focus mitt facing left)
  const r = target.radius;
  const face = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 6, 0, 0, r);
  face.addColorStop(0, '#f4efe5');
  face.addColorStop(0.75, '#ddd2c0');
  face.addColorStop(1, '#b8a890');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.76, r, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer leather rim ring
  ctx.strokeStyle = '#6d241f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.74, r * 0.96, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Concentric painted rings
  ctx.strokeStyle = '#1f2329';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-4, 0, r * 0.5, r * 0.66, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#c8342b';
  ctx.beginPath();
  ctx.ellipse(-6, 0, r * 0.28, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stitched inner bullseye pip
  ctx.fillStyle = '#f4efe5';
  ctx.beginPath();
  ctx.ellipse(-8, 0, r * 0.09, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brief impact flash glow
  if (target.hitFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 224, 150, ${(target.hitFlash * 0.45).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.76, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawAnchorMount() {
  // Subtle pedestal stanchion rising to rear spring ferrule
  const bx = anchor.x - 18;
  ctx.save();
  const post = ctx.createLinearGradient(bx - 12, 0, bx + 12, 0);
  post.addColorStop(0, '#3e444d');
  post.addColorStop(0.5, '#22262c');
  post.addColorStop(1, '#121418');
  ctx.fillStyle = post;
  ctx.fillRect(bx - 8, anchor.y, 16, floorY - anchor.y);

  // Brass ferrule collar holding spring root
  const aimAng = Math.atan2(glove.y - anchor.y, glove.x - anchor.x);
  ctx.translate(anchor.x, anchor.y);
  ctx.rotate(aimAng);

  // Walnut grip stub behind ferrule
  const wood = ctx.createLinearGradient(0, -18, 0, 18);
  wood.addColorStop(0, '#6a452d');
  wood.addColorStop(0.5, '#472d1c');
  wood.addColorStop(1, '#2a180e');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.roundRect(-52, -16, 38, 32, 8);
  ctx.fill();

  // Brass ferrule
  const brass = ctx.createLinearGradient(0, -24, 0, 24);
  brass.addColorStop(0, '#f0d38c');
  brass.addColorStop(0.5, '#c49642');
  brass.addColorStop(1, '#6f521d');
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.roundRect(-16, -24, 24, 48, 5);
  ctx.fill();

  ctx.restore();
}

function drawCoiledSpring(ax, ay, gx, gy, whipAmp, alpha = 1, colorOverride = null) {
  const dx = gx - ax;
  const dy = gy - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);

  const coilRadius = Math.max(15, 29 - Math.max(0, (len - 220) / 380) * 11);
  const samples = COILS * 20;

  // Build points along 3D helix with optional transverse ringing whip
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const phase = t * COILS * Math.PI * 2;
    const env = Math.sin(t * Math.PI);
    const whip = whipAmp * Math.sin(t * Math.PI * 1.5) * env;
    const endTaper = Math.min(1, t / 0.06, (1 - t) / 0.06);
    const r = coilRadius * (0.58 + 0.42 * endTaper);
    const depth = Math.sin(phase); // -1 back, +1 front
    const lateral = Math.cos(phase) * r + whip;

    const px = ax + dx * t + nx * lateral;
    const py = ay + dy * t + ny * lateral;
    pts.push({ x: px, y: py, z: depth });
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Pass 1: Back half of helical wire (darker steel for 3D depth)
  ctx.strokeStyle = colorOverride || '#4f5761';
  ctx.lineWidth = colorOverride ? 2.2 : 6.2;
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].z <= 0.05) {
      if (!pen) {
        ctx.moveTo(pts[i].x, pts[i].y);
        pen = true;
      } else {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
    } else {
      pen = false;
    }
  }
  ctx.stroke();

  // Pass 2: Front half of helical wire (bright specular brushed steel)
  ctx.strokeStyle = colorOverride || '#cdd5de';
  ctx.lineWidth = colorOverride ? 2.2 : 6.6;
  ctx.beginPath();
  pen = false;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].z >= -0.05) {
      if (!pen) {
        ctx.moveTo(pts[i].x, pts[i].y);
        pen = true;
      } else {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
    } else {
      pen = false;
    }
  }
  ctx.stroke();

  // Thin top specular highlight ridge
  if (!colorOverride) {
    ctx.strokeStyle = '#f8fbff';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    pen = false;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].z >= 0.25) {
        if (!pen) {
          ctx.moveTo(pts[i].x, pts[i].y);
          pen = true;
        } else {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
      } else {
        pen = false;
      }
    }
    ctx.stroke();
  }

  ctx.restore();
}

function drawGlove(x, y, angle, squash = 0, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1 - squash * 0.65, 1 + squash * 0.55);

  // White padded wrist cuff
  const cuff = ctx.createLinearGradient(0, -30, 0, 30);
  cuff.addColorStop(0, '#f3efe6');
  cuff.addColorStop(0.5, '#d9d0c0');
  cuff.addColorStop(1, '#9f9687');
  ctx.fillStyle = cuff;
  ctx.beginPath();
  ctx.roundRect(-24, -27, 36, 54, 8);
  ctx.fill();

  // Cuff stitching & dark crimson band
  ctx.fillStyle = '#a82923';
  ctx.fillRect(-16, -24, 9, 48);
  ctx.strokeStyle = '#736c60';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(2, -23);
  ctx.lineTo(2, 23);
  ctx.stroke();
  ctx.setLineDash([]);

  // Main padded crimson leather fist dome
  const leather = ctx.createRadialGradient(38, -22, 8, 34, 0, 56);
  leather.addColorStop(0, '#f05f54');
  leather.addColorStop(0.38, '#cc2f27');
  leather.addColorStop(0.82, '#8b1d17');
  leather.addColorStop(1, '#54110e');
  ctx.fillStyle = leather;
  ctx.beginPath();
  ctx.moveTo(8, -30);
  ctx.bezierCurveTo(28, -48, 78, -46, 86, -8);
  ctx.bezierCurveTo(92, 24, 66, 46, 30, 40);
  ctx.bezierCurveTo(16, 38, 10, 30, 8, 22);
  ctx.closePath();
  ctx.fill();

  // Tucked thumb silhouette on upper-front side
  const thumb = ctx.createRadialGradient(42, 22, 4, 40, 26, 28);
  thumb.addColorStop(0, '#df483d');
  thumb.addColorStop(0.65, '#9d211b');
  thumb.addColorStop(1, '#5c120e');
  ctx.fillStyle = thumb;
  ctx.beginPath();
  ctx.ellipse(42, 24, 24, 15, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 8, 6, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glossy specular sheen arc across knuckles
  ctx.fillStyle = 'rgba(255, 222, 212, 0.34)';
  ctx.beginPath();
  ctx.ellipse(48, -22, 24, 10, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFX() {
  // Motion speed lines behind jab
  if (jab.blur > 0.15) {
    const dx = glove.x - anchor.x;
    const dy = glove.y - anchor.y;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(glove.x, glove.y);
    ctx.rotate(ang);
    ctx.strokeStyle = `rgba(243, 238, 228, ${(jab.blur * 0.42).toFixed(3)})`;
    ctx.lineCap = 'round';
    for (const [oy, len, w] of [[-46, 210, 2], [-22, 280, 1.5], [18, 240, 2.2], [44, 185, 1.4]]) {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(-10, oy);
      ctx.lineTo(-10 - len * jab.blur, oy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Impact shockwaves
  for (const s of shockwaves) {
    ctx.save();
    ctx.strokeStyle = `rgba(243, 238, 228, ${(s.alpha * 0.72).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Radial comic/editorial impact lines on hit flash
  if (target.hitFlash > 0.05) {
    const cx = target.x - target.radius * 0.85;
    const cy = target.y;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 216, 130, ${(target.hitFlash * 0.85).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.75 + (i / 7) * Math.PI * 1.5;
      const r0 = 24;
      const r1 = 56 + (1 - target.hitFlash) * 32;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ringing oscillation echo ticks during recoil
  if (jab.phase === 'recoil' && Math.abs(jab.whipAmp) > 5) {
    const a = Math.min(0.6, Math.abs(jab.whipAmp) / 40);
    ctx.save();
    ctx.strokeStyle = `rgba(103, 211, 198, ${a.toFixed(3)})`;
    ctx.lineWidth = 1.8;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(glove.x + 28, glove.y + dir * 56, 22, dir < 0 ? Math.PI * 1.15 : Math.PI * 0.15, dir < 0 ? Math.PI * 1.85 : Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Chalk dust puffs
  for (const p of chalk) {
    const a = (1 - p.life / p.maxLife) * 0.36;
    ctx.fillStyle = `rgba(243, 238, 228, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass sparks
  for (const s of sparks) {
    const a = 1 - s.life / s.maxLife;
    ctx.strokeStyle = `rgba(255, 206, 108, ${a.toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.04, s.y - s.vy * 0.04);
    ctx.stroke();
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawBackdrop();
  drawTargetAssembly();

  // Ringing spring echo curves during strong recoil
  if (jab.phase === 'recoil' && Math.abs(jab.whipAmp) > 8) {
    const ea = Math.min(0.36, Math.abs(jab.whipAmp) / 72);
    drawCoiledSpring(anchor.x, anchor.y, glove.x, glove.y, -jab.whipAmp * 0.9, ea, '#67d3c6');
    drawCoiledSpring(anchor.x, anchor.y, glove.x, glove.y, jab.whipAmp * 1.4, ea * 0.8, '#f0d38c');
  }

  drawCoiledSpring(anchor.x, anchor.y, glove.x, glove.y, jab.whipAmp, 1, null);
  // Draw brass ferrule mount on top of spring root so coils tuck cleanly inside
  drawAnchorMount();

  // Glove afterimages for high-speed jab blur
  for (const g of ghosts) {
    const a = (g.life / g.maxLife) * 0.28;
    drawGlove(g.x, g.y, g.angle, 0.05, a);
  }

  drawGlove(glove.x, glove.y, glove.angle, glove.squash, 1);
  drawFX();
}

function tick(now) {
  if (!lastFrame) lastFrame = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  step(dt);
  render();
  requestAnimationFrame(tick);
}

layout();
render();
requestAnimationFrame(tick);
