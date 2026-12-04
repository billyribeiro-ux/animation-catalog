/**
 * Variable pointer proximity: every character reads its own distance to the pointer and
 * swells the weight axis (260 to 900) and the optical-size axis (opsz 14 to 32) with a
 * gaussian falloff of that distance. Each character's current value chases its target with
 * an exponential lerp, so the bulge follows the pointer and keeps settling after it stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 190; // px; gaussian sigma of the influence field
const MIN_WEIGHT = 260; // weight far from the pointer
const MAX_WEIGHT = 900; // weight under the pointer
const MIN_OPSZ = 14; // optical size far from the pointer
const MAX_OPSZ = 32; // optical size under the pointer
const FOLLOW = 10; // per-second lerp rate; higher tracks the pointer tighter
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('.headline');
const nearReadout = document.querySelector('[data-near]');
const distReadout = document.querySelector('[data-dist]');

const pointer = { x: -9999, y: -9999 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

const split = (element) => {
  const words = element.textContent.trim().split(/\s+/);
  element.textContent = '';
  const chars = [];
  words.forEach((word, wordIndex) => {
    const wordSpan = document.createElement('span');
    wordSpan.className = 'w';
    for (const glyph of word) {
      const char = document.createElement('span');
      char.className = 'c';
      char.textContent = glyph;
      wordSpan.appendChild(char);
      chars.push({ el: char, f: 0 });
    }
    element.appendChild(wordSpan);
    if (wordIndex < words.length - 1) element.appendChild(document.createTextNode(' '));
  });
  return chars;
};

document.fonts.ready.then(() => {
  const chars = split(headline);
  const strongest = chars.reduce((best, item, index) => (index < chars.length / 2 ? best : item), chars[0]);
  let lastReport = '';

  let lastTime = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const chase = 1 - Math.exp(-dt * FOLLOW);

    chars.forEach((item) => {
      const box = item.el.getBoundingClientRect();
      const dx = pointer.x - (box.left + box.width / 2);
      const dy = pointer.y - (box.top + box.height / 2);
      const target = Math.exp(-(((dx * dx + dy * dy) / (REACH * REACH))));
      item.f += (target - item.f) * chase;
      const weight = MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * item.f;
      const opsz = MIN_OPSZ + (MAX_OPSZ - MIN_OPSZ) * item.f;
      item.el.style.fontVariationSettings = `'wght' ${weight.toFixed(1)}, 'opsz' ${opsz.toFixed(1)}`;
    });

    const report = `wght ${Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * strongest.f)} · opsz ${Math.round(MIN_OPSZ + (MAX_OPSZ - MIN_OPSZ) * strongest.f)}`;
    if (report !== lastReport) {
      nearReadout.textContent = report;
      distReadout.textContent = pointer.x < -100 ? 'pointer away' : 'pointer on headline';
      lastReport = report;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
