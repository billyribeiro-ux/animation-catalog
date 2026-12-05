/**
 * Catenary marquee. The letters ride a catenary strung between two posts while a schedule
 * slows the line to a standstill and back to cruise: slack flows into the cable as it slows,
 * so the sag deepens, and the wire straightens again at speed. Every frame is computed from
 * the clock, so the loop can be started, stopped or seeked without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE = 'NORDWEG HEAVY HAUL · GDANSK — ROTTERDAM — ANTWERP · ';
const REPEATS = 3; // copies of the phrase; must cover span width plus one phrase
const CRUISE = 300; // px per second at full speed
const MAX_SAG = 76; // px of sag when the line stands still
const MIN_SAG = 8; // px of sag at cruise speed
const LOOP = 9; // seconds for one slow-down and return to speed
const WIRE_GAP = 5; // px between the wire and the top of the letters
// ---------------------------------------------------------------------------------------------

const span = document.querySelector('[data-span]');
const cable = document.querySelector('[data-cable]');
const wireSvg = document.querySelector('[data-wire]');
const wirePath = document.querySelector('[data-wire-path]');
const speedOut = document.querySelector('[data-speed]');
const sagOut = document.querySelector('[data-sag]');
const tensionOut = document.querySelector('[data-tension]');

const chars = [];
for (let r = 0; r < REPEATS; r++) {
  for (const ch of PHRASE) {
    const s = document.createElement('span');
    s.textContent = ch;
    cable.appendChild(s);
    chars.push(s);
  }
}

let positions = [];
let phraseWidth = 1;
let totalWidth = 1;

// Measure the glyph widths with the real font, then lay the repeats out on one long line.
function measure() {
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-99999px;top:0;';
  cable.appendChild(probe);
  const widths = [];
  for (const ch of PHRASE) {
    const s = document.createElement('span');
    s.style.cssText = 'position:static;white-space:pre;';
    s.textContent = ch;
    probe.appendChild(s);
    widths.push(s.getBoundingClientRect().width);
  }
  probe.remove();
  positions = [];
  let x = 0;
  for (let r = 0; r < REPEATS; r++) {
    for (const w of widths) {
      positions.push(x);
      x += w;
    }
  }
  phraseWidth = x / REPEATS;
  totalWidth = x;
}

// The schedule: hold, accelerate, cruise, brake, hold. Values are speed fractions.
const KEYS = [
  [0, 0],
  [0.1, 0],
  [0.35, 1],
  [0.55, 1],
  [0.8, 0],
  [1, 0],
];
function speedAt(p) {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [t0, v0] = KEYS[i];
    const [t1, v1] = KEYS[i + 1];
    if (p <= t1) {
      const u = (p - t0) / (t1 - t0);
      const s = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * s;
    }
  }
  return 0;
}

let offset = 0;
let sag = MAX_SAG;
let last = null;

function frame(now) {
  if (last === null) last = now;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const norm = speedAt((t % LOOP) / LOOP);

  offset = (offset + norm * CRUISE * dt) % phraseWidth;
  const targetSag = MIN_SAG + (MAX_SAG - MIN_SAG) * (1 - norm);
  sag += (targetSag - sag) * (1 - Math.exp(-dt * 4.5));

  const w = span.clientWidth;
  const h = span.clientHeight;
  const x1 = w * 0.1 + 9;
  const x2 = w * 0.9 - 9;
  const mid = (x1 + x2) / 2;
  const half = (x2 - x1) / 2;
  const a = (half * half) / (2 * sag); // catenary constant for this sag

  const yAt = (x) => sag + a - a * Math.cosh((x - mid) / a);
  const dyAt = (x) => -Math.sinh((x - mid) / a);

  let d = '';
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const x = x1 + ((x2 - x1) * i) / N;
    d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + yAt(x).toFixed(1) + ' ';
  }
  wirePath.setAttribute('d', d);

  for (let i = 0; i < chars.length; i++) {
    let x = ((positions[i] - offset) % totalWidth + totalWidth) % totalWidth;
    if (x < x1 - 70 || x > x2 + 70) {
      if (chars[i].style.opacity !== '0') chars[i].style.opacity = '0';
      continue;
    }
    const cx = Math.min(x2, Math.max(x1, x));
    const y = yAt(cx);
    const rot = (Math.atan(dyAt(cx)) * 180) / Math.PI;
    chars[i].style.opacity = '1';
    chars[i].style.transform =
      'translate(' + x.toFixed(1) + 'px,' + (y + WIRE_GAP).toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg)';
  }

  speedOut.textContent = Math.round(norm * 46) + ' km/h';
  sagOut.textContent = ((sag / 100) * 0.9).toFixed(2) + ' m';
  tensionOut.textContent = Math.round(100 - ((sag - MIN_SAG) / (MAX_SAG - MIN_SAG)) * 52) + '%';

  requestAnimationFrame(frame);
}

function sizeWire() {
  wireSvg.setAttribute('viewBox', '0 0 ' + Math.max(1, span.clientWidth) + ' ' + Math.max(1, span.clientHeight));
}

new ResizeObserver(sizeWire).observe(span);
sizeWire();

document.fonts.ready.then(() => {
  measure();
  requestAnimationFrame(frame);
});
