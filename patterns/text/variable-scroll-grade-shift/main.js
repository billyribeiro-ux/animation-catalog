/**
 * Variable scroll grade shift: each headline's Mona Sans weight is a function of how close
 * its centre sits to the viewport centre — hairline at the edges, black when centred. A rAF
 * loop reads each heading's rect, writes 'wght' only when the rounded value changes, and
 * keeps a mono readout beside the kicker in step. Plain scroll maths, no library.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WEIGHT = 210; // weight of a heading far from the viewport centre
const MAX_WEIGHT = 900; // weight of a heading centred in the viewport
const FALLOFF = 0.55; // share of the viewport height over which influence decays to zero
const CURVE = 1.6; // exponent shaping the ramp between the two weights
// ---------------------------------------------------------------------------------------------

const headings = [...document.querySelectorAll('[data-grade]')].map((el) => ({
  el,
  readout: el.closest('section')?.querySelector('[data-grade-readout]') ?? null,
  last: -1,
}));

let lastTime = performance.now();
const frame = (now) => {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const halfViewport = window.innerHeight / 2;

  headings.forEach((heading) => {
    const box = heading.el.getBoundingClientRect();
    const distance = Math.abs(box.top + box.height / 2 - halfViewport) / (window.innerHeight * FALLOFF);
    const share = Math.max(0, 1 - distance);
    const weight = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * (share ** CURVE));
    if (weight !== heading.last) {
      heading.el.style.fontVariationSettings = `'wght' ${weight}`;
      if (heading.readout) heading.readout.textContent = `wght ${weight}`;
      heading.last = weight;
    }
  });
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
