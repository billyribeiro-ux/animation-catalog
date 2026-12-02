/**
 * 3D flipping carousel.
 *
 * Each step rotates a double-sided card 180 degrees around the Y axis while lifting it off
 * a physical deck along Z and adding a subtle X tilt and dynamic surface sheen. All slide
 * layers stay mounted on both faces so resetting from 180° back to 0° is seamless.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for a full 180-degree card flip
const EASE = 'power2.inOut'; // accelerates cleanly through 90° and shows rich perspective on both sides
const LIFT_Z = 95; // px the card rises toward the viewer at mid-flip
const TILT_X = 8; // degrees of subtle vertical pitch during the turn
const SHEEN_MAX = 0.85; // peak specular highlight opacity across the rotating face
// ---------------------------------------------------------------------------------------------

const EDITIONS = [
  {
    code: 'AF-01',
    title: 'Cobalt Geometries',
    subtitle: 'Concentric arc studies in indigo ink',
    paper: '320gsm Cotton Rag',
    run: '150 Signed Copies',
    summary:
      'Double-sided archival plates turn 180 degrees through perspective space, lifting off the deck with subtle pitch and light sheen before settling onto the reverse edition.',
    img: '/assets/abstract-02.jpg',
  },
  {
    code: 'AF-02',
    title: 'Dune Contours',
    subtitle: 'Sculpted mineral ridge photogravures',
    paper: '280gsm Uncoated Linen',
    run: '200 Numbered Copies',
    summary:
      'Sweeping desert light planes unfold on the reverse face, revealing fine warm tonal gradations as the card swings past the midpoint.',
    img: '/assets/abstract-05.jpg',
  },
  {
    code: 'AF-03',
    title: 'Orbital Studies',
    subtitle: 'Layered circular apertures on heavy board',
    paper: '350gsm Hahnemuhle',
    run: '100 Archival Copies',
    summary:
      'Balanced geometric discs pair with deep shadow borders so every half-turn catches the stage perspective cleanly.',
    img: '/assets/abstract-07.jpg',
  },
  {
    code: 'AF-04',
    title: 'Linear Rhythm',
    subtitle: 'Fine striped relief and interference proofs',
    paper: '300gsm Munken Pure',
    run: '180 Studio Copies',
    summary:
      'Parallel band spacing exaggerates perspective taper as the sheet turns, emphasizing the tactile flip motion.',
    img: '/assets/abstract-03.jpg',
  },
  {
    code: 'AF-05',
    title: 'Tessellated Field',
    subtitle: 'Modular ceramic glaze study plates',
    paper: '340gsm Mould-Made',
    run: '120 Collector Copies',
    summary:
      'Dense mosaic color blocks anchor the final folio in the sequence before cycling back to the opening monograph.',
    img: '/assets/abstract-08.jpg',
  },
];

const cardEl = document.querySelector('[data-card]');
const frontEl = document.querySelector('[data-front]');
const backEl = document.querySelector('[data-back]');
const sheenFront = document.querySelector('[data-sheen-front]');
const sheenBack = document.querySelector('[data-sheen-back]');
const shadowEl = document.querySelector('[data-shadow]');
const editionEl = document.querySelector('[data-edition]');
const titleEl = document.querySelector('[data-title]');
const summaryEl = document.querySelector('[data-summary]');
const paperEl = document.querySelector('[data-paper]');
const runEl = document.querySelector('[data-run]');
const dots = [...document.querySelectorAll('[data-dot]')];
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

function createFaceLayers(container, sheenNode) {
  return EDITIONS.map((item, idx) => {
    const layer = document.createElement('div');
    layer.className = 'layer';
    layer.innerHTML = `
      <div class="art">
        <img src="${item.img}" alt="${item.title}" />
        <span class="plate-num">PLATE ${String(idx + 1).padStart(2, '0')}</span>
      </div>
      <div class="card-footer">
        <div>
          <h2>${item.title}</h2>
          <p>${item.subtitle}</p>
        </div>
        <span class="folio-code">${item.code}</span>
      </div>
    `;
    container.insertBefore(layer, sheenNode);
    return layer;
  });
}

const frontLayers = createFaceLayers(frontEl, sheenFront);
const backLayers = createFaceLayers(backEl, sheenBack);

let currentIndex = 0;
let isFlipping = false;
let activeTween = null;

function showLayer(layers, index) {
  layers.forEach((layer, i) => layer.classList.toggle('is-shown', i === index));
}

function updateCopy(index, deg = 0) {
  const item = EDITIONS[index];
  editionEl.textContent = `EDITION ${String(index + 1).padStart(2, '0')} / ${String(EDITIONS.length).padStart(2, '0')} · ${String(Math.round(Math.abs(deg))).padStart(3, '0')}°`;
  titleEl.textContent = item.title;
  summaryEl.textContent = item.summary;
  paperEl.textContent = item.paper;
  runEl.textContent = item.run;
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
}

function renderFlip(progress, direction) {
  const angleY = direction * -180 * progress;
  const arc = Math.sin(progress * Math.PI);
  const lift = arc * LIFT_Z;
  const tiltX = arc * TILT_X;

  cardEl.style.transform = `translateZ(${lift.toFixed(1)}px) rotateY(${angleY.toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg)`;

  const frontSheen = progress < 0.5 ? Math.sin(progress * Math.PI * 2) * SHEEN_MAX : 0;
  const backSheen = progress >= 0.5 ? Math.sin((progress - 0.5) * Math.PI * 2) * SHEEN_MAX : 0;
  sheenFront.style.opacity = String(Math.max(0, frontSheen).toFixed(3));
  sheenBack.style.opacity = String(Math.max(0, backSheen).toFixed(3));

  const shadowScaleX = Math.max(0.28, Math.abs(Math.cos(progress * Math.PI)));
  shadowEl.style.transform = `scaleX(${shadowScaleX.toFixed(3)})`;
  shadowEl.style.opacity = String((1 - arc * 0.45).toFixed(2));
}

function flipTo(targetIndex, direction = 1) {
  const nextIndex = (targetIndex + EDITIONS.length) % EDITIONS.length;
  if (nextIndex === currentIndex && !isFlipping) return;

  if (activeTween) {
    activeTween.kill();
    cardEl.style.transform = 'translateZ(0px) rotateY(0deg) rotateX(0deg)';
  }

  isFlipping = true;
  showLayer(frontLayers, currentIndex);
  showLayer(backLayers, nextIndex);

  const flipState = { p: 0 };
  let swappedMeta = false;

  activeTween = gsap.to(flipState, {
    p: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const p = flipState.p;
      renderFlip(p, direction);
      if (p >= 0.5 && !swappedMeta) {
        swappedMeta = true;
        updateCopy(nextIndex, p * 180);
      } else {
        const shownIdx = swappedMeta ? nextIndex : currentIndex;
        editionEl.textContent = `EDITION ${String(shownIdx + 1).padStart(2, '0')} / ${String(EDITIONS.length).padStart(2, '0')} · ${String(Math.round(p * 180)).padStart(3, '0')}°`;
      }
    },
    onComplete() {
      currentIndex = nextIndex;
      isFlipping = false;
      showLayer(frontLayers, currentIndex);
      cardEl.style.transform = 'translateZ(0px) rotateY(0deg) rotateX(0deg)';
      sheenFront.style.opacity = '0';
      sheenBack.style.opacity = '0';
      shadowEl.style.transform = 'scaleX(1)';
      shadowEl.style.opacity = '1';
      updateCopy(currentIndex, 0);
    },
  });
}

nextBtn.addEventListener('click', () => flipTo(currentIndex + 1, 1));
prevBtn.addEventListener('click', () => flipTo(currentIndex - 1, -1));
dots.forEach((dot) => {
  dot.addEventListener('click', () => {
    const idx = Number(dot.dataset.dot);
    if (idx !== currentIndex) flipTo(idx, idx > currentIndex ? 1 : -1);
  });
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') flipTo(currentIndex + 1, 1);
  if (event.key === 'ArrowLeft') flipTo(currentIndex - 1, -1);
});

showLayer(frontLayers, 0);
showLayer(backLayers, 1);
updateCopy(0, 0);
