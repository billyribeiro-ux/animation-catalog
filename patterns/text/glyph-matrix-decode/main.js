/**
 * Glyph matrix decode: monospace telemetry callsigns and sensor rows decode left-to-right
 * from shifting box-drawing and hexadecimal glyphs into crisp readable labels.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLYPH_POOL = '░▒▓┌┐└┘├┤┬┴┼═║0123456789ABCDEF';
const CYCLE_SECONDS = 3.4; // seconds per telemetry packet decode cycle
const SCRAMBLE_FPS = 16; // glyph mutation rate for unlocked characters
const ROW_STAGGER = 0.085; // normalized cycle delay between successive telemetry rows
const DECODE_SPAN = 0.56; // fraction of cycle spent sweeping left-to-right
const PACKETS = [
  {
    tag: 'FRAME 01 · APOGEE HANDSHAKE',
    callsign: 'ORBITAL VECTOR LOCKED',
    rows: [
      ['AZIMUTH TRACK', '142.84° EAST'],
      ['THERMAL BUS', '294.2 KELVIN'],
      ['DOWNLINK SYNC', '48.20 MBPS'],
      ['ATTITUDE GYRO', '+0.004 RAD/S'],
      ['SPECTRAL GAIN', '0x7F4A NOMINAL'],
      ['FUEL MARGIN', '84.6% RESERVE'],
    ],
  },
  {
    tag: 'FRAME 02 · SOLAR ALIGNMENT',
    callsign: 'ARRAY TELEMETRY LIVE ',
    rows: [
      ['AZIMUTH TRACK', '198.12° WEST'],
      ['THERMAL BUS', '301.8 KELVIN'],
      ['DOWNLINK SYNC', '62.75 MBPS'],
      ['ATTITUDE GYRO', '-0.001 RAD/S'],
      ['SPECTRAL GAIN', '0x9C1E LOCKED'],
      ['FUEL MARGIN', '84.2% RESERVE'],
    ],
  },
  {
    tag: 'FRAME 03 · RELAY CALIBRATION',
    callsign: 'DEEP SPACE RELAY SYNC',
    rows: [
      ['AZIMUTH TRACK', '064.50° NORTH'],
      ['THERMAL BUS', '288.6 KELVIN'],
      ['DOWNLINK SYNC', '54.90 MBPS'],
      ['ATTITUDE GYRO', '+0.000 RAD/S'],
      ['SPECTRAL GAIN', '0x4B8D VERIFY'],
      ['FUEL MARGIN', '83.9% RESERVE'],
    ],
  },
];
// ---------------------------------------------------------------------------------------------

const matrixEl = document.querySelector('[data-matrix]');
const callsignEl = document.querySelector('[data-callsign]');
const phaseTagEl = document.querySelector('[data-phase-tag]');
const frameIdEl = document.querySelector('[data-frame-id]');
const lockPctEl = document.querySelector('[data-lock-pct]');
const barFillEl = document.querySelector('[data-bar-fill]');

const rowRefs = PACKETS[0].rows.map(([label]) => {
  const cell = document.createElement('div');
  cell.className = 'cell';
  const keyEl = document.createElement('span');
  keyEl.className = 'cell-key';
  keyEl.textContent = label;
  const valEl = document.createElement('span');
  valEl.className = 'cell-val';
  cell.append(keyEl, valEl);
  matrixEl.appendChild(cell);
  return { keyEl, valEl };
});

function pickGlyph(seed) {
  const h = Math.abs((Math.imul(seed, 2654435761) ^ (seed >> 13)) >>> 0);
  return GLYPH_POOL[h % GLYPH_POOL.length];
}

function decodeMarkup(target, progress, tick, rowSalt) {
  const len = target.length;
  const lockedCount = Math.floor(Math.max(0, Math.min(1, progress)) * len);
  const activeHead = Math.min(len, lockedCount + 3);

  let locked = '';
  let live = '';
  let tail = '';

  for (let i = 0; i < len; i++) {
    const ch = target[i];
    if (ch === ' ') {
      if (i < lockedCount) locked += ' ';
      else if (i < activeHead) live += ' ';
      else tail += ' ';
      continue;
    }
    if (i < lockedCount) {
      locked += ch;
    } else if (i < activeHead) {
      live += pickGlyph(tick * 31 + i * 17 + rowSalt * 101);
    } else {
      tail += pickGlyph(tick * 13 + i * 29 + rowSalt * 53);
    }
  }

  return `${locked}<span class="glyph-live">${live}</span><span class="glyph-tail">${tail}</span>`;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(nowMs) {
  // Start slightly into decode so frame 0 shows active left-to-right decoding immediately
  const elapsed = reduced ? 2.6 : (nowMs - startTime) / 1000 + 0.42;
  const packetIdx = Math.floor(elapsed / CYCLE_SECONDS) % PACKETS.length;
  const cyclePhase = (elapsed % CYCLE_SECONDS) / CYCLE_SECONDS;
  const tick = Math.floor(elapsed * SCRAMBLE_FPS);
  const packet = PACKETS[packetIdx];

  phaseTagEl.textContent = packet.tag;
  frameIdEl.textContent = `PACKET 0${packetIdx + 1} / 0${PACKETS.length} · 128-BIT HEX`;

  const headProg = Math.max(0, Math.min(1, cyclePhase / DECODE_SPAN));
  callsignEl.innerHTML = decodeMarkup(packet.callsign, headProg, tick, 1);

  let totalLock = headProg;
  for (let i = 0; i < rowRefs.length; i++) {
    const [keyText, valText] = packet.rows[i];
    const rowStart = (i + 1) * ROW_STAGGER * 0.45;
    const rowProg = Math.max(0, Math.min(1, (cyclePhase - rowStart) / (DECODE_SPAN * 0.85)));
    totalLock += rowProg;

    rowRefs[i].keyEl.textContent = keyText;
    rowRefs[i].valEl.innerHTML = decodeMarkup(valText, rowProg, tick, i + 7);
  }

  const avgLock = totalLock / (rowRefs.length + 1);
  lockPctEl.textContent = `${String(Math.round(avgLock * 100)).padStart(3, '0')}% LOCK`;
  barFillEl.style.transform = `scaleX(${avgLock.toFixed(3)})`;

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());
