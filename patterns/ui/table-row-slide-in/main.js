/**
 * Table row slide-in: switching portfolio books populates the table body and slides each
 * row horizontally from the left edge in a staggered cascade, making incoming data batches
 * immediately legible as a directional sweep.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_X = -104; // px horizontal offset before each row slides into alignment
const ROW_DURATION = 0.72; // seconds for a single table row to settle
const ROW_STAGGER = 0.165; // seconds between successive rows entering
const START_DELAY = 0.04; // seconds before the first row begins moving
const EASE = 'power3.out'; // arrival curve for each row
// ---------------------------------------------------------------------------------------------

const BOOKS = {
  equities: {
    label: 'Core Equities',
    total: '$48.6M',
    rows: [
      ['ASML', 'ASML Holding NV', 'Semiconductors', '$8,420,000', 17.3, '+2.14%'],
      ['MSFT', 'Microsoft Corp', 'Cloud Systems', '$7,650,000', 15.7, '+1.08%'],
      ['NVO', 'Novo Nordisk A/S', 'Biopharma', '$6,890,000', 14.2, '+0.64%'],
      ['LIN', 'Linde Industrial plc', 'Materials', '$6,140,000', 12.6, '-0.38%'],
      ['SPGI', 'S&P Global Ratings', 'Data Infra', '$5,720,000', 11.8, '+1.42%'],
      ['COST', 'Costco Wholesale', 'Consumer', '$5,110,000', 10.5, '+0.91%'],
      ['SIE', 'Siemens Energy AG', 'Grid Systems', '$4,590,000', 9.4, '-0.72%'],
      ['MC', 'LVMH Moet Hennessy', 'Luxury Goods', '$4,080,000', 8.5, '+0.47%'],
    ],
  },
  macro: {
    label: 'Macro & Rates',
    total: '$62.4M',
    rows: [
      ['UST10', 'US Treasury 10Y Note', 'Sovereign', '$12,840,000', 20.6, '+0.52%'],
      ['BUND', 'German 10Y Bund Fut', 'Euro Rates', '$10,120,000', 16.2, '+0.31%'],
      ['XAU', 'Allocated Gold Bullion', 'Commodities', '$8,960,000', 14.4, '+1.85%'],
      ['TIPS', 'US 5Y Inflation-Linked', 'Real Yield', '$7,820,000', 12.5, '+0.24%'],
      ['JGB', 'Japan 10Y Swap Spread', 'Asia Rates', '$6,640,000', 10.6, '-0.49%'],
      ['EURFX', 'EUR / USD Forward 3M', 'G10 FX', '$5,910,000', 9.5, '+0.68%'],
      ['COPR', 'LME Copper Grade A', 'Industrial', '$5,380,000', 8.6, '-1.12%'],
      ['UKT', 'UK Gilt 2034 Strip', 'Sterling', '$4,730,000', 7.6, '+0.19%'],
    ],
  },
  credit: {
    label: 'Global Credit',
    total: '$34.2M',
    rows: [
      ['IGEU', 'Euro IG Senior Index', 'Investment Grade', '$7,140,000', 20.9, '+0.41%'],
      ['USHY', 'US Short Duration HY', 'High Yield', '$5,880,000', 17.2, '+0.76%'],
      ['CLO3', 'AAA CLO Tranche 2029', 'Structured', '$5,120,000', 15.0, '+0.18%'],
      ['AT1', 'Nordic Bank Tier-1', 'Subordinated', '$4,290,000', 12.5, '-0.34%'],
      ['EMHC', 'EM Hard Currency Sov', 'Emerging', '$3,740,000', 10.9, '+0.95%'],
      ['GRNB', 'EU Green Utility 2032', 'ESG Senior', '$3,160,000', 9.2, '+0.29%'],
      ['CMBS', 'Logistics Warehouse A', 'Securitized', '$2,690,000', 7.9, '-0.21%'],
      ['CVTB', 'Global Tech Convert', 'Hybrid', '$2,180,000', 6.4, '+1.33%'],
    ],
  },
};

const tbody = document.querySelector('[data-tbody]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const bookLabel = document.querySelector('[data-book-label]');
const bookTotal = document.querySelector('[data-book-total]');
const bookCount = document.querySelector('[data-book-count]');

let activeTween = null;

function renderBook(key, animate) {
  if (activeTween) activeTween.kill();

  const book = BOOKS[key];
  bookLabel.textContent = book.label;
  bookTotal.textContent = book.total;
  bookCount.textContent = `${book.rows.length} active`;

  tabs.forEach((tab) => {
    const selected = tab.dataset.tab === key;
    tab.classList.toggle('is-active', selected);
    tab.setAttribute('aria-selected', String(selected));
  });

  tbody.innerHTML = book.rows
    .map(([ticker, name, sector, value, weight, delta]) => {
      const up = delta.startsWith('+');
      return (
        '<tr>' +
        `<td><span class="ticker">${ticker}</span></td>` +
        `<td class="name">${name}</td>` +
        `<td class="sector">${sector}</td>` +
        `<td class="num">${value}</td>` +
        `<td><div class="weight-cell"><div class="weight-bar"><div class="weight-fill" style="width:${weight * 4.2}%"></div></div><span class="weight-val">${weight.toFixed(1)}%</span></div></td>` +
        `<td class="delta ${up ? 'up' : 'down'}">${delta}</td>` +
        '</tr>'
      );
    })
    .join('');

  if (!animate) return;

  const rows = [...tbody.querySelectorAll('tr')];
  activeTween = gsap.fromTo(
    rows,
    { x: SLIDE_X, opacity: 0 },
    {
      x: 0,
      opacity: 1,
      duration: ROW_DURATION,
      stagger: ROW_STAGGER,
      delay: START_DELAY,
      ease: EASE,
      clearProps: 'transform',
    },
  );
}

renderBook('equities', false);

tabs.forEach((tab) => {
  tab.addEventListener('click', () => renderBook(tab.dataset.tab, true));
});
