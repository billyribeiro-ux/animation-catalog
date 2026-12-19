/**
 * Probe-and-drogue air refuelling, scrubbed by scroll. The tanker's hose-drum unit trails
 * the drogue in the slipstream; the fighter closes until the probe flexes the basket at
 * contact, then locks home and the transfer gauge climbs while the hose goes taut and calm.
 * Every mark is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // scroll track height, in viewport heights
const DW = 1280, DH = 720; // design space
const LANCE_Y = 340; // probe and drogue centreline
const POD_X = 1102, POD_Y = 216; // hose-drum unit mouth
const MOUTH_X = 961; // drogue mouth at rest
const START_NOSE = 640; // fighter nose while trailing, well behind the basket
const START_DROP = 36; // how far below the centreline it starts
const START_SCALE = 0.64; // small and far away until it closes
const START_PITCH = -0.05; // nose up, climbing to the line
const CONTACT_NOSE = 806; // nose on the centreline when the probe reaches the drogue
const GAP_START = 13; // metres the gap chip reads while trailing
const TRANSFER_MAX = 1240; // kg on the gauge when the frames end
const LOCK_AT = 0.62; // scroll fraction where the probe locks home
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a || 1e-6), 0, 1);
const smooth = (t) => t * t * (3 - 2 * t);
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const stage = document.querySelector('.stage');
const canvas = document.querySelector('.stage canvas');
const ctx = canvas.getContext('2d');
const track = document.querySelector('.track');
const probeEl = document.querySelector('[data-probe]');
const gapEl = document.querySelector('[data-gap]');
const kgEl = document.querySelector('[data-kg]');
const transferEl = document.querySelector('[data-transfer]');
const h1El = document.querySelector('.copy h1');

// Each stop is its own picture and its own words: trailing, contact, locked.
const H1_STATES = [
  { at: 0, big: 'Thirteen', em: 'metres' },
  { at: 0.44, big: 'Probe', em: 'contact' },
  { at: 0.62, big: 'Locked', em: 'fuel open' },
];
let h1State = -1;

let W = 2, H = 2, U = 1, OX = 0, OY = 0, skyGrad = null, vignette = null;

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.min(W / DW, H / DH);
  OX = (W - DW * U) / 2;
  OY = (H - DH * U) / 2;
  skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, '#1f2836');
  skyGrad.addColorStop(0.46, '#3e4c61');
  skyGrad.addColorStop(0.7, '#74869d');
  skyGrad.addColorStop(0.78, '#b08a5e');
  skyGrad.addColorStop(0.84, '#d3a76e');
  skyGrad.addColorStop(0.9, '#6d6a5e');
  skyGrad.addColorStop(1, '#2c3442');
  vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  vignette.addColorStop(0, 'rgba(10, 14, 22, 0)');
  vignette.addColorStop(1, 'rgba(10, 14, 22, 0.34)');
}

const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };
const rrect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

function choreograph(p) {
  const approach = smooth(seg(p, 0, 0.44)); // closes from well behind and below to the line
  const seat = smooth(seg(p, 0.62, 0.9)); // tucks in behind the basket once locked
  const nose = START_NOSE + (CONTACT_NOSE - START_NOSE) * approach + 32 * seat;
  const noseY = LANCE_Y + START_DROP * (1 - approach) - 10 * seat;
  const sc = START_SCALE + (1 - START_SCALE) * approach;
  const pitch = START_PITCH * (1 - approach);
  const probe = 62 + 100 * smooth(seg(p, 0.06, 0.4));
  const flex = Math.sin(Math.PI * seg(p, 0.44, 0.62));
  const loadF = smooth(seg(p, 0.55, 0.85));
  const mouth = MOUTH_X + 8 * seg(p, 0, 0.45) + 9 * flex - 12 * smooth(seg(p, 0.62, 0.9));
  const flutterAmp = 6 * (1 - loadF) * (1 - smooth(seg(p, 0.4, 0.52)));
  const droop = 8 * (1 - smooth(seg(p, 0.3, 0.44)));
  const mouthY = LANCE_Y + droop + flutterAmp * Math.sin(p * 47 + 1.1) - 6 * smooth(seg(p, 0.62, 0.9));
  return { p, nose, noseY, sc, pitch, seat, probe, flex, loadF, mouth, mouthY };
}

function hosePoints(s) {
  const x0 = POD_X, y0 = POD_Y;
  const x2 = s.mouth + 66, y2 = s.mouthY;
  const sag = 6 + 30 * (1 - s.loadF);
  const cx1 = x0 - 60, cy1 = y0 + sag;
  const cx2 = x2 + 70, cy2 = y2 - sag * 0.4;
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const mt = 1 - t;
    pts.push([
      mt * mt * mt * x0 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x2,
      mt * mt * mt * y0 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y2,
    ]);
  }
  const amp = 13 * (1 - s.loadF);
  if (amp > 0.2) {
    for (let i = 1; i < 26; i++) {
      const t = i / 26;
      const dx = pts[i + 1][0] - pts[i - 1][0];
      const dy = pts[i + 1][1] - pts[i - 1][1];
      const len = Math.max(1, Math.hypot(dx, dy));
      const off = amp * Math.sin(Math.PI * t) * Math.sin(t * 13.5 + s.p * 38);
      pts[i][0] += (-dy / len) * off;
      pts[i][1] += (dx / len) * off;
    }
  }
  return pts;
}

function drawHose(s) {
  const pts = hosePoints(s);
  const stroke = (width, style) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };
  stroke(5, '#39424f');
  stroke(2, '#5d6878');
  const fuelF = smooth(seg(s.p, 0.66, 1));
  if (fuelF > 0.02) {
    const n = Math.max(2, Math.round(26 * fuelF));
    ctx.strokeStyle = 'rgba(224, 163, 76, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
}

function drawDrogue(s) {
  const mx = s.mouth, my = s.mouthY;
  const ry = Math.max(12, 30 - 6 * s.flex);
  // fabric cone
  ctx.beginPath();
  ctx.moveTo(mx, my - ry);
  ctx.lineTo(mx + 66, my - 11);
  ctx.lineTo(mx + 66, my + 11);
  ctx.lineTo(mx, my + ry);
  ctx.closePath();
  ctx.fillStyle = '#c8502e';
  ctx.fill();
  const bandAt = (tc) => {
    const tl = Math.max(0.06, tc - 0.07);
    const tr = Math.min(0.94, tc + 0.07);
    const xl = mx + 66 * tl, xr = mx + 66 * tr;
    const hl = ry + (11 - ry) * tl, hr = ry + (11 - ry) * tr;
    ctx.beginPath();
    ctx.moveTo(xl, my - hl + 1);
    ctx.lineTo(xr, my - hr + 1);
    ctx.lineTo(xr, my + hr - 1);
    ctx.lineTo(xl, my + hl - 1);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = 'rgba(242, 233, 216, 0.92)';
  bandAt(0.32);
  bandAt(0.64);
  // lower shade
  ctx.fillStyle = 'rgba(74, 16, 6, 0.25)';
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(mx + 66, my);
  ctx.lineTo(mx + 66, my + 11);
  ctx.lineTo(mx, my + ry);
  ctx.closePath();
  ctx.fill();
  // compression wrinkles at contact
  if (s.flex > 0.06) {
    ctx.strokeStyle = 'rgba(74, 16, 6, ' + (s.flex * 0.7).toFixed(3) + ')';
    ctx.lineWidth = 2;
    for (let k = 1; k <= 3; k++) {
      const qx = mx + 10 + k * 9;
      ctx.beginPath();
      ctx.moveTo(qx, my - ry * 0.75);
      ctx.quadraticCurveTo(qx + 10 * s.flex, my, qx, my + ry * 0.75);
      ctx.stroke();
    }
  }
  // throat collar and valve
  ctx.fillStyle = '#6e7683';
  ctx.fillRect(mx + 62, my - 13, 8, 26);
  circle(mx + 70, my, 7.5);
  ctx.fillStyle = '#2c333d';
  ctx.fill();
  // mouth opening and rim
  circle(0, 0, 0);
  ctx.beginPath();
  ctx.ellipse(mx, my, 6.5, ry - 1, 0, 0, TAU);
  ctx.fillStyle = '#351008';
  ctx.fill();
  ctx.strokeStyle = '#d94f2c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(mx, my, 8, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 190, 150, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(mx, my, 8, ry, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
}

function drawTanker() {
  ctx.strokeStyle = '#232a38';
  ctx.lineWidth = 9;
  line(1244, 190, 1292, 118);
  ctx.fillStyle = '#2a3140';
  rrect(1116, 184, 152, 64, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 204, 224, 0.2)';
  ctx.lineWidth = 1.5;
  rrect(1116, 184, 152, 64, 18);
  ctx.stroke();
  line(1160, 184, 1160, 248);
  line(1216, 184, 1216, 248);
  circle(1188, 216, 21);
  ctx.fillStyle = '#3a4354';
  ctx.fill();
  ctx.strokeStyle = '#4c586e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1188, 216, 14, 0.4, 5.2);
  ctx.stroke();
  circle(1188, 216, 5);
  ctx.fillStyle = '#5a687e';
  ctx.fill();
  ctx.fillStyle = '#4a5468';
  rrect(1102, 204, 18, 24, 4);
  ctx.fill();
}

function drawClouds(p) {
  const drift = 70 * smooth(seg(p, 0, 0.44)) + 85 * seg(p, 0.44, 1);
  const banks = [
    [150, 428, 300, 46, '#55647c'],
    [600, 468, 340, 54, '#4e5d74'],
    [952, 420, 250, 42, '#5d6d85'],
    [380, 540, 420, 38, '#8496ac'],
    [1080, 548, 300, 34, '#8fa0b6'],
  ];
  banks.forEach(([x, y, w, h, tone]) => {
    const bx = x - drift * (0.7 + (y - 400) / 260); // nearer banks slide further
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.ellipse(bx, y, w / 2, h / 2, 0, 0, TAU);
    ctx.ellipse(bx - w * 0.22, y + h * 0.16, w * 0.3, h * 0.42, 0, 0, TAU);
    ctx.ellipse(bx + w * 0.24, y + h * 0.12, w * 0.34, h * 0.46, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(24, 30, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(bx, y + h * 0.42, w * 0.46, h * 0.2, 0, 0, TAU);
    ctx.fill();
  });
}

function drawFighter(s) {
  ctx.save();
  ctx.translate(s.nose, s.noseY);
  ctx.rotate(s.pitch);
  ctx.scale(s.sc, s.sc);
  ctx.beginPath();
  ctx.moveTo(2, 6);
  ctx.bezierCurveTo(-34, -8, -58, -18, -98, -28);
  ctx.bezierCurveTo(-120, -46, -152, -50, -174, -45);
  ctx.bezierCurveTo(-206, -38, -240, -34, -304, -30);
  ctx.lineTo(-412, -25);
  ctx.lineTo(-468, -108);
  ctx.lineTo(-497, -105);
  ctx.lineTo(-452, -23);
  ctx.lineTo(-506, -17);
  ctx.lineTo(-506, 16);
  ctx.lineTo(-468, 27);
  ctx.lineTo(-428, 31);
  ctx.bezierCurveTo(-330, 45, -232, 50, -186, 44);
  ctx.lineTo(-176, 58);
  ctx.lineTo(-118, 58);
  ctx.bezierCurveTo(-58, 40, -18, 20, 2, 6);
  ctx.closePath();
  ctx.fillStyle = '#1e2531';
  ctx.fill();
  ctx.fillStyle = '#151b25';
  ctx.beginPath();
  ctx.moveTo(-128, 28);
  ctx.lineTo(-352, 47);
  ctx.lineTo(-352, 55);
  ctx.lineTo(-128, 40);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-450, -12);
  ctx.lineTo(-504, 0);
  ctx.lineTo(-504, 8);
  ctx.lineTo(-446, 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-100, -28);
  ctx.bezierCurveTo(-122, -47, -154, -50, -180, -43);
  ctx.lineTo(-176, -35);
  ctx.bezierCurveTo(-150, -40, -124, -37, -106, -22);
  ctx.closePath();
  ctx.fillStyle = '#41586f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 216, 236, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(228, 238, 250, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-116, -33);
  ctx.quadraticCurveTo(-136, -43, -158, -44);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160, 176, 200, 0.16)';
  ctx.lineWidth = 1.5;
  line(-128, -30, -134, 40);
  line(-250, -31, -256, 46);
  line(-344, -27, -350, 44);
  circle(-378, 4, 11);
  ctx.fillStyle = '#e6e0d0';
  ctx.fill();
  circle(-378, 4, 4.5);
  ctx.fillStyle = '#b8452a';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(2, 6);
  ctx.lineTo(-36, -8);
  ctx.lineTo(-40, 12);
  ctx.closePath();
  ctx.fillStyle = '#2b333f';
  ctx.fill();
  ctx.fillStyle = '#b8452a';
  ctx.beginPath();
  ctx.moveTo(-468, -108);
  ctx.lineTo(-497, -105);
  ctx.lineTo(-487, -78);
  ctx.lineTo(-466, -82);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#12161f';
  rrect(-512, -13, 12, 27, 3);
  ctx.fill();
  circle(-500, 1, 4);
  ctx.fillStyle = 'rgba(255, 150, 70, 0.45)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 160, 92, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, 8);
  ctx.bezierCurveTo(-70, 30, -140, 46, -200, 48);
  ctx.lineTo(-430, 30);
  ctx.stroke();
  if (s.seat > 0.03) {
    // formation lights come on once the fighter is locked home
    ctx.globalAlpha = s.seat;
    circle(-150, 32, 2.5);
    circle(-262, 44, 2.5);
    circle(-390, 30, 2.5);
    ctx.fillStyle = '#8fe0ae';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawProbe(s) {
  ctx.save();
  ctx.translate(s.nose, s.noseY);
  ctx.rotate(s.pitch);
  ctx.scale(s.sc, s.sc);
  ctx.fillStyle = '#39424f';
  rrect(-44, -26, 44, 16, 7);
  ctx.fill();
  ctx.strokeStyle = '#9aa4b2';
  ctx.lineWidth = 5;
  line(0, 0, s.probe, 0);
  ctx.strokeStyle = 'rgba(230, 238, 248, 0.55)';
  ctx.lineWidth = 1.6;
  line(0, -1.4, s.probe, -1.4);
  ctx.fillStyle = '#7e8896';
  rrect(s.probe - 14, -7, 9, 14, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s.probe, -4);
  ctx.lineTo(s.probe + 9, 0);
  ctx.lineTo(s.probe, 4);
  ctx.closePath();
  ctx.fillStyle = '#c7cfda';
  ctx.fill();
  ctx.restore();
}

function drawStreaks(s) {
  if (s.p < 0.12 || s.p > 0.6) return;
  const a = 0.3 * Math.sin(Math.PI * seg(s.p, 0.12, 0.6));
  ctx.strokeStyle = 'rgba(216, 226, 240, ' + a.toFixed(3) + ')';
  ctx.lineWidth = 2.5;
  const tx = s.nose - 512 * s.sc;
  [12, 32, 52].forEach((dy, i) => line(tx - 78 - i * 12, s.noseY + dy, tx - 14, s.noseY + dy));
}

function drawLockChip(s) {
  const a = smooth(seg(s.p, LOCK_AT, LOCK_AT + 0.1));
  if (a <= 0.02) return;
  const x = 1000, y = 240;
  ctx.globalAlpha = a;
  ctx.fillStyle = '#14251d';
  rrect(x - 82, y - 17, 164, 34, 5);
  ctx.fill();
  ctx.strokeStyle = '#3f7d5c';
  ctx.lineWidth = 1.5;
  rrect(x - 82, y - 17, 164, 34, 5);
  ctx.stroke();
  ctx.font = '600 13px "Inter Var", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8fe0ae';
  ctx.fillText('LOCKED \u00B7 FUEL OPEN', x, y + 1);
  const cx2 = s.mouth + 62, cy2 = s.mouthY - 14;
  ctx.strokeStyle = 'rgba(143, 224, 174, 0.7)';
  ctx.lineWidth = 1.5;
  line(x + 40, y + 17, cx2, cy2);
  circle(cx2, cy2, 3);
  ctx.fillStyle = '#8fe0ae';
  ctx.fill();
  ctx.globalAlpha = 1;
}

function draw(s) {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(226, 234, 248, 0.5)';
  [[90, 60], [220, 130], [420, 48], [700, 90], [960, 50], [1140, 130], [520, 150]].forEach(([x, y]) => {
    circle(x, y, 1.6);
    ctx.fill();
  });

  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(U, U);
  drawClouds(s.p);
  drawTanker();
  drawHose(s);
  drawDrogue(s);
  drawStreaks(s);
  drawFighter(s);
  drawProbe(s);
  drawLockChip(s);
  ctx.restore();

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

function frame() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  const p = clamp(window.scrollY / max, 0, 1);
  const s = choreograph(p);
  draw(s);
  const kg = Math.round((TRANSFER_MAX * smooth(seg(p, 0.66, 1))) / 10) * 10;
  probeEl.textContent = p < 0.44 ? 'EXTENDING' : p < 0.62 ? 'CONTACT' : 'LOCKED';
  gapEl.textContent = p < 0.44 ? (GAP_START * (1 - smooth(seg(p, 0, 0.44)))).toFixed(1) + ' M' : p < 0.62 ? 'CONTACT' : 'MATED';
  kgEl.textContent = fmt(kg) + ' KG';
  transferEl.style.transform = 'scaleX(' + (kg / TRANSFER_MAX) + ')';
  let k = 0;
  for (let i = 0; i < H1_STATES.length; i++) if (p >= H1_STATES[i].at) k = i;
  if (k !== h1State) {
    h1State = k;
    h1El.innerHTML = H1_STATES[k].big + '<br /><em>' + H1_STATES[k].em + '</em>';
  }
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(stage);
requestAnimationFrame(frame);
