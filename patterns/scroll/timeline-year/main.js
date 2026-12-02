/**
 * Timeline year. A pinned history section where a four-wheel odometer counts the years as the
 * page scrolls: each wheel rests on its digit and rolls to the next only while the wheel below
 * it passes from 9 to 0, so 1999 → 2000 turns all four together. The milestone card, the
 * needle, the era bands and the marks on the ruler are keyed to the same scrubbed timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the odometer lags behind the scroll
const START = 1989;
const END = 2025;
const ROLL = 0.35; // share of a year the units wheel spends rolling to the next digit
const FADE = 0.012; // timeline length of one card crossfade
const MILESTONES = [
  { year: 1989, title: '“Vague, but exciting”', text: 'Tim Berners-Lee circulates a proposal at CERN for a linked information system. His supervisor writes three words on the cover and files it.' },
  { year: 1991, title: 'The first website', text: 'info.cern.ch goes live in August and the World Wide Web is announced to the world on a Usenet group.' },
  { year: 1993, title: 'Mosaic', text: 'A browser from the University of Illinois puts pictures inline with text, and the web gets its first mass audience.' },
  { year: 1995, title: 'The web goes commercial', text: 'Internet Explorer ships with Windows 95. Amazon and eBay open their doors in the same year.' },
  { year: 1998, title: 'Google', text: 'A search engine built at Stanford by Larry Page and Sergey Brin is incorporated in a garage in Menlo Park.' },
  { year: 2001, title: 'Wikipedia', text: 'Anyone can edit. The free encyclopedia starts with a single English article and grows to millions.' },
  { year: 2004, title: 'Web 2.0', text: 'Facebook launches from a Harvard dorm room, and a conference gives the read-write web its name.' },
  { year: 2007, title: 'The iPhone', text: 'A phone with a real browser puts the web in every pocket and makes the mobile web unavoidable.' },
  { year: 2008, title: 'Chrome', text: 'A browser with a new JavaScript engine starts a speed race, and the web becomes a home for applications.' },
  { year: 2010, title: 'Responsive design', text: 'Ethan Marcotte names the practice of building one site that fits every screen.' },
  { year: 2015, title: 'ES2015 and HTTP/2', text: 'JavaScript gets its biggest revision and the web its second protocol version, in the same year.' },
  { year: 2020, title: 'Everything moves online', text: 'A pandemic sends work, school and social life onto the web in a matter of weeks.' },
  { year: 2022, title: 'ChatGPT', text: 'A chatbot opens to the public on 30 November and reaches a hundred million users in two months.' },
  { year: 2025, title: 'Thirty-six years on', text: 'From one page at CERN to the substrate of daily life. Scroll back to replay the years.' },
];
const ERAS = [
  [1989, 1994, 'Early web'], [1994, 2004, 'Commercial'], [2004, 2010, 'Social web'],
  [2010, 2016, 'Mobile'], [2016, 2022, 'Platforms'], [2022, 2025, 'Generative'],
];
const COLORS = { accent: '#f5b942', ink: '#f1ead8', muted: '#7d8293', band: 'rgba(245, 185, 66, 0.16)', bandOff: 'rgba(241, 234, 216, 0.03)' };
// ---------------------------------------------------------------------------------------------

const odometerEl = document.querySelector('[data-odometer]');
const yearText = document.querySelector('[data-year-text]');
const elapsed = document.querySelector('[data-elapsed]');
const cardsEl = document.querySelector('[data-cards]');
const marksEl = document.querySelector('[data-marks]');
const ticksEl = document.querySelector('[data-ticks]');
const decadesEl = document.querySelector('[data-decades]');
const bandsEl = document.querySelector('[data-bands]');
const needle = document.querySelector('[data-needle]');
const fill = document.querySelector('[data-fill]');

const span = END - START;
const at = (year) => (year - START) / span;
const pct = (n) => `${(n * 100).toFixed(3)}%`;
const pad = (n) => String(n).padStart(2, '0');
const element = (tag, className, left) => {
  const node = document.createElement(tag);
  node.className = className;
  if (left !== undefined) node.style.left = pct(left);
  return node;
};

// The ruler is built from the data: a tick per year, a mark per milestone, the era bands.
for (let year = START; year <= END; year++) {
  ticksEl.append(element('i', `tick${year % 10 === 0 ? ' is-decade' : ''}`, at(year)));
  if (year % 10 === 0) {
    const label = element('span', 'decade', at(year));
    label.textContent = year;
    decadesEl.append(label);
  }
}
const marks = MILESTONES.map(({ year }) => {
  const mark = element('i', 'mark', at(year));
  marksEl.append(mark);
  return mark;
});
const bands = ERAS.map(([from, to, name]) => {
  const band = element('span', 'band', at(from));
  band.style.width = pct(at(to) - at(from));
  band.textContent = name;
  bandsEl.append(band);
  return band;
});
const cards = MILESTONES.map(({ year, title, text }, index) => {
  const card = document.createElement('article');
  card.className = 'milestone';
  card.innerHTML = `<p class="meta"><span>${pad(index + 1)} / ${pad(MILESTONES.length)}</span><span class="y">${year}</span></p><h2>${title}</h2><p>${text}</p>`;
  cardsEl.append(card);
  return card;
});
const strips = Array.from({ length: 4 }, () => {
  const digit = document.createElement('span');
  digit.className = 'digit';
  const strip = document.createElement('span');
  strip.className = 'strip';
  strip.innerHTML = [...'01234567890'].map((d) => `<span>${d}</span>`).join('');
  digit.append(strip);
  odometerEl.append(digit);
  return strip;
});

// The odometer. A wheel shows its digit and moves only while the wheel below it is passing
// from 9 to 0: that carry propagates up, so 1999 → 2000 turns every wheel at once.
function renderYear(value) {
  const whole = Math.floor(value);
  let carry = gsap.utils.clamp(0, 1, (value - whole - (1 - ROLL)) / ROLL);
  carry = carry * carry * (3 - 2 * carry);
  const wheels = [];
  for (let place = 0; place < strips.length; place++) {
    const offset = (Math.floor(value / 10 ** place) % 10) + carry;
    wheels[place] = offset;
    carry = Math.max(0, offset - 9);
  }
  // The units wheel is worked out first, but it sits rightmost.
  strips.forEach((strip, index) => {
    strip.style.transform = `translateY(${(-wheels[strips.length - 1 - index] / 11) * 100}%)`;
  });
  yearText.textContent = whole;
  elapsed.textContent = `Year ${whole - START + 1} of ${span}`;
}

// One timeline spans 0 to 1: the counter, the needle and every keyed element read the same
// moment. Years map onto it by their position between START and END.
const counter = { value: START, position: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline
  .to(counter, { value: END, onUpdate: () => renderYear(counter.value) }, 0)
  .to(
    counter,
    {
      position: 1,
      onUpdate() {
        needle.style.left = pct(counter.position);
        fill.style.transform = `scaleX(${counter.position.toFixed(4)})`;
      },
    },
    0,
  );

// Cards crossfade as the year reaches each milestone; the last one stays.
cards.forEach((card, index) => {
  const at_ = at(MILESTONES[index].year);
  const next = index < cards.length - 1 ? at(MILESTONES[index + 1].year) : 1;
  if (index > 0) timeline.fromTo(card, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: FADE, ease: 'power2.out' }, at_ - FADE);
  if (index < cards.length - 1) timeline.to(card, { autoAlpha: 0, y: -14, duration: FADE, ease: 'power2.in' }, next - FADE);
});
// Marks light up when reached and swell while their milestone is on the card.
marks.forEach((mark, index) => {
  const at_ = at(MILESTONES[index].year);
  const next = index < marks.length - 1 ? at(MILESTONES[index + 1].year) : 1;
  timeline.to(mark, { backgroundColor: COLORS.accent, borderColor: COLORS.accent, scale: 1.6, duration: FADE }, at_ - FADE / 2);
  if (index < marks.length - 1) timeline.to(mark, { scale: 1, duration: FADE }, next - FADE);
});
// Era bands highlight while the year is inside them.
bands.forEach((band, index) => {
  const [from, to] = ERAS[index];
  timeline.to(band, { color: COLORS.ink, backgroundColor: COLORS.band, duration: FADE }, at(from));
  if (to < END) timeline.to(band, { color: COLORS.muted, backgroundColor: COLORS.bandOff, duration: FADE }, at(to));
});

renderYear(START);
