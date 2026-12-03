/**
 * Mechanical digit flaps rolling over a brass hinge pin.
 *
 * Every digit is a pure function of wall-clock time: a continuous counter steps forward at
 * STEP_SEC per unit, and whenever any place value changes (including multi-digit carries),
 * that drum's upper leaf folds from 0 to -90 degrees and its lower leaf unfolds from 90 to 0
 * degrees with gravity acceleration, a slight landing rebound, and dynamic directional shading.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_COUNT = 48198; // starting count right before a multi-digit carry (48,198 -> 48,200+)
const DIGITS = 6; // number of mechanical drums
const STEP_SEC = 0.68; // seconds between unit increments
const FLIP_FRAC = 0.78; // share of each step spent visibly mid-hinge
const CARRY_LAG = 0.07; // seconds each higher place lags behind the digit to its right
// ---------------------------------------------------------------------------------------------

const drumsEl = document.querySelector('[data-drums]');
const angleEl = document.querySelector('[data-angle]');
const carryEl = document.querySelector('[data-carry]');
const readoutEl = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const drums = [];
for (let i = 0; i < DIGITS; i++) {
  if (i === 3) {
    const sep = document.createElement('span');
    sep.className = 'sep';
    sep.textContent = ',';
    drumsEl.appendChild(sep);
  }
  const el = document.createElement('div');
  el.className = i === DIGITS - 1 ? 'digit accent' : 'digit';
  el.innerHTML =
    '<div class="half h-top"><b>0</b><div class="shade"></div></div>' +
    '<div class="half h-bot"><b>0</b><div class="shade"></div></div>' +
    '<div class="flap f-top"><b>0</b><div class="shade"></div></div>' +
    '<div class="flap f-bot"><b>0</b><div class="shade"></div></div>' +
    '<div class="pin"><span class="rivet"></span><span class="rivet"></span></div>';
  drumsEl.appendChild(el);
  drums.push({
    topB: el.querySelector('.h-top b'),
    botB: el.querySelector('.h-bot b'),
    topShade: el.querySelector('.h-top .shade'),
    botShade: el.querySelector('.h-bot .shade'),
    fTop: el.querySelector('.f-top'),
    fBot: el.querySelector('.f-bot'),
    fTopB: el.querySelector('.f-top b'),
    fBotB: el.querySelector('.f-bot b'),
    fTopShade: el.querySelector('.f-top .shade'),
    fBotShade: el.querySelector('.f-bot .shade'),
  });
}

const digitAt = (num, placeFromRight) => Math.floor(num / 10 ** placeFromRight) % 10;

// Gravity fold curve: upper flap accelerates down (0..0.5), lower flap decelerates with a tiny
// mechanical bounce against the stop (0.5..1).
function foldAngles(p) {
  if (p <= 0.5) {
    const u = p * 2;
    const ease = u * u * u;
    return { phase: 'top', deg: -90 * ease, shade: 0.58 * ease };
  }
  const u = (p - 0.5) * 2;
  const inv = 1 - u;
  const rebound = u > 0.82 ? Math.sin(((u - 0.82) / 0.18) * Math.PI) * 5.5 : 0;
  const deg = 90 * inv * inv * inv + rebound;
  return { phase: 'bot', deg, shade: 0.62 * inv * inv };
}

function setDrum(drum, prev, next, progress) {
  if (prev === next || progress <= 0 || progress >= 1) {
    const d = progress >= 1 ? next : prev;
    drum.topB.textContent = d;
    drum.botB.textContent = d;
    drum.fTop.style.visibility = 'hidden';
    drum.fBot.style.visibility = 'hidden';
    drum.topShade.style.opacity = '0';
    drum.botShade.style.opacity = '0';
    return 0;
  }

  drum.topB.textContent = next;
  drum.botB.textContent = prev;
  drum.fTopB.textContent = prev;
  drum.fBotB.textContent = next;

  const { phase, deg, shade } = foldAngles(progress);
  if (phase === 'top') {
    drum.fTop.style.visibility = 'visible';
    drum.fBot.style.visibility = 'hidden';
    drum.fTop.style.transform = `rotateX(${deg.toFixed(2)}deg)`;
    drum.fTopShade.style.opacity = shade.toFixed(3);
    drum.topShade.style.opacity = (0.45 * (1 - progress * 2)).toFixed(3);
    drum.botShade.style.opacity = '0';
    return Math.abs(deg);
  }
  drum.fTop.style.visibility = 'hidden';
  drum.fBot.style.visibility = 'visible';
  drum.fBot.style.transform = `rotateX(${deg.toFixed(2)}deg)`;
  drum.fBotShade.style.opacity = shade.toFixed(3);
  drum.topShade.style.opacity = '0';
  drum.botShade.style.opacity = (0.55 * (1 - (progress - 0.5) * 2)).toFixed(3);
  return 180 - deg;
}

function render(now) {
  const elapsed = reduced ? 0.35 : now;
  const exact = elapsed / STEP_SEC;
  const stepIndex = Math.floor(exact);
  const local = exact - stepIndex;
  const current = BASE_COUNT + stepIndex;
  const upcoming = current + 1;

  let peakAngle = 0;
  let moving = 0;

  for (let i = 0; i < DIGITS; i++) {
    const place = DIGITS - 1 - i;
    const prev = digitAt(current, place);
    const next = digitAt(upcoming, place);
    const lag = place * CARRY_LAG;
    const raw = (local - lag) / FLIP_FRAC;
    const p = Math.max(0, Math.min(1, raw));
    if (prev !== next) moving += 1;
    peakAngle = Math.max(peakAngle, setDrum(drums[i], prev, next, prev === next ? 0 : p));
  }

  const shown = local > FLIP_FRAC * 0.6 ? upcoming : current;
  readoutEl.textContent = shown.toLocaleString('en-US').padStart(7, '0');
  angleEl.textContent = `${String(Math.round(peakAngle)).padStart(3, '0')}°`;
  carryEl.textContent = moving > 1 ? `CARRY ×${moving}` : 'UNIT STEP';
}

if (reduced) {
  render(0);
} else {
  const frame = (ms) => {
    render(ms / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
