/**
 * Proximity cabinet doors. Every door listens to the same window pointer stream: its opening
 * is a falloff of the distance from the pointer to the bay's centre, eased per frame. While
 * a door is nearly shut its hinge re-picks to the side away from the pointer, so the leaf
 * always swings toward whoever approaches it; open doors lift above their neighbours by
 * z-index so overlapping leaves read correctly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_ANGLE = 108; // degrees a door swings at full open
const NEAR = 180; // px from a bay centre at which a door is fully open
const FAR = 500; // px from a bay centre at which a door is shut
const FOLLOW = 0.14; // fraction of remaining swing covered each frame
const HINGE_PICK = 0.05; // below this openness a door may re-pick its hinge
// ---------------------------------------------------------------------------------------------

const doors = [...document.querySelectorAll('.door')];
const bays = doors.map((door) => door.parentElement);
const state = doors.map((door) => ({ door, open: 0, hinge: 'left' }));

let px = -10000;
let py = -10000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const map = (v, a, b, c, d) => c + ((v - a) * (d - c)) / (b - a);

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

function frame() {
  state.forEach((s, i) => {
    const rect = bays[i].getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const d = Math.hypot(px - cx, py - cy);
    const target = clamp(map(d, NEAR, FAR, 1, 0), 0, 1);
    s.open += (target - s.open) * FOLLOW;

    if (s.open < HINGE_PICK) {
      const want = px < cx ? 'right' : 'left';
      if (want !== s.hinge) {
        s.hinge = want;
        s.door.style.transformOrigin = want === 'left' ? 'left center' : 'right center';
        s.door.dataset.hinge = want;
      }
    }

    const dir = s.hinge === 'left' ? 1 : -1;
    s.door.style.transform = `rotateY(${(dir * s.open * OPEN_ANGLE).toFixed(2)}deg)`;
    s.door.style.zIndex = String(1 + Math.round(s.open * 8));
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
