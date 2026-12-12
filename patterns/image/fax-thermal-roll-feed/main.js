/**
 * Thermal telecopier. The sheet rises out of the slot one warm line at a time under a glowing
 * printhead, the status lamps walk from handshake through transmitting to confirmed, and the
 * finished page leans up out of the machine. Every frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 440; // scroll track height, in viewport heights
const MACHINE = { x: 0.315, y: 0.42, w: 0.63, h: 0.52 }; // machine box, fractions of the viewport
const SLOT_D = 0.14; // slot position, share of machine height from its top
const PAGE_W = 0.26; // page width, fraction of the viewport width
const PAGE_H = 0.395; // full page length, fraction of the viewport height
const LEAD = 0.13; // how far the top of the sheet leans aside, share of emerged length
const START_OUT = 0.1; // share of the page already out of the slot at progress 0
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let W = 2;
let H = 2;
let DPR = 1;
let progress = 0;
let chip = '';
let dirty = true;
let raf = 0;
let pageCanvas = null;
let pageWpx = 2;
let pageHpx = 2;
let photoReady = false;

const photo = new Image();
photo.onload = () => {
  photoReady = true;
  buildPage();
  requestDraw();
};
photo.src = '/assets/depth-color.jpg';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  return c;
}

function statusFor(p) {
  if (p < 0.22) return { lcd1: 'HANDSHAKE', lcd2: 'TRAINING · 9600 BPS', chip: 'Handshake · training the line' };
  if (p < 0.96) {
    return {
      lcd1: 'TRANSMITTING',
      lcd2: `LINE ${String(Math.max(1, Math.round(p * 221))).padStart(4, '0')} · G3`,
      chip: 'Receiving · the printhead is hot',
    };
  }
  return { lcd1: 'CONFIRMED', lcd2: '48 S · PAGE FILED', chip: 'Confirmed · page filed at 09:42' };
}

// The finished page, built once per resize: header, thermal photograph, footer.
function buildPage() {
  pageWpx = Math.max(2, Math.round(PAGE_W * W));
  pageHpx = Math.max(2, Math.round(PAGE_H * H));
  pageCanvas = makeCanvas(pageWpx, pageHpx);
  const c = pageCanvas.getContext('2d');
  const u = pageHpx / 285;
  c.fillStyle = '#f6f1e6';
  c.fillRect(0, 0, pageWpx, pageHpx);
  const es = c.createLinearGradient(pageWpx - 18 * u, 0, pageWpx, 0);
  es.addColorStop(0, 'rgba(0,0,0,0)');
  es.addColorStop(1, 'rgba(90,75,50,0.18)');
  c.fillStyle = es;
  c.fillRect(pageWpx - 18 * u, 0, 18 * u, pageHpx);

  c.fillStyle = '#3a332a';
  c.font = `700 ${Math.round(11 * u)}px ui-monospace, Menlo, monospace`;
  c.fillText('INCOMING TELECOPY', 14 * u, 20 * u);
  c.textAlign = 'right';
  c.fillText('09:42:17', pageWpx - 14 * u, 20 * u);
  c.textAlign = 'left';
  c.font = `400 ${Math.round(9 * u)}px ui-monospace, Menlo, monospace`;
  c.fillStyle = '#7a7160';
  c.fillText('G3 · 9600 BPS · PAGE 1 OF 1', 14 * u, 33 * u);
  c.fillStyle = 'rgba(60,50,35,0.5)';
  c.fillRect(14 * u, 40 * u, pageWpx - 28 * u, 1.5);

  const phX = 14 * u;
  const phY = 50 * u;
  const phW = pageWpx - 28 * u;
  const phH = pageHpx - 96 * u;
  if (photoReady) {
    c.save();
    c.beginPath();
    c.rect(phX, phY, phW, phH);
    c.clip();
    const s = Math.max(phW / photo.width, phH / photo.height);
    const sw = phW / s;
    const sh = phH / s;
    const sx = (photo.width - sw) / 2;
    const sy = (photo.height - sh) / 2;
    c.filter = 'grayscale(1) contrast(1.14) brightness(1.04)';
    c.drawImage(photo, sx, sy, sw, sh, phX, phY, phW, phH);
    c.filter = 'none';
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(122,84,52,0.10)';
    c.fillRect(phX, phY, phW, phH);
    c.fillStyle = 'rgba(40,30,20,0.06)';
    for (let y = phY; y < phY + phH; y += 3 * u) c.fillRect(phX, y, phW, 1.2);
    c.restore();
  } else {
    c.fillStyle = '#ddd6c6';
    c.fillRect(phX, phY, phW, phH);
    c.fillStyle = '#8a8172';
    c.font = `400 ${Math.round(10 * u)}px ui-monospace, Menlo, monospace`;
    c.fillText('DIALING…', phX + 10 * u, phY + phH / 2);
  }
  c.strokeStyle = 'rgba(60,50,35,0.45)';
  c.lineWidth = 1;
  c.strokeRect(phX + 0.5, phY + 0.5, phW - 1, phH - 1);

  c.fillStyle = '#3a332a';
  c.font = `700 ${Math.round(10 * u)}px ui-monospace, Menlo, monospace`;
  c.fillText('END OF MESSAGE', 14 * u, pageHpx - 14 * u);
  c.textAlign = 'right';
  c.fillStyle = '#7a7160';
  c.font = `400 ${Math.round(9 * u)}px ui-monospace, Menlo, monospace`;
  c.fillText('REC. 12 MAR 87', pageWpx - 14 * u, pageHpx - 14 * u);
  c.textAlign = 'left';
}

function led(x, y, r, on, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (on) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#57503f';
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawMachine(p, st) {
  const x = MACHINE.x * W;
  const y = MACHINE.y * H;
  const mw = MACHINE.w * W;
  const mh = MACHINE.h * H;
  const mcx = x + mw * 0.5;
  const slotY = y + mh * SLOT_D;
  // shadow on the desk
  ctx.save();
  ctx.translate(mcx, y + mh + 8);
  ctx.scale(1, 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, mw * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(60,42,22,0.42)';
  ctx.fill();
  ctx.restore();
  // body
  ctx.beginPath();
  ctx.roundRect(x, y, mw, mh, 14);
  ctx.fillStyle = '#d8d0c0';
  ctx.fill();
  const bs = ctx.createLinearGradient(x, 0, x + mw, 0);
  bs.addColorStop(0, 'rgba(255,255,255,0.30)');
  bs.addColorStop(0.18, 'rgba(255,255,255,0)');
  bs.addColorStop(0.82, 'rgba(0,0,0,0)');
  bs.addColorStop(1, 'rgba(60,50,35,0.22)');
  ctx.beginPath();
  ctx.roundRect(x, y, mw, mh, 14);
  ctx.fillStyle = bs;
  ctx.fill();
  // control panel
  ctx.beginPath();
  ctx.roundRect(x + mw * 0.025, y + mh * 0.05, mw * 0.95, mh * 0.17, 10);
  ctx.fillStyle = '#c7bfae';
  ctx.fill();
  // brand
  ctx.font = `600 ${Math.max(10, Math.round(mh * 0.03))}px ui-monospace, Menlo, monospace`;
  ctx.fillStyle = '#6f6553';
  ctx.textAlign = 'right';
  ctx.fillText('FAX-330 · TELECOPIER', x + mw * 0.955, y + mh * 0.115);
  ctx.textAlign = 'left';
  // slot
  const slotW = pageWpx + W * 0.045;
  ctx.beginPath();
  ctx.roundRect(mcx - slotW / 2, slotY - 7, slotW, 14, 7);
  ctx.fillStyle = '#16120d';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(mcx - slotW / 2 + 10, slotY + 3.5, slotW - 20, 1.5);
  // LCD
  const lw = mw * 0.44;
  const lh = mh * 0.155;
  const lx = x + mw * 0.055;
  const ly = y + mh * 0.3;
  ctx.beginPath();
  ctx.roundRect(lx, ly, lw, lh, 6);
  ctx.fillStyle = '#1e2b20';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `700 ${Math.max(10, Math.round(mh * 0.036))}px ui-monospace, Menlo, monospace`;
  ctx.fillStyle = '#a8e8a8';
  ctx.fillText(st.lcd1, lx + 14, ly + lh * 0.42);
  ctx.font = `400 ${Math.max(9, Math.round(mh * 0.03))}px ui-monospace, Menlo, monospace`;
  ctx.fillStyle = '#6fa878';
  ctx.fillText(st.lcd2, lx + 14, ly + lh * 0.8);
  // lamps
  const lr = Math.max(5, mh * 0.02);
  const lx2 = x + mw * 0.55;
  const lyA = ly + lh * 0.5;
  led(lx2, lyA, lr, p < 0.3, '#e8a13c');
  led(lx2 + lr * 3, lyA, lr, p >= 0.3, '#63d97e');
  // buttons
  const bw = mw * 0.075;
  const bh = mh * 0.055;
  const by = ly + lh + mh * 0.05;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(lx + i * (bw + mw * 0.018), by, bw, bh, 4);
    ctx.fillStyle = i === 0 ? '#b4541e' : '#b8af9d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // grille
  ctx.fillStyle = '#a89f8c';
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 9; k++) {
      ctx.beginPath();
      ctx.arc(x + mw * 0.72 + k * mw * 0.022, y + mh * 0.72 + r * mh * 0.03, mh * 0.006, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // feet
  ctx.fillStyle = '#4a4237';
  ctx.fillRect(x + mw * 0.06, y + mh - 3, mw * 0.1, 7);
  ctx.fillRect(x + mw * 0.84, y + mh - 3, mw * 0.1, 7);
}

function drawSheet(p, mcx, slotY) {
  const emerged = (START_OUT + (1 - START_OUT) * p) * pageHpx;
  if (emerged < 2) return;
  const printing = p > 0.005 && p < 0.96;
  const n = Math.max(10, Math.round(emerged / 6));
  const stripH = emerged / n + 1.2;
  for (let i = 0; i < n; i++) {
    const sMid = ((i + 0.5) / n) * emerged;
    const t = sMid / emerged;
    const xoff = LEAD * emerged * t * t;
    const ang = Math.atan(2 * LEAD * t);
    // the header prints first and travels up: a strip sMid above the slot shows page row
    // (emerged - sMid) from the top of the page
    const sy = Math.max(0, Math.min(pageHpx - stripH, emerged - sMid - stripH / 2));
    ctx.save();
    ctx.translate(mcx + xoff, slotY - sMid);
    ctx.rotate(ang);
    ctx.drawImage(pageCanvas, 0, sy, pageWpx, stripH, -pageWpx / 2, -stripH / 2, pageWpx, stripH);
    const shade = (printing ? 0.15 : 0.07) * (1 - t);
    ctx.fillStyle = `rgba(40,30,20,${shade})`;
    ctx.fillRect(-pageWpx / 2, -stripH / 2, pageWpx, stripH);
    ctx.restore();
  }
  // the hot printhead line at the slot
  if (printing) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,150,60,0.85)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(255,196,120,0.9)';
    ctx.fillRect(mcx - pageWpx / 2 + 4, slotY - 2.5, pageWpx - 8, 3);
    ctx.restore();
    const hg = ctx.createLinearGradient(0, slotY - 20, 0, slotY);
    hg.addColorStop(0, 'rgba(255,170,80,0)');
    hg.addColorStop(1, 'rgba(255,170,80,0.3)');
    ctx.fillStyle = hg;
    ctx.fillRect(mcx - pageWpx / 2, slotY - 20, pageWpx, 20);
  }
}

function draw(p) {
  const st = statusFor(p);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  let g = ctx.createLinearGradient(0, 0, W, H * 0.9);
  g.addColorStop(0, '#dadfe5');
  g.addColorStop(1, '#c0cad2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // window light
  ctx.save();
  ctx.translate(W * 0.16, 0);
  ctx.rotate(-0.55);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(-W * 0.05, -H, W * 0.1, H * 3);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(W * 0.1, -H, W * 0.05, H * 3);
  ctx.restore();
  // desk
  const dY = H * 0.92;
  g = ctx.createLinearGradient(0, dY, 0, H);
  g.addColorStop(0, '#b28e60');
  g.addColorStop(1, '#8a683f');
  ctx.fillStyle = g;
  ctx.fillRect(0, dY, W, H - dY);
  ctx.fillStyle = 'rgba(255,235,200,0.35)';
  ctx.fillRect(0, dY, W, 1.5);
  ctx.fillStyle = 'rgba(90,60,30,0.10)';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, dY + 10 + i * ((H - dY) / 5.5), W, 2);

  drawMachine(p, st);
  const mcx = (MACHINE.x + MACHINE.w * 0.5) * W;
  const slotY = MACHINE.y * H + MACHINE.h * H * SLOT_D;
  drawSheet(p, mcx, slotY);

  const vg = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.3, W / 2, H * 0.5, H * 0.95);
  vg.addColorStop(0, 'rgba(30,34,40,0)');
  vg.addColorStop(1, 'rgba(30,34,40,0.16)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function requestDraw() {
  dirty = true;
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame() {
  raf = 0;
  if (!dirty) return;
  dirty = false;
  draw(progress);
}

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildPage();
  requestDraw();
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = clamp01(self.progress);
    const st = statusFor(progress);
    if (st.chip !== chip) {
      chip = st.chip;
      stageEl.textContent = chip;
    }
    readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
    fillEl.style.transform = `scaleX(${progress})`;
    requestDraw();
  },
});

layout();
draw(progress);
window.addEventListener('resize', layout);
document.fonts.ready.then(requestDraw);
