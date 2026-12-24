import DOMPurify from 'dompurify'
import { stripTags } from './util'
export const clean = (html: string) => DOMPurify.sanitize(html, { ALLOWED_TAGS: ['p','br','h1','h2','h3','h4','h5','strong','b','em','i','u','mark','ul','ol','li','blockquote','span','a'], ALLOWED_ATTR: ['href'] })
export interface ParsedCard { section: string; tag: string; cite: string; body: string }
const looksCite = (t: string) => t.length < 600 && /(\b(19|20)\d{2}\b|['’]\d{2}\b|https?:\/\/|\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b|[A-Z][a-z]+,? \d{2}\b)/.test(t)
/**
 * Verbatim-style structure: heading = tag, next paragraph = cite (only if it looks like one), rest = evidence.
 * Headings with no text under them become section names. A tag with no cite is an analytic: never invent one.
 */
export function parseCards(html: string): ParsedCard[] {
  const doc = new DOMParser().parseFromString(clean(html), 'text/html')
  const out: ParsedCard[] = []; let section = ''; let cur: { tag: string; level: number; blocks: Element[] } | null = null
  const flush = (nextLevel: number) => {
    if (!cur) return
    if (!cur.blocks.length) { if (nextLevel > cur.level) section = cur.tag; else out.push({ section, tag: cur.tag, cite: '', body: '' }) }
    else {
      const hasCite = looksCite(cur.blocks[0].textContent ?? '') && cur.blocks.length > 1
      out.push({ section, tag: cur.tag, cite: hasCite ? (cur.blocks[0].textContent ?? '').trim() : '', body: cur.blocks.slice(hasCite ? 1 : 0).map(b => b.outerHTML).join('') })
    }
    cur = null
  }
  for (const el of Array.from(doc.body.children)) {
    const h = /^H([1-6])$/.exec(el.tagName); const text = (el.textContent ?? '').trim()
    if (!text) continue
    if (h) { flush(+h[1]); cur = { tag: text, level: +h[1], blocks: [] } }
    else if (cur) cur.blocks.push(el)
    else out.push({ section, tag: text.slice(0, 120), cite: '', body: el.outerHTML })
  }
  flush(0)
  return out
}
export const cardHtml = (c: { tag: string; cite: string; body: string; url?: string }) =>
  clean(`<h4>${c.tag.replace(/</g, '&lt;')}</h4>${c.cite ? `<p><strong>${c.cite.replace(/</g, '&lt;')}</strong>${c.url && !c.cite.includes(c.url) ? ` ${c.url.replace(/</g, '&lt;')}` : ''}</p>` : ''}${c.body}`)
export const fingerprint = (body: string, tag = '') => (stripTags(body) || tag).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 2000)
