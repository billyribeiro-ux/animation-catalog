/**
 * Music-box cylinder and comb.
 *
 * A pinned music box drawn on canvas, a pure function of scroll progress: the brass
 * cylinder rotates as you scroll, each melody note owns a pin whose angle crosses the
 * comb's contact point at its moment in the tune, the struck tooth deflects, and the
 * released note is charted as a bar on a staff to the right — a melody that scrolls
 * into existence. No clock and no loop, so every frame settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the mechanism lags behind the scroll
const NOTES = [3, 5, 8, 5, 10, 8, 5, 3, 1, 3, 5, 8, 10, 12, 10, 8, 5, 8, 5, 3, 1, 3, 5, 1];
const FIRST_NOTE = 0.1; // progress where the first pin reaches the comb
const LAST_NOTE = 0.88; // progress where the last pin passes
const TURNS = 1.6; // cylinder revolutions across the full scroll
const TEETH = 17; // teeth in the comb
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const noteEl = document.querySelector('[data-note]');
const turnsEl = document.querySelector('[data-turns]');
const fill = document.querySelector('[data-fill]');

const count = NOTES.length;
const MAX_ROW = Math.max(...NOTES);
const pluckAt = (k) => FIRST_NOTE + (k / (count - 1)) * (LAST_NOTE - FIRST_NOTE);
const CONTACT = -Math.PI / 2; // top of the cylinder, where the comb waits

let width = 1;
let height = 1;
let lastProgress = 0;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw(lastProgress);
}

function draw(p) {
  lastProgress = p;
  const rotDeg = p * TURNS * 360;
  const rot = (rotDeg * Math.PI) / 180;
  const cx = width * 0.3;
  const cy = height * 0.74;
  const R = Math.min(height * 0.26, width * 0.17);

  ctx.clearRect(0, 0, width, height);

  // walnut room
  const room = ctx.createLinearGradient(0, 0, 0, height);
  room.addColorStop(0, '#2a1a10');
  room.addColorStop(1, '#170d07');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, width, height);
  const lamp = ctx.createRadialGradient(width * 0.35, height * 0.3, 0, width * 0.35, height * 0.3, height);
  lamp.addColorStop(0, 'rgba(224, 178, 99, 0.12)');
  lamp.addColorStop(1, 'rgba(224, 178, 99, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, width, height);

  // --- the comb: a bar with teeth hanging from it, tooth length varies with pitch -------------
  const combLeft = width * 0.06;
  const combRight = width * 0.52;
  const mountY = height * 0.17;
  const toothGap = (combRight - combLeft) / (TEETH - 1);
  const toothBase = 66;
  const deflection = Array.from({ length: TEETH }, () => 0);

  // Each note strikes the tooth that matches its pitch row.
  const toothOfNote = NOTES.map((row) => Math.round(((MAX_ROW - row) / MAX_ROW) * (TEETH - 2)) + 1);
  for (let k = 0; k < count; k++) {
    const dp = p - pluckAt(k);
    if (dp > 0 && dp < 0.02) deflection[toothOfNote[k]] += Math.exp(-(((dp - 0.006) / 0.005) ** 2)) * 6;
  }

  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(combLeft - 14, mountY - 16, combRight - combLeft + 28, 20);
  ctx.fillStyle = '#54402a';
  ctx.fillRect(combLeft - 14, mountY - 16, combRight - combLeft + 28, 4);
  for (let i = 0; i < TEETH; i++) {
    const x = combLeft + i * toothGap;
    const len = toothBase + 44 * (1 - i / (TEETH - 1));
    const d = deflection[i];
    const hot = d > 0.4;
    ctx.fillStyle = hot ? '#f4d9a0' : '#c9a86a';
    ctx.fillRect(x - 4, mountY + 2, 8, len + d);
    ctx.beginPath();
    ctx.arc(x, mountY + 2 + len + d, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = hot ? '#ffe9bd' : '#b8965c';
    ctx.fill();
  }

  // --- the cylinder: brass shell, helix hints, and one pin per melody note --------------------
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  const shell = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  shell.addColorStop(0, '#8a6a3e');
  shell.addColorStop(0.7, '#54402a');
  shell.addColorStop(1, '#332515');
  ctx.fillStyle = shell;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#c9a86a';
  ctx.stroke();

  // Helix grooves rotate with the cylinder.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(240, 230, 210, 0.16)';
  for (let g = 0; g < 3; g++) {
    const start = rot + (g * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(cx, cy, R * (0.45 + g * 0.14), start, start + 1.3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.12, 0, Math.PI * 2);
  ctx.fillStyle = '#c9a86a';
  ctx.fill();

  // Pins: note k plucks when its pin angle reaches the contact point.
  for (let k = 0; k < count; k++) {
    const pinAngle = CONTACT - pluckAt(k) * TURNS * Math.PI * 2 + rot;
    const radius = (k % 2 === 0 ? 0.82 : 0.94) * R;
    const x = cx + Math.cos(pinAngle) * radius;
    const y = cy + Math.sin(pinAngle) * radius;
    const plucked = p >= pluckAt(k);
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = plucked ? '#e0b263' : '#8a744e';
    ctx.fill();
    if (plucked) {
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(224, 178, 99, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // --- the chart: every plucked note is pinned to a staff on the right ------------------------
  const chartX = width * 0.6;
  const chartW = width * 0.34;
  const staffTop = height * 0.36;
  const rowH = Math.min(16, (height * 0.34) / MAX_ROW);
  ctx.strokeStyle = 'rgba(240, 230, 210, 0.14)';
  ctx.lineWidth = 1;
  for (let line = 0; line < 5; line++) {
    const y = staffTop + line * rowH * 2.6;
    ctx.beginPath();
    ctx.moveTo(chartX, y);
    ctx.lineTo(chartX + chartW, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240, 230, 210, 0.45)';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('THE TUNE SO FAR', chartX, staffTop - 14);

  const barW = chartW / count - 3;
  const bottomLine = staffTop + 4 * rowH * 2.6;
  const maxBarH = 4 * rowH * 2.6 - 6;
  let sung = 0;
  for (let k = 0; k < count; k++) {
    const pp = pluckAt(k);
    if (p < pp) break;
    sung = k + 1;
    const row = MAX_ROW - NOTES[k];
    const grow = Math.min(1, (p - pp) / 0.035);
    const h = Math.max(3, ((row + 1) / MAX_ROW) * maxBarH) * grow;
    const x = chartX + 4 + k * (barW + 3);
    const y = bottomLine - h;
    const last = k === sung - 1;
    ctx.fillStyle = last ? '#e0b263' : 'rgba(224, 178, 99, 0.62)';
    ctx.fillRect(x, y, barW, h);
    if (last) {
      ctx.fillStyle = '#f0e6d2';
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('♪', x + barW / 2 - 4, y - 8);
    }
  }
}

function updateHud(p) {
  let sung = 0;
  for (let k = 0; k < count; k++) if (p >= pluckAt(k)) sung = k + 1;
  noteEl.textContent = String(sung).padStart(2, '0');
  turnsEl.textContent = (p * TURNS).toFixed(1);
  gsap.set(fill, { scaleX: p });
}

new ResizeObserver(resize).observe(stage);
resize();

gsap.timeline({
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      draw(self.progress);
      updateHud(self.progress);
    },
  },
});

draw(0);
updateHud(0);
