/**
 * Thaumatrope. The disc carries one plate per face and flips about the string axis. A
 * click twirls it: angular speed ramps up, and once the flips outrun the eye the disc
 * crossfades into a merged composite — the persistence-of-vision view — with motion blur
 * on the faces. The spin holds, decays, and the disc settles back onto its front plate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RAMP = 0.95; // seconds to reach full twirl
const HOLD = 1.25; // seconds spun at full speed, merged
const DECAY = 1.45; // seconds to wind back down
const MAX_SPEED = 60; // rad/s at full twirl (about 9.5 turns a second)
const MERGE_AT = 24; // rad/s where the eye loses the flips and the merge fades in
const SETTLE_SNAP = 10; // 1/s ease that lands the disc flat on its front plate
// ---------------------------------------------------------------------------------------------

const disc = document.querySelector('[data-disc]');
const hanger = document.querySelector('[data-hanger]');
const merged = document.querySelector('[data-merged]');
const faces = disc.querySelectorAll('.face');
const status = document.querySelector('[data-status]');

let angle = 0; // degrees, about the string axis
let spinning = false;
let spinStart = 0;
let settling = false;
let settleTarget = 0;
let last = performance.now();

disc.addEventListener('click', () => {
  if (spinning) return;
  settling = false;
  spinning = true;
  spinStart = performance.now();
  status.textContent = 'Twirling — the flips are closing up';
});

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (spinning) {
    const elapsed = (now - spinStart) / 1000;
    let speed;
    if (elapsed < RAMP) {
      const rise = elapsed / RAMP;
      speed = MAX_SPEED * rise * rise; // ease-in ramp
    } else if (elapsed < RAMP + HOLD) {
      speed = MAX_SPEED;
    } else {
      const fall = Math.max(0, 1 - (elapsed - RAMP - HOLD) / DECAY);
      speed = MAX_SPEED * fall * fall;
      if (fall === 0) {
        spinning = false;
        settling = true;
        settleTarget = Math.ceil(angle / 360) * 360;
        status.textContent = 'At rest — click the disc to twirl it up';
      }
    }
    angle += (speed * dt * 180) / Math.PI;
    const merge = Math.max(0, Math.min(1, (speed - MERGE_AT) / (MAX_SPEED - MERGE_AT)));
    merged.style.opacity = merge.toFixed(3);
    const blur = merge * 2.2;
    faces.forEach((face) => {
      face.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
    });
    hanger.style.transform = `rotate(${(Math.sin(angle * 0.11) * 1.6 * merge).toFixed(3)}deg)`;
    if (merge > 0.55 && elapsed < RAMP + HOLD + 0.4) {
      status.textContent = 'Merged — both plates at once';
    }
  } else if (settling) {
    angle += (settleTarget - angle) * Math.min(1, dt * SETTLE_SNAP);
    if (Math.abs(settleTarget - angle) < 0.4) {
      angle = settleTarget;
      settling = false;
    }
    merged.style.opacity = '0';
    faces.forEach((face) => {
      face.style.filter = 'none';
    });
    hanger.style.transform = 'none';
  }

  disc.style.transform = `rotateX(${(angle % 360).toFixed(2)}deg)`;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
