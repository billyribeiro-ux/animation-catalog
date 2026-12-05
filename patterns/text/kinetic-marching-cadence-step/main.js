/**
 * Marching cadence step. Every letter of the two lines marks time on a snare-drum cadence:
 * within its own two-beat cycle a letter lifts, steps forward with a lean, plants with a
 * squash, and rests. The cycles are phase-offset so the step ripples left to right one beat
 * at a time, and a four-dot metronome pulses on the beat. A pure function of the clock.
 */
// --- Tunables ---------------------------------------------------------------------------------
const BPM = 136;         // cadence, beats per minute
const CYCLES = 2;        // beats in one letter's full step cycle
const WAVE = 0.62;       // beats each letter lags the one to its left
const LINE2_LAG = 1.1;   // extra beats the second line lags the first
const LIFT_EM = 0.16;    // lift height, in the line's own font-size units
const LEAN = 6.5;        // degrees of forward lean at mid-step
const NUDGE = 6;         // px of forward travel at mid-step
const SQUASH = 0.15;     // planting squash (scaleY reduction)
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-line]')];
const dots = [...document.querySelectorAll('[data-dots] i')];
const BEAT = 60 / BPM;
const CYCLE = CYCLES * BEAT;

const letters = lines.map((line, li) => {
  const text = line.textContent;
  const fs = () => parseFloat(getComputedStyle(line).fontSize);
  line.textContent = '';
  const spans = [];
  for (const ch of text) {
    if (/\s|,/.test(ch)) {
      line.appendChild(document.createTextNode(ch));
      continue;
    }
    const span = document.createElement('span');
    span.style.display = 'inline-block';
    span.style.transformOrigin = '50% 100%';
    span.style.willChange = 'transform';
    span.textContent = ch;
    line.appendChild(span);
    spans.push({ el: span, base: li * LINE2_LAG * BEAT, dir: li === 0 ? 1 : -1, fs });
  }
  return spans;
});
const flat = letters.flat();
flat.forEach((item, i) => {
  item.offset = i * WAVE * BEAT;
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

function render(t) {
  flat.forEach((item) => {
    const raw = (t - item.offset - item.base) / CYCLE;
    const p = raw - Math.floor(raw);
    const fs = item.fs();
    const lift = LIFT_EM * fs;
    let y = 0;
    let sx = 1;
    let sy = 1;
    const swing = p < 0.78 ? Math.sin(Math.PI * (p / 0.78)) : 0;
    if (p < 0.4) y = -lift * easeInOutSine(p / 0.4);
    else if (p < 0.78) y = -lift * (1 - easeInOutSine((p - 0.4) / 0.38));
    else if (p < 0.92) {
      const k = Math.sin(Math.PI * ((p - 0.78) / 0.14));
      sy = 1 - SQUASH * k;
      sx = 1 + SQUASH * 0.8 * k;
    }
    const rot = item.dir * LEAN * swing;
    const x = NUDGE * swing;
    item.el.style.transform =
      'translate(' + x.toFixed(2) + 'px, ' + y.toFixed(2) + 'px) rotate(' + rot.toFixed(2) + 'deg) scale(' + sx.toFixed(4) + ', ' + sy.toFixed(4) + ')';
  });

  const beatPhase = (t % BEAT) / BEAT;
  const active = Math.floor(t / BEAT) % 4;
  const pulse = Math.exp(-(t % BEAT) / 0.06);
  dots.forEach((dot, i) => {
    const on = i === active;
    dot.className = on ? 'on' : '';
    const scale = on ? 1 + 0.9 * pulse : 1;
    dot.style.transform = 'scale(' + scale.toFixed(3) + ')';
    dot.style.opacity = on ? String(0.7 + 0.3 * pulse) : String(0.45 + 0.55 * (1 - Math.abs(beatPhase - (i + 0.5) / 4) * 0.3));
  });
}

const frame = (now) => {
  render(now / 1000);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
