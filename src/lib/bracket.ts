export interface Entry { name: string; school: string; wins: number; speaks: number }
/** Order by wins, then speaker points. */
export const seed = (e: Entry[]) => [...e].sort((a, b) => b.wins - a.wins || b.speaks - a.speaks)
export function seedOrder(size: number): number[] {
  let o = [1]
  while (o.length < size) { const n = o.length * 2 + 1; o = o.flatMap(s => [s, n - s]) }
  return o
}
export type Match = [Entry | null, Entry | null]
/** Standard 1-vs-N seeding with byes to top seeds. Optionally swaps lower seeds to avoid same-school openers. */
export function firstRound(seeded: Entry[], avoidSchool: boolean): Match[] {
  if (seeded.length < 2) return []
  const size = 2 ** Math.ceil(Math.log2(seeded.length))
  const slots = seedOrder(size).map(s => seeded[s - 1] ?? null)
  const m: Match[] = []
  for (let i = 0; i < size; i += 2) m.push([slots[i], slots[i + 1]])
  const clash = (a: Entry | null, b: Entry | null) => !!a?.school && a.school === b?.school
  if (avoidSchool) for (let i = 0; i < m.length; i++) {
    if (!clash(...m[i])) continue
    const j = m.findIndex((x, k) => k !== i && x[1] && !clash(m[i][0], x[1]) && !clash(x[0], m[i][1]))
    if (j >= 0) [m[i][1], m[j][1]] = [m[j][1], m[i][1]]
  }
  return m
}
export const roundName = (teams: number) => ({ 2: 'Finals', 4: 'Semifinals', 8: 'Quarterfinals', 16: 'Octofinals', 32: 'Double Octofinals', 64: 'Triple Octofinals' })[teams] ?? `Round of ${teams}`
/** picks[round][match] = 0|1. Returns every round with advancing teams filled in. */
export function playOut(r1: Match[], picks: Record<string, number>): Match[][] {
  const rounds: Match[][] = [r1]
  while (rounds[rounds.length - 1].length > 1) {
    const r = rounds.length - 1
    const win = rounds[r].map(([a, b], i) => (r === 0 && (!a || !b) ? a ?? b : a && b && picks[`${r}-${i}`] !== undefined ? [a, b][picks[`${r}-${i}`]] : null))
    rounds.push(Array.from({ length: win.length / 2 }, (_, i) => [win[2 * i], win[2 * i + 1]] as Match))
  }
  return rounds
}
