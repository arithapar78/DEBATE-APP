import type { Sheet } from '../db'
import { uid } from './util'
export const blankRow = (depth = 0) => ({ id: uid(), depth, cells: {} as Sheet['rows'][number]['cells'] })
export const blankSheet = (name: string): Sheet => ({ id: uid(), name, rows: Array.from({ length: 8 }, () => blankRow()) })
/**
 * "Dropped" = the other side has since spoken somewhere on this sheet in a speech that could answer,
 * but wrote nothing on this argument's line. Second constructive (column 1) cannot answer column 0.
 */
export function droppedCells(sheet: Sheet, sides: string[]): Set<string> {
  const spoke = new Set<number>()
  for (const r of sheet.rows) for (const [k, c] of Object.entries(r.cells)) if (c.text.trim()) spoke.add(+k)
  const out = new Set<string>()
  for (const r of sheet.rows) {
    const filled = Object.entries(r.cells).filter(([, c]) => c.text.trim()).map(([k]) => +k).sort((a, b) => a - b)
    const last = filled.pop()
    if (last === undefined) continue
    if ([...spoke].some(j => j > last && j >= 2 && sides[j] !== sides[last])) out.add(`${r.id}:${last}`)
  }
  return out
}
export function parseShorthand(s: string) {
  return new Map(s.split('\n').map(l => l.split('=')).filter(p => p.length === 2 && p[0].trim()).map(([k, v]) => [k.trim().toLowerCase(), v.trim()]))
}
/** Expand the word just finished (the caller passes text ending in a space). */
export function expand(text: string, map: Map<string, string>) {
  return text.replace(/(^|\s)(\S+) $/, (all, lead, word) => (map.has(word.toLowerCase()) ? `${lead}${map.get(word.toLowerCase())} ` : all))
}
