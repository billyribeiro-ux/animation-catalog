/**
 * Component fade mount and unmount transition.
 *
 * Clones a component node from a <template>, appends it to #mount-root and animates its opacity,
 * vertical drift, scale and soft deblur on mount. Unmounting reverses the fade first and detaches
 * the node with node.remove() only after the exit tween completes, handling mid-flight reversals.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 2.1; // seconds to fade and settle a newly mounted component
const EXIT_DURATION = 1.6; // seconds to fade out before calling node.remove()
const ENTER_EASE = 'sine.inOut'; // smooth mid-flight opacity visibility
const EXIT_EASE = 'power2.inOut';
const OFFSET_Y = 20; // px vertical drift during enter and exit
const START_SCALE = 0.96; // subtle scale lift on mount
const BLUR_PX = 8; // px soft optical blur cleared on mount and restored on unmount
// ---------------------------------------------------------------------------------------------

const RELEASES = [
  {
    img: '/assets/abstract-05.jpg',
    pill: 'v4.2 · Solstice Build',
    title: 'Chromatic Pipeline Inspector',
    desc: 'Freshly mounted from <template> into the live DOM tree. Click Unmount to fade out and detach the node cleanly.',
    time: '14.2 ms',
    hash: '9f3a·e81',
  },
  {
    img: '/assets/abstract-07.jpg',
    pill: 'v4.3 · Meridian Build',
    title: 'Optical Exposure Preview',
    desc: 'Previous release finished its exit fade and was removed from the DOM before this component mounted in its place.',
    time: '11.8 ms',
    hash: '4c1d·b20',
  },
];

// Preload release thumbnails so mounted nodes paint immediately.
RELEASES.forEach((item) => {
  const preload = new Image();
  preload.src = item.img;
});

const mountRoot = document.querySelector('[data-mount-root]');
const toggleBtn = document.querySelector('[data-mount-toggle]');
const cycleBtn = document.querySelector('[data-cycle-btn]');
const nodeCountEl = document.querySelector('[data-node-count]');
const stateLabelEl = document.querySelector('[data-state-label]');
const opacityReadoutEl = document.querySelector('[data-opacity-readout]');
const dotEl = document.querySelector('[data-dot]');
const template = document.querySelector('#release-card-template');

let mountedNode = null;
let activeTween = null;
let releaseIndex = 0;

function updateTelemetry(state, opacity, dotClass) {
  stateLabelEl.textContent = state;
  opacityReadoutEl.textContent = `opacity: ${opacity.toFixed(2)}`;
  nodeCountEl.textContent = `Nodes in #mount-root: ${mountRoot.childElementCount}`;
  dotEl.className = `status-dot ${dotClass}`;
}

function createCardNode(release) {
  const fragment = template.content.cloneNode(true);
  const node = fragment.firstElementChild;
  const img = node.querySelector('[data-card-img]');
  img.src = release.img;
  img.alt = release.title;
  node.querySelector('[data-card-pill]').textContent = release.pill;
  node.querySelector('[data-card-title]').textContent = release.title;
  node.querySelector('[data-card-desc]').textContent = release.desc;
  node.querySelector('[data-card-time]').textContent = release.time;
  node.querySelector('[data-card-hash]').textContent = release.hash;
  node.querySelector('[data-inline-unmount]').addEventListener('click', () => unmountComponent());
  return node;
}

function mountComponent(index = releaseIndex) {
  if (activeTween) activeTween.kill();
  if (mountedNode) {
    mountedNode.remove();
    mountedNode = null;
  }

  const node = createCardNode(RELEASES[index]);
  mountedNode = node;
  mountRoot.appendChild(node);
  toggleBtn.textContent = 'Unmount Release Card ×';

  const progress = { opacity: 0 };
  updateTelemetry('MOUNTING', 0, 'is-busy');

  activeTween = gsap.fromTo(
    node,
    { opacity: 0, y: OFFSET_Y, scale: START_SCALE, filter: `blur(${BLUR_PX}px)` },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      filter: 'blur(0px)',
      duration: ENTER_DURATION,
      ease: ENTER_EASE,
      onUpdate() {
        progress.opacity = Number(gsap.getProperty(node, 'opacity'));
        updateTelemetry('MOUNTING', progress.opacity, 'is-busy');
      },
      onComplete() {
        activeTween = null;
        updateTelemetry('MOUNTED', 1, 'is-active');
      },
    },
  );
}

function unmountComponent(onRemoved) {
  if (!mountedNode) {
    if (onRemoved) onRemoved();
    return;
  }
  if (activeTween) activeTween.kill();

  const node = mountedNode;
  toggleBtn.textContent = 'Mount Release Card →';

  activeTween = gsap.to(node, {
    opacity: 0,
    y: -OFFSET_Y * 0.7,
    scale: START_SCALE,
    filter: `blur(${BLUR_PX}px)`,
    duration: EXIT_DURATION,
    ease: EXIT_EASE,
    onUpdate() {
      const currentOpacity = Number(gsap.getProperty(node, 'opacity'));
      updateTelemetry('UNMOUNTING', currentOpacity, 'is-busy');
    },
    onComplete() {
      node.remove();
      if (mountedNode === node) mountedNode = null;
      activeTween = null;
      updateTelemetry('UNMOUNTED', 0, '');
      if (onRemoved) onRemoved();
    },
  });
}

toggleBtn.addEventListener('click', () => {
  if (mountedNode) {
    unmountComponent();
  } else {
    mountComponent(releaseIndex);
  }
});

cycleBtn.addEventListener('click', () => {
  releaseIndex = (releaseIndex + 1) % RELEASES.length;
  if (mountedNode) {
    unmountComponent(() => mountComponent(releaseIndex));
  } else {
    mountComponent(releaseIndex);
  }
});
