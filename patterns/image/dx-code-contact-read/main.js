/**
 * DX contact read. A 35mm cartridge drops into a twelve-pin reader: the silver pads of its
 * DX plate bite one by one, the edge barcode is scanned, the meter needle calibrates, and
 * the plate's exposure re-keys to the speed detected in the code. Every frame is a pure
 * function of the clock, which starts when the page fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.0; // seconds per cartridge, drop to eject
const DROP_T = [0.3, 0.95]; // cartridge flight into the channel
const PINS_T = [1.05, 1.3]; // contacts close onto the plate
const BITS_T = [1.15, 1.9]; // twelve pads bite in catalogue order
const SCAN_T = [1.55, 2.3]; // barcode sweep along the edge
const METER_T = [2.3, 2.72]; // needle swings to the detected speed
const EXPOSE_T = [2.72, 3.05]; // plate exposure re-keys
const EJECT_T = [6.3, 6.85]; // cartridge lifts out, readouts fade
const FILMS = [
  { name: 'ULTRACHROME', speed: 400, n: 12, cas: '0528' },
  { name: 'VERITA', speed: 100, n: 6, cas: '1103' },
  { name: 'PANOTON', speed: 800, n: 15, cas: '2476' },
  { name: 'DELTA-CLASS', speed: 200, n: 9, cas: '4415' },
];
const SHUTTER = { 100: '1/125', 200: '1/250', 400: '1/500', 800: '1/1000' };
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const WIDE = '"Mona Sans Var", sans-serif';
const AMBER = '#ffb454';
const DIM = '#8f8368';

let W = 2;
let H = 2;
let U = 1;
let OX = 0;
let OY = 0;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.28, Math.min(W / 1280, H / 720));
  OX = (W - 1280 * U) / 2;
  OY = (H - 720 * U) / 2;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outBack = (t) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const rng = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

function roundedRectPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), Math.max(0, rr));
}

// The DX plate: two lighting pads, five ISO pads (weights 16-8-4-2-1 in 1/3-stop steps over
// a base of ISO 25), then margin pads. The readout derives its speed from the same bits.
const padBits = (n) => [
  1, 1, (n & 16) ? 1 : 0, (n & 8) ? 1 : 0, (n & 4) ? 1 : 0, (n & 2) ? 1 : 0,
  (n & 1) ? 1 : 0, 1, 0, 1, 0, 1,
];
const isoOf = (n) => Math.round(25 * Math.pow(2, n / 3));

const CH = { cx: 825, top: 56, bot: 690, left: 665, right: 985 };
const CAS = { w: 264, h: 360, parkY: 70, seatY: 300 };
const RX = 1046;
const PAD_ROWS = [205, 253];

function drawCassette(film, bits, yTop, bitCount, flash, scanP) {
  ctx.save();
  ctx.translate(CH.cx, yTop);
  // spindle neck and knob
  ctx.fillStyle = '#241f19';
  ctx.beginPath();
  ctx.moveTo(-34, 2);
  ctx.lineTo(-22, -32);
  ctx.lineTo(22, -32);
  ctx.lineTo(34, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -40, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#37312a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#14110d';
  ctx.fillRect(-8, -45, 16, 7);
  // body
  const body = ctx.createLinearGradient(0, 0, 0, CAS.h);
  body.addColorStop(0, '#2e2822');
  body.addColorStop(1, '#1a1613');
  roundedRectPath(-132, 0, CAS.w, CAS.h, 44);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.10)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // label band
  roundedRectPath(-116, 56, 232, 118, 10);
  ctx.fillStyle = '#211c15';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d8cbb2';
  ctx.font = `600 15px ${WIDE}`;
  ctx.fillText(film.name, 0, 100);
  ctx.fillStyle = DIM;
  ctx.font = `500 10px ${MONO}`;
  ctx.fillText('35 MM · 36 EXP', 0, 126);
  // DX plate
  roundedRectPath(-108, 196, 216, 96, 8);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    const row = i < 6 ? 0 : 1;
    const col = i % 6;
    const x = -100 + col * 34;
    const y = PAD_ROWS[row];
    if (bits[i]) {
      const silver = ctx.createLinearGradient(x, y, x, y + 30);
      silver.addColorStop(0, '#e2e6e9');
      silver.addColorStop(1, '#a2a9af');
      ctx.fillStyle = silver;
    } else {
      ctx.fillStyle = '#151310';
    }
    roundedRectPath(x, y, 30, 30, 5);
    ctx.fill();
    ctx.strokeStyle = bits[i] ? '#5a6066' : 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (bitCount > 0 && i === Math.min(11, bitCount - 1) && flash > 0.02) {
      ctx.strokeStyle = AMBER;
      ctx.globalAlpha = flash;
      ctx.lineWidth = 3;
      roundedRectPath(x - 2, y - 2, 34, 34, 6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // edge barcode
  roundedRectPath(-92, 306, 184, 34, 4);
  ctx.fillStyle = '#cfc8b6';
  ctx.fill();
  const bars = rng(film.n * 73 + 11);
  let bx = -86;
  ctx.fillStyle = '#171310';
  while (bx < 62) {
    const bw = 2 + bars() * 5;
    ctx.fillRect(bx, 310, bw, 26);
    bx += bw + 2 + bars() * 3;
  }
  if (scanP > 0 && scanP < 1) {
    const sx = -92 + scanP * 184;
    ctx.fillStyle = 'rgba(255, 180, 84, 0.22)';
    ctx.fillRect(sx - 8, 304, 16, 38);
    ctx.fillStyle = AMBER;
    ctx.fillRect(sx - 1.5, 302, 3, 42);
  } else if (scanP >= 1) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(82, 323, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(77, 323);
    ctx.lineTo(81, 327);
    ctx.lineTo(88, 318);
    ctx.stroke();
  }
  ctx.restore();
}

function speedAngle(v) {
  return Math.PI - Math.PI * (Math.log2(v / 25) / 7);
}

function drawMeter(cx, cy, locked, meterP, iso) {
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.10)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 78, Math.PI, 0);
  ctx.stroke();
  ctx.font = `500 9px ${MONO}`;
  ctx.textAlign = 'center';
  for (const v of [25, 50, 100, 200, 400, 800, 1600, 3200]) {
    const a = speedAngle(v);
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.35)';
    ctx.lineWidth = v === 100 || v === 400 || v === 1600 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + c * 66, cy + s * 66);
    ctx.lineTo(cx + c * 73, cy + s * 73);
    ctx.stroke();
    if (v === 25 || v === 400 || v === 3200) {
      ctx.fillStyle = DIM;
      ctx.fillText(String(v), cx + c * 58, cy + s * 58 + 3);
    }
  }
  const a = lerp(Math.PI * 0.96, speedAngle(iso), meterP);
  ctx.strokeStyle = locked ? AMBER : '#c7b990';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
  ctx.stroke();
  ctx.fillStyle = '#d8cbb2';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = `500 10px ${MONO}`;
  ctx.fillText('METER CAL', cx, cy + 24);
  ctx.beginPath();
  ctx.arc(cx - 44, cy + 22, 4.5, 0, Math.PI * 2);
  if (locked) {
    ctx.fillStyle = AMBER;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = locked ? AMBER : DIM;
  ctx.fillText('LOCK', cx - 44, cy + 44);
}

function render(t) {
  const loopT = t % LOOP;
  const film = FILMS[Math.max(0, Math.floor(t / LOOP)) % FILMS.length];
  const bits = padBits(film.n);
  const iso = isoOf(film.n);

  const dropP = inOutCubic(seg(loopT, DROP_T[0], DROP_T[1]));
  const ejectP = inOutCubic(seg(loopT, EJECT_T[0], EJECT_T[1]));
  const casY = loopT < EJECT_T[0] ? lerp(CAS.parkY, CAS.seatY, dropP) : lerp(CAS.seatY, CAS.parkY, ejectP);
  const pinsP = seg(loopT, PINS_T[0], PINS_T[1]) * (1 - seg(loopT, EJECT_T[0], EJECT_T[0] + 0.25));
  const biteFrac = seg(loopT, BITS_T[0], BITS_T[1]) * 12;
  const bitCount = Math.min(12, Math.floor(biteFrac + 1e-6));
  const flash = biteFrac < 12 ? 1 - (biteFrac - Math.floor(biteFrac)) : 0;
  const scanP = seg(loopT, SCAN_T[0], SCAN_T[1]);
  const meterP = outBack(seg(loopT, METER_T[0], METER_T[1]));
  const locked = loopT >= METER_T[1];
  const expoP = outCubic(seg(loopT, EXPOSE_T[0], EXPOSE_T[1]));
  const panelA = seg(loopT, 0, 0.25) * (1 - seg(loopT, 6.3, 6.7));
  const stops = Math.round(Math.log2(iso / 100));

  ctx.fillStyle = '#14110d';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(U, U);

  // warm pool of light behind the reader, kept clear of the copy column
  const glow = ctx.createRadialGradient(CH.cx, 400, 60, CH.cx, 400, 470);
  glow.addColorStop(0, 'rgba(48, 36, 20, 0.45)');
  glow.addColorStop(1, 'rgba(48, 36, 20, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(580, 20, 680, 700);

  // reader channel
  ctx.fillStyle = '#262019';
  ctx.fillRect(CH.left - 24, CH.top - 8, 24, CH.bot - CH.top + 22);
  ctx.fillRect(CH.right, CH.top - 8, 24, CH.bot - CH.top + 22);
  ctx.fillStyle = '#2c251d';
  roundedRectPath(CH.left - 26, CH.top - 18, CH.right - CH.left + 52, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#0f0c09';
  ctx.fillRect(CH.left, CH.top, CH.right - CH.left, CH.bot - CH.top);
  ctx.fillStyle = '#221c15';
  ctx.fillRect(CH.left, CH.bot - 10, CH.right - CH.left, 14);
  ctx.strokeStyle = 'rgba(255, 230, 200, 0.09)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CH.left + 2, CH.top);
  ctx.lineTo(CH.left + 2, CH.bot);
  ctx.moveTo(CH.right - 2, CH.top);
  ctx.lineTo(CH.right - 2, CH.bot);
  ctx.stroke();

  drawCassette(film, bits, casY, bitCount, flash, scanP);

  // contact pins
  const tipX = lerp(690, 750, pinsP);
  for (const py of [520, 568]) {
    for (let c = 0; c < 6; c++) {
      const grad = ctx.createLinearGradient(668, 0, tipX, 0);
      grad.addColorStop(0, '#8a6a2c');
      grad.addColorStop(1, '#d9a441');
      ctx.fillStyle = grad;
      roundedRectPath(668, py - 4, Math.max(6, tipX - 668), 8, 4);
      ctx.fill();
    }
    if (pinsP > 0.98) {
      ctx.fillStyle = 'rgba(255, 180, 84, 0.9)';
      for (let c = 0; c < 6; c++) {
        ctx.beginPath();
        ctx.arc(750 + c * 34, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // status line under the channel
  ctx.font = `500 12px ${MONO}`;
  ctx.textAlign = 'center';
  const status = loopT >= EJECT_T[0] ? 'EJECTING' : loopT < PINS_T[1] ? 'STANDBY · INSERT' : locked ? `LOCKED · ISO ${iso}` : `READING · ${String(bitCount).padStart(2, '0')}/12`;
  ctx.fillStyle = locked ? AMBER : DIM;
  ctx.fillText(status, CH.cx, 708);

  // readout column
  if (panelA > 0.01) {
    ctx.save();
    ctx.globalAlpha = panelA;
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = `500 11px ${MONO}`;
    ctx.fillText('DX PLATE', RX, 126);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c7b990';
    ctx.fillText(`${String(bitCount).padStart(2, '0')}/12`, RX + 204, 126);
    for (let i = 0; i < 12; i++) {
      const row = i < 6 ? 0 : 1;
      const col = i % 6;
      ctx.fillStyle = i < bitCount ? AMBER : 'rgba(255, 240, 220, 0.10)';
      roundedRectPath(RX + col * 28, 136 + row * 24, 24, 18, 4);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.fillText('DETECTED SPEED', RX, 208);
    ctx.font = `600 20px ${MONO}`;
    ctx.fillStyle = locked ? AMBER : 'rgba(236, 229, 216, 0.35)';
    ctx.fillText('ISO', RX, 252);
    ctx.font = `600 42px ${MONO}`;
    ctx.fillText(locked ? String(iso) : '···', RX + 62, 252);
    if (locked) {
      ctx.font = `500 11px ${MONO}`;
      ctx.fillStyle = '#c7b990';
      ctx.fillText(`${film.name} ${film.speed} · 36 EXP`, RX, 276);
    }
    ctx.font = `500 11px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText('CAS CODE', RX, 306);
    ctx.textAlign = 'right';
    ctx.fillStyle = scanP >= 1 ? AMBER : '#c7b990';
    ctx.fillText(scanP >= 1 ? `✓ ${film.cas}` : scanP > 0 ? `BAR ${Math.round(scanP * 16)}/16` : '····', RX + 204, 306);

    drawMeter(1152, 452, locked, meterP, iso);

    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = `500 11px ${MONO}`;
    ctx.fillText('PLATE EXPOSURE · SHUTTER', RX, 560);
    const frac = lerp(0.5, (stops + 3) / 6, expoP);
    ctx.fillStyle = 'rgba(255, 240, 220, 0.10)';
    ctx.fillRect(RX, 574, 164, 6);
    ctx.fillStyle = 'rgba(255, 240, 220, 0.30)';
    for (const f of [0, 0.5, 1]) ctx.fillRect(RX + f * 163, 572, 1, 10);
    const mx = RX + frac * 164;
    ctx.fillStyle = locked || expoP > 0 ? AMBER : '#c7b990';
    ctx.beginPath();
    ctx.moveTo(mx, 570);
    ctx.lineTo(mx + 6, 562);
    ctx.lineTo(mx - 6, 562);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = DIM;
    ctx.font = `500 10px ${MONO}`;
    ctx.fillText('−3', RX, 596);
    ctx.textAlign = 'right';
    ctx.fillText('+3', RX + 164, 596);
    ctx.textAlign = 'left';
    ctx.font = `500 12px ${MONO}`;
    ctx.fillStyle = expoP > 0.02 || locked ? AMBER : DIM;
    const evText = expoP > 0.02 || locked ? `Δ ${stops === 0 ? '±0' : (stops > 0 ? '+' : '−') + Math.abs(stops)} EV` : 'Δ — EV';
    ctx.fillText(evText, RX, 626);
    roundedRectPath(RX + 96, 606, 108, 28, 5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(RX + 96, 606, 108, 28);
    ctx.clip();
    ctx.font = `600 16px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ece5d8';
    if (expoP > 0 && expoP < 1) {
      ctx.fillText('1/125', RX + 150, 626 - 30 * expoP);
      ctx.fillText(SHUTTER[iso], RX + 150, 626 + 30 * (1 - expoP));
    } else {
      ctx.fillText(expoP >= 1 ? SHUTTER[iso] : '1/125', RX + 150, 626);
    }
    ctx.restore();
    ctx.restore();
  }

  ctx.restore();
}

layout();
window.addEventListener('resize', layout);

let t0 = null;
function frame(now) {
  render(t0 === null ? 0 : Math.max(0, (now - t0) / 1000));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Promise.race([
  Promise.all([
    document.fonts.load('600 20px "Mona Sans Var"'),
    document.fonts.load('500 12px "Inter Var"'),
    document.fonts.load('400 16px "Inter Var"'),
  ]).then(() => document.fonts.ready),
  new Promise((resolve) => setTimeout(resolve, 1600)),
]).then(() => {
  t0 = performance.now();
});
