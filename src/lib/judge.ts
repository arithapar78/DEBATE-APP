export type JudgeType = 'lay' | 'flay' | 'tech'
export const JUDGES: Record<JudgeType, { label: string; blurb: string; persona: string }> = {
  lay: { label: 'Lay', blurb: 'Parent judge. Clarity, story, slow.', persona: 'You are a lay parent judge with no debate training. You do not know jargon, you do not flow line by line, and you lose the thread above about 170 words per minute. You vote for the clearest, most believable story. A dropped argument matters only if the other side made you care about it. Write the decision in plain everyday language.' },
  flay: { label: 'Flay', blurb: 'Flows, but wants it to make sense.', persona: 'You are a "flay" judge: you flow reasonably well and know basic terms, but you still need warrants explained and a clean narrative. Moderate speed (up to about 200 wpm) is fine. Blips do not win rounds. Dropped arguments count if extended with a warrant.' },
  tech: { label: 'Tech', blurb: 'Strict flow. Drops are conceded.', persona: 'You are a strict technical national-circuit PF judge. You vote off the flow, tabula rasa. Dropped arguments are conceded if extended. You require extensions of uniqueness, link and impact, comparative weighing, and no new arguments in final focus. Second rebuttal must frontline. Speed up to 250 wpm is fine. Do not intervene with your own opinions.' },
}
export const LEVELS = { novice: 'Novice: simple, clearly flawed opposing arguments.', varsity: 'Varsity: solid opposing arguments with real warrants, turns and weighing.', toc: 'TOC: elite opposition with layered responses, turns, prerequisites and comparative weighing.' } as const
export type Level = keyof typeof LEVELS

export const level = (xp: number) => Math.floor(Math.sqrt(xp / 100)) + 1
export const levelFloor = (l: number) => 100 * (l - 1) ** 2
/** XP: score out of 100, scaled by difficulty. */
export const xpFor = (score: number, lv: Level) => Math.round(score * ({ novice: 1, varsity: 1.3, toc: 1.6 })[lv])
/** Consecutive local days ending today (or yesterday) with at least one rep. */
export function streak(days: string[], today: string) {
  const set = new Set(days); const d = new Date(today + 'T12:00:00Z'); const iso = () => d.toISOString().slice(0, 10)
  if (!set.has(iso())) d.setUTCDate(d.getUTCDate() - 1)
  let n = 0
  while (set.has(iso())) { n++; d.setUTCDate(d.getUTCDate() - 1) }
  return n
}
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** Feedback may only quote words the debater actually said. */
export const verifiedQuote = (quote: string, source: string) => (norm(quote).length > 3 && norm(source).includes(norm(quote)) ? quote : '')
