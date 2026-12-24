import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { breakTable, needed } from '../../src/lib/breaks'
import { firstRound, playOut, seed, seedOrder } from '../../src/lib/bracket'
import { newClock, pause, remaining, start } from '../../src/lib/timer'
import { parseCards, cardHtml, fingerprint } from '../../src/lib/cards'
import { blankSheet, droppedCells, expand, parseShorthand } from '../../src/lib/flow'
import { columns } from '../../src/lib/pf'
import { level, streak, verifiedQuote, xpFor } from '../../src/lib/judge'
import { addCards, db, fromParsed, saveVersion } from '../../src/db'
import { search, syncIndex } from '../../src/lib/search'
import { htmlToDocx, fileToHtml } from '../../src/lib/files'

describe('break math', () => {
  const rows = breakTable(64, 6, 16)
  it('follows the binomial', () => { expect(rows[0].expected).toBe(1); expect(rows[1].expected).toBe(6); expect(rows[2].cumulative).toBe(22) })
  it('guarantees only what total wins allow', () => {
    expect(rows.find(r => r.wins === 6)!.maxPossible).toBe(32)
    expect(breakTable(64, 6, 32).find(r => r.wins === 6)!.status).toBe('guaranteed')
    for (const r of rows) if (r.status === 'guaranteed') expect(r.maxPossible).toBeLessThanOrEqual(16)
  })
  it('reports remaining wins', () => { expect(needed(rows, 3, 0, 6).likely).toBe(2); expect(needed(rows, 0, 5, 6).bubble).toBeNull() })
})
describe('brackets', () => {
  const e = (name: string, school: string, wins: number) => ({ name, school, wins, speaks: 0 })
  it('uses standard seeding', () => { expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]) })
  it('gives byes to top seeds and advances them', () => {
    const r1 = firstRound(seed([e('c', 'z', 4), e('a', 'x', 6), e('b', 'y', 5)]), false)
    expect(r1[0]).toEqual([expect.objectContaining({ name: 'a' }), null])
    expect(playOut(r1, {})[1][0][0]?.name).toBe('a')
  })
  it('avoids same-school openers', () => {
    const r1 = firstRound([e('1', 'A', 6), e('2', 'B', 5), e('3', 'C', 4), e('4', 'A', 3)], true)
    expect(r1.every(([a, b]) => !a || !b || a.school !== b.school)).toBe(true)
  })
})
describe('timer', () => {
  it('derives time from timestamps, not ticks', () => {
    const c = start(newClock(240000), 1000)
    expect(remaining(c, 101000)).toBe(140000)
    const p = pause(c, 101000); expect(remaining(p, 999999)).toBe(140000)
  })
})
const BLOCKFILE = '<h2>A2: Prices</h2><h4>NL – rivals match</h4><p>Smith 24, economist, https://example.org/a</p><p>Prices <u>fell only one percent</u> overall.</p><h4>Analytic: no timeframe</h4>'
describe('evidence', () => {
  it('extracts cards without inventing citations', () => {
    const c = parseCards(BLOCKFILE)
    expect(c[0]).toMatchObject({ section: 'A2: Prices', tag: 'NL – rivals match', cite: 'Smith 24, economist, https://example.org/a' })
    expect(c[0].body).toContain('<u>fell only one percent</u>')
    expect(c[1].cite).toBe('')
  })
  it('strips scripts from imports', () => { expect(cardHtml({ tag: '<img src=x onerror=1>', cite: '', body: '<p onclick="x()">a<script>1</script></p>' })).not.toMatch(/<img|<script|onclick/) })
  it('imports, dedupes, searches and versions', async () => {
    const cards = fromParsed(parseCards(BLOCKFILE), { origin: 't' })
    expect(await addCards(cards)).toEqual({ added: 1, dupes: 0 })
    expect((await addCards(fromParsed(parseCards(BLOCKFILE), {}))).dupes).toBe(1)
    syncIndex(await db.cards.toArray())
    expect(search('prices fell')[0].id).toBe(cards[0].id)
    expect(cards[0].url).toBe('https://example.org/a')
    await saveVersion('d', 't', 'a'); await saveVersion('d', 't', 'a'); await saveVersion('d', 't', 'b')
    expect(await db.versions.count()).toBe(2)
    expect(fingerprint('<p>A b.</p>')).toBe('ab')
  })
  it('exports DOCX that imports back with structure', async () => {
    const blob = await htmlToDocx('t', BLOCKFILE)
    const buf = Buffer.from(await blob.arrayBuffer())
    const mammoth = (await import('mammoth')).default
    const html = (await mammoth.convertToHtml({ buffer: buf }, { styleMap: ['u => u'] })).value
    expect(parseCards(html)[0].tag).toBe('NL – rivals match')
    expect(html).toContain('<u>fell only one percent</u>')
    await expect(fileToHtml(new File(['x'], 'x.exe'))).rejects.toThrow('Supported')
  })
})
describe('flow', () => {
  const sides = columns('pro').map(c => c.side)
  it('orders PF speeches by first speaker', () => { expect(columns('con')[0].label).toBe('Con Constructive'); expect(columns('pro')).toHaveLength(8) })
  it('flags drops only once the other side has had a chance', () => {
    const s = blankSheet('x'); const [a, b] = s.rows
    a.cells = { 0: { text: 'C1' } }
    s.rows[2].cells = { 1: { text: 'their case' } }
    expect(droppedCells(s, sides).has(`${a.id}:0`)).toBe(false)
    b.cells = { 3: { text: 'rebuttal elsewhere' } }
    expect(droppedCells(s, sides).has(`${a.id}:0`)).toBe(true)
    a.cells[3] = { text: 'NL' }
    expect(droppedCells(s, sides).has(`${a.id}:0`)).toBe(false)
  })
  it('expands shorthand', () => { expect(expand('they say nl ', parseShorthand('nl=no link'))).toBe('they say no link ') })
})
describe('gamification and judging guards', () => {
  it('levels and XP', () => { expect(level(0)).toBe(1); expect(level(400)).toBe(3); expect(xpFor(80, 'toc')).toBe(128) })
  it('counts streaks', () => { expect(streak(['2026-01-01', '2026-01-02'], '2026-01-03')).toBe(2); expect(streak(['2026-01-01'], '2026-01-03')).toBe(0) })
  it('rejects quotes the debater never said', () => { expect(verifiedQuote('trade prevents war', 'So, trade prevents war!')).toBeTruthy(); expect(verifiedQuote('nuclear war', 'trade')).toBe('') })
})
