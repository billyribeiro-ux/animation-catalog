import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const elPhase = document.getElementById('val-phase');
const elSlit = document.getElementById('val-slit');
const elExp = document.getElementById('val-exp');
const elC1 = document.getElementById('val-c1');
const elC2 = document.getElementById('val-c2');
const elHint = document.getElementById('hint');

// Logical layout (1280 x 720)
const W = 1280;
const H = 720;

// 3:2 film gate positioned cleanly right of the editorial column
const GATE = {
  x: 472,
  y: 144,
  w: 672,
  h: 448,
};

// Outer machined camera gate housing
const BODY = {
  x: 416,
  y: 86,
  w: 784,
  h: 564,
};

// Offscreen baked canvases
const filmSceneCanvas = document.createElement('canvas');
filmSceneCanvas.width = GATE.w;
filmSceneCanvas.height = GATE.h;

const weaveCanvas = document.createElement('canvas');
weaveCanvas.width = 48;
weaveCanvas.height = 48;

const weaveTrailCanvas = document.createElement('canvas');
weaveTrailCanvas.width = 48;
weaveTrailCanvas.height = 48;

const grainCanvas = document.createElement('canvas');
grainCanvas.width = 160;
grainCanvas.height = 160;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(a, b, x) {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
}

// Bake the exposed photographic scene: golden-hour coastal colonnade & sunlit sea
function bakeFilmScene() {
  const s = filmSceneCanvas.getContext('2d');
  const fw = GATE.w;
  const fh = GATE.h;

  // Warm radiant Mediterranean golden-hour sky
  const sky = s.createLinearGradient(0, 0, 0, fh * 0.64);
  sky.addColorStop(0, '#1e426d');
  sky.addColorStop(0.32, '#4c7ba3');
  sky.addColorStop(0.62, '#c89b79');
  sky.addColorStop(0.86, '#f2be7a');
  sky.addColorStop(1, '#ffe5a8');
  s.fillStyle = sky;
  s.fillRect(0, 0, fw, fh * 0.66);

  // Glowing low sun right of center
  const sunX = fw * 0.64;
  const sunY = fh * 0.5;
  const sg = s.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
  sg.addColorStop(0, 'rgba(255, 252, 234, 1)');
  sg.addColorStop(0.16, 'rgba(255, 224, 146, 0.92)');
  sg.addColorStop(0.45, 'rgba(248, 166, 86, 0.38)');
  sg.addColorStop(1, 'rgba(248, 166, 86, 0)');
  s.fillStyle = sg;
  s.fillRect(0, 0, fw, fh);

  s.fillStyle = '#fff9df';
  s.beginPath();
  s.arc(sunX, sunY, 28, 0, Math.PI * 2);
  s.fill();

  // Soft distant headland silhouettes
  s.fillStyle = 'rgba(54, 62, 86, 0.52)';
  s.beginPath();
  s.moveTo(0, fh * 0.62);
  s.quadraticCurveTo(fw * 0.16, fh * 0.51, fw * 0.36, fh * 0.59);
  s.quadraticCurveTo(fw * 0.5, fh * 0.56, fw * 0.6, fh * 0.62);
  s.lineTo(0, fh * 0.62);
  s.closePath();
  s.fill();

  s.fillStyle = 'rgba(66, 54, 70, 0.36)';
  s.beginPath();
  s.moveTo(fw * 0.72, fh * 0.62);
  s.quadraticCurveTo(fw * 0.86, fh * 0.52, fw, fh * 0.57);
  s.lineTo(fw, fh * 0.62);
  s.closePath();
  s.fill();

  // Shimmering ocean band
  const sea = s.createLinearGradient(0, fh * 0.62, 0, fh * 0.81);
  sea.addColorStop(0, '#446889');
  sea.addColorStop(0.48, '#284560');
  sea.addColorStop(1, '#1a2d40');
  s.fillStyle = sea;
  s.fillRect(0, fh * 0.62, fw, fh * 0.2);

  // Glittering golden sun reflection path on water
  for (let i = 0; i < 36; i++) {
    const ry = fh * 0.625 + i * 2.2;
    const spread = 14 + i * 3.1;
    const w = 18 + (Math.sin(i * 4.3) * 0.5 + 0.5) * spread * 1.4;
    const alpha = 0.82 - (i / 36) * 0.6;
    s.fillStyle = `rgba(255, 224, 146, ${alpha.toFixed(2)})`;
    s.fillRect(sunX - w * 0.5 + Math.sin(i * 1.7) * 8, ry, w, 1.5);
  }

  // Foreground limestone terrace deck
  const deck = s.createLinearGradient(0, fh * 0.8, 0, fh);
  deck.addColorStop(0, '#c8b092');
  deck.addColorStop(1, '#7a634b');
  s.fillStyle = deck;
  s.fillRect(0, fh * 0.8, fw, fh * 0.2);

  // Cast diagonal architectural column shadows across sunlit floor
  s.fillStyle = 'rgba(26, 22, 28, 0.36)';
  const colXs = [36, 186, 336, 486, 636];
  for (const cx of colXs) {
    s.beginPath();
    s.moveTo(cx - 18, fh * 0.8);
    s.lineTo(cx + 18, fh * 0.8);
    s.lineTo(cx - 96, fh);
    s.lineTo(cx - 138, fh);
    s.closePath();
    s.fill();
  }

  // Crisp sunlit Romanesque colonnade arches framing the view
  s.fillStyle = '#e7d5bc';
  s.strokeStyle = 'rgba(54, 42, 30, 0.28)';
  s.lineWidth = 1.5;

  // Entablature top beam
  s.fillStyle = '#d9c4a6';
  s.fillRect(0, 0, fw, 42);
  s.fillStyle = '#b49876';
  s.fillRect(0, 42, fw, 10);

  // Side spandrel piers sealing left & right edges cleanly
  s.fillStyle = '#dfd0b8';
  s.fillRect(0, 52, colXs[0], 82);
  s.fillRect(colXs[colXs.length - 1], 52, fw - colXs[colXs.length - 1], 82);

  // Draw columns & spandrel arches
  for (let i = 0; i < colXs.length - 1; i++) {
    const x0 = colXs[i];
    const x1 = colXs[i + 1];
    const mid = (x0 + x1) * 0.5;
    const rad = (x1 - x0) * 0.5 - 18;

    s.fillStyle = '#dfd0b8';
    s.beginPath();
    s.moveTo(x0, 52);
    s.lineTo(x1, 52);
    s.lineTo(x1, 134);
    s.lineTo(x1 - 18, 134);
    s.arc(mid, 134, rad, 0, Math.PI, true);
    s.lineTo(x0, 134);
    s.closePath();
    s.fill();

    // Inner sunlit arch rim highlight
    s.beginPath();
    s.arc(mid, 134, rad, Math.PI, 0, false);
    s.strokeStyle = 'rgba(255, 244, 212, 0.58)';
    s.lineWidth = 3;
    s.stroke();
  }

  // Fluted sunlit marble pillars
  for (const cx of colXs) {
    const pg = s.createLinearGradient(cx - 18, 0, cx + 18, 0);
    pg.addColorStop(0, '#8d755a');
    pg.addColorStop(0.55, '#d6c1a4');
    pg.addColorStop(0.84, '#fff1d2');
    pg.addColorStop(1, '#a98e6e');
    s.fillStyle = pg;
    s.fillRect(cx - 18, 52, 36, fh * 0.8 - 52);

    // Capital & plinth molding
    s.fillStyle = '#f2e4ca';
    s.fillRect(cx - 24, 52, 48, 12);
    s.fillStyle = '#b49a7c';
    s.fillRect(cx - 23, fh * 0.8 - 14, 46, 14);
  }

  // Warm diagonal shafts of sunlight streaming through the arches
  s.save();
  s.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const sx = 120 + i * 165;
    const rg = s.createLinearGradient(sx + 160, 80, sx - 60, fh);
    rg.addColorStop(0, 'rgba(255, 232, 168, 0.22)');
    rg.addColorStop(1, 'rgba(255, 212, 128, 0)');
    s.fillStyle = rg;
    s.beginPath();
    s.moveTo(sx + 100, 90);
    s.lineTo(sx + 178, 90);
    s.lineTo(sx + 16, fh);
    s.lineTo(sx - 84, fh);
    s.closePath();
    s.fill();
  }
  s.restore();

  // Subtle fine silver-gelatin film grain overlay
  for (let i = 0; i < 3200; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453;
    const gx = (a - Math.floor(a)) * fw;
    const b = Math.sin(i * 78.233 + 1.1) * 43758.5453;
    const gy = (b - Math.floor(b)) * fh;
    const c = Math.sin(i * 45.164) * 43758.5453;
    const v = c - Math.floor(c);
    s.fillStyle = v > 0.5 ? 'rgba(255,248,232,0.045)' : 'rgba(20,16,12,0.05)';
    s.fillRect(gx, gy, 1.4, 1.4);
  }
}

// Bake silk-rubberized shutter curtain cloth weaves
function bakeWeaves() {
  // Leading Curtain 1: deep warm matte black silk diagonal weave
  const w1 = weaveCanvas.getContext('2d');
  w1.fillStyle = '#18181b';
  w1.fillRect(0, 0, 48, 48);
  for (let y = 0; y < 48; y += 3) {
    for (let x = 0; x < 48; x += 3) {
      const parity = ((x + y) / 3) % 2 === 0;
      w1.fillStyle = parity ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.22)';
      w1.fillRect(x, y, 2, 1.5);
    }
  }
  w1.strokeStyle = 'rgba(255,255,255,0.032)';
  w1.lineWidth = 1;
  for (let i = -48; i < 96; i += 6) {
    w1.beginPath();
    w1.moveTo(i, 0);
    w1.lineTo(i + 48, 48);
    w1.stroke();
  }

  // Trailing Curtain 2: cool slate smoked-weave cutaway cloth so latent image subtly breathes behind it
  const w2 = weaveTrailCanvas.getContext('2d');
  w2.fillStyle = 'rgba(20, 24, 32, 0.58)';
  w2.fillRect(0, 0, 48, 48);
  w2.strokeStyle = 'rgba(204, 218, 240, 0.10)';
  w2.lineWidth = 1;
  for (let i = -48; i < 96; i += 6) {
    w2.beginPath();
    w2.moveTo(i + 48, 0);
    w2.lineTo(i, 48);
    w2.stroke();
  }

  // Subtle brushed dark-anodized studio background grain
  const gc = grainCanvas.getContext('2d');
  gc.fillStyle = '#111216';
  gc.fillRect(0, 0, 160, 160);
  for (let y = 0; y < 160; y += 2) {
    const a = Math.sin(y * 37.2) * 43758.5453;
    const r = a - Math.floor(a);
    gc.fillStyle = `rgba(255,255,255,${(0.008 + r * 0.016).toFixed(3)})`;
    gc.fillRect(0, y, 160, 1);
  }
}

bakeFilmScene();
bakeWeaves();

let patWeave1 = null;
let patWeave2 = null;
let patGrain = null;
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
  patWeave1 = ctx.createPattern(weaveCanvas, 'repeat');
  patWeave2 = ctx.createPattern(weaveTrailCanvas, 'repeat');
  patGrain = ctx.createPattern(grainCanvas, 'repeat');
  render(currentT);
}

// Compute physical curtain positions (0..1 across 36 mm frame)
function getShutterState(t) {
  // t=0.00: Launching — narrow blazing slit [0.00, 0.16] (5.8 mm)
  // t=0.50: Slit crossing — wider slit [0.30, 0.74] (15.8 mm) sweeping center
  // t=1.00: Full frame revealed — Curtain 1 fully cleared right, Curtain 2 retracted smoothly leaving full 36mm exposed!
  let c1, c2, phase, trailAlpha;

  if (t <= 0.62) {
    const u = t / 0.62;
    c1 = lerp(0.16, 0.90, u);
    c2 = lerp(0.0, 0.42, Math.pow(u, 1.15));
    trailAlpha = 1;
    phase = t < 0.14 ? 'Launching' : 'Slit Crossing';
  } else {
    const u = smoothstep(0.62, 1.0, t);
    c1 = lerp(0.90, 1.0, u);
    c2 = lerp(0.42, 0.0, u);
    trailAlpha = 1 - u;
    phase = u > 0.85 ? 'Full Frame Revealed' : 'Opening Wide';
  }

  const slit = Math.max(0, c1 - c2);
  return { c1, c2, slit, trailAlpha, phase };
}

function drawBrassRoller(rx, ry, rw, rh, rot) {
  ctx.save();
  const rg = ctx.createLinearGradient(rx, ry, rx + rw, ry);
  rg.addColorStop(0, '#5a4320');
  rg.addColorStop(0.28, '#e3be74');
  rg.addColorStop(0.55, '#ad843e');
  rg.addColorStop(0.84, '#f0d290');
  rg.addColorStop(1, '#4c381b');
  ctx.fillStyle = rg;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = '#251a0a';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(rx, ry, rw, rh);

  // Rotating helical winding marks showing curtain cloth drum spin
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx + 1, ry + 1, rw - 2, rh - 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(34, 24, 10, 0.34)';
  ctx.lineWidth = 1.6;
  const offset = ((rot * 18) % 28 + 28) % 28;
  for (let y = ry - 28 + offset; y < ry + rh + 28; y += 28) {
    ctx.beginPath();
    ctx.moveTo(rx, y);
    ctx.lineTo(rx + rw, y + 6);
    ctx.stroke();
  }
  ctx.restore();

  // Top & bottom machined spindle caps
  ctx.fillStyle = '#c8a056';
  ctx.fillRect(rx - 4, ry - 12, rw + 8, 12);
  ctx.fillRect(rx - 4, ry + rh, rw + 8, 12);
  ctx.strokeRect(rx - 4, ry - 12, rw + 8, 12);
  ctx.strokeRect(rx - 4, ry + rh, rw + 8, 12);
  ctx.restore();
}

function drawCameraChassis(state) {
  ctx.save();

  // Soft studio drop shadow behind chassis
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.roundRect(BODY.x + 12, BODY.y + 18, BODY.w, BODY.h, 8);
  ctx.fill();

  // Outer matte-black anodized aluminum camera gate body
  const bg = ctx.createLinearGradient(BODY.x, BODY.y, BODY.x, BODY.y + BODY.h);
  bg.addColorStop(0, '#2a2b30');
  bg.addColorStop(0.5, '#1d1e22');
  bg.addColorStop(1, '#141518');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(BODY.x, BODY.y, BODY.w, BODY.h, 6);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  // Inner chamfered brass bezel recess framing film track
  ctx.strokeStyle = 'rgba(218, 180, 108, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(GATE.x - 6, GATE.y - 46, GATE.w + 12, GATE.h + 92);

  // Dark 35mm acetate film strip peeking top & bottom with crisp sprocket holes
  ctx.fillStyle = '#181410';
  ctx.fillRect(GATE.x, GATE.y - 40, GATE.w, 40);
  ctx.fillRect(GATE.x, GATE.y + GATE.h, GATE.w, 40);

  ctx.fillStyle = '#0e0f12';
  for (let sx = GATE.x + 16; sx < GATE.x + GATE.w - 18; sx += 34) {
    ctx.beginPath();
    ctx.roundRect(sx, GATE.y - 29, 18, 20, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(sx, GATE.y + GATE.h + 9, 18, 20, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 206, 152, 0.16)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Vintage film edge markings
  ctx.fillStyle = 'rgba(244, 198, 118, 0.72)';
  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SAFETY FILM 400', GATE.x + 16, GATE.y - 33);
  ctx.fillText('▸ 24A', GATE.x + 314, GATE.y - 33);
  ctx.textAlign = 'right';
  ctx.fillText('24', GATE.x + GATE.w - 16, GATE.y - 33);

  // Precision left & right brass take-up shutter rollers
  drawBrassRoller(BODY.x + 14, GATE.y - 10, 26, GATE.h + 20, state.c2 * 4.2);
  drawBrassRoller(BODY.x + BODY.w - 40, GATE.y - 10, 26, GATE.h + 20, state.c1 * 4.2);

  // Engraved brass screwheads in chassis corners
  const screws = [
    [BODY.x + 18, BODY.y + 18],
    [BODY.x + BODY.w - 18, BODY.y + 18],
    [BODY.x + 18, BODY.y + BODY.h - 18],
    [BODY.x + BODY.w - 18, BODY.y + BODY.h - 18],
  ];
  for (const [sx, sy] of screws) {
    ctx.beginPath();
    ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#a5844a';
    ctx.fill();
    ctx.strokeStyle = '#181410';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 3.5, sy - 2);
    ctx.lineTo(sx + 3.5, sy + 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFilmAndCurtains(state, t) {
  const { c1, c2, trailAlpha } = state;
  const x1 = GATE.x + c1 * GATE.w;
  const x2 = GATE.x + c2 * GATE.w;

  ctx.save();
  ctx.beginPath();
  ctx.rect(GATE.x, GATE.y, GATE.w, GATE.h);
  ctx.clip();

  // 1. Base exposed photograph across the entire film gate
  ctx.drawImage(filmSceneCanvas, GATE.x, GATE.y);

  // Slight cooling / darkening on already-passed bands vs active blazing slit
  if (c2 > 0.005 && trailAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = trailAlpha;
    if (patWeave2) {
      ctx.fillStyle = patWeave2;
      ctx.fillRect(GATE.x, GATE.y, x2 - GATE.x, GATE.h);
    } else {
      ctx.fillStyle = 'rgba(18, 22, 28, 0.58)';
      ctx.fillRect(GATE.x, GATE.y, x2 - GATE.x, GATE.h);
    }

    // Subtle crisp label identifying Curtain 2 cutaway veil
    if (x2 - GATE.x > 118) {
      ctx.fillStyle = 'rgba(14, 16, 22, 0.72)';
      ctx.fillRect(GATE.x + 12, GATE.y + 14, 158, 38);
      ctx.fillStyle = 'rgba(248, 240, 224, 0.92)';
      ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CURTAIN 2 · TRAILING', GATE.x + 20, GATE.y + 29);
      ctx.fillStyle = 'rgba(232, 224, 210, 0.74)';
      ctx.font = '400 9px "Inter Var", system-ui, sans-serif';
      ctx.fillText('Latent band exposed behind veil', GATE.x + 20, GATE.y + 43);
    }
    ctx.restore();
  }

  // 2. Active blazing optical slit highlight glow (makes the slit pop brilliantly!)
  const slitW = x1 - x2;
  if (slitW > 2 && t < 0.96) {
    const slitGlowAlpha = lerp(0.32, 0.0, smoothstep(0.7, 0.96, t));
    if (slitGlowAlpha > 0.005) {
      const hg = ctx.createLinearGradient(x2, 0, x1, 0);
      hg.addColorStop(0, `rgba(255, 224, 152, ${slitGlowAlpha * 1.15})`);
      hg.addColorStop(0.14, `rgba(255, 240, 198, ${slitGlowAlpha * 0.4})`);
      hg.addColorStop(0.86, `rgba(255, 240, 198, ${slitGlowAlpha * 0.4})`);
      hg.addColorStop(1, `rgba(255, 224, 152, ${slitGlowAlpha * 1.25})`);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = hg;
      ctx.fillRect(x2, GATE.y, slitW, GATE.h);
      ctx.restore();
    }
  }

  // 3. Opaque leading Curtain 1 covering [x1 .. right edge]
  if (c1 < 0.999) {
    const rW = GATE.x + GATE.w - x1;
    // Soft shadow cast onto exposed film by Curtain 1
    const sh = ctx.createLinearGradient(x1 - 24, 0, x1, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = sh;
    ctx.fillRect(x1 - 24, GATE.y, 24, GATE.h);

    ctx.fillStyle = patWeave1 || '#18181b';
    ctx.fillRect(x1, GATE.y, rW, GATE.h);

    // Subtle sheen gradient across silk cloth
    const sg = ctx.createLinearGradient(x1, GATE.y, x1 + Math.min(rW, 240), GATE.y);
    sg.addColorStop(0, 'rgba(255,255,255,0.06)');
    sg.addColorStop(0.2, 'rgba(255,255,255,0.01)');
    sg.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = sg;
    ctx.fillRect(x1, GATE.y, rW, GATE.h);

    // Label on Curtain 1 when wide enough
    if (rW > 130) {
      ctx.fillStyle = 'rgba(244, 240, 232, 0.72)';
      ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('CURTAIN 1 · LEADING', GATE.x + GATE.w - 18, GATE.y + 28);
      ctx.fillStyle = 'rgba(244, 240, 232, 0.42)';
      ctx.font = '400 9.5px "Inter Var", system-ui, sans-serif';
      ctx.fillText('Unexposed emulsion', GATE.x + GATE.w - 18, GATE.y + 44);
    }

    // Riveted brass leading-edge batten bar on Curtain 1
    const b1 = ctx.createLinearGradient(x1 - 2, 0, x1 + 11, 0);
    b1.addColorStop(0, '#6a4e26');
    b1.addColorStop(0.35, '#f2d38d');
    b1.addColorStop(0.7, '#aa803c');
    b1.addColorStop(1, '#3a2a12');
    ctx.fillStyle = b1;
    ctx.fillRect(x1, GATE.y, 11, GATE.h);

    ctx.fillStyle = '#2d2010';
    for (let ry = GATE.y + 28; ry < GATE.y + GATE.h; ry += 64) {
      ctx.beginPath();
      ctx.arc(x1 + 5.5, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Riveted brass trailing-edge batten bar on Curtain 2
  if (c2 > 0.005 && trailAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = trailAlpha;
    const b2 = ctx.createLinearGradient(x2 - 11, 0, x2 + 2, 0);
    b2.addColorStop(0, '#3a2a12');
    b2.addColorStop(0.3, '#c89b52');
    b2.addColorStop(0.7, '#f2d492');
    b2.addColorStop(1, '#6a4e26');
    ctx.fillStyle = b2;
    ctx.fillRect(x2 - 11, GATE.y, 11, GATE.h);

    ctx.fillStyle = '#2d2010';
    for (let ry = GATE.y + 28; ry < GATE.y + GATE.h; ry += 64) {
      ctx.beginPath();
      ctx.arc(x2 - 5.5, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Inner aperture machined bezel shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(GATE.x, GATE.y, GATE.w, GATE.h);
  ctx.restore();
}

function drawVernierGauge(state, t) {
  const { c1, c2 } = state;
  const x1 = GATE.x + c1 * GATE.w;
  const x2 = GATE.x + c2 * GATE.w;
  const y = BODY.y + BODY.h + 26;

  ctx.save();

  // Horizontal precision mm ruler (0 mm .. 36 mm)
  ctx.strokeStyle = 'rgba(243, 240, 232, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(GATE.x, y);
  ctx.lineTo(GATE.x + GATE.w, y);
  ctx.stroke();

  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let mm = 0; mm <= 36; mm += 3) {
    const gx = GATE.x + (mm / 36) * GATE.w;
    const major = mm % 6 === 0;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + (major ? 9 : 5));
    ctx.strokeStyle = major ? 'rgba(243, 240, 232, 0.52)' : 'rgba(243, 240, 232, 0.22)';
    ctx.stroke();
    if (major) {
      ctx.fillStyle = 'rgba(243, 240, 232, 0.62)';
      ctx.fillText(`${mm}mm`, gx, y + 21);
    }
  }

  // Live glowing safety-orange slit span indicator bar
  ctx.fillStyle = '#ff6a2b';
  ctx.fillRect(x2, y - 3, Math.max(4, x1 - x2), 6);

  // Subtle top slit width bracket floating cleanly above the film gate
  const by = BODY.y - 24;
  ctx.strokeStyle = '#ff7a3d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x2, by + 6);
  ctx.lineTo(x2, by);
  ctx.lineTo(x1, by);
  ctx.lineTo(x1, by + 6);
  ctx.stroke();

  const mmSlit = (state.slit * 36).toFixed(1);
  const label = t > 0.92 ? 'FULL 36.0 MM FRAME' : `SLIT ${mmSlit} MM`;
  const midX = clamp((x1 + x2) * 0.5, GATE.x + 68, GATE.x + GATE.w - 68);
  ctx.fillStyle = '#ff8b52';
  ctx.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, midX, by - 9);

  // 8 band exposure ticks on the left-to-right sweep beneath the ruler
  const bandW = GATE.w / 8;
  for (let i = 0; i < 8; i++) {
    const bx = GATE.x + i * bandW + 2;
    const progress = (i + 0.5) / 8;
    const lit = t > 0.92 || progress <= c1;
    ctx.fillStyle = lit ? 'rgba(246, 194, 118, 0.8)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(bx, y - 13, bandW - 4, 3);
  }

  ctx.restore();
}

function drawMiniTimingDiagram(state, t) {
  // Crisp minimalist curtain-travel graph neatly positioned in the left margin column
  const gx = 48;
  const gy = 342;
  const gw = 290;
  const gh = 112;

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = 'rgba(243, 240, 232, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(gx, gy, gw, gh);

  // Grid guides
  ctx.strokeStyle = 'rgba(243, 240, 232, 0.08)';
  ctx.beginPath();
  ctx.moveTo(gx, gy + gh * 0.5);
  ctx.lineTo(gx + gw, gy + gh * 0.5);
  ctx.stroke();

  // Curtain 1 trajectory curve (warm amber)
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const st = getShutterState(u);
    const px = gx + u * gw;
    const py = gy + gh - st.c1 * (gh - 18) - 9;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#f6c276';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Curtain 2 trajectory curve (safety orange)
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const st = getShutterState(u);
    const px = gx + u * gw;
    const py = gy + gh - st.c2 * (gh - 18) - 9;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#ff6a2b';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Current scroll scrub playhead
  const cx = gx + t * gw;
  ctx.beginPath();
  ctx.moveTo(cx, gy);
  ctx.lineTo(cx, gy + gh);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const p1y = gy + gh - state.c1 * (gh - 18) - 9;
  const p2y = gy + gh - state.c2 * (gh - 18) - 9;
  ctx.fillStyle = '#f6c276';
  ctx.beginPath();
  ctx.arc(cx, p1y, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff6a2b';
  ctx.beginPath();
  ctx.arc(cx, p2y, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Micro labels
  ctx.fillStyle = 'rgba(243, 240, 232, 0.52)';
  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CURTAIN TRAVEL CURVES', gx, gy - 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f6c276';
  ctx.fillText('C1', gx + gw - 24, gy - 8);
  ctx.fillStyle = '#ff6a2b';
  ctx.fillText('C2', gx + gw, gy - 8);

  ctx.restore();
}

function updateReadouts(state, t) {
  elPhase.textContent = state.phase;
  elSlit.textContent = `${(state.slit * 36).toFixed(1)} mm`;
  elExp.textContent = `${Math.round(state.c1 * 100)}%`;
  elC1.textContent = `${(state.c1 * 36).toFixed(1)} mm`;
  elC2.textContent = `${(state.c2 * 36).toFixed(1)} mm`;
  elHint.style.opacity = t > 0.08 ? '0' : '1';
}

function render(t) {
  currentT = clamp(t, 0, 1);
  const state = getShutterState(currentT);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Studio background with subtle brushed anodized texture
  ctx.fillStyle = patGrain || '#101114';
  ctx.fillRect(0, 0, cw, ch);

  const scale = Math.max(cw / W, ch / H);
  const ox = (cw - W * scale) * 0.5;
  const oy = (ch - H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Soft studio spotlight halo behind camera body
  const bgGlow = ctx.createRadialGradient(808, 368, 40, 808, 368, 560);
  bgGlow.addColorStop(0, 'rgba(64, 58, 52, 0.34)');
  bgGlow.addColorStop(1, 'rgba(16, 17, 20, 0)');
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, W, H);

  drawCameraChassis(state);
  drawFilmAndCurtains(state, currentT);
  drawVernierGauge(state, currentT);
  drawMiniTimingDiagram(state, currentT);

  ctx.restore();

  updateReadouts(state, currentT);
}

const proxy = { t: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

async function init() {
  resize();
  await Promise.all([
    document.fonts.load('650 40px "Mona Sans Var"'),
    document.fonts.load('600 12px "Inter Var"'),
    document.fonts.load('400 15px "Lora Var"'),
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
