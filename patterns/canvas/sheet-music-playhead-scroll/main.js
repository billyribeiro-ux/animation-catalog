/**
 * Sheet music playhead scroll.
 *
 * A engraved two-staff score runs left under a steady playhead as the page scrolls.
 * Scroll progress is the beat position in the piece; every frame is a pure function of
 * that beat plus the clock. Notes light up in accent ink as they cross the line, the
 * stems around the playhead tick with the beat, and the score ends on a double barline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BEATS_PER_BAR = 3;
const BARS = 16;
const TOTAL_BEATS = BARS * BEATS_PER_BAR;
const BARS_AHEAD = 22; // beats visible to the right of the playhead
const ACCENT = '#b8451a';
const INK = '#2a303a';
const PAPER = '#f7f2e6';
// Chord voicing per bar for the left hand: [bass root, upper note 1, upper note 2].
const CHORDS = [
  [45, 57, 60], [45, 57, 60], [41, 53, 57], [41, 53, 57],
  [48, 55, 60], [48, 55, 60], [43, 55, 59], [43, 55, 59],
  [45, 57, 60], [45, 57, 60], [41, 53, 57], [41, 53, 57],
  [43, 55, 59], [43, 55, 59], [45, 57, 60], [45, 57, 60],
];
// Right-hand melody: [beat, midi, length in beats].
const MELODY = [
  [0, 76, 1], [1, 72, 1], [2, 69, 1],
  [3, 71, 1], [4, 72, 1], [5, 74, 1],
  [6, 77, 1.5], [7.5, 74, 0.5],
  [9, 72, 1], [10, 69, 1], [11, 65, 1],
  [12, 72, 1], [13, 76, 1], [14, 79, 1],
  [15, 76, 1.5], [16.5, 72, 0.5],
  [18, 74, 1], [19, 71, 1], [20, 67, 1],
  [21, 72, 2], [23, 71, 1],
  [24, 69, 1], [25, 72, 1], [26, 76, 1],
  [27, 77, 1], [28, 76, 1], [29, 72, 1],
  [30, 74, 1.5], [31.5, 77, 0.5],
  [33, 81, 2], [35, 79, 1],
  [36, 79, 1], [37, 74, 1], [38, 71, 1],
  [39, 72, 1], [40, 74, 1], [41, 76, 1],
  [42, 77, 1], [43, 76, 1], [44, 74, 1],
  [45, 72, 3],
];
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const barEl = document.querySelector('[data-bar]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { p: 0 };
let width = 1;
let height = 1;
let panel = { x: 0, y: 0, w: 0, h: 0 };
let playheadX = 0;
let pxB = 30;
let trebleTop = 0;
let bassTop = 0;
let g = 15;
let lastBar = -1;

// Diatonic staff step of a midi note (C4 = 28, E4 = 30 ... one step per letter).
const LETTER_IDX = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };
const stepOf = (midi) => LETTER_IDX[midi % 12] + 7 * (Math.floor(midi / 12) - 1);

// Bass staff geometry, derived from treble.
const TREBLE_TOP_STEP = 38; // F5, top line of the treble staff
const TREBLE_BOTTOM_STEP = 30; // E4, bottom line
const BASS_TOP_STEP = 26; // A3, top line of the bass staff
const BASS_BOTTOM_STEP = 18; // G2, bottom line

function layout() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const panelW = Math.min(1200, width * 0.9);
  const panelH = Math.min(430, height * 0.58);
  panel = { x: (width - panelW) / 2, y: height * 0.52 - panelH * 0.5, w: panelW, h: panelH };
  playheadX = panel.x + 96;
  pxB = (panelW - 170) / BARS_AHEAD;
  g = Math.max(11, Math.min(17, panelH / 26));
  trebleTop = panel.y + panelH * 0.22;
  bassTop = trebleTop + 4 * g + panelH * 0.24;
}

const trebleY = (step) => trebleTop + ((TREBLE_TOP_STEP - step) * g) / 2;
const bassY = (step) => bassTop + ((BASS_TOP_STEP - step) * g) / 2;
const staffX = (beat) => playheadX + (beat - state.p * TOTAL_BEATS) * pxB;

function drawStaff(topY) {
  ctx.strokeStyle = 'rgba(42, 48, 58, 0.75)';
  ctx.lineWidth = 1;
  for (let line = 0; line < 5; line++) {
    const y = topY + line * g;
    ctx.beginPath();
    ctx.moveTo(panel.x + 22, y);
    ctx.lineTo(panel.x + panel.w - 22, y);
    ctx.stroke();
  }
}

function drawLedgers(x, step, yOf, topStep, bottomStep, played) {
  ctx.strokeStyle = played ? ACCENT : 'rgba(42, 48, 58, 0.75)';
  ctx.lineWidth = 1.2;
  for (let ls = topStep + 2; ls <= step; ls += 2) {
    const y = yOf(ls);
    ctx.beginPath();
    ctx.moveTo(x - g * 0.8, y);
    ctx.lineTo(x + g * 0.8, y);
    ctx.stroke();
  }
  for (let ls = bottomStep - 2; ls >= step; ls -= 2) {
    const y = yOf(ls);
    ctx.beginPath();
    ctx.moveTo(x - g * 0.8, y);
    ctx.lineTo(x + g * 0.8, y);
    ctx.stroke();
  }
}

function drawNoteHead(x, y, played, near, pulse) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  ctx.beginPath();
  ctx.ellipse(0, 0, g * 0.62, g * 0.44, 0, 0, Math.PI * 2);
  if (played) {
    ctx.fillStyle = ACCENT;
    ctx.fill();
  } else {
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  if (near > 0) {
    ctx.globalAlpha = near * 0.35;
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.ellipse(0, 0, g * 0.92, g * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawStem(x, y, up, played, near) {
  ctx.strokeStyle = played ? ACCENT : INK;
  ctx.lineWidth = played ? (near > 0 ? 2 + near : 1.6) : 1.2;
  ctx.beginPath();
  const x0 = up ? x + g * 0.56 : x - g * 0.56;
  const y1 = up ? y - g * 3.3 : y + g * 3.3;
  ctx.moveTo(x0, y);
  ctx.lineTo(x0, y1);
  ctx.stroke();
  return [x0, y1];
}

function drawFlag(x, y, up) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + g * 0.9, y + (up ? g * 0.5 : -g * 0.5), x + g * 0.9, y + (up ? g : -g), x + g * 0.25, y + (up ? g * 1.5 : -g * 1.5));
  ctx.stroke();
}

function drawMelody(now) {
  const scoreBeat = state.p * TOTAL_BEATS;
  for (const [beat, midi, dur] of MELODY) {
    const x = staffX(beat);
    if (x < panel.x - 20 || x > panel.x + panel.w + 20) continue;
    const step = stepOf(midi);
    const y = trebleY(step);
    const played = beat < scoreBeat;
    const near = Math.max(0, 1 - Math.abs(beat - scoreBeat) / 1.1) * (0.5 + 0.5 * Math.sin(now * 0.006));
    drawLedgers(x, step, trebleY, TREBLE_TOP_STEP, TREBLE_BOTTOM_STEP, played);
    drawNoteHead(x, y, played, near, 0);
    const up = step < 34;
    const [sx, sy] = drawStem(x, y, up, played, near);
    if (dur <= 0.5) drawFlag(sx, sy, up);
  }
}

function drawAccompaniment(now) {
  const scoreBeat = state.p * TOTAL_BEATS;
  for (let bar = 0; bar < BARS; bar++) {
    const chord = CHORDS[bar];
    const groups = [
      { beat: bar * BEATS_PER_BAR, midis: [chord[0]] },
      { beat: bar * BEATS_PER_BAR + 1, midis: [chord[1], chord[2]] },
      { beat: bar * BEATS_PER_BAR + 2, midis: [chord[1], chord[2]] },
    ];
    for (const group of groups) {
      const x = staffX(group.beat);
      if (x < panel.x - 20 || x > panel.x + panel.w + 20) continue;
      const played = group.beat < scoreBeat;
      const near = Math.max(0, 1 - Math.abs(group.beat - scoreBeat) / 1.1) * (0.5 + 0.5 * Math.sin(now * 0.006));
      group.midis.forEach((midi, index) => {
        const step = stepOf(midi);
        const y = bassY(step);
        drawLedgers(x, step, bassY, BASS_TOP_STEP, BASS_BOTTOM_STEP, played);
        drawNoteHead(x, y, played, index === 0 ? near : 0, 0);
      });
      const topStep = stepOf(group.midis[group.midis.length - 1]);
      drawStem(x, bassY(topStep), true, played, near);
    }
  }
}

function drawClefsAndMarks() {
  // System barline connecting both staves, a 3/4 time signature, then bar numbers.
  const systemX = staffX(-2.1);
  if (systemX > panel.x - 40) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(systemX, trebleTop);
    ctx.lineTo(systemX, bassTop + 4 * g);
    ctx.stroke();
  }
  drawTrebleClef(staffX(-1.5));
  drawBassClef(staffX(-1.5));
  const sigX = staffX(-0.75);
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(g * 1.5)}px "Lora Var"`;
  ctx.textAlign = 'center';
  ctx.fillText('3', sigX, trebleTop + 2 * g);
  ctx.fillText('4', sigX, trebleTop + 4 * g);
  ctx.fillText('3', sigX, bassTop + 2 * g);
  ctx.fillText('4', sigX, bassTop + 4 * g);
  for (let bar = 0; bar < BARS; bar += 4) {
    const x = staffX(bar * BEATS_PER_BAR);
    if (x < panel.x || x > panel.x + panel.w) continue;
    ctx.fillStyle = 'rgba(42, 48, 58, 0.65)';
    ctx.font = `600 ${Math.round(g * 0.72)}px "Inter Var"`;
    ctx.fillText(String(bar + 1), x - g * 0.4, trebleTop - g * 0.9);
  }
}

function drawTrebleClef(x) {
  if (x < panel.x - 30 || x > panel.x + panel.w + 10) return;
  const s = g / 15;
  const gy = trebleY(33); // the G4 line the clef curls around
  ctx.save();
  ctx.translate(x, gy);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, 26);
  ctx.bezierCurveTo(-8, 19, -1, 15, 2.5, 9);
  ctx.bezierCurveTo(6.5, 3, 4, -3, 0.5, -5);
  ctx.bezierCurveTo(-4, -8, -7, -2, -3, 1.5);
  ctx.bezierCurveTo(1, 5, 4.5, -1, 4, -11);
  ctx.bezierCurveTo(3.5, -21, -2, -26, -1.5, -33);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-1.2, -35, 2.1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBassClef(x) {
  if (x < panel.x - 30 || x > panel.x + panel.w + 10) return;
  const s = g / 15;
  const fy = bassY(24); // the F3 line the dot sits on
  ctx.save();
  ctx.translate(x, fy);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -6);
  ctx.bezierCurveTo(-1, -8.5, 4.5, -5, 4.5, 0.5);
  ctx.bezierCurveTo(4.5, 5.5, 0, 8.5, -4, 7.5);
  ctx.bezierCurveTo(-6.5, 7, -6.5, 4, -4, 3.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(8, -4.5, 1.7, 0, Math.PI * 2);
  ctx.arc(8, 2.5, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBarlines() {
  ctx.strokeStyle = 'rgba(42, 48, 58, 0.8)';
  ctx.lineWidth = 1.2;
  for (let bar = 1; bar <= BARS; bar++) {
    const x = staffX(bar * BEATS_PER_BAR);
    if (x < panel.x || x > panel.x + panel.w + 10) continue;
    if (bar === BARS) {
      // Final double barline: thin, then thick.
      ctx.beginPath();
      ctx.moveTo(x - 6, trebleTop);
      ctx.lineTo(x - 6, bassTop + 4 * g);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(x, trebleTop, 4.5, 4 * g + (bassTop - trebleTop));
    } else {
      ctx.beginPath();
      ctx.moveTo(x, trebleTop);
      ctx.lineTo(x, bassTop + 4 * g);
      ctx.stroke();
    }
  }
}

function drawPlayhead(now) {
  const pulse = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(now * 0.006));
  const top = trebleTop - 26;
  const bottom = bassTop + 4 * g + 16;
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(playheadX, top);
  ctx.lineTo(playheadX, bottom);
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.moveTo(playheadX - 6, top - 12);
  ctx.lineTo(playheadX + 6, top - 12);
  ctx.lineTo(playheadX, top);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(playheadX, bottom + 6, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function draw(now) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#efe9da';
  ctx.fillRect(0, 0, width, height);

  // The score panel: soft paper card with a hairline edge.
  ctx.fillStyle = 'rgba(29, 36, 45, 0.08)';
  ctx.beginPath();
  ctx.roundRect(panel.x + 3, panel.y + 7, panel.w, panel.h, 10);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(29, 36, 45, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(panel.x + 2, panel.y + 2, panel.w - 4, panel.h - 4, 9);
  ctx.clip();

  drawStaff(trebleTop);
  drawStaff(bassTop);
  drawAccompaniment(now);
  drawMelody(now);
  drawClefsAndMarks();
  drawBarlines();
  drawPlayhead(now);

  ctx.restore();
}

function updateReadout() {
  const scoreBeat = state.p * TOTAL_BEATS;
  const bar = Math.max(1, Math.min(BARS, Math.floor(scoreBeat / BEATS_PER_BAR) + 1));
  if (bar !== lastBar) {
    lastBar = bar;
    barEl.textContent = String(bar).padStart(2, '0');
  }
  gsap.set(fillEl, { scaleX: state.p });
}

await document.fonts.load('600 20px "Lora Var"');
await document.fonts.load('600 11px "Inter Var"');

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    state.p = self.progress;
    updateReadout();
  },
});
updateReadout();

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
