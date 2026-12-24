// Second, stricter probe of the gate's Chromium, on a page served the way a pattern page is
// (127.0.0.1:4174, a secure context): a rule counts as supported when a stylesheet keeps it.
// Read-only.   node probe-platform2.mjs
import { BROWSER_ARGS, launchChromium, load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const rules = [
  ['@starting-style', '@starting-style { div { opacity: 0 } }'], ['@container scroll-state', '@container scroll-state(scrollable: top) { div { color: red } }'],
  ['@container scroll-state(stuck)', '@container scroll-state(stuck: top) { div { color: red } }'], ['@scope', '@scope (div) to (p) { span { color: red } }'],
  ['@view-transition', '@view-transition { navigation: auto }'], ['@function', '@function --f(--x) { result: calc(var(--x) * 2) }'],
  ['@property', '@property --x { syntax: "<angle>"; inherits: false; initial-value: 0deg }'], ['@container style()', '@container style(--on: true) { div { color: red } }'],
  ['@layer', '@layer a { div { color: red } }'], ['nesting', 'div { &:hover { color: red } }'], ['nesting @media inside', 'div { @media (width > 1px) { color: red } }'],
  ['::scroll-button', 'div::scroll-button(left) { content: "" }'], ['::scroll-marker', 'div::scroll-marker { content: "" }'], ['::scrollbar', 'div::scrollbar { background: red }'],
  ['::view-transition-group()', '::view-transition-group(pack) { animation: x 1s }'], ['::details-content', 'details::details-content { height: 0 }'],
  ['::picker(select)', 'select::picker(select) { appearance: base-select }'], ['::checkmark', 'input::checkmark { content: "" }'],
  [':target-current', ':target-current { color: red }'], [':has-slotted', ':has-slotted(p) { color: red }'], ['::view-transition-old(child)', '::view-transition-old(child) { animation: x 1s }'],
  ['corner-shape keyframes', '@keyframes k { from { corner-shape: squircle } to { corner-shape: scoop } }'], ['@starting-style dialog', '@starting-style { dialog[open] { opacity: 0 } }'],
  ['individual transforms', 'div { rotate: 45deg; scale: 2; translate: 1px 2px }'], ['overflow-clip-margin', 'div { overflow: clip; overflow-clip-margin: 10px }'],
  ['text-box', 'div { text-box: trim-both cap alphabetic }'], ['field-sizing', 'textarea { field-sizing: content }'], ['interpolate-size', 'div { interpolate-size: allow-keywords }'],
  ['calc-size', 'div { height: calc-size(auto, size) }'], ['attr() typed', 'div { width: attr(data-w type(<length>), 100px) }'],
  ['shape()', 'div { clip-path: shape(from 0 0, curve to 100px 0 with 50px 0, curve to 100px 100px with 100px 50px) }'],
  ['anchor positioning', 'div { anchor-name: --a } #b { position-anchor: --a; top: anchor(--a bottom); position-try-fallbacks: flip-block }'],
  ['position: anchor-center', '#b { position: anchor-center }'], ['anchor-size()', '#b { width: anchor-size(--a width) }'], ['@position-try', '@position-try --p { top: anchor(--a bottom) }'],
  ['sibling-index()', 'div { order: sibling-index() }'], ['sibling-count()', 'div { flex: sibling-count() }'], ['scroll-marker-group', '#c { scroll-marker-group: after }'],
  ['base-select', 'select, select::picker(select) { appearance: base-select }'], ['timeline-scope', 'div { timeline-scope: --tl }'],
  ['reading-flow', 'div { reading-flow: normal }'], ['reading-order', 'div { reading-order: 2 }'], ['text-spacing-trim', 'div { text-spacing-trim: space-first }'],
  ['string-set', 'div { string-set: h content() }'], ['content: string()', 'div { content: string(h) }'], ['target-counter()', 'a::after { content: target-counter(attr(href), chapter) }'],
  ['hanging-punctuation', 'div { hanging-punctuation: first }'], ['align-trim', 'div { align-trim: start }'], ['wrap-style', 'div { wrap-style: balance }'],
  ['animation-timeline: scroll()', 'div { animation-timeline: scroll() }'], ['animation-timeline: view()', 'div { animation-timeline: view() }'], ['animation-range', 'div { animation-range: entry 0% cover 50% }'],
  ['linear()', 'div { animation-timing-function: linear(0, 0.5 50%, 1) }'], ['round()', 'div { width: round(up, 10.5px, 1px) }'], ['scroll-snap-type', 'div { scroll-snap-type: x mandatory }'],
  ['scroll-snap-stop', 'div { scroll-snap-stop: always }'], ['transition-behavior', 'div { transition-behavior: allow-discrete }'], ['@starting-style + allow-discrete', '@starting-style { div { opacity: 0 } } div { transition: opacity 1s, display 1s allow-discrete }'],
  ['view-transition-class', 'div { view-transition-class: card }'], ['corner-shape bevel', 'div { corner-shape: bevel }'], ['corner-shape round/notch', 'div { corner-shape: round } div { corner-shape: notch }'],
  ['superellipse()', 'div { corner-shape: superellipse(2) }'], ['squircle()', 'div { corner-shape: squircle }'], ['corner-shape per corner', 'div { corner-shape: scoop round bevel squircle }'],
  ['color-mix()', 'div { color: color-mix(in oklch, red, blue) }'], ['relative color', 'div { color: oklch(from red calc(l + 0.1) c h) }'], ['light-dark()', 'div { color: light-dark(white, black) }'],
  ['oklch()', 'div { color: oklch(50% 0.1 200) }'], ['color(display-p3)', 'div { color: color(display-p3 1 0 0) }'], ['@media (prefers-reduced-transparency)', '@media (prefers-reduced-transparency) { div { color: red } }'],
  ['@media (prefers-contrast)', '@media (prefers-contrast) { div { color: red } }'], ['@media (scripting: enabled)', '@media (scripting: enabled) { div { color: red } }'], ['@media (update: slow)', '@media (update: slow) { div { color: red } }'],
  ['@media (dynamic-range: high)', '@media (dynamic-range: high) { div { color: red } }'], ['@media (color-gamut: p3)', '@media (color-gamut: p3) { div { color: red } }'], ['@media (inverted-colors)', '@media (inverted-colors: inverted) { div { color: red } }'],
  ['@media (horizontal-viewport-segments)', '@media (horizontal-viewport-segments: 2) { div { color: red } }'], ['@media (prefers-reduced-data)', '@media (prefers-reduced-data) { div { color: red } }'], ['@media (nav-controls)', '@media (nav-controls: when-available) { div { color: red } }'],
  ['text-wrap: balance', 'div { text-wrap: balance }'], ['text-wrap: pretty', 'div { text-wrap: pretty }'], ['text-wrap: stable', 'div { text-wrap: stable }'], ['zoom transition', '@keyframes z { from { zoom: 1 } to { zoom: 2 } }'],
  ['scrollbar-width', 'div { scrollbar-width: thin }'], ['scrollbar-color', 'div { scrollbar-color: red blue }'], ['scrollbar-gutter', 'div { scrollbar-gutter: stable }'],
  ['@supports selector(:scroll-button)', '@supports selector(:scroll-button) { div { color: red } }'], ['::scroll-marker-group', 'div::scroll-marker-group { display: flex }'],
  ['::view-transition-image-pair', '::view-transition-image-pair(root) { isolation: auto }'], ['::view-transition (new) filter', '::view-transition-new(root) { filter: blur(4px) }'],
  ['@keyframes on ::view-transition-group(root)', '@keyframes v { from { transform: scale(0) } } ::view-transition-group(root) { animation: v 1s }'], ['content-visibility', 'div { content-visibility: auto; contain-intrinsic-size: auto 500px }'],
  ['offset-path', 'div { offset-path: path("M 0 0 L 100 100"); offset-distance: 50% }'], ['d: path()', 'path { d: path("M 0 0 L 100 100") }'], ['@keyframes d', '@keyframes p { from { d: path("M0 0 L10 10") } to { d: path("M0 0 L20 20") } }'],
  ['clip-path rect() to circle()', '@keyframes c { from { clip-path: rect(0 0 100% 100% round 0) } to { clip-path: circle(50%) } }'], ['clip-path xywh()', 'div { clip-path: xywh(0 0 100% 100% round 10px) }'],
  ['mask-composite', 'div { mask-composite: subtract, add }'], ['mask-mode: luminance', 'div { mask-mode: luminance }'], ['mask-type', 'div { mask-type: luminance }'],
  ['backdrop-filter', 'div { backdrop-filter: blur(4px) saturate(1.2) }'], ['filter: url()', 'div { filter: url(#f) }'], ['mix-blend-mode: plus-lighter', 'div { mix-blend-mode: plus-lighter }'],
  ['font-variation-settings keyframes', '@keyframes w { from { font-variation-settings: "wght" 200, "wdth" 75 } to { font-variation-settings: "wght" 900, "wdth" 125 } }'],
  ['font-optical-sizing', 'div { font-optical-sizing: none }'], ['font-palette', 'div { font-palette: dark }'], ['font-feature-settings keyframes', '@keyframes f { from { font-feature-settings: "ss01" 0 } to { font-feature-settings: "ss01" 1 } }'],
  ['text-emphasis', 'div { text-emphasis: filled circle }'], ['text-decoration-thickness', 'div { text-decoration: underline; text-decoration-thickness: 10%; text-underline-offset: 2px }'],
  ['background-clip: text', 'div { background-clip: text; color: transparent }'], ['background-clip: border-area', 'div { background-clip: border-area }'], ['border-shape', 'div { border-shape: round }'],
  ['@container size queries', '@container (min-width: 10px) { div { color: red } }'], ['@container scroll-state + size', '@container scroll-state(stuck: top) and (min-width: 10px) { div { color: red } }'],
  ['text-box edge cap', 'div { text-box-trim: trim-both; text-box-edge: cap alphabetic }'], ['lh units', 'div { line-height: 1lh; margin: 1rlh 1cqw }'],
  ['interp on ::before', '@keyframes b { from { width: 0 } } div::before { animation: b 1s }'], ['scroll-timeline shorthand', 'div { scroll-timeline: --t x }'], ['scroll-timeline-axis', 'div { scroll-timeline-name: --t }'],
  ['animation-composition', 'div { animation-composition: add }'], ['animation-fill-mode backwards', 'div { animation: x 1s backwards }'], ['translate individual in keyframes', '@keyframes t { to { translate: 10px 0 } }'],
  ['@register? (expected no)', '@register { }'], ['unknown at-rule control', '@foo-bar { div { color: red } }'], ['bad declaration control', 'div { colr: redd }'],
];
const js = [
  ['isSecureContext', 'window.isSecureContext'], ['navigator.gpu', '!!navigator.gpu'], ['AudioWorklet', 'typeof AudioWorklet === "function"'], ['CSS.paintWorklet', '!!(CSS && CSS.paintWorklet)'],
  ['getCoalescedEvents', 'typeof PointerEvent.prototype.getCoalescedEvents === "function"'], ['getPredictedEvents', 'typeof PointerEvent.prototype.getPredictedEvents === "function"'],
  ['ctx.letterSpacing', 'typeof CanvasRenderingContext2D.prototype.letterSpacing !== "undefined"'], ['ctx.fontStretch', 'typeof CanvasRenderingContext2D.prototype.fontStretch !== "undefined"'],
  ['ctx.fontKerning', 'typeof CanvasRenderingContext2D.prototype.fontKerning !== "undefined"'], ['ctx.textRendering', 'typeof CanvasRenderingContext2D.prototype.textRendering !== "undefined"'],
  ['ctx.wordSpacing', 'typeof CanvasRenderingContext2D.prototype.wordSpacing !== "undefined"'], ['ctx.textLetterSpacing', 'typeof CanvasRenderingContext2D.prototype.textLetterSpacing !== "undefined"'],
  ['navigator.scheduling.yield', '!!(navigator.scheduling && navigator.scheduling.yield)'], ['Animation.progress', '"progress" in Animation.prototype'],
  ['document.parseHTML', 'typeof document.parseHTML === "function"'], ['VideoDecoder', 'typeof VideoDecoder !== "undefined"'], ['documentPictureInPicture', '!!window.documentPictureInPicture'],
  ['navigator.virtualKeyboard', '!!navigator.virtualKeyboard'], ['navigator.keyboard', '!!navigator.keyboard'], ['EyeDropper', 'typeof EyeDropper !== "undefined"'],
  ['navigator.computePressure', '!!navigator.computePressure'], ['Element.moveBefore', 'typeof Element.prototype.moveBefore === "function"'], ['document.startViewTransition', 'typeof document.startViewTransition === "function"'],
  ['CSSNumericValue (typed om)', '!!window.CSSNumericValue'], ['OffscreenCanvas 2d', 'typeof OffscreenCanvas === "function" && !!new OffscreenCanvas(8, 8).getContext("2d")'], ['requestVideoFrameCallback', 'typeof HTMLVideoElement.prototype.requestVideoFrameCallback === "function"'],
  ['onscrollsnapchange', '"onscrollsnapchange" in window'], ['onscrollsnapchanging', '"onscrollsnapchanging" in window'], ['onscrollend', '"onscrollend" in window'], ['window.navigation', '!!window.navigation'], ['onpagereveal', '"onpagereveal" in window'],
  ['CSSUnitValue parse', '!!(CSS && CSS.px && CSSNumericValue.parse && CSSNumericValue.parse("12px"))'], ['element.animate on ::before', 'typeof document.documentElement.animate === "function"'],
  ['ResizeObserver', 'typeof ResizeObserver === "function"'], ['Intl.Segmenter', 'typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"'], ['speechSynthesis.getVoices', 'typeof speechSynthesis !== "undefined" && speechSynthesis.getVoices().length >= 0'],
  ['navigator.userAgent', 'navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] || "no match"'],
];
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
console.log('chromium', browser.version());
const page = await browser.newPage();
await page.goto('http://127.0.0.1:4174/', { waitUntil: 'domcontentloaded' });
const out = await page.evaluate(({ rules, js }) => {
  const res = [];
  for (const [name, text] of rules) {
    const style = document.createElement('style');
    style.textContent = text;
    document.head.append(style);
    res.push(`${style.sheet.cssRules.length === 1 ? 'ok' : 'NO'} ${name}`);
    style.remove();
  }
  for (const [name, expr] of js) {
    let value;
    try { value = Function(`return (${expr})`)(); } catch { value = false; }
    res.push(`${value === true ? 'ok' : value === false ? 'NO' : 'val'} ${name}${typeof value === 'string' ? ': ' + value : ''}`);
  }
  return res;
}, { rules, js });
await browser.close();
console.log(out.join('; '));
