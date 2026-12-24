import Dexie, { type Table } from 'dexie'
import type { Side, SpeechId } from './lib/pf'
import type { JudgeType, Level } from './lib/judge'
import { uid } from './lib/util'
import { fingerprint, type ParsedCard } from './lib/cards'

export interface Base { id: string; updated: number }
export interface Card extends Base { tag: string; cite: string; author: string; date: string; source: string; quals: string; url: string; body: string; folder: string; tags: string; side: '' | Side; resolution: string; origin: string; favorite: number; archived: number; fp: string }
export interface Doc extends Base { kind: 'case' | 'block' | 'speech'; title: string; side: Side; html: string; category: string; against: string }
export interface Version extends Base { ref: string; title: string; html: string }
export interface Cell { text: string; status?: '' | 'extended' | 'turned' | 'dropped' | 'kicked'; evidence?: string }
export interface Sheet { id: string; name: string; rows: { id: string; depth: number; cells: Record<number, Cell> }[] }
export interface Flow extends Base { title: string; first: Side; sheets: Sheet[]; notes: string }
export interface Judged { ballot: 'you' | 'opponent'; speaks: number; score: number; rfd: string; rubric: { name: string; score: number; note: string }[]; strengths: { point: string; quote: string }[]; fixes: { point: string; quote: string; rewrite: string }[]; dropped: string[]; nextDrill: string }
export interface Practice extends Base { kind: 'speech' | 'crossfire' | 'rep' | 'review' | 'game'; title: string; speech: SpeechId | ''; side: Side; judge: JudgeType; level: Level; transcript: string; seconds: number; result?: Judged; score: number; xp: number; audio?: Blob }
export interface Tournament extends Base { name: string; date: string; url: string; notes: string; entries: string }
export interface Judge extends Base { name: string; tournament: string; url: string; paradigm: string; summary: string }
export interface Task extends Base { text: string; done: number; kind: 'checklist' | 'idea' }
export interface Review extends Base { title: string; html: string }

class DB extends Dexie {
  cards!: Table<Card, string>; docs!: Table<Doc, string>; versions!: Table<Version, string>; flows!: Table<Flow, string>
  practice!: Table<Practice, string>; tournaments!: Table<Tournament, string>; judges!: Table<Judge, string>; tasks!: Table<Task, string>; reviews!: Table<Review, string>
  constructor() {
    super('outweigh')
    this.version(1).stores({ cards: 'id,updated,fp,folder,archived', docs: 'id,updated,kind', versions: 'id,ref,updated', flows: 'id,updated', practice: 'id,updated,kind', tournaments: 'id,date', judges: 'id,updated', tasks: 'id,kind', reviews: 'id,updated' })
  }
}
export const db = new DB()
export const TABLES = ['cards', 'docs', 'versions', 'flows', 'practice', 'tournaments', 'judges', 'tasks', 'reviews'] as const

export const newCard = (p: Partial<Card> = {}): Card => {
  const c: Card = { id: uid(), updated: Date.now(), tag: '', cite: '', author: '', date: '', source: '', quals: '', url: '', body: '', folder: '', tags: '', side: '', resolution: '', origin: 'manual', favorite: 0, archived: 0, fp: '', ...p }
  c.fp = fingerprint(c.body, c.tag); return c
}
/** Save cards, skipping exact duplicates (same evidence text). */
export async function addCards(cards: Card[]) {
  let added = 0, dupes = 0
  await db.transaction('rw', db.cards, async () => {
    for (const c of cards) {
      if (c.fp && (await db.cards.where('fp').equals(c.fp).count())) dupes++
      else { await db.cards.put(c); added++ }
    }
  })
  return { added, dupes }
}
export const fromParsed = (p: ParsedCard[], extra: Partial<Card>) => p.filter(c => c.body).map(c => newCard({ tag: c.tag, cite: c.cite, body: c.body, tags: c.section, url: /https?:\/\/[^\s<>)\]"]+/.exec(c.cite)?.[0] ?? '', ...extra }))
export async function saveVersion(ref: string, title: string, html: string) {
  const last = (await db.versions.where('ref').equals(ref).sortBy('updated')).pop()
  if (last?.html === html) return
  await db.versions.put({ id: uid(), ref, title, html, updated: Date.now() })
  const all = await db.versions.where('ref').equals(ref).sortBy('updated')
  if (all.length > 40) await db.versions.bulkDelete(all.slice(0, all.length - 40).map(v => v.id))
}
