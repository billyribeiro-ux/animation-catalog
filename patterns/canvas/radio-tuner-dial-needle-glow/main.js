/**
 * Radio tuner dial. A bakelite-and-walnut set with a cream FM band: the needle glides from
 * station to station with inertia — overshooting each frequency and wobbling to rest — while
 * its amber glow, a 6E5-style magic-eye target, a VU signal meter, the pilot lamp and the
 * engraved station plate all read the same lock envelope. Static hiss flickers in the band
 * window whenever the needle sits between stations. The tuning schedule is a pure function
 * of the clock; the chassis, dial face and meter faces are engraved once per resize.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STATIONS = [
  { f: 89.1, name: 'KVLZ · Night Classics', fmt: 'CLASSICAL' },
  { f: 94.7, name: 'The Blue Note', fmt: 'JAZZ' },
  { f: 98.5, name: 'KTRL · The Route', fmt: 'ROOTS' },
  { f: 103.1, name: 'Copper Ridge', fmt: 'AMERICANA' },
  { f: 106.7, name: 'KGYM · Late Signal', fmt: 'NEWS' },
];
const DWELL = 1.9;  // seconds resting on a station
const GLIDE = 1.35; // seconds gliding to the next one
const FMIN = 87.5;
const FMAX = 108.5;
const LOCK_W = 0.5; // MHz width of the signal lock envelope
const CHASSIS = { x0: 0.335, x1: 0.965, y0: 0.055, y1: 0.945 };
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const SEG = DWELL + GLIDE;
const LOOP = SEG * STATIONS.length;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
let seed = 31;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let W = 1;
let H = 1;
let U = 1;
let ch = { x: 0, y: 0, w: 1, h: 1 };
let win = { x: 0, y: 0, w: 1, h: 1 };
let padW = 40;
let eye = { x: 0, y: 0 };
let meter = { x: 0, y: 0 };
let plate = { x: 0, y: 0, w: 1, h: 1 };
let grille = { x: 0, y: 0, w: 1, h: 1 };
let knobs = [];
let chassisC = null;
let staticDots = [];
let glowC = null;

function xOf(f) {
  return win.x + padW + ((f - FMIN) / (FMAX - FMIN)) * (win.w - 2 * padW);
}

function tune(t) {
  const loopT = (t + DWELL * 0.55) % LOOP;
  const i = Math.floor(loopT / SEG) % STATIONS.length;
  const local = loopT - i * SEG;
  const st = STATIONS[i];
  const nx = STATIONS[(i + 1) % STATIONS.length];
  if (local < DWELL) {
    const dw = local;
    const wob = dw < 0.6 ? Math.sin(dw * 26) * Math.exp(-dw * 5.5) * 0.35 : 0;
    return { f: st.f + wob, st, nx, traveling: false, p: 0 };
  }
  const p = (local - DWELL) / GLIDE;
  return { f: lerp(st.f, nx.f, easeInOutCubic(p)), st, nx, traveling: true, p };
}

function signalAt(f, t) {
  let s = 0;
  for (const st of STATIONS) {
    s = Math.max(s, Math.exp(-(((f - st.f) / LOCK_W) ** 2)));
  }
  return s * (0.92 + 0.08 * Math.abs(Math.sin(t * 7.7)));
}

// Engrave the chassis once: wall, cabinet, dial face, grille, meter face, housings, knobs.
function renderChassis() {
  chassisC = document.createElement('canvas');
  chassisC.width = Math.round(W * DPR);
  chassisC.height = Math.round(H * DPR);
  const p = chassisC.getContext('2d');
  p.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Wall behind the set.
  p.fillStyle = '#191009';
  p.fillRect(0, 0, W, H);
  const wall = p.createRadialGradient(W * 0.3, H * 0.2, 50, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
  wall.addColorStop(0, 'rgba(60, 38, 20, 0.35)');
  wall.addColorStop(1, 'rgba(8, 4, 2, 0.7)');
  p.fillStyle = wall;
  p.fillRect(0, 0, W, H);

  // Cabinet.
  p.save();
  p.shadowColor = 'rgba(0, 0, 0, 0.65)';
  p.shadowBlur = 36 * U;
  p.shadowOffsetY = 16 * U;
  p.fillStyle = '#2a1b10';
  p.beginPath();
  p.roundRect(ch.x, ch.y, ch.w, ch.h, 20 * U);
  p.fill();
  p.restore();
  for (let i = 0; i < 60; i++) {
    p.strokeStyle = `rgba(12, 6, 2, ${0.05 + rnd() * 0.07})`;
    p.lineWidth = 0.8 + rnd() * 1.8;
    const gy = ch.y + rnd() * ch.h;
    p.beginPath();
    p.moveTo(ch.x + 6, gy);
    p.bezierCurveTo(ch.x + ch.w * 0.3, gy + (rnd() - 0.5) * 10, ch.x + ch.w * 0.7, gy + (rnd() - 0.5) * 10, ch.x + ch.w - 6, gy + (rnd() - 0.5) * 6);
    p.stroke();
  }
  p.strokeStyle = 'rgba(224, 164, 88, 0.22)';
  p.lineWidth = 2;
  p.beginPath();
  p.roundRect(ch.x + 8 * U, ch.y + 8 * U, ch.w - 16 * U, ch.h - 16 * U, 16 * U);
  p.stroke();

  // Dial window: cream face, ticks, station diamonds, labels, glass streaks.
  p.save();
  p.shadowColor = 'rgba(0, 0, 0, 0.5)';
  p.shadowBlur = 14 * U;
  p.shadowOffsetY = 5 * U;
  p.fillStyle = '#efe6cf';
  p.beginPath();
  p.roundRect(win.x, win.y, win.w, win.h, 10 * U);
  p.fill();
  p.restore();
  p.save();
  p.beginPath();
  p.roundRect(win.x, win.y, win.w, win.h, 10 * U);
  p.clip();
  const bandY = win.y + win.h * 0.62;
  p.strokeStyle = '#4a4232';
  p.textAlign = 'center';
  p.textBaseline = 'alphabetic';
  for (let f = Math.ceil(FMIN); f <= FMAX; f++) {
    const x = xOf(f);
    const major = f % 2 === 0;
    p.lineWidth = major ? 1.8 : 1;
    p.strokeStyle = major ? '#3a3324' : 'rgba(70, 62, 45, 0.6)';
    p.beginPath();
    p.moveTo(x, bandY - (major ? 14 : 8) * U);
    p.lineTo(x, bandY);
    p.stroke();
    if (major) {
      p.fillStyle = '#3a3324';
      p.font = `600 ${Math.round(12 * U)}px "Inter Var"`;
      p.fillText(String(f), x, bandY + 18 * U);
    }
  }
  p.fillStyle = 'rgba(70, 62, 45, 0.5)';
  p.fillRect(win.x + padW * 0.5, bandY, win.w - padW, 1.4);
  p.fillStyle = '#b23a2a';
  for (const st of STATIONS) {
    const x = xOf(st.f);
    p.save();
    p.translate(x, bandY - 24 * U);
    p.rotate(Math.PI / 4);
    p.fillRect(-4.4 * U, -4.4 * U, 8.8 * U, 8.8 * U);
    p.restore();
  }
  p.fillStyle = '#8a8068';
  p.font = `500 ${Math.round(9.5 * U)}px "Inter Var"`;
  p.letterSpacing = `${(2 * U).toFixed(1)}px`;
  p.textAlign = 'left';
  p.fillText('MEGACYCLES · FM', win.x + 16 * U, win.y + 20 * U);
  p.letterSpacing = '0px';
  // Glass streaks.
  p.fillStyle = 'rgba(255, 255, 255, 0.09)';
  p.save();
  p.translate(win.x + win.w * 0.22, win.y);
  p.rotate(0.35);
  p.fillRect(0, -20, 26 * U, win.h + 60);
  p.fillRect(40 * U, -20, 10 * U, win.h + 60);
  p.restore();
  p.restore();
  p.strokeStyle = 'rgba(60, 40, 20, 0.7)';
  p.lineWidth = 3 * U;
  p.beginPath();
  p.roundRect(win.x + 1, win.y + 1, win.w - 2, win.h - 2, 9 * U);
  p.stroke();

  // Grille cloth.
  p.fillStyle = '#1c120a';
  p.beginPath();
  p.roundRect(grille.x, grille.y, grille.w, grille.h, 8 * U);
  p.fill();
  p.save();
  p.beginPath();
  p.roundRect(grille.x, grille.y, grille.w, grille.h, 8 * U);
  p.clip();
  p.strokeStyle = 'rgba(224, 164, 88, 0.1)';
  p.lineWidth = 1.4;
  for (let d = -grille.h; d < grille.w; d += 9 * U) {
    p.beginPath();
    p.moveTo(grille.x + d, grille.y + grille.h);
    p.lineTo(grille.x + d + grille.h, grille.y);
    p.stroke();
  }
  p.restore();
  p.strokeStyle = 'rgba(224, 164, 88, 0.28)';
  p.lineWidth = 1.6;
  p.beginPath();
  p.roundRect(grille.x + 3, grille.y + 3, grille.w - 6, grille.h - 6, 6 * U);
  p.stroke();

  // Magic-eye housing.
  p.fillStyle = '#140d07';
  p.beginPath();
  p.roundRect(eye.x - 34 * U, eye.y - 52 * U, 68 * U, 104 * U, 9 * U);
  p.fill();
  p.strokeStyle = 'rgba(224, 164, 88, 0.2)';
  p.lineWidth = 1.4;
  p.stroke();
  p.fillStyle = '#0d0f0b';
  p.beginPath();
  p.roundRect(eye.x - 26 * U, eye.y - 40 * U, 52 * U, 76 * U, 6 * U);
  p.fill();

  // Station plate inset.
  p.fillStyle = '#170e08';
  p.beginPath();
  p.roundRect(plate.x, plate.y, plate.w, plate.h, 10 * U);
  p.fill();
  p.strokeStyle = 'rgba(224, 164, 88, 0.3)';
  p.lineWidth = 1.6;
  p.stroke();

  // VU meter face.
  const mx = meter.x;
  const my = meter.y;
  p.save();
  p.shadowColor = 'rgba(0, 0, 0, 0.5)';
  p.shadowBlur = 12 * U;
  p.fillStyle = '#e9dfc6';
  p.beginPath();
  p.roundRect(mx - 86 * U, my - 62 * U, 172 * U, 124 * U, 10 * U);
  p.fill();
  p.restore();
  p.strokeStyle = '#4a4232';
  p.lineWidth = 1.4;
  p.beginPath();
  p.arc(mx, my + 66 * U, 88 * U, (-125 * Math.PI) / 180, (-55 * Math.PI) / 180);
  p.stroke();
  for (let v = 0; v <= 10; v++) {
    const a = lerp((-125 * Math.PI) / 180, (-55 * Math.PI) / 180, v / 10);
    const red = v >= 8;
    p.strokeStyle = red ? '#b23a2a' : '#3a3324';
    p.lineWidth = v % 5 === 0 ? 2 : 1;
    p.beginPath();
    p.moveTo(mx + Math.cos(a) * 78 * U, my + 66 * U + Math.sin(a) * 78 * U);
    p.lineTo(mx + Math.cos(a) * (v % 5 === 0 ? 66 : 71) * U, my + 66 * U + Math.sin(a) * (v % 5 === 0 ? 66 : 71) * U);
    p.stroke();
    if (v % 5 === 0) {
      p.fillStyle = '#3a3324';
      p.font = `600 ${Math.round(9 * U)}px "Inter Var"`;
      p.textAlign = 'center';
      p.fillText(String(v === 0 ? -20 : v === 5 ? 0 : 3), mx + Math.cos(a) * 56 * U, my + 66 * U + Math.sin(a) * 56 * U + 3);
    }
  }
  p.fillStyle = '#8a8068';
  p.font = `600 ${Math.round(9 * U)}px "Inter Var"`;
  p.textAlign = 'center';
  p.fillText('SIGNAL', mx, my + 40 * U);

  // Knob bases.
  for (const k of knobs) {
    p.fillStyle = '#171009';
    p.beginPath();
    p.arc(k.x, k.y, 46 * U, 0, TAU);
    p.fill();
    p.strokeStyle = 'rgba(224, 164, 88, 0.3)';
    p.lineWidth = 2;
    p.stroke();
    const g = p.createRadialGradient(k.x - 12 * U, k.y - 14 * U, 4, k.x, k.y, 44 * U);
    g.addColorStop(0, '#3d2a18');
    g.addColorStop(1, '#1c1109');
    p.fillStyle = g;
    p.beginPath();
    p.arc(k.x, k.y, 40 * U, 0, TAU);
    p.fill();
  }
  const kMid = (knobs[0].x + knobs[1].x) / 2;
  p.fillStyle = '#b78d52';
  p.font = `600 ${Math.round(11 * U)}px "Inter Var"`;
  p.letterSpacing = `${(3 * U).toFixed(1)}px`;
  p.textAlign = 'center';
  p.fillText('WAVERLEY · MODEL SEVEN', kMid, ch.y + ch.h - 34 * U);
  p.letterSpacing = '0px';
}

function glowSprite() {
  if (glowC) return glowC;
  glowC = document.createElement('canvas');
  glowC.width = 128;
  glowC.height = 128;
  const g = glowC.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 190, 100, 0.95)');
  grad.addColorStop(0.4, 'rgba(255, 165, 70, 0.4)');
  grad.addColorStop(1, 'rgba(255, 150, 60, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return glowC;
}

function eyeGlowSprite() {
  if (eyeGlowC) return eyeGlowC;
  eyeGlowC = document.createElement('canvas');
  eyeGlowC.width = 128;
  eyeGlowC.height = 128;
  const g = eyeGlowC.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(140, 240, 140, 0.9)');
  grad.addColorStop(0.45, 'rgba(110, 220, 120, 0.35)');
  grad.addColorStop(1, 'rgba(90, 200, 100, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return eyeGlowC;
}
let eyeGlowC = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  ch = { x: W * CHASSIS.x0, y: H * CHASSIS.y0, w: (CHASSIS.x1 - CHASSIS.x0) * W, h: (CHASSIS.y1 - CHASSIS.y0) * H };
  win = { x: ch.x + 26 * U, y: ch.y + 24 * U, w: ch.w - 52 * U, h: 128 * U };
  padW = 46 * U;
  eye = { x: ch.x + 110 * U, y: win.y + win.h + 78 * U };
  meter = { x: ch.x + ch.w - 160 * U, y: win.y + win.h + 78 * U };
  const px0 = eye.x + 92 * U;
  const px1 = meter.x - 92 * U;
  plate = { x: px0, y: win.y + win.h + 24 * U, w: px1 - px0, h: 108 * U };
  grille = { x: ch.x + 66 * U, y: plate.y + plate.h + 30 * U, w: ch.w * 0.42, h: ch.y + ch.h - 150 * U - (plate.y + plate.h + 30 * U) };
  knobs = [
    { x: ch.x + 120 * U, y: ch.y + ch.h - 104 * U },
    { x: ch.x + ch.w - 140 * U, y: ch.y + ch.h - 104 * U },
  ];
  staticDots = [];
  for (let i = 0; i < 16; i++) staticDots.push({ x: win.x + padW + rnd() * (win.w - 2 * padW), y: win.y + 20 * U + rnd() * (win.h - 40 * U) });
  renderChassis();
}

function render(now) {
  const t = now / 1000;
  const tu = tune(t);
  const s = signalAt(tu.f, t);
  const staticAmt = 1 - s;
  const glowSpr = glowSprite();

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(chassisC, 0, 0, W, H);

  // Needle glow, static sparkle and the needle itself.
  const nx = xOf(tu.f);
  ctx.globalAlpha = 0.16 + 0.66 * s;
  ctx.drawImage(glowSpr, nx - 55 * U, win.y + 6 * U, 110 * U, win.h - 12 * U);
  ctx.globalAlpha = 1;
  for (let i = 0; i < staticDots.length; i++) {
    const d = staticDots[i];
    const a = staticAmt * 0.5 * (0.5 + 0.5 * Math.sin(t * 23 + i * 2.7));
    if (a > 0.03) {
      ctx.fillStyle = `rgba(120, 90, 40, ${a.toFixed(3)})`;
      ctx.fillRect(d.x, d.y, 2.2 * U, 2.2 * U);
    }
  }
  ctx.strokeStyle = '#d0492e';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.moveTo(nx, win.y + 12 * U);
  ctx.lineTo(nx, win.y + win.h - 12 * U);
  ctx.stroke();
  ctx.fillStyle = '#d0492e';
  ctx.beginPath();
  ctx.moveTo(nx - 5 * U, win.y + 12 * U);
  ctx.lineTo(nx + 5 * U, win.y + 12 * U);
  ctx.lineTo(nx, win.y + 24 * U);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#3a3324';
  ctx.font = `600 ${Math.round(16 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(`FM ${tu.f.toFixed(1)}`, win.x + win.w - 16 * U, win.y + 24 * U);
  ctx.font = `500 ${Math.round(9 * U)}px "Inter Var"`;
  ctx.fillStyle = '#8a8068';
  ctx.fillText('MHz', win.x + win.w - 16 * U, win.y + 38 * U);

  // Magic eye: green target with a wedge that closes as the signal locks.
  ctx.globalAlpha = 0.3 + 0.5 * s;
  ctx.drawImage(eyeGlowSprite(), eye.x - 44 * U, eye.y - 44 * U, 88 * U, 88 * U);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#8be38b';
  ctx.beginPath();
  ctx.arc(eye.x, eye.y, 22 * U, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5cbf68';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.arc(eye.x, eye.y, 15 * U, 0, TAU);
  ctx.stroke();
  const half = ((1 - s) * 78 + 7) * (Math.PI / 180);
  ctx.fillStyle = '#0d0f0b';
  ctx.beginPath();
  ctx.moveTo(eye.x, eye.y);
  ctx.arc(eye.x, eye.y, 24 * U, -Math.PI / 2 - half, -Math.PI / 2 + half);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a8068';
  ctx.font = `500 ${Math.round(9 * U)}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = `${(1.5 * U).toFixed(1)}px`;
  ctx.fillText('TUNING EYE', eye.x, eye.y + 66 * U);
  ctx.letterSpacing = '0px';

  // Station plate: name crossfades in as the signal locks, else a searching line.
  const nameA = clamp((s - 0.45) / 0.25, 0, 1);
  const near = STATIONS.reduce((best, st) => (Math.abs(st.f - tu.f) < Math.abs(best.f - tu.f) ? st : best), STATIONS[0]);
  if (nameA < 0.98) {
    ctx.globalAlpha = 1 - nameA;
    ctx.fillStyle = '#6b5b45';
    ctx.font = `500 ${Math.round(13 * U)}px "Inter Var"`;
    ctx.letterSpacing = `${(3 * U).toFixed(1)}px`;
    ctx.fillText(`SEARCHING${'.'.repeat(1 + Math.floor(t * 2.5) % 3)}`, plate.x + plate.w / 2, plate.y + plate.h / 2 + 5 * U);
    ctx.letterSpacing = '0px';
  }
  if (nameA > 0.02) {
    ctx.globalAlpha = nameA;
    ctx.fillStyle = '#efe6cf';
    ctx.font = `italic 600 ${Math.round(21 * U)}px "Lora Var"`;
    ctx.fillText(near.name, plate.x + plate.w / 2, plate.y + plate.h * 0.46);
    ctx.fillStyle = '#d98a3e';
    ctx.font = `600 ${Math.round(11 * U)}px "Inter Var"`;
    ctx.letterSpacing = `${(3.5 * U).toFixed(1)}px`;
    ctx.fillText(near.fmt, plate.x + plate.w / 2, plate.y + plate.h * 0.76);
    ctx.letterSpacing = '0px';
  }
  ctx.globalAlpha = 1;

  // Pilot lamp on the plate corner.
  const lampOn = s > 0.85;
  const lx = plate.x + plate.w - 18 * U;
  const ly = plate.y + 18 * U;
  if (lampOn) {
    ctx.globalAlpha = 0.5;
    ctx.drawImage(glowSpr, lx - 26 * U, ly - 26 * U, 52 * U, 52 * U);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = lampOn ? '#ffca7a' : '#3a2c1c';
  ctx.beginPath();
  ctx.arc(lx, ly, 6.5 * U, 0, TAU);
  ctx.fill();

  // VU needle.
  const level = clamp(s * (0.82 + 0.18 * Math.sin(t * 9)), 0, 1);
  const ma = lerp((-125 * Math.PI) / 180, (-55 * Math.PI) / 180, level);
  ctx.strokeStyle = '#1c1610';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(meter.x, meter.y + 66 * U);
  ctx.lineTo(meter.x + Math.cos(ma) * 80 * U, meter.y + 66 * U + Math.sin(ma) * 80 * U);
  ctx.stroke();
  ctx.fillStyle = '#3a3324';
  ctx.beginPath();
  ctx.arc(meter.x, meter.y + 66 * U, 5 * U, 0, TAU);
  ctx.fill();

  // Knobs with rotating ridge pointers.
  const tuneRot = ((tu.f - FMIN) / (FMAX - FMIN)) * TAU * 2.5;
  const volRot = t * 0.18;
  for (let i = 0; i < knobs.length; i++) {
    const k = knobs[i];
    const rot = i === 0 ? tuneRot : volRot;
    ctx.strokeStyle = 'rgba(224, 164, 88, 0.5)';
    ctx.lineWidth = 2.4 * U;
    ctx.lineCap = 'round';
    for (let r = 0; r < 12; r++) {
      const a = rot + (r / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(k.x + Math.cos(a) * 31 * U, k.y + Math.sin(a) * 31 * U);
      ctx.lineTo(k.x + Math.cos(a) * 38 * U, k.y + Math.sin(a) * 38 * U);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#e0a458';
    ctx.lineWidth = 3.4 * U;
    ctx.beginPath();
    ctx.moveTo(k.x, k.y);
    ctx.lineTo(k.x + Math.cos(rot - Math.PI / 2) * 22 * U, k.y + Math.sin(rot - Math.PI / 2) * 22 * U);
    ctx.stroke();
  }
}

async function init() {
  await Promise.all([
    document.fonts.load('600 16px "Inter Var"'),
    document.fonts.load('500 12px "Inter Var"'),
    document.fonts.load('italic 600 32px "Lora Var"'),
    document.fonts.load('300 40px "Mona Sans Var"'),
  ]);
  layout();
  render(performance.now());
  requestAnimationFrame(frame);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
init();
