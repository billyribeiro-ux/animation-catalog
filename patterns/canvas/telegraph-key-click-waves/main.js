/**
 * Telegraph key. The whole night-watch scene is a pure function of the clock: the message is
 * compiled once into timed Morse elements; the key's lever dips for every dot and dash and
 * rings with a spring return; ripple waves spread from the contact through the air for over
 * a second per tap; a lamp pulses on the same envelope; the paper tape scrolls left, printing
 * each mark as it passes the pen; and the decoded line builds up letter by letter below. The
 * transcript warm-starts, loops and seeks without keeping any state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'CQ CQ DE W1AW R MSG HOLD YOUR COURSE AR';
const DIT = 0.085;      // seconds the key is down for a dot
const DAH = 0.255;      // seconds the key is down for a dash
const INTRA = 0.085;    // gap between elements of one letter
const LETTERGAP = 0.21; // extra gap between letters
const WORDGAP = 0.62;   // total gap between words
const HOLD = 2.4;       // seconds the finished message holds before the loop restarts
const TAPE_V = 80;      // px/s the tape scrolls left
const RIPPLE_LIFE = 1.15; // seconds a contact ripple lives (one per tap, over 0.9 s)
const TAU = Math.PI * 2;
// ---------------------------------------------------------------------------------------------

const CHARS = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
  J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.',
};

// Compile the message into timed events and letter-completion times. Each letter also
// records its slot in the message string so the decoded line keeps its word spaces.
const EVENTS = [];
const LETTERS = [];
const SLOTS = [];
{
  let t = 0.15;
  let slot = 0;
  const words = MESSAGE.split(' ');
  for (let wi = 0; wi < words.length; wi++) {
    const word = words[wi];
    for (let ci = 0; ci < word.length; ci++) {
      const ch = word[ci];
      const pattern = CHARS[ch] || '';
      const li = LETTERS.length;
      LETTERS.push({ ch, li, tEnd: 0 });
      SLOTS[slot++] = li;
      let last = t;
      for (const sym of pattern) {
        const dur = sym === '.' ? DIT : DAH;
        EVENTS.push({ t0: t, t1: t + dur, sym, li });
        last = t + dur;
        t += dur + INTRA;
      }
      LETTERS[li].tEnd = last + LETTERGAP * 0.5;
      t += LETTERGAP;
    }
    if (wi < words.length - 1) SLOTS[slot++] = -1;
    t += WORDGAP - LETTERGAP;
  }
}
// The message ends with its last element plus the final letter gap; the loop holds after it.
const END = (EVENTS[EVENTS.length - 1].t1 + LETTERGAP) || 0.1;
const LOOP = END + HOLD;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let seed = 83;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let W = 1;
let H = 1;
let U = 1;
let keyX = 0;
let keyY = 0;
let contactX = 0;
let contactY = 0;
let tapeX0 = 0;
let tapeX1 = 0;
let tapeY = 0;
let tapeH = 10;
let penX = 0;
let decodeY = 0;
let deskY = 0;
let deskC = null;
let glowC = null;

function glowSprite() {
  if (glowC) return glowC;
  glowC = document.createElement('canvas');
  glowC.width = 128;
  glowC.height = 128;
  const g = glowC.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 196, 110, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 170, 80, 0.35)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return glowC;
}

function renderDesk() {
  deskC = document.createElement('canvas');
  deskC.width = Math.round(W * DPR);
  deskC.height = Math.round(H * DPR);
  const p = deskC.getContext('2d');
  p.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Night wall.
  p.fillStyle = '#101622';
  p.fillRect(0, 0, W, H);
  const wall = p.createRadialGradient(W * 0.45, H * 0.35, 60, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
  wall.addColorStop(0, 'rgba(56, 70, 100, 0.28)');
  wall.addColorStop(1, 'rgba(5, 8, 14, 0.72)');
  p.fillStyle = wall;
  p.fillRect(0, 0, W, H);

  // Desk board with grain.
  p.fillStyle = '#33241a';
  p.fillRect(0, deskY, W, H - deskY);
  p.fillStyle = 'rgba(255, 220, 170, 0.1)';
  p.fillRect(0, deskY, W, 3);
  for (let i = 0; i < 46; i++) {
    p.strokeStyle = `rgba(12, 8, 4, ${0.05 + rnd() * 0.08})`;
    p.lineWidth = 0.8 + rnd() * 1.8;
    const gy = deskY + rnd() * (H - deskY);
    p.beginPath();
    p.moveTo(-10, gy);
    p.bezierCurveTo(W * 0.3, gy + (rnd() - 0.5) * 8, W * 0.7, gy + (rnd() - 0.5) * 8, W + 10, gy + (rnd() - 0.5) * 5);
    p.stroke();
  }

  // Leather blotter under the key.
  p.fillStyle = '#241a12';
  p.beginPath();
  p.roundRect(keyX - 185 * U, keyY - 62 * U, 370 * U, 150 * U, 12 * U);
  p.fill();
  p.strokeStyle = 'rgba(224, 164, 88, 0.12)';
  p.lineWidth = 1.4;
  p.stroke();

  // Pencil.
  p.save();
  p.translate(W * 0.42, deskY + 86 * U);
  p.rotate(-0.08);
  p.fillStyle = '#c9962e';
  p.fillRect(-52 * U, -4 * U, 88 * U, 8 * U);
  p.fillStyle = '#d9cbb2';
  p.fillRect(36 * U, -4 * U, 16 * U, 8 * U);
  p.fillStyle = '#3a3324';
  p.beginPath();
  p.moveTo(52 * U, -4 * U);
  p.lineTo(64 * U, 0);
  p.lineTo(52 * U, 4 * U);
  p.closePath();
  p.fill();
  p.restore();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  keyX = W * 0.615;
  keyY = H * 0.63;
  contactX = keyX + 62 * U;
  contactY = keyY - 16 * U;
  tapeX0 = W * 0.368;
  tapeX1 = W * 0.955;
  tapeY = H * 0.115;
  tapeH = 62 * U;
  penX = tapeX1 - 80 * U;
  decodeY = H * 0.875;
  deskY = H * 0.545;
  renderDesk();
}

// Morse state as a pure function of t.
function keyState(t) {
  let cur = null;
  let last = null;
  for (const ev of EVENTS) {
    if (ev.t0 <= t && t < ev.t1) {
      cur = ev;
      break;
    }
    if (ev.t1 <= t) last = ev;
  }
  let angle = 0;
  if (cur) {
    angle = 0.12 * (1 - Math.pow(1 - clamp((t - cur.t0) / 0.03, 0, 1), 2));
  } else if (last) {
    const dt = t - last.t1;
    if (dt < 0.3) angle = 0.12 * Math.exp(-dt * 16) * Math.cos(dt * 38);
  }
  let lamp = 0.2;
  for (let i = EVENTS.length - 1; i >= 0; i--) {
    const ev = EVENTS[i];
    if (t - ev.t0 > 0.6) break;
    if (ev.t0 <= t) lamp = Math.max(lamp, 0.2 + 0.8 * Math.exp(-(t - ev.t0) * 7));
  }
  return { cur, last, angle, lamp };
}

function render(now) {
  const t = (now / 1000) % LOOP;
  const key = keyState(t);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(deskC, 0, 0, W, H);

  // Paper tape with perforated edges, scrolling marks and the pen.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(tapeX0 + 4, tapeY + tapeH + 5, tapeX1 - tapeX0, 6);
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(tapeX0, tapeY, tapeX1 - tapeX0, tapeH);
  ctx.fillStyle = 'rgba(90, 74, 44, 0.5)';
  const holeGap = 16 * U;
  const off = (t * TAPE_V * U) % holeGap;
  for (let x = tapeX0 - off + holeGap; x < tapeX1; x += holeGap) {
    ctx.beginPath();
    ctx.arc(x, tapeY + 7 * U, 2.2 * U, 0, TAU);
    ctx.arc(x, tapeY + tapeH - 7 * U, 2.2 * U, 0, TAU);
    ctx.fill();
  }
  for (const ev of EVENTS) {
    if (t < ev.t0) continue;
    const xm = penX - (t - ev.t0) * TAPE_V * U;
    if (xm < tapeX0 - 30) break;
    const fade = clamp((xm - tapeX0) / (90 * U), 0, 1);
    ctx.globalAlpha = fade * 0.9;
    ctx.fillStyle = '#23201a';
    if (ev.sym === '.') {
      ctx.beginPath();
      ctx.arc(xm, tapeY + tapeH * 0.45, 4.5 * U, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.roundRect(xm, tapeY + tapeH * 0.45 - 4 * U, 21 * U, 8 * U, 4 * U);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Pen arm that taps the tape.
  ctx.strokeStyle = '#585868';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(contactX, contactY);
  ctx.bezierCurveTo(contactX + 60 * U, contactY - 120 * U, penX + 60 * U, tapeY + tapeH + 60 * U, penX, tapeY + tapeH);
  ctx.stroke();
  ctx.fillStyle = '#c59a52';
  ctx.beginPath();
  ctx.moveTo(penX - 9 * U, tapeY + tapeH - 2);
  ctx.lineTo(penX + 9 * U, tapeY + tapeH - 2);
  ctx.lineTo(penX, tapeY + tapeH + 12 * U);
  ctx.closePath();
  ctx.fill();

  // Ripples through the air from the contact (over 0.9 s per tap).
  for (const ev of EVENTS) {
    const age = t - ev.t0;
    if (age < 0 || age > RIPPLE_LIFE) continue;
    const p = age / RIPPLE_LIFE;
    const r = (1 - Math.pow(1 - p, 2)) * 125 * U;
    const alpha = (1 - p) * 0.5;
    ctx.strokeStyle = `rgba(224, 164, 88, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(contactX, contactY, r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(224, 164, 88, ${(alpha * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(contactX, contactY, r * 0.55, 0, TAU);
    ctx.stroke();
  }

  // Telegraph key.
  const bx = keyX - 130 * U;
  const by = keyY + 30 * U;
  ctx.fillStyle = '#1c1209';
  ctx.beginPath();
  ctx.roundRect(bx, by, 260 * U, 26 * U, 6 * U);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 170, 0.12)';
  ctx.fillRect(bx + 4, by + 2, 252 * U, 2);
  // Pivot posts.
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(keyX - 16 * U, keyY - 44 * U, 8 * U, 70 * U);
  // Lever with the knob, rotated about the pivot.
  ctx.save();
  ctx.translate(keyX - 12 * U, keyY - 40 * U);
  ctx.rotate(key.angle);
  ctx.fillStyle = '#c59a52';
  ctx.fillRect(-150 * U, -4.5 * U, 235 * U, 9 * U);
  ctx.fillStyle = '#14100a';
  ctx.beginPath();
  ctx.ellipse(-140 * U, -14 * U, 26 * U, 17 * U, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 210, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-148 * U, -19 * U, 12 * U, 6 * U, -0.5, 0, TAU);
  ctx.fill();
  // Front contact under the lever tail.
  ctx.fillStyle = '#d9b96c';
  ctx.fillRect(70 * U, -1.5 * U, 10 * U, 9 * U);
  ctx.restore();
  // Contact post and gap.
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(contactX - 3 * U, keyY - 6 * U, 6 * U, 34 * U);
  ctx.fillStyle = '#d9b96c';
  ctx.beginPath();
  ctx.arc(contactX, keyY - 8 * U, 4.5 * U, 0, TAU);
  ctx.fill();
  // Spark while the key is down.
  if (key.cur && t - key.cur.t0 < 0.06) {
    ctx.strokeStyle = 'rgba(255, 232, 170, 0.95)';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 5; k++) {
      const a = rnd() * TAU;
      ctx.beginPath();
      ctx.moveTo(contactX, contactY + 4 * U);
      ctx.lineTo(contactX + Math.cos(a) * (6 + rnd() * 8) * U, contactY + 4 * U + Math.sin(a) * (4 + rnd() * 6) * U);
      ctx.stroke();
    }
  }
  // Brass nameplate on the key base.
  ctx.fillStyle = '#c59a52';
  ctx.beginPath();
  ctx.roundRect(keyX - 52 * U, by + 6 * U, 104 * U, 14 * U, 3 * U);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.font = `600 ${Math.round(7.5 * U)}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = `${(1.2 * U).toFixed(1)}px`;
  ctx.fillText('COAST STATION · N°7', keyX, by + 15.5 * U);
  ctx.letterSpacing = '0px';

  // Signal lamp pulsing with the key.
  const lampX = keyX + 235 * U;
  const lampY = keyY + 12 * U;
  ctx.globalAlpha = 0.25 + 0.75 * key.lamp;
  ctx.drawImage(glowSprite(), lampX - 46 * U, lampY - 52 * U, 92 * U, 92 * U);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#8a6a3a';
  ctx.beginPath();
  ctx.arc(lampX, lampY + 16 * U, 12 * U, 0, TAU);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 214, 150, ${0.25 + 0.75 * key.lamp})`;
  ctx.beginPath();
  ctx.arc(lampX, lampY - 4 * U, 11 * U, 0, TAU);
  ctx.fill();

  // Hint card: the letter being sent and its pattern.
  if (key.cur || (key.last && t - key.last.t1 < 0.5)) {
    const li = (key.cur || key.last).li;
    const letter = LETTERS[li];
    const pattern = CHARS[letter.ch] || '';
    const cw = 130 * U;
    const chh = 78 * U;
    const cx2 = keyX - 235 * U;
    const cy2 = H * 0.4;
    ctx.globalAlpha = clamp(1 - ((key.last && !key.cur ? t - key.last.t1 - 0.15 : 0) / 0.35), 0, 1);
    ctx.fillStyle = 'rgba(239, 230, 207, 0.96)';
    ctx.beginPath();
    ctx.roundRect(cx2, cy2, cw, chh, 8 * U);
    ctx.fill();
    ctx.fillStyle = '#23201a';
    ctx.font = `600 ${Math.round(30 * U)}px "Lora Var"`;
    ctx.textAlign = 'center';
    ctx.fillText(letter.ch, cx2 + cw * 0.24, cy2 + chh * 0.68);
    const symW = 13 * U;
    let sx = cx2 + cw * 0.45;
    const sy = cy2 + chh * 0.38;
    for (let si = 0; si < pattern.length; si++) {
      const isCur = key.cur && key.cur.li === li && pattern[si] === key.cur.sym && t - key.cur.t0 < (key.cur.sym === '.' ? DIT : DAH) + 0.05;
      ctx.fillStyle = isCur ? '#c96a2a' : '#6b5a3a';
      if (pattern[si] === '.') {
        ctx.beginPath();
        ctx.arc(sx, sy, 3 * U, 0, TAU);
        ctx.fill();
        sx += symW;
      } else {
        ctx.beginPath();
        ctx.roundRect(sx, sy - 3 * U, 10 * U, 6 * U, 3 * U);
        ctx.fill();
        sx += 10 * U + 5 * U;
      }
    }
    ctx.fillStyle = '#8a7c58';
    ctx.font = `500 ${Math.round(8 * U)}px "Inter Var"`;
    ctx.letterSpacing = `${(1.5 * U).toFixed(1)}px`;
    ctx.fillText('SENDING', cx2 + cw * 0.5, cy2 + chh - 10 * U);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  // Decoded line, one popped letter at a time, ghosts for what is still to come.
  const chW = 16.5 * U;
  const x0 = keyX - (MESSAGE.length * chW) / 2;
  ctx.font = `600 ${Math.round(19 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  for (let i = 0; i < SLOTS.length; i++) {
    const li = SLOTS[i];
    if (li === -1) continue;
    const L = LETTERS[li];
    const lx = x0 + i * chW + chW / 2;
    if (t >= L.tEnd) {
      const age = t - L.tEnd;
      ctx.globalAlpha = clamp(age * 8, 0, 1);
      ctx.fillStyle = '#dde4ee';
      ctx.fillText(L.ch, lx, decodeY + (1 - clamp(age * 6, 0, 1)) * 6 * U);
    } else {
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = '#dde4ee';
      ctx.fillText(L.ch, lx, decodeY);
    }
  }
  ctx.globalAlpha = 1;

  // Readout.
  ctx.fillStyle = '#7d8ba4';
  ctx.font = `500 ${Math.round(10.5 * U)}px "Inter Var"`;
  ctx.letterSpacing = `${(2 * U).toFixed(1)}px`;
  ctx.textAlign = 'right';
  ctx.fillText(`${MESSAGE.length} CHARS · ${(60 / ((DIT * 3 + INTRA + LETTERGAP) * 4)).toFixed(0)} WPM · LOOPED`, tapeX1, tapeY - 12 * U);
  ctx.letterSpacing = '0px';
}

async function init() {
  await Promise.all([
    document.fonts.load('600 30px "Lora Var"'),
    document.fonts.load('500 12px "Inter Var"'),
    document.fonts.load('600 14px ui-monospace, SFMono-Regular, Menlo, monospace'),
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
