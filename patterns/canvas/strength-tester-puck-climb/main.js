import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const elPhase = document.getElementById('val-phase');
const elAlt = document.getElementById('val-alt');
const elVel = document.getElementById('val-vel');
const elArc = document.getElementById('val-arc');
const elHint = document.getElementById('hint');

// Logical design coordinates (1280 x 720)
const W = 1280;
const H = 720;

// Tower geometry cleanly framed on right side, leaving left column clear for copy
const TOWER_X = 918;
const TOWER_W = 112;
const BOARDWALK_Y = 636;
const RAIL_TOP_Y = 182;
const RAIL_BOT_Y = 588;
const BELL_Y = 140;

// Anvil pad and mallet pivot (calibrated so mallet head hits dead-center on pad at +8 deg!)
const PAD_X = 742;
const PAD_REST_Y = 586;
const PIVOT = { x: 540, y: 544 };
const HANDLE_LEN = 202;

// Pre-seeded spark burst particles for bell ring climax
const SPARKS = Array.from({ length: 42 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898) * 43758.5453;
  const r1 = s1 - Math.floor(s1);
  const s2 = Math.sin(i * 78.233 + 1.9) * 43758.5453;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 41.721 + 0.7) * 43758.5453;
  const r3 = s3 - Math.floor(s3);
  const angle = -Math.PI * 0.92 + r1 * Math.PI * 1.84;
  return {
    angle,
    speed: 68 + r2 * 165,
    size: 1.8 + r3 * 2.8,
    gold: r2 > 0.35,
  };
});

// Pre-seeded dusk stars
const STARS = Array.from({ length: 58 }, (_, i) => {
  const s1 = Math.sin(i * 93.17 + 0.4) * 43758.5453;
  const r1 = s1 - Math.floor(s1);
  const s2 = Math.sin(i * 39.42 + 2.2) * 43758.5453;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 19.71 + 4.1) * 43758.5453;
  const r3 = s3 - Math.floor(s3);
  return {
    x: 24 + r1 * (W - 48),
    y: 18 + r2 * 300,
    r: 0.7 + r3 * 1.3,
    a: 0.25 + r1 * 0.65,
  };
});

// Pre-baked offscreen canvases for zero per-frame allocations
const bgCanvas = document.createElement('canvas');
bgCanvas.width = W;
bgCanvas.height = H;

const bulbGlowCanvas = document.createElement('canvas');
bulbGlowCanvas.width = 64;
bulbGlowCanvas.height = 64;

const bellFlashCanvas = document.createElement('canvas');
bellFlashCanvas.width = 480;
bellFlashCanvas.height = 480;

const woodCanvas = document.createElement('canvas');
woodCanvas.width = 128;
woodCanvas.height = 128;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function bakeAssets() {
  // 1. Tungsten warm bulb glow sprite
  const bc = bulbGlowCanvas.getContext('2d');
  const bg = bc.createRadialGradient(32, 32, 2, 32, 32, 30);
  bg.addColorStop(0, 'rgba(255, 250, 214, 1)');
  bg.addColorStop(0.26, 'rgba(255, 198, 86, 0.85)');
  bg.addColorStop(0.62, 'rgba(255, 132, 48, 0.28)');
  bg.addColorStop(1, 'rgba(255, 120, 40, 0)');
  bc.fillStyle = bg;
  bc.fillRect(0, 0, 64, 64);

  // 2. Radiant brass bell ring flash halo sprite
  const fc = bellFlashCanvas.getContext('2d');
  const fg = fc.createRadialGradient(240, 240, 12, 240, 240, 234);
  fg.addColorStop(0, 'rgba(255, 254, 234, 1)');
  fg.addColorStop(0.18, 'rgba(255, 224, 128, 0.92)');
  fg.addColorStop(0.42, 'rgba(255, 162, 68, 0.45)');
  fg.addColorStop(0.72, 'rgba(235, 92, 62, 0.14)');
  fg.addColorStop(1, 'rgba(235, 92, 62, 0)');
  fc.fillStyle = fg;
  fc.fillRect(0, 0, 480, 480);

  // 3. Subtle painted wood-grain pattern
  const wc = woodCanvas.getContext('2d');
  wc.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 42; i++) {
    const x = (i / 42) * 128;
    wc.fillStyle = i % 2 === 0 ? 'rgba(62,30,18,0.055)' : 'rgba(255,238,210,0.04)';
    wc.fillRect(x, 0, 1.8, 128);
  }

  // 4. Bake twilight carnival midway background scene
  const c = bgCanvas.getContext('2d');

  // Dusk twilight sky gradient
  const sky = c.createLinearGradient(0, 0, 0, BOARDWALK_Y);
  sky.addColorStop(0, '#121026');
  sky.addColorStop(0.32, '#241c3f');
  sky.addColorStop(0.62, '#5a324e');
  sky.addColorStop(0.84, '#a64d4e');
  sky.addColorStop(1, '#df8d52');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, BOARDWALK_Y);

  // Quiet top-left sky vignette for extra headline crispness
  const vig = c.createRadialGradient(160, 110, 30, 210, 130, 480);
  vig.addColorStop(0, 'rgba(12, 10, 26, 0.42)');
  vig.addColorStop(1, 'rgba(12, 10, 26, 0)');
  c.fillStyle = vig;
  c.fillRect(0, 0, 660, 380);

  // Twilight stars
  c.fillStyle = '#fff3d6';
  for (const s of STARS) {
    c.globalAlpha = s.a;
    c.beginPath();
    c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;

  // Distant silhouettes: Ferris wheel on center-left horizon
  const fwx = 496;
  const fwy = 498;
  const fwr = 116;
  c.save();
  c.strokeStyle = 'rgba(26, 18, 38, 0.62)';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(fwx, fwy, fwr, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 2;
  c.beginPath();
  c.arc(fwx, fwy, fwr * 0.78, 0, Math.PI * 2);
  c.stroke();

  // Support A-frame legs
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(fwx - 42, BOARDWALK_Y);
  c.lineTo(fwx, fwy);
  c.lineTo(fwx + 42, BOARDWALK_Y);
  c.stroke();

  // Spokes + faint warm cabin lights
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const gx = fwx + Math.cos(a) * fwr;
    const gy = fwy + Math.sin(a) * fwr;
    c.strokeStyle = 'rgba(26, 18, 38, 0.48)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(fwx, fwy);
    c.lineTo(gx, gy);
    c.stroke();

    c.drawImage(bulbGlowCanvas, gx - 10, gy - 10, 20, 20);
  }
  c.restore();

  // Distant striped carnival marquee tent silhouettes along the boardwalk
  const drawTent = (cx, baseW, h, flag) => {
    c.fillStyle = '#24182e';
    c.beginPath();
    c.moveTo(cx - baseW * 0.5, BOARDWALK_Y);
    c.lineTo(cx - baseW * 0.44, BOARDWALK_Y - h * 0.48);
    c.quadraticCurveTo(cx - baseW * 0.14, BOARDWALK_Y - h * 0.65, cx, BOARDWALK_Y - h);
    c.quadraticCurveTo(cx + baseW * 0.14, BOARDWALK_Y - h * 0.65, cx + baseW * 0.44, BOARDWALK_Y - h * 0.48);
    c.lineTo(cx + baseW * 0.5, BOARDWALK_Y);
    c.closePath();
    c.fill();
    if (flag) {
      c.strokeStyle = '#d8824c';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(cx, BOARDWALK_Y - h);
      c.lineTo(cx, BOARDWALK_Y - h - 18);
      c.stroke();
      c.fillStyle = '#cf5242';
      c.beginPath();
      c.moveTo(cx, BOARDWALK_Y - h - 18);
      c.lineTo(cx + 22, BOARDWALK_Y - h - 12);
      c.lineTo(cx, BOARDWALK_Y - h - 6);
      c.closePath();
      c.fill();
    }
  };

  drawTent(140, 240, 96, true);
  drawTent(340, 170, 74, false);
  drawTent(1168, 250, 108, true);

  // Subtle horizon warmth glow behind boardwalk
  const hzGlow = c.createRadialGradient(TOWER_X, BOARDWALK_Y, 40, TOWER_X, BOARDWALK_Y, 440);
  hzGlow.addColorStop(0, 'rgba(255, 168, 86, 0.28)');
  hzGlow.addColorStop(1, 'rgba(255, 140, 68, 0)');
  c.fillStyle = hzGlow;
  c.fillRect(0, 220, W, BOARDWALK_Y - 220);

  // Overhead festoon string lights draped cleanly at right side & low horizon
  const drawStringLights = (x0, y0, x1, y1, sag, count) => {
    c.strokeStyle = 'rgba(28, 20, 32, 0.72)';
    c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const sx = lerp(x0, x1, u);
      const sy = lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag;
      if (i === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    }
    c.stroke();

    for (let i = 1; i < count; i++) {
      const u = i / count;
      const sx = lerp(x0, x1, u);
      const sy = lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag + 4;
      c.drawImage(bulbGlowCanvas, sx - 13, sy - 13, 26, 26);
      c.fillStyle = '#fff5cf';
      c.beginPath();
      c.arc(sx, sy, 2.3, 0, Math.PI * 2);
      c.fill();
    }
  };

  drawStringLights(974, 210, 1280, 152, 54, 7);
  drawStringLights(48, 434, 440, 412, 42, 8);
  drawStringLights(1002, 424, 1280, 396, 38, 6);

  // Weathered timber boardwalk planks
  const deck = c.createLinearGradient(0, BOARDWALK_Y, 0, H);
  deck.addColorStop(0, '#462c28');
  deck.addColorStop(0.28, '#301d1c');
  deck.addColorStop(1, '#1a1012');
  c.fillStyle = deck;
  c.fillRect(0, BOARDWALK_Y, W, H - BOARDWALK_Y);

  // Top edge warm highlight lip
  c.fillStyle = 'rgba(244, 168, 96, 0.34)';
  c.fillRect(0, BOARDWALK_Y, W, 2.5);

  // Perspective plank seams
  const vpX = W * 0.54;
  const vpY = 390;
  c.strokeStyle = 'rgba(10, 6, 8, 0.5)';
  c.lineWidth = 1.4;
  for (let i = -8; i <= 14; i++) {
    const bx = i * 86;
    const tx0 = vpX + ((bx - vpX) * (BOARDWALK_Y - vpY)) / (H - vpY);
    c.beginPath();
    c.moveTo(tx0, BOARDWALK_Y);
    c.lineTo(bx, H);
    c.stroke();
  }
  c.strokeStyle = 'rgba(10, 6, 8, 0.35)';
  c.beginPath();
  c.moveTo(0, BOARDWALK_Y + 28);
  c.lineTo(W, BOARDWALK_Y + 28);
  c.moveTo(0, BOARDWALK_Y + 58);
  c.lineTo(W, BOARDWALK_Y + 58);
  c.stroke();
}

bakeAssets();

let patWood = null;
let dpr = 1;
let cw = W;
let ch = H;
let currentT = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  patWood = ctx.createPattern(woodCanvas, 'repeat');
  render(currentT);
}

// Compute physically evocative mallet + puck + bell choreography across t = 0..1
function getState(t) {
  // t=0.00: Hammer raised (-112 deg), puck resting at bottom
  // t=0.00..0.18: Mallet accelerates furiously downward -> strikes anvil at t=0.18
  // t=0.18..0.88: Puck climbs under gravity deceleration: h(u) = 1 - (1 - u)^2.15
  // t=0.50: Puck clearly mid-climb (~63% height, 11.3 ft), glowing spark wake, bulbs lighting!
  // t=0.88..1.00: Bell struck! Impact flash blooms & holds strong right through t=1.0!
  let malletDeg, padDepress, puckH, puckVelNorm, impactFlash, bellTilt, phase;

  if (t < 0.18) {
    const u = t / 0.18;
    // Accelerating downward swing
    malletDeg = lerp(-112, 8, u * u);
    padDepress = u > 0.9 ? lerp(0, 14, (u - 0.9) / 0.1) : 0;
    puckH = 0;
    puckVelNorm = 0;
    impactFlash = 0;
    bellTilt = 0;
    phase = u < 0.45 ? 'Hammer Raised' : 'Swinging Down';
  } else if (t < 0.86) {
    const u = (t - 0.18) / (0.86 - 0.18);
    // Gentle post-impact mallet settle back onto pad
    const bounce = Math.exp(-u * 6.5) * Math.sin(u * Math.PI * 3.5);
    malletDeg = 8 - bounce * 18;
    padDepress = 14 * Math.max(0, 1 - u * 4.5);

    // Classic parabolic gravity deceleration climb (fast launch, slowing visibly near bell)
    puckH = 1 - Math.pow(1 - u, 2.05);
    puckVelNorm = Math.pow(1 - u, 1.05);
    impactFlash = 0;
    bellTilt = 0;
    phase = u < 0.72 ? 'Puck Climbing' : 'Near the Top';
  } else {
    const u = (t - 0.86) / 0.14;
    malletDeg = 8;
    padDepress = 0;
    puckH = 1.0;
    puckVelNorm = 0;
    // Hold brilliant flash climax wide and strong at t = 1.0!
    impactFlash = lerp(0.55, 1.0, Math.sin(u * Math.PI * 0.5));
    bellTilt = Math.sin(u * Math.PI * 3.5) * 0.16 + 0.08;
    phase = 'Bell Struck · Ring!';
  }

  return { malletDeg, padDepress, puckH, puckVelNorm, impactFlash, bellTilt, phase };
}

function drawTower(state) {
  const tx = TOWER_X;
  const tw = TOWER_W;
  const left = tx - tw * 0.5;
  const topY = RAIL_TOP_Y - 12;
  const height = BOARDWALK_Y - topY;

  ctx.save();

  // Warm ambient floor glow under tower rising as bulbs light up!
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.25 + state.puckH * 0.55 + state.impactFlash * 0.45;
  ctx.drawImage(bellFlashCanvas, tx - 220, BOARDWALK_Y - 120, 440, 240);
  ctx.restore();

  // Ground contact shadow
  ctx.fillStyle = 'rgba(8, 4, 10, 0.55)';
  ctx.beginPath();
  ctx.ellipse(tx, BOARDWALK_Y + 6, 138, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main painted vintage carnival wooden column
  ctx.fillStyle = '#efe0c0';
  ctx.fillRect(left, topY, tw, height);

  // Classic alternating vermilion & cream vertical side stripes
  ctx.fillStyle = '#b9312e';
  ctx.fillRect(left, topY, 20, height);
  ctx.fillRect(left + tw - 20, topY, 20, height);

  // Recessed cream central measurement track channel
  ctx.fillStyle = '#241d26';
  ctx.fillRect(tx - 16, RAIL_TOP_Y, 32, RAIL_BOT_Y - RAIL_TOP_Y + 8);

  // Subtle wood grain texture overlay
  if (patWood) {
    ctx.fillStyle = patWood;
    ctx.fillRect(left, topY, tw, height);
  }

  // Painted border moldings
  ctx.strokeStyle = '#3b1e16';
  ctx.lineWidth = 2;
  ctx.strokeRect(left, topY, tw, height);

  // Horizontal measurement tick bands painted across tower
  for (let ft = 2; ft <= 18; ft += 2) {
    const u = ft / 18;
    const ty = lerp(RAIL_BOT_Y, RAIL_TOP_Y + 6, u);
    const passed = state.puckH >= u - 0.02;

    ctx.strokeStyle = passed ? '#ffcf68' : 'rgba(62, 42, 34, 0.48)';
    ctx.lineWidth = ft % 4 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(left + 20, ty);
    ctx.lineTo(tx - 16, ty);
    ctx.moveTo(tx + 16, ty);
    ctx.lineTo(left + tw - 20, ty);
    ctx.stroke();
  }

  // Central oiled-steel guide rod
  const rodGrad = ctx.createLinearGradient(tx - 4, 0, tx + 4, 0);
  rodGrad.addColorStop(0, '#5a5c64');
  rodGrad.addColorStop(0.45, '#e8ecf0');
  rodGrad.addColorStop(1, '#3d3f47');
  ctx.fillStyle = rodGrad;
  ctx.fillRect(tx - 3.5, BELL_Y + 26, 7, RAIL_BOT_Y - BELL_Y - 14);

  // Side marquee carnival bulbs rising up both edges of the tower!
  const bulbCount = 15;
  for (let i = 0; i < bulbCount; i++) {
    const u = i / (bulbCount - 1);
    const by = lerp(RAIL_BOT_Y - 8, RAIL_TOP_Y + 12, u);
    const lit = state.puckH >= u - 0.015 || state.impactFlash > 0.2;

    for (const bx of [left + 10, left + tw - 10]) {
      if (lit) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(bulbGlowCanvas, bx - 18, by - 18, 36, 36);
        ctx.restore();
        ctx.fillStyle = '#fff9d8';
      } else {
        ctx.fillStyle = '#53322c';
      }
      ctx.beginPath();
      ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d1812';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Flared carnival base cabinet
  ctx.fillStyle = '#9c2422';
  ctx.beginPath();
  ctx.moveTo(left - 24, BOARDWALK_Y);
  ctx.lineTo(left - 6, BOARDWALK_Y - 46);
  ctx.lineTo(left + tw + 6, BOARDWALK_Y - 46);
  ctx.lineTo(left + tw + 24, BOARDWALK_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2d1612';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cream gold-trimmed base plaque
  ctx.fillStyle = '#f2deb6';
  ctx.fillRect(left + 6, BOARDWALK_Y - 34, tw - 12, 24);
  ctx.strokeStyle = '#c89b44';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(left + 6, BOARDWALK_Y - 34, tw - 12, 24);
  ctx.fillStyle = '#7e1e1c';
  ctx.font = '700 10.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TEST STRENGTH', tx, BOARDWALK_Y - 21.5);

  // Decorative scalloped crown collar right below the bell
  ctx.fillStyle = '#d49d46';
  ctx.fillRect(left - 8, RAIL_TOP_Y - 18, tw + 16, 14);
  ctx.strokeStyle = '#3d2810';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(left - 8, RAIL_TOP_Y - 18, tw + 16, 14);

  ctx.restore();
}

function drawScoreTags(state) {
  const left = TOWER_X - TOWER_W * 0.5;
  ctx.save();
  ctx.font = '700 11px "Inter Var", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  for (let ft = 4; ft <= 18; ft += 2) {
    if (ft % 4 !== 0 && ft !== 18) continue;
    const u = ft / 18;
    const ty = lerp(RAIL_BOT_Y, RAIL_TOP_Y + 6, u);
    const passed = state.puckH >= u - 0.02;
    const tagX = left + TOWER_W + 16;

    ctx.fillStyle = passed ? '#ffc85e' : 'rgba(26, 18, 34, 0.88)';
    ctx.fillRect(tagX, ty - 10, ft === 18 ? 82 : 48, 20);
    ctx.strokeStyle = passed ? '#fff3cf' : 'rgba(255, 198, 108, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(tagX, ty - 10, ft === 18 ? 82 : 48, 20);

    ctx.fillStyle = passed ? '#2a160c' : 'rgba(255, 244, 218, 0.88)';
    ctx.fillText(ft === 18 ? '18 ft · BELL' : `${ft} ft`, tagX + 8, ty + 0.5);
  }
  ctx.restore();
}

function drawBellAndFlash(state) {
  const bx = TOWER_X;
  const by = BELL_Y;
  const flash = state.impactFlash;

  ctx.save();

  // 1. Radiant sunburst impact flash behind bell on climax!
  if (flash > 0.01) {
    ctx.save();
    ctx.translate(bx, by);

    // Expanding concentric acoustic shockwave rings kept neatly inside frame
    for (let i = 0; i < 3; i++) {
      const rr = 54 + i * 34 + flash * 22;
      const ra = (0.78 - i * 0.22) * flash;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 232, 160, ${ra.toFixed(2)})`;
      ctx.lineWidth = 3 - i * 0.7;
      ctx.stroke();
    }

    // Crisp art-deco sunburst shockwave rays (kept comfortably inside viewport!)
    const rayCount = 16;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2 + 0.1;
      const longRay = i % 2 === 0;
      const r0 = 56;
      const r1 = (longRay ? 168 : 112) * (0.55 + flash * 0.45);
      // Keep top rays clipped softly inside viewport ceiling
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const maxTop = sin < -0.2 ? (by - 18) / Math.abs(sin) : 999;
      const endR = Math.min(r1, maxTop);

      ctx.beginPath();
      ctx.moveTo(cos * r0, sin * r0);
      ctx.lineTo(cos * endR, sin * endR);
      ctx.strokeStyle = `rgba(255, 240, 178, ${(flash * (longRay ? 0.92 : 0.65)).toFixed(2)})`;
      ctx.lineWidth = longRay ? 4.2 : 2.4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Pre-baked golden flash halo
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = flash * 0.95;
    const sz = 360 + flash * 90;
    ctx.drawImage(bellFlashCanvas, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Arcing golden sparks bursting from the bell rim
    for (const sp of SPARKS) {
      const d = sp.speed * flash * 1.15;
      const sx = Math.cos(sp.angle) * d;
      const sy = Math.sin(sp.angle) * d + flash * flash * 64;
      if (by + sy < 12) continue;
      ctx.fillStyle = sp.gold ? '#ffe188' : '#fff8e2';
      ctx.globalAlpha = Math.max(0.25, 1 - flash * 0.25);
      ctx.beginPath();
      ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  // 2. Heavy burnished brass carnival bell dome (rocks when struck!)
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(state.bellTilt);

  // Brass dome silhouette
  const bg = ctx.createRadialGradient(-16, -14, 6, 0, 2, 56);
  bg.addColorStop(0, flash > 0.2 ? '#fffef0' : '#fff0b2');
  bg.addColorStop(0.32, '#f0be58');
  bg.addColorStop(0.75, '#b67d26');
  bg.addColorStop(1, '#684414');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 12, 46, Math.PI, 0, false);
  ctx.lineTo(54, 24);
  ctx.lineTo(-54, 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3d280e';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Bell flared rim shadow & specular glint
  ctx.fillStyle = '#4e3312';
  ctx.fillRect(-54, 22, 108, 5);
  ctx.fillStyle = 'rgba(255, 250, 220, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-18, -8, 12, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Crown finial knob on top
  ctx.beginPath();
  ctx.arc(0, -38, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c868';
  ctx.fill();
  ctx.strokeStyle = '#3d280e';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.restore();

  // 3. Vintage floating "RING!" badge cleanly right of the bell at climax
  if (flash > 0.35) {
    const ba = clamp((flash - 0.35) / 0.55, 0, 1);
    ctx.save();
    ctx.translate(bx + 150, by - 8);
    ctx.rotate(-0.08);
    ctx.globalAlpha = ba;

    ctx.fillStyle = '#c8342e';
    ctx.beginPath();
    ctx.roundRect(-58, -24, 116, 48, 4);
    ctx.fill();
    ctx.strokeStyle = '#ffdf86';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#fff6dc';
    ctx.font = '800 24px "Mona Sans Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RING!', 0, 1);
    ctx.restore();
  }

  ctx.restore();
}

function drawPuckAndWake(state) {
  const px = TOWER_X;
  const py = lerp(RAIL_BOT_Y - 6, RAIL_TOP_Y + 4, state.puckH);

  ctx.save();

  // Glowing rising kinetic motion trail underneath climbing puck
  if (state.puckH > 0.04 && state.puckH < 0.99) {
    const trailLen = 48 + state.puckVelNorm * 190;
    const tyEnd = Math.min(RAIL_BOT_Y, py + trailLen);
    const tg = ctx.createLinearGradient(0, py, 0, tyEnd);
    tg.addColorStop(0, 'rgba(255, 240, 172, 0.98)');
    tg.addColorStop(0.35, 'rgba(255, 168, 62, 0.72)');
    tg.addColorStop(1, 'rgba(255, 120, 48, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(px - 13, py + 4, 26, tyEnd - py - 4);

    // Velocity vector indicator arrow left of the tower showing gravity slowdown
    const ax = TOWER_X - TOWER_W * 0.5 - 26;
    const vLen = Math.max(18, state.puckVelNorm * 72);
    ctx.strokeStyle = '#ffcf6e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ax, py);
    ctx.lineTo(ax, py - vLen);
    ctx.stroke();
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath();
    ctx.moveTo(ax, py - vLen - 8);
    ctx.lineTo(ax - 5.5, py - vLen + 2);
    ctx.lineTo(ax + 5.5, py - vLen + 2);
    ctx.closePath();
    ctx.fill();

    ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 232, 178, 0.85)';
    ctx.fillText('v', ax - 8, py - vLen * 0.5);
  }

  // Heavy cast-iron bell-striker puck
  const pw = 56;
  const ph = 20;
  const pg = ctx.createLinearGradient(px - pw * 0.5, 0, px + pw * 0.5, 0);
  pg.addColorStop(0, '#2a2e38');
  pg.addColorStop(0.32, '#7d8392');
  pg.addColorStop(0.55, '#4c515c');
  pg.addColorStop(0.84, '#9ea4b2');
  pg.addColorStop(1, '#1c1e24');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.roundRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 4);
  ctx.fill();
  ctx.strokeStyle = state.puckH > 0.02 ? '#ffcf6e' : '#14161c';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brass center band collar
  ctx.fillStyle = '#e5b85c';
  ctx.fillRect(px - pw * 0.5 + 3, py - 3, pw - 6, 6);

  ctx.restore();
}

function drawSeesawAndMallet(state, t) {
  const padY = PAD_REST_Y + state.padDepress;
  const fulcrumX = 816;
  const fulcrumY = BOARDWALK_Y - 12;

  ctx.save();

  // Forged iron rocker beam terminating cleanly behind the flared wooden base cabinet
  ctx.strokeStyle = '#3d414a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PAD_X, padY + 8);
  ctx.lineTo(TOWER_X - 70, BOARDWALK_Y - 22 - state.padDepress * 0.85);
  ctx.stroke();

  ctx.strokeStyle = '#7c828e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, padY + 5);
  ctx.lineTo(TOWER_X - 70, BOARDWALK_Y - 25 - state.padDepress * 0.85);
  ctx.stroke();

  // Pivot fulcrum block on deck
  ctx.fillStyle = '#624834';
  ctx.beginPath();
  ctx.moveTo(fulcrumX - 18, BOARDWALK_Y);
  ctx.lineTo(fulcrumX, fulcrumY - 10);
  ctx.lineTo(fulcrumX + 18, BOARDWALK_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#241812';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Red rubberized steel striker anvil pad
  ctx.fillStyle = '#34363d';
  ctx.fillRect(PAD_X - 30, padY, 60, 14);
  ctx.fillStyle = '#c4322e';
  ctx.beginPath();
  ctx.roundRect(PAD_X - 24, padY - 12, 48, 14, 4);
  ctx.fill();
  ctx.strokeStyle = '#f2deb6';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Dashed swing trajectory arc when hammer is raised (t < 0.14)
  if (t < 0.14) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, HANDLE_LEN, (-110 * Math.PI) / 180, (4 * Math.PI) / 180);
    ctx.setLineDash([6, 7]);
    ctx.strokeStyle = 'rgba(255, 206, 114, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Impact shock dust burst on pad just after mallet lands (t = 0.18..0.42)
  if (t >= 0.18 && t < 0.44) {
    const u = (t - 0.18) / 0.26;
    ctx.save();
    ctx.globalAlpha = (1 - u) * 0.72;
    ctx.strokeStyle = '#ffe29c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(PAD_X, padY - 2, 28 + u * 68, 8 + u * 16, 0, Math.PI, 0, false);
    ctx.stroke();
    ctx.restore();
  }

  // Curved swing motion trail ribbon during rapid drop
  if (t > 0.04 && t < 0.28) {
    const trailAlpha = t < 0.18 ? 0.42 : lerp(0.42, 0, (t - 0.18) / 0.1);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 214, 128, ${trailAlpha.toFixed(2)})`;
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const aEnd = (state.malletDeg * Math.PI) / 180;
    const aStart = aEnd - 0.85;
    ctx.arc(PIVOT.x, PIVOT.y, HANDLE_LEN - 12, aStart, aEnd);
    ctx.stroke();
    ctx.restore();
  }

  // Heavy turned-hickory carnival mallet rotating around PIVOT
  const rad = (state.malletDeg * Math.PI) / 180;
  ctx.save();
  ctx.translate(PIVOT.x, PIVOT.y);
  ctx.rotate(rad);

  // Turned wooden handle
  const hg = ctx.createLinearGradient(0, -6, 0, 6);
  hg.addColorStop(0, '#8a5a32');
  hg.addColorStop(0.5, '#dfb078');
  hg.addColorStop(1, '#5e391b');
  ctx.fillStyle = hg;
  ctx.fillRect(-16, -6, HANDLE_LEN + 8, 12);
  ctx.strokeStyle = '#2d1a0e';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-16, -6, HANDLE_LEN + 8, 12);

  // Massive iron-banded oak barrel mallet head
  const hx = HANDLE_LEN - 26;
  const mg = ctx.createLinearGradient(hx, -46, hx, 46);
  mg.addColorStop(0, '#5a321a');
  mg.addColorStop(0.32, '#c87e42');
  mg.addColorStop(0.68, '#96582a');
  mg.addColorStop(1, '#442212');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.roundRect(hx, -44, 48, 88, 8);
  ctx.fill();
  ctx.strokeStyle = '#28140a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Forged steel impact bands clamping barrel ends
  ctx.fillStyle = '#3c4048';
  ctx.fillRect(hx - 2, -44, 52, 11);
  ctx.fillRect(hx - 2, 33, 52, 11);
  ctx.fillStyle = '#8b919e';
  ctx.fillRect(hx + 2, -41, 44, 2.5);
  ctx.fillRect(hx + 2, 36, 44, 2.5);

  ctx.restore();

  // Subtle brass grip pivot ring
  ctx.fillStyle = 'rgba(255, 214, 132, 0.35)';
  ctx.beginPath();
  ctx.arc(PIVOT.x, PIVOT.y, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updateReadouts(state, t) {
  elPhase.textContent = state.phase;
  elAlt.textContent = `${(state.puckH * 18).toFixed(1)} ft`;
  elVel.textContent = `${(state.puckVelNorm * 34).toFixed(1)} ft/s`;
  elArc.textContent = `${Math.round(state.malletDeg)}°`;
  elHint.style.opacity = t > 0.08 ? '0' : '1';
}

function render(t) {
  currentT = clamp(t, 0, 1);
  const state = getState(currentT);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scale = Math.max(cw / W, ch / H);
  const ox = (cw - W * scale) * 0.5;
  const oy = (ch - H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  ctx.drawImage(bgCanvas, 0, 0);
  drawTower(state);
  drawBellAndFlash(state);
  drawScoreTags(state);
  drawPuckAndWake(state);
  drawSeesawAndMallet(state, currentT);

  ctx.restore();

  updateReadouts(state, currentT);
}

const proxy = { t: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

async function init() {
  resize();
  await Promise.all([
    document.fonts.load('800 28px "Mona Sans Var"'),
    document.fonts.load('700 44px "Mona Sans Var"'),
    document.fonts.load('600 12px "Inter Var"'),
    document.fonts.load('400 16px "Lora Var"'),
  ]);
  render(proxy.t);

  if (reduced) {
    ScrollTrigger.create({
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        proxy.t = self.progress;
        render(proxy.t);
      },
    });
  } else {
    gsap.to(proxy, {
      t: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
      },
      onUpdate: () => render(proxy.t),
    });
  }
}

window.addEventListener('resize', resize);
init();
