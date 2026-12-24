const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');

const stateDot = document.getElementById('state-dot');
const stateLabel = document.getElementById('state-label');
const tensionVal = document.getElementById('tension-val');
const leadVal = document.getElementById('lead-val');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const LEASH_LENGTH = 192;
const ROPE_NODES = 22;
const SEG_LEN = LEASH_LENGTH / (ROPE_NODES - 1);
const SNIFF_RADIUS = 230;
const BRACE_DURATION = 0.95;

let W = 1280;
let H = 720;
let groundY = 552;
let dpr = 1;

const fixtures = [
  { id: 'hydrant', kind: 'hydrant', xRatio: 0.25, x: 320, standOffset: 54 },
  { id: 'lamp', kind: 'lamp', xRatio: 0.87, x: 1114, standOffset: -58 },
];

const handle = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, prevX: 0, prevY: 0 };
const dog = {
  x: 0,
  y: 0,
  vx: 0,
  dir: 1, // 1 right, -1 left
  stride: 0.9,
  tailPhase: 0,
  headTilt: 0, // 0 alert up, 1 nose down
  brace: 0, // 0 relaxed, 1 braced yank
  braceTimer: 0,
  sniffTarget: null,
  sniffAmount: 0,
  tension: 0.18,
  mode: 'trot', // 'trot' | 'taut' | 'sniff'
  snapFlash: 0,
  wasTaut: false,
  collarX: 0,
  collarY: 0,
};

const rope = [];
const dust = [];
const scents = [];

let time = 0;
let lastFrame = 0;
let lastHudKey = '';
let initialized = false;
let hasPointerMoved = false;

function getCollarPos() {
  const noseDrop = dog.sniffAmount;
  const braceLean = dog.brace;
  const bob = dog.mode === 'trot' ? Math.abs(Math.sin(dog.stride)) * -5 : 0;
  const forward = dog.dir * (38 + braceLean * 6 - noseDrop * 12);
  const up = 76 - noseDrop * 26 - braceLean * 8 + bob;
  return { x: dog.x + forward, y: dog.y - up };
}

function initRope() {
  rope.length = 0;
  const c = getCollarPos();
  for (let i = 0; i < ROPE_NODES; i++) {
    const t = i / (ROPE_NODES - 1);
    const bx = handle.x + (c.x - handle.x) * t;
    const by = handle.y + (c.y - handle.y) * t;
    const sag = Math.sin(t * Math.PI) * 58;
    const wave = Math.sin(t * Math.PI * 2.2) * 14 * Math.sin(t * Math.PI);
    rope.push({ x: bx, y: by + sag + wave, px: bx, py: by + sag + wave });
  }
}

function layoutPositions(first) {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  groundY = Math.round(Math.min(H - 135, Math.max(360, H * 0.77)));
  fixtures[0].x = Math.round(W * fixtures[0].xRatio);
  fixtures[1].x = Math.round(W * fixtures[1].xRatio);

  if (first) {
    dog.x = Math.round(W * 0.72);
    dog.y = groundY;
    dog.dir = 1;
    dog.stride = 0.85;
    handle.x = Math.round(W * 0.80);
    handle.y = Math.round(groundY - 148);
    handle.tx = handle.x;
    handle.ty = handle.y;
    handle.prevX = handle.x;
    handle.prevY = handle.y;
    const c = getCollarPos();
    dog.collarX = c.x;
    dog.collarY = c.y;
    initRope();
    seedScents();
    initialized = true;
  } else {
    dog.x = Math.max(90, Math.min(W - 90, dog.x));
    dog.y = groundY;
    handle.x = Math.max(40, Math.min(W - 40, handle.x));
    handle.y = Math.max(90, Math.min(groundY - 24, handle.y));
    handle.tx = Math.max(40, Math.min(W - 40, handle.tx));
    handle.ty = Math.max(90, Math.min(groundY - 24, handle.ty));
  }
}

function seedScents() {
  scents.length = 0;
  for (let i = 0; i < 6; i++) {
    scents.push({
      fx: i % 2 === 0 ? 0 : 1,
      phase: (i / 6) * Math.PI * 2,
      speed: 0.9 + (i % 3) * 0.25,
      ox: ((i % 3) - 1) * 14,
      height: 52 + (i % 2) * 28,
    });
  }
}

function spawnDust(x, y, dir, count = 3) {
  for (let i = 0; i < count; i++) {
    if (dust.length > 48) dust.shift();
    dust.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y - Math.random() * 6,
      vx: -dir * (30 + Math.random() * 55),
      vy: -(16 + Math.random() * 34),
      r: 3 + Math.random() * 4.5,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.35,
    });
  }
}

function onPointerMove(e) {
  hasPointerMoved = true;
  const nx = Math.max(36, Math.min(W - 36, e.clientX));
  const ny = Math.max(90, Math.min(groundY - 118, e.clientY));
  handle.tx = nx;
  handle.ty = ny;
}

stage.addEventListener('pointermove', onPointerMove);
stage.addEventListener('pointerdown', onPointerMove);
window.addEventListener('resize', () => layoutPositions(false));

function stepSimulation(dt) {
  time += dt;

  // Smooth handle motion toward pointer target
  const prevHx = handle.x;
  const prevHy = handle.y;
  const hLerp = REDUCED ? 1 : 1 - Math.exp(-16 * dt);
  handle.x += (handle.tx - handle.x) * hLerp;
  handle.y += (handle.ty - handle.y) * hLerp;
  handle.vx = (handle.x - prevHx) / Math.max(dt, 0.001);
  handle.vy = (handle.y - prevHy) / Math.max(dt, 0.001);

  // Check nearby scent fixtures against pointer destination (so sweeping past never false-triggers)
  let nearFixture = null;
  let nearDist = Infinity;
  for (const fx of fixtures) {
    const dTarget = Math.abs(handle.tx - fx.x);
    const dHandle = Math.abs(handle.x - fx.x);
    const dDog = Math.abs(dog.x - fx.x);
    if (hasPointerMoved && dTarget < SNIFF_RADIUS && dHandle < SNIFF_RADIUS + 40 && dDog < 460 && dTarget < nearDist) {
      nearFixture = fx;
      nearDist = dTarget;
    }
  }

  // Collar distance prior to dog move
  let collar = getCollarPos();
  let dx = collar.x - handle.x;
  let dy = collar.y - handle.y;
  let dist = Math.hypot(dx, dy);

  // Detect sudden yank -> trigger stubborn brace so taut pose reads distinctly
  const jerkSpeed = Math.hypot(handle.vx, handle.vy);
  if (hasPointerMoved && !nearFixture && dist > LEASH_LENGTH * 0.92 && !dog.wasTaut) {
    dog.braceTimer = BRACE_DURATION;
    dog.snapFlash = 1.0;
    spawnDust(dog.x, dog.y, -Math.sign(dx || 1), 6);
  }
  if (nearFixture) {
    dog.braceTimer = 0;
  } else if (dog.braceTimer > 0) {
    dog.braceTimer = Math.max(0, dog.braceTimer - dt);
  }

  // Horizontal desired target for dog
  let desiredX = dog.x;
  let sniffing = false;
  if (nearFixture) {
    const side = nearFixture.kind === 'hydrant' ? 1 : -1;
    desiredX = nearFixture.x + side * 102;
    const distToSpot = Math.abs(desiredX - dog.x);
    if (distToSpot < 28) {
      sniffing = true;
      dog.sniffTarget = nearFixture;
      dog.dir = -side; // face straight into the fixture
    } else {
      dog.sniffTarget = nearFixture;
      dog.dir = desiredX > dog.x ? 1 : -1;
    }
    const maxSpd = 680;
    const move = (desiredX - dog.x) * Math.min(1, dt * 11);
    const clamped = Math.max(-maxSpd * dt, Math.min(maxSpd * dt, move));
    dog.vx = clamped / Math.max(dt, 0.001);
    dog.x += clamped;
  } else if (hasPointerMoved) {
    dog.sniffTarget = null;
    const desiredOffset = Math.sign(handle.x - dog.x || dog.dir) * -105;
    desiredX = handle.x + desiredOffset;
    if (dog.braceTimer > 0) {
      // Dog digs in during initial yank so taut snap stays unmistakably clear
      dog.vx *= 0.65;
      dog.dir = handle.x < dog.x ? -1 : 1;
    } else {
      const diff = desiredX - dog.x;
      if (Math.abs(diff) > 12) {
        dog.dir = handle.x < dog.x ? -1 : 1;
        const speed = Math.min(260, Math.abs(diff) * 2.0);
        dog.vx = Math.sign(diff) * speed;
        dog.x += dog.vx * dt;
      } else {
        dog.vx *= 0.8;
      }
    }
  } else {
    // Gentle idle trot-in-place poise before pointer moves
    dog.vx = 0;
  }

  // Enforce physical leash constraint (collar cannot exceed LEASH_LENGTH from handle)
  collar = getCollarPos();
  dx = collar.x - handle.x;
  dy = collar.y - handle.y;
  dist = Math.hypot(dx, dy);

  let isTaut = false;
  if (dist > LEASH_LENGTH) {
    isTaut = true;
    const scale = LEASH_LENGTH / dist;
    const targetCollarX = handle.x + dx * scale;
    const shiftX = targetCollarX - collar.x;
    if (dog.braceTimer > 0 && Math.abs(shiftX) > 2) {
      dog.dir = handle.x < dog.x ? -1 : 1;
      if (Math.random() < 0.4) spawnDust(dog.x, dog.y, dog.dir, 1);
    }
    dog.x += shiftX;
    collar = getCollarPos();
    dx = collar.x - handle.x;
    dy = collar.y - handle.y;
    dist = Math.hypot(dx, dy);
  } else if (dog.braceTimer > 0 && !nearFixture && dist > LEASH_LENGTH * 0.82) {
    isTaut = true;
  }

  dog.x = Math.max(85, Math.min(W - 85, dog.x));
  dog.collarX = collar.x;
  dog.collarY = collar.y;

  // Tension calculation
  const rawTension = sniffing
    ? Math.max(0.08, Math.min(0.45, dist / LEASH_LENGTH - 0.45))
    : isTaut
      ? 1.0
      : Math.max(0.12, Math.pow(Math.min(1, dist / LEASH_LENGTH), 1.6) * 0.72);
  dog.tension += (rawTension - dog.tension) * Math.min(1, dt * 14);
  dog.wasTaut = isTaut;
  dog.snapFlash = Math.max(0, dog.snapFlash - dt * 2.2);

  // Posture transitions
  const targetBrace = !sniffing && isTaut ? 1 : 0;
  dog.brace += (targetBrace - dog.brace) * Math.min(1, dt * 14);

  const targetSniff = sniffing ? 1 : 0;
  dog.sniffAmount += (targetSniff - dog.sniffAmount) * Math.min(1, dt * 11);

  if (sniffing) {
    dog.mode = 'sniff';
    dog.tailPhase += dt * 17;
  } else if (isTaut) {
    dog.mode = 'taut';
    dog.tailPhase += dt * 6;
    if (Math.abs(dog.vx) > 25) dog.stride += dt * 7;
  } else {
    dog.mode = 'trot';
    dog.tailPhase += dt * 9.5;
    dog.stride += dt * (hasPointerMoved ? Math.max(3.6, Math.abs(dog.vx) * 0.048) : 0.45);
  }

  // Verlet rope update
  const gravity = 1550;
  const slackFactor = 1 - Math.min(1, dog.tension * 1.15);
  for (let i = 1; i < ROPE_NODES - 1; i++) {
    const n = rope[i];
    const vx = (n.x - n.px) * 0.9;
    const vy = (n.y - n.py) * 0.9;
    n.px = n.x;
    n.py = n.y;
    n.x += vx;
    n.y += vy + gravity * dt * dt * (0.25 + slackFactor * 1.1);
  }

  // If slack, gently sculpt double-loop wave along free nodes so slack looks unmistakable
  if (!isTaut) {
    for (let i = 1; i < ROPE_NODES - 1; i++) {
      const t = i / (ROPE_NODES - 1);
      const env = Math.sin(t * Math.PI);
      const bx = handle.x + (collar.x - handle.x) * t;
      const by = handle.y + (collar.y - handle.y) * t;
      const sag = sniffing ? 52 : 74;
      const curl = sniffing ? 0 : Math.sin(t * Math.PI * 2.2 + time * 1.6) * 20;
      const targetX = bx + curl * env * 0.55;
      const targetY = Math.min(groundY - 12, by + sag * env + Math.abs(Math.sin(t * Math.PI * 2)) * (sniffing ? 8 : 22) * env);
      const pull = sniffing ? 0.22 : 0.14;
      rope[i].x += (targetX - rope[i].x) * pull;
      rope[i].y += (targetY - rope[i].y) * pull;
    }
  }

  // Pin endpoints and relax constraints
  const iters = isTaut ? 24 : 12;
  for (let k = 0; k < iters; k++) {
    rope[0].x = handle.x;
    rope[0].y = handle.y;
    rope[ROPE_NODES - 1].x = collar.x;
    rope[ROPE_NODES - 1].y = collar.y;

    for (let i = 0; i < ROPE_NODES - 1; i++) {
      const a = rope[i];
      const b = rope[i + 1];
      const rx = b.x - a.x;
      const ry = b.y - a.y;
      const d = Math.hypot(rx, ry) || 0.0001;
      const diff = (d - SEG_LEN) / d;
      if (i === 0) {
        b.x -= rx * diff;
        b.y -= ry * diff;
      } else if (i === ROPE_NODES - 2) {
        a.x += rx * diff;
        a.y += ry * diff;
      } else {
        a.x += rx * diff * 0.5;
        a.y += ry * diff * 0.5;
        b.x -= rx * diff * 0.5;
        b.y -= ry * diff * 0.5;
      }
      if (a.y > groundY - 8) a.y = groundY - 8;
      if (b.y > groundY - 8) b.y = groundY - 8;
    }
  }

  // Keep dust particles alive
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 110 * dt;
    if (p.life >= p.maxLife) dust.splice(i, 1);
  }

  // Update HUD cleanly (avoid unnecessary DOM writes)
  const label = dog.mode === 'sniff' ? 'Detour · Sniff' : dog.mode === 'taut' ? 'Snap · Taut' : 'Trot · Slack';
  const tensText = dog.tension.toFixed(2);
  const leadText = `${Math.round(Math.min(LEASH_LENGTH, dist))} px`;
  const key = `${label}|${tensText}|${leadText}`;
  if (key !== lastHudKey) {
    lastHudKey = key;
    stateLabel.textContent = label;
    stateDot.className = `dot ${dog.mode === 'taut' ? 'taut' : dog.mode === 'sniff' ? 'sniff' : ''}`;
    tensionVal.textContent = tensText;
    leadVal.textContent = leadText;
  }
}

function drawBackdrop() {
  // Warm sunlit limestone sky / park wall
  const wallY = groundY - 126;
  const bg = ctx.createLinearGradient(0, 0, 0, wallY);
  bg.addColorStop(0, '#f3eee2');
  bg.addColorStop(1, '#e3d9c6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, wallY);

  // Subtle sunbeam sweep from upper-left
  const sun = ctx.createRadialGradient(W * 0.16, 40, 20, W * 0.2, 60, W * 0.58);
  sun.addColorStop(0, 'rgba(255, 250, 232, 0.55)');
  sun.addColorStop(1, 'rgba(255, 250, 232, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, wallY);

  // Soft distant park hedge foliage band (kept well below headline and right of copy)
  ctx.save();
  ctx.fillStyle = '#c8ceb9';
  ctx.beginPath();
  ctx.moveTo(0, wallY);
  for (let x = 0; x <= W; x += 64) {
    const h = 42 + Math.sin(x * 0.011 + 0.6) * 20 + Math.cos(x * 0.023) * 12;
    ctx.lineTo(x, wallY - h);
  }
  ctx.lineTo(W, wallY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#b4bea4';
  ctx.beginPath();
  ctx.moveTo(0, wallY);
  for (let x = 0; x <= W; x += 52) {
    const h = 24 + Math.sin(x * 0.016 + 2.1) * 11;
    ctx.lineTo(x, wallY - h);
  }
  ctx.lineTo(W, wallY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Low limestone park parapet + subtle wrought-iron fence balusters
  ctx.fillStyle = '#d4cbb8';
  ctx.fillRect(0, wallY - 22, W, 22);
  ctx.fillStyle = '#c2b7a1';
  ctx.fillRect(0, wallY - 26, W, 5);
  ctx.fillStyle = 'rgba(42, 48, 52, 0.16)';
  ctx.fillRect(0, wallY - 82, W, 2.5);
  for (let x = 24; x < W; x += 38) {
    ctx.fillRect(x, wallY - 82, 2, 56);
  }
  ctx.fillStyle = '#b9ae98';
  ctx.fillRect(0, wallY, W, 3);

  // Flagstone sidewalk plane
  const walk = ctx.createLinearGradient(0, wallY, 0, groundY + 62);
  walk.addColorStop(0, '#e5dccb');
  walk.addColorStop(0.65, '#dcd0bc');
  walk.addColorStop(1, '#cfc2ab');
  ctx.fillStyle = walk;
  ctx.fillRect(0, wallY, W, groundY + 62 - wallY);

  // Perspective paving slab joints
  ctx.strokeStyle = 'rgba(92, 82, 68, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, wallY + 46);
  ctx.lineTo(W, wallY + 46);
  ctx.moveTo(0, wallY + 102);
  ctx.lineTo(W, wallY + 102);
  ctx.moveTo(0, groundY + 12);
  ctx.lineTo(W, groundY + 12);
  ctx.stroke();

  const vanishX = W * 0.52;
  ctx.strokeStyle = 'rgba(92, 82, 68, 0.13)';
  for (let i = -8; i <= 8; i++) {
    const bx = vanishX + i * 112;
    const tx = vanishX + i * 76;
    ctx.beginPath();
    ctx.moveTo(tx, wallY);
    ctx.lineTo(bx, groundY + 62);
    ctx.stroke();
  }

  // Curb lip & dark asphalt road edge
  ctx.fillStyle = '#b8aa93';
  ctx.fillRect(0, groundY + 52, W, 12);
  ctx.fillStyle = '#a0937e';
  ctx.fillRect(0, groundY + 62, W, 8);
  const road = ctx.createLinearGradient(0, groundY + 68, 0, H);
  road.addColorStop(0, '#3e4246');
  road.addColorStop(1, '#2b2f33');
  ctx.fillStyle = road;
  ctx.fillRect(0, groundY + 68, W, H - (groundY + 68));

  // Subtle dappled leaf shadows on sidewalk
  ctx.save();
  ctx.fillStyle = 'rgba(72, 66, 54, 0.06)';
  ctx.beginPath();
  ctx.ellipse(W * 0.18, groundY - 22, 130, 26, -0.08, 0, Math.PI * 2);
  ctx.ellipse(W * 0.72, groundY - 12, 150, 24, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHydrant(x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Soft cast ground shadow
  ctx.fillStyle = 'rgba(38, 30, 22, 0.22)';
  ctx.beginPath();
  ctx.ellipse(26, 2, 46, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Base flange
  ctx.fillStyle = '#8b261d';
  ctx.beginPath();
  ctx.roundRect(-29, -12, 58, 13, 3);
  ctx.fill();
  ctx.fillStyle = '#5c1a14';
  ctx.fillRect(-29, -3, 58, 4);

  // Bolts
  ctx.fillStyle = '#c49b52';
  for (const bx of [-21, -8, 8, 21]) {
    ctx.beginPath();
    ctx.arc(bx, -12, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main barrel gradient
  const barrel = ctx.createLinearGradient(-22, 0, 22, 0);
  barrel.addColorStop(0, '#cf4d3d');
  barrel.addColorStop(0.32, '#b6382b');
  barrel.addColorStop(0.76, '#87241b');
  barrel.addColorStop(1, '#5e1812');
  ctx.fillStyle = barrel;
  ctx.fillRect(-21, -84, 42, 72);

  // Side nozzle caps (brass)
  ctx.fillStyle = '#997532';
  ctx.fillRect(-35, -62, 15, 20);
  ctx.fillRect(20, -62, 15, 20);
  const brass = ctx.createLinearGradient(0, -64, 0, -40);
  brass.addColorStop(0, '#ecd08b');
  brass.addColorStop(0.5, '#c89b46');
  brass.addColorStop(1, '#7a5a1f');
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.roundRect(-38, -64, 9, 24, 3);
  ctx.roundRect(29, -64, 9, 24, 3);
  ctx.fill();

  // Front nozzle ring
  ctx.fillStyle = '#731e16';
  ctx.beginPath();
  ctx.arc(0, -52, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(0, -52, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b6826';
  ctx.beginPath();
  ctx.arc(0, -52, 4, 0, Math.PI * 2);
  ctx.fill();

  // Hanging chain accent
  ctx.strokeStyle = 'rgba(205, 165, 86, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-29, -42);
  ctx.quadraticCurveTo(-18, -28, -9, -44);
  ctx.stroke();

  // Neck collar
  ctx.fillStyle = '#992b20';
  ctx.beginPath();
  ctx.roundRect(-25, -92, 50, 10, 3);
  ctx.fill();

  // Domed bonnet
  const dome = ctx.createLinearGradient(-22, -112, 22, -92);
  dome.addColorStop(0, '#d85a49');
  dome.addColorStop(0.5, '#b6382b');
  dome.addColorStop(1, '#6f1d16');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(0, -90, 21, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Top pentagon nut
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.roundRect(-6, -119, 12, 9, 2);
  ctx.fill();

  ctx.restore();
}

function drawLamppost(x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(38, 30, 22, 0.2)';
  ctx.beginPath();
  ctx.ellipse(24, 2, 48, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stepped cast-iron plinth base
  const iron = ctx.createLinearGradient(-22, 0, 22, 0);
  iron.addColorStop(0, '#465056');
  iron.addColorStop(0.35, '#2b3236');
  iron.addColorStop(1, '#181c1f');
  ctx.fillStyle = iron;
  ctx.beginPath();
  ctx.roundRect(-26, -16, 52, 16, 3);
  ctx.roundRect(-20, -48, 40, 34, 4);
  ctx.roundRect(-14, -76, 28, 30, 5);
  ctx.fill();

  // Fluted shaft (kept compact height so top-right HUD stays clear)
  const shaftTop = -290;
  ctx.fillStyle = iron;
  ctx.fillRect(-7, shaftTop, 14, -shaftTop - 74);

  // Subtle brass inspection plate
  ctx.fillStyle = '#c89b46';
  ctx.fillRect(-4, -124, 8, 18);

  // Collar rings
  ctx.fillStyle = '#3c454a';
  ctx.fillRect(-13, shaftTop + 6, 26, 6);
  ctx.fillRect(-11, -78, 22, 5);

  // Warm lantern head
  ctx.fillStyle = '#23282b';
  ctx.beginPath();
  ctx.moveTo(-14, shaftTop);
  ctx.lineTo(14, shaftTop);
  ctx.lineTo(22, shaftTop - 38);
  ctx.lineTo(-22, shaftTop - 38);
  ctx.closePath();
  ctx.fill();

  const glow = ctx.createRadialGradient(0, shaftTop - 20, 4, 0, shaftTop - 20, 24);
  glow.addColorStop(0, 'rgba(255, 236, 178, 0.92)');
  glow.addColorStop(1, 'rgba(242, 198, 108, 0.35)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(-11, shaftTop - 4);
  ctx.lineTo(11, shaftTop - 4);
  ctx.lineTo(17, shaftTop - 34);
  ctx.lineTo(-17, shaftTop - 34);
  ctx.closePath();
  ctx.fill();

  // Lantern cap
  ctx.fillStyle = '#1f2427';
  ctx.beginPath();
  ctx.moveTo(-26, shaftTop - 37);
  ctx.lineTo(0, shaftTop - 56);
  ctx.lineTo(26, shaftTop - 37);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawScentCurls() {
  const activeId = dog.sniffTarget ? dog.sniffTarget.id : null;
  for (const s of scents) {
    const fx = fixtures[s.fx];
    const isHot = activeId === fx.id;
    const baseY = fx.kind === 'hydrant' ? groundY - 82 : groundY - 52;
    const alpha = isHot ? 0.56 : 0.16;
    const rise = ((time * s.speed * 0.45 + s.phase / (Math.PI * 2)) % 1);
    const cy = baseY - rise * s.height;
    const cx = fx.x + s.ox + Math.sin(time * 2.4 + s.phase) * 9;
    const fade = Math.sin(rise * Math.PI) * alpha;
    if (fade < 0.02) continue;

    ctx.save();
    ctx.strokeStyle = `rgba(184, 122, 28, ${fade.toFixed(3)})`;
    ctx.lineWidth = isHot ? 2 : 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 8);
    ctx.bezierCurveTo(cx - 12, cy - 2, cx + 10, cy - 4, cx + 6, cy - 14);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDog() {
  const x = dog.x;
  const y = dog.y;
  const dir = dog.dir;
  const sniff = dog.sniffAmount;
  const brace = dog.brace;
  const trotBob = dog.mode === 'trot' ? Math.abs(Math.sin(dog.stride)) * -5.5 : 0;

  // Ground contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(38, 30, 22, 0.24)';
  ctx.beginPath();
  ctx.ellipse(x + dir * (sniff * 14), y + 2, 54 + brace * 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  const swingA = dog.mode === 'trot' ? Math.sin(dog.stride) : dog.mode === 'taut' ? 0.5 : 0.1;
  const swingB = dog.mode === 'trot' ? -Math.sin(dog.stride) : dog.mode === 'taut' ? -0.35 : -0.1;

  // Body pitch: nose-down tilt when sniffing, lean back when braced taut
  const bodyTilt = sniff * 0.26 - brace * 0.14;
  const bodyY = -56 + trotBob + sniff * 10 + brace * 4;

  // Helper to draw an articulated terrier leg
  const drawLeg = (hipX, hipY, kneeDx, kneeDy, pawX, pawY, color, pawColor) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = 11.5;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + kneeDx, hipY + kneeDy);
    ctx.lineTo(pawX, pawY);
    ctx.stroke();

    ctx.fillStyle = pawColor;
    ctx.beginPath();
    ctx.ellipse(pawX + 4, pawY + 1, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Back legs (far side darkened slightly)
  const farRearPawX = -32 + swingB * 24 - brace * 14;
  const farRearPawY = -4 - (dog.mode === 'trot' ? Math.max(0, -swingB) * 14 : 0);
  drawLeg(-28, bodyY + 10, -8, 22, farRearPawX, farRearPawY, '#8b4e29', '#d2c2aa');

  const farFrontPawX = 24 + swingA * 24 + brace * 18 - sniff * 4;
  const farFrontPawY = -4 - (dog.mode === 'trot' ? Math.max(0, swingA) * 14 : 0);
  drawLeg(22, bodyY + 10, 6, 22, farFrontPawX, farFrontPawY, '#9e5d33', '#d9cbb3');

  // Tail (feathered, high & wagging on trot/sniff, lower taut balance on yank)
  const wag = Math.sin(dog.tailPhase) * (sniff ? 0.42 : 0.24);
  ctx.save();
  ctx.translate(-40, bodyY - 2);
  ctx.rotate(-0.65 + wag + brace * 0.55 - sniff * 0.25);
  ctx.strokeStyle = '#3a322d';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-18, -10, -24, -28);
  ctx.stroke();
  ctx.strokeStyle = '#f0e6d2';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-19, -18);
  ctx.lineTo(-24, -28);
  ctx.stroke();
  ctx.restore();

  // Torso
  ctx.save();
  ctx.translate(0, bodyY);
  ctx.rotate(bodyTilt);

  // Chestnut base body
  ctx.fillStyle = '#c47942';
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream chest & belly undercoat
  ctx.fillStyle = '#efe5cf';
  ctx.beginPath();
  ctx.ellipse(14, 10, 29, 12, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Dark terrier saddle patch
  ctx.fillStyle = '#36302c';
  ctx.beginPath();
  ctx.ellipse(-6, -8, 28, 12.5, 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Subtle shoulder highlight
  ctx.fillStyle = 'rgba(255, 224, 185, 0.32)';
  ctx.beginPath();
  ctx.ellipse(18, -11, 16, 6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Near legs
  const nearRearPawX = -30 + swingA * 26 - brace * 18;
  const nearRearPawY = -4 - (dog.mode === 'trot' ? Math.max(0, swingA) * 15 : 0);
  drawLeg(-26, bodyY + 12, -6, 22, nearRearPawX, nearRearPawY, '#b56c38', '#f0e6d2');

  const nearFrontPawX = 24 + swingB * 25 + brace * 24 + sniff * 6;
  const nearFrontPawY = -4 - (dog.mode === 'trot' ? Math.max(0, -swingB) * 15 : 0);
  drawLeg(22, bodyY + 12, 8, 20, nearFrontPawX, nearFrontPawY, '#c97e47', '#f4ead8');

  // Neck + Head assembly (dramatic nose-down pitch for sniffing!)
  const neckBaseX = 28 + sniff * 12 + brace * 4;
  const neckBaseY = bodyY - 8 + sniff * 14 - brace * 4;
  const headAngle = sniff * 1.16 - brace * 0.22 + (dog.mode === 'trot' ? -0.08 : 0);

  ctx.save();
  ctx.translate(neckBaseX, neckBaseY);
  ctx.rotate(headAngle);

  // Neck wedge
  ctx.fillStyle = '#c97e47';
  ctx.beginPath();
  ctx.moveTo(-14, 10);
  ctx.lineTo(14, 6);
  ctx.lineTo(18, -22);
  ctx.lineTo(-8, -24);
  ctx.closePath();
  ctx.fill();

  // Leather collar & brass tag
  ctx.strokeStyle = '#2c1c16';
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -9);
  ctx.lineTo(17, -6);
  ctx.stroke();

  // Accent stitch on collar
  ctx.strokeStyle = '#b6382b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-5, -9);
  ctx.lineTo(15, -6.3);
  ctx.stroke();

  // Brass ID disc hanging from collar
  ctx.fillStyle = '#e0b354';
  ctx.beginPath();
  ctx.arc(14, 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9a7124';
  ctx.beginPath();
  ctx.arc(14, 2, 2, 0, Math.PI * 2);
  ctx.fill();

  // Head cranium
  ctx.translate(10, -28);
  ctx.fillStyle = '#c97e47';
  ctx.beginPath();
  ctx.ellipse(2, -2, 19, 15, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Cream muzzle/snout
  ctx.fillStyle = '#f2e8d4';
  ctx.beginPath();
  ctx.roundRect(10, -8, 22, 13.5, 6);
  ctx.fill();

  // Wet dark button nose
  ctx.fillStyle = '#1b1d1f';
  ctx.beginPath();
  ctx.ellipse(31, -4, 4.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle grin / mouth line
  ctx.strokeStyle = '#3c3027';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(29, 2);
  ctx.quadraticCurveTo(21, 5, 13, 3);
  ctx.stroke();

  // Folded terrier ear (pinned back when taut!)
  const earPin = brace * 0.65;
  ctx.save();
  ctx.translate(-6, -12);
  ctx.rotate(-0.18 - earPin);
  ctx.fillStyle = '#3a322d';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-8, 17);
  ctx.lineTo(4, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Expressive eye + highlight
  ctx.fillStyle = '#1c1714';
  ctx.beginPath();
  ctx.arc(10, -6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(11, -7.2, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Sniff puff rings at nose when actively sniffing
  if (sniff > 0.55) {
    const p = (time * 3.4) % 1;
    ctx.strokeStyle = `rgba(184, 122, 28, ${(0.55 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(36 + p * 14, -4, 4 + p * 10, -0.7, 0.7);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawRopeAndHandle() {
  if (rope.length < 2) return;

  // Soft rope ground shadow projected flat onto sidewalk line
  ctx.save();
  const minRx = Math.min(rope[0].x, rope[rope.length - 1].x);
  const maxRx = Math.max(rope[0].x, rope[rope.length - 1].x);
  const midRx = (minRx + maxRx) * 0.5;
  ctx.fillStyle = 'rgba(38, 30, 22, 0.10)';
  ctx.beginPath();
  ctx.ellipse(midRx + 10, groundY + 2, Math.max(18, (maxRx - minRx) * 0.45), 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Braided crimson-leather lead
  ctx.save();
  const isTaut = dog.mode === 'taut';
  const vib = isTaut ? Math.sin(time * 90) * 1.4 : 0;

  ctx.strokeStyle = '#3f1713';
  ctx.lineWidth = isTaut ? 5.2 : 5.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(rope[0].x, rope[0].y);
  for (let i = 1; i < rope.length - 1; i++) {
    const midX = (rope[i].x + rope[i + 1].x) * 0.5;
    const midY = (rope[i].y + rope[i + 1].y) * 0.5 + vib * Math.sin((i / rope.length) * Math.PI);
    ctx.quadraticCurveTo(rope[i].x, rope[i].y + vib, midX, midY);
  }
  ctx.lineTo(rope[rope.length - 1].x, rope[rope.length - 1].y);
  ctx.stroke();

  // Woven highlight strand
  ctx.strokeStyle = isTaut ? '#d64e3e' : '#b83c2f';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp tension vibration ticks when snapped taut
  if (isTaut) {
    const mx = (rope[0].x + rope[rope.length - 1].x) * 0.5;
    const my = (rope[0].y + rope[rope.length - 1].y) * 0.5;
    const ang = Math.atan2(rope[rope.length - 1].y - rope[0].y, rope[rope.length - 1].x - rope[0].x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    ctx.strokeStyle = 'rgba(182, 56, 43, 0.72)';
    ctx.lineWidth = 1.6;
    for (const off of [-18, 0, 18]) {
      const px = mx + Math.cos(ang) * off;
      const py = my + Math.sin(ang) * off;
      ctx.beginPath();
      ctx.moveTo(px + nx * 10, py + ny * 10);
      ctx.lineTo(px + nx * 20, py + ny * 20);
      ctx.moveTo(px - nx * 10, py - ny * 10);
      ctx.lineTo(px - nx * 20, py - ny * 20);
      ctx.stroke();
    }
  }

  // Collar snap ring flash
  if (dog.snapFlash > 0.02) {
    const r = 10 + (1 - dog.snapFlash) * 28;
    ctx.strokeStyle = `rgba(182, 56, 43, ${(dog.snapFlash * 0.85).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(dog.collarX, dog.collarY, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Brass snap clip at collar
  ctx.fillStyle = '#d9ad52';
  ctx.beginPath();
  ctx.arc(dog.collarX, dog.collarY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Tactile leather wrist-loop handle at cursor position
  const ang = Math.atan2(dog.collarY - handle.y, dog.collarX - handle.x);
  ctx.translate(handle.x, handle.y);
  ctx.rotate(ang);
  ctx.strokeStyle = '#3b241c';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(-18, 0, 17, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#b83c2f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-18, 0, 17, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Brass ferrule
  ctx.fillStyle = '#d9ad52';
  ctx.beginPath();
  ctx.roundRect(-4, -5.5, 9, 11, 2);
  ctx.fill();
  ctx.restore();
}

function drawDust() {
  for (const p of dust) {
    const a = (1 - p.life / p.maxLife) * 0.45;
    ctx.fillStyle = `rgba(124, 112, 92, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawBackdrop();
  drawHydrant(fixtures[0].x, groundY);
  drawLamppost(fixtures[1].x, groundY);
  drawScentCurls();
  drawDust();
  drawDog();
  drawRopeAndHandle();
}

function tick(now) {
  if (!lastFrame) lastFrame = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  if (initialized) {
    stepSimulation(dt);
    render();
  }
  requestAnimationFrame(tick);
}

layoutPositions(true);
render();
requestAnimationFrame(tick);
