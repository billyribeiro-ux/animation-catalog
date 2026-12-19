/**
 * Rolodex spindle flip. Fourteen tabbed cards hang from a spindle in a CSS 3D drum. A roll
 * sends the drum riffling into a motion-blurred rush, decelerating card by card until a
 * short snap rocks the target card upright to face the reader; it then sways gently until
 * the next roll deals the following card. Every rendered frame is a pure function of the
 * wall clock (angle, blur, readout and veil), so any still agrees with the motion and the
 * sequence can loop or seek without state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const N = 14; // cards on the drum
const TURNS = 3; // full revolutions per roll
const START_DELAY = 0.4; // seconds of still drum before the first riffle
const RIFFLE_S = 1.4; // seconds of accelerating riffle
const DECEL_S = 2.1; // seconds of deceleration
const SNAP_S = 0.55; // seconds the final snap takes
const OS_PAST = 18; // degrees the drum overshoots before seating
const HOLD_S = 2.45; // seconds the faced card holds, swaying
const FADE_S = 0.2; // seconds of dip to dark at the end of a loop
const LOOP_LEN = SNAP_S + START_DELAY + RIFFLE_S + DECEL_S + HOLD_S + FADE_S;
const BLUR_SCALE = 0.013; // px of blur per degree/second of spin
const BLUR_MAX = 8; // px cap on the riffle blur
const SWAY_DEG = 3.4; // amplitude of the gentle sway while faced
// ---------------------------------------------------------------------------------------------

const ROSTER = [
  ['A', 'ADLER, VIV', 'Set design · Stage 2'],
  ['B', 'BOYLE, MARTA', 'Props master'],
  ['C', 'CHEN, KARA', 'Forecast · Channel 4'],
  ['D', 'DUPONT, RÉMI', 'Gaffer'],
  ['F', 'FIELDS, SALLY', 'Continuity'],
  ['G', 'GREY, LUCIA', 'Partner'],
  ['H', 'HALE, OTTO', 'Sound'],
  ['K', 'KLINE, ROSA', 'Wardrobe'],
  ['M', 'MARLOWE, PETE', 'Partner'],
  ['N', 'NOVAK, ILSE', 'Script supervisor'],
  ['R', 'RIVERS, JO', 'Camera'],
  ['S', 'SANTOS, MIGUEL', 'Key grip'],
  ['T', 'TANAKA, AI', 'Titles'],
  ['W', 'WHITCOMB, ED', 'Transport'],
];

const STEP_DEG = 360 / N;
const RIFFLE_AT = START_DELAY;
const DECEL_AT = RIFFLE_AT + RIFFLE_S;
const SNAP_AT = DECEL_AT + DECEL_S;
const HOLD_AT = SNAP_AT + SNAP_S;
const FADE_AT = HOLD_AT + HOLD_S;
const drum = document.querySelector('[data-drum]');
const knob = document.querySelector('[data-knob]');
const veil = document.querySelector('[data-veil]');
const phaseEl = document.querySelector('[data-phase]');
const facedEl = document.querySelector('[data-faced]');

const cards = [];
const arts = [];
ROSTER.forEach((person, i) => {
  const card = document.createElement('div');
  card.className = 'rcard';
  const id = 'C-' + String(i + 1).padStart(2, '0');
  card.innerHTML =
    `<div class="face front"><div class="art">` +
    `<span class="tab">${person[0]}</span>` +
    `<span class="cid">${id}</span>` +
    `<p class="nm">${person[1]}</p>` +
    `<p class="org">${person[2]}</p>` +
    `<p class="ad">44 Mercer St · Floor 3<br />New York 10013 · EX 4-8121</p>` +
    `<span class="stamp">FILED ’62</span>` +
    `</div></div>` +
    `<div class="face back"><div class="art"><p class="bk">GREY &amp; MARLOWE</p><p class="bk2">${id}</p></div></div>`;
  drum.appendChild(card);
  cards.push(card);
  card.querySelectorAll('.art').forEach((el) => arts.push(el));
});

// The roll's angle at wall-second s of a loop whose target card is ti.
function angleAt(t, ti) {
  const total = TURNS * 360 + ti * STEP_DEG;
  const final = -total;
  if (t < RIFFLE_AT) return 0;
  if (t < DECEL_AT) {
    const x = (t - RIFFLE_AT) / RIFFLE_S;
    return -0.55 * total * x * x;
  }
  if (t < SNAP_AT) {
    const x = (t - DECEL_AT) / DECEL_S;
    const p = 1 - Math.pow(1 - x, 4);
    return -0.55 * total - 0.45 * total * p;
  }
  if (t < HOLD_AT) {
    const x = (t - SNAP_AT) / SNAP_S;
    const p = 1 - Math.pow(1 - x, 3) + 0.09 * Math.sin(x * Math.PI * 2.2) * (1 - x);
    return final - OS_PAST * (1 - p);
  }
  return final;
}

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function render() {
  const s = t0 === null ? 0 : Math.max(0, (performance.now() - t0) / 1000);
  const loop = Math.max(0, Math.floor(s / LOOP_LEN));
  const t = s - loop * LOOP_LEN;
  const ti = ((loop % N) + N) % N;
  const a = angleAt(t, ti);
  const vel = Math.abs((angleAt(Math.max(0, t - 0.03), ti) - a) / 0.03);
  const env = Math.max(0, Math.min(1, (t - HOLD_AT) / 0.35));
  const dispA = a + Math.sin(s * 1.35) * SWAY_DEG * env;
  const fade = t < FADE_S ? 1 - t / FADE_S : t >= FADE_AT ? (t - FADE_AT) / FADE_S : 0;
  const blur = Math.min(BLUR_MAX, vel * BLUR_SCALE);

  for (let i = 0; i < cards.length; i++) {
    cards[i].style.transform = `rotateX(${(i * STEP_DEG + dispA).toFixed(3)}deg)`;
    const f = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
    arts[i * 2].style.filter = f;
    arts[i * 2 + 1].style.filter = f;
  }
  knob.style.transform = `translateZ(-80px) rotate(${((dispA * 0.9) % 360).toFixed(1)}deg)`;
  veil.style.opacity = Math.min(1, Math.max(0, fade)).toFixed(2);

  let phase;
  let faced;
  const id = 'C-' + String(ti + 1).padStart(2, '0');
  if (vel > 200) {
    phase = 'RIFFLING';
    faced = '—';
  } else if (vel > 12) {
    phase = 'SETTLING';
    faced = '—';
  } else {
    const raw = dispA + ti * STEP_DEG;
    const off = Math.abs(raw - 360 * Math.round(raw / 360));
    if (off < 7) {
      phase = 'FACED';
      faced = `${id} · ${ROSTER[ti][1]}`;
    } else {
      phase = 'SEATING';
      faced = id;
    }
  }
  const line = `${phase} ${faced}`;
  if (line !== lastReadout) {
    phaseEl.textContent = phase;
    facedEl.textContent = faced;
    lastReadout = line;
  }
}

let lastReadout = '';
render();
gsap.ticker.add(render);
