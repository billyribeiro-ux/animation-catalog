/**
 * 3D extrude. A list of hard text-shadows is rebuilt every frame: layer i sits one pixel-step
 * further along the current extrusion angle and its colour steps from the near violet to the
 * deep far shade, so the stack reads as one solid block. A sine curve swings the angle, which
 * turns the slab without moving the face.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH = 26; // stacked hard shadow layers = depth of the block in px
const REST_ANGLE = 38; // degrees below horizontal the extrusion points at rest
const ANGLE_SWING = 40; // degrees it swings either side of the rest angle
const PERIOD = 2.6; // seconds for a full angle sweep out and back
const NEAR = [124, 92, 255]; // extrude colour nearest the face
const FAR = [24, 18, 58]; // extrude colour deepest in the block
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-word]');
const angleReadout = document.querySelector('[data-angle]');

function extrudeShadow(angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const parts = [];
  for (let i = 1; i <= DEPTH; i++) {
    const t = i / DEPTH;
    const r = Math.round(NEAR[0] + (FAR[0] - NEAR[0]) * t);
    const g = Math.round(NEAR[1] + (FAR[1] - NEAR[1]) * t);
    const b = Math.round(NEAR[2] + (FAR[2] - NEAR[2]) * t);
    parts.push(`${(dx * i).toFixed(2)}px ${(dy * i).toFixed(2)}px 0 rgb(${r},${g},${b})`);
  }
  // One soft layer grounds the block.
  parts.push(`0 ${(DEPTH + 14).toFixed(0)}px 34px rgba(4, 3, 10, 0.6)`);
  return parts.join(', ');
}

let start = null;
function frame(now) {
  if (start === null) start = now;
  const phase = (((now - start) / 1000) % PERIOD) / PERIOD;
  const angle = REST_ANGLE + ANGLE_SWING * Math.sin(phase * Math.PI * 2);
  word.style.textShadow = extrudeShadow(angle);
  angleReadout.textContent = `${Math.round(angle)}°`;
  requestAnimationFrame(frame);
}
word.style.textShadow = extrudeShadow(REST_ANGLE);
requestAnimationFrame(frame);
