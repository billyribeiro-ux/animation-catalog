import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const outChar = document.getElementById('out-char');
const outBits = document.getElementById('out-bits');
const outCol = document.getElementById('out-col');
const outLine = document.getElementById('out-line');
const outBar = document.getElementById('out-bar');
const outState = document.getElementById('out-state');

const WIRE_LINES = [
  { text: 'ZCZC 0421  MET-NORTH', red: true },
  { text: 'GALE WARNING COASTAL', red: false },
  { text: 'WINDS NW 45 GUSTS 60', red: false },
  { text: 'SEAS RISING 14 TO 18', red: false },
  { text: 'BARO 978 HPA FALLING', red: false },
  { text: 'VESSELS SEEK SHELTER', red: false },
  { text: 'ADVISORY VALID 1800Z', red: false },
  { text: 'NNNN   END OF WIRE  ', red: true },
];

const COLS = 20;
const START_TYPED = 4; // starts right mid-word ("ZCZC") on frame 0 with live strike!
const TOTAL_CHARS = WIRE_LINES.length * COLS; // 160 chars

// Compact authentic-style 5-bit Baudot codes (ITA2-inspired visual patterns)
const BAUDOT = {
  A: [1, 1, 0, 0, 0], B: [1, 0, 0, 1, 1], C: [0, 1, 1, 1, 0], D: [1, 0, 0, 1, 0],
  E: [1, 0, 0, 0, 0], F: [1, 0, 1, 1, 0], G: [0, 1, 0, 1, 1], H: [0, 0, 1, 0, 1],
  I: [0, 1, 1, 0, 0], J: [1, 1, 0, 1, 0], K: [1, 1, 1, 1, 0], L: [0, 1, 0, 0, 1],
  M: [0, 0, 1, 1, 1], N: [0, 0, 1, 1, 0], O: [0, 0, 0, 1, 1], P: [0, 1, 1, 0, 1],
  Q: [1, 1, 1, 0, 1], R: [0, 1, 0, 1, 0], S: [1, 0, 1, 0, 0], T: [0, 0, 0, 0, 1],
  U: [1, 1, 1, 0, 0], V: [0, 1, 1, 1, 1], W: [1, 1, 0, 0, 1], X: [1, 0, 1, 1, 1],
  Y: [1, 0, 1, 0, 1], Z: [1, 0, 0, 0, 1],
  '0': [0, 1, 1, 0, 1], '1': [1, 1, 1, 0, 1], '2': [1, 1, 0, 0, 1], '4': [0, 1, 0, 1, 0],
  '5': [0, 0, 0, 0, 1], '6': [1, 0, 1, 0, 1], '7': [1, 1, 1, 0, 0], '8': [0, 1, 1, 0, 0],
  '9': [0, 0, 0, 1, 1], '-': [1, 1, 0, 0, 0], ' ': [0, 0, 1, 0, 0],
};

const state = { progress: 0 };
let vw = 1280;
let vh = 720;
let dpr = 1;
let paperGrain = null;

function buildPaperGrain() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  let seed = 918273;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 28;
    img.data[i] = 240 + n;
    img.data[i + 1] = 232 + n;
    img.data[i + 2] = 212 + n;
    img.data[i + 3] = 26;
  }
  g.putImageData(img, 0, 0);
  paperGrain = c;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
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

function getCursorState(p) {
  // Explicitly choreographed so:
  // p=0.0 -> line 0, col 4 ("ZCZC"), mid-strike C (carriage left, low paper)
  // p=0.5 -> line 3, col 15 ("SEAS RISING 14 "), carriage far right, active strike
  // p=1.0 -> line 7, col 18 (complete 8-line dispatch rising tall!)
  let charPos;
  if (p <= 0.5) {
    charPos = START_TYPED + (p / 0.5) * (76 - START_TYPED);
  } else {
    charPos = 76 + ((p - 0.5) / 0.5) * (TOTAL_CHARS - 2 - 76);
  }
  charPos = clamp(charPos, START_TYPED, TOTAL_CHARS - 1);

  const whole = Math.floor(charPos);
  const lineIdx = Math.floor(whole / COLS);
  const colIdx = whole % COLS;
  const lineFrac = lineIdx + clamp((charPos - whole) * 0.25, 0, 0.25);

  const ch = WIRE_LINES[lineIdx].text[colIdx] || ' ';
  const prevCol = colIdx > 0 ? colIdx - 1 : colIdx;
  const prevCh = WIRE_LINES[lineIdx].text[prevCol] || ' ';
  const activeKey = ch === ' ' ? prevCh : ch;
  const bits = BAUDOT[activeKey] || [0, 0, 1, 0, 0];

  // Dramatic strike snap while typing; cleanly seated back in basket at finished wire end (p >= 0.98)
  const strikePulse = p < 0.02 ? 0.98 : p >= 0.98 ? 0 : 0.78 + Math.sin(charPos * 2.8) * 0.2;
  const barIndex = ((activeKey.charCodeAt(0) * 7 + colIdx) % 21);
  const recoilIndex = (barIndex + 3) % 21;

  return {
    charPos,
    whole,
    lineIdx,
    colIdx,
    lineFrac,
    activeKey,
    bits,
    strikePulse,
    barIndex,
    recoilIndex,
    isRedLine: WIRE_LINES[lineIdx].red,
  };
}

function drawBackdrop() {
  const g = ctx.createRadialGradient(vw * 0.65, vh * 0.26, 60, vw * 0.56, vh * 0.48, Math.max(vw, vh) * 0.8);
  g.addColorStop(0, '#2a2a28');
  g.addColorStop(0.5, '#1a1b1d');
  g.addColorStop(1, '#0e0f11');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle horizontal desk grain / ruling
  ctx.strokeStyle = 'rgba(241, 233, 213, 0.035)';
  ctx.lineWidth = 1;
  for (let y = 36; y < vh; y += 36) {
    ctx.beginPath();
    ctx.moveTo(vw * 0.32, y + 0.5);
    ctx.lineTo(vw, y + 0.5);
    ctx.stroke();
  }
}

function drawPaperRoll(cx, platenY, sheetW, s, cur, p) {
  const lineH = 26 * s;
  const marginX = 34 * s;
  const charW = (sheetW - marginX * 2) / COLS;

  // Height of printed sheet emerging above the platen dramatically grows with scroll!
  const visibleLinesCount = cur.lineIdx + 1;
  const emergentH = clamp(106 * s + visibleLinesCount * lineH * 1.18 + (p > 0.7 ? (p - 0.7) * 52 * s : 0), 108 * s, platenY - 36);
  const sheetX = cx - sheetW / 2;
  const sheetTop = platenY - emergentH;

  // Soft shadow cast behind rising paper sheet
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(sheetX + 10 * s, sheetTop + 12 * s, sheetW, emergentH + 14 * s);
  ctx.restore();

  // Cream continuous teletype paper sheet with serrated tear edge at top
  ctx.save();
  ctx.beginPath();
  const teeth = 36;
  const tw = sheetW / teeth;
  ctx.moveTo(sheetX, sheetTop + 5 * s);
  for (let i = 0; i < teeth; i++) {
    ctx.lineTo(sheetX + i * tw + tw * 0.5, sheetTop);
    ctx.lineTo(sheetX + (i + 1) * tw, sheetTop + 5 * s);
  }
  ctx.lineTo(sheetX + sheetW, platenY + 8 * s);
  ctx.lineTo(sheetX, platenY + 8 * s);
  ctx.closePath();

  const pGrad = ctx.createLinearGradient(0, sheetTop, 0, platenY + 8 * s);
  pGrad.addColorStop(0, '#dbd0b6');
  pGrad.addColorStop(0.14, '#f3ebd8');
  pGrad.addColorStop(0.75, '#efe5cf');
  pGrad.addColorStop(1, '#cfc3a7');
  ctx.fillStyle = pGrad;
  ctx.fill();
  ctx.clip();

  if (paperGrain) {
    const pat = ctx.createPattern(paperGrain, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(sheetX, sheetTop, sheetW, emergentH + 12 * s);
    }
  }

  // Faint horizontal newsroom ledger rules & red margin lines
  ctx.strokeStyle = 'rgba(130, 148, 158, 0.22)';
  ctx.lineWidth = 1;
  const printBaselineBase = platenY - 20 * s;
  for (let l = -2; l < 12; l++) {
    const ly = printBaselineBase - (cur.lineIdx - l) * lineH + 6 * s;
    if (ly > sheetTop && ly < platenY + 4 * s) {
      ctx.beginPath();
      ctx.moveTo(sheetX + 20 * s, ly);
      ctx.lineTo(sheetX + sheetW - 20 * s, ly);
      ctx.stroke();
    }
  }

  // Subtle vertical sprocket margin lines
  ctx.strokeStyle = 'rgba(209, 73, 51, 0.22)';
  ctx.beginPath();
  ctx.moveTo(sheetX + 24 * s, sheetTop);
  ctx.lineTo(sheetX + 24 * s, platenY + 8 * s);
  ctx.moveTo(sheetX + sheetW - 24 * s, sheetTop);
  ctx.lineTo(sheetX + sheetW - 24 * s, platenY + 8 * s);
  ctx.stroke();

  // Tractor-feed perforation holes along left and right edges
  ctx.fillStyle = '#252626';
  const holeGap = 20 * s;
  for (let hy = platenY - 10 * s; hy > sheetTop + 8 * s; hy -= holeGap) {
    ctx.beginPath();
    ctx.arc(sheetX + 11.5 * s, hy, 3.2 * s, 0, Math.PI * 2);
    ctx.arc(sheetX + sheetW - 11.5 * s, hy, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top curl shading line near tear edge
  const curl = ctx.createLinearGradient(0, sheetTop, 0, sheetTop + 34 * s);
  curl.addColorStop(0, 'rgba(65, 52, 34, 0.22)');
  curl.addColorStop(1, 'rgba(65, 52, 34, 0)');
  ctx.fillStyle = curl;
  ctx.fillRect(sheetX, sheetTop, sheetW, 34 * s);

  // Small embossed header on paper when line 0 is visible
  const hdrY = printBaselineBase - cur.lineIdx * lineH - 26 * s;
  if (hdrY > sheetTop + 8 * s) {
    ctx.fillStyle = 'rgba(72, 62, 48, 0.55)';
    ctx.font = `600 ${Math.round(8.5 * s)}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('PRESS WIRE · MODEL 15 TELEPRINTER', cx, hdrY);
  }

  // Printed characters across all lines up to current line & col
  ctx.font = `700 ${Math.round(15.5 * s)}px "Mona Sans Var", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  for (let l = 0; l <= cur.lineIdx; l++) {
    const lineObj = WIRE_LINES[l];
    const maxC = l < cur.lineIdx ? COLS : cur.colIdx + 1;
    const ly = printBaselineBase - (cur.lineIdx - l) * lineH;
    if (ly < sheetTop + 6 * s) continue;

    for (let c = 0; c < maxC; c++) {
      const ch = lineObj.text[c];
      if (!ch || ch === ' ') continue;
      const lx = sheetX + marginX + c * charW + charW / 2;
      // Subtle mechanical ink impression jitter
      const jy = ((l * 13 + c * 7) % 3 - 1) * 0.45 * s;
      const isLatest = l === cur.lineIdx && c === cur.colIdx;
      ctx.fillStyle = lineObj.red
        ? isLatest
          ? '#d63922'
          : '#a82c1d'
        : isLatest
          ? '#111013'
          : 'rgba(26, 25, 29, 0.88)';
      ctx.fillText(ch, lx, ly + jy);
    }
  }

  // Active column highlight box faintly behind ribbon print head
  const activeX = sheetX + marginX + cur.colIdx * charW;
  ctx.fillStyle = 'rgba(209, 73, 51, 0.16)';
  ctx.fillRect(activeX - 1, printBaselineBase - 16 * s, charW + 2, 20 * s);

  ctx.restore();

  // Delicate cream paper outer edge stroke
  ctx.strokeStyle = 'rgba(110, 96, 72, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sheetX, sheetTop + 4 * s, sheetW, emergentH + 4 * s);

  return {
    sheetX,
    sheetTop,
    charStartX: sheetX + marginX,
    charW,
    printY: platenY - 20 * s,
  };
}

function drawPlatenAndCarriage(cx, platenY, sheetW, s, cur, paperInfo) {
  const platW = sheetW + 84 * s;
  const platH = 38 * s;

  // Rear cast-iron frame uprights
  ctx.fillStyle = '#25292d';
  roundRect(cx - platW / 2 - 22 * s, platenY - 12 * s, 28 * s, 84 * s, 6 * s);
  ctx.fill();
  roundRect(cx + platW / 2 - 6 * s, platenY - 12 * s, 28 * s, 84 * s, 6 * s);
  ctx.fill();

  // Ribbed dark rubber platen cylinder
  const pGrad = ctx.createLinearGradient(0, platenY, 0, platenY + platH);
  pGrad.addColorStop(0, '#44484d');
  pGrad.addColorStop(0.28, '#232629');
  pGrad.addColorStop(0.7, '#121315');
  pGrad.addColorStop(1, '#32363a');
  ctx.fillStyle = pGrad;
  roundRect(cx - platW / 2, platenY, platW, platH, 10 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Knurled platen end knobs (left & right)
  for (const side of [-1, 1]) {
    const kx = cx + side * (platW / 2 + 28 * s);
    ctx.fillStyle = '#181a1c';
    roundRect(kx - 14 * s, platenY + 4 * s, 28 * s, platH - 8 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = '#737980';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Chrome center spindle cap
    ctx.fillStyle = '#c5cbd3';
    ctx.beginPath();
    ctx.arc(kx, platenY + platH / 2, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steel carriage guide rail across front below platen with column ticks
  const railY = platenY + platH + 22 * s;
  const railW = platW + 10 * s;
  const rGrad = ctx.createLinearGradient(0, railY - 5 * s, 0, railY + 7 * s);
  rGrad.addColorStop(0, '#dfe4ea');
  rGrad.addColorStop(0.5, '#7c848f');
  rGrad.addColorStop(1, '#31353a');
  ctx.fillStyle = rGrad;
  roundRect(cx - railW / 2, railY - 5 * s, railW, 11 * s, 3 * s);
  ctx.fill();

  // Engraved column scale ticks (0..20)
  ctx.strokeStyle = 'rgba(241, 233, 213, 0.35)';
  ctx.lineWidth = 1;
  for (let c = 0; c <= COLS; c += 2) {
    const tx = paperInfo.charStartX + c * paperInfo.charW;
    ctx.beginPath();
    ctx.moveTo(tx, railY + 8 * s);
    ctx.lineTo(tx, railY + (c % 5 === 0 ? 17 * s : 13 * s));
    ctx.stroke();
  }

  // Compute stepping carriage head position along the line
  const headX = paperInfo.charStartX + cur.colIdx * paperInfo.charW + paperInfo.charW / 2;
  const headY = platenY + 8 * s;

  // Dual-tone inked cloth ribbon stretching between left/right ribbon spools across the carriage
  const spoolOffset = sheetW / 2 + 12 * s;
  ctx.fillStyle = '#18181b';
  ctx.fillRect(cx - spoolOffset, headY - 4 * s, spoolOffset * 2, 7 * s);
  ctx.fillStyle = '#b93627';
  ctx.fillRect(cx - spoolOffset, headY + 3 * s, spoolOffset * 2, 4.5 * s);

  // Moving brass carriage sled riding the chrome guide rail
  ctx.save();
  ctx.fillStyle = '#b88b45';
  roundRect(headX - 28 * s, railY - 12 * s, 56 * s, 26 * s, 4 * s);
  ctx.fill();
  ctx.strokeStyle = '#f2d391';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();

  // Carriage pointer arrow aligned with active print column
  ctx.fillStyle = '#d14933';
  ctx.beginPath();
  ctx.moveTo(headX, railY + 18 * s);
  ctx.lineTo(headX - 5 * s, railY + 26 * s);
  ctx.lineTo(headX + 5 * s, railY + 26 * s);
  ctx.closePath();
  ctx.fill();

  // Vertical Brass V-Guide Type Fork centered at headX
  ctx.fillStyle = '#c8a15a';
  ctx.beginPath();
  ctx.moveTo(headX - 18 * s, headY - 12 * s);
  ctx.lineTo(headX - 7 * s, headY - 2 * s);
  ctx.lineTo(headX - 10 * s, headY + 14 * s);
  ctx.lineTo(headX - 16 * s, headY + 14 * s);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(headX + 18 * s, headY - 12 * s);
  ctx.lineTo(headX + 7 * s, headY - 2 * s);
  ctx.lineTo(headX + 10 * s, headY + 14 * s);
  ctx.lineTo(headX + 16 * s, headY + 14 * s);
  ctx.closePath();
  ctx.fill();

  // Inked Ribbon Lift Carrier cradling the strike point
  ctx.fillStyle = cur.isRedLine ? '#d14933' : '#26282b';
  roundRect(headX - 9 * s, headY - 12 * s, 18 * s, 18 * s, 2 * s);
  ctx.fill();
  ctx.restore();

  // Small horizontal dashed stepping indicator from margin to headX
  if (cur.colIdx > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(209, 73, 51, 0.55)';
    ctx.setLineDash([4 * s, 4 * s]);
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(paperInfo.charStartX, railY - 16 * s);
    ctx.lineTo(headX - 12 * s, railY - 16 * s);
    ctx.stroke();
    ctx.restore();
  }

  return { headX, strikeY: paperInfo.printY - 3 * s, railY };
}

function drawTypebarBasket(cx, strikeX, strikeY, railY, s, cur) {
  const basketCY = railY + 76 * s;
  const pivotRX = 186 * s;
  const pivotRY = 46 * s;
  const bars = 21;

  // Cast-iron curved basket tray beneath the platen
  ctx.save();
  ctx.fillStyle = '#1b1d20';
  ctx.beginPath();
  ctx.ellipse(cx, basketCY + 14 * s, pivotRX + 38 * s, pivotRY + 32 * s, 0, Math.PI * 0.02, Math.PI * 0.98);
  ctx.lineTo(cx - pivotRX - 24 * s, railY + 16 * s);
  ctx.lineTo(cx + pivotRX + 24 * s, railY + 16 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(241, 233, 213, 0.14)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();

  // Brushed inner brass pivot comb arc
  ctx.strokeStyle = 'rgba(200, 161, 90, 0.42)';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.ellipse(cx, basketCY, pivotRX, pivotRY, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();

  let activeTip = null;

  // Draw resting steel typebars radiating downward/outward from comb arc
  for (let i = 0; i < bars; i++) {
    const t = i / (bars - 1);
    const ang = Math.PI * (0.1 + t * 0.8);
    const px = cx + Math.cos(ang) * pivotRX;
    const py = basketCY + Math.sin(ang) * pivotRY;

    const restLen = 68 * s;
    const restX = cx + Math.cos(ang) * (pivotRX * 0.56);
    const restY = basketCY - 12 * s + Math.sin(ang) * (pivotRY * 0.34);

    if (i === cur.barIndex) {
      // Save active bar to draw sharply on top!
      activeTip = { px, py, restX, restY, ang, restLen };
      continue;
    }

    const isRecoil = i === cur.recoilIndex;
    const lift = isRecoil ? 0.32 : 0;
    const tipX = restX + (strikeX - restX) * lift;
    const tipY = restY + (strikeY - restY) * lift;

    ctx.strokeStyle = isRecoil ? '#c5cbd4' : '#6c737c';
    ctx.lineWidth = (isRecoil ? 4.4 : 3.2) * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Embossed cast slug head
    ctx.fillStyle = isRecoil ? '#e6ebf0' : '#4a5058';
    roundRect(tipX - 5 * s, tipY - 5 * s, 10 * s, 10 * s, 1.5 * s);
    ctx.fill();
  }

  // Draw the ACTIVE snapping typebar flying up to the platen strike point (only when mid-strike)!
  if (activeTip && cur.strikePulse > 0.05) {
    const lift = cur.strikePulse;
    const tipX = activeTip.restX + (strikeX - activeTip.restX) * lift;
    const tipY = activeTip.restY + (strikeY - activeTip.restY) * lift;

    // Crisp motion-blur sweep fan behind the snapping bar
    ctx.strokeStyle = 'rgba(209, 73, 51, 0.28)';
    ctx.lineWidth = 10 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(activeTip.px, activeTip.py);
    ctx.lineTo(
      activeTip.restX + (strikeX - activeTip.restX) * (lift * 0.8),
      activeTip.restY + (strikeY - activeTip.restY) * (lift * 0.8)
    );
    ctx.stroke();

    // Gleaming forged steel lever arm
    ctx.strokeStyle = '#f2ede4';
    ctx.lineWidth = 5.5 * s;
    ctx.beginPath();
    ctx.moveTo(activeTip.px, activeTip.py);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = '#d14933';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(activeTip.px, activeTip.py);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Striking slug tip
    ctx.fillStyle = '#fff5f0';
    roundRect(tipX - 7 * s, tipY - 7 * s, 14 * s, 14 * s, 2 * s);
    ctx.fill();
    ctx.strokeStyle = '#d14933';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    // Impact halo ring right on the ribbon print point
    const ringR = (10 + (1 - Math.abs(lift - 0.85)) * 18) * s;
    ctx.strokeStyle = 'rgba(209, 73, 51, 0.9)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.arc(strikeX, strikeY, ringR, 0, Math.PI * 2);
    ctx.stroke();
  } else if (activeTip) {
    // Settled resting bar neatly back inside the basket comb
    ctx.strokeStyle = '#8b929b';
    ctx.lineWidth = 3.4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(activeTip.px, activeTip.py);
    ctx.lineTo(activeTip.restX, activeTip.restY);
    ctx.stroke();
    ctx.fillStyle = '#606770';
    roundRect(activeTip.restX - 5 * s, activeTip.restY - 5 * s, 10 * s, 10 * s, 1.5 * s);
    ctx.fill();
  }

  ctx.restore();

  return basketCY + pivotRY + 34 * s;
}

function drawPunchedTape(cx, y, w, s, cur) {
  const tapeH = 26 * s;
  const x = cx - w / 2;

  ctx.save();
  // Translucent manila paper tape feeding right-to-left across selector slot
  ctx.fillStyle = '#d9caa7';
  roundRect(x, y, w, tapeH, 2 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 56, 36, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Advancing punch columns synced to character count
  const stepX = 14 * s;
  const count = Math.floor(w / stepX) - 1;
  const offset = (cur.whole * stepX) % stepX;
  for (let i = 0; i < count; i++) {
    const px = x + 12 * s + i * stepX - offset;
    const chIdx = Math.max(0, cur.whole - (count - 1 - i));
    const l = Math.floor(chIdx / COLS) % WIRE_LINES.length;
    const c = chIdx % COLS;
    const ch = WIRE_LINES[l].text[c] || ' ';
    const pattern = BAUDOT[ch] || [0, 0, 1, 0, 0];

    // Tiny sprocket hole
    ctx.fillStyle = '#25211c';
    ctx.beginPath();
    ctx.arc(px, y + tapeH * 0.54, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();

    // 5-bit punched code holes
    for (let b = 0; b < 5; b++) {
      if (pattern[b]) {
        const by = y + 4 * s + b * 4.4 * s + (b >= 2 ? 1.5 * s : 0);
        ctx.fillStyle = i === count - 1 ? '#d14933' : '#1b1a18';
        ctx.beginPath();
        ctx.arc(px, by, 1.8 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function updateHUD(cur, p) {
  outChar.textContent = `KEY · ${cur.activeKey}`;
  outCol.textContent = `${String(cur.colIdx + 1).padStart(2, '0')} / ${COLS}`;
  outLine.textContent = `${String(cur.lineIdx + 1).padStart(2, '0')} / 0${WIRE_LINES.length}`;
  outBar.style.width = `${(p * 100).toFixed(1)}%`;

  let status = 'STRIKE';
  if (p >= 0.96) status = 'END WIRE';
  else if (p > 0.04) status = 'STEPPING';
  outState.textContent = status;

  const dots = outBits.children;
  for (let i = 0; i < 5; i++) {
    dots[i].classList.toggle('on', cur.bits[i] === 1);
  }
}

function render() {
  const p = clamp(state.progress, 0, 1);
  const cur = getCursorState(p);

  drawBackdrop();

  const compact = vw < 760;
  const artLeft = compact ? 16 : Math.max(360, vw * 0.31);
  const artW = vw - artLeft - (compact ? 16 : 42);
  const cx = artLeft + artW * 0.5;
  const s = clamp(Math.min(artW / 690, vh / 640), 0.52, 1.08);

  const sheetW = 420 * s;
  const platenY = vh * (compact ? 0.52 : 0.55);

  const paperInfo = drawPaperRoll(cx, platenY, sheetW, s, cur, p);
  const carInfo = drawPlatenAndCarriage(cx, platenY, sheetW, s, cur, paperInfo);
  const tapeY = drawTypebarBasket(cx, carInfo.headX, carInfo.strikeY, carInfo.railY, s, cur);
  if (tapeY + 26 * s < vh) {
    drawPunchedTape(cx, Math.min(tapeY + 8 * s, vh - 42 * s), sheetW + 64 * s, s, cur);
  }

  updateHUD(cur, p);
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
  buildPaperGrain();
  await Promise.all([
    document.fonts.load('700 28px "Mona Sans Var"'),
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
