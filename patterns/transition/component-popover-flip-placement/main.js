/**
 * Popover flip placement: tracks the pointer across a bounded stage and checks remaining
 * clearance on the bottom and right edges. Whenever space runs out on either axis, the
 * popover flips smoothly across the anchor (bottom <-> top, start <-> end) and repositions
 * its directional arrow and transform-origin.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BOUNDARY_PAD = 24; // px safe inset from stage edges before flipping
const OFFSET_GAP = 20; // px distance between the anchor dot and the popover edge
const FOLLOW_DURATION = 0.36; // seconds for smooth pointer tracking
const FLIP_DURATION = 0.45; // seconds for the flip pop animation when placement changes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const anchor = document.querySelector('[data-anchor]');
const popover = document.querySelector('[data-popover]');
const arrow = document.querySelector('[data-arrow]');
const hudPlacement = document.querySelector('[data-hud-placement]');
const placementPill = document.querySelector('[data-placement-pill]');
const coordReadout = document.querySelector('[data-coord]');
const clearanceEl = document.querySelector('[data-clearance]');
const zoneTitle = document.querySelector('[data-zone-title]');
const zoneCopy = document.querySelector('[data-zone-copy]');
const guardBottom = document.querySelector('[data-guard-bottom]');
const guardRight = document.querySelector('[data-guard-right]');

let lastPlacement = '';

function zoneFor(nx, ny) {
  if (ny < 0.46 && nx >= 0.56) {
    return {
      title: 'East Gallery Skylight',
      copy: 'Approaching right boundary — popover flips horizontally to stay within frame.',
    };
  }
  if (ny >= 0.56 && nx < 0.5) {
    return {
      title: 'South Courtyard Terrace',
      copy: 'Lower boundary reached — popover flips vertically above the pointer.',
    };
  }
  if (ny >= 0.56 && nx >= 0.5) {
    return {
      title: 'Archive Vault Threshold',
      copy: 'Dual boundary check flips the card above and left of the cursor.',
    };
  }
  return {
    title: 'Central Atrium Axis',
    copy: 'Clearance verified on both axes — popover rests in its default bottom-start slot.',
  };
}

function positionArrow(vertical, horizontal) {
  arrow.style.top = vertical === 'bottom' ? '-7px' : 'auto';
  arrow.style.bottom = vertical === 'top' ? '-7px' : 'auto';
  arrow.style.left = horizontal === 'start' ? '22px' : 'auto';
  arrow.style.right = horizontal === 'end' ? '22px' : 'auto';
}

function updateAt(clientX, clientY, immediate = false) {
  const rect = stage.getBoundingClientRect();
  const cardW = popover.offsetWidth || 300;
  const cardH = popover.offsetHeight || 226;

  const px = Math.max(BOUNDARY_PAD, Math.min(rect.width - BOUNDARY_PAD, clientX - rect.left));
  const py = Math.max(BOUNDARY_PAD, Math.min(rect.height - BOUNDARY_PAD, clientY - rect.top));

  const spaceBelow = rect.height - py;
  const spaceRight = rect.width - px;

  const flipVertical = spaceBelow < cardH + OFFSET_GAP + BOUNDARY_PAD;
  const flipHorizontal = spaceRight < cardW + BOUNDARY_PAD;

  const vertical = flipVertical ? 'top' : 'bottom';
  const horizontal = flipHorizontal ? 'end' : 'start';
  const placement = `${vertical}-${horizontal}`;

  const rawX = horizontal === 'start' ? px - 28 : px - cardW + 28;
  const rawY = vertical === 'bottom' ? py + OFFSET_GAP : py - cardH - OFFSET_GAP;

  const targetX = Math.max(BOUNDARY_PAD, Math.min(rect.width - cardW - BOUNDARY_PAD, rawX));
  const targetY = Math.max(BOUNDARY_PAD, Math.min(rect.height - cardH - BOUNDARY_PAD, rawY));

  const zone = zoneFor(px / rect.width, py / rect.height);
  const label = placement.toUpperCase();

  hudPlacement.textContent = label;
  placementPill.textContent = label;
  coordReadout.textContent = `x ${Math.round(px)} · y ${Math.round(py)}`;
  clearanceEl.textContent = `B: ${Math.round(spaceBelow)}px · R: ${Math.round(spaceRight)}px`;
  zoneTitle.textContent = zone.title;
  zoneCopy.textContent = zone.copy;
  guardBottom.classList.toggle('is-hit', flipVertical);
  guardRight.classList.toggle('is-hit', flipHorizontal);
  positionArrow(vertical, horizontal);

  const originX = horizontal === 'start' ? '28px' : `${cardW - 28}px`;
  const originY = vertical === 'bottom' ? '0%' : '100%';
  popover.style.transformOrigin = `${originX} ${originY}`;

  if (immediate) {
    gsap.set(anchor, { x: px, y: py });
    gsap.set(popover, { x: targetX, y: targetY, scale: 1 });
    lastPlacement = placement;
    return;
  }

  gsap.to(anchor, { x: px, y: py, duration: 0.14, ease: 'power2.out', overwrite: 'auto' });

  const flipped = lastPlacement && lastPlacement !== placement;
  lastPlacement = placement;

  if (flipped) {
    gsap.fromTo(
      popover,
      { scale: 0.9 },
      {
        x: targetX,
        y: targetY,
        scale: 1,
        duration: FLIP_DURATION,
        ease: 'back.out(1.6)',
        overwrite: 'auto',
      }
    );
  } else {
    gsap.to(popover, {
      x: targetX,
      y: targetY,
      scale: 1,
      duration: FOLLOW_DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }
}

function setInitial() {
  const rect = stage.getBoundingClientRect();
  updateAt(rect.left + rect.width * 0.8, rect.top + rect.height * 0.24, true);
}

stage.addEventListener('pointermove', (event) => {
  updateAt(event.clientX, event.clientY, false);
});

window.addEventListener('resize', setInitial);
setInitial();
