/**
 * Text on a wavy path. Three SVG textPath lines ride paths rebuilt every frame from two
 * summed sine components with drifting phase and a slow breathing amplitude, so the type
 * undulates continuously. Pure requestAnimationFrame, no library.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 22; // samples along each wave; more means a smoother curve
const BREATH = 0.18; // how much the amplitude swells and settles over time
const WAVES = [
  // mid: resting centre line; amp/len: amplitude and wavelength of the two sine components
  { id: 'wave-b', mid: 208, amp1: 20, amp2: 7, len1: 640, len2: 220, speed: 0.85, speed2: 0.5, phase: 2.1 },
  { id: 'wave-a', mid: 372, amp1: 42, amp2: 12, len1: 940, len2: 310, speed: 0.6, speed2: -0.38, phase: 0 },
  { id: 'wave-c', mid: 556, amp1: 16, amp2: 6, len1: 520, len2: 190, speed: 0.7, speed2: -0.45, phase: 4.4 },
];
const WIDTH = 1280; // viewBox width the paths are built in
// ---------------------------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;
const waves = WAVES.map((wave) => ({ ...wave, el: document.getElementById(wave.id) }));

function waveD(wave, t) {
  const points = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const x = (i / SEGMENTS) * WIDTH;
    const swell = 1 + BREATH * Math.sin(t * 0.6 + wave.phase);
    const y = wave.mid
      + wave.amp1 * swell * Math.sin((x / wave.len1) * TWO_PI + t * wave.speed + wave.phase)
      + wave.amp2 * Math.sin((x / wave.len2) * TWO_PI - t * wave.speed2 + wave.phase * 1.7);
    points.push([x, y]);
  }
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i <= SEGMENTS; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mx = ((x0 + x1) / 2).toFixed(1);
    d += ` C ${mx} ${y0.toFixed(1)}, ${mx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

function frame(now) {
  const t = now / 1000;
  for (const wave of waves) wave.el.setAttribute('d', waveD(wave, t));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
