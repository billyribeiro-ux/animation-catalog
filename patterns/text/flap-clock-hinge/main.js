/**
 * Flip clock hinge. Two large numeral cards (hours and minutes) hinge over a central steel
 * pin on a time-lapsed minute cadence, starting right before 09:00 so both the minute plate
 * and the hour plate visibly swing through the hinge with cast shadows and gravity settle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MINUTE_SEC = 0.88; // wall-clock seconds per simulated clock minute
const FLIP_FRAC = 0.84; // share of each minute spent folding across the center pin
const HOUR_LAG = 0.1; // fraction of the minute the hour card trails the minute rollover
const START_MIN = 8 * 60 + 58; // 08:58 — rolls immediately into 08:59 -> 09:00 -> 09:01
// ---------------------------------------------------------------------------------------------

const two = (n) => String(n).padStart(2, '0');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const periodEl = document.querySelector('[data-period]');
const meridiemEl = document.querySelector('[data-meridiem]');
const secEl = document.querySelector('[data-sec]');
const fillEl = document.querySelector('[data-fill]');

function bindCard(selector) {
  const el = document.querySelector(selector);
  return {
    topB: el.querySelector('.p-top b'),
    botB: el.querySelector('.p-bot b'),
    topShade: el.querySelector('.p-top .shade'),
    botShade: el.querySelector('.p-bot .shade'),
    lTop: el.querySelector('.l-top'),
    lBot: el.querySelector('.l-bot'),
    lTopB: el.querySelector('.l-top b'),
    lBotB: el.querySelector('.l-bot b'),
    lTopShade: el.querySelector('.l-top .shade'),
    lBotShade: el.querySelector('.l-bot .shade'),
  };
}

const hourCard = bindCard('[data-card="hour"]');
const minuteCard = bindCard('[data-card="minute"]');

function setCard(card, prev, next, p) {
  if (prev === next || p <= 0 || p >= 1) {
    const val = p >= 1 ? next : prev;
    card.topB.textContent = val;
    card.botB.textContent = val;
    card.lTop.style.visibility = 'hidden';
    card.lBot.style.visibility = 'hidden';
    card.topShade.style.opacity = '0';
    card.botShade.style.opacity = '0';
    return;
  }

  card.topB.textContent = next;
  card.botB.textContent = prev;
  card.lTopB.textContent = prev;
  card.lBotB.textContent = next;

  if (p < 0.5) {
    const u = p * 2;
    const ease = u * u;
    card.lTop.style.visibility = 'visible';
    card.lBot.style.visibility = 'hidden';
    card.lTop.style.transform = `rotateX(${(-90 * ease).toFixed(2)}deg)`;
    card.lTopShade.style.opacity = (0.62 * ease).toFixed(3);
    card.topShade.style.opacity = (0.52 * (1 - u)).toFixed(3);
    card.botShade.style.opacity = '0';
  } else {
    const u = (p - 0.5) * 2;
    const inv = 1 - u;
    const bounce = u > 0.86 ? Math.sin(((u - 0.86) / 0.14) * Math.PI) * 4.5 : 0;
    const deg = 90 * inv * inv + bounce;
    card.lTop.style.visibility = 'hidden';
    card.lBot.style.visibility = 'visible';
    card.lBot.style.transform = `rotateX(${deg.toFixed(2)}deg)`;
    card.lBotShade.style.opacity = (0.66 * inv).toFixed(3);
    card.topShade.style.opacity = '0';
    card.botShade.style.opacity = (0.54 * inv).toFixed(3);
  }
}

function render(now) {
  const t = reduced ? 0.55 : now;
  const exact = t / MINUTE_SEC;
  const step = Math.floor(exact);
  const local = exact - step;

  const totalPrev = (START_MIN + step) % (24 * 60);
  const totalNext = (totalPrev + 1) % (24 * 60);

  const prevM = two(totalPrev % 60);
  const nextM = two(totalNext % 60);
  const prevH24 = Math.floor(totalPrev / 60);
  const nextH24 = Math.floor(totalNext / 60);
  const prevH = two(prevH24 % 12 || 12);
  const nextH = two(nextH24 % 12 || 12);

  // Flip occurs across the second half of the cycle so each minute holds briefly, then hinges.
  const flipStart = 1 - FLIP_FRAC;
  const mProg = Math.max(0, Math.min(1, (local - flipStart) / FLIP_FRAC));
  const hProg = Math.max(0, Math.min(1, (local - flipStart - HOUR_LAG) / FLIP_FRAC));

  setCard(minuteCard, prevM, nextM, mProg);
  setCard(hourCard, prevH, nextH, prevH === nextH ? 0 : hProg);

  const isPM = (mProg > 0.5 ? nextH24 : prevH24) >= 12;
  meridiemEl.textContent = isPM ? 'PM' : 'AM';
  periodEl.textContent = `${isPM ? 'PM' : 'AM'} · ${prevH !== nextH ? 'HOUR CARRY' : 'MINUTE TICK'}`;

  const simSec = Math.floor(local * 60);
  secEl.textContent = `${two(simSec)}s`;
  fillEl.style.transform = `scaleX(${local.toFixed(4)})`;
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
