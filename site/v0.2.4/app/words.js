/* words.js: the language of the page, English or Portuguese (Issues__Send #1129). The words stand in the code in English; pt.js has the Portuguese of each.
 * The address says which: ?lang=pt or ?lang=en. Without it, the first language of the browser that is one of the two. Nothing is kept. */
import { PT } from './pt.js'
const asked = new URLSearchParams(location.search).get('lang'), first = (navigator.languages ?? [navigator.language]).map(l => l.slice(0, 2).toLowerCase()).find(l => l === 'pt' || l === 'en')
export const lang = asked === 'pt' || asked === 'en' ? asked : first ?? 'en'

/** The words in the language of the page. Each {} is one of the values, in order; a value is never translated. */
export const t = (words, ...values) => { let i = 0; const said = lang === 'pt' && Object.hasOwn(PT, words) ? PT[words] : words; return values.length ? said.replace(/\{\}/g, () => String(values[i++])) : said }

/** Text that is on the page already (the bar, the markup of the controls): each piece that pt.js knows is written again. Only for our own words, never where a person's words stand. */
export function translate(root) {
    if (lang !== 'pt') return
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) { const n = texts.currentNode, words = n.data.trim(); if (Object.hasOwn(PT, words)) n.data = n.data.replace(words, () => PT[words]) }
    for (const el of root.querySelectorAll('[title], [placeholder], [aria-label]')) for (const a of ['title', 'placeholder', 'aria-label']) if (Object.hasOwn(PT, el.getAttribute(a) ?? '')) el.setAttribute(a, PT[el.getAttribute(a)])
}

/** The address of this page in the other language, with what else the address said. */
export function otherLanguage() { const u = new URLSearchParams(location.search); u.set('lang', lang === 'pt' ? 'en' : 'pt'); return `./?${u}` }
