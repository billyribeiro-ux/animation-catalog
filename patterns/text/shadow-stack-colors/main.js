/**
 * Colour shadow stack. Each pass is one hard text-shadow at a fixed compass direction with a
 * zero blur; every pass breathes around its resting offset on the same sine period but a
 * phase a third of a turn after the last, so magenta, cyan and amber shift in sequence
 * behind the solid key plate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE = 13; // px each pass sits from the face at rest
const DRIFT = 8; // px each pass wanders either side of its rest offset
const PERIOD = 3.6; // seconds for one full drift cycle
const PHASE_STEP = (Math.PI * 2) / 3; // phase between successive passes
const PASSES = [
  { color: '#e94aa7', dir: 215 }, // fluorescent pink, down-left
  { color: '#28b8d8', dir: 335 }, // marine cyan, up-right
  { color: '#f2a33c', dir: 90 }, // amber, straight down
];
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-word]');

function stackShadow(time) {
  const parts = PASSES.map((pass, index) => {
    const distance = BASE + DRIFT * Math.sin(time + PHASE_STEP * index);
    const rad = (pass.dir * Math.PI) / 180;
    const x = (Math.cos(rad) * distance).toFixed(2);
    const y = (Math.sin(rad) * distance).toFixed(2);
    return `${x}px ${y}px 0 ${pass.color}`;
  });
  parts.push('0 1px 0 rgba(23, 29, 58, 0.25)');
  return parts.join(', ');
}

let start = null;
function frame(now) {
  if (start === null) start = now;
  word.style.textShadow = stackShadow(((now - start) / 1000) * ((Math.PI * 2) / PERIOD));
  requestAnimationFrame(frame);
}
word.style.textShadow = stackShadow(0);
requestAnimationFrame(frame);
