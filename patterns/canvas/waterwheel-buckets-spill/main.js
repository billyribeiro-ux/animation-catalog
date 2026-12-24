import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants
const BUCKET_COUNT = 16;          // oak shroud buckets around wheel
const WHEEL_SWEEP = Math.PI * 1.45; // clockwise rotation across full scroll
const R_OUT = 176;                // outer bucket rim radius
const R_IN = 128;                 // inner sole-board radius
const MAX_CFS = 48;               // peak headrace water flow
const MAX_RPM = 11;               // peak wheel RPM (stone runs faster via gear ratio)
const DROP_COUNT = 64;            // pooled splash droplets & spray

// Virtual coordinate layout
const VW = 1280;
const VH = 720;
const WHEEL = { x: 462, y: 422 };
const LAUNDER_TOP = 196;
const LAUNDER_BOT = 224;
const LAUNDER_END = 488;
const POOL_Y = 614;
const WALL_X = 682;
const WALL_W = 36;
const MILL_X = WALL_X + WALL_W;
const MILL_W = 524;
const MILL_TOP = 104;
const MILL_BOT = 656;

// Exact meshing front-elevation gear train inside mill room
const GEAR1 = { x: 834, y: 422, r: 78, teeth: 24 };
const GEAR2 = { x: 951, y: 422, r: 39, teeth: 12 }; // 2:1 speed increase
const GEAR3 = { x: 1053, y: 422, r: 63, teeth: 20 }; // 1.2x wheel speed

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });
const outState = document.getElementById('out-state');
const outCfs = document.getElementById('out-cfs');
const outRpm = document.getElementById('out-rpm');
const outStone = document.getElementById('out-stone');
const railFill = document.getElementById('rail-fill');

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let vw = 1280;
let vh = 720;
let dpr = 1;

// Cached offscreen textures
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d', { alpha: false });
const mistSprite = document.createElement('canvas');
const lanternSprite = document.createElement('canvas');

// Deterministic splash & flour motes
const droplets = Array.from({ length: DROP_COUNT }, (_, i) => ({
  seed: (i * 0.6180339) % 1,
  phase: i / DROP_COUNT,
  spread: (((i * 73) % 100) / 100 - 0.5) * 2,
  r: 1.4 + ((i * 19) % 10) * 0.22,
  h: 18 + ((i * 31) % 34),
}));

const flourMotes = Array.from({ length: 28 }, (_, i) => ({
  phase: i / 28,
  spread: (((i * 53) % 100) / 100 - 0.5) * 44,
  yOff: ((i * 41) % 66),
  r: 1 + (i % 3) * 0.6,
}));

function buildSprites() {
  // Soft aerated mist sprite (no per-frame radial gradients)
  mistSprite.width = 128;
  mistSprite.height = 128;
  const mctx = mistSprite.getContext('2d');
  const mg = mctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  mg.addColorStop(0, 'rgba(220, 246, 248, 0.72)');
  mg.addColorStop(0.5, 'rgba(130, 206, 212, 0.26)');
  mg.addColorStop(1, 'rgba(90, 165, 175, 0)');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, 128, 128);

  // Warm mill lantern bloom sprite
  lanternSprite.width = 256;
  lanternSprite.height = 256;
  const lctx = lanternSprite.getContext('2d');
  const lg = lctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  lg.addColorStop(0, 'rgba(255, 224, 152, 0.95)');
  lg.addColorStop(0.32, 'rgba(235, 166, 78, 0.5)');
  lg.addColorStop(0.7, 'rgba(196, 112, 42, 0.16)');
  lg.addColorStop(1, 'rgba(160, 82, 24, 0)');
  lctx.fillStyle = lg;
  lctx.fillRect(0, 0, 256, 256);
}

function buildBackground() {
  bgCanvas.width = Math.max(1, Math.round(vw * dpr));
  bgCanvas.height = Math.max(1, Math.round(vh * dpr));
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Cool mossy slate exterior base
  const sky = bgCtx.createLinearGradient(0, 0, vw, vh);
  sky.addColorStop(0, '#10161a');
  sky.addColorStop(0.55, '#192328');
  sky.addColorStop(1, '#0e1417');
  bgCtx.fillStyle = sky;
  bgCtx.fillRect(0, 0, vw, vh);

  const scale = Math.min(vw / VW, vh / VH);
  const ox = (vw - VW * scale) * 0.5;
  const oy = (vh - VH * scale) * 0.5;

  bgCtx.save();
  bgCtx.translate(ox, oy);
  bgCtx.scale(scale, scale);

  // Exterior wet ashlar limestone wall behind waterwheel
  bgCtx.fillStyle = '#1d262b';
  bgCtx.fillRect(-200, 140, WALL_X + 220, VH - 60);

  for (let row = 0; row < 20; row++) {
    const y = 148 + row * 28;
    const shift = (row % 2) * 32;
    for (let col = -3; col < 14; col++) {
      const x = col * 64 + shift;
      const hash = Math.sin(row * 14.31 + col * 67.19) * 43758.5;
      const f = hash - Math.floor(hash);
      const tone = 30 + Math.floor(f * 18);
      bgCtx.fillStyle = `rgb(${tone - 2}, ${tone + 6}, ${tone + 8})`;
      bgCtx.fillRect(x + 1, y + 1, 62, 26);

      // Subtle damp moss streaks near wheel pit
      if (y > 380 && f > 0.72) {
        bgCtx.fillStyle = 'rgba(54, 96, 68, 0.28)';
        bgCtx.fillRect(x + 2, y + 1, 24, 9);
      }
    }
  }

  // Deep recessed arched stone wheel pit backing
  const pitGrad = bgCtx.createRadialGradient(WHEEL.x, WHEEL.y, 40, WHEEL.x, WHEEL.y, 240);
  pitGrad.addColorStop(0, '#0c1215');
  pitGrad.addColorStop(0.75, '#11191d');
  pitGrad.addColorStop(1, '#1c262a');
  bgCtx.fillStyle = pitGrad;
  bgCtx.beginPath();
  bgCtx.arc(WHEEL.x, WHEEL.y, 212, Math.PI, 0, false);
  bgCtx.lineTo(WHEEL.x + 212, POOL_Y + 40);
  bgCtx.lineTo(WHEEL.x - 212, POOL_Y + 40);
  bgCtx.closePath();
  bgCtx.fill();

  // Dressed stone arch ring around waterwheel
  bgCtx.strokeStyle = '#334147';
  bgCtx.lineWidth = 10;
  bgCtx.beginPath();
  bgCtx.arc(WHEEL.x, WHEEL.y, 215, Math.PI, 0, false);
  bgCtx.stroke();

  // Timber trestle supports under left launder flume
  bgCtx.fillStyle = '#3b281c';
  for (const tx of [120, 268]) {
    bgCtx.fillRect(tx - 8, LAUNDER_BOT, 16, POOL_Y - LAUNDER_BOT + 12);
    bgCtx.fillStyle = '#4e3525';
    bgCtx.fillRect(tx - 8, LAUNDER_BOT, 5, POOL_Y - LAUNDER_BOT + 12);
    bgCtx.fillStyle = '#3b281c';
  }
  // Diagonal brace
  bgCtx.strokeStyle = '#352318';
  bgCtx.lineWidth = 8;
  bgCtx.beginPath();
  bgCtx.moveTo(120, 340);
  bgCtx.lineTo(268, 250);
  bgCtx.moveTo(268, 340);
  bgCtx.lineTo(120, 250);
  bgCtx.stroke();

  // Stone tailrace basin walls & foundation
  bgCtx.fillStyle = '#182125';
  bgCtx.fillRect(-260, POOL_Y, WALL_X + 260, VH - POOL_Y + 120);

  // Heavy pitched slate mill roof crowning the dividing wall & cutaway room
  bgCtx.fillStyle = '#23282e';
  bgCtx.beginPath();
  bgCtx.moveTo(WALL_X - 24, MILL_TOP + 22);
  bgCtx.lineTo(WALL_X + MILL_W * 0.52, MILL_TOP - 68);
  bgCtx.lineTo(MILL_X + MILL_W + 30, MILL_TOP + 22);
  bgCtx.closePath();
  bgCtx.fill();
  bgCtx.strokeStyle = '#48525c';
  bgCtx.lineWidth = 3;
  bgCtx.stroke();

  // Thick stone dividing wall separating wet exterior wheel from dry mill room
  bgCtx.fillStyle = '#2d353a';
  bgCtx.fillRect(WALL_X, MILL_TOP, WALL_W, MILL_BOT - MILL_TOP + 120);
  bgCtx.strokeStyle = '#4d585e';
  bgCtx.lineWidth = 2;
  for (let wy = MILL_TOP + 18; wy < MILL_BOT + 60; wy += 32) {
    bgCtx.beginPath();
    bgCtx.moveTo(WALL_X, wy);
    bgCtx.lineTo(WALL_X + WALL_W, wy);
    bgCtx.stroke();
  }

  // Arched bearing aperture piercing dividing wall for axle
  bgCtx.fillStyle = '#15181b';
  bgCtx.fillRect(WALL_X - 2, WHEEL.y - 26, WALL_W + 4, 52);

  bgCtx.restore();
}

function drawMillRoomInterior(phi, p) {
  const lampPower = 0.2 + p * 0.8;

  // Base warm timber cutaway mill room backdrop
  const roomGrad = bgCtx.createLinearGradient(MILL_X, MILL_TOP, MILL_X, MILL_BOT);
  roomGrad.addColorStop(0, '#241b15');
  roomGrad.addColorStop(0.55, '#342419');
  roomGrad.addColorStop(1, '#1d140f');
  ctx.fillStyle = roomGrad;
  ctx.fillRect(MILL_X, MILL_TOP + 16, MILL_W, MILL_BOT - MILL_TOP - 16);

  // Horizontal oak plank floor deck & timber framing inside mill
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.lineWidth = 1.5;
  for (let y = MILL_TOP + 46; y < MILL_BOT; y += 26) {
    ctx.beginPath();
    ctx.moveTo(MILL_X, y);
    ctx.lineTo(MILL_X + MILL_W, y);
    ctx.stroke();
  }

  // Recessed dusk attic window inside upper-right mill room
  const wx = 1146;
  const wy = 166;
  const wg = ctx.createLinearGradient(wx, wy, wx, wy + 78);
  wg.addColorStop(0, '#30495f');
  wg.addColorStop(1, '#587285');
  ctx.fillStyle = wg;
  ctx.fillRect(wx, wy, 56, 78);
  ctx.strokeStyle = '#1c1510';
  ctx.lineWidth = 4;
  ctx.strokeRect(wx, wy, 56, 78);
  ctx.beginPath();
  ctx.moveTo(wx + 28, wy);
  ctx.lineTo(wx + 28, wy + 78);
  ctx.moveTo(wx, wy + 39);
  ctx.lineTo(wx + 56, wy + 39);
  ctx.stroke();

  // Warm lantern radial light bloom centered directly on hanging bulb
  ctx.save();
  ctx.globalAlpha = 0.22 + lampPower * 0.85;
  ctx.drawImage(lanternSprite, 946 - 230, 198 - 230, 460, 460);
  ctx.restore();

  // Heavy oak millstone mezzanine platform floor (clears gear teeth cleanly)
  ctx.fillStyle = '#4e3422';
  ctx.fillRect(MILL_X, 336, MILL_W, 13);
  ctx.fillStyle = '#734f35';
  ctx.fillRect(MILL_X, 336, MILL_W, 3);
  ctx.fillStyle = '#3b2618';
  ctx.fillRect(MILL_X, MILL_BOT - 38, MILL_W, 44);
  ctx.fillStyle = '#62422b';
  ctx.fillRect(MILL_X, MILL_BOT - 38, MILL_W, 3);

  // Exterior structural cutaway border frame
  ctx.strokeStyle = '#5a4636';
  ctx.lineWidth = 6;
  ctx.strokeRect(MILL_X, MILL_TOP + 16, MILL_W, MILL_BOT - MILL_TOP - 16);

  // Hanging wrought-iron oil lantern above gear room
  const lx = 946;
  const ly = 186;
  ctx.strokeStyle = '#24201c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(lx, MILL_TOP + 16);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = '#2e2721';
  ctx.fillRect(lx - 9, ly, 18, 4);
  ctx.fillStyle = lampPower > 0.4 ? '#ffe49e' : '#b88242';
  ctx.beginPath();
  ctx.arc(lx, ly + 12, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // --- Horizontal Main Axle Shaft coming through stone arch bearing ---
  ctx.fillStyle = '#5c412c';
  ctx.fillRect(WHEEL.x + R_OUT - 6, WHEEL.y - 10, GEAR1.x - (WHEEL.x + R_OUT - 6), 20);
  ctx.fillStyle = '#8b6647';
  ctx.fillRect(WHEEL.x + R_OUT - 6, WHEEL.y - 8, GEAR1.x - (WHEEL.x + R_OUT - 6), 5);
  // Bronze bearing collar in wall arch
  ctx.fillStyle = '#c8924d';
  ctx.fillRect(WALL_X + 6, WHEEL.y - 16, 24, 32);

  // --- Vertical King Spindle linking GEAR3 up into Millstone ---
  ctx.fillStyle = '#6d7378';
  ctx.fillRect(GEAR3.x - 6, 260, 12, GEAR3.y - 260);
  ctx.fillStyle = '#c2c8cc';
  ctx.fillRect(GEAR3.x - 2, 260, 3, GEAR3.y - 260);
  ctx.fillStyle = '#c8924d';
  ctx.fillRect(GEAR3.x - 11, 333, 22, 6);

  // --- Interlocking Gear Train (exact counter-rotating tooth ratios!) ---
  const drawGear = (g, angle, bodyCol, rimCol, teethCol) => {
    ctx.save();
    ctx.translate(g.x, g.y);

    // Subtle rotation streak arc when driving briskly
    if (p > 0.35) {
      const sa = (p - 0.35) / 0.65;
      ctx.strokeStyle = `rgba(235, 170, 82, ${(sa * 0.42).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const dir = angle >= 0 ? 1 : -1;
      ctx.arc(0, 0, g.r + 12, angle - dir * 0.6, angle - dir * 0.08, dir < 0);
      ctx.stroke();
    }

    ctx.rotate(angle);

    // Teeth (tight interlocking mesh)
    const toothH = 10.5;
    const toothW = (Math.PI * 2 * g.r) / (g.teeth * 2.05);
    ctx.fillStyle = teethCol;
    for (let i = 0; i < g.teeth; i++) {
      const a = (i / g.teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(g.r - 4, -toothW * 0.5, toothH + 2, toothW);
      ctx.restore();
    }

    // Outer wheel body
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(0, 0, g.r, 0, Math.PI * 2);
    ctx.fill();

    // Inner recessed spoked cutouts
    ctx.fillStyle = '#241912';
    const spokes = g.teeth >= 20 ? 6 : 4;
    for (let i = 0; i < spokes; i++) {
      const a0 = (i / spokes) * Math.PI * 2 + 0.18;
      const a1 = ((i + 1) / spokes) * Math.PI * 2 - 0.18;
      ctx.beginPath();
      ctx.arc(0, 0, g.r * 0.72, a0, a1, false);
      ctx.arc(0, 0, g.r * 0.28, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }

    // Rim & brass hub cap
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, g.r - 1.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#c8924d';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(9, g.r * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241b15';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  drawGear(GEAR1, phi, '#6e492c', '#9e6f46', '#c89c68');
  drawGear(GEAR2, -phi * (GEAR1.teeth / GEAR2.teeth) + 0.26, '#3e464d', '#79858f', '#9ba7b0');
  drawGear(GEAR3, phi * (GEAR1.teeth / GEAR3.teeth) + 0.08, '#5a3b24', '#c8924d', '#d9a86c');

  // --- Cutaway Millstone, Grain Hopper & Flour Chute ---
  const mx = GEAR3.x;
  const bedY = 314;

  // Lower stationary bedstone
  ctx.fillStyle = '#6c6862';
  ctx.fillRect(mx - 58, bedY, 116, 26);
  ctx.strokeStyle = '#9b968e';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx - 58, bedY, 116, 26);

  // Rotating upper runner millstone with oscillating stone furrows
  ctx.fillStyle = '#8b857c';
  ctx.fillRect(mx - 58, bedY - 28, 116, 26);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mx - 56, bedY - 26, 112, 22);
  ctx.clip();
  ctx.strokeStyle = '#4e4943';
  ctx.lineWidth = 2.4;
  const furrowShift = (phi * 48) % 24;
  for (let fx = mx - 80; fx < mx + 86; fx += 24) {
    ctx.beginPath();
    ctx.moveTo(fx + furrowShift, bedY - 28);
    ctx.lineTo(fx + furrowShift + 10, bedY - 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#d9b580';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(mx - 58, bedY - 28, 116, 26);

  // Timber tapered grain hopper above runner stone
  ctx.fillStyle = '#734e30';
  ctx.beginPath();
  ctx.moveTo(mx - 44, bedY - 94);
  ctx.lineTo(mx + 44, bedY - 94);
  ctx.lineTo(mx + 14, bedY - 34);
  ctx.lineTo(mx - 14, bedY - 34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a87b52';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Golden grain mound peeking atop hopper
  ctx.fillStyle = '#e5b961';
  ctx.beginPath();
  ctx.ellipse(mx, bedY - 94, 42, 9, 0, Math.PI, 0, false);
  ctx.fill();

  // Wooden flour chute & rising burlap grain sack on right
  ctx.strokeStyle = '#734e30';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(mx + 58, bedY - 4);
  ctx.lineTo(mx + 106, bedY + 28);
  ctx.stroke();

  // Flour stream pouring into sack when mill runs
  if (p > 0.25) {
    const fl = (p - 0.25) / 0.75;
    ctx.strokeStyle = `rgba(246, 232, 198, ${(fl * 0.92).toFixed(3)})`;
    ctx.lineWidth = 2 + fl * 4;
    ctx.beginPath();
    ctx.moveTo(mx + 106, bedY + 28);
    ctx.lineTo(mx + 106, 548);
    ctx.stroke();

    // Floating golden flour dust motes near stone & chute
    for (let i = 0; i < flourMotes.length; i++) {
      const m = flourMotes[i];
      const age = (m.phase + p * 2.2) % 1;
      const fx = mx + 92 + m.spread * age;
      const fy = bedY + 22 + m.yOff + age * 140;
      ctx.fillStyle = `rgba(246, 224, 174, ${(Math.sin(age * Math.PI) * fl * 0.65).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Burlap flour sack on floor deck
  const sx = mx + 106;
  const sy = MILL_BOT - 38;
  ctx.fillStyle = '#a88a62';
  ctx.beginPath();
  ctx.moveTo(sx - 24, sy);
  ctx.quadraticCurveTo(sx - 30, sy - 42, sx - 16, sy - 64);
  ctx.lineTo(sx + 16, sy - 64);
  ctx.quadraticCurveTo(sx + 30, sy - 42, sx + 24, sy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6f583c';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle room label inside top left corner of cutaway
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = `rgba(243, 239, 230, ${(0.55 + p * 0.42).toFixed(3)})`;
  ctx.textAlign = 'left';
  ctx.fillText('MILL GEARING · 1 : 2 : 1.2 RATIO', MILL_X + 18, MILL_TOP + 38);
}

function drawLaunderAndJet(p) {
  const flow = 0.25 + p * 0.75;

  // Timber flume trough running left -> crown of waterwheel
  ctx.fillStyle = '#473020';
  ctx.fillRect(-140, LAUNDER_TOP, LAUNDER_END + 140, LAUNDER_BOT - LAUNDER_TOP + 8);
  ctx.fillStyle = '#63432d';
  ctx.fillRect(-140, LAUNDER_BOT, LAUNDER_END + 140, 8);

  // Flowing bright turquoise water inside launder trough
  const waterH = 10 + flow * 14;
  const wg = ctx.createLinearGradient(0, LAUNDER_BOT - waterH, 0, LAUNDER_BOT);
  wg.addColorStop(0, '#9cf0f2');
  wg.addColorStop(0.45, '#42b6bc');
  wg.addColorStop(1, '#1d6970');
  ctx.fillStyle = wg;
  ctx.fillRect(-140, LAUNDER_BOT - waterH, LAUNDER_END + 140, waterH);

  // Whitewater flow streak lines inside flume
  ctx.strokeStyle = 'rgba(235, 255, 255, 0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const sx = ((i * 98 + p * 420) % (LAUNDER_END + 80)) - 60;
    ctx.beginPath();
    ctx.moveTo(sx, LAUNDER_BOT - waterH * 0.55);
    ctx.lineTo(sx + 34, LAUNDER_BOT - waterH * 0.55);
    ctx.stroke();
  }

  // Timber sluice gate rising vertically as flow opens
  const gateLift = p * 22;
  ctx.fillStyle = '#332217';
  ctx.fillRect(422, LAUNDER_TOP - 32 - gateLift, 8, 56);
  ctx.fillStyle = '#c8924d';
  ctx.fillRect(418, LAUNDER_TOP - 36 - gateLift, 16, 6);

  // Parabolic headrace pouring jet from launder mouth into crown bucket
  const jetW = 8 + flow * 18;
  const jg = ctx.createLinearGradient(LAUNDER_END - 8, LAUNDER_BOT, LAUNDER_END + 64, 290);
  jg.addColorStop(0, 'rgba(180, 248, 250, 0.96)');
  jg.addColorStop(0.45, 'rgba(72, 188, 196, 0.9)');
  jg.addColorStop(1, 'rgba(220, 248, 250, 0.78)');
  ctx.fillStyle = jg;
  ctx.beginPath();
  ctx.moveTo(LAUNDER_END - 4, LAUNDER_BOT - waterH + 2);
  ctx.quadraticCurveTo(LAUNDER_END + 28, LAUNDER_BOT + 2, LAUNDER_END + 36, 276);
  ctx.lineTo(LAUNDER_END + 36 - jetW, 276);
  ctx.quadraticCurveTo(LAUNDER_END + 10, LAUNDER_BOT + 6, LAUNDER_END - 4, LAUNDER_BOT);
  ctx.closePath();
  ctx.fill();
}

function drawWaterwheelAndSpill(phi, p) {
  const flow = 0.25 + p * 0.75;
  // How far down the front arc buckets have been filled so far
  const maxFilledAngle = -1.2 + Math.min(1, p * 2.1) * 2.75; // stop 0 fills top crown only!

  ctx.save();
  ctx.translate(WHEEL.x, WHEEL.y);

  // Back wooden shroud rim shadow
  ctx.fillStyle = '#241911';
  ctx.beginPath();
  ctx.arc(0, 0, R_OUT, 0, Math.PI * 2);
  ctx.fill();

  // Inner dark recessed drum
  ctx.fillStyle = '#18110c';
  ctx.beginPath();
  ctx.arc(0, 0, R_IN, 0, Math.PI * 2);
  ctx.fill();

  // Draw all 16 elbow shroud buckets + horizontal clipped turquoise water!
  const step = (Math.PI * 2) / BUCKET_COUNT;
  const spillSources = [];

  for (let i = 0; i < BUCKET_COUNT; i++) {
    const a0 = i * step + phi;
    const normA = ((((a0 + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    const aMid = a0 + step * 0.5;
    const normMid = ((((aMid + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

    // Bucket inner/outer pocket vertices
    const pIn0 = { x: Math.cos(a0) * R_IN, y: Math.sin(a0) * R_IN };
    const pIn1 = { x: Math.cos(a0 + step) * R_IN, y: Math.sin(a0 + step) * R_IN };
    const pOut0 = { x: Math.cos(a0 + 0.08) * R_OUT, y: Math.sin(a0 + 0.08) * R_OUT };
    const pOut1 = { x: Math.cos(a0 + step + 0.08) * R_OUT, y: Math.sin(a0 + step + 0.08) * R_OUT };

    // Determine water level inside each bucket on descending front side (-1.52 -> +1.55)
    let fill = 0;
    if (normMid > -1.52 && normMid < 1.56 && normMid < maxFilledAngle) {
      if (normMid < -0.5) {
        fill = 0.85 * flow + 0.15;
      } else if (normMid < 0.35) {
        fill = 0.94 * flow + 0.06;
      } else {
        // Tipping and spilling visibly down lower front arc!
        const spillFrac = (normMid - 0.35) / (1.56 - 0.35);
        fill = Math.max(0, (1 - spillFrac * 0.96) * flow * 0.96);
        if (fill > 0.06 && p > 0.16) {
          spillSources.push({
            x: WHEEL.x + pOut1.x,
            y: WHEEL.y + pOut1.y,
            strength: Math.sin(spillFrac * Math.PI) * flow,
            ang: normMid,
          });
        }
      }
    }

    // Clip to bucket pocket and paint horizontal water fill
    if (fill > 0.04) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pIn0.x, pIn0.y);
      ctx.lineTo(pOut0.x, pOut0.y);
      ctx.lineTo(pOut1.x, pOut1.y);
      ctx.lineTo(pIn1.x, pIn1.y);
      ctx.closePath();
      ctx.clip();

      const minY = Math.min(pIn0.y, pIn1.y, pOut0.y, pOut1.y);
      const maxY = Math.max(pIn0.y, pIn1.y, pOut0.y, pOut1.y);
      const waterTop = maxY - (maxY - minY) * Math.min(1, fill * 1.18);

      const bwg = ctx.createLinearGradient(0, waterTop, 0, maxY);
      bwg.addColorStop(0, '#aaf4f5');
      bwg.addColorStop(0.35, '#42b8be');
      bwg.addColorStop(1, '#1d6970');
      ctx.fillStyle = bwg;
      ctx.fillRect(-R_OUT - 10, waterTop, R_OUT * 2 + 20, maxY - waterTop + 6);
      ctx.restore();
    }

    // Oak divider vane separating buckets
    ctx.strokeStyle = '#6c492d';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(pIn0.x, pIn0.y);
    ctx.lineTo(pOut0.x, pOut0.y);
    ctx.stroke();

    // Subtle dark wet timber rim highlight
    ctx.strokeStyle = normA > -1.4 && normA < 1.5 && p > 0.1 ? '#8ec8cc' : '#8b6342';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pOut0.x, pOut0.y);
    ctx.lineTo(pOut1.x, pOut1.y);
    ctx.stroke();
  }

  // Heavy oak cross-arm wheel spokes (rotate clockwise with phi)
  ctx.save();
  ctx.rotate(phi);
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillStyle = '#4f3521';
    ctx.fillRect(14, -7.5, R_IN - 12, 15);
    ctx.fillStyle = '#734f33';
    ctx.fillRect(14, -5.5, R_IN - 12, 4);
    ctx.restore();
  }
  ctx.restore();

  // Outer wrought-iron shroud band & inner sole ring
  ctx.strokeStyle = '#3d2a1c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, R_OUT, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#252a2e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, R_OUT + 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#4f3521';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, R_IN, 0, Math.PI * 2);
  ctx.stroke();

  // Central iron axle flange hub
  ctx.fillStyle = '#2b3034';
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8924d';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // --- Curving Spill Ribbons pouring from tipping bottom buckets into tailrace ---
  if (spillSources.length > 0) {
    ctx.save();
    for (const s of spillSources) {
      const rw = 8 + s.strength * 16;
      const sg = ctx.createLinearGradient(s.x, s.y, s.x + 16, POOL_Y);
      sg.addColorStop(0, `rgba(198, 250, 252, ${(0.62 + s.strength * 0.35).toFixed(3)})`);
      sg.addColorStop(0.52, `rgba(74, 198, 206, ${(0.52 + s.strength * 0.42).toFixed(3)})`);
      sg.addColorStop(1, `rgba(235, 252, 254, ${(0.38 + s.strength * 0.55).toFixed(3)})`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(s.x - rw * 0.48, s.y);
      ctx.quadraticCurveTo(s.x + 18, (s.y + POOL_Y) * 0.5, s.x + 28, POOL_Y + 4);
      ctx.lineTo(s.x - 10, POOL_Y + 4);
      ctx.quadraticCurveTo(s.x - 4, (s.y + POOL_Y) * 0.5, s.x + rw * 0.48, s.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTailraceAndSplash(p) {
  const turbulence = Math.max(0, (p - 0.14) / 0.86);

  // Tailrace rushing pool gradient
  const pg = ctx.createLinearGradient(0, POOL_Y, 0, VH + 40);
  pg.addColorStop(0, '#3caab0');
  pg.addColorStop(0.22, '#1d666e');
  pg.addColorStop(1, '#0b2226');
  ctx.fillStyle = pg;
  ctx.fillRect(-260, POOL_Y, WALL_X + 260, VH - POOL_Y + 120);

  // Animated rippling whitewater surface crest
  ctx.fillStyle = `rgba(218, 248, 250, ${(0.28 + turbulence * 0.62).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(-260, POOL_Y + 8);
  for (let x = -260; x <= WALL_X; x += 14) {
    const wave =
      Math.sin(x * 0.045 + p * 26) * (1.2 + turbulence * 4.5) +
      Math.cos(x * 0.09 - p * 18) * (turbulence * 2.5);
    ctx.lineTo(x, POOL_Y + wave);
  }
  ctx.lineTo(WALL_X, POOL_Y + 10);
  ctx.closePath();
  ctx.fill();

  // Rising luminous mist clouds at splash zone below tipping buckets
  if (turbulence > 0.05) {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const mx = WHEEL.x + 28 + i * 32 + Math.sin(p * 8 + i) * 14;
      const my = POOL_Y - 12 - (i % 3) * 14;
      const mr = 42 + turbulence * 54;
      ctx.globalAlpha = turbulence * (0.28 + (i % 2) * 0.14);
      ctx.drawImage(mistSprite, mx - mr, my - mr, mr * 2, mr * 2);
    }
    ctx.restore();

    // Sparkling splash droplets arcing up off tailrace
    ctx.save();
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      const age = (d.phase + p * 2.8) % 1;
      const dx = WHEEL.x + 92 + d.spread * (26 + age * 88);
      const dy = POOL_Y - Math.sin(age * Math.PI) * d.h * (0.35 + turbulence * 0.9);
      ctx.fillStyle = `rgba(226, 250, 252, ${(Math.sin(age * Math.PI) * turbulence * 0.88).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function updateTelemetry(p) {
  outCfs.textContent = `${Math.round(12 + p * (MAX_CFS - 12))} cfs`;
  const rpm = Math.pow(p, 0.82) * MAX_RPM;
  outRpm.textContent = `${rpm.toFixed(1)} rpm`;
  outStone.textContent = `${(rpm * (GEAR1.teeth / GEAR3.teeth)).toFixed(1)} rpm`;
  outState.textContent = p < 0.2 ? 'Filling crown' : p < 0.7 ? 'Spill streaming' : 'Full mill drive';
  railFill.style.transform = `scaleY(${p.toFixed(4)})`;
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const phi = clamped * WHEEL_SWEEP;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0, vw, vh);

  const scale = Math.min(vw / VW, vh / VH);
  const ox = (vw - VW * scale) * 0.5;
  const oy = (vh - VH * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawMillRoomInterior(phi, clamped);
  drawLaunderAndJet(clamped);
  drawWaterwheelAndSpill(phi, clamped);
  drawTailraceAndSplash(clamped);

  ctx.restore();
}

const proxy = { p: 0 };

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(vw * dpr));
  canvas.height = Math.max(1, Math.round(vh * dpr));
  buildBackground();
  render(proxy.p);
}

async function init() {
  buildSprites();
  await Promise.all([
    document.fonts.load('600 10px "Inter Var"'),
    document.fonts.load('620 38px "Mona Sans Var"'),
  ]);
  resize();
  updateTelemetry(0);

  if (prefersReduced) {
    ScrollTrigger.create({
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        proxy.p = self.progress;
        updateTelemetry(proxy.p);
        render(proxy.p);
      },
    });
  } else {
    gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
      },
      onUpdate: () => {
        updateTelemetry(proxy.p);
        render(proxy.p);
      },
    });
  }

  window.addEventListener('resize', resize, { passive: true });
}

init();
