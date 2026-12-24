const choose = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r }
export interface BreakRow { wins: number; losses: number; expected: number; cumulative: number; maxPossible: number; status: 'guaranteed' | 'likely' | 'bubble' | 'out' }
/**
 * expected: binomial estimate N*C(R,w)/2^R (power-matching keeps real brackets close to this).
 * maxPossible: hard ceiling on teams that can finish with >= w wins (total wins available / w). If it fits in the break, w is guaranteed.
 * remainingFor: wins still needed from a current record.
 */
export function breakTable(entries: number, rounds: number, slots: number): BreakRow[] {
  const out: BreakRow[] = []; let cum = 0
  const totalWins = Math.ceil(entries / 2) * rounds
  for (let w = rounds; w >= 0; w--) {
    const expected = (entries * choose(rounds, w)) / 2 ** rounds
    const before = cum; cum += expected
    const maxPossible = w === 0 ? entries : Math.min(entries, Math.floor(totalWins / w))
    const status = maxPossible <= slots ? 'guaranteed' : cum <= slots + 0.5 ? 'likely' : before < slots - 0.5 ? 'bubble' : 'out'
    out.push({ wins: w, losses: rounds - w, expected, cumulative: cum, maxPossible, status })
  }
  return out
}
export function needed(rows: BreakRow[], wins: number, losses: number, rounds: number) {
  const left = rounds - wins - losses
  const target = (s: BreakRow['status'][]) => Math.min(...rows.filter(r => s.includes(r.status)).map(r => r.wins))
  const calc = (t: number) => (!isFinite(t) || t - wins > left ? null : Math.max(0, t - wins))
  return { left, guaranteed: calc(target(['guaranteed'])), likely: calc(target(['guaranteed', 'likely'])), bubble: calc(target(['guaranteed', 'likely', 'bubble'])) }
}
