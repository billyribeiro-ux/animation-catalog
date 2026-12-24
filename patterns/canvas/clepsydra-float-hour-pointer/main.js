import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const outHour = document.getElementById('out-hour');
const outFill = document.getElementById('out-fill');
const outBasin = document.getElementById('out-basin');
const outBar = document.getElementById('out-bar');
const outDrops = document.getElementById('out-drops');

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const state = { progress: 0 };
let vw = 1280;
let vh = 720;
let dpr = 1;
let corkTexture = null;
let stoneTexture = null;

function makeSeededRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildTextures() {
  // Cork texture with warm porous stipple
  const c = document.createElement('canvas');
  c.width = 120;
  c.height = 60;
  const g = c.getContext('2d');
  g.fillStyle = '#a87444';
  g.fillRect(0, 0, c.width, c.height);
  const rand = makeSeededRand(314159);
  for (let i = 0; i < 260; i++) {
    const x = rand() * c.width;
    const y = rand() * c.height;
    const r = 0.8 + rand() * 2.2;
    g.fillStyle = rand() > 0.45 ? 'rgba(62, 37, 18, 0.46)' : 'rgba(218, 174, 118, 0.34)';
    g.beginPath();
    g.ellipse(x, y, r * 1.4, r * 0.85, rand() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  corkTexture = c;

  // Pale travertine limestone texture with horizontal sedimentary veins
  const st = document.createElement('canvas');
  st.width = 120;
  st.height = 240;
  const sg = st.getContext('2d');
  sg.fillStyle = '#cfc5b2';
  sg.fillRect(0, 0, st.width, st.height);
  const srand = makeSeededRand(271828);
  for (let i = 0; i < 90; i++) {
    const y = srand() * st.height;
    const h = 1 + srand() * 4;
    sg.fillStyle = srand() > 0.5 ? 'rgba(136, 122, 98, 0.16)' : 'rgba(246, 240, 228, 0.22)';
    sg.fillRect(0, y, st.width, h);
  }
  for (let i = 0; i < 160; i++) {
    sg.fillStyle = 'rgba(92, 82, 66, 0.12)';
    sg.fillRect(srand() * st.width, srand() * st.height, 2 + srand() * 6, 1);
  }
  stoneTexture = st;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundRect(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBackdrop(cx, cy) {
  const g = ctx.createRadialGradient(cx - 40, cy - 110, 40, cx, cy, Math.max(vw, vh) * 0.78);
  g.addColorStop(0, '#1c2a35');
  g.addColorStop(0.5, '#121b23');
  g.addColorStop(1, '#0b1015');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);

  // Faint concentric astrolabe arcs behind the clepsydra
  ctx.save();
  ctx.strokeStyle = 'rgba(216, 174, 99, 0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy - 20, 290, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - 20, 210, -Math.PI * 0.7, Math.PI * 0.7);
  ctx.stroke();
  ctx.restore();
}

function drawDroplet(x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.9);
  ctx.bezierCurveTo(x + r * 0.85, y - r * 0.5, x + r, y + r * 0.85, x, y + r);
  ctx.bezierCurveTo(x - r, y + r * 0.85, x - r * 0.85, y - r * 0.5, x, y - r * 1.9);
  ctx.closePath();
  const dg = ctx.createRadialGradient(x - r * 0.25, y + r * 0.1, r * 0.1, x, y, r * 1.4);
  dg.addColorStop(0, '#e3fbff');
  dg.addColorStop(0.45, '#59ced8');
  dg.addColorStop(1, '#1d6f80');
  ctx.fillStyle = dg;
  ctx.fill();
  ctx.restore();
}

function drawClepsydra(cx, s, p) {
  const recvFill = lerp(0.11, 0.94, p); // Huge visible climb!
  const basinFill = lerp(0.92, 0.17, p); // Upper bowl visibly drains!

  // Key vertical geometry
  const plinthY = vh * 0.84;
  const plinthH = 38 * s;

  const recvW = 148 * s;
  const recvH = 336 * s;
  const recvTop = plinthY - recvH;
  const recvX = cx - 92 * s; // Receiver positioned left-of-center of apparatus pair

  const bowlCY = recvTop - 154 * s;
  const bowlRX = 128 * s;
  const bowlRY = 62 * s;
  const nozzleY = bowlCY + bowlRY + 8 * s;

  const colW = 86 * s;
  const colX = recvX + recvW / 2 + 86 * s;
  const colTop = recvTop - 44 * s;
  const colH = plinthY - colTop;

  // Water meniscus level mapped to exact notch band [I .. VI]
  const notchBotY = plinthY - 40 * s;
  const notchTopY = recvTop + 36 * s;
  const waterY = lerp(notchBotY, notchTopY, p);

  // Soft floor cast shadow
  ctx.save();
  const floorSh = ctx.createRadialGradient(cx, plinthY + plinthH + 6 * s, 20 * s, cx, plinthY + plinthH + 6 * s, 290 * s);
  floorSh.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  floorSh.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = floorSh;
  ctx.beginPath();
  ctx.ellipse(cx, plinthY + plinthH + 8 * s, 285 * s, 28 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rear patinated bronze arch struts supporting upper basin cleanly outside the glass cylinder
  ctx.save();
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#6f5837';
    ctx.lineWidth = 10 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(recvX + side * (bowlRX * 0.72), bowlCY + 24 * s);
    ctx.bezierCurveTo(
      recvX + side * (recvW * 0.88),
      bowlCY + 100 * s,
      recvX + side * (recvW * 0.82),
      plinthY - 60 * s,
      recvX + side * (recvW * 0.76),
      plinthY
    );
    ctx.stroke();

    ctx.strokeStyle = '#c9a059';
    ctx.lineWidth = 2.6 * s;
    ctx.stroke();
  }
  ctx.restore();

  // 1. Stone Plinth Base spanning under both receiver vessel and notched hour column
  const plinthLeft = recvX - recvW * 0.86;
  const plinthRight = colX + colW + 30 * s;
  const plinthW = plinthRight - plinthLeft;

  ctx.save();
  roundRect(plinthLeft, plinthY, plinthW, plinthH, 4 * s);
  const plGrad = ctx.createLinearGradient(0, plinthY, 0, plinthY + plinthH);
  plGrad.addColorStop(0, '#c8bea9');
  plGrad.addColorStop(0.28, '#9e9480');
  plGrad.addColorStop(1, '#585144');
  ctx.fillStyle = plGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 174, 99, 0.35)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();
  ctx.restore();

  // 2. Upper Reservoir Bowl (Bronze Cutaway revealing draining water volume)
  ctx.save();
  // Bronze outer bowl lip & shell
  ctx.beginPath();
  ctx.moveTo(recvX - bowlRX, bowlCY);
  ctx.bezierCurveTo(
    recvX - bowlRX,
    bowlCY + bowlRY * 1.15,
    recvX - 24 * s,
    nozzleY - 4 * s,
    recvX - 10 * s,
    nozzleY
  );
  ctx.lineTo(recvX + 10 * s, nozzleY);
  ctx.bezierCurveTo(
    recvX + 24 * s,
    nozzleY - 4 * s,
    recvX + bowlRX,
    bowlCY + bowlRY * 1.15,
    recvX + bowlRX,
    bowlCY
  );
  ctx.closePath();

  const bowlOuter = ctx.createLinearGradient(recvX - bowlRX, 0, recvX + bowlRX, 0);
  bowlOuter.addColorStop(0, '#3e3221');
  bowlOuter.addColorStop(0.26, '#8b6e42');
  bowlOuter.addColorStop(0.54, '#c79f59');
  bowlOuter.addColorStop(0.84, '#6a5230');
  bowlOuter.addColorStop(1, '#2b2216');
  ctx.fillStyle = bowlOuter;
  ctx.fill();
  ctx.strokeStyle = '#e0be7c';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();

  // Cutaway interior cavity of upper basin
  ctx.beginPath();
  const inRX = bowlRX - 14 * s;
  ctx.moveTo(recvX - inRX, bowlCY + 4 * s);
  ctx.bezierCurveTo(
    recvX - inRX,
    bowlCY + bowlRY * 1.0,
    recvX - 20 * s,
    nozzleY - 12 * s,
    recvX - 6 * s,
    nozzleY - 6 * s
  );
  ctx.lineTo(recvX + 6 * s, nozzleY - 6 * s);
  ctx.bezierCurveTo(
    recvX + 20 * s,
    nozzleY - 12 * s,
    recvX + inRX,
    bowlCY + bowlRY * 1.0,
    recvX + inRX,
    bowlCY + 4 * s
  );
  ctx.closePath();
  ctx.fillStyle = '#0f161d';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Draining cerulean water level inside upper bowl
  const bWaterBot = nozzleY - 4 * s;
  const bWaterTop = lerp(bWaterBot - 10 * s, bowlCY + 8 * s, basinFill);
  const bwGrad = ctx.createLinearGradient(0, bWaterTop, 0, bWaterBot);
  bwGrad.addColorStop(0, '#72dfe8');
  bwGrad.addColorStop(0.3, '#2d93a3');
  bwGrad.addColorStop(1, '#124652');
  ctx.fillStyle = bwGrad;
  ctx.fillRect(recvX - inRX - 6 * s, bWaterTop, (inRX + 6 * s) * 2, bWaterBot - bWaterTop + 10 * s);

  // Glowing top meniscus ellipse in upper bowl
  ctx.fillStyle = 'rgba(205, 250, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(recvX, bWaterTop, inRX * lerp(0.35, 0.98, basinFill), 4.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Top rolled bronze rim
  ctx.fillStyle = '#a8844c';
  roundRect(recvX - bowlRX - 6 * s, bowlCY - 8 * s, (bowlRX + 6 * s) * 2, 12 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = '#ecd093';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle upper bowl brass overflow spigot on left shoulder
  ctx.fillStyle = '#8b6e42';
  ctx.fillRect(recvX - bowlRX - 18 * s, bowlCY + 14 * s, 18 * s, 8 * s);
  ctx.beginPath();
  ctx.ellipse(recvX - bowlRX - 18 * s, bowlCY + 18 * s, 3 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Precision gold-lined conical orifice nozzle beneath upper bowl
  ctx.fillStyle = '#d8ae63';
  ctx.beginPath();
  ctx.moveTo(recvX - 11 * s, nozzleY - 2 * s);
  ctx.lineTo(recvX + 11 * s, nozzleY - 2 * s);
  ctx.lineTo(recvX + 4.5 * s, nozzleY + 14 * s);
  ctx.lineTo(recvX - 4.5 * s, nozzleY + 14 * s);
  ctx.closePath();
  ctx.fill();

  // Small label above upper basin
  ctx.fillStyle = 'rgba(216, 174, 99, 0.85)';
  ctx.font = `600 ${Math.round(9.5 * s)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('CALIBRATED RESERVOIR', recvX, bowlCY - 22 * s);
  ctx.restore();

  // 3. Tall Cylindrical Glass Receiver Vessel
  const rx = recvX - recvW / 2;
  ctx.save();
  roundRect(rx, recvTop, recvW, recvH, 4 * s);
  ctx.fillStyle = 'rgba(13, 24, 32, 0.72)';
  ctx.fill();
  ctx.clip();

  // Rising aquamarine water column
  const waterH = plinthY - waterY;
  const wGrad = ctx.createLinearGradient(0, waterY, 0, plinthY);
  wGrad.addColorStop(0, '#6edae3');
  wGrad.addColorStop(0.18, '#2f9ca8');
  wGrad.addColorStop(0.65, '#196574');
  wGrad.addColorStop(1, '#0e3c47');
  ctx.fillStyle = wGrad;
  ctx.fillRect(rx, waterY, recvW, waterH + 6 * s);

  // Subtle vertical luminous caustic refraction bands inside water
  ctx.save();
  ctx.globalAlpha = 0.2;
  for (let i = 0; i < 4; i++) {
    const cxBand = rx + 20 * s + i * 32 * s + Math.sin(p * Math.PI * 5 + i * 1.6) * 8 * s;
    const cg = ctx.createLinearGradient(cxBand, waterY, cxBand + 14 * s, plinthY);
    cg.addColorStop(0, 'rgba(200, 250, 255, 0.9)');
    cg.addColorStop(1, 'rgba(80, 200, 215, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cxBand, waterY, 14 * s, waterH);
  }
  ctx.restore();

  // Rising tiny micro-bubbles under the drip impact point
  for (let b = 0; b < 7; b++) {
    const phase = (p * 11 + b * 0.29) % 1;
    const bx = recvX + Math.sin(b * 3.1 + p * 8) * 14 * s;
    const by = waterY + 6 * s + phase * Math.min(waterH * 0.85, 95 * s);
    const br = (1.5 + (b % 3) * 0.9) * s;
    ctx.strokeStyle = `rgba(210, 252, 255, ${(1 - phase) * 0.65})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Bright curved water meniscus & concentric ripple rings where drips strike
  ctx.fillStyle = 'rgba(204, 250, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(recvX, waterY, recvW * 0.5, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  const ripplePhase = (p * 14) % 1;
  ctx.strokeStyle = `rgba(235, 255, 255, ${0.85 * (1 - ripplePhase)})`;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.ellipse(recvX, waterY, (12 + ripplePhase * 52) * s, (2 + ripplePhase * 4) * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Vertical glass specular highlight streaks along inner edges
  const gl = ctx.createLinearGradient(rx, 0, rx + 26 * s, 0);
  gl.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  gl.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gl;
  ctx.fillRect(rx, recvTop, 26 * s, recvH);

  const gr = ctx.createLinearGradient(rx + recvW - 20 * s, 0, rx + recvW, 0);
  gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
  gr.addColorStop(1, 'rgba(180, 235, 245, 0.16)');
  ctx.fillStyle = gr;
  ctx.fillRect(rx + recvW - 20 * s, recvTop, 20 * s, recvH);

  ctx.restore();

  // Outer glass walls stroke
  ctx.strokeStyle = 'rgba(188, 232, 240, 0.45)';
  ctx.lineWidth = 1.6 * s;
  roundRect(rx, recvTop, recvW, recvH, 4 * s);
  ctx.stroke();

  // Top & bottom bronze collar bands around the glass vessel
  for (const cyBand of [recvTop - 4 * s, plinthY - 12 * s]) {
    const cg = ctx.createLinearGradient(rx - 8 * s, 0, rx + recvW + 8 * s, 0);
    cg.addColorStop(0, '#44351e');
    cg.addColorStop(0.3, '#ba9350');
    cg.addColorStop(0.65, '#edd091');
    cg.addColorStop(1, '#3d2f1b');
    ctx.fillStyle = cg;
    roundRect(rx - 8 * s, cyBand, recvW + 16 * s, 12 * s, 3 * s);
    ctx.fill();
  }

  // 4. Falling steady drip stream from nozzle to water surface!
  const dropStartY = nozzleY + 18 * s;
  const dropEndY = waterY - 4 * s;
  const dropCount = p < 0.04 ? 3 : 4;
  for (let d = 0; d < dropCount; d++) {
    const t = ((p * 9.5 + d / dropCount) % 1);
    // Slight gravity acceleration curve (y ~ t^1.35)
    const dy = lerp(dropStartY, dropEndY, Math.pow(t, 1.3));
    const dr = (4.2 + t * 1.4) * s;
    if (dy < dropEndY && dy > dropStartY - 6 * s) {
      drawDroplet(recvX, dy, dr);
    }
  }
  // Pending drop clinging to nozzle tip
  const clingR = (2.8 + Math.sin(p * 18) * 1.2) * s;
  drawDroplet(recvX, dropStartY - 2 * s, Math.max(2 * s, clingR));

  // 5. Buoyant Cork Float & Vertical Brass Pushrod (clear of incoming drops — offset side ring float!)
  const floatW = 46 * s;
  const floatH = 26 * s;
  const bob = Math.sin(p * Math.PI * 10) * 1.5 * s;
  const floatY = waterY - floatH * 0.56 + bob;
  const rodX = recvX + recvW * 0.24; // offset slightly right so drips hit open center cleanly!

  // Subtle horizontal float deck spanning gently to center
  ctx.save();
  roundRect(rodX - floatW / 2, floatY, floatW, floatH, 4 * s);
  if (corkTexture) {
    const pat = ctx.createPattern(corkTexture, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#a87444';
    ctx.fill();
  }
  // Beveled dark bronze top & bottom cork plates
  ctx.fillStyle = '#c9a059';
  ctx.fillRect(rodX - floatW / 2, floatY, floatW, 4 * s);
  ctx.fillStyle = '#6f532c';
  ctx.fillRect(rodX - floatW / 2, floatY + floatH - 4 * s, floatW, 4 * s);
  ctx.strokeStyle = '#3b2410';
  ctx.lineWidth = 1.2 * s;
  roundRect(rodX - floatW / 2, floatY, floatW, floatH, 4 * s);
  ctx.stroke();
  ctx.restore();

  // Slender vertical brass pushrod rising through the top collar guide
  const armY = waterY + bob;
  const guideY = recvTop - 16 * s;
  const rodTopY = Math.min(guideY - 28 * s, armY - 120 * s);

  // Brass collar guide bracket mounted on receiver upper rim
  ctx.fillStyle = '#8b6d3f';
  roundRect(rodX - 10 * s, guideY, 20 * s, 14 * s, 2 * s);
  ctx.fill();
  ctx.strokeStyle = '#ecd093';
  ctx.lineWidth = 1;
  ctx.stroke();

  // External right-side brass guide rail linking pushrod yoke down alongside vessel
  const sliderX = recvX + recvW / 2 + 26 * s;
  // Yoke stays strictly in open air between the receiver collar and upper bowl bottom curve at all scroll positions!
  const yokeY = recvTop - 32 * s - p * 14 * s;
  void rodTopY;

  ctx.strokeStyle = 'rgba(216, 174, 99, 0.35)';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(sliderX, recvTop - 32 * s);
  ctx.lineTo(sliderX, plinthY - 8 * s);
  ctx.stroke();

  // Inner brass pushrod rising from cork float
  ctx.strokeStyle = '#eccd8e';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(rodX, floatY + 2 * s);
  ctx.lineTo(rodX, yokeY);
  ctx.stroke();

  // Top horizontal brass bridge yoke connecting pushrod to external vertical slider rod
  ctx.strokeStyle = '#d8ae63';
  ctx.lineWidth = 5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rodX, yokeY);
  ctx.lineTo(sliderX, yokeY);
  ctx.stroke();

  // External slider drop rod carrying the horizontal hour pointer precisely at meniscus height
  ctx.strokeStyle = '#eccd8e';
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(sliderX, yokeY);
  ctx.lineTo(sliderX, armY);
  ctx.stroke();

  // 6. Notched Travertine Hour Column (Roman I .. VI)
  ctx.save();
  roundRect(colX, colTop, colW, colH, 3 * s);
  if (stoneTexture) {
    const spat = ctx.createPattern(stoneTexture, 'repeat');
    if (spat) {
      ctx.fillStyle = spat;
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#cfc5b2';
    ctx.fill();
  }
  // Directional lighting shading across stone obelisk
  const sShade = ctx.createLinearGradient(colX, 0, colX + colW, 0);
  sShade.addColorStop(0, 'rgba(255, 248, 232, 0.25)');
  sShade.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  sShade.addColorStop(1, 'rgba(42, 34, 24, 0.42)');
  ctx.fillStyle = sShade;
  ctx.fillRect(colX, colTop, colW, colH);
  ctx.strokeStyle = 'rgba(216, 174, 99, 0.55)';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();

  // Stepped bronze capital cap on top of hour column + chime bell at Hour VI!
  ctx.fillStyle = '#9c7b45';
  roundRect(colX - 8 * s, colTop - 12 * s, colW + 16 * s, 14 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = '#f0d494';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hour chime dome atop the column
  const chimeX = colX + colW / 2;
  const chimeY = colTop - 22 * s;
  const atHour = p >= 0.96;
  ctx.fillStyle = atHour ? '#ffdb8a' : '#b8914f';
  ctx.beginPath();
  ctx.arc(chimeX, chimeY + 10 * s, 18 * s, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3b2b14';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (atHour) {
    // Radiant golden chime wave rings when pointer reaches Hour VI!
    ctx.save();
    for (let w = 1; w <= 3; w++) {
      ctx.strokeStyle = `rgba(255, 214, 120, ${0.72 / w})`;
      ctx.lineWidth = (2.2 / w) * s;
      ctx.beginPath();
      ctx.arc(chimeX, chimeY + 4 * s, (22 + w * 14) * s, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Carved horizontal hour notches + quarter sub-ticks + gilded Roman numerals
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const ny = lerp(notchBotY, notchTopY, t);
    const reached = p >= t - 0.03;
    const isCurrent = Math.abs(p - t) < 0.095;

    // Carved notch groove on left face of column
    ctx.fillStyle = isCurrent ? '#d14933' : reached ? '#a87d39' : '#584e3e';
    ctx.beginPath();
    ctx.moveTo(colX, ny - 5 * s);
    ctx.lineTo(colX + 18 * s, ny);
    ctx.lineTo(colX, ny + 5 * s);
    ctx.closePath();
    ctx.fill();

    // Fine quarter-hour sub-ticks between major hours
    if (i < 5) {
      for (let q = 1; q <= 3; q++) {
        const qy = lerp(ny, lerp(notchBotY, notchTopY, (i + 1) / 5), q / 4);
        ctx.strokeStyle = 'rgba(72, 62, 46, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(colX + 1, qy);
        ctx.lineTo(colX + (q === 2 ? 12 * s : 7 * s), qy);
        ctx.stroke();
      }
    }

    // Horizontal ruled band across stone
    ctx.strokeStyle = isCurrent ? 'rgba(209, 73, 51, 0.65)' : 'rgba(65, 56, 42, 0.32)';
    ctx.lineWidth = (isCurrent ? 1.8 : 1) * s;
    ctx.beginPath();
    ctx.moveTo(colX + 18 * s, ny);
    ctx.lineTo(colX + colW - 8 * s, ny);
    ctx.stroke();

    // Engraved Roman numeral label
    ctx.fillStyle = isCurrent ? '#8f2213' : reached ? '#4a3514' : '#585042';
    ctx.font = `700 ${Math.round((isCurrent ? 18 : 15) * s)}px "Lora Var", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ROMAN[i], colX + colW * 0.62, ny);
  }

  ctx.restore();

  // 7. Horizontal dashed level line connecting water meniscus -> slider -> pointer -> notch
  ctx.save();
  ctx.strokeStyle = 'rgba(110, 224, 232, 0.45)';
  ctx.setLineDash([4 * s, 4 * s]);
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(rx + recvW, waterY);
  ctx.lineTo(sliderX - 4 * s, waterY);
  ctx.stroke();
  ctx.restore();

  // 8. Sculpted Brass Index Pointer Arm with vermilion diamond tip seating into the notch!
  ctx.save();
  // Pivot sleeve on vertical slider rod
  ctx.fillStyle = '#c9a059';
  roundRect(sliderX - 7 * s, armY - 9 * s, 14 * s, 18 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = '#3b2b14';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Pointer arm shaft reaching cleanly across to the notched column edge
  const tipX = colX + 17 * s;
  ctx.strokeStyle = '#f2d391';
  ctx.lineWidth = 4.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sliderX + 6 * s, armY);
  ctx.lineTo(tipX - 8 * s, armY);
  ctx.stroke();

  // Crisp vermilion diamond arrowhead pointing right into the carved hour notch
  ctx.fillStyle = '#e0533c';
  ctx.beginPath();
  ctx.moveTo(tipX + 2 * s, armY);
  ctx.lineTo(tipX - 11 * s, armY - 7 * s);
  ctx.lineTo(tipX - 16 * s, armY);
  ctx.lineTo(tipX - 11 * s, armY + 7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fff0ea';
  ctx.lineWidth = 1.1 * s;
  ctx.stroke();

  // Glow dot at Hour VI lock
  if (atHour) {
    ctx.strokeStyle = 'rgba(255, 219, 138, 0.9)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.arc(tipX, armY, 13 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Clean architectural label beneath receiver plinth
  ctx.fillStyle = 'rgba(237, 241, 240, 0.52)';
  ctx.font = `600 ${Math.round(9.5 * s)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('GLASS RECEIVER · CORK FLOAT', recvX, plinthY + plinthH + 18 * s);
  ctx.fillText('NOTCHED HOURS', colX + colW / 2, plinthY + plinthH + 18 * s);

  return { recvFill, basinFill };
}

function updateHUD(p, metrics) {
  const hourIdx = Math.min(5, Math.round(p * 5));
  let note = 'First Drips';
  if (p >= 0.95) note = 'Chime Struck';
  else if (p >= 0.65) note = 'Approaching Hour';
  else if (p >= 0.3) note = 'Float Mid-Climb';

  const hourLabel =
    p >= 0.45 && p <= 0.55 ? 'III–IV' : ROMAN[hourIdx];
  outHour.textContent = `Hour ${hourLabel} · ${note}`;
  outFill.textContent = `${Math.round(metrics.recvFill * 100)}%`;
  outBasin.textContent = `${Math.round(metrics.basinFill * 100)}%`;
  outBar.style.width = `${(p * 100).toFixed(1)}%`;
  outDrops.textContent = `DRIP ${String(1 + Math.round(p * 359)).padStart(3, '0')}`;
}

function render() {
  const p = clamp(state.progress, 0, 1);
  const compact = vw < 760;
  const artLeft = compact ? 16 : Math.max(365, vw * 0.32);
  const artW = vw - artLeft - (compact ? 16 : 42);
  const cx = artLeft + artW * 0.5;
  const s = clamp(Math.min(artW / 540, vh / 670), 0.5, 1.05);

  drawBackdrop(cx, vh * 0.5);
  const metrics = drawClepsydra(cx, s, p);
  updateHUD(p, metrics);
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}

async function init() {
  buildTextures();
  await Promise.all([
    document.fonts.load('700 24px "Mona Sans Var"'),
    document.fonts.load('700 18px "Lora Var"'),
    document.fonts.load('600 12px "Inter Var"'),
  ]);
  await document.fonts.ready;

  resize();
  window.addEventListener('resize', resize);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    state.progress = 1;
    render();
    return;
  }

  gsap.to(state, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: render,
  });
}

init();
