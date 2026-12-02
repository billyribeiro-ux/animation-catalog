/**
 * Hover card tilt direction: on pointer enter, the card measures which edge the cursor
 * crossed and immediately tilts down toward that side with a lit brass rim. As the pointer
 * travels inside, the tilt blends that remembered entry lean with live quadrant tracking.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTRY_TILT = 15; // degrees of 3D tilt toward the entered edge
const FOLLOW_TILT = 14; // degrees of additional tilt following pointer position inside the card
const ENTRY_HOLD = 0.65; // share of entry lean retained while the pointer stays inside
const IMAGE_SHIFT = 16; // px internal artwork parallax shift
const SMOOTH = 0.55; // seconds for smooth tilt interpolation
// ---------------------------------------------------------------------------------------------

function edgeLabel(ex, ey) {
  if (Math.abs(ex) > Math.abs(ey)) return ex < 0 ? 'Left edge' : 'Right edge';
  return ey < 0 ? 'Top edge' : 'Bottom edge';
}

document.querySelectorAll('[data-tilt-card]').forEach((slot) => {
  const card = slot.querySelector('[data-card]');
  const img = slot.querySelector('[data-img]');
  const dirLabel = slot.querySelector('[data-dir]');

  const setRx = gsap.quickTo(card, 'rotationX', { duration: SMOOTH, ease: 'power3.out' });
  const setRy = gsap.quickTo(card, 'rotationY', { duration: SMOOTH, ease: 'power3.out' });
  const setZ = gsap.quickTo(card, 'z', { duration: SMOOTH, ease: 'power3.out' });
  const setImgX = gsap.quickTo(img, 'x', { duration: SMOOTH, ease: 'power3.out' });
  const setImgY = gsap.quickTo(img, 'y', { duration: SMOOTH, ease: 'power3.out' });

  let entryX = 0;
  let entryY = 0;

  const updateShadowAndSheen = (rx, ry, gx, gy) => {
    card.style.setProperty('--gx', `${(gx * 100).toFixed(1)}%`);
    card.style.setProperty('--gy', `${(gy * 100).toFixed(1)}%`);
    const sx = (-ry * 1.4).toFixed(1);
    const sy = (rx * 1.4 + 22).toFixed(1);
    card.style.boxShadow = `${sx}px ${sy}px 48px rgba(0, 0, 0, 0.58)`;
  };

  slot.addEventListener('pointerenter', (event) => {
    const rect = slot.getBoundingClientRect();
    const nx = gsap.utils.clamp(-1, 1, ((event.clientX - rect.left) / rect.width - 0.5) * 2);
    const ny = gsap.utils.clamp(-1, 1, ((event.clientY - rect.top) / rect.height - 0.5) * 2);

    // Snap the dominant axis cleanly to the entered edge while keeping corner nuance.
    if (Math.abs(nx) > Math.abs(ny)) {
      entryX = Math.sign(nx) || -1;
      entryY = ny * 0.65;
    } else {
      entryY = Math.sign(ny) || -1;
      entryX = nx * 0.65;
    }

    card.classList.add('is-active');
    dirLabel.textContent = edgeLabel(entryX, entryY);
    card.style.setProperty('--rim-x', `${(-entryX * 3).toFixed(1)}px`);
    card.style.setProperty('--rim-y', `${(-entryY * 3).toFixed(1)}px`);

    const rx = -entryY * ENTRY_TILT;
    const ry = entryX * ENTRY_TILT;
    setRx(rx);
    setRy(ry);
    setZ(-10);
    setImgX(-entryX * IMAGE_SHIFT);
    setImgY(-entryY * IMAGE_SHIFT);
    updateShadowAndSheen(rx, ry, (entryX + 1) * 0.5, (entryY + 1) * 0.5);
  });

  slot.addEventListener('pointermove', (event) => {
    const rect = slot.getBoundingClientRect();
    const gx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / rect.width);
    const gy = gsap.utils.clamp(0, 1, (event.clientY - rect.top) / rect.height);
    const nx = (gx - 0.5) * 2;
    const ny = (gy - 0.5) * 2;

    const rx = -(entryY * ENTRY_TILT * ENTRY_HOLD + ny * FOLLOW_TILT);
    const ry = entryX * ENTRY_TILT * ENTRY_HOLD + nx * FOLLOW_TILT;

    setRx(rx);
    setRy(ry);
    setZ(-6);
    setImgX(-(entryX * 0.35 + nx * 0.65) * IMAGE_SHIFT);
    setImgY(-(entryY * 0.35 + ny * 0.65) * IMAGE_SHIFT);
    updateShadowAndSheen(rx, ry, gx, gy);
  });

  slot.addEventListener('pointerleave', () => {
    card.classList.remove('is-active');
    dirLabel.textContent = 'Rest';
    setRx(0);
    setRy(0);
    setZ(0);
    setImgX(0);
    setImgY(0);
    card.style.boxShadow = '0 18px 40px rgba(0, 0, 0, 0.42)';
  });
});
