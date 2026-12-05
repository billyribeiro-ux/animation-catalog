/**
 * Piano roll falling notes.
 *
 * A looping take is compiled into a note list (midi, start, duration, hand) and every
 * frame is a pure function of the clock: coloured note bars fall onto an 88-key keyboard,
 * the key each note lands on depresses and glows while it sounds, and each landing sends
 * a ring across the felt. No per-frame state, so it loops and seeks cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BPM = 120;
const BEAT = 60 / BPM; // seconds per beat
const BARS = 8;
const LOOP = BARS * 4 * BEAT; // the take loops every 16 s
const FALL = 2.6; // seconds a note spends falling from the top to the keys
const LOW_MIDI = 21; // A0 — first key of an 88-key piano
const HIGH_MIDI = 108; // C8
const RH_COLOR = '#ffb45e';
const LH_COLOR = '#59e0cf';
// One chord per bar: left-hand bass pair, mid-staff stab, and the right-hand arp tones.
const PROGRESSION = [
  { root: 45, mid: [57, 60], tones: [69, 72, 76, 81] }, // Am
  { root: 41, mid: [53, 57], tones: [65, 69, 72, 77] }, // F
  { root: 48, mid: [55, 60], tones: [67, 72, 76, 79] }, // C
  { root: 43, mid: [55, 59], tones: [67, 71, 74, 79] }, // G
  { root: 50, mid: [57, 62], tones: [62, 65, 69, 74] }, // Dm
  { root: 45, mid: [57, 60], tones: [69, 72, 76, 81] }, // Am
  { root: 40, mid: [55, 59], tones: [64, 67, 71, 76] }, // Em
  { root: 45, mid: [57, 60], tones: [69, 72, 76, 81] }, // Am
];
const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 2, 3]; // right-hand eighth-note arpeggio shape
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const barEl = document.querySelector('[data-bar]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let keyTop = 0;
let whiteW = 12;
let blackW = 8;
let keyGeom = new Map(); // midi -> { x, w, black }
let lastBar = -1;

// --- Compile the take into a flat note list ----------------------------------------------------
const NOTES = [];
PROGRESSION.forEach((chord, bar) => {
  const barStart = bar * 4 * BEAT;
  // Left hand: bass fifth on the downbeat, mid stab on beat 3.
  NOTES.push({ midi: chord.root, t: barStart, d: 1.7, hand: 'lh' });
  NOTES.push({ midi: chord.root + 7, t: barStart, d: 1.7, hand: 'lh' });
  NOTES.push({ midi: chord.mid[0], t: barStart + 2 * BEAT, d: 0.85, hand: 'lh' });
  NOTES.push({ midi: chord.mid[1], t: barStart + 2 * BEAT, d: 0.85, hand: 'lh' });
  // Right hand: the arpeggio, one note per eighth.
  ARP_PATTERN.forEach((toneIndex, eighth) => {
    NOTES.push({ midi: chord.tones[toneIndex], t: barStart + eighth * BEAT * 0.5, d: 0.45, hand: 'rh' });
  });
});

const isBlack = (midi) => [1, 3, 6, 8, 10].includes(midi % 12);

function layout() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  keyTop = height - Math.max(120, Math.min(180, height * 0.22));
  const whites = [];
  for (let midi = LOW_MIDI; midi <= HIGH_MIDI; midi++) {
    if (!isBlack(midi)) whites.push(midi);
  }
  whiteW = width / whites.length;
  blackW = whiteW * 0.62;
  keyGeom = new Map();
  let whiteCount = 0;
  for (let midi = LOW_MIDI; midi <= HIGH_MIDI; midi++) {
    if (isBlack(midi)) {
      keyGeom.set(midi, { x: whiteCount * whiteW - blackW / 2, w: blackW, black: true });
    } else {
      keyGeom.set(midi, { x: whiteCount * whiteW, w: whiteW, black: false });
      whiteCount++;
    }
  }
}

function drawKeyboard(pressed) {
  // Felt strip above the keys.
  ctx.fillStyle = '#b8451a';
  ctx.fillRect(0, keyTop - 5, width, 5);
  // White keys.
  for (const [midi, key] of keyGeom) {
    if (key.black) continue;
    const down = pressed.has(midi);
    ctx.fillStyle = down ? '#ffce9e' : '#f2ede2';
    ctx.fillRect(key.x, keyTop, key.w - 1, height - keyTop);
    ctx.strokeStyle = 'rgba(12, 15, 20, 0.35)';
    ctx.strokeRect(key.x + 0.5, keyTop + 0.5, key.w - 2, height - keyTop - 1);
    if (down) {
      ctx.fillStyle = '#ff9a4d';
      ctx.fillRect(key.x + 1, keyTop, key.w - 3, 4);
    }
  }
  // Black keys.
  const blackH = (height - keyTop) * 0.62;
  for (const [midi, key] of keyGeom) {
    if (!key.black) continue;
    const down = pressed.has(midi);
    ctx.fillStyle = down ? '#a85c28' : '#161b22';
    ctx.beginPath();
    ctx.roundRect(key.x, keyTop, key.w, blackH, [2, 2, 4, 4]);
    ctx.fill();
    ctx.strokeStyle = '#2b323c';
    ctx.stroke();
    if (down) {
      ctx.fillStyle = '#ffb45e';
      ctx.fillRect(key.x + 2, keyTop + 2, key.w - 4, 3);
    }
  }
}

function drawGlow(pressed) {
  // A soft column of light rising from each sounding key.
  for (const midi of pressed) {
    const key = keyGeom.get(midi);
    if (!key) continue;
    const color = key.black ? 'rgba(255, 180, 94, 0.1)' : LH_NOTES.has(midi) ? 'rgba(89, 224, 207, 0.1)' : 'rgba(255, 180, 94, 0.1)';
    const grad = ctx.createLinearGradient(0, keyTop - 110, 0, keyTop);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, color);
    ctx.fillStyle = grad;
    ctx.fillRect(key.x - 2, keyTop - 110, key.w + 3, 110);
  }
}

// Which hand a sounding key belongs to, for the glow tint.
const LH_NOTES = new Set(NOTES.filter((note) => note.hand === 'lh').map((note) => note.midi));

function draw(t) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, width, height);

  const pxPerSec = (keyTop - 30) / FALL;
  const pressed = new Set();
  const ripples = [];

  // Falling note bars.
  for (const note of NOTES) {
    if (t >= note.t && t < note.t + note.d) pressed.add(note.midi);
    const age = t - note.t;
    if (age > note.d + 0.55 || (note.t - t) * pxPerSec > keyTop) continue;
    const key = keyGeom.get(note.midi);
    if (!key) continue;
    const color = note.hand === 'rh' ? RH_COLOR : LH_COLOR;

    // Landing ring, live for just over half a second after the strike.
    if (age >= 0 && age <= 0.55) ripples.push({ key, color, age });

    const bottom = t < note.t ? keyTop - (note.t - t) * pxPerSec : keyTop;
    const barHeight = Math.min(note.d * pxPerSec, bottom - 6);
    const top = bottom - barHeight;
    if (barHeight <= 4 || bottom < 0) continue;
    const x = key.x + 2;
    const w = key.w - 5;

    // Glow halo behind the bar.
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x - 3, top - 3, w + 6, barHeight + 6, 6);
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, top, w, barHeight, 3);
    ctx.fill();
    // Bright cap at the striking edge.
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, Math.min(bottom - 3, keyTop - 3), w, 2);
  }

  drawGlow(pressed);
  drawKeyboard(pressed);

  // Rings across the felt.
  for (const ripple of ripples) {
    const spread = 6 + ripple.age * 52;
    ctx.globalAlpha = (1 - ripple.age / 0.55) * 0.55;
    ctx.strokeStyle = ripple.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ripple.key.x + ripple.key.w / 2, keyTop + 2, spread, spread * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function updateReadout(t) {
  const bar = Math.max(1, Math.min(BARS, Math.floor(t / (4 * BEAT)) + 1));
  if (bar !== lastBar) {
    lastBar = bar;
    barEl.textContent = `${bar} / ${BARS}`;
  }
}

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

function frame(now) {
  const t = (now / 1000) % LOOP;
  draw(t);
  updateReadout(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
