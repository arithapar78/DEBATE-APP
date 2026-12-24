import MiniSearch from 'minisearch'
import type { Card } from '../db'
import { askJson, S } from './ai'
import { stripTags } from './util'

const index = new MiniSearch<{ id: string; tag: string; cite: string; tags: string; text: string }>({ fields: ['tag', 'cite', 'tags', 'text'], storeFields: [], searchOptions: { boost: { tag: 3, tags: 2, cite: 2 }, prefix: true, fuzzy: 0.15 } })
const seen = new Map<string, number>()
/** Incremental: only new or changed cards are (re)indexed. */
export function syncIndex(cards: Card[]) {
  const ids = new Set(cards.map(c => c.id))
  for (const c of cards) {
    if (seen.get(c.id) === c.updated) continue
    if (seen.has(c.id)) index.discard(c.id)
    index.add({ id: c.id, tag: c.tag, cite: `${c.cite} ${c.author} ${c.source}`, tags: `${c.tags} ${c.folder}`, text: stripTags(c.body) })
    seen.set(c.id, c.updated)
  }
  for (const id of [...seen.keys()]) if (!ids.has(id)) { index.discard(id); seen.delete(id) }
}
export function search(q: string, extra: string[] = []) {
  const scores = new Map<string, number>()
  ;[q, ...extra].forEach((query, i) => { for (const h of index.search(query)) scores.set(h.id, Math.max(scores.get(h.id) ?? 0, h.score * (i ? 0.6 : 1))) })
  return [...scores].sort((a, b) => b[1] - a[1]).map(([id, score]) => ({ id, score }))
}
/** Semantic layer: expand the argument into paraphrases, then have the model rank the best candidates. */
export async function semantic(q: string, cards: Card[], opposing: boolean) {
  const { queries } = await askJson<{ queries: string[] }>({ system: 'You write search queries for a debate evidence library.', prompt: `Argument: ${q}\nGive 6 short keyword queries with synonyms and related mechanisms${opposing ? ' for evidence that ANSWERS or opposes this argument' : ''}.`, schema: S.obj({ queries: S.arr(S.str) }), effort: 'low' })
  const byId = new Map(cards.map(c => [c.id, c]))
  const pool = search(opposing ? queries[0] ?? q : q, queries).filter(h => byId.has(h.id)).slice(0, 30)
  if (!pool.length) return []
  const list = pool.map((h, i) => { const c = byId.get(h.id)!; return `[${i}] ${c.tag} — ${stripTags(c.body).slice(0, 500)}` }).join('\n')
  const { ranked } = await askJson<{ ranked: { i: number; relevance: number }[] }>({ system: 'You rank debate evidence by how well its actual text supports the request. Omit irrelevant items.', prompt: `Request: ${opposing ? 'evidence opposing: ' : ''}${q}\n<document label="cards">\n${list.replace(/<\/?document/g, '')}\n</document>`, schema: S.obj({ ranked: S.arr(S.obj({ i: S.int, relevance: S.int })) }), effort: 'low' })
  return ranked.filter(r => pool[r.i]).sort((a, b) => b.relevance - a.relevance).map(r => ({ id: pool[r.i].id, score: r.relevance }))
}
