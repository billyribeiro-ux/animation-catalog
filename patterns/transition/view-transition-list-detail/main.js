/**
 * List to detail with the View Transitions API, in one document.
 *
 * Clicking a row names that row's picture and title, and the detail page's picture and
 * title, with the same two view-transition-names. The browser then carries both from their
 * small boxes on the index to their large ones on the detail page, while the index itself
 * fades out and the detail page rises in. Going back runs the same idea in reverse.
 */
// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 640; // milliseconds for the carry; matches --vt-dur in the stylesheet
// ---------------------------------------------------------------------------------------------

const PLACES = [
  {
    name: 'Setenil de las Bodegas',
    region: 'Andalusia, Spain',
    image: '/assets/abstract-05.jpg',
    alt: 'Layered dunes in peach, rust and umber',
    tagline: 'A town that lives in the shade of its own gorge.',
    body: [
      'The river that cut this gorge also roofed the town. Streets run beneath the overhang, so the white houses on one side have rock for a ceiling and the ones opposite have sun. Ask for a table under the rock and stay through lunch.',
      'Come down before the coaches: by ten the main street is full, but an hour earlier it is still the village’s own, with bread being delivered and shutters opening one by one.',
    ],
    facts: [
      ['Best light', 'Before ten'],
      ['Walk', '4 km, one hill'],
      ['Stay', 'Two nights'],
      ['Reach', '1 h 20 from Cádiz'],
    ],
  },
  {
    name: 'Gásadalur',
    region: 'Vágar, Faroe Islands',
    image: '/assets/abstract-01.jpg',
    alt: 'A dark mesh of blue, coral and teal light',
    tagline: 'The valley keeps its fog until noon.',
    body: [
      'Until 2004 the seventeen people who lived here reached the rest of the island on foot, over a two-hundred-metre pass. The tunnel changed that, but not the weather: the bowl of the village fills with cloud most mornings and empties, all at once, some time after lunch.',
      'Walk out to the waterfall at the edge and wait. The water drops straight into the Atlantic, and on a clear day the view runs to Mykines.',
    ],
    facts: [
      ['Best light', 'After the fog lifts'],
      ['Walk', '3 km, mostly flat'],
      ['Stay', 'One night'],
      ['Reach', '40 min from the airport'],
    ],
  },
  {
    name: 'Naoshima',
    region: 'Kagawa, Japan',
    image: '/assets/abstract-07.jpg',
    alt: 'Overlapping circles in green, navy and orange on cream',
    tagline: 'An island where art is a reason to walk.',
    body: [
      'Museums sit in the hills and old houses hold single installations; between them are fishing lanes, a bathhouse you can use, and a pumpkin on a pier. Nothing is close to anything else, which is the point.',
      'Take the first ferry from Uno and rent a bicycle. Book the museums ahead, then leave the rest of the day unplanned.',
    ],
    facts: [
      ['Best light', 'Late afternoon'],
      ['Walk', '12 km loop'],
      ['Stay', 'One night'],
      ['Reach', '20 min by ferry'],
    ],
  },
  {
    name: 'Chefchaouen',
    region: 'Rif, Morocco',
    image: '/assets/abstract-08.jpg',
    alt: 'Bright tilted squares on black, like tiles in sun',
    tagline: 'A hill town painted in a hundred blues.',
    body: [
      'The blue was repainted, house by house, until it became the whole town. Different streets mix it differently: cobalt next to an almost-white wall, a stairway in between. It is small enough to see in a day and steep enough to feel you have.',
      'Climb to the Spanish Mosque for the hour before sunset, when the town turns from blue to rose.',
    ],
    facts: [
      ['Best light', 'Before sunset'],
      ['Walk', '5 km, steep'],
      ['Stay', 'Two nights'],
      ['Reach', '2 h from Tangier'],
    ],
  },
];

const root = document.documentElement;
const index = document.querySelector('.index');
const detail = document.querySelector('.detail');
const rows = [...index.querySelectorAll('.row')];
const view = {
  figure: detail.querySelector('.detail__figure'),
  image: detail.querySelector('.detail__figure img'),
  region: detail.querySelector('[data-region]'),
  title: detail.querySelector('[data-title]'),
  tagline: detail.querySelector('[data-tagline]'),
  body: detail.querySelector('[data-body]'),
  facts: detail.querySelector('[data-facts]'),
  next: detail.querySelector('[data-next]'),
  nextName: detail.querySelector('[data-next-name]'),
};
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

root.style.setProperty('--vt-dur', `${DURATION}ms`);

let active = 0;
let named = [];

// Warm the cache so the large picture is ready the moment the detail page is captured.
PLACES.forEach((place) => {
  const image = new Image();
  image.src = place.image;
});

// Give the row's picture and title, and the detail page's, the same two names.
function pair(row) {
  named.forEach((element) => (element.style.viewTransitionName = ''));
  named = [];
  [
    [row.querySelector('.row__figure'), view.figure, 'place-image'],
    [row.querySelector('.row__title'), view.title, 'place-title'],
  ].forEach(([from, to, name]) => {
    from.style.viewTransitionName = name;
    to.style.viewTransitionName = name;
    named.push(from, to);
  });
}

// Run a DOM change as a view transition. Without the API, or with reduced motion, it just runs.
function navigate(direction, update) {
  if (reduceMotion || !document.startViewTransition) {
    update();
    return;
  }
  root.dataset.nav = direction;
  const transition = document.startViewTransition(update);
  const cleanup = () => {
    delete root.dataset.nav;
    named.forEach((element) => (element.style.viewTransitionName = ''));
    named = [];
  };
  transition.finished.then(cleanup, cleanup);
}

function fill(at) {
  const place = PLACES[at];
  const next = PLACES[(at + 1) % PLACES.length];
  view.image.src = place.image;
  view.image.alt = place.alt;
  view.region.textContent = place.region;
  view.title.textContent = place.name;
  view.tagline.textContent = place.tagline;
  view.body.replaceChildren(
    ...place.body.map((text) => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      return paragraph;
    }),
  );
  view.facts.innerHTML = place.facts
    .map(([term, value]) => `<li><dt>${term}</dt><dd>${value}</dd></li>`)
    .join('');
  view.nextName.textContent = next.name;
}

function open(at) {
  active = at;
  fill(at);
  pair(rows[at]);
  navigate('forward', () => {
    index.hidden = true;
    detail.hidden = false;
    window.scrollTo(0, 0);
  });
}

function close() {
  if (index.hidden) {
    pair(rows[active]);
    navigate('back', () => {
      detail.hidden = true;
      index.hidden = false;
    });
  }
}

rows.forEach((row) => {
  row.addEventListener('click', (event) => {
    event.preventDefault();
    open(Number(row.dataset.place));
  });
});
detail.querySelector('[data-back]').addEventListener('click', close);
view.next.addEventListener('click', () => open((active + 1) % PLACES.length));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
