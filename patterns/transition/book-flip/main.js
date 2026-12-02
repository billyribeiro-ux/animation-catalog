/**
 * Book page flip transition.
 *
 * A two-page hardbound spread flips its active leaf 180 degrees across the central binding
 * gutter using a two-segment hinged 3D sheet so the outer margin trails slightly behind the
 * spine with a realistic curved paper bow, directional lighting, and a sweeping spread shadow.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // seconds for the page leaf to turn 180 degrees across the spine
const FLEX_ANGLE = 30; // peak degrees the outer half of the leaf trails behind the spine
const SHADOW_OPACITY = 0.52; // peak darkness of the moving cast shadow across the spread
const SHADE_OPACITY = 0.4; // peak directional shading on the turning page surfaces
// ---------------------------------------------------------------------------------------------

const leftSlot = document.querySelector('[data-left-slot]');
const rightSlot = document.querySelector('[data-right-slot]');
const leafStage = document.querySelector('[data-leaf-stage]');
const spreadShadow = document.querySelector('[data-spread-shadow]');

const templates = [0, 1].map((idx) => ({
  left: document.querySelector(`template[data-spread="${idx}"][data-side="left"]`),
  right: document.querySelector(`template[data-spread="${idx}"][data-side="right"]`),
}));

let current = 0;
let busy = false;

function clonePage(tpl, interactive) {
  const frag = tpl.content.cloneNode(true);
  if (!interactive) {
    frag.querySelectorAll('[data-transition]').forEach((el) => el.removeAttribute('data-transition'));
  }
  return frag;
}

function renderSpread(index) {
  leftSlot.innerHTML = '';
  rightSlot.innerHTML = '';
  leftSlot.appendChild(clonePage(templates[index].left, true));
  rightSlot.appendChild(clonePage(templates[index].right, true));
  bindTriggers();
}

function buildLeaf(frontTpl, backTpl, forward) {
  leafStage.innerHTML = '';

  const inner = document.createElement('div');
  inner.className = 'leaf-joint';
  inner.style.width = '25%';
  inner.style.left = forward ? '50%' : '25%';
  inner.style.transformOrigin = forward ? 'left center' : 'right center';

  const outer = document.createElement('div');
  outer.className = 'leaf-joint';
  outer.style.width = '100%';
  outer.style.left = forward ? '100%' : '-100%';
  outer.style.transformOrigin = forward ? 'left center' : 'right center';

  function makeFace(tpl, isBack, offsetPct) {
    const face = document.createElement('div');
    face.className = isBack ? 'leaf-face leaf-face--back' : 'leaf-face';
    const slice = document.createElement('div');
    slice.className = 'leaf-slice';
    slice.style.left = `${offsetPct}%`;
    slice.appendChild(clonePage(tpl, false));
    const shade = document.createElement('div');
    shade.className = 'leaf-shade';
    face.appendChild(slice);
    face.appendChild(shade);
    return { face, shade };
  }

  // Front/back horizontal slice offsets align both halves pixel-perfectly before and after 180deg flip.
  const innerFront = makeFace(frontTpl, false, forward ? 0 : -100);
  const innerBack = makeFace(backTpl, true, forward ? -100 : 0);
  const outerFront = makeFace(frontTpl, false, forward ? -100 : 0);
  const outerBack = makeFace(backTpl, true, forward ? 0 : -100);

  inner.appendChild(innerFront.face);
  inner.appendChild(innerBack.face);
  outer.appendChild(outerFront.face);
  outer.appendChild(outerBack.face);
  inner.appendChild(outer);
  leafStage.appendChild(inner);

  return {
    inner,
    outer,
    shades: {
      innerFront: innerFront.shade,
      innerBack: innerBack.shade,
      outerFront: outerFront.shade,
      outerBack: outerBack.shade,
    },
  };
}

function flipTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const forward = nextIndex > current;
  const fromIdx = current;
  const toIdx = nextIndex;

  const frontTpl = forward ? templates[fromIdx].right : templates[fromIdx].left;
  const backTpl = forward ? templates[toIdx].left : templates[toIdx].right;
  const { inner, outer, shades } = buildLeaf(frontTpl, backTpl, forward);

  // Immediately reveal the newly uncovered stationary half beneath the turning leaf.
  if (forward) {
    rightSlot.innerHTML = '';
    rightSlot.appendChild(clonePage(templates[toIdx].right, false));
  } else {
    leftSlot.innerHTML = '';
    leftSlot.appendChild(clonePage(templates[toIdx].left, false));
  }

  const state = { p: 0 };

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      // Balanced arc sweeps smoothly through mid-flip with generous curved page bow.
      const ease = Math.pow(p, 1.15);
      const angle = forward ? -180 * ease : 180 * ease;
      const flex = (forward ? 1 : -1) * FLEX_ANGLE * Math.sin(Math.PI * ease);

      inner.style.transform = `rotateY(${angle.toFixed(2)}deg)`;
      outer.style.transform = `rotateY(${flex.toFixed(2)}deg)`;

      const arcSin = Math.sin(Math.PI * ease);
      const frontDark = Math.max(0, Math.sin(Math.min(1, ease * 2) * Math.PI * 0.5)) * SHADE_OPACITY;
      const backDark = Math.max(0, Math.sin(Math.min(1, (1 - ease) * 2) * Math.PI * 0.5)) * SHADE_OPACITY;

      shades.innerFront.style.background = `linear-gradient(to ${forward ? 'right' : 'left'}, rgba(0,0,0,${(frontDark * 0.35).toFixed(3)}), rgba(0,0,0,${frontDark.toFixed(3)}))`;
      shades.outerFront.style.background = `linear-gradient(to ${forward ? 'right' : 'left'}, rgba(0,0,0,${(frontDark * 0.85).toFixed(3)}), rgba(255,255,255,${(arcSin * 0.14).toFixed(3)}))`;
      shades.innerBack.style.background = `linear-gradient(to ${forward ? 'left' : 'right'}, rgba(0,0,0,${(backDark * 0.35).toFixed(3)}), rgba(0,0,0,${backDark.toFixed(3)}))`;
      shades.outerBack.style.background = `linear-gradient(to ${forward ? 'left' : 'right'}, rgba(0,0,0,${(backDark * 0.85).toFixed(3)}), rgba(255,255,255,${(arcSin * 0.16).toFixed(3)}))`;

      const shadowPos = forward ? 50 + (0.5 - ease) * 44 : 50 + (ease - 0.5) * 44;
      spreadShadow.style.opacity = String(arcSin);
      spreadShadow.style.background = `linear-gradient(to right, transparent ${Math.max(0, shadowPos - 18)}%, rgba(0,0,0,${(SHADOW_OPACITY * arcSin).toFixed(3)}) ${shadowPos}%, transparent ${Math.min(100, shadowPos + 18)}%)`;
    },
    onComplete() {
      current = toIdx;
      spreadShadow.style.opacity = '0';
      leafStage.innerHTML = '';
      renderSpread(current);
      busy = false;
    },
  });
}

function bindTriggers() {
  document.querySelectorAll('[data-transition]').forEach((btn) => {
    btn.addEventListener('click', () => flipTo((current + 1) % templates.length));
  });
}

renderSpread(0);
